import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';

interface Bubble {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  wobblePhase: number;
  kind: 'lime' | 'blue' | 'gold' | 'hazard';
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const CANVAS_W = 360;
const CANVAS_H = 440;

const DIFF_CONFIG = {
  easy: { spawnMs: 740, speedMult: 0.85, hazardChance: 0.05 },
  medium: { spawnMs: 560, speedMult: 1.12, hazardChance: 0.14 },
  hard: { spawnMs: 430, speedMult: 1.4, hazardChance: 0.22 },
} as const;

export const BubblePopGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const cfg = DIFF_CONFIG[difficulty];
  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [popped, setPopped] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubblesRef = useRef<Bubble[]>([]);
  const particlesRef = useRef<BurstParticle[]>([]);
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const poppedRef = useRef(0);
  const statusRef = useRef(status);
  const soundRef = useRef(soundEnabled);

  statusRef.current = status;
  soundRef.current = soundEnabled;

  const startGame = useCallback(() => {
    bubblesRef.current = [];
    particlesRef.current = [];
    scoreRef.current = 0;
    comboRef.current = 0;
    poppedRef.current = 0;
    setScore(0);
    setCombo(0);
    setPopped(0);
    setTimeLeft(60);
    setStatus('playing');
    arcadeSfx.start(soundRef.current);
    onGameStart();
  }, [onGameStart]);

  useEffect(() => {
    setStatus('ready');
    setTimeLeft(60);
    bubblesRef.current = [];
    particlesRef.current = [];
  }, [difficulty]);

