import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

// =========================================================================
// PERSISTENT SERVER-SIDE ACID SECURITY LOCKOUT DATABASE (SQLite WAL)
// - Enforces 3 consecutive failed attempts -> immediate 5-minute lockout
// - Authoritative server timestamps ONLY (Date.now())
// - Atomic BEGIN IMMEDIATE transactions + per-scope async mutex to prevent
//   simultaneous concurrent requests from bypassing the 3-attempt limit
// - Persists across browser refresh, close, logout, server restart & devices
// =========================================================================

const DATA_DIR = path.resolve(process.cwd(), '.jarvis-data');
const DB_FILE = path.join(DATA_DIR, 'security-lockout.db');
const LEGACY_JSON_FILE = path.join(DATA_DIR, 'red-protocol-state.json');

export const MASTER_SCOPE_KEY = 'red_protocol_master';
export const MAX_CONSECUTIVE_FAILED_ATTEMPTS = 3;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes (300,000 ms)
export const MIN_IDLE_TIMEOUT_MIN = 5;
export const MAX_IDLE_TIMEOUT_MIN = 60;
export const DEFAULT_IDLE_TIMEOUT_MIN = 15;

// Precomputed salted scrypt hash for initial configured PIN (no plaintext stored)
const DEFAULT_PIN_SALT = 'jarvis_rp_v1_salt_9eaf9afc';
const DEFAULT_PIN_HASH =
  '49318bc12009005e7b8ce08baa370c1235d8b27d368ae2b24d8d31afe506c1cd0719dbe9031a64ba8b9ed0071c70a9bb56dcfcacbe7adb4cdda1b941e51aaf36';

export interface LockoutRow {
  scope_key: string;
  pin_salt: string;
  pin_hash: string;
  consecutive_failed_attempts: number;
  locked_until_ms: number;
  failed_attempts_total: number;
  lockout_count: number;
  last_failed_at_ms: number | null;
  last_lockout_at_ms: number | null;
  last_success_at_ms: number | null;
  idle_timeout_minutes: number;
  pin_updated_at_ms: number | null;
  updated_at_ms: number;
}

export interface LockoutSnapshot {
  locked: boolean;
  remainingMs: number;
  lockedUntil: number | null;
  serverNowMs: number;
  consecutiveFailedAttempts: number;
  maxAttempts: number;
  remainingAttempts: number;
  failedAttemptsTotal: number;
  lockoutCount: number;
  idleTimeoutMinutes: number;
  pinUpdatedAtMs: number | null;
}

// Per-scope promise mutex queue to serialize concurrent async requests strictly
const scopeQueues = new Map<string, Promise<unknown>>();

