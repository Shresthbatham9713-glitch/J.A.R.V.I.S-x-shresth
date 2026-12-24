import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Cpu,
  Shield,
  Zap,
  Flame,
  Compass,
  Radar,
  Atom,
  Rocket,
  Crown,
  Gem,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';

interface MemoryCard {
  uid: number;
  symbolId: number;
  matched: boolean;
  flipped: boolean;
}

const SYMBOLS = [
  { id: 0, Icon: Cpu, color: 'text-lime-400', label: 'Core' },
  { id: 1, Icon: Shield, color: 'text-sky-400', label: 'Shield' },
  { id: 2, Icon: Zap, color: 'text-amber-300', label: 'Arc' },
  { id: 3, Icon: Flame, color: 'text-orange-400', label: 'Plasma' },
  { id: 4, Icon: Compass, color: 'text-emerald-300', label: 'Nav' },
  { id: 5, Icon: Radar, color: 'text-cyan-300', label: 'Radar' },
  { id: 6, Icon: Atom, color: 'text-lime-300', label: 'Atom' },
  { id: 7, Icon: Rocket, color: 'text-sky-300', label: 'Thrust' },
  { id: 8, Icon: Crown, color: 'text-yellow-300', label: 'Crown' },
  { id: 9, Icon: Gem, color: 'text-slate-200', label: 'Prism' },
];

const DIFF_CONFIG = {
  easy: { pairs: 6, cols: 'grid-cols-3 sm:grid-cols-4', label: '3×4 (6 Pairs)' },
  medium: { pairs: 8, cols: 'grid-cols-4', label: '4×4 (8 Pairs)' },
  hard: { pairs: 10, cols: 'grid-cols-4 sm:grid-cols-5', label: '4×5 (10 Pairs)' },
} as const;