  // Countdown timer
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setStatus('over');
          arcadeSfx.win(soundRef.current);
          onGameEnd(scoreRef.current, poppedRef.current, `${poppedRef.current} pops`);
          return 0;
        }
        if (prev <= 5) arcadeSfx.tick(soundRef.current);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, onGameEnd]);

  // 60 FPS animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let spawnAccum = 0;

    const spawnBubble = () => {
      const roll = Math.random();
      let kind: Bubble['kind'] = 'lime';
      if (roll < cfg.hazardChance) kind = 'hazard';
      else if (roll < cfg.hazardChance + 0.14) kind = 'gold';
      else if (roll < cfg.hazardChance + 0.55) kind = 'blue';

      const r = kind === 'gold' ? 20 : kind === 'hazard' ? 23 : 22 + Math.random() * 13;
      const x = r + 10 + Math.random() * (CANVAS_W - (r + 10) * 2);
      const vy = (65 + Math.random() * 60) * cfg.speedMult * (kind === 'gold' ? 1.25 : 1);

      bubblesRef.current.push({
        id: nextIdRef.current++,
        x,
        y: CANVAS_H + r + 8,
        r,
        vy,
        vx: (Math.random() - 0.5) * 24,
        wobblePhase: Math.random() * Math.PI * 2,
        kind,
      });
    };

    const render = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      // Clear background
      ctx.fillStyle = '#030806';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle futuristic grid
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= CANVAS_W; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= CANVAS_H; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      if (statusRef.current === 'playing') {
        spawnAccum += dt * 1000;
        if (spawnAccum >= cfg.spawnMs && bubblesRef.current.length < 18) {
          spawnAccum = 0;
          spawnBubble();
        }

        // Move bubbles
        const remaining: Bubble[] = [];
        for (const b of bubblesRef.current) {
          b.y -= b.vy * dt;
          b.wobblePhase += dt * 2.6;
          b.x += Math.sin(b.wobblePhase) * 22 * dt + b.vx * dt;
          b.x = Math.max(b.r + 4, Math.min(CANVAS_W - b.r - 4, b.x));
          if (b.y + b.r > -10) {
            remaining.push(b);
          }
        }
        bubblesRef.current = remaining;

        // Move particles
        particlesRef.current = particlesRef.current.filter((p) => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt * 2.4;
          return p.life > 0;
        });
      }

      // Draw bubbles
      for (const b of bubblesRef.current) {
        ctx.save();
        let stroke = '#a3e635';
        let fill = 'rgba(163, 230, 53, 0.22)';
        let label = '+10';
        if (b.kind === 'blue') {
          stroke = '#38bdf8';
          fill = 'rgba(56, 189, 248, 0.22)';
          label = '+15';
        } else if (b.kind === 'gold') {
          stroke = '#facc15';
          fill = 'rgba(250, 204, 21, 0.28)';
          label = '+40';
        } else if (b.kind === 'hazard') {
          stroke = '#f43f5e';
          fill = 'rgba(244, 63, 94, 0.24)';
          label = '✕';
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = stroke;
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 12;
        ctx.stroke();

        // Specular highlight
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, b.x, b.y + 1);
        ctx.restore();
      }

      // Draw particles
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [cfg.hazardChance, cfg.spawnMs, cfg.speedMult]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (statusRef.current !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    // Hit top-most matching bubble (generous mobile touch padding +8px)
    for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
      const b = bubblesRef.current[i];
      const dist = Math.hypot(x - b.x, y - b.y);
      if (dist <= b.r + 10) {
        bubblesRef.current.splice(i, 1);
        const burstColor =
          b.kind === 'gold'
            ? '#facc15'
            : b.kind === 'blue'
            ? '#38bdf8'
            : b.kind === 'hazard'
            ? '#f43f5e'
            : '#a3e635';

        for (let k = 0; k < 10; k++) {
          const angle = (Math.PI * 2 * k) / 10 + Math.random() * 0.4;
          const speed = 70 + Math.random() * 120;
          particlesRef.current.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            color: burstColor,
          });
        }

        if (b.kind === 'hazard') {
          comboRef.current = 0;
          scoreRef.current = Math.max(0, scoreRef.current - 25);
          setCombo(0);
          setScore(scoreRef.current);
          arcadeSfx.miss(soundRef.current);
        } else {
          comboRef.current += 1;
          poppedRef.current += 1;
          const base = b.kind === 'gold' ? 40 : b.kind === 'blue' ? 15 : 10;
          const bonus = Math.min(25, Math.floor(comboRef.current / 3) * 5);
          scoreRef.current += base + bonus;
          setCombo(comboRef.current);
          setPopped(poppedRef.current);
          setScore(scoreRef.current);
          arcadeSfx.pop(soundRef.current);
        }
        return;
      }
    }
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center gap-3.5">
      {/* HUD */}
      <div className="w-full grid grid-cols-4 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Score</div>
          <div className="text-base font-mono font-black text-lime-300 tabular-nums">{score}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Time</div>
          <div
            className={`text-base font-mono font-black tabular-nums ${
              timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-sky-300'
            }`}
          >
            {timeLeft}s
          </div>
        </div>
        <div className="bg-black/75 border border-slate-700 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Combo</div>
          <div className="text-base font-mono font-bold text-amber-300 tabular-nums">{combo}x</div>
        </div>
        <div className="bg-black/75 border border-slate-700 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Popped</div>
          <div className="text-base font-mono font-bold text-slate-200 tabular-nums">{popped}</div>
        </div>
      </div>

      {/* Canvas Arena */}
      <div className="relative w-full max-w-[360px] rounded-2xl overflow-hidden border border-lime-400/35 shadow-[0_0_25px_rgba(163,230,53,0.12)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handleCanvasPointer}
          className="w-full h-auto block touch-none select-none cursor-crosshair"
        />

        {status === 'ready' && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <Sparkles className="w-9 h-9 text-lime-400" />
            <div className="text-xl font-display font-black text-lime-300 tracking-wider">BUBBLE POP</div>
            <p className="text-xs font-mono text-slate-300 max-w-xs">
              Pop rising lime, blue, and golden (+40) plasma bubbles for 60 seconds. Dodge red hazard orbs (✕).
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-1 px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-mono font-black text-sm cursor-pointer"
            >
              START POPPING
            </button>
          </div>
        )}

        {status === 'paused' && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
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
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="text-xs font-mono text-sky-400 uppercase tracking-widest">SESSION COMPLETE</div>
            <div className="text-3xl font-display font-black text-lime-300">{score} PTS</div>
            <div className="text-xs font-mono text-slate-300">
              Popped: <strong className="text-lime-200">{popped}</strong> • Best:{' '}
              <strong className="text-sky-300">{Math.max(highScore, score)}</strong>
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
