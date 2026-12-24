import React, { useEffect, useState } from 'react';
import { Activity, Cpu, ShieldCheck, Zap, Disc3, HardDrive } from 'lucide-react';
import { AssistantState } from '../types/jarvis';

interface TelemetryLeftProps {
  assistantState: AssistantState;
}

export const TelemetryLeft: React.FC<TelemetryLeftProps> = ({ assistantState }) => {
  // Fluctuating live metrics for authentic holographic feel
  const [coreFlux, setCoreFlux] = useState<number[]>([78, 85, 92, 81]);
  const [powerOutput, setPowerOutput] = useState<number>(3.24);
  const [equalizerBars, setEqualizerBars] = useState<number[]>([15, 30, 45, 60, 40, 25, 55, 75, 50, 30, 20, 40]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCoreFlux([
        Math.floor(70 + Math.random() * 25),
        Math.floor(75 + Math.random() * 23),
        Math.floor(82 + Math.random() * 16),
        Math.floor(74 + Math.random() * 22),
      ]);
      setPowerOutput(Number((3.2 + Math.random() * 0.1).toFixed(2)));

      // If speaking or listening, generate active waveform equalizer
      if (assistantState === 'speaking' || assistantState === 'listening') {
        setEqualizerBars(
          Array.from({ length: 14 }).map(() => Math.floor(25 + Math.random() * 70))
        );
      } else {
        setEqualizerBars(
          Array.from({ length: 14 }).map((_, i) => Math.floor(10 + Math.sin(Date.now() / 400 + i) * 12 + 15))
        );
      }
    }, 450);

    return () => clearInterval(interval);
  }, [assistantState]);

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* PANEL 1: ARC REACTOR TELEMETRY */}
      <div className="hud-panel corner-brackets p-3.5 rounded-lg border-hud">
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-cyan-500/20">
          <div className="flex items-center gap-1.5 text-xs font-hud font-semibold text-cyan-300 tracking-wider uppercase">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>Arc Reactor Core Mark VII</span>
          </div>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">
            ONLINE
          </span>
        </div>

        {/* Reactor Power & Output Gauges */}
        <div className="grid grid-cols-2 gap-2 text-center mb-3">
          <div className="bg-cyan-950/30 border border-cyan-500/20 p-2 rounded">
            <span className="text-[10px] font-mono text-cyan-400/80 block uppercase">Current Output</span>
            <span className="text-xl font-mono font-bold text-cyan-100 tabular-nums glow-text-cyan">
              {powerOutput} <span className="text-xs text-cyan-400">GJ/s</span>
            </span>
          </div>
          <div className="bg-cyan-950/30 border border-cyan-500/20 p-2 rounded">
            <span className="text-[10px] font-mono text-cyan-400/80 block uppercase">Efficiency</span>
            <span className="text-xl font-mono font-bold text-cyan-100 tabular-nums glow-text-cyan">
              99.4 <span className="text-xs text-cyan-400">%</span>
            </span>
          </div>
        </div>

        {/* Segmented Core Load Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-cyan-300/80">
            <span>CORE THERMAL FLUX</span>
            <span className="tabular-nums">630°K // NOMINAL</span>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded overflow-hidden flex gap-0.5 p-0.5 border border-cyan-500/30">
            {Array.from({ length: 20 }).map((_, idx) => (
              <div
                key={idx}
                className={`flex-1 h-full rounded-xs transition-colors duration-300 ${
                  idx < 16
                    ? 'bg-cyan-400 shadow-[0_0_5px_#00f0ff]'
                    : idx < 18
                    ? 'bg-blue-500'
                    : 'bg-cyan-950'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* PANEL 2: NEURAL PROCESSOR & SYNAPTIC CORES */}
      <div className="hud-panel corner-brackets p-3.5 rounded-lg border-hud">
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-cyan-500/20">
          <div className="flex items-center gap-1.5 text-xs font-hud font-semibold text-cyan-300 tracking-wider uppercase">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            <span>Neural Synapse Array</span>
          </div>
          <span className="text-[10px] font-mono text-cyan-400/80">
            GEMINI 3.8 FLASH
          </span>
        </div>

        {/* Core A, B, C, D Activity Monitors */}
        <div className="space-y-2">
          {['Core 01 // Logic', 'Core 02 // Voice', 'Core 03 // Vision', 'Core 04 // HoloDeck'].map(
            (label, i) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-cyan-300/90">
                  <span>{label}</span>
                  <span className="tabular-nums text-cyan-100">{coreFlux[i]}%</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-cyan-500/20">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-cyan-300 transition-all duration-300"
                    style={{ width: `${coreFlux[i]}%` }}
                  />
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* PANEL 3: AUDIO FREQUENCY EQUALIZER & TELEMETRY */}
      <div className="hud-panel corner-brackets p-3.5 rounded-lg border-hud">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-cyan-500/20">
          <div className="flex items-center gap-1.5 text-xs font-hud font-semibold text-cyan-300 tracking-wider uppercase">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>Audio Spectrum Sensor</span>
          </div>
          <span className="text-[10px] font-mono text-cyan-400/80">48.0 kHz</span>
        </div>

        {/* Equalizer Bars */}
        <div className="flex items-end justify-between h-14 bg-black/40 p-2 rounded border border-cyan-500/20 gap-1">
          {equalizerBars.map((height, i) => (
            <div
              key={i}
              className="flex-1 bg-gradient-to-t from-blue-600 via-cyan-400 to-cyan-200 rounded-t-xs transition-all duration-150"
              style={{
                height: `${height}%`,
                boxShadow: assistantState !== 'idle' ? '0 0 6px rgba(0,240,255,0.7)' : 'none',
              }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[9px] font-mono text-cyan-400/60 mt-1">
          <span>20 Hz</span>
          <span>1 kHz</span>
          <span>12 kHz</span>
          <span>20 kHz</span>
        </div>
      </div>

      {/* PANEL 4: STARK DEFENSE & SECURITY MATRIX */}
      <div className="hud-panel corner-brackets p-3 rounded-lg border-hud hidden sm:block">
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-cyan-500/20">
          <div className="flex items-center gap-1.5 text-xs font-hud font-semibold text-cyan-300 tracking-wider uppercase">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Sub-Routine Protocols</span>
          </div>
          <span className="text-[10px] font-mono text-cyan-400/70">SEC // LVL 9</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
          <div className="flex items-center justify-between bg-cyan-950/20 px-2 py-1 rounded border border-cyan-500/10">
            <span className="text-cyan-400/80">COMM LINK</span>
            <span className="text-emerald-400 font-bold">100%</span>
          </div>
          <div className="flex items-center justify-between bg-cyan-950/20 px-2 py-1 rounded border border-cyan-500/10">
            <span className="text-cyan-400/80">ARMOR MATRIX</span>
            <span className="text-cyan-200 font-bold">ONLINE</span>
          </div>
          <div className="flex items-center justify-between bg-cyan-950/20 px-2 py-1 rounded border border-cyan-500/10">
            <span className="text-cyan-400/80">STARK SAT</span>
            <span className="text-cyan-200 font-bold">LINKED</span>
          </div>
          <div className="flex items-center justify-between bg-cyan-950/20 px-2 py-1 rounded border border-cyan-500/10">
            <span className="text-cyan-400/80">QUANTUM ENCR</span>
            <span className="text-emerald-400 font-bold">ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
};
