import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import {
  LOCKOUT_DURATION_MS,
  MAX_CONSECUTIVE_FAILED_ATTEMPTS,
  evaluateLoginAttemptAtomic,
  readAuthoritativeLockoutStatus,
  rotatePinInDb,
  updateIdleTimeoutInDb,
} from './securityLockoutDb';

export { LOCKOUT_DURATION_MS, MAX_CONSECUTIVE_FAILED_ATTEMPTS };

interface ActiveSession {
  token: string;
  createdAtMs: number;
  lastActivityAtMs: number;
  idleTimeoutMs: number;
  whatsappEnabled: boolean;
  whatsappCompanionKey: string | null;
  whatsappActivatedAtMs: number | null;
}

export interface WhatsAppNotificationEntry {
  id: string;
  sender: string;
  preview: string | null;
  previewHidden: boolean;
  receivedAtIso: string;
  receivedAtMs: number;
  announced: boolean;
}

export interface ServerDiagnosticEvent {
  timestamp: string;
  level: 'info' | 'warn' | 'security';
  subsystem: string;
  message: string;
}

// In-memory active Red Protocol sessions (cleared on server restart or logout)
const activeSessions = new Map<string, ActiveSession>();

// In-memory transient WhatsApp companion notifications keyed by session token (NEVER persisted to Firebase or disk)
const sessionWhatsAppInbox = new Map<string, WhatsAppNotificationEntry[]>();

// Per-IP short-window request rate limiter for auth endpoints
const ipRequestWindows = new Map<string, { count: number; resetAtMs: number }>();

// Sanitized non-sensitive diagnostic event ring buffer (never logs PINs, tokens, or message bodies)
const diagnosticEvents: ServerDiagnosticEvent[] = [];

export function recordServerEvent(
  level: 'info' | 'warn' | 'security',
  subsystem: string,
  message: string
): void {
  diagnosticEvents.push({
    timestamp: new Date().toISOString(),
    level,
    subsystem,
    message,
  });
  if (diagnosticEvents.length > 40) {
    diagnosticEvents.shift();
  }
}

export function getRecentServerEvents(): ServerDiagnosticEvent[] {
  return [...diagnosticEvents].reverse();
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getLockoutStatus() {
  const snap = readAuthoritativeLockoutStatus();
  return {
    locked: snap.locked,
    remainingMs: snap.remainingMs,
    lockedUntil: snap.lockedUntil,
    serverNowMs: snap.serverNowMs,
    consecutiveFailedAttempts: snap.consecutiveFailedAttempts,
    maxAttempts: snap.maxAttempts,
    remainingAttempts: snap.remainingAttempts,
    idleTimeoutMinutes: snap.idleTimeoutMinutes,
  };
}

export function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const win = ipRequestWindows.get(ip);
  if (!win || win.resetAtMs <= now) {
    ipRequestWindows.set(ip, { count: 1, resetAtMs: now + 60_000 });
    return true;
  }
  if (win.count >= 40) {
    return false;
  }
  win.count += 1;
  return true;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length >= 32 ? token : null;
}

export function validateSessionToken(token: string | null): ActiveSession | null {
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  const now = Date.now();
  if (now - session.lastActivityAtMs > session.idleTimeoutMs) {
    revokeSession(token);
    recordServerEvent('security', 'RED_PROTOCOL_AUTH', 'Active Red Protocol session expired due to inactivity.');
    return null;
  }
  session.lastActivityAtMs = now;
  return session;
}

export function revokeSession(token: string | null): void {
  if (!token) return;
  activeSessions.delete(token);
  sessionWhatsAppInbox.delete(token);
}

export function revokeAllSessions(): void {
  activeSessions.clear();
  sessionWhatsAppInbox.clear();
}

