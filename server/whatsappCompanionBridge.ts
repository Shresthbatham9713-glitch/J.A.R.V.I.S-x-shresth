import crypto from 'crypto';
import { Request } from 'express';

// =========================================================================
// TRANSIENT IN-MEMORY WHATSAPP VOICE ASSISTANT BRIDGE
// Privacy & Security Guarantees:
// 1. NEVER persists private message text to Firebase, disk, or logs.
// 2. NEVER fakes an Android companion connection (requires real companion heartbeat).
// 3. NEVER sends or queues a message unless confirmedByUser === true.
// 4. Purges message text automatically once delivered/cancelled/expired or toggled OFF.
// =========================================================================

export type OutboundDispatchStatus =
  | 'queued'
  | 'claimed_by_companion'
  | 'handed_off_to_whatsapp'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export interface OutboundWhatsAppJob {
  id: string;
  recipientName: string;
  recipientPhoneDigits: string;
  messageText: string; // Cleared automatically upon terminal status
  status: OutboundDispatchStatus;
  statusDetail: string;
  createdAtMs: number;
  updatedAtMs: number;
  confirmedAtMs: number;
}

interface WhatsAppBridgeSession {
  sessionToken: string;
  enabled: boolean;
  permissionGrantedAtMs: number | null;
  companionKey: string | null;
  companionDeviceName: string | null;
  companionLastHeartbeatMs: number | null;
  createdAtMs: number;
  lastActivityAtMs: number;
  jobs: OutboundWhatsAppJob[];
}

const COMPANION_HEARTBEAT_TTL_MS = 45_000; // Companion considered connected ONLY if heartbeat within 45s
const SESSION_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours max transient session
const MAX_MESSAGE_LENGTH = 1000;

const bridgeSessions = new Map<string, WhatsAppBridgeSession>();

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of bridgeSessions.entries()) {
    if (now - session.lastActivityAtMs > SESSION_IDLE_TTL_MS) {
      session.jobs = [];
      bridgeSessions.delete(token);
    }
  }
}

export function extractWaSessionToken(req: Request): string | null {
  const raw = req.headers['x-wa-session-token'];
  const token = typeof raw === 'string' ? raw.trim() : '';
  return token.length >= 32 ? token : null;
}

export function isCompanionConnected(session: WhatsAppBridgeSession): boolean {
  if (!session.enabled || !session.companionLastHeartbeatMs) return false;
  return Date.now() - session.companionLastHeartbeatMs <= COMPANION_HEARTBEAT_TTL_MS;
}

function sanitizeJobForClient(job: OutboundWhatsAppJob) {
  return {
    id: job.id,
    recipientName: job.recipientName,
    recipientPhoneDigits: job.recipientPhoneDigits,
    status: job.status,
    statusDetail: job.statusDetail,
    createdAtMs: job.createdAtMs,
    updatedAtMs: job.updatedAtMs,
  };
}

export function toggleWhatsAppBridgeSession(
  existingToken: string | null,
  enabled: boolean,
  permissionGranted: boolean
): {
  sessionToken: string;
  enabled: boolean;
  companionConnected: boolean;
  companionDeviceName: string | null;
  companionKey: string | null;
  lastHeartbeatMs: number | null;
  error?: string;
} {
  pruneExpiredSessions();

  const now = Date.now();
  let session = existingToken ? bridgeSessions.get(existingToken) || null : null;

  if (!enabled) {
    if (session) {
      session.enabled = false;
      session.companionKey = null;
      session.companionDeviceName = null;
      session.companionLastHeartbeatMs = null;
      session.permissionGrantedAtMs = null;
      session.jobs = [];
      session.lastActivityAtMs = now;
    }
    const tokenOut = session?.sessionToken || crypto.randomBytes(24).toString('hex');
    if (!session) {
      bridgeSessions.set(tokenOut, {
        sessionToken: tokenOut,
        enabled: false,
        permissionGrantedAtMs: null,
        companionKey: null,
        companionDeviceName: null,
        companionLastHeartbeatMs: null,
        createdAtMs: now,
        lastActivityAtMs: now,
        jobs: [],
      });
    }
    return {
      sessionToken: tokenOut,
      enabled: false,
      companionConnected: false,
      companionDeviceName: null,
      companionKey: null,
      lastHeartbeatMs: null,
    };
  }

  if (!permissionGranted) {
    return {
      sessionToken: existingToken || '',
      enabled: false,
      companionConnected: false,
      companionDeviceName: null,
      companionKey: null,
      lastHeartbeatMs: null,
      error: 'Explicit user permission is required before enabling WhatsApp connection.',
    };
  }

  if (!session) {
    const newToken = crypto.randomBytes(24).toString('hex');
    session = {
      sessionToken: newToken,
      enabled: true,
      permissionGrantedAtMs: now,
      companionKey: crypto.randomBytes(24).toString('hex'),
      companionDeviceName: null,
      companionLastHeartbeatMs: null,
      createdAtMs: now,
      lastActivityAtMs: now,
      jobs: [],
    };
    bridgeSessions.set(newToken, session);
  } else {
    session.enabled = true;
    session.permissionGrantedAtMs = now;
    session.companionKey = session.companionKey || crypto.randomBytes(24).toString('hex');
    session.lastActivityAtMs = now;
  }

  return {
    sessionToken: session.sessionToken,
    enabled: true,
    companionConnected: isCompanionConnected(session),
    companionDeviceName: isCompanionConnected(session) ? session.companionDeviceName : null,
    companionKey: session.companionKey,
    lastHeartbeatMs: session.companionLastHeartbeatMs,
  };
}

