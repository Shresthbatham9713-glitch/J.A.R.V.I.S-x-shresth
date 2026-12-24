import React from 'react';
import { ShieldAlert, Clock, ArrowLeft, Lock } from 'lucide-react';

interface SecurityLockdownScreenProps {
  remainingMs: number;
  totalDurationMs?: number;
  maxAttempts?: number;
  onReturnBlueMode: () => void;
}

const DEFAULT_LOCKOUT_MS = 5 * 60 * 1000;

export function formatLockdownCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SecurityLockdownScreen: React.FC<SecurityLockdownScreenProps> = ({
  remainingMs,
  totalDurationMs = DEFAULT_LOCKOUT_MS,
  maxAttempts = 3,
  onReturnBlueMode,
}) => {
  const clampedRemaining = Math.max(0, Math.min(totalDurationMs, remainingMs));
  const progressPercent = Math.max(0, Math.min(100, (clampedRemaining / totalDurationMs) * 100));

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="security-lockdown-title"
      aria-describedby="security-lockdown-reason"
      className="min-h-screen w-full lockdown-bg text-slate-200 font-hud flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden select-none"
    >
      {/* Top Neon Lime-Green & Silver Edge Line */}
      <div className="fixed top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-slate-500/40 via-lime-400 to-slate-400/40 shadow-[0_0_16px_rgba(163,230,53,0.75)]" />

      <div className="w-full max-w-lg lockdown-panel lockdown-brackets rounded-xl p-6 sm:p-8 space-y-6 relative z-10">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-700/70 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-lime-400/10 border border-lime-400/60 flex items-center justify-center glow-lime-sm shrink-0">
              <Lock className="w-5 h-5 text-lime-400" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-xs tracking-[0.22em] text-slate-300 uppercase truncate">
                J.A.R.V.I.S-x-shresth
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                Persistent Security Vault · Server Enforced
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onReturnBlueMode}
            className="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-500/50 hover:border-lime-400/60 text-xs font-mono text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-lime-400" />
            <span>Blue Mode</span>
          </button>
        </div>

        {/* Core Alert Emblem & Mandatory Lockdown Headlines */}
        <div className="text-center space-y-3 pt-1">
          <div className="w-16 h-16 mx-auto rounded-full bg-black border-2 border-lime-400 flex items-center justify-center glow-lime-md">
            <ShieldAlert className="w-8 h-8 text-lime-400" />
          </div>

          <div className="space-y-1.5">
            <h1
              id="security-lockdown-title"
              className="font-display font-black text-xl sm:text-2xl tracking-[0.14em] text-lime-400 glow-text-lime uppercase text-balance"
            >
              SECURITY LOCKDOWN ACTIVE
            </h1>
            <p
              id="security-lockdown-reason"
              className="font-display font-semibold text-xs sm:text-sm tracking-[0.16em] text-slate-200 uppercase"
            >
              TOO MANY FAILED LOGIN ATTEMPTS
            </p>
          </div>

          <p className="text-xs font-mono text-slate-400 max-w-sm mx-auto leading-relaxed">
            Authentication was automatically suspended after {maxAttempts} consecutive incorrect attempts. All login inputs are disabled until the server cooldown finishes.
          </p>
        </div>

        {/* Authoritative Live Countdown Display (05:00 -> 00:00) */}
        <div className="p-5 rounded-xl bg-black/90 border border-slate-600/60 space-y-3.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-lime-400" />
              <span>Cooldown Timer</span>
            </span>
            <span className="text-lime-400 tabular-nums">
              {Math.ceil(clampedRemaining / 1000)}s remaining
            </span>
          </div>

          <div
            aria-live="polite"
            className="text-center font-mono font-black text-5xl sm:text-6xl tracking-[0.18em] text-lime-400 tabular-nums glow-text-lime py-1"
          >
            {formatLockdownCountdown(clampedRemaining)}
          </div>

          {/* Silver & Neon Lime-Green Progress Track */}
          <div className="w-full h-2 rounded-full bg-slate-800/90 overflow-hidden border border-slate-700/80">
            <div
              className="h-full bg-gradient-to-r from-lime-500 via-lime-400 to-slate-200 transition-[width] duration-200 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Cross-Device Persistence & Auto-Restore Notice */}
        <div className="border-t border-slate-800 pt-4 text-center space-y-1 text-[11px] font-mono text-slate-400">
          <p className="text-slate-300">
            Synced to authoritative server database timestamps across all devices.
          </p>
          <p>
            Refreshing, closing the browser, logging out, or switching devices will not reset this timer. Login access restores automatically at 00:00.
          </p>
        </div>
      </div>
    </div>
  );
};
