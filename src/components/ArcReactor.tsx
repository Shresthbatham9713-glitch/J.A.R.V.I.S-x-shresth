import React, { useMemo } from 'react';
import { AssistantState } from '../types/jarvis';
import { Mic, Volume2, Cpu, Radio } from 'lucide-react';

interface ArcReactorProps {
  state: AssistantState;
  onReactorClick: () => void;
  isListening: boolean;
  transcriptPreview?: string;
  theme?: 'blue' | 'red';
  compact?: boolean;
}

export const ArcReactor: React.FC<ArcReactorProps> = ({
  state,
  onReactorClick,
  isListening,
  transcriptPreview,
  theme = 'blue',
  compact = false,
}) => {
  const isRed = theme === 'red';

  // Generate 72 tick marks around the 360 degree circle
  const tickMarks = useMemo(() => {
    return Array.from({ length: 72 }).map((_, i) => {
      const angle = i * 5;
      const isMajor = i % 6 === 0;
      const isCardinal = i % 18 === 0;
      return { angle, isMajor, isCardinal };
    });
  }, []);

  const palette = useMemo(() => {
    if (isRed) {
      return {
        primary: '#ff2a3c',
        secondary: '#dc2626',
        tertiary: '#b91c1c',
        deepStroke: '#661018',
        minorTick: '#7f1d1d',
        majorTick: '#f87171',
        backdrop0: '#4c0512',
        backdrop60: '#230309',
        backdrop100: '#0f0204',
        innerBg: '#1e0408',
        triFill: 'rgba(239, 68, 68, 0.16)',
        triInset: '#ff6b78',
        ambientSecondary: 'rgba(220, 38, 38, 0.25)',
        svgDrop: 'drop-shadow-[0_0_24px_rgba(239,68,68,0.55)]',
        gradId: 'reactorBackdropRed',
        arcGlowId: 'arcGlowRed',
        coreGlowId: 'coreGlowRed',
      };
    }
    return {
      primary: '#00f0ff',
      secondary: '#0088ff',
      tertiary: '#00b4d8',
      deepStroke: '#004466',
      minorTick: '#005577',
      majorTick: '#00b4d8',
      backdrop0: '#003554',
      backdrop60: '#021426',
      backdrop100: '#010814',
      innerBg: '#021226',
      triFill: 'rgba(0, 240, 255, 0.12)',
      triInset: '#00ffff',
      ambientSecondary: 'rgba(0,100,255,0.2)',
      svgDrop: 'drop-shadow-[0_0_20px_rgba(0,240,255,0.4)]',
      gradId: 'reactorBackdrop',
      arcGlowId: 'arcGlow',
      coreGlowId: 'coreGlow',
    };
  }, [isRed]);

  // State-specific colors and animation speeds
  const stateColor = useMemo(() => {
    if (isRed) {
      switch (state) {
        case 'listening':
          return '#ff7b29';
        case 'thinking':
          return '#ff4d4d';
        case 'speaking':
          return '#ff1e38';
        default:
          return '#ef4444';
      }
    }
    switch (state) {
      case 'listening':
        return '#00ffaa'; // Glowing emerald-cyan when listening
      case 'thinking':
        return '#00c3ff'; // Bright quantum blue
      case 'speaking':
        return '#00f0ff'; // Intense Stark arc cyan
      default:
        return '#00e1ff'; // Idle cyan
    }
  }, [state, isRed]);

  const stateLabel = useMemo(() => {
    if (isRed) {
      switch (state) {
        case 'listening':
          return 'RED PROTOCOL AUDIO ENGAGED // LISTENING';
        case 'thinking':
          return 'SECURITY CORE // ANALYZING';
        case 'speaking':
          return 'RED PROTOCOL VOCAL CORE ACTIVE';
        default:
          return 'RED PROTOCOL // ARMED & NOMINAL';
      }
    }
    switch (state) {
      case 'listening':
        return 'AUDIO INPUT ENGAGED // LISTENING';
      case 'thinking':
        return 'NEURAL PROCESSING // ANALYZING';
      case 'speaking':
        return 'VOCAL SYNTHESIZER ACTIVE';
      default:
        return 'SYSTEM NOMINAL // STANDBY';
    }
  }, [state, isRed]);

  const sizeClass = compact
    ? 'w-44 h-44 sm:w-52 sm:h-52'
    : 'w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96';

  return (
    <div className="relative flex flex-col items-center justify-center p-2 select-none">
      {/* Status banner above reactor */}
      <div
        className={`flex items-center gap-2 mb-2 px-3 py-1 rounded text-[11px] font-mono tracking-widest ${
          isRed
            ? 'bg-red-950/60 border border-red-500/45 text-red-200'
            : 'bg-cyan-950/40 border border-cyan-500/30 text-cyan-300'
        }`}
      >
        <span
          className="w-2 h-2 rounded-full"
          style={{
            backgroundColor: stateColor,
            boxShadow: `0 0 8px ${stateColor}`,
            animation: state !== 'idle' ? 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite' : 'none',
          }}
        />
        <span>{stateLabel}</span>
      </div>

      {/* Main Circular Arc Reactor HUD Container */}
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onReactorClick();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onReactorClick();
          }
        }}
        aria-label={isRed ? 'Red Protocol Arc Reactor - Click to speak' : 'JARVIS Central Arc Reactor - Click to speak'}
        className={`relative ${sizeClass} cursor-pointer group flex items-center justify-center transition-transform active:scale-98`}
      >
        {/* Ambient background bloom glow */}
        <div
          className="absolute inset-0 rounded-full blur-2xl opacity-45 transition-all duration-700 pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${stateColor} 0%, ${palette.ambientSecondary} 50%, transparent 75%)`,
            transform: state === 'speaking' || state === 'listening' ? 'scale(1.15)' : 'scale(1)',
          }}
        />

        {/* Dynamic Concentric HUD SVG */}
        <svg className={`w-full h-full relative z-10 ${palette.svgDrop}`} viewBox="0 0 400 400">
          <defs>
            <filter id={palette.arcGlowId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id={palette.coreGlowId} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur1" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur2" />
              <feMerge>
                <feMergeNode in="blur2" />
                <feMergeNode in="blur1" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <radialGradient id={palette.gradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={palette.backdrop0} stopOpacity="0.82" />
              <stop offset="60%" stopColor={palette.backdrop60} stopOpacity="0.92" />
              <stop offset="100%" stopColor={palette.backdrop100} stopOpacity="0.96" />
            </radialGradient>
          </defs>

          {/* Reactor Chamber Backplate */}
          <circle cx="200" cy="200" r="175" fill={`url(#${palette.gradId})`} stroke={palette.deepStroke} strokeWidth="1" />

          {/* RING 1 */}
          <circle cx="200" cy="200" r="188" fill="none" stroke={palette.primary} strokeOpacity="0.25" strokeWidth="1" />
          <circle cx="200" cy="200" r="182" fill="none" stroke={palette.secondary} strokeOpacity="0.3" strokeWidth="0.8" />

          {/* Degree Tick marks */}
          <g>
            {tickMarks.map(({ angle, isMajor, isCardinal }) => {
              const r1 = isCardinal ? 172 : isMajor ? 176 : 180;
              const r2 = 184;
              const rad = (angle * Math.PI) / 180;
              const x1 = 200 + r1 * Math.cos(rad);
              const y1 = 200 + r1 * Math.sin(rad);
              const x2 = 200 + r2 * Math.cos(rad);
              const y2 = 200 + r2 * Math.sin(rad);

              return (
                <line
                  key={angle}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isCardinal ? palette.primary : isMajor ? palette.majorTick : palette.minorTick}
                  strokeWidth={isCardinal ? 1.8 : isMajor ? 1.2 : 0.8}
                  strokeOpacity={isCardinal ? 0.9 : 0.6}
                />
              );
            })}
          </g>

          {/* Cardinal Text Labels */}
          <text x="200" y="26" textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="Share Tech Mono" letterSpacing="1">000°</text>
          <text x="382" y="203" textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="Share Tech Mono" letterSpacing="1">090°</text>
          <text x="200" y="386" textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="Share Tech Mono" letterSpacing="1">180°</text>
          <text x="18" y="203" textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="Share Tech Mono" letterSpacing="1">270°</text>

          {/* RING 2 */}
          <g
            className={state === 'thinking' ? 'animate-spin-medium' : 'animate-spin-slow'}
            style={{ transformOrigin: '200px 200px' }}
          >
            <circle
              cx="200"
              cy="200"
              r="160"
              fill="none"
              stroke={palette.primary}
              strokeWidth="2.5"
              strokeDasharray="60 15 20 15 90 25 15 10"
              strokeOpacity="0.75"
              filter={`url(#${palette.arcGlowId})`}
            />
            <circle
              cx="200"
              cy="200"
              r="152"
              fill="none"
              stroke={palette.secondary}
              strokeWidth="1.5"
              strokeDasharray="12 8 4 8"
              strokeOpacity="0.5"
            />
            <rect x="196" y="35" width="8" height="3" fill={palette.primary} />
            <rect x="196" y="362" width="8" height="3" fill={palette.primary} />
            <rect x="35" y="196" width="3" height="8" fill={palette.primary} />
            <rect x="362" y="196" width="3" height="8" fill={palette.primary} />
          </g>

          {/* RING 3 */}
          <g
            className={state === 'thinking' ? 'animate-spin-reverse-medium' : 'animate-spin-reverse-slow'}
            style={{ transformOrigin: '200px 200px' }}
          >
            <circle
              cx="200"
              cy="200"
              r="135"
              fill="none"
              stroke={palette.primary}
              strokeWidth="3"
              strokeDasharray="18 12 40 12"
              strokeOpacity="0.6"
            />
            <circle
              cx="200"
              cy="200"
              r="126"
              fill="none"
              stroke={palette.tertiary}
              strokeWidth="1"
              strokeDasharray="5 5"
              strokeOpacity="0.45"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((ang) => {
              const rad = (ang * Math.PI) / 180;
              const gx = 200 + 135 * Math.cos(rad);
              const gy = 200 + 135 * Math.sin(rad);
              return <circle key={ang} cx={gx} cy={gy} r="3" fill={palette.primary} opacity="0.8" />;
            })}
          </g>

          {/* RING 4 */}
          <g style={{ transformOrigin: '200px 200px' }}>
            <circle
              cx="200"
              cy="200"
              r="105"
              fill="none"
              stroke={palette.primary}
              strokeWidth="2"
              strokeOpacity="0.8"
              filter={`url(#${palette.arcGlowId})`}
            />
            {Array.from({ length: 12 }).map((_, idx) => {
              const angle = (idx * 30 * Math.PI) / 180;
              const cx = 200 + 105 * Math.cos(angle);
              const cy = 200 + 105 * Math.sin(angle);
              return (
                <g key={idx}>
                  <line
                    x1={200 + 95 * Math.cos(angle)}
                    y1={200 + 95 * Math.sin(angle)}
                    x2={200 + 115 * Math.cos(angle)}
                    y2={200 + 115 * Math.sin(angle)}
                    stroke={palette.primary}
                    strokeWidth="2.5"
                    strokeOpacity="0.9"
                  />
                  <circle cx={cx} cy={cy} r="2.5" fill="#ffffff" />
                </g>
              );
            })}
          </g>

          {/* RING 5 */}
          <circle
            cx="200"
            cy="200"
            r="82"
            fill="none"
            stroke={palette.primary}
            strokeWidth="3.5"
            strokeOpacity="0.85"
            filter={`url(#${palette.coreGlowId})`}
          />
          <circle
            cx="200"
            cy="200"
            r="74"
            fill={palette.innerBg}
            stroke={palette.secondary}
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />

          {/* TRIANGULAR ARC CORE */}
          <g
            className={
              isRed
                ? state === 'listening'
                  ? 'animate-reactor-red-listening'
                  : 'animate-reactor-red-idle'
                : state === 'listening'
                ? 'animate-reactor-listening'
                : 'animate-reactor-idle'
            }
            style={{ transformOrigin: '200px 200px' }}
          >
            <polygon
              points="148,168 252,168 200,258"
              fill={palette.triFill}
              stroke={stateColor}
              strokeWidth="4"
              strokeLinejoin="round"
              filter={`url(#${palette.coreGlowId})`}
            />
            <polygon
              points="158,174 242,174 200,246"
              fill="none"
              stroke={palette.triInset}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />
            <polygon
              points="174,184 226,184 200,228"
              fill={stateColor}
              fillOpacity={state === 'speaking' ? '0.88' : '0.62'}
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
              filter={`url(#${palette.coreGlowId})`}
            />
            <line x1="148" y1="168" x2="130" y2="152" stroke={palette.primary} strokeWidth="2" opacity="0.8" />
            <line x1="252" y1="168" x2="270" y2="152" stroke={palette.primary} strokeWidth="2" opacity="0.8" />
            <line x1="200" y1="258" x2="200" y2="282" stroke={palette.primary} strokeWidth="2" opacity="0.8" />
            <circle cx="200" cy="198" r="7" fill="#ffffff" filter={`url(#${palette.coreGlowId})`} />
            <circle cx="200" cy="198" r="3.5" fill={palette.primary} />
          </g>

          {/* Concentric Audio Wave Rings during listening/speaking */}
          {(state === 'listening' || state === 'speaking') && (
            <g style={{ transformOrigin: '200px 200px' }}>
              <circle cx="200" cy="200" r="64" fill="none" stroke={stateColor} strokeWidth="1.5" opacity="0.8" className="animate-ping" />
              <circle
                cx="200"
                cy="200"
                r="95"
                fill="none"
                stroke={stateColor}
                strokeWidth="1"
                opacity="0.5"
                className="animate-ping"
                style={{ animationDuration: '2s' }}
              />
            </g>
          )}
        </svg>

        {/* Center overlay indicator on hover */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className={`opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 px-2 py-1 rounded text-[10px] font-mono tracking-wider ${
              isRed ? 'border border-red-400 text-red-200' : 'border border-cyan-400 text-cyan-200'
            }`}
          >
            TAP TO COMMAND
          </div>
        </div>
      </div>

      {/* Real-time Voice Transcript HUD readout */}
      {transcriptPreview ? (
        <div
          className={`mt-2 max-w-sm sm:max-w-md px-3 py-1.5 rounded text-center animate-fade-in ${
            isRed ? 'bg-red-950/60 border border-red-400/50' : 'bg-cyan-950/60 border border-cyan-400/40'
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase tracking-widest block mb-0.5 ${
              isRed ? 'text-red-400' : 'text-cyan-400'
            }`}
          >
            Voice Sensor Transcript:
          </span>
          <p className={`text-xs sm:text-sm italic font-mono truncate ${isRed ? 'text-red-100' : 'text-cyan-100'}`}>
            &ldquo;{transcriptPreview}&rdquo;
          </p>
        </div>
      ) : null}

      {/* Voice Control Buttons directly below Reactor */}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onReactorClick();
          }}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg font-hud text-xs sm:text-sm tracking-wider uppercase font-semibold transition-all duration-300 touch-manipulation cursor-pointer ${
            isListening
              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_0_20px_rgba(244,63,94,0.7)]'
              : isRed
              ? 'bg-red-600/25 hover:bg-red-600/40 text-red-100 border border-red-500/70 shadow-[0_0_16px_rgba(239,68,68,0.45)]'
              : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/60 shadow-[0_0_15px_rgba(0,240,255,0.35)]'
          }`}
        >
          <Mic
            className={`w-4 h-4 pointer-events-none ${
              isListening ? 'animate-pulse text-white' : isRed ? 'text-red-300' : 'text-cyan-300'
            }`}
          />
          <span className="pointer-events-none">{isListening ? 'Stop Listening' : 'Voice Command'}</span>
        </button>

        {!compact && (
          <div
            className={`flex items-center gap-1.5 text-[11px] font-mono border-l pl-3 ${
              isRed ? 'text-red-400/80 border-red-500/25' : 'text-cyan-400/70 border-cyan-500/20'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 animate-pulse ${isRed ? 'text-red-400' : 'text-cyan-400'}`} />
            <span>{isRed ? 'SECURITY LOCK // ACTIVE' : '98.7% COHERENCE'}</span>
          </div>
        )}
      </div>
    </div>
  );
};