export function getWhatsAppBridgeStatus(sessionToken: string | null) {
  pruneExpiredSessions();
  if (!sessionToken) {
    return {
      enabled: false,
      companionConnected: false,
      companionDeviceName: null,
      companionKey: null,
      lastHeartbeatMs: null,
      recentJobs: [] as ReturnType<typeof sanitizeJobForClient>[],
    };
  }

  const session = bridgeSessions.get(sessionToken);
  if (!session) {
    return {
      enabled: false,
      companionConnected: false,
      companionDeviceName: null,
      companionKey: null,
      lastHeartbeatMs: null,
      recentJobs: [] as ReturnType<typeof sanitizeJobForClient>[],
    };
  }

  session.lastActivityAtMs = Date.now();
  const connected = isCompanionConnected(session);

  return {
    enabled: session.enabled,
    companionConnected: connected,
    companionDeviceName: connected ? session.companionDeviceName : null,
    companionKey: session.enabled ? session.companionKey : null,
    lastHeartbeatMs: session.companionLastHeartbeatMs,
    recentJobs: session.jobs.slice(0, 10).map(sanitizeJobForClient),
  };
}

export function queueConfirmedWhatsAppDispatch(
  sessionToken: string | null,
  input: {
    recipientName: string;
    recipientPhone: string;
    messageText: string;
    confirmedByUser: boolean;
  }
): { accepted: boolean; httpStatus: number; error?: string; job?: ReturnType<typeof sanitizeJobForClient> } {
  if (!sessionToken) {
    return { accepted: false, httpStatus: 401, error: 'WhatsApp bridge session is not active.' };
  }

  const session = bridgeSessions.get(sessionToken);
  if (!session || !session.enabled) {
    return { accepted: false, httpStatus: 403, error: 'WhatsApp connection is turned OFF.' };
  }

  if (input.confirmedByUser !== true) {
    return {
      accepted: false,
      httpStatus: 400,
      error: 'Explicit user confirmation is required before dispatching any message.',
    };
  }

  if (!isCompanionConnected(session)) {
    return {
      accepted: false,
      httpStatus: 409,
      error:
        'No authorized Android companion app is currently connected. Use the official WhatsApp app handoff or pair your Android companion app first.',
    };
  }

  const cleanName = String(input.recipientName || '').trim().slice(0, 80);
  const digits = String(input.recipientPhone || '').replace(/\D/g, '');
  const cleanMessage = String(input.messageText || '').trim().slice(0, MAX_MESSAGE_LENGTH);

  if (!cleanName) {
    return { accepted: false, httpStatus: 400, error: 'Recipient name is required.' };
  }
  if (!/^\d{7,15}$/.test(digits)) {
    return {
      accepted: false,
      httpStatus: 400,
      error: 'A valid phone number with country code (7 to 15 digits) is required.',
    };
  }
  if (!cleanMessage) {
    return { accepted: false, httpStatus: 400, error: 'Message text cannot be empty.' };
  }

  const now = Date.now();
  const job: OutboundWhatsAppJob = {
    id: `wa_job_${now}_${crypto.randomBytes(4).toString('hex')}`,
    recipientName: cleanName,
    recipientPhoneDigits: digits,
    messageText: cleanMessage,
    status: 'queued',
    statusDetail: 'Confirmed by user. Queued for Android companion handoff — awaiting companion status.',
    createdAtMs: now,
    updatedAtMs: now,
    confirmedAtMs: now,
  };

  session.jobs.unshift(job);
  if (session.jobs.length > 15) {
    session.jobs.pop();
  }
  session.lastActivityAtMs = now;

  return {
    accepted: true,
    httpStatus: 201,
    job: sanitizeJobForClient(job),
  };
}