export async function attemptPinAuthentication(candidatePin: string): Promise<{
  authenticated: boolean;
  locked: boolean;
  remainingMs: number;
  lockedUntil: number | null;
  serverNowMs: number;
  consecutiveFailedAttempts: number;
  maxAttempts: number;
  remainingAttempts: number;
  token?: string;
  idleTimeoutMinutes: number;
  message: string;
  httpStatus: number;
}> {
  const outcome = await evaluateLoginAttemptAtomic(candidatePin);
  const { snapshot } = outcome;

  if (outcome.blockedByLockout) {
    return {
      authenticated: false,
      locked: true,
      remainingMs: snapshot.remainingMs,
      lockedUntil: snapshot.lockedUntil,
      serverNowMs: snapshot.serverNowMs,
      consecutiveFailedAttempts: snapshot.consecutiveFailedAttempts,
      maxAttempts: snapshot.maxAttempts,
      remainingAttempts: 0,
      idleTimeoutMinutes: snapshot.idleTimeoutMinutes,
      message: 'SECURITY LOCKDOWN ACTIVE — TOO MANY FAILED LOGIN ATTEMPTS',
      httpStatus: 423,
    };
  }

  if (outcome.authenticated) {
    const token = crypto.randomBytes(32).toString('hex');
    const now = snapshot.serverNowMs;
    const idleTimeoutMs = snapshot.idleTimeoutMinutes * 60 * 1000;

    activeSessions.set(token, {
      token,
      createdAtMs: now,
      lastActivityAtMs: now,
      idleTimeoutMs,
      whatsappEnabled: false,
      whatsappCompanionKey: null,
      whatsappActivatedAtMs: null,
    });
    sessionWhatsAppInbox.set(token, []);

    recordServerEvent('security', 'RED_PROTOCOL_AUTH', 'Authentication succeeded; failed attempts counter reset to 0.');
    return {
      authenticated: true,
      locked: false,
      remainingMs: 0,
      lockedUntil: null,
      serverNowMs: snapshot.serverNowMs,
      consecutiveFailedAttempts: 0,
      maxAttempts: snapshot.maxAttempts,
      remainingAttempts: snapshot.maxAttempts,
      token,
      idleTimeoutMinutes: snapshot.idleTimeoutMinutes,
      message: 'ACCESS GRANTED',
      httpStatus: 200,
    };
  }

  if (outcome.justTriggeredLockout) {
    revokeAllSessions();
    recordServerEvent(
      'security',
      'RED_PROTOCOL_AUTH',
      '3 consecutive failed login attempts reached; 5-minute persistent security lockdown engaged.'
    );

    return {
      authenticated: false,
      locked: true,
      remainingMs: snapshot.remainingMs,
      lockedUntil: snapshot.lockedUntil,
      serverNowMs: snapshot.serverNowMs,
      consecutiveFailedAttempts: snapshot.consecutiveFailedAttempts,
      maxAttempts: snapshot.maxAttempts,
      remainingAttempts: 0,
      idleTimeoutMinutes: snapshot.idleTimeoutMinutes,
      message: 'SECURITY LOCKDOWN ACTIVE — TOO MANY FAILED LOGIN ATTEMPTS',
      httpStatus: 423,
    };
  }

  recordServerEvent(
    'security',
    'RED_PROTOCOL_AUTH',
    `Invalid login attempt (${snapshot.consecutiveFailedAttempts}/${snapshot.maxAttempts}). ${snapshot.remainingAttempts} attempt(s) remaining.`
  );

  return {
    authenticated: false,
    locked: false,
    remainingMs: 0,
    lockedUntil: null,
    serverNowMs: snapshot.serverNowMs,
    consecutiveFailedAttempts: snapshot.consecutiveFailedAttempts,
    maxAttempts: snapshot.maxAttempts,
    remainingAttempts: snapshot.remainingAttempts,
    idleTimeoutMinutes: snapshot.idleTimeoutMinutes,
    message: `INVALID CREDENTIALS — ${snapshot.remainingAttempts} ${
      snapshot.remainingAttempts === 1 ? 'ATTEMPT' : 'ATTEMPTS'
    } REMAINING`,
    httpStatus: 401,
  };
}

