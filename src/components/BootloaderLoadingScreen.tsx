import React, { useEffect, useState } from 'react';
import { Cpu, Sparkles, CheckCircle2 } from 'lucide-react';

interface BootloaderLoadingScreenProps {
  onComplete: () => void;
}

export const BootloaderLoadingScreen: React.FC<BootloaderLoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(15);
  const [stage, setStage] = useState('CALIBRATING ARC REACTOR CORE...');

  useEffect(() => {
    const t1 = setTimeout(() => {
      setProgress(45);
      setStage('INITIALIZING GEMINI AI BILINGUAL NEURAL CORE...');
    }, 300);

    const t2 = setTimeout(() => {
      setProgress(80);
      setStage('SYNCHRONIZING YOUTUBE DATA & SMART TV PROTOCOLS...');
    }, 700);

    const t3 = setTimeout(() => {
      setProgress(100);
      setStage('J.A.R.V.I.S-x-shresth FULLY ONLINE // WELCOME SHRESTH SIR');
    }, 1100);

    const t4 = setTimeout(() => {
      onComplete();
    }, 1500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      onClick={onComplete}
      className="fixed inset-0 z-50 bg-[#02050c] flex flex-col items-center justify-center p-6 text-cyan-100 font-hud cursor-pointer select-none"
    >
      {/* Background Holographic Ring */}
      <div className="relative w-44 h-44 sm:w-56 sm:h-56 flex items-center justify-center mb-8">
        <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin duration-1000" />
        <div className="absolute inset-4 rounded-full border border-cyan-500/40 border-b-cyan-300 animate-spin duration-700 [animation-direction:reverse]" />
        <div className="absolute inset-10 rounded-full bg-cyan-950/40 border border-cyan-400/50 shadow-[0_0_30px_rgba(0,240,255,0.4)] flex items-center justify-center">
          <span className="font-display font-black text-2xl text-cyan-200 glow-text-cyan tracking-wider">
            J·X·S
          </span>
        </div>
      </div>

      {/* Title */}
      <h1 className="font-display font-black text-xl sm:text-2xl text-cyan-100 tracking-[0.2em] uppercase glow-text-cyan text-center mb-2">
        J.A.R.V.I.S-x-shresth
      </h1>
      <p className="text-xs font-mono text-cyan-400/80 tracking-widest uppercase mb-6 text-center">
        MARK VII QUANTUM VOICE ASSISTANT // SCHOOL PRESENTATION EDITION
      </p>

      {/* Progress Bar */}
      <div className="w-full max-w-md bg-black/60 border border-cyan-500/40 rounded-full h-2.5 overflow-hidden p-0.5 mb-3 shadow-[0_0_15px_rgba(0,240,255,0.2)]">
        <div
          className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full rounded-full transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Status Stage Text */}
      <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
        <span>{stage}</span>
      </div>

      <span className="text-[10px] font-mono text-cyan-500/50 mt-6 uppercase tracking-widest">
        Tap anywhere to skip boot sequence
      </span>
    </div>
  );
};
