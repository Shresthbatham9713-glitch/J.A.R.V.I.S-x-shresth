import React, { useEffect, useState } from 'react';
import { GeminiMaleVoiceName, Language, VoiceSettings } from '../types/jarvis';
import { DEFAULT_VOICE_SETTINGS, GEMINI_MALE_VOICES } from '../hooks/useVoiceAssistant';
import {
  Volume2,
  Sliders,
  X,
  Check,
  Play,
  Square,
  Sparkles,
  Cpu,
  RefreshCw,
  Radio,
  ShieldCheck,
} from 'lucide-react';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  maleVoices: SpeechSynthesisVoice[];
  voiceSettings: VoiceSettings;
  onUpdateSettings: (settings: Partial<VoiceSettings>) => void;
  onPreviewVoice: (customText?: string, overrideSettings?: Partial<VoiceSettings>, previewLang?: Language) => void;
  isSpeaking: boolean;
  onStopSpeaking: () => void;
  activeTtsEngineLabel?: string;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  maleVoices,
  voiceSettings,
  onUpdateSettings,
  onPreviewVoice,
  isSpeaking,
  onStopSpeaking,
  activeTtsEngineLabel,
}) => {
  const [provider, setProvider] = useState<'gemini' | 'browser'>(voiceSettings.provider || 'gemini');
  const [geminiVoice, setGeminiVoice] = useState<GeminiMaleVoiceName>(voiceSettings.geminiVoice || 'Charon');
  const [selectedURI, setSelectedURI] = useState(voiceSettings.voiceURI);
  const [rate, setRate] = useState(voiceSettings.rate || 0.88);
  const [pitch, setPitch] = useState(voiceSettings.pitch || 0.78);
  const [volume, setVolume] = useState(voiceSettings.volume ?? 1.0);
  const [metallicResonance, setMetallicResonance] = useState(voiceSettings.metallicResonance !== false);

  useEffect(() => {
    setProvider(voiceSettings.provider || 'gemini');
    setGeminiVoice(voiceSettings.geminiVoice || 'Charon');
    setSelectedURI(voiceSettings.voiceURI);
    setRate(voiceSettings.rate || 0.88);
    setPitch(voiceSettings.pitch || 0.78);
    setVolume(voiceSettings.volume ?? 1.0);
    setMetallicResonance(voiceSettings.metallicResonance !== false);
  }, [voiceSettings, isOpen]);

  if (!isOpen) return null;

  const handleProviderChange = (nextProvider: 'gemini' | 'browser') => {
    setProvider(nextProvider);
    onUpdateSettings({ provider: nextProvider });
  };

  const handleSelectGeminiVoice = (voiceId: GeminiMaleVoiceName) => {
    setGeminiVoice(voiceId);
    setProvider('gemini');
    onUpdateSettings({ provider: 'gemini', geminiVoice: voiceId });
  };

  const handleSelectBrowserVoice = (uri: string) => {
    setSelectedURI(uri);
    setProvider('browser');
    onUpdateSettings({ provider: 'browser', voiceURI: uri });
  };

  const handlePreviewEnglish = () => {
    if (isSpeaking) {
      onStopSpeaking();
      return;
    }
    onPreviewVoice(
      'Good evening, Sir. J.A.R.V.I.S. deep baritone voice synthesis is calibrated and operating at peak clarity across Blue Mode and Red Protocol. At your service, Sir.',
      { provider, geminiVoice, voiceURI: selectedURI, rate, pitch, volume, metallicResonance },
      'en'
    );
  };

  const handlePreviewHindi = () => {
    if (isSpeaking) {
      onStopSpeaking();
      return;
    }
    onPreviewVoice(
      'नमस्कार श्रेष्ठ सर। जार्विस डीप रोबोटिक मेल वॉयस सक्रिय है। सभी प्रणालियाँ सामान्य और सुरक्षित हैं। आदेश दीजिए, सर।',
      { provider, geminiVoice, voiceURI: selectedURI, rate, pitch, volume, metallicResonance },
      'hi'
    );
  };

  const handleResetDefaults = () => {
    const defaults: VoiceSettings = {
      ...DEFAULT_VOICE_SETTINGS,
      voiceURI: maleVoices[0]?.voiceURI || '',
    };
    setProvider(defaults.provider);
    setGeminiVoice(defaults.geminiVoice);
    setSelectedURI(defaults.voiceURI);
    setRate(defaults.rate);
    setPitch(defaults.pitch);
    setVolume(defaults.volume);
    setMetallicResonance(defaults.metallicResonance);
    onUpdateSettings(defaults);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#020716] border-2 border-cyan-500/70 rounded-xl shadow-[0_0_50px_rgba(0,240,255,0.35)] overflow-hidden font-hud"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Strip */}
        <div className="flex items-center justify-between px-4 py-3 bg-cyan-950/70 border-b border-cyan-500/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-cyan-500/20 border border-cyan-400 flex items-center justify-center glow-cyan-sm">
              <Volume2 className="w-5 h-5 text-cyan-300 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-cyan-100 tracking-wider uppercase glow-text-cyan flex items-center gap-2">
                <span>Deep Robotic Male AI Voice Calibration</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/50">
                  MALE ONLY
                </span>
              </h2>
              <p className="text-[10px] font-mono text-cyan-400/80 tracking-widest uppercase">
                GEMINI 3.8 NEURAL BARITONE // BRITISH ENGLISH &amp; NATURAL INDIAN HINDI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-cyan-400 hover:text-white hover:bg-cyan-900/60 transition-colors cursor-pointer"
            title="Close voice settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs font-mono text-cyan-200/90 leading-relaxed">
          {/* Active Engine Summary + Instant English & Hindi Male Tests */}
          <div className="p-3.5 rounded-lg bg-cyan-950/45 border border-cyan-500/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[10px] text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                  <span>ACTIVE VOICE IDENTITY (BLUE MODE &amp; RED PROTOCOL)</span>
                </div>
                <div className="text-sm font-bold text-cyan-100 tracking-wide mt-0.5">
                  {activeTtsEngineLabel ||
                    (provider === 'gemini'
                      ? `Gemini Neural Male (${geminiVoice} · ${rate.toFixed(2)}x Baritone)`
                      : `Browser Male (${maleVoices.find((v) => v.voiceURI === selectedURI)?.name || 'Male Fallback'})`)}
                </div>
                <div className="text-[10px] text-cyan-400/75 mt-0.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>Female profiles permanently excluded · Consistent deep male baritone everywhere</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewEnglish}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                  isSpeaking
                    ? 'bg-rose-600 text-white shadow-[0_0_12px_rgba(244,63,94,0.7)]'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                }`}
              >
                {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isSpeaking ? 'Stop Audio' : 'Test English Male Voice'}</span>
              </button>

              <button
                type="button"
                onClick={handlePreviewHindi}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-amber-300" />
                <span>Test Hindi Male Voice (हिन्दी)</span>
              </button>
            </div>
          </div>

          {/* Speech Provider Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleProviderChange('gemini')}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                provider === 'gemini'
                  ? 'bg-cyan-950/80 border-cyan-400 shadow-[0_0_14px_rgba(0,240,255,0.22)]'
                  : 'bg-black/40 border-cyan-500/20 hover:border-cyan-500/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-100 text-xs">Gemini 3.8 Neural Male TTS</span>
                {provider === 'gemini' && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold">ACTIVE</span>
                )}
              </div>
              <p className="text-[10px] text-cyan-400/75 mt-1">
                Server-synthesized deep baritone male voice for British English, Indian Hindi &amp; Hinglish.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleProviderChange('browser')}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                provider === 'browser'
                  ? 'bg-cyan-950/80 border-cyan-400 shadow-[0_0_14px_rgba(0,240,255,0.22)]'
                  : 'bg-black/40 border-cyan-500/20 hover:border-cyan-500/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-100 text-xs">Local Browser Male Fallback</span>
                {provider === 'browser' && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold">ACTIVE</span>
                )}
              </div>
              <p className="text-[10px] text-cyan-400/75 mt-1">
                Zero-latency device speech (strictly filtered to verified male voices only: {maleVoices.length} detected).
              </p>
            </button>
          </div>

          {/* Gemini Neural Male Voice Profiles */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-widest flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>Supported Neural Male Baritone Profiles</span>
              </span>
              <span className="text-[10px] text-cyan-500">Gemini 3.8 TTS Allowlist</span>
            </div>

            <div className="space-y-1.5">
              {GEMINI_MALE_VOICES.map((voice) => {
                const isSelected = provider === 'gemini' && geminiVoice === voice.id;
                return (
                  <div
                    key={voice.id}
                    onClick={() => handleSelectGeminiVoice(voice.id)}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-950/80 border-cyan-400 shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                        : 'bg-black/40 border-cyan-500/20 hover:border-cyan-500/50 hover:bg-cyan-950/30'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-cyan-400 bg-cyan-500 text-slate-950' : 'border-cyan-500/40'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-cyan-100 truncate">{voice.label}</div>
                        <div className="text-[10px] text-cyan-400/70 truncate">
                          {voice.tagline} · {voice.accentNote}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewVoice(
                          'Good evening, Sir. Systems online and ready for your directive.',
                          { provider: 'gemini', geminiVoice: voice.id, rate, pitch, volume, metallicResonance },
                          'en'
                        );
                      }}
                      className="px-2 py-1 rounded bg-cyan-900/50 hover:bg-cyan-800/70 border border-cyan-500/35 text-[10px] text-cyan-200 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5" />
                      <span>Sample</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Acoustic Fine-Tuning Sliders */}
          <div className="p-3.5 rounded-lg bg-black/50 border border-cyan-500/30 space-y-3.5">
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-widest flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Voice Cadence, Baritone Resonance &amp; Metallic Sheen</span>
            </div>

            {/* Speech Rate */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-cyan-300">Speech Rate (Calm Authoritative Cadence):</span>
                <span className="text-cyan-400 font-bold">{rate.toFixed(2)}x (Target: 0.88x)</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.20"
                step="0.01"
                value={rate}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setRate(v);
                  onUpdateSettings({ rate: v });
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-cyan-500/70 mt-0.5">
                <span>Deep &amp; Measured (0.75x)</span>
                <span>JARVIS Standard (0.88x)</span>
                <span>Brisk (1.20x)</span>
              </div>
            </div>

            {/* Subtle Futuristic Metallic Resonance Toggle */}
            <div className="flex items-center justify-between p-2.5 rounded bg-cyan-950/30 border border-cyan-500/25">
              <div>
                <div className="text-xs font-bold text-cyan-100 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Subtle Futuristic Metallic Resonance</span>
                </div>
                <div className="text-[10px] text-cyan-400/75">
                  Adds refined 8.5ms acoustic metallic sheen with baritone warmth (zero distortion).
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !metallicResonance;
                  setMetallicResonance(next);
                  onUpdateSettings({ metallicResonance: next });
                }}
                className={`px-3 py-1 rounded font-bold text-[11px] transition-all cursor-pointer ${
                  metallicResonance
                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(0,240,255,0.5)]'
                    : 'bg-slate-800 text-cyan-400 border border-cyan-500/30'
                }`}
              >
                {metallicResonance ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Pitch (Browser Fallback Depth) */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-cyan-300">Fallback Baritone Pitch:</span>
                <span className="text-cyan-400 font-bold">{pitch.toFixed(2)} (Low: 0.78)</span>
              </div>
              <input
                type="range"
                min="0.65"
                max="0.95"
                step="0.01"
                value={pitch}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setPitch(v);
                  onUpdateSettings({ pitch: v });
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            {/* Volume */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-cyan-300">Acoustic Output Volume:</span>
                <span className="text-cyan-400 font-bold">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={volume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setVolume(v);
                  onUpdateSettings({ volume: v });
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Optional Local Browser Male Fallback List */}
          {maleVoices.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-cyan-300/80 uppercase tracking-widest mb-1.5">
                Detected Local Male Browser Voices ({maleVoices.length} — Secondary Fallback)
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                {maleVoices.map((voice) => {
                  const isSelected = provider === 'browser' && voice.voiceURI === selectedURI;
                  return (
                    <div
                      key={voice.voiceURI}
                      onClick={() => handleSelectBrowserVoice(voice.voiceURI)}
                      className={`px-2.5 py-2 rounded border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-cyan-950/75 border-cyan-400'
                          : 'bg-black/35 border-cyan-500/15 hover:border-cyan-500/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-cyan-100 truncate">{voice.name}</div>
                        <div className="text-[10px] text-cyan-500">{voice.lang}</div>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 bg-cyan-950/60 border-t border-cyan-500/30">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-1.5 rounded bg-cyan-900/40 hover:bg-cyan-800/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Deep Baritone Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono transition-colors shadow-[0_0_12px_rgba(0,240,255,0.4)] cursor-pointer"
          >
            Confirm &amp; Save
          </button>
        </div>
      </div>
    </div>
  );
};