export function withScopeMutex<T>(scopeKey: string, task: () => Promise<T> | T): Promise<T> {
  const prev = scopeQueues.get(scopeKey) || Promise.resolve();
  const next = prev.then(
    () => task(),
    () => task()
  );
  const cleanup = next.finally(() => {
    if (scopeQueues.get(scopeKey) === cleanup) {
      scopeQueues.delete(scopeKey);
    }
  });
  scopeQueues.set(scopeKey, cleanup);
  return next;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  ensureDataDir();

  const db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = FULL;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_lockout_state (
      scope_key TEXT PRIMARY KEY,
      pin_salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      consecutive_failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until_ms INTEGER NOT NULL DEFAULT 0,
      failed_attempts_total INTEGER NOT NULL DEFAULT 0,
      lockout_count INTEGER NOT NULL DEFAULT 0,
      last_failed_at_ms INTEGER,
      last_lockout_at_ms INTEGER,
      last_success_at_ms INTEGER,
      idle_timeout_minutes INTEGER NOT NULL DEFAULT 15,
      pin_updated_at_ms INTEGER,
      updated_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope_key TEXT NOT NULL,
      event_type TEXT NOT NULL,
      attempt_number INTEGER NOT NULL,
      locked_until_ms INTEGER NOT NULL,
      server_time_ms INTEGER NOT NULL
    );
  `);

  try {
    fs.chmodSync(DB_FILE, 0o600);
  } catch {
    // ignore on platforms where chmod is restricted
  }

  seedOrMigrateMasterRow(db);
  dbInstance = db;
  return db;
}

function seedOrMigrateMasterRow(db: DatabaseSync): void {
  const existing = db
    .prepare('SELECT scope_key FROM auth_lockout_state WHERE scope_key = ?')
    .get(MASTER_SCOPE_KEY) as { scope_key: string } | undefined;

  if (existing) return;

  let pinSalt = DEFAULT_PIN_SALT;
  let pinHash = DEFAULT_PIN_HASH;
  let lockedUntilMs = 0;
  let failedAttemptsTotal = 0;
  let lastLockoutAtMs: number | null = null;
  let idleTimeoutMinutes = DEFAULT_IDLE_TIMEOUT_MIN;
  let pinUpdatedAtMs: number | null = null;

  // Preserve existing PIN hash, timeout preference, and any active lockout from legacy JSON store
  if (fs.existsSync(LEGACY_JSON_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_JSON_FILE, 'utf8'));
      if (typeof parsed.pinSalt === 'string' && typeof parsed.pinHash === 'string') {
        pinSalt = parsed.pinSalt;
        pinHash = parsed.pinHash;
      }
      if (typeof parsed.lockedUntilMs === 'number' && parsed.lockedUntilMs > Date.now()) {
        lockedUntilMs = parsed.lockedUntilMs;
      }
      if (typeof parsed.failedAttemptsTotal === 'number') {
        failedAttemptsTotal = Math.max(0, Math.floor(parsed.failedAttemptsTotal));
      }
      if (typeof parsed.lastLockoutAtMs === 'number') {
        lastLockoutAtMs = parsed.lastLockoutAtMs;
      }
      if (typeof parsed.idleTimeoutMinutes === 'number') {
        idleTimeoutMinutes = Math.min(
          MAX_IDLE_TIMEOUT_MIN,
          Math.max(MIN_IDLE_TIMEOUT_MIN, Math.round(parsed.idleTimeoutMinutes))
        );
      }
      if (typeof parsed.pinUpdatedAtMs === 'number') {
        pinUpdatedAtMs = parsed.pinUpdatedAtMs;
      }
    } catch {
      // Fall back safely to defaults if legacy JSON is unreadable
    }
  }

  const now = Date.now();
  const consecutiveInit = lockedUntilMs > now ? MAX_CONSECUTIVE_FAILED_ATTEMPTS : 0;

  db.prepare(
    `INSERT OR IGNORE INTO auth_lockout_state (
      scope_key, pin_salt, pin_hash, consecutive_failed_attempts,
      locked_until_ms, failed_attempts_total, lockout_count,
      last_failed_at_ms, last_lockout_at_ms, last_success_at_ms,
      idle_timeout_minutes, pin_updated_at_ms, updated_at_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    MASTER_SCOPE_KEY,
    pinSalt,
    pinHash,
    consecutiveInit,
    lockedUntilMs,
    failedAttemptsTotal,
    lockedUntilMs > now ? 1 : 0,
    null,
    lastLockoutAtMs,
    null,
    idleTimeoutMinutes,
    pinUpdatedAtMs,
    now
  );
}

function runImmediateTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

function writeAuditEvent(
  db: DatabaseSync,
  scopeKey: string,
  eventType: string,
  attemptNumber: number,
  lockedUntilMs: number,
  serverTimeMs: number
): void {
  db.prepare(
    `INSERT INTO auth_audit_log (scope_key, event_type, attempt_number, locked_until_ms, server_time_ms)
     VALUES (?, ?, ?, ?, ?)`
  ).run(scopeKey, eventType, attemptNumber, lockedUntilMs, serverTimeMs);

  // Keep audit log bounded to latest 250 entries
  db.prepare(
    `DELETE FROM auth_audit_log
     WHERE id NOT IN (SELECT id FROM auth_audit_log ORDER BY id DESC LIMIT 250)`
  ).run();
}

function getRowOrThrow(db: DatabaseSync, scopeKey: string): LockoutRow {
  const row = db
    .prepare('SELECT * FROM auth_lockout_state WHERE scope_key = ?')
    .get(scopeKey) as LockoutRow | undefined;
  if (!row) {
    seedOrMigrateMasterRow(db);
    return db
      .prepare('SELECT * FROM auth_lockout_state WHERE scope_key = ?')
      .get(scopeKey) as unknown as LockoutRow;
  }
  return row;
}

function toSnapshot(row: LockoutRow, serverNowMs: number): LockoutSnapshot {
  const locked = row.locked_until_ms > serverNowMs;
  const remainingMs = locked ? Math.max(0, row.locked_until_ms - serverNowMs) : 0;
  const consecutive = locked ? MAX_CONSECUTIVE_FAILED_ATTEMPTS : row.consecutive_failed_attempts;
  const remainingAttempts = locked
    ? 0
    : Math.max(0, MAX_CONSECUTIVE_FAILED_ATTEMPTS - consecutive);

  return {
    locked,
    remainingMs,
    lockedUntil: locked ? row.locked_until_ms : null,
    serverNowMs,
    consecutiveFailedAttempts: consecutive,
    maxAttempts: MAX_CONSECUTIVE_FAILED_ATTEMPTS,
    remainingAttempts,
    failedAttemptsTotal: row.failed_attempts_total,
    lockoutCount: row.lockout_count,
    idleTimeoutMinutes: row.idle_timeout_minutes,
    pinUpdatedAtMs: row.pin_updated_at_ms,
  };
}

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 64).toString('hex');
}

