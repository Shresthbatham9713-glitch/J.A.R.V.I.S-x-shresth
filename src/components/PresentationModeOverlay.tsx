import React, { useEffect, useState } from 'react';
import { ArcReactor } from './ArcReactor';
import { AssistantState, Language, ChatMessage } from '../types/jarvis';
import { Maximize2, Minimize2, Mic, Volume2, Sparkles, Youtube, Tv, Shield, X, Bot, Play } from 'lucide-react';

interface PresentationModeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  assistantState: AssistantState;
  onToggleListening: () => void;
  isListening: boolean;
  transcriptPreview?: string;
  onTriggerDirective: (directive: string) => void;
  lastMessage?: ChatMessage | null;
  language: Language;
}

const DEMO_DIRECTIVES = [
  { label: '🕉️ Play Hanuman Chalisa', query: 'Hey Jarvis, play Hanuman Chalisa.', desc: 'YouTube Holo-Deck' },
  { label: '🎮 Search Minecraft', query: 'Jarvis, YouTube par Minecraft search karo.', desc: 'Hindi YouTube Search' },
  { label: '🎵 Arijit Singh Songs', query: 'Jarvis, play Arijit Singh songs.', desc: 'Music Direct' },
  { label: '🧠 Quantum Maths: 25 * 4', query: 'Jarvis, calculate 25 multiplied by 4.', desc: 'Reasoning' },
  { label: '🇮🇳 GK (Hindi): भारत की राजधानी', query: 'जार्विस, भारत की राजधानी क्या है?', desc: 'Bilingual Hindi' },
  { label: '📺 Cast to Smart TV', query: 'Jarvis, play this video on my TV.', desc: 'Google Cast' },
  { label: '🎬 Cinematic Mode', query: 'Jarvis, activate Cinematic Mode.', desc: 'Smart Scene' },
];

export const PresentationModeOverlay: React.FC<PresentationModeOverlayProps> = ({
  isOpen,
  onClose,
  assistantState,
  onToggleListening,
  isListening,
  transcriptPreview,
  onTriggerDirective,
  lastMessage,
  language,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    // Listen for ESC key to exit
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Try requesting fullscreen if supported
    try {
      if (document.fullscreenElement === null && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      }
    } catch {
      // ignore
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#02050e] text-cyan-100 flex flex-col justify-between p-3 sm:p-6 overflow-hidden select-none font-hud">
      {/* Background Animated Cyber Grid */}
      <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(#00f0ff_1px,transparent_1px)] [background-size:24px_24px]" />

      {/* Top Presentation Ribbon */}
      <div className="relative z-10 flex items-center justify-between border-b border-cyan-500/30 pb-3 bg-black/40 backdrop-blur-md px-4 py-2 rounded-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-cyan-500/20 border border-cyan-400 flex items-center justify-center glow-cyan-sm">
            <span className="font-display font-black text-xs text-cyan-300">J·X·S</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-black text-sm sm:text-lg tracking-widest text-cyan-100 glow-text-cyan uppercase">
                J.A.R.V.I.S-x-shresth
              </h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 animate-pulse">
                LIVE PRESENTATION MODE
              </span>
            </div>
            <p className="text-[10px] font-mono text-cyan-400/70 tracking-widest uppercase">
              STARK QUANTUM OPERATING CORE // CREATOR: SHRESTH // SCHOOL EXHIBITION
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-2.5 py-1.5 rounded bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
            title="Exit Presentation Mode"
          >
            <X className="w-4 h-4" />
            <span>Exit (ESC)</span>
          </button>
        </div>
      </div>

      {/* Center Stage: Heroic Arc Reactor */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center my-2 sm:my-4">
        <ArcReactor
          state={assistantState}
          onReactorClick={onToggleListening}
          isListening={isListening}
          transcriptPreview={transcriptPreview}
        />

        {/* Live Assistant Response Display */}
        {lastMessage && lastMessage.role === 'assistant' && (
          <div className="mt-4 max-w-2xl w-full px-4 py-2.5 rounded-lg bg-black/75 border border-cyan-400/40 shadow-[0_0_20px_rgba(0,240,255,0.2)] text-center animate-fade-in">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-cyan-400/80 uppercase tracking-widest mb-1">
              <Bot className="w-3.5 h-3.5 text-cyan-300" />
              <span>JARVIS Neural Vocalization:</span>
            </div>
            <p className="text-xs sm:text-sm font-mono text-cyan-100 leading-relaxed">
              &ldquo;{lastMessage.text}&rdquo;
            </p>
          </div>
        )}
      </div>

      {/* Bottom Bar: Quick Presentation Showcase Triggers for Judges */}
      <div className="relative z-10 bg-black/60 backdrop-blur-md border border-cyan-500/30 p-3 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Interactive Demo Triggers for Judges & Audience:</span>
          </div>
          <span className="text-[10px] font-mono text-cyan-500/80">Tap any button to execute instant voice/query demo</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {DEMO_DIRECTIVES.map((d) => (
            <button
              key={d.label}
              type="button"
              onClick={() => onTriggerDirective(d.query)}
              className="p-2 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 hover:border-cyan-400/60 text-left transition-all group cursor-pointer"
            >
              <div className="text-[11px] font-mono font-bold text-cyan-200 group-hover:text-cyan-100 truncate">
                {d.label}
              </div>
              <div className="text-[9px] font-mono text-cyan-400/60 truncate mt-0.5">
                {d.desc}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