export function changeRedProtocolPin(
  currentPin: string,
  newPin: string
): { success: boolean; error?: string } {
  const outcome = rotatePinInDb(currentPin, newPin);
  if (outcome.success) {
    recordServerEvent('security', 'RED_PROTOCOL_AUTH', 'Red Protocol PIN rotated and re-hashed with fresh scrypt salt.');
  }
  return outcome;
}

export function updateIdleTimeoutMinutes(token: string, minutes: number): number {
  const clamped = updateIdleTimeoutInDb(minutes);
  const session = activeSessions.get(token);
  if (session) {
    session.idleTimeoutMs = clamped * 60 * 1000;
    session.lastActivityAtMs = Date.now();
  }
  recordServerEvent('info', 'RED_PROTOCOL_AUTH', `Idle auto-lock updated to ${clamped} minutes.`);
  return clamped;
}

export function getSecurityPostureSummary() {
  const snap = readAuthoritativeLockoutStatus();
  return {
    lockoutActive: snap.locked,
    remainingLockoutMs: snap.remainingMs,
    consecutiveFailedAttempts: snap.consecutiveFailedAttempts,
    maxAttempts: snap.maxAttempts,
    failedAttemptsTotal: snap.failedAttemptsTotal,
    lockoutCount: snap.lockoutCount,
    idleTimeoutMinutes: snap.idleTimeoutMinutes,
    activeSessionCount: activeSessions.size,
    lockoutPersistenceEngine: 'server_sqlite_wal_atomic',
    pinSource: (process.env.RED_PROTOCOL_PIN || '').trim() ? 'environment_secret' : 'salted_scrypt_sqlite',
    pinLastUpdated: snap.pinUpdatedAtMs ? new Date(snap.pinUpdatedAtMs).toISOString() : null,
  };
}

// =========================================================================
// WHATSAPP ANDROID COMPANION NOTIFICATION LISTENER BRIDGE (IN-MEMORY ONLY)
// Never persists notifications to Firebase or disk. Strictly active only while
// Red Protocol is unlocked and user explicitly turns WhatsApp access ON.
// =========================================================================

export function setWhatsAppListenerState(
  sessionToken: string,
  enabled: boolean
): { enabled: boolean; companionKey: string | null; activatedAtIso: string | null } {
  const session = activeSessions.get(sessionToken);
  if (!session) {
    return { enabled: false, companionKey: null, activatedAtIso: null };
  }

  if (!enabled) {
    session.whatsappEnabled = false;
    session.whatsappCompanionKey = null;
    session.whatsappActivatedAtMs = null;
    sessionWhatsAppInbox.set(sessionToken, []);
    recordServerEvent('info', 'PERSONAL_ASSISTANT', 'WhatsApp companion listener disabled and transient buffer cleared.');
    return { enabled: false, companionKey: null, activatedAtIso: null };
  }

  session.whatsappEnabled = true;
  session.whatsappCompanionKey = session.whatsappCompanionKey || crypto.randomBytes(24).toString('hex');
  session.whatsappActivatedAtMs = Date.now();
  sessionWhatsAppInbox.set(sessionToken, []);
  recordServerEvent('info', 'PERSONAL_ASSISTANT', 'WhatsApp companion listener armed (awaiting official Android companion).');

  return {
    enabled: true,
    companionKey: session.whatsappCompanionKey,
    activatedAtIso: new Date(session.whatsappActivatedAtMs).toISOString(),
  };
}

export function getWhatsAppListenerStatus(sessionToken: string) {
  const session = activeSessions.get(sessionToken);
  if (!session) {
    return { enabled: false, companionConnected: false, activatedAtIso: null, notifications: [] as WhatsAppNotificationEntry[] };
  }
  const inbox = sessionWhatsAppInbox.get(sessionToken) || [];
  return {
    enabled: session.whatsappEnabled,
    companionKey: session.whatsappEnabled ? session.whatsappCompanionKey : null,
    activatedAtIso: session.whatsappActivatedAtMs ? new Date(session.whatsappActivatedAtMs).toISOString() : null,
    notifications: inbox,
  };
}