function safeHexEqual(hexA: string, hexB: string): boolean {
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCandidateAgainstRow(candidatePin: string, row: LockoutRow): boolean {
  const envOverride = (process.env.RED_PROTOCOL_PIN || '').trim();
  if (envOverride.length >= 4 && /^\d+$/.test(envOverride)) {
    return safeStringEqual(candidatePin, envOverride);
  }
  const candidateHash = hashPin(candidatePin, row.pin_salt);
  return safeHexEqual(candidateHash, row.pin_hash);
}

/**
 * Authoritatively reads lockout status from the persistent SQLite database.
 * Automatically clears expired lockouts once server time >= locked_until_ms.
 */
export function readAuthoritativeLockoutStatus(scopeKey = MASTER_SCOPE_KEY): LockoutSnapshot {
  return runImmediateTransaction((db) => {
    const serverNowMs = Date.now();
    const row = getRowOrThrow(db, scopeKey);

    if (row.locked_until_ms > 0 && row.locked_until_ms <= serverNowMs) {
      db.prepare(
        `UPDATE auth_lockout_state
         SET consecutive_failed_attempts = 0,
             locked_until_ms = 0,
             updated_at_ms = ?
         WHERE scope_key = ?`
      ).run(serverNowMs, scopeKey);
      writeAuditEvent(db, scopeKey, 'LOCKOUT_EXPIRED', 0, 0, serverNowMs);

      const refreshed = getRowOrThrow(db, scopeKey);
      return toSnapshot(refreshed, serverNowMs);
    }

    return toSnapshot(row, serverNowMs);
  });
}

export interface AtomicAuthOutcome {
  authenticated: boolean;
  snapshot: LockoutSnapshot;
  justTriggeredLockout: boolean;
  blockedByLockout: boolean;
}

/**
 * Atomically checks active lockout, verifies credentials, increments consecutive failures,
 * triggers 5-minute lockout strictly on the 3rd consecutive failure, or resets attempts on success.
 * Serialized via both an in-process mutex and SQLite BEGIN IMMEDIATE lock.
 */
export function evaluateLoginAttemptAtomic(
  candidatePin: string,
  scopeKey = MASTER_SCOPE_KEY
): Promise<AtomicAuthOutcome> {
  return withScopeMutex(scopeKey, () =>
    runImmediateTransaction((db) => {
      const serverNowMs = Date.now();
      let row = getRowOrThrow(db, scopeKey);

      // Step 1: Auto-restore access if a prior 5-minute lockout has expired on server time
      if (row.locked_until_ms > 0 && row.locked_until_ms <= serverNowMs) {
        db.prepare(
          `UPDATE auth_lockout_state
           SET consecutive_failed_attempts = 0,
               locked_until_ms = 0,
               updated_at_ms = ?
           WHERE scope_key = ?`
        ).run(serverNowMs, scopeKey);
        writeAuditEvent(db, scopeKey, 'LOCKOUT_EXPIRED', 0, 0, serverNowMs);
        row = getRowOrThrow(db, scopeKey);
      }

      // Step 2: Enforce active lockout strictly BEFORE verifying password/PIN
      if (row.locked_until_ms > serverNowMs) {
        writeAuditEvent(
          db,
          scopeKey,
          'LOCKOUT_BLOCKED',
          row.consecutive_failed_attempts,
          row.locked_until_ms,
          serverNowMs
        );
        return {
          authenticated: false,
          snapshot: toSnapshot(row, serverNowMs),
          justTriggeredLockout: false,
          blockedByLockout: true,
        };
      }

      // Step 3: Verify numeric PIN format & cryptographic scrypt digest on backend
      const normalized = typeof candidatePin === 'string' ? candidatePin.trim() : '';
      const isValidFormat = /^\d{4,8}$/.test(normalized);
      const isMatch = isValidFormat && verifyCandidateAgainstRow(normalized, row);

      if (isMatch) {
        // Step 4a: Reset failed attempts immediately on successful authentication
        db.prepare(
          `UPDATE auth_lockout_state
           SET consecutive_failed_attempts = 0,
               locked_until_ms = 0,
               last_success_at_ms = ?,
               updated_at_ms = ?
           WHERE scope_key = ?`
        ).run(serverNowMs, serverNowMs, scopeKey);
        writeAuditEvent(db, scopeKey, 'LOGIN_SUCCESS', 0, 0, serverNowMs);

        const updated = getRowOrThrow(db, scopeKey);
        return {
          authenticated: true,
          snapshot: toSnapshot(updated, serverNowMs),
          justTriggeredLockout: false,
          blockedByLockout: false,
        };
      }

      // Step 4b: Increment consecutive failed attempts; lock for 5 minutes on the 3rd failure
      const nextConsecutive = row.consecutive_failed_attempts + 1;
      const nextTotal = row.failed_attempts_total + 1;
      const triggerLockout = nextConsecutive >= MAX_CONSECUTIVE_FAILED_ATTEMPTS;
      const nextLockedUntil = triggerLockout ? serverNowMs + LOCKOUT_DURATION_MS : 0;
      const nextLockoutCount = triggerLockout ? row.lockout_count + 1 : row.lockout_count;
      const nextLastLockout = triggerLockout ? serverNowMs : row.last_lockout_at_ms;

      db.prepare(
        `UPDATE auth_lockout_state
         SET consecutive_failed_attempts = ?,
             locked_until_ms = ?,
             failed_attempts_total = ?,
             lockout_count = ?,
             last_failed_at_ms = ?,
             last_lockout_at_ms = ?,
             updated_at_ms = ?
         WHERE scope_key = ?`
      ).run(
        nextConsecutive,
        nextLockedUntil,
        nextTotal,
        nextLockoutCount,
        serverNowMs,
        nextLastLockout,
        serverNowMs,
        scopeKey
      );

      writeAuditEvent(
        db,
        scopeKey,
        triggerLockout ? 'LOCKOUT_TRIGGERED' : 'FAILED_ATTEMPT',
        nextConsecutive,
        nextLockedUntil,
        serverNowMs
      );

      const updated = getRowOrThrow(db, scopeKey);
      return {
        authenticated: false,
        snapshot: toSnapshot(updated, serverNowMs),
        justTriggeredLockout: triggerLockout,
        blockedByLockout: false,
      };
    })
  );
}

export function rotatePinInDb(
  currentPin: string,
  newPin: string,
  scopeKey = MASTER_SCOPE_KEY
): { success: boolean; error?: string } {
  const envOverride = (process.env.RED_PROTOCOL_PIN || '').trim();
  if (envOverride.length >= 4) {
    return {
      success: false,
      error: 'PIN is managed via server environment secret (RED_PROTOCOL_PIN). Update it in Settings -> Secrets.',
    };
  }

  const cur = typeof currentPin === 'string' ? currentPin.trim() : '';
  const next = typeof newPin === 'string' ? newPin.trim() : '';

  if (!/^\d{4,8}$/.test(next)) {
    return { success: false, error: 'New PIN must be 4 to 8 numeric digits.' };
  }

  return runImmediateTransaction((db) => {
    const serverNowMs = Date.now();
    const row = getRowOrThrow(db, scopeKey);

    if (!verifyCandidateAgainstRow(cur, row)) {
      return { success: false, error: 'Current PIN verification failed.' };
    }

    const freshSalt = crypto.randomBytes(16).toString('hex');
    const freshHash = hashPin(next, freshSalt);

    db.prepare(
      `UPDATE auth_lockout_state
       SET pin_salt = ?,
           pin_hash = ?,
           pin_updated_at_ms = ?,
           updated_at_ms = ?
       WHERE scope_key = ?`
    ).run(freshSalt, freshHash, serverNowMs, serverNowMs, scopeKey);

    writeAuditEvent(db, scopeKey, 'PIN_ROTATED', 0, 0, serverNowMs);
    return { success: true };
  });
}

export function updateIdleTimeoutInDb(minutes: number, scopeKey = MASTER_SCOPE_KEY): number {
  const clamped = Math.min(MAX_IDLE_TIMEOUT_MIN, Math.max(MIN_IDLE_TIMEOUT_MIN, Math.round(minutes)));
  runImmediateTransaction((db) => {
    getRowOrThrow(db, scopeKey);
    db.prepare(
      `UPDATE auth_lockout_state
       SET idle_timeout_minutes = ?,
           updated_at_ms = ?
       WHERE scope_key = ?`
    ).run(clamped, Date.now(), scopeKey);
  });
  return clamped;
}

export function getRecentLockoutAuditEvents(limit = 15, scopeKey = MASTER_SCOPE_KEY) {
  const db = getDb();
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  return db
    .prepare(
      `SELECT id, event_type, attempt_number, locked_until_ms, server_time_ms
       FROM auth_audit_log
       WHERE scope_key = ?
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(scopeKey, safeLimit);
}
