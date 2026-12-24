import React from 'react';
import { Bot, X, Sparkles, Youtube, Tv, ShieldCheck, CheckCircle2, Copy, Check, ExternalLink, Cpu, Globe, Mic } from 'lucide-react';

interface AboutProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutProjectModal: React.FC<AboutProjectModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const handleCopySummary = () => {
    const summary = `PROJECT: J.A.R.V.I.S-x-shresth (Mark VII Quantum Voice Assistant)
CREATOR: Shresth
DESCRIPTION: A futuristic Iron Man-inspired AI assistant featuring bilingual Hindi-English voice control, official YouTube Data API v3 search and embedded player controls, and Google Cast / Smart TV playback.
TECH STACK: React 19, TypeScript, Tailwind CSS, Express, Google Gemini AI (@google/genai), Web Speech API, YouTube Data API v3, Google Cast SDK.
KEY HIGHLIGHTS:
- 100% Server-side API key proxying with zero client exposure.
- Dual-engine Speech-To-Text & Text-To-Speech with British JARVIS & Indian Hindi voice profiles.
- 12 YouTube Voice Playback & Search Directives.
- Google Cast & Xiaomi Android TV DIAL integration.
- Responsive design tailored for mobile, tablet, laptop, and presentation displays.`;

    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#020716] border-2 border-cyan-500/60 rounded-xl shadow-[0_0_40px_rgba(0,240,255,0.3)] overflow-hidden font-hud"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Strip */}
        <div className="flex items-center justify-between px-4 py-3 bg-cyan-950/70 border-b border-cyan-500/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-cyan-500/20 border border-cyan-400 flex items-center justify-center glow-cyan-sm">
              <Bot className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-cyan-100 tracking-wider uppercase glow-text-cyan">
                About Project // J.A.R.V.I.S-x-shresth
              </h2>
              <p className="text-[10px] font-mono text-cyan-400/80 tracking-widest uppercase">
                STARK QUANTUM AI // SCHOOL PRESENTATION DOSSIER
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-cyan-400 hover:text-white hover:bg-cyan-900/60 transition-colors cursor-pointer"
            title="Close dossier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs font-mono text-cyan-200/90 leading-relaxed custom-scrollbar">
          {/* Executive Overview */}
          <div className="p-3.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30">
            <div className="flex items-center gap-2 mb-2 text-cyan-300 font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Project Executive Summary</span>
            </div>
            <p className="text-[11px] leading-relaxed text-cyan-100">
              <strong className="text-cyan-300">J.A.R.V.I.S-x-shresth</strong> is an advanced, production-grade AI assistant created by <strong>Shresth</strong>. Built to emulate Tony Stark’s iconic JARVIS system, it seamlessly bridges conversational intelligence, bilingual speech processing (Hindi and English), complete YouTube voice control, and Smart TV casting into a unified holographic dashboard.
            </p>
          </div>

          {/* Key Presentation Features */}
          <div>
            <h3 className="text-xs font-bold text-cyan-300 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Core Technological Pillars</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded bg-black/50 border border-cyan-500/20 flex items-start gap-2">
                <Mic className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-cyan-200 text-[11px]">Bilingual Voice Engine</h4>
                  <p className="text-[10px] text-cyan-400/70 mt-0.5">
                    Real-time speech-to-text with auto language detection for Hindi and English. High-fidelity synthesis using British JARVIS and Indian Hindi voices.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded bg-black/50 border border-cyan-500/20 flex items-start gap-2">
                <Youtube className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-cyan-200 text-[11px]">YouTube AI Holo-Deck</h4>
                  <p className="text-[10px] text-cyan-400/70 mt-0.5">
                    Official YouTube Data API v3 search, embedded IFrame Player, timeline scrubbing, volume controls, category chips, and 12 voice playback directives.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded bg-black/50 border border-cyan-500/20 flex items-start gap-2">
                <Tv className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-cyan-200 text-[11px]">Smart TV & Google Cast</h4>
                  <p className="text-[10px] text-cyan-400/70 mt-0.5">
                    Google Cast Sender SDK and Xiaomi Android TV DIAL protocol support. Voice command: &ldquo;Play this on my TV&rdquo;.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded bg-black/50 border border-cyan-500/20 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-cyan-200 text-[11px]">Zero-Leakage Security</h4>
                  <p className="text-[10px] text-cyan-400/70 mt-0.5">
                    All Gemini AI and YouTube API keys are strictly guarded behind an Express backend proxy with automatic multi-model failover.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* School Presentation Checklist */}
          <div>
            <h3 className="text-xs font-bold text-cyan-300 uppercase tracking-widest mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Presentation Verification Checklist</span>
            </h3>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span>Voice Recognition: &ldquo;Play Hanuman Chalisa&rdquo;, &ldquo;Search Minecraft videos&rdquo;</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span>Hindi Voice Commands: &ldquo;जार्विस, यूट्यूब पर माइनक्राफ्ट सर्च करो&rdquo;</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span>Mathematics & Quantum Logic: Accurate calculations without hallucinations</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span>Central Arc Reactor: Audio visualizer, reactive pulse, and multi-state HUD</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400">✔</span>
                <span>Mobile Responsive: Full support across phones, tablets, and presentation screens</span>
              </div>
            </div>
          </div>

          {/* Technical Specifications */}
          <div className="p-3 rounded bg-black/40 border border-cyan-500/20 text-[10px]">
            <div className="text-cyan-400 uppercase font-bold mb-1">Architecture Specifications:</div>
            <p className="text-cyan-300/80">
              Node.js 22 LTS · Express 4 · Google Gemini 3.8 / 3.5 Flash · React 19 · Vite 8 · Tailwind CSS 4 · YouTube Data API v3 · Web Speech API
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-4 py-3 bg-cyan-950/60 border-t border-cyan-500/30">
          <button
            type="button"
            onClick={handleCopySummary}
            className="px-3 py-1.5 rounded bg-cyan-900/40 hover:bg-cyan-800/60 border border-cyan-500/40 text-cyan-200 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Summary Copied!' : 'Copy Presentation Summary'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono transition-colors shadow-[0_0_12px_rgba(0,240,255,0.4)] cursor-pointer"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
};
