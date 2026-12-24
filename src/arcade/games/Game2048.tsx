import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';

type Grid = number[][];
type Direction = 'up' | 'down' | 'left' | 'right';

function createEmptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: Grid, hardBias: number): Grid {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < hardBias ? 4 : 2;
  return next;
}

function slideRowLeft(row: number[]): { row: number[]; gained: number; moved: boolean } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, gained, moved };
}

function transpose(grid: Grid): Grid {
  return grid[0].map((_, c) => grid.map((row) => row[c]));
}

function reverseRows(grid: Grid): Grid {
  return grid.map((row) => [...row].reverse());
}

function applyMove(grid: Grid, dir: Direction): { grid: Grid; gained: number; moved: boolean } {
  let working = grid.map((r) => [...r]);
  if (dir === 'right') working = reverseRows(working);
  if (dir === 'up') working = transpose(working);
  if (dir === 'down') working = reverseRows(transpose(working));

  let gained = 0;
  let moved = false;
  const slid = working.map((row) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    if (res.moved) moved = true;
    return res.row;
  });

  let restored = slid;
  if (dir === 'right') restored = reverseRows(restored);
  if (dir === 'up') restored = transpose(restored);
  if (dir === 'down') restored = transpose(reverseRows(restored));

  return { grid: restored, gained, moved };
}

