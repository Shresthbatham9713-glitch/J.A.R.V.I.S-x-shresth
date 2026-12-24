import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Play, Pause, RotateCcw } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

const GRID = 18;
const CELL = 19;
const BOARD_PX = GRID * CELL;

export const SnakeXGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(3);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;

  const gameRef = useRef({
    snake: [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ] as Point[],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 14, y: 9 },
    score: 0,
  });

  const spawnFood = useCallback((snake: Point[]): Point => {
    const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
    const free: Point[] = [];
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) return { x: 0, y: 0 };
    return free[Math.floor(Math.random() * free.length)];
  }, []);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const g = gameRef.current;

    ctx.fillStyle = '#030705';
    ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

    // Subtle grid
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, BOARD_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(BOARD_PX, i * CELL);
      ctx.stroke();
    }

    // Draw food core
    const fx = g.food.x * CELL + CELL / 2;
    const fy = g.food.y * CELL + CELL / 2;
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(fx, fy, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw snake segments
    g.snake.forEach((seg, idx) => {
      const isHead = idx === 0;
      const alpha = Math.max(0.35, 1 - idx * 0.025);
      ctx.fillStyle = isHead ? '#a3e635' : `rgba(132, 204, 22, ${alpha})`;
      if (isHead) {
        ctx.shadowColor = '#a3e635';
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(seg.x * CELL + 1.5, seg.y * CELL + 1.5, CELL - 3, CELL - 3);
      ctx.shadowBlur = 0;

      if (isHead) {
        ctx.fillStyle = '#030705';
        ctx.fillRect(seg.x * CELL + 5, seg.y * CELL + 5, 3, 3);
        ctx.fillRect(seg.x * CELL + CELL - 8, seg.y * CELL + 5, 3, 3);
      }
    });
  }, []);

  const startGame = useCallback(() => {
    const startSnake = [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    gameRef.current = {
      snake: startSnake,
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: spawnFood(startSnake),
      score: 0,
    };
    setScore(0);
    setLength(3);
    setPhase('playing');
    onGameStart();
    arcadeSfx.start(soundRef.current);
    drawBoard();
  }, [drawBoard, onGameStart, spawnFood]);

  const setDirection = useCallback((dx: number, dy: number) => {
    if (phaseRef.current === 'ready') {
      startGame();
    }
    if (phaseRef.current !== 'playing') return;
    const { dir } = gameRef.current;
    // Prevent immediate 180-degree reversal
    if (dir.x === -dx && dir.y === -dy) return;
    gameRef.current.nextDir = { x: dx, y: dy };
  }, [startGame]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') setPhase('paused');
    else if (phaseRef.current === 'paused') setPhase('playing');
  }, []);

  useEffect(() => {
    drawBoard();
  }, [drawBoard]);

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setDirection(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setDirection(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setDirection(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setDirection(1, 0);
      } else if (e.key === 'p' || e.key === 'P' || e.code === 'Space') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setDirection, togglePause]);

  // Game tick loop (speed scales with difficulty & snake length)
  useEffect(() => {
    if (phase !== 'playing') return;
    const baseMs = diffRef.current === 'easy' ? 165 : diffRef.current === 'hard' ? 88 : 122;
    const tickMs = Math.max(62, baseMs - Math.floor(score / 30) * 5);

    const timer = setInterval(() => {
      const g = gameRef.current;
      g.dir = g.nextDir;
      const head = { x: g.snake[0].x + g.dir.x, y: g.snake[0].y + g.dir.y };

      const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
      const hitSelf = g.snake.some((seg) => seg.x === head.x && seg.y === head.y);

      if (hitWall || hitSelf) {
        setPhase('gameover');
        arcadeSfx.gameOver(soundRef.current);
        onGameEnd(g.score, g.snake.length, `Len ${g.snake.length}`);
        return;
      }

      const newSnake = [head, ...g.snake];
      if (head.x === g.food.x && head.y === g.food.y) {
        g.score += 10;
        g.food = spawnFood(newSnake);
        setScore(g.score);
        setLength(newSnake.length);
        arcadeSfx.score(soundRef.current);
      } else {
        newSnake.pop();
      }
      g.snake = newSnake;
      drawBoard();
    }, tickMs);

    return () => clearInterval(timer);
  }, [phase, score, drawBoard, onGameEnd, spawnFood]);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* HUD */}
      <div className="w-full max-w-[360px] flex items-center justify-between text-xs font-mono bg-black/75 border border-slate-700/80 rounded-lg px-3 py-2">
        <div className="flex items-center gap-3">
          <span>
            <span className="text-slate-400">SCORE </span>
            <span className="text-lime-400 font-bold tabular-nums">{score}</span>
          </span>
          <span>
            <span className="text-slate-400">LEN </span>
            <span className="text-sky-300 font-bold tabular-nums">{length}</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5 text-lime-400" /> : <Pause className="w-3.5 h-3.5 text-lime-400" />}
              <span>{phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startGame}
            className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Playable Canvas with Swipe Support */}
      <div
        className="relative w-full max-w-[342px] rounded-xl overflow-hidden border border-lime-400/50 shadow-[0_0_24px_rgba(163,230,53,0.16)] touch-none select-none"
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
          if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            setDirection(dx > 0 ? 1 : -1, 0);
          } else {
            setDirection(0, dy > 0 ? 1 : -1);
          }
        }}
      >
        <canvas ref={canvasRef} width={BOARD_PX} height={BOARD_PX} className="w-full h-auto block" />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center p-5 text-center gap-3">
            <div className="font-display font-black text-2xl tracking-widest text-lime-400 glow-text-lime">
              SNAKE X
            </div>
            <p className="text-xs font-mono text-slate-300">
              Collect glowing blue energy cores to grow longer. Avoid walls and your own tail.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Start Snake X
            </button>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-3">
            <div className="font-display font-bold text-xl tracking-widest text-slate-100">PAUSED</div>
            <button
              type="button"
              onClick={togglePause}
              className="px-5 py-2 rounded-lg bg-lime-400 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Resume
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="font-display font-black text-2xl tracking-widest text-rose-400">COLLISION DETECTED</div>
            <div className="font-mono text-sm text-slate-200">
              Score: <span className="text-lime-400 font-bold tabular-nums">{score}</span> · Best:{' '}
              <span className="text-sky-300 font-bold tabular-nums">{Math.max(highScore, score)}</span>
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

      {/* Mobile Touch D-Pad Controls */}
      <div className="grid grid-cols-3 gap-2 w-44 select-none">
        <div />
        <button
          type="button"
          aria-label="Move Up"
          onPointerDown={(e) => {
            e.preventDefault();
            setDirection(0, -1);
          }}
          className="h-12 rounded-lg bg-slate-900/90 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-lime-400 cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          onPointerDown={(e) => {
            e.preventDefault();
            setDirection(-1, 0);
          }}
          className="h-12 rounded-lg bg-slate-900/90 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-lime-400 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Move Down"
          onPointerDown={(e) => {
            e.preventDefault();
            setDirection(0, 1);
          }}
          className="h-12 rounded-lg bg-slate-900/90 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-lime-400 cursor-pointer"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Move Right"
          onPointerDown={(e) => {
            e.preventDefault();
            setDirection(1, 0);
          }}
          className="h-12 rounded-lg bg-slate-900/90 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-lime-400 cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