export function cancelQueuedWhatsAppJob(sessionToken: string | null, jobId: string): boolean {
  if (!sessionToken || !jobId) return false;
  const session = bridgeSessions.get(sessionToken);
  if (!session) return false;
  const job = session.jobs.find((j) => j.id === jobId);
  if (!job) return false;

  if (job.status === 'queued' || job.status === 'claimed_by_companion') {
    job.status = 'cancelled';
    job.messageText = ''; // Immediately purge private message text from RAM
    job.statusDetail = 'Cancelled by user before delivery.';
    job.updatedAtMs = Date.now();
    return true;
  }
  return false;
}

function findSessionByCompanionKey(companionKey: string): WhatsAppBridgeSession | null {
  if (!companionKey || companionKey.length < 32) return null;
  for (const session of bridgeSessions.values()) {
    if (session.enabled && session.companionKey && safeEqual(session.companionKey, companionKey)) {
      return session;
    }
  }
  return null;
}

export function recordCompanionHeartbeat(
  companionKey: string,
  deviceName?: string
): { ok: boolean; error?: string; serverTimeMs?: number } {
  const session = findSessionByCompanionKey(companionKey);
  if (!session) {
    return { ok: false, error: 'Invalid or inactive companion pairing key.' };
  }

  const now = Date.now();
  session.companionLastHeartbeatMs = now;
  session.lastActivityAtMs = now;
  const safeDevice = typeof deviceName === 'string' ? deviceName.trim().slice(0, 60) : '';
  session.companionDeviceName = safeDevice || session.companionDeviceName || 'Android Companion Device';

  return { ok: true, serverTimeMs: now };
}

export function claimPendingJobsForCompanion(companionKey: string): {
  ok: boolean;
  error?: string;
  jobs?: Array<{
    id: string;
    recipientName: string;
    recipientPhoneDigits: string;
    messageText: string;
    whatsappUri: string;
  }>;
} {
  const session = findSessionByCompanionKey(companionKey);
  if (!session) {
    return { ok: false, error: 'Invalid or inactive companion pairing key.' };
  }

  const now = Date.now();
  session.companionLastHeartbeatMs = now;
  session.lastActivityAtMs = now;

  const pending = session.jobs.filter((j) => j.status === 'queued');
  const payload = pending.map((job) => {
    job.status = 'claimed_by_companion';
    job.statusDetail = 'Received by Android companion app; opening WhatsApp for official dispatch.';
    job.updatedAtMs = now;
    return {
      id: job.id,
      recipientName: job.recipientName,
      recipientPhoneDigits: job.recipientPhoneDigits,
      messageText: job.messageText,
      whatsappUri: `https://api.whatsapp.com/send?phone=${job.recipientPhoneDigits}&text=${encodeURIComponent(
        job.messageText
      )}`,
    };
  });

  return { ok: true, jobs: payload };
}

export function reportCompanionJobStatus(
  companionKey: string,
  jobId: string,
  status: string,
  detail?: string
): { ok: boolean; error?: string } {
  const session = findSessionByCompanionKey(companionKey);
  if (!session) {
    return { ok: false, error: 'Invalid or inactive companion pairing key.' };
  }

  const allowedStatuses: OutboundDispatchStatus[] = [
    'handed_off_to_whatsapp',
    'delivered',
    'failed',
    'cancelled',
  ];
  if (!allowedStatuses.includes(status as OutboundDispatchStatus)) {
    return { ok: false, error: 'Invalid delivery status value.' };
  }

  const job = session.jobs.find((j) => j.id === jobId);
  if (!job) {
    return { ok: false, error: 'Dispatch job not found.' };
  }

  const now = Date.now();
  job.status = status as OutboundDispatchStatus;
  job.updatedAtMs = now;
  // Purge private message text from server memory as soon as companion reports any terminal status
  job.messageText = '';

  const safeDetail = typeof detail === 'string' ? detail.trim().slice(0, 180) : '';
  if (safeDetail) {
    job.statusDetail = safeDetail;
  } else if (status === 'delivered') {
    job.statusDetail = 'Delivery confirmed by authorized companion bridge.';
  } else if (status === 'handed_off_to_whatsapp') {
    job.statusDetail = 'Opened in official WhatsApp app on Android for final user send.';
  } else if (status === 'cancelled') {
    job.statusDetail = 'Cancelled on Android companion device.';
  } else {
    job.statusDetail = 'Dispatch failed on Android companion device.';
  }

  session.companionLastHeartbeatMs = now;
  session.lastActivityAtMs = now;

  return { ok: true };
}