function buildDeck(pairs: number): MemoryCard[] {
  const chosen = SYMBOLS.slice(0, pairs);
  const deck: MemoryCard[] = [];
  let uid = 0;
  for (const sym of chosen) {
    deck.push({ uid: uid++, symbolId: sym.id, matched: false, flipped: false });
    deck.push({ uid: uid++, symbolId: sym.id, matched: false, flipped: false });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const MemoryMatchGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const cfg = DIFF_CONFIG[difficulty];
  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'won'>('ready');
  const [cards, setCards] = useState<MemoryCard[]>(() => buildDeck(cfg.pairs));
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  const flipTimerRef = useRef<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const clearPendingFlip = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  }, []);

  const resetBoard = useCallback(
    (autoStart: boolean) => {
      clearPendingFlip();
      setCards(buildDeck(DIFF_CONFIG[difficulty].pairs));
      setSelected([]);
      setMoves(0);
      setStreak(0);
      setScore(0);
      setElapsedSec(0);
      setIsLocked(false);
      if (autoStart) {
        setStatus('playing');
        arcadeSfx.start(soundRef.current);
        onGameStart();
      } else {
        setStatus('ready');
      }
    },
    [difficulty, clearPendingFlip, onGameStart]
  );

  useEffect(() => {
    resetBoard(false);
    return clearPendingFlip;
  }, [difficulty, resetBoard, clearPendingFlip]);

  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const handleCardTap = (index: number) => {
    if (status === 'ready') {
      setStatus('playing');
      arcadeSfx.start(soundRef.current);
      onGameStart();
    } else if (status !== 'playing') {
      return;
    }

    if (isLocked) return;
    const card = cards[index];
    if (!card || card.flipped || card.matched) return;

    arcadeSfx.move(soundRef.current);
    const nextCards = cards.map((c, idx) => (idx === index ? { ...c, flipped: true } : c));
    const nextSelected = [...selected, index];
    setCards(nextCards);
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      const [firstIdx, secondIdx] = nextSelected;
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (nextCards[firstIdx].symbolId === nextCards[secondIdx].symbolId) {
        const nextStreak = streak + 1;
        const gain = 100 + nextStreak * 25;
        const nextScore = score + gain;
        setStreak(nextStreak);
        setScore(nextScore);
        arcadeSfx.match(soundRef.current);

        const matchedCards = nextCards.map((c, idx) =>
          idx === firstIdx || idx === secondIdx ? { ...c, matched: true, flipped: true } : c
        );
        setCards(matchedCards);
        setSelected([]);

        if (matchedCards.every((c) => c.matched)) {
          const timeBonus = Math.max(0, 300 - elapsedSec * 3);
          const efficiencyBonus = Math.max(0, (cfg.pairs * 3 - nextMoves) * 20);
          const finalScore = nextScore + timeBonus + efficiencyBonus;
          setScore(finalScore);
          setStatus('won');
          arcadeSfx.win(soundRef.current);
          onGameEnd(finalScore, nextMoves, `${nextMoves} moves`);
        }
      } else {
        setStreak(0);
        setIsLocked(true);
        arcadeSfx.miss(soundRef.current);
        flipTimerRef.current = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c, idx) =>
              idx === firstIdx || idx === secondIdx ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
          setIsLocked(false);
          flipTimerRef.current = null;
        }, 680);
      }
    }
  };

  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center gap-4">
      {/* HUD strip */}
      <div className="w-full grid grid-cols-4 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/30 rounded-xl px-2 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Score</div>
          <div className="text-base sm:text-lg font-mono font-black text-lime-300 tabular-nums">{score}</div>
        </div>
        <div className="bg-black/75 border border-slate-500/30 rounded-xl px-2 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Moves</div>
          <div className="text-base sm:text-lg font-mono font-bold text-slate-100 tabular-nums">{moves}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/30 rounded-xl px-2 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Pairs</div>
          <div className="text-base sm:text-lg font-mono font-bold text-sky-300 tabular-nums">
            {matchedPairs}/{cfg.pairs}
          </div>
        </div>
        <div className="bg-black/75 border border-slate-500/30 rounded-xl px-2 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Time</div>
          <div className="text-base sm:text-lg font-mono font-bold text-slate-200 tabular-nums">{elapsedSec}s</div>
        </div>
      </div>

      {/* Card Grid */}
      <div className="relative w-full p-3 sm:p-4 rounded-2xl bg-[#050a07] border border-lime-400/25 shadow-[0_0_30px_rgba(163,230,53,0.08)]">
        <div className={`grid ${cfg.cols} gap-2.5 sm:gap-3`}>
          {cards.map((card, idx) => {
            const sym = SYMBOLS[card.symbolId];
            const Icon = sym.Icon;
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardTap(idx)}
                disabled={status === 'paused' || status === 'won'}
                aria-label={revealed ? sym.label : `Hidden card ${idx + 1}`}
                className={`aspect-square rounded-xl border transition-all duration-200 flex flex-col items-center justify-center gap-1 select-none cursor-pointer active:scale-95 ${
                  card.matched
                    ? 'bg-lime-950/50 border-lime-400/70 shadow-[0_0_16px_rgba(163,230,53,0.28)]'
                    : revealed
                    ? 'bg-slate-900 border-sky-400/80 shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                    : 'bg-gradient-to-br from-slate-950 to-slate-900 border-slate-700/70 hover:border-lime-400/50'
                }`}
              >
                {revealed ? (
                  <>
                    <Icon className={`w-7 h-7 sm:w-8 sm:h-8 ${sym.color}`} />
                    <span className="text-[9px] font-mono uppercase tracking-wider text-slate-300">
                      {sym.label}
                    </span>
                  </>
                ) : (
                  <div className="w-7 h-7 rounded-lg border border-lime-400/30 bg-lime-400/5 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-lime-400/60" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Paused Overlay */}
        {status === 'paused' && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-lg font-display font-black tracking-widest text-lime-300 uppercase">
              PAUSED
            </div>
            <button
              type="button"
              onClick={() => setStatus('playing')}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> RESUME
            </button>
          </div>
        )}

        {/* Win Overlay */}
        {status === 'won' && (
          <div className="absolute inset-0 rounded-2xl bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
              NEURAL MATRIX SYNCHRONIZED
            </div>
            <div className="text-2xl font-display font-black text-lime-300">
              ALL PAIRS CLEARED!
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-slate-300">
              <span>Score: <strong className="text-lime-300">{score}</strong></span>
              <span>Moves: <strong className="text-sky-300">{moves}</strong></span>
              <span>Best: <strong className="text-slate-100">{Math.max(highScore, score)}</strong></span>
            </div>
            <button
              type="button"
              onClick={() => resetBoard(true)}
              className="mt-1 px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-mono font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full flex items-center justify-between gap-2 text-xs font-mono">
        <span className="text-slate-400">{cfg.label} • Best: {highScore}</span>
        <div className="flex items-center gap-2">
          {status === 'playing' || status === 'paused' ? (
            <button
              type="button"
              onClick={() => setStatus((s) => (s === 'paused' ? 'playing' : 'paused'))}
              className="px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400 text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {status === 'paused' ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => resetBoard(true)}
            className="px-3.5 py-2 rounded-lg bg-lime-400/15 border border-lime-400/50 hover:bg-lime-400/25 text-lime-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>
    </div>
  );
};