export function ingestCompanionWhatsAppNotification(
  companionKey: string,
  payload: { sender: string; preview?: string | null; previewHidden?: boolean; postedAtMs?: number }
): { accepted: boolean; reason?: string; notification?: WhatsAppNotificationEntry } {
  if (!companionKey || companionKey.length < 32) {
    return { accepted: false, reason: 'Invalid companion authorization key.' };
  }

  let matchedSession: ActiveSession | null = null;
  for (const session of activeSessions.values()) {
    if (
      session.whatsappEnabled &&
      session.whatsappCompanionKey &&
      safeStringEqual(session.whatsappCompanionKey, companionKey)
    ) {
      if (Date.now() - session.lastActivityAtMs <= session.idleTimeoutMs) {
        matchedSession = session;
      }
      break;
    }
  }

  if (!matchedSession || !matchedSession.whatsappActivatedAtMs) {
    return { accepted: false, reason: 'No active Red Protocol WhatsApp listener session.' };
  }

  // Never ingest old chat history before activation timestamp
  const postedAt = typeof payload.postedAtMs === 'number' ? payload.postedAtMs : Date.now();
  if (postedAt < matchedSession.whatsappActivatedAtMs - 5000) {
    return { accepted: false, reason: 'Ignored historical notification prior to listener activation.' };
  }

  const sender = String(payload.sender || 'Unknown Contact').trim().slice(0, 100);
  const rawPreview = typeof payload.preview === 'string' ? payload.preview.trim().slice(0, 300) : '';
  const previewHidden = Boolean(payload.previewHidden) || rawPreview.length === 0;

  const entry: WhatsAppNotificationEntry = {
    id: `wa_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    sender: sender || 'Unknown Contact',
    preview: previewHidden ? null : rawPreview,
    previewHidden,
    receivedAtIso: new Date(postedAt).toISOString(),
    receivedAtMs: postedAt,
    announced: false,
  };

  const inbox = sessionWhatsAppInbox.get(matchedSession.token) || [];
  inbox.unshift(entry);
  if (inbox.length > 25) inbox.pop();
  sessionWhatsAppInbox.set(matchedSession.token, inbox);

  recordServerEvent('info', 'PERSONAL_ASSISTANT', 'Incoming WhatsApp notification preview queued from Android companion.');
  return { accepted: true, notification: entry };
}

export function markWhatsAppNotificationsAnnounced(sessionToken: string, ids: string[]): void {
  const inbox = sessionWhatsAppInbox.get(sessionToken);
  if (!inbox) return;
  const idSet = new Set(ids);
  for (const item of inbox) {
    if (idSet.has(item.id)) item.announced = true;
  }
}

export function clearWhatsAppNotifications(sessionToken: string): void {
  sessionWhatsAppInbox.set(sessionToken, []);
}

// Express middleware enforcing authenticated Red Protocol Bearer session
export function requireRedProtocolAuth(req: Request, res: Response, next: NextFunction): void {
  const lockout = getLockoutStatus();
  if (lockout.locked) {
    res.status(423).json({
      error: 'SECURITY LOCKDOWN ACTIVE — TOO MANY FAILED LOGIN ATTEMPTS',
      locked: true,
      remainingMs: lockout.remainingMs,
      lockedUntil: lockout.lockedUntil,
      serverNowMs: lockout.serverNowMs,
    });
    return;
  }

  const token = extractBearerToken(req);
  const session = validateSessionToken(token);
  if (!session) {
    res.status(401).json({
      error: 'Red Protocol authentication required. Please enter PIN.',
      authenticated: false,
    });
    return;
  }

  (req as any).redProtocolSession = session;
  next();
}
