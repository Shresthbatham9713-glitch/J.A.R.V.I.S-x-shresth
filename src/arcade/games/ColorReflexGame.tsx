import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';

interface ColorDef {
  id: string;
  label: string;
  textClass: string;
  btnClass: string;
}

const PALETTE: ColorDef[] = [
  {
    id: 'lime',
    label: 'LIME',
    textClass: 'text-lime-400',
    btnClass: 'bg-lime-500/20 border-lime-400 text-lime-300 hover:bg-lime-400/30',
  },
  {
    id: 'blue',
    label: 'BLUE',
    textClass: 'text-sky-400',
    btnClass: 'bg-sky-500/20 border-sky-400 text-sky-300 hover:bg-sky-400/30',
  },
  {
    id: 'red',
    label: 'RED',
    textClass: 'text-rose-400',
    btnClass: 'bg-rose-500/20 border-rose-400 text-rose-300 hover:bg-rose-400/30',
  },
  {
    id: 'amber',
    label: 'GOLD',
    textClass: 'text-amber-300',
    btnClass: 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-400/30',
  },
  {
    id: 'violet',
    label: 'VIOLET',
    textClass: 'text-violet-400',
    btnClass: 'bg-violet-500/20 border-violet-400 text-violet-300 hover:bg-violet-400/30',
  },
  {
    id: 'silver',
    label: 'SILVER',
    textClass: 'text-slate-100',
    btnClass: 'bg-slate-400/20 border-slate-300 text-slate-100 hover:bg-slate-400/30',
  },
];

const DIFF_CONFIG = {
  easy: { colorCount: 4, baseMs: 2800, minMs: 1200, lives: 3 },
  medium: { colorCount: 5, baseMs: 2200, minMs: 950, lives: 3 },
  hard: { colorCount: 6, baseMs: 1700, minMs: 750, lives: 2 },
} as const;

interface PromptItem {
  word: ColorDef;
  ink: ColorDef;
}

function generatePrompt(colors: ColorDef[]): PromptItem {
  const ink = colors[Math.floor(Math.random() * colors.length)];
  let word = colors[Math.floor(Math.random() * colors.length)];
  // Bias toward Stroop mismatch 75% of the time
  if (Math.random() < 0.75 && colors.length > 1) {
    while (word.id === ink.id) {
      word = colors[Math.floor(Math.random() * colors.length)];
    }
  }
  return { word, ink };
}

