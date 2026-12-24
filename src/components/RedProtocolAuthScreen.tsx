import React, { useEffect, useState, useCallback } from 'react';
import { Lock, Unlock, ArrowLeft, Delete, CheckCircle2, AlertTriangle } from 'lucide-react';
import { playAccessDeniedSound, playRedProtocolActivationSound } from '../utils/jarvisAudio';
import { SecurityLockdownScreen } from './SecurityLockdownScreen';

interface RedProtocolAuthScreenProps {
  onAuthenticated: (token: string, idleTimeoutMinutes: number) => void;
  onCancel: () => void;
  onSpeak?: (text: string) => void;
}

const DEFAULT_MAX_ATTEMPTS = 3;

export const RedProtocolAuthScreen: React.FC<RedProtocolAuthScreenProps> = ({
  onAuthenticated,
  onCancel,
  onSpeak,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [statusPhase, setStatusPhase] = useState<'checking' | 'ready' | 'verifying' | 'granted' | 'locked'>('checking');
  const [lockedUntilClientMs, setLockedUntilClientMs] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [maxAttempts, setMaxAttempts] = useState<number>(DEFAULT_MAX_ATTEMPTS);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Always check authoritative server-side persistent lockout status (prevents refresh, logout, & cross-device bypass)
  const syncLockoutStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/red-protocol/auth/status', {
        cache: 'no-store',
      });
      const data = await res.json();

      const maxAtt = Number(data.maxAttempts) || DEFAULT_MAX_ATTEMPTS;
      const failed = Number(data.consecutiveFailedAttempts) || 0;
      setMaxAttempts(maxAtt);
      setFailedAttempts(failed);

      if (data.locked && Number(data.remainingMs) > 0) {
        const rem = Number(data.remainingMs);
        setLockedUntilClientMs(Date.now() + rem);
        setRemainingMs(rem);
        setStatusPhase('locked');
        setStatusMessage('SECURITY LOCKDOWN ACTIVE — TOO MANY FAILED LOGIN ATTEMPTS');
        setPinInput('');
      } else {
        setLockedUntilClientMs(null);
        setRemainingMs(0);
        setStatusPhase('ready');
        if (failed > 0 && failed < maxAtt) {
          const left = maxAtt - failed;
          setStatusMessage(
            `${failed} of ${maxAtt} failed login ${failed === 1 ? 'attempt' : 'attempts'}. ${left} ${
              left === 1 ? 'attempt' : 'attempts'
            } remaining before 5-minute lockdown.`
          );
        } else {
          setStatusMessage('');
        }
      }
    } catch {
      setStatusPhase('ready');
    }
  }, []);

  // Re-sync immediately on mount, tab wake, or window focus so switching devices/tabs stays authoritative
  useEffect(() => {
    void syncLockoutStatus();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncLockoutStatus();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncLockoutStatus]);

  // Live 250ms countdown ticker during 5-minute lockout + automatic server verification at 00:00
  useEffect(() => {
    if (statusPhase !== 'locked' || !lockedUntilClientMs) return;

    const timer = setInterval(() => {
      const left = Math.max(0, lockedUntilClientMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(timer);
        void syncLockoutStatus();
      }
    }, 250);

    // Periodic server heartbeat sync every 15s to prevent client clock tampering
    const serverSync = setInterval(() => {
      void syncLockoutStatus();
    }, 15_000);

    return () => {
      clearInterval(timer);
      clearInterval(serverSync);
    };
  }, [statusPhase, lockedUntilClientMs, syncLockoutStatus]);

  const handleSubmitPin = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (statusPhase !== 'ready' || !pinInput.trim()) return;

      setStatusPhase('verifying');
      try {
        const res = await fetch('/api/red-protocol/auth/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: pinInput.trim() }),
        });
        const data = await res.json();

        const maxAtt = Number(data.maxAttempts) || DEFAULT_MAX_ATTEMPTS;
        const failed = Number(data.consecutiveFailedAttempts) || 0;
        setMaxAttempts(maxAtt);
        setFailedAttempts(failed);

        if (res.ok && data.authenticated && data.token) {
          setPinInput('');
          setFailedAttempts(0);
          setStatusPhase('granted');
          setStatusMessage('ACCESS GRANTED');
          playRedProtocolActivationSound();
          setTimeout(() => {
            onAuthenticated(data.token, Number(data.idleTimeoutMinutes) || 15);
          }, 950);
          return;
        }

        setPinInput('');

        // 3 consecutive failures -> immediate 5-minute server-persisted security lockdown
        if (data.locked || res.status === 423) {
          const lockRemaining = Number(data.remainingMs) || 5 * 60 * 1000;
          setLockedUntilClientMs(Date.now() + lockRemaining);
          setRemainingMs(lockRemaining);
          setStatusPhase('locked');
          setStatusMessage('SECURITY LOCKDOWN ACTIVE — TOO MANY FAILED LOGIN ATTEMPTS');
          playAccessDeniedSound();
          onSpeak?.('Security lockdown active, Sir. Too many failed login attempts. Access is suspended for five minutes.');
          return;
        }

        // Failed attempt 1 or 2 -> remain unlocked and show remaining attempts cleanly
        const attemptsLeft = Math.max(0, Number(data.remainingAttempts ?? maxAtt - failed));
        setStatusPhase('ready');
        setStatusMessage(
          `Incorrect PIN (${failed}/${maxAtt}). ${attemptsLeft} ${
            attemptsLeft === 1 ? 'attempt' : 'attempts'
          } remaining before 5-minute security lockdown.`
        );
        playAccessDeniedSound();
        onSpeak?.(
          `Incorrect clearance PIN, Sir. You have ${attemptsLeft} ${
            attemptsLeft === 1 ? 'attempt' : 'attempts'
          } remaining before security lockdown.`
        );
      } catch {
        setStatusPhase('ready');
        setStatusMessage('Unable to verify clearance with security server.');
      }
    },
    [pinInput, statusPhase, onAuthenticated, onSpeak]
  );

  const appendDigit = (digit: string) => {
    if (statusPhase !== 'ready') return;
    setPinInput((prev) => (prev.length < 12 ? prev + digit : prev));
  };

  const backspaceDigit = () => {
    if (statusPhase !== 'ready') return;
    setPinInput((prev) => prev.slice(0, -1));
  };

  // Dedicated Futuristic Black, Neon Lime-Green & Silver Security Lockdown Screen
  if (statusPhase === 'locked') {
    return (
      <SecurityLockdownScreen
        remainingMs={remainingMs}
        maxAttempts={maxAttempts}
        onReturnBlueMode={onCancel}
      />
    );
  }

  return (
    <div className="min-h-screen w-full red-hud-bg text-red-100 font-hud flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden select-none">
      {/* Top Crimson Accent Line */}
      <div className="fixed top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_14px_#ef4444]" />

      <div className="w-full max-w-md red-hud-panel red-corner-brackets rounded-xl p-5 sm:p-7 space-y-5 relative z-10">
        {/* Top Security Header */}
        <div className="flex items-center justify-between border-b border-red-500/30 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-600/20 border border-red-500/70 flex items-center justify-center glow-red-sm">
              {statusPhase === 'granted' ? (
                <Unlock className="w-5 h-5 text-emerald-400" />
              ) : (
                <Lock className="w-5 h-5 text-red-400" />
              )}
            </div>
            <div>
              <h1 className="font-display font-extrabold text-sm sm:text-base tracking-widest text-red-200 glow-text-red uppercase">
                RED PROTOCOL
              </h1>
              <p className="text-[10px] font-mono text-red-400/80 tracking-widest uppercase">
                RESTRICTED SECURITY CLEARANCE GATE
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-red-950/60 border border-red-500/35 text-[10px] font-mono text-red-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>BLUE MODE</span>
          </button>
        </div>

        {/* ACCESS GRANTED STATE */}
        {statusPhase === 'granted' ? (
          <div className="py-10 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto animate-bounce" />
            <div className="font-display font-black text-xl tracking-[0.22em] text-emerald-300 uppercase">
              ACCESS GRANTED
            </div>
            <p className="text-xs font-mono text-red-200/80">
              Initializing Red Protocol Crimson HUD &amp; Security Modules...
            </p>
          </div>
        ) : (
          /* PIN ENTRY STATE */
          <form onSubmit={handleSubmitPin} className="space-y-4">
            <div className="text-center space-y-1">
              <div className="font-display font-extrabold text-lg tracking-[0.2em] text-red-100 glow-text-red uppercase">
                PLEASE ENTER PIN
              </div>
              <p className="text-[11px] font-mono text-red-400/80">
                Enter your numeric clearance code to activate Red Protocol.
              </p>
            </div>

            {/* Attempt Counter Bar (3-Attempt Protection) */}
            <div className="flex items-center justify-between text-[11px] font-mono text-red-300/85 px-1">
              <span>Security Threshold</span>
              <span className="tabular-nums">
                {Math.max(0, maxAttempts - failedAttempts)} / {maxAttempts} attempts available
              </span>
            </div>

            {/* Masked Numeric Input */}
            <div className="space-y-2">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                autoFocus
                disabled={statusPhase !== 'ready'}
                value={pinInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 12);
                  setPinInput(digitsOnly);
                }}
                placeholder="••••"
                aria-label="Red Protocol Security PIN"
                className="w-full text-center font-mono text-2xl tracking-[0.55em] bg-black/75 border-2 border-red-500/60 focus:border-red-400 rounded-xl py-3 px-4 text-red-100 placeholder:text-red-900 focus:outline-none shadow-[inset_0_0_18px_rgba(239,68,68,0.18)]"
              />
              {statusMessage && (
                <div className="p-2.5 rounded-lg bg-amber-950/45 border border-amber-500/50 text-amber-200 text-[11px] font-mono flex items-center justify-center gap-2 text-center">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}
            </div>

            {/* Tactical Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 font-mono">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={statusPhase !== 'ready'}
                  onClick={() => appendDigit(digit)}
                  className="py-2.5 rounded-lg bg-red-950/45 hover:bg-red-900/65 border border-red-500/35 hover:border-red-400 text-red-100 text-base font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-40"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={statusPhase !== 'ready'}
                onClick={() => setPinInput('')}
                className="py-2.5 rounded-lg bg-black/60 hover:bg-red-950/50 border border-red-500/25 text-red-400 text-xs font-bold uppercase cursor-pointer disabled:opacity-40"
              >
                CLR
              </button>
              <button
                type="button"
                disabled={statusPhase !== 'ready'}
                onClick={() => appendDigit('0')}
                className="py-2.5 rounded-lg bg-red-950/45 hover:bg-red-900/65 border border-red-500/35 hover:border-red-400 text-red-100 text-base font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-40"
              >
                0
              </button>
              <button
                type="button"
                disabled={statusPhase !== 'ready'}
                onClick={backspaceDigit}
                className="py-2.5 rounded-lg bg-black/60 hover:bg-red-950/50 border border-red-500/25 text-red-300 flex items-center justify-center cursor-pointer disabled:opacity-40"
                title="Backspace"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              disabled={statusPhase !== 'ready' || pinInput.length < 4}
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-display font-bold text-xs tracking-[0.2em] uppercase transition-all shadow-[0_0_22px_rgba(239,68,68,0.5)] cursor-pointer"
            >
              {statusPhase === 'verifying'
                ? 'VERIFYING CLEARANCE...'
                : statusPhase === 'checking'
                ? 'SYNCING SECURITY STATE...'
                : 'AUTHENTICATE & ACTIVATE'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
