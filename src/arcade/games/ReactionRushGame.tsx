import React, { useEffect, useState, useRef, useCallback } from 'react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import { RotateCcw, Crosshair, Pause, Play } from 'lucide-react';

interface TargetDot {
  id: string;
  xPct: number;
  yPct: number;
  sizePx: number;
  spawnedAt: number;
}

const TOTAL_ROUNDS = 10;

export const ReactionRushGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const [phase, setPhase] = useState<'ready' | 'countdown' | 'playing' | 'paused' | 'gameover'>('ready');
  const [countdownVal, setCountdownVal] = useState(3);
  const [round, setRound] = useState(0);
  const [dots, setDots] = useState<TargetDot[]>([]);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [finalScore, setFinalScore] = useState(0);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const timesRef = useRef<number[]>([]);
  timesRef.current = reactionTimes;
  const pausedAtRef = useRef<number | null>(null);

  const togglePause = useCallback(() => {
    if (phase === 'playing') {
      pausedAtRef.current = performance.now();
      setPhase('paused');
    } else if (phase === 'paused') {
      const pauseDuration = pausedAtRef.current ? performance.now() - pausedAtRef.current : 0;
      pausedAtRef.current = null;
      setDots((prev) => prev.map((d) => ({ ...d, spawnedAt: d.spawnedAt + pauseDuration })));
      setPhase('playing');
    }
  }, [phase]);

  const spawnRoundDots = useCallback(
    (roundNum: number) => {
      const count = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 3 : 2;
      const sizePx = difficulty === 'easy' ? 56 : difficulty === 'hard' ? 40 : 48;
      const now = performance.now();
      const created: TargetDot[] = [];

      for (let i = 0; i < count; i++) {
        // Spread dots so they never overlap heavily on small mobile screens
        let xPct = 15 + Math.random() * 70;
        let yPct = 15 + Math.random() * 70;
        for (let attempt = 0; attempt < 8; attempt++) {
          const tooClose = created.some((d) => Math.hypot(d.xPct - xPct, d.yPct - yPct) < 22);
          if (!tooClose) break;
          xPct = 14 + Math.random() * 72;
          yPct = 14 + Math.random() * 72;
        }
        created.push({
          id: `dot_${roundNum}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          xPct,
          yPct,
          sizePx,
          spawnedAt: now,
        });
      }
      setDots(created);
    },
    [difficulty]
  );

  const startGame = useCallback(() => {
    setRound(1);
    setDots([]);
    setReactionTimes([]);
    timesRef.current = [];
    setLastMs(null);
    setFinalScore(0);
    setCountdownVal(3);
    setPhase('countdown');
    onGameStart();
    arcadeSfx.tick(soundRef.current);
  }, [onGameStart]);

  // 3, 2, 1 Countdown before starting
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdownVal <= 0) {
      setPhase('playing');
      arcadeSfx.start(soundRef.current);
      spawnRoundDots(1);
      return;
    }
    const timer = setTimeout(() => {
      const next = countdownVal - 1;
      setCountdownVal(next);
      if (next > 0) arcadeSfx.tick(soundRef.current);
    }, 750);
    return () => clearTimeout(timer);
  }, [phase, countdownVal, spawnRoundDots]);

  const handleTapDot = (dot: TargetDot) => {
    if (phase !== 'playing') return;
    const elapsedMs = Math.max(40, Math.round(performance.now() - dot.spawnedAt));
    setLastMs(elapsedMs);
    const updatedTimes = [...timesRef.current, elapsedMs];
    timesRef.current = updatedTimes;
    setReactionTimes(updatedTimes);
    arcadeSfx.pop(soundRef.current);

    const remaining = dots.filter((d) => d.id !== dot.id);
    if (remaining.length > 0) {
      setDots(remaining);
      return;
    }

    // Completed wave
    if (round >= TOTAL_ROUNDS) {
      const avgMs = Math.round(updatedTimes.reduce((a, b) => a + b, 0) / updatedTimes.length);
      const diffMult = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 1.5 : 1.25;
      const computedScore = Math.max(100, Math.round(Math.max(120, 1250 - avgMs) * diffMult));
      setFinalScore(computedScore);
      setDots([]);
      setPhase('gameover');
      arcadeSfx.win(soundRef.current);
      onGameEnd(computedScore, avgMs, `${avgMs}ms avg`);
    } else {
      const nextRound = round + 1;
      setRound(nextRound);
      spawnRoundDots(nextRound);
    }
  };

  const avgMs =
    reactionTimes.length > 0
      ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
      : null;
  const fastestMs = reactionTimes.length > 0 ? Math.min(...reactionTimes) : null;

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* HUD */}
      <div className="w-full max-w-[380px] flex items-center justify-between text-xs font-mono bg-black/75 border border-slate-700/80 rounded-lg px-3 py-2">
        <div className="flex items-center gap-3">
          <span>
            <span className="text-slate-400">WAVE </span>
            <span className="text-sky-300 font-bold tabular-nums">
              {phase === 'ready' ? 0 : round}/{TOTAL_ROUNDS}
            </span>
          </span>
          <span>
            <span className="text-slate-400">AVG </span>
            <span className="text-lime-400 font-bold tabular-nums">{avgMs !== null ? `${avgMs}ms` : '--'}</span>
          </span>
          {lastMs !== null && (
            <span className="text-slate-300 tabular-nums hidden sm:inline">Last: {lastMs}ms</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              className="px-2.5 py-1 rounded bg-slate-900 border border-slate-600 text-lime-300 flex items-center gap-1 cursor-pointer"
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startGame}
            className="px-2.5 py-1 rounded bg-slate-900 border border-slate-600 text-sky-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Reflex Arena */}
      <div className="relative w-full max-w-[380px] h-[360px] sm:h-[400px] rounded-xl bg-[#030705] border border-sky-400/50 shadow-[0_0_24px_rgba(56,189,248,0.16)] overflow-hidden select-none touch-none">
        {/* Background radar crosshair */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-15">
          <div className="w-48 h-48 rounded-full border border-lime-400" />
          <div className="absolute w-24 h-24 rounded-full border border-sky-400" />
        </div>

        {/* Active Target Dots */}
        {phase === 'playing' &&
          dots.map((dot) => (
            <button
              key={dot.id}
              type="button"
              aria-label="Tap target dot"
              onPointerDown={(e) => {
                e.preventDefault();
                handleTapDot(dot);
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime-400 border-2 border-white shadow-[0_0_20px_rgba(163,230,53,0.9)] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{
                left: `${dot.xPct}%`,
                top: `${dot.yPct}%`,
                width: `${dot.sizePx}px`,
                height: `${dot.sizePx}px`,
              }}
            >
              <Crosshair className="w-5 h-5 text-black" />
            </button>
          ))}

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center p-6 text-center gap-3">
            <div className="font-display font-black text-2xl tracking-widest text-sky-300">REACTION RUSH</div>
            <p className="text-xs font-mono text-slate-300 max-w-[260px]">
              3-2-1 countdown! Tap every neon dot as fast as possible across {TOTAL_ROUNDS} waves to measure your millisecond reaction speed.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Start Countdown
            </button>
          </div>
        )}

        {phase === 'countdown' && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2">
            <span className="text-xs font-mono text-slate-400 tracking-widest uppercase">Get Ready</span>
            <div className="font-display font-black text-7xl text-lime-400 glow-text-lime tabular-nums">
              {countdownVal}
            </div>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-3">
            <div className="font-display font-bold text-xl tracking-widest text-slate-100">PAUSED</div>
            <button
              type="button"
              onClick={togglePause}
              className="px-5 py-2.5 rounded-lg bg-lime-400 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Resume Rush
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="font-display font-black text-2xl tracking-widest text-lime-400">REFLEX REPORT</div>
            <div className="grid grid-cols-2 gap-3 w-full max-w-[260px] font-mono text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700">
                <div className="text-slate-400">AVG REACTION</div>
                <div className="text-lg font-bold text-lime-400 tabular-nums">{avgMs} ms</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700">
                <div className="text-slate-400">FASTEST TAP</div>
                <div className="text-lg font-bold text-sky-300 tabular-nums">{fastestMs} ms</div>
              </div>
            </div>
            <div className="font-mono text-sm text-slate-200">
              Final Score: <span className="text-lime-400 font-bold tabular-nums">{finalScore}</span> · Best:{' '}
              <span className="text-slate-100 font-bold tabular-nums">{Math.max(highScore, finalScore)}</span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Run Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