export const ColorReflexGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const cfg = DIFF_CONFIG[difficulty];
  const activeColors = PALETTE.slice(0, cfg.colorCount);

  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [prompt, setPrompt] = useState<PromptItem>(() => generatePrompt(activeColors));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState<number>(cfg.lives);
  const [timeLeftRatio, setTimeLeftRatio] = useState(1);
  const [feedback, setFeedback] = useState<'none' | 'good' | 'bad'>('none');

  const roundMsRef = useRef<number>(cfg.baseMs);
  const remainingMsRef = useRef<number>(cfg.baseMs);
  const scoreRef = useRef(0);
  const bestStreakRef = useRef(0);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const endGame = useCallback(
    (finalScore: number, topStreak: number) => {
      setStatus('over');
      arcadeSfx.gameOver(soundRef.current);
      onGameEnd(finalScore, topStreak, `${topStreak} max streak`);
    },
    [onGameEnd]
  );

  const nextQuestion = useCallback(
    (currentScore: number) => {
      const nextDuration = Math.max(cfg.minMs, cfg.baseMs - Math.floor(currentScore / 60) * 80);
      roundMsRef.current = nextDuration;
      remainingMsRef.current = nextDuration;
      setTimeLeftRatio(1);
      setPrompt(generatePrompt(PALETTE.slice(0, cfg.colorCount)));
    },
    [cfg.baseMs, cfg.colorCount, cfg.minMs]
  );

  const startGame = useCallback(() => {
    setScore(0);
    scoreRef.current = 0;
    setStreak(0);
    setBestStreak(0);
    bestStreakRef.current = 0;
    setLives(cfg.lives);
    setFeedback('none');
    roundMsRef.current = cfg.baseMs;
    remainingMsRef.current = cfg.baseMs;
    setTimeLeftRatio(1);
    setPrompt(generatePrompt(PALETTE.slice(0, cfg.colorCount)));
    setStatus('playing');
    arcadeSfx.start(soundRef.current);
    onGameStart();
  }, [cfg.baseMs, cfg.colorCount, cfg.lives, onGameStart]);

  useEffect(() => {
    setStatus('ready');
    setLives(cfg.lives);
    setPrompt(generatePrompt(PALETTE.slice(0, cfg.colorCount)));
  }, [cfg.colorCount, cfg.lives, difficulty]);

  // Smooth 60 FPS countdown bar
  useEffect(() => {
    if (status !== 'playing') return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(80, ts - lastTs);
      lastTs = ts;
      remainingMsRef.current -= dt;

      if (remainingMsRef.current <= 0) {
        arcadeSfx.miss(soundRef.current);
        setFeedback('bad');
        setStreak(0);
        setLives((prevLives) => {
          const next = prevLives - 1;
          if (next <= 0) {
            endGame(scoreRef.current, bestStreakRef.current);
            return 0;
          }
          nextQuestion(scoreRef.current);
          return next;
        });
      } else {
        setTimeLeftRatio(Math.max(0, remainingMsRef.current / roundMsRef.current));
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [status, endGame, nextQuestion]);

  const handlePick = (colorId: string) => {
    if (status !== 'playing') return;
    if (colorId === prompt.ink.id) {
      const nextStreak = streak + 1;
      const speedBonus = Math.round(timeLeftRatio * 25);
      const nextScore = score + 20 + nextStreak * 5 + speedBonus;
      const nextBest = Math.max(bestStreak, nextStreak);
      setScore(nextScore);
      scoreRef.current = nextScore;
      setStreak(nextStreak);
      setBestStreak(nextBest);
      bestStreakRef.current = nextBest;
      setFeedback('good');
      arcadeSfx.score(soundRef.current);
      nextQuestion(nextScore);
    } else {
      arcadeSfx.miss(soundRef.current);
      setFeedback('bad');
      setStreak(0);
      const nextLives = lives - 1;
      setLives(nextLives);
      if (nextLives <= 0) {
        endGame(scoreRef.current, bestStreakRef.current);
      } else {
        nextQuestion(scoreRef.current);
      }
    }
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center gap-4">
      {/* HUD */}
      <div className="w-full grid grid-cols-3 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Score</div>
          <div className="text-lg font-mono font-black text-lime-300 tabular-nums">{score}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Streak</div>
          <div className="text-lg font-mono font-black text-sky-300 tabular-nums">{streak}x</div>
        </div>
        <div className="bg-black/75 border border-rose-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Shields</div>
          <div className="text-lg font-mono font-bold text-rose-300">
            {'●'.repeat(lives)}
            <span className="text-slate-700">{'●'.repeat(Math.max(0, cfg.lives - lives))}</span>
          </div>
        </div>
      </div>

      {/* Arena */}
      <div className="relative w-full rounded-2xl bg-[#050a07] border border-lime-400/25 p-5 flex flex-col items-center gap-4">
        <div className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
          TAP THE <span className="text-lime-300 font-bold">INK COLOR</span> — IGNORE THE WORD
        </div>

        {/* Timer Bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
          <div
            className={`h-full transition-colors ${
              timeLeftRatio > 0.45 ? 'bg-lime-400' : timeLeftRatio > 0.22 ? 'bg-amber-400' : 'bg-rose-500'
            }`}
            style={{ width: `${Math.round(timeLeftRatio * 100)}%` }}
          />
        </div>

        {/* Word Display */}
        <div
          className={`w-full py-7 rounded-2xl border flex items-center justify-center bg-black/80 transition-colors ${
            feedback === 'good'
              ? 'border-lime-400/70'
              : feedback === 'bad'
              ? 'border-rose-500/70'
              : 'border-slate-800'
          }`}
        >
          <span className={`text-4xl sm:text-5xl font-display font-black tracking-widest ${prompt.ink.textClass}`}>
            {prompt.word.label}
          </span>
        </div>

        {/* Color Answer Grid */}
        <div className="w-full grid grid-cols-2 gap-2.5">
          {activeColors.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => handlePick(col.id)}
              disabled={status !== 'playing'}
              className={`min-h-[52px] rounded-xl border font-mono font-black tracking-wider text-sm transition-all active:scale-95 cursor-pointer ${col.btnClass}`}
            >
              {col.label}
            </button>
          ))}
        </div>

        {/* Ready Overlay */}
        {status === 'ready' && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <Zap className="w-9 h-9 text-lime-400" />
            <div className="text-xl font-display font-black text-lime-300 tracking-wider">COLOR REFLEX</div>
            <p className="text-xs font-mono text-slate-300 max-w-xs">
              Tap the button matching the <strong className="text-sky-300">display color</strong> of the text,
              not what the word spells.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-1 px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-mono font-black text-sm cursor-pointer"
            >
              START CHALLENGE
            </button>
          </div>
        )}

        {status === 'paused' && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="text-lg font-display font-black text-lime-300">PAUSED</div>
            <button
              type="button"
              onClick={() => setStatus('playing')}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> RESUME
            </button>
          </div>
        )}

        {status === 'over' && (
          <div className="absolute inset-0 rounded-2xl bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="text-xs font-mono text-rose-400 uppercase tracking-widest">REFLEX TEST COMPLETE</div>
            <div className="text-2xl font-display font-black text-lime-300">{score} PTS</div>
            <div className="text-xs font-mono text-slate-300">
              Max Streak: <strong className="text-sky-300">{bestStreak}x</strong> • Best:{' '}
              <strong className="text-slate-100">{Math.max(highScore, score)}</strong>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full flex items-center justify-between text-xs font-mono">
        <span className="text-slate-400">Best: {Math.max(highScore, score)}</span>
        <div className="flex items-center gap-2">
          {status === 'playing' || status === 'paused' ? (
            <button
              type="button"
              onClick={() => setStatus((s) => (s === 'paused' ? 'playing' : 'paused'))}
              className="px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {status === 'paused' ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={startGame}
            className="px-3.5 py-2 rounded-lg bg-lime-400/15 border border-lime-400/50 text-lime-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>
    </div>
  );
};
