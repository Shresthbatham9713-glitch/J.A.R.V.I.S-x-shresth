import React, { useState, useEffect } from 'react';
import { Language, AssistantState } from '../types/jarvis';
import {
  ShieldAlert,
  Radio,
  Volume2,
  VolumeX,
  Presentation,
  Info,
  Sliders,
  History,
  Power,
  Cloud,
  Gamepad2,
} from 'lucide-react';

interface HeaderHUDProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  assistantState: AssistantState;
  isVoiceMuted: boolean;
  onToggleVoiceMute: () => void;
  onOpenAbout?: () => void;
  onOpenPresentation?: () => void;
  onOpenVoiceSettings?: () => void;
  onOpenHistory?: () => void;
  onOpenRedProtocol?: () => void;
  onOpenArcade?: () => void;
  onToggleMasterPower?: () => void;
  isCloudSignedIn?: boolean;
  conversationCount?: number;
}

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  language,
  onLanguageChange,
  isVoiceMuted,
  onToggleVoiceMute,
  onOpenAbout,
  onOpenPresentation,
  onOpenVoiceSettings,
  onOpenHistory,
  onOpenRedProtocol,
  onOpenArcade,
  onToggleMasterPower,
  isCloudSignedIn = false,
  conversationCount = 0,
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');
  const [millis, setMillis] = useState<string>('00');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');
      const ms = String(Math.floor(now.getMilliseconds() / 10)).padStart(2, '0');
      setCurrentTime(`${hours}:${mins}:${secs}`);
      setMillis(ms);

      const dateStr = now
        .toLocaleDateString('en-US', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
        .toUpperCase();
      setCurrentDate(dateStr);
    };

    updateClock();
    const timer = setInterval(updateClock, 50);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="relative w-full border-b border-cyan-500/30 bg-[#020614]/85 backdrop-blur-md px-3 sm:px-6 py-2.5 z-30">
      {/* Subtle top glowing line */}
      <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_8px_#00f0ff]" />

      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3">
        {/* Left: Project Branding & Iron Man Core Identity */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-cyan-950/60 border border-cyan-400 flex items-center justify-center glow-cyan-sm">
            <span className="font-display font-black text-xs text-cyan-300">J·X·S</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-sm sm:text-base tracking-wider text-cyan-100 glow-text-cyan uppercase">
                J.A.R.V.I.S-x-shresth
              </h1>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                MK VII
              </span>
            </div>
            <p className="text-[10px] font-mono text-cyan-400/70 tracking-widest uppercase">
              STARK NEURAL INTERFACE // SHRESTH PROTOCOL
            </p>
          </div>
        </div>

        {/* Center: Live Futuristic HUD Digital Clock & Date */}
        <div className="flex items-center gap-4 px-4 py-1.5 rounded-lg bg-black/50 border border-cyan-500/25">
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="text-sm sm:text-base font-mono font-bold text-cyan-100 tracking-wider tabular-nums glow-text-cyan">
              {currentTime}
              <span className="text-xs text-cyan-400 font-normal">.{millis}</span>
            </span>
          </div>
          <div className="h-4 w-[1px] bg-cyan-500/30" />
          <div className="text-[11px] font-mono text-cyan-300/90 tracking-widest whitespace-nowrap">
            {currentDate}
          </div>
        </div>

        {/* Right: Controls (Red Protocol, Chat History, Presentation, About, Voice, Language, Mute, Power) */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {/* Built-in Mini Game Center: JARVIS X ARCADE */}
          {onOpenArcade && (
            <button
              type="button"
              onClick={onOpenArcade}
              data-testid="hud-open-arcade-btn"
              className="px-2.5 py-1 rounded bg-lime-950/70 hover:bg-lime-900/80 border border-lime-400/70 hover:border-lime-300 text-lime-200 text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(163,230,53,0.3)] cursor-pointer"
              title="Open JARVIS X ARCADE — Built-in Mini Game Center (11 Playable Games)"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-lime-400" />
              <span>ARCADE</span>
            </button>
          )}

          {/* Separate Advanced Security Mode Entry: RED PROTOCOL */}
          {onOpenRedProtocol && (
            <button
              type="button"
              onClick={onOpenRedProtocol}
              className="px-2.5 py-1 rounded bg-red-950/75 hover:bg-red-900/85 border border-red-500/70 hover:border-red-400 text-red-200 text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(239,68,68,0.35)] cursor-pointer"
              title="Open RED PROTOCOL — Advanced Security Mode (PIN Protected)"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              <span>RED PROTOCOL</span>
            </button>
          )}

          {/* Permanent Chat History & Account Sync Button */}
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-2 py-1 rounded bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/40 text-cyan-200 text-xs font-mono flex items-center gap-1.5 transition-all cursor-pointer"
              title="Permanent Chat History, Cloud Account & AI Memory"
            >
              <History className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">HISTORY</span>
              {isCloudSignedIn && (
                <span className="flex items-center gap-0.5 text-[10px] text-emerald-300">
                  <Cloud className="w-3 h-3" />
                  {conversationCount > 0 ? <span>{conversationCount}</span> : null}
                </span>
              )}
            </button>
          )}

          {/* Presentation Mode Button */}
          {onOpenPresentation && (
            <button
              type="button"
              onClick={onOpenPresentation}
              className="px-2.5 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-400/50 hover:border-cyan-300 text-cyan-200 text-xs font-mono flex items-center gap-1.5 transition-all shadow-[0_0_10px_rgba(0,240,255,0.25)] cursor-pointer"
              title="Enter Fullscreen Presentation Mode for School Presentation"
            >
              <Presentation className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span className="hidden xl:inline font-bold">PRESENTATION</span>
            </button>
          )}

          {/* About Project Dossier Button */}
          {onOpenAbout && (
            <button
              type="button"
              onClick={onOpenAbout}
              className="p-1.5 sm:px-2 sm:py-1 rounded bg-black/60 hover:bg-cyan-950/80 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1 transition-all cursor-pointer"
              title="About J.A.R.V.I.S-x-shresth Project & Architecture"
            >
              <Info className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">ABOUT</span>
            </button>
          )}

          {/* Voice Calibration & Settings Button */}
          {onOpenVoiceSettings && (
            <button
              type="button"
              onClick={onOpenVoiceSettings}
              className="p-1.5 sm:px-2 sm:py-1 rounded bg-black/60 hover:bg-cyan-950/80 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1 transition-all cursor-pointer"
              title="Calibrate Deep Robotic Male Voice, Speed & Metallic Resonance"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">VOICE</span>
            </button>
          )}

          {/* Strict Language Toggle: English & Hindi */}
          <div className="flex items-center p-0.5 rounded bg-slate-950 border border-cyan-500/30">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-2 py-1 text-xs font-hud uppercase tracking-wider rounded transition-all cursor-pointer ${
                language === 'en'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.7)]'
                  : 'text-cyan-400/80 hover:text-cyan-200'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`px-2 py-1 text-xs font-hud uppercase tracking-wider rounded transition-all cursor-pointer ${
                language === 'hi'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.7)]'
                  : 'text-cyan-400/80 hover:text-cyan-200'
              }`}
            >
              हिन्दी
            </button>
          </div>

          {/* Voice Output Toggle */}
          <button
            type="button"
            onClick={onToggleVoiceMute}
            className={`p-1.5 rounded border text-xs font-mono flex items-center gap-1 transition-all cursor-pointer ${
              isVoiceMuted
                ? 'bg-rose-950/40 border-rose-500/50 text-rose-400'
                : 'bg-cyan-950/40 border-cyan-500/30 text-cyan-300 hover:border-cyan-400'
            }`}
            title={isVoiceMuted ? 'Voice Muted - Click to Unmute' : 'Voice Enabled - Click to Mute'}
          >
            {isVoiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>

          {/* Master Power ON/OFF Button */}
          {onToggleMasterPower && (
            <button
              type="button"
              onClick={onToggleMasterPower}
              className="p-1.5 rounded border bg-cyan-950/40 hover:bg-rose-950/60 border-cyan-500/30 hover:border-rose-500/60 text-cyan-300 hover:text-rose-300 transition-all cursor-pointer"
              title="Master System Power OFF (Standby)"
            >
              <Power className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
