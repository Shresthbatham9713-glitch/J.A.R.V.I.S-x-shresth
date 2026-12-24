import React, { useEffect, useState, useRef, useCallback } from 'react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';

interface ActiveHamster {
  holeIndex: number;
  isGolden: boolean;
  expiresAt: number;
  popped?: boolean;
}

const CHALLENGE_SECONDS = 60;

// Cute, original cartoon-only SVG hamster (zero violence, cheerful pop animation)
const CuteHamsterSvg: React.FC<{ golden: boolean; popped?: boolean }> = ({ golden, popped }) => (
  <svg
    viewBox="0 0 80 80"
    className={`w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-150 ${
      popped ? 'scale-110 opacity-0' : 'scale-100 opacity-100'
    }`}
    aria-hidden="true"
  >
    {/* Ears */}
    <circle cx="22" cy="24" r="10" fill={golden ? '#facc15' : '#d97706'} />
    <circle cx="58" cy="24" r="10" fill={golden ? '#facc15' : '#d97706'} />
    <circle cx="22" cy="24" r="5.5" fill="#fbcfe8" />
    <circle cx="58" cy="24" r="5.5" fill="#fbcfe8" />
    {/* Head & plump cheeks */}
    <ellipse cx="40" cy="46" rx="26" ry="23" fill={golden ? '#fde047' : '#f59e0b'} />
    <ellipse cx="40" cy="54" rx="19" ry="13" fill="#fef3c7" />
    {/* Rosy cheeks */}
    <circle cx="23" cy="50" r="4.5" fill="#f472b6" opacity="0.6" />
    <circle cx="57" cy="50" r="4.5" fill="#f472b6" opacity="0.6" />
    {/* Cute sparkling eyes */}
    <circle cx="31" cy="42" r="4" fill="#0f172a" />
    <circle cx="49" cy="42" r="4" fill="#0f172a" />
    <circle cx="32.5" cy="40.5" r="1.4" fill="#ffffff" />
    <circle cx="50.5" cy="40.5" r="1.4" fill="#ffffff" />
    {/* Tiny nose & happy smile */}
    <ellipse cx="40" cy="48" rx="3.2" ry="2.3" fill="#f43f5e" />
    <path d="M35 53 Q40 57 45 53" stroke="#78350f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    {/* Cute paws on rim */}
    <ellipse cx="26" cy="65" rx="6" ry="4" fill="#fde68a" />
    <ellipse cx="54" cy="65" rx="6" ry="4" fill="#fde68a" />
  </svg>
);

