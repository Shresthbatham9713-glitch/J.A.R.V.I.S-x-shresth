import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface Obstacle {
  x: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const CANVAS_W = 360;
const CANVAS_H = 500;
const DRONE_X = 96;
const DRONE_R = 14;
const PIPE_W = 54;

export const SkyFlapGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [score, setScore] = useState(0);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;

  const stateRef = useRef({
    y: CANVAS_H / 2,
    vy: 0,
    score: 0,
    obstacles: [] as Obstacle[],
    particles: [] as Particle[],
    lastTime: 0,
    spawnTimer: 0,
  });

  const getParams = useCallback((currentScore: number) => {
    const baseSpeed = diffRef.current === 'easy' ? 145 : diffRef.current === 'hard' ? 205 : 175;
    const baseGap = diffRef.current === 'easy' ? 168 : diffRef.current === 'hard' ? 128 : 148;
    const gravity = diffRef.current === 'easy' ? 760 : diffRef.current === 'hard' ? 940 : 850;
    const flapImpulse = diffRef.current === 'easy' ? -295 : diffRef.current === 'hard' ? -335 : -315;
    const speed = Math.min(340, baseSpeed + currentScore * 4.5);
    const gap = Math.max(96, baseGap - currentScore * 1.6);
    return { speed, gap, gravity, flapImpulse };
  }, []);

  const resetState = useCallback(() => {
    stateRef.current = {
      y: CANVAS_H / 2,
      vy: 0,
      score: 0,
      obstacles: [],
      particles: [],
      lastTime: performance.now(),
      spawnTimer: 0.9,
    };
    setScore(0);
  }, []);

  const startGame = useCallback(() => {
    resetState();
    setPhase('playing');
    onGameStart();
    arcadeSfx.start(soundRef.current);
    const { flapImpulse } = getParams(0);
    stateRef.current.vy = flapImpulse * 0.85;
  }, [getParams, onGameStart, resetState]);

  const triggerFlap = useCallback(() => {
    if (phaseRef.current === 'ready' || phaseRef.current === 'gameover') {
      startGame();
      return;
    }
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    const { flapImpulse } = getParams(s.score);
    s.vy = flapImpulse;
    arcadeSfx.flap(soundRef.current);
    for (let i = 0; i < 6; i++) {
      s.particles.push({
        x: DRONE_X - DRONE_R,
        y: s.y + (Math.random() - 0.5) * 10,
        vx: -80 - Math.random() * 70,
        vy: (Math.random() - 0.5) * 80,
        life: 1,
      });
    }
  }, [getParams, startGame]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      setPhase('paused');
    } else if (phaseRef.current === 'paused') {
      stateRef.current.lastTime = performance.now();
      setPhase('playing');
    }
  }, []);

  // Reset if difficulty changes while not mid-run
  useEffect(() => {
    if (phaseRef.current === 'ready' || phaseRef.current === 'gameover') {
      resetState();
      setPhase('ready');
    }
  }, [difficulty, resetState]);

  // Keyboard support (Space / Up Arrow / P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerFlap();
      } else if (e.key === 'p' || e.key === 'P') {
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerFlap, togglePause]);

  // 60 FPS Canvas Game Loop
  useEffect(() => {
    let animId = 0;

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      const dt = Math.min(0.04, Math.max(0.001, (now - (s.lastTime || now)) / 1000));
      s.lastTime = now;

      if (phaseRef.current === 'playing') {
        const { speed, gap, gravity } = getParams(s.score);
        s.vy += gravity * dt;
        s.y += s.vy * dt;

        // Spawn cyber barriers
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const margin = 72;
          const minCenter = margin + gap / 2;
          const maxCenter = CANVAS_H - margin - gap / 2;
          const gapY = minCenter + Math.random() * Math.max(20, maxCenter - minCenter);
          s.obstacles.push({
            x: CANVAS_W + 20,
            gapY,
            gapHeight: gap,
            passed: false,
          });
          s.spawnTimer = Math.max(1.05, 220 / speed);
        }

        // Update obstacles & check collisions
        let collided = s.y - DRONE_R <= 6 || s.y + DRONE_R >= CANVAS_H - 6;

        for (const obs of s.obstacles) {
          obs.x -= speed * dt;
          if (!obs.passed && obs.x + PIPE_W < DRONE_X) {
            obs.passed = true;
            s.score += 1;
            setScore(s.score);
            arcadeSfx.score(soundRef.current);
          }

          const withinX = DRONE_X + DRONE_R - 3 > obs.x && DRONE_X - DRONE_R + 3 < obs.x + PIPE_W;
          if (withinX) {
            const topLimit = obs.gapY - obs.gapHeight / 2;
            const bottomLimit = obs.gapY + obs.gapHeight / 2;
            if (s.y - DRONE_R + 3 < topLimit || s.y + DRONE_R - 3 > bottomLimit) {
              collided = true;
            }
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x + PIPE_W > -20);

        // Update thruster particles
        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt * 2.4;
        }
        s.particles = s.particles.filter((p) => p.life > 0);

        if (collided) {
          setPhase('gameover');
          arcadeSfx.gameOver(soundRef.current);
          onGameEnd(s.score, s.score, `${s.score} gates`);
        }
      } else if (phaseRef.current === 'ready') {
        s.y = CANVAS_H / 2 + Math.sin(now / 320) * 10;
      }

      // --- DRAW ---
      ctx.fillStyle = '#030705';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle tactical grid
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < CANVAS_W; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 0; gy < CANVAS_H; gy += 30) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      // Top & bottom laser boundary rails
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(0, 0, CANVAS_W, 4);
      ctx.fillRect(0, CANVAS_H - 4, CANVAS_W, 4);

      // Draw obstacles
      for (const obs of s.obstacles) {
        const topH = obs.gapY - obs.gapHeight / 2;
        const botY = obs.gapY + obs.gapHeight / 2;
        const botH = CANVAS_H - botY;

        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;

        // Upper pillar
        ctx.fillRect(obs.x, 4, PIPE_W, Math.max(0, topH - 4));
        ctx.strokeRect(obs.x, 4, PIPE_W, Math.max(0, topH - 4));
        // Neon lime lip
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(obs.x - 3, topH - 10, PIPE_W + 6, 10);

        // Lower pillar
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(obs.x, botY, PIPE_W, Math.max(0, botH - 4));
        ctx.strokeRect(obs.x, botY, PIPE_W, Math.max(0, botH - 4));
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(obs.x - 3, botY, PIPE_W + 6, 10);
      }

      // Draw thruster particles
      for (const p of s.particles) {
        ctx.fillStyle = `rgba(163, 230, 53, ${Math.max(0, p.life)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2 * p.life, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw cyber thruster drone (original vector craft)
      ctx.save();
      ctx.translate(DRONE_X, s.y);
      const tilt = Math.max(-0.45, Math.min(0.65, s.vy / 480));
      ctx.rotate(tilt);

      // Outer silver chassis
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, 0, DRONE_R + 3, DRONE_R - 1, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner neon lime reactor core
      ctx.fillStyle = '#a3e635';
      ctx.shadowColor = '#a3e635';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(3, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Tail fin
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-DRONE_R - 2, -5);
      ctx.lineTo(-DRONE_R - 10, 0);
      ctx.lineTo(-DRONE_R - 2, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // In-canvas score counter
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px "Orbitron", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(s.score), CANVAS_W / 2, 46);

      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animId);
  }, [getParams, onGameEnd]);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Compact Game HUD */}
      <div className="w-full max-w-[360px] flex items-center justify-between text-xs font-mono bg-black/75 border border-slate-700/80 rounded-lg px-3 py-2">
        <div>
          <span className="text-slate-400">SCORE </span>
          <span className="text-lime-400 font-bold text-sm tabular-nums">{score}</span>
        </div>
        <div>
          <span className="text-slate-400">BEST </span>
          <span className="text-slate-100 font-bold text-sm tabular-nums">{Math.max(highScore, score)}</span>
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

      {/* Playable 60 FPS Canvas */}
      <div className="relative w-full max-w-[360px] rounded-xl overflow-hidden border border-lime-400/50 shadow-[0_0_24px_rgba(163,230,53,0.18)] touch-none select-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerFlap();
          }}
          className="w-full h-auto block cursor-pointer"
        />

        {phase === 'ready' && (
          <div
            onClick={startGame}
            className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-6 text-center gap-3 cursor-pointer"
          >
            <div className="font-display font-black text-2xl tracking-widest text-lime-400 glow-text-lime">
              SKY FLAP
            </div>
            <p className="text-xs font-mono text-slate-300 max-w-[240px]">
              Tap anywhere or press Space to engage thrusters and clear cyber barriers. Speed increases as you score.
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startGame();
              }}
              className="px-6 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Tap To Fly
            </button>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-3 p-6">
            <div className="font-display font-bold text-xl tracking-widest text-slate-100">PAUSED</div>
            <button
              type="button"
              onClick={togglePause}
              className="px-5 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
            >
              Resume Flight
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="font-display font-black text-2xl tracking-widest text-rose-400">GAME OVER</div>
            <div className="font-mono text-sm text-slate-200 space-y-1">
              <div>
                Final Score: <span className="text-lime-400 font-bold tabular-nums">{score}</span>
              </div>
              <div>
                Personal Best: <span className="text-sky-300 font-bold tabular-nums">{Math.max(highScore, score)}</span>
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