function hasMovesLeft(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

function getMaxTile(grid: Grid): number {
  let max = 0;
  for (const row of grid) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}

function tileStyle(val: number): string {
  switch (val) {
    case 0:
      return 'bg-slate-950/90 border-slate-800/80 text-transparent';
    case 2:
      return 'bg-slate-900 border-slate-600/80 text-slate-200';
    case 4:
      return 'bg-slate-800 border-slate-400/70 text-white';
    case 8:
      return 'bg-sky-950 border-sky-400/70 text-sky-200';
    case 16:
      return 'bg-sky-900 border-sky-300 text-sky-100';
    case 32:
      return 'bg-emerald-950 border-emerald-400 text-emerald-200';
    case 64:
      return 'bg-lime-950 border-lime-400 text-lime-200';
    case 128:
      return 'bg-lime-900/90 border-lime-300 text-lime-100 shadow-[0_0_12px_rgba(163,230,53,0.35)]';
    case 256:
      return 'bg-lime-600/85 border-lime-200 text-black font-black shadow-[0_0_15px_rgba(163,230,53,0.5)]';
    case 512:
      return 'bg-lime-400 border-white text-black font-black shadow-[0_0_18px_rgba(163,230,53,0.65)]';
    case 1024:
      return 'bg-sky-400 border-white text-black font-black shadow-[0_0_20px_rgba(56,189,248,0.75)]';
    default:
      return 'bg-gradient-to-br from-lime-300 via-sky-300 to-white border-white text-black font-black shadow-[0_0_24px_rgba(163,230,53,0.9)]';
  }
}

export const Game2048: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const fourSpawnRate = difficulty === 'hard' ? 0.25 : difficulty === 'medium' ? 0.14 : 0.08;
  const initBoard = useCallback(() => {
    let g = createEmptyGrid();
    g = addRandomTile(g, fourSpawnRate);
    g = addRandomTile(g, fourSpawnRate);
    return g;
  }, [fourSpawnRate]);

  const [grid, setGrid] = useState<Grid>(() => initBoard());
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [won2048, setWon2048] = useState(false);
  const [keepGoing, setKeepGoing] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const startedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const restartGame = useCallback(() => {
    setGrid(initBoard());
    setScore(0);
    setPaused(false);
    setWon2048(false);
    setKeepGoing(false);
    setGameOver(false);
    startedRef.current = true;
    arcadeSfx.start(soundRef.current);
    onGameStart();
  }, [initBoard, onGameStart]);

  const move = useCallback(
    (dir: Direction) => {
      if (paused || gameOver || (won2048 && !keepGoing)) return;
      if (!startedRef.current) {
        startedRef.current = true;
        onGameStart();
      }

      const res = applyMove(grid, dir);
      if (!res.moved) return;

      const withTile = addRandomTile(res.grid, fourSpawnRate);
      const nextScore = score + res.gained;
      const maxTile = getMaxTile(withTile);

      setGrid(withTile);
      setScore(nextScore);

      if (res.gained > 0) {
        arcadeSfx.score(soundRef.current);
      } else {
        arcadeSfx.move(soundRef.current);
      }

      if (maxTile >= 2048 && !won2048) {
        setWon2048(true);
        arcadeSfx.win(soundRef.current);
        onGameEnd(nextScore, maxTile, `${maxTile} tile`);
      } else if (!hasMovesLeft(withTile)) {
        setGameOver(true);
        arcadeSfx.gameOver(soundRef.current);
        onGameEnd(nextScore, maxTile, `${maxTile} tile`);
      }
    },
    [fourSpawnRate, gameOver, grid, keepGoing, onGameEnd, onGameStart, paused, score, won2048]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        move('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        move('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        move('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        move('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  const maxTile = getMaxTile(grid);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center gap-3.5">
      {/* HUD */}
      <div className="w-full grid grid-cols-3 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Score</div>
          <div className="text-lg font-mono font-black text-lime-300 tabular-nums">{score}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Max Tile</div>
          <div className="text-lg font-mono font-black text-sky-300 tabular-nums">{maxTile}</div>
        </div>
        <div className="bg-black/75 border border-slate-600/50 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Best</div>
          <div className="text-lg font-mono font-bold text-slate-100 tabular-nums">
            {Math.max(highScore, score)}
          </div>
        </div>
      </div>

      {/* Board */}
      <div
        className="relative w-full max-w-[340px] aspect-square p-3 rounded-2xl bg-[#050a07] border border-lime-400/30 touch-none select-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            move(dx > 0 ? 'right' : 'left');
          } else {
            move(dy > 0 ? 'down' : 'up');
          }
        }}
      >
        <div className="grid grid-cols-4 grid-rows-4 gap-2 w-full h-full">
          {grid.flat().map((val, idx) => (
            <div
              key={idx}
              className={`rounded-xl border flex items-center justify-center font-mono transition-all duration-100 ${tileStyle(
                val
              )} ${val >= 1024 ? 'text-base sm:text-lg' : val >= 128 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}
            >
              {val > 0 ? val : ''}
            </div>
          ))}
        </div>

        {paused && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="text-lg font-display font-black text-lime-300 tracking-widest">PAUSED</div>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> RESUME
            </button>
          </div>
        )}

        {won2048 && !keepGoing && (
          <div className="absolute inset-0 rounded-2xl bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="text-xs font-mono text-sky-400 uppercase tracking-widest">CORE FORGED</div>
            <div className="text-2xl font-display font-black text-lime-300">2048 ACHIEVED!</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setKeepGoing(true)}
                className="px-4 py-2 rounded-xl bg-sky-400 text-black font-mono font-bold text-xs cursor-pointer"
              >
                KEEP PLAYING
              </button>
              <button
                type="button"
                onClick={restartGame}
                className="px-4 py-2 rounded-xl bg-lime-400 text-black font-mono font-bold text-xs cursor-pointer"
              >
                NEW GAME
              </button>
            </div>
          </div>
        )}

        {gameOver && (
          <div className="absolute inset-0 rounded-2xl bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="text-xs font-mono text-rose-400 uppercase tracking-widest">NO MERGES LEFT</div>
            <div className="text-2xl font-display font-black text-slate-100">GAME OVER</div>
            <div className="text-xs font-mono text-slate-300">
              Score: <strong className="text-lime-300">{score}</strong> • Max Tile:{' '}
              <strong className="text-sky-300">{maxTile}</strong>
            </div>
            <button
              type="button"
              onClick={restartGame}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Mobile Touch D-Pad + Actions */}
      <div className="w-full flex items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-1.5 w-36">
          <div />
          <button
            type="button"
            onClick={() => move('up')}
            aria-label="Slide Up"
            className="h-11 rounded-lg bg-slate-900 border border-slate-700 active:bg-lime-400 active:text-black text-lime-300 flex items-center justify-center cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => move('left')}
            aria-label="Slide Left"
            className="h-11 rounded-lg bg-slate-900 border border-slate-700 active:bg-lime-400 active:text-black text-lime-300 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => move('down')}
            aria-label="Slide Down"
            className="h-11 rounded-lg bg-slate-900 border border-slate-700 active:bg-lime-400 active:text-black text-lime-300 flex items-center justify-center cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => move('right')}
            aria-label="Slide Right"
            className="h-11 rounded-lg bg-slate-900 border border-slate-700 active:bg-lime-400 active:text-black text-lime-300 flex items-center justify-center cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400 text-slate-200 text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={restartGame}
            className="px-4 py-2.5 rounded-lg bg-lime-400/15 border border-lime-400/50 text-lime-300 text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>
    </div>
  );
};