export const HamsterPopGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const holeCount = difficulty === 'easy' ? 6 : 9;
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [timeLeft, setTimeLeft] = useState(CHALLENGE_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hamsters, setHamsters] = useState<ActiveHamster[]>([]);
  const [feedback, setFeedback] = useState<{ hole: number; text: string; good: boolean } | null>(null);

  const scoreRef = useRef(0);
  scoreRef.current = score;
  const hitsRef = useRef(0);
  hitsRef.current = hits;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const startGame = useCallback(() => {
    setScore(0);
    setCombo(0);
    setHits(0);
    setMisses(0);
    setTimeLeft(CHALLENGE_SECONDS);
    setHamsters([]);
    setFeedback(null);
    setPhase('playing');
    onGameStart();
    arcadeSfx.start(soundRef.current);
  }, [onGameStart]);

  const togglePause = useCallback(() => {
    setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
  }, []);

  // 60-second challenge countdown timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setPhase('gameover');
          setHamsters([]);
          arcadeSfx.win(soundRef.current);
          onGameEnd(scoreRef.current, hitsRef.current, `${hitsRef.current} tapped`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, onGameEnd]);

  // Spawn & despawn cartoon hamsters based on difficulty
  useEffect(() => {
    if (phase !== 'playing') return;
    const spawnIntervalMs = difficulty === 'easy' ? 760 : difficulty === 'hard' ? 430 : 580;
    const stayDurationMs = difficulty === 'easy' ? 1350 : difficulty === 'hard' ? 760 : 1020;
    const maxConcurrent = difficulty === 'easy' ? 2 : difficulty === 'hard' ? 3 : 2;

    const id = setInterval(() => {
      const now = Date.now();
      setHamsters((prev) => {
        const alive = prev.filter((h) => !h.popped && h.expiresAt > now);
        if (alive.length >= maxConcurrent) return alive;

        const used = new Set(alive.map((h) => h.holeIndex));
        const available: number[] = [];
        for (let i = 0; i < holeCount; i++) {
          if (!used.has(i)) available.push(i);
        }
        if (available.length === 0) return alive;

        const chosen = available[Math.floor(Math.random() * available.length)];
        const isGolden = Math.random() < 0.16;
        return [
          ...alive,
          {
            holeIndex: chosen,
            isGolden,
            expiresAt: now + (isGolden ? stayDurationMs * 0.8 : stayDurationMs),
          },
        ];
      });
    }, spawnIntervalMs);

    return () => clearInterval(id);
  }, [phase, difficulty, holeCount]);

  const handleHoleTap = (holeIdx: number) => {
    if (phase !== 'playing') return;
    const found = hamsters.find((h) => h.holeIndex === holeIdx && !h.popped);

    if (found) {
      const nextCombo = combo + 1;
      const basePts = found.isGolden ? 25 : 10;
      const bonus = nextCombo >= 5 ? 5 : 0;
      const earned = basePts + bonus;

      setScore((s) => s + earned);
      setCombo(nextCombo);
      setHits((h) => h + 1);
      setHamsters((prev) => prev.map((h) => (h.holeIndex === holeIdx ? { ...h, popped: true } : h)));
      setFeedback({ hole: holeIdx, text: `+${earned}`, good: true });
      arcadeSfx.pop(soundRef.current);
      setTimeout(() => {
        setHamsters((prev) => prev.filter((h) => h.holeIndex !== holeIdx));
      }, 140);
    } else {
      // Penalty for tapping an empty hole
      setCombo(0);
      setMisses((m) => m + 1);
      setScore((s) => Math.max(0, s - 5));
      setFeedback({ hole: holeIdx, text: '-5', good: false });
      arcadeSfx.miss(soundRef.current);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3.5 w-full">
      {/* HUD */}
      <div className="w-full max-w-[380px] flex items-center justify-between text-xs font-mono bg-black/75 border border-slate-700/80 rounded-lg px-3 py-2">
        <div className="flex items-center gap-3">
          <span>
            <span className="text-slate-400">SCORE </span>
            <span className="text-lime-400 font-bold tabular-nums">{score}</span>
          </span>
          <span>
            <span className="text-slate-400">TIME </span>
            <span className={`font-bold tabular-nums ${timeLeft <= 10 ? 'text-rose-400' : 'text-sky-300'}`}>
              {timeLeft}s
            </span>
          </span>
          {combo >= 2 && (
            <span className="text-amber-300 font-bold flex items-center gap-0.5">
              <Sparkles className="w-3 h-3" />
              x{combo}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              className="p-1.5 rounded bg-slate-900 border border-slate-600 text-lime-400 cursor-pointer"
              aria-label={phase === 'paused' ? 'Resume' : 'Pause'}
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={startGame}
            className="p-1.5 rounded bg-slate-900 border border-slate-600 text-sky-400 cursor-pointer"
            aria-label="Restart Hamster Pop"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3x2 (Easy) or 3x3 (Medium/Hard) Burrow Arena */}
      <div className="relative w-full max-w-[380px] rounded-xl bg-gradient-to-b from-[#07110b] to-[#040806] border border-lime-400/45 p-4 shadow-[0_0_24px_rgba(163,230,53,0.14)] select-none">
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: holeCount }).map((_, idx) => {
            const active = hamsters.find((h) => h.holeIndex === idx);
            const showTip = feedback && feedback.hole === idx;
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleHoleTap(idx);
                }}
                className="relative h-24 sm:h-28 rounded-xl bg-black/75 border border-slate-700/80 hover:border-lime-400/50 flex flex-col items-center justify-end pb-2 overflow-hidden cursor-pointer active:scale-95 transition-transform"
              >
                {/* Pop-up cartoon hamster */}
                <div
                  className={`transition-transform duration-150 ${
                    active ? 'translate-y-1' : 'translate-y-24 pointer-events-none'
                  }`}
                >
                  {active && <CuteHamsterSvg golden={active.isGolden} popped={active.popped} />}
                </div>

                {/* Burrow rim */}
                <div className="w-4/5 h-3 rounded-full bg-slate-800 border border-lime-400/40 shrink-0" />

                {/* Floating score feedback */}
                {showTip && (
                  <span
                    className={`absolute top-1.5 right-2 text-xs font-mono font-bold ${
                      feedback.good ? 'text-lime-400' : 'text-rose-400'
                    }`}
                  >
                    {feedback.text}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-black/80 rounded-xl flex flex-col items-center justify-center p-6 text-center gap-3">
            <div className="font-display font-black text-2xl tracking-widest text-lime-400 glow-text-lime">
              HAMSTER POP
            </div>
            <p className="text-xs font-mono text-slate-300 max-w-[260px]">
              60-second challenge! Tap cute cartoon hamsters (+10, Golden +25) before they hide. Avoid empty holes (-5).
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Start 60s Challenge
            </button>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 bg-black/80 rounded-xl flex flex-col items-center justify-center gap-3">
            <div className="font-display font-bold text-xl text-slate-100">PAUSED</div>
            <button
              type="button"
              onClick={togglePause}
              className="px-5 py-2 rounded-lg bg-lime-400 text-black font-display font-bold text-xs uppercase cursor-pointer"
            >
              Resume
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/85 rounded-xl flex flex-col items-center justify-center gap-2.5 p-6 text-center">
            <div className="font-display font-black text-2xl tracking-widest text-lime-400">TIME UP!</div>
            <div className="font-mono text-xs text-slate-200 space-y-1">
              <div>
                Score: <span className="text-lime-400 font-bold text-base tabular-nums">{score}</span>
              </div>
              <div>
                Tapped: <span className="text-sky-300 font-bold">{hits}</span> · Empty Taps:{' '}
                <span className="text-rose-400 font-bold">{misses}</span>
              </div>
              <div>
                Personal Best: <span className="text-slate-100 font-bold tabular-nums">{Math.max(highScore, score)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
