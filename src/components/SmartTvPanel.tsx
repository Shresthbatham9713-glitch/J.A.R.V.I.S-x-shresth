import React, { useState, useRef, useEffect } from 'react';
import {
  Tv,
  Cast,
  Bluetooth,
  Wifi,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Square,
  RefreshCw,
  Power,
  ShieldCheck,
  AlertTriangle,
  Info,
  KeyRound,
  ChevronRight,
  Radio,
  Sparkles,
  Terminal,
  Trash2,
  ChevronDown,
  ChevronUp,
  Activity,
  CheckCircle2,
  Youtube,
  Search,
} from 'lucide-react';
import { SmartTvState, SmartTvDevice, TvDiagnosticLog } from '../types/jarvis';

interface SmartTvPanelProps {
  tvState: SmartTvState;
  onConnectTv: (ip?: string) => void;
  onProbeXiaomiTv: (ip: string) => void;
  onConnectCast: () => void;
  onConnectBluetooth: () => void;
  onConnectPresentation: () => void;
  onInitiateManualPairing: (name: string, ip?: string) => void;
  onConfirmPin: (pin: string) => void;
  onCancelPairing: () => void;
  onDisconnect: () => void;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onVolumeChange: (vol: number) => void;
  onVolumeUp: () => void;
  onVolumeDown: () => void;
  onToggleMute: () => void;
  onCastCurrentYouTube: (videoId?: string, title?: string) => void;
  onTriggerScene: (sceneId: 'cinematic' | 'morning_news' | 'late_night' | 'party') => void;
  onRunDiagnostics?: () => void;
  onClearLogs?: () => void;
}

export const SmartTvPanel: React.FC<SmartTvPanelProps> = ({
  tvState,
  onConnectTv,
  onProbeXiaomiTv,
  onConnectCast,
  onConnectBluetooth,
  onConnectPresentation,
  onInitiateManualPairing,
  onConfirmPin,
  onCancelPairing,
  onDisconnect,
  onPlay,
  onPause,
  onStop,
  onVolumeChange,
  onVolumeUp,
  onVolumeDown,
  onToggleMute,
  onCastCurrentYouTube,
  onTriggerScene,
  onRunDiagnostics,
  onClearLogs,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [customTvName, setCustomTvName] = useState('Xiaomi Android TV');
  const [customTvIp, setCustomTvIp] = useState('192.168.1.105');
  const [ytVideoInput, setYtVideoInput] = useState('AETFv498624');
  const [ytTitleInput, setYtTitleInput] = useState('Shri Hanuman Chalisa - Hariharan');
  const [showManualModal, setShowManualModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'handshake' | 'connected' | 'errors'>('all');
  const [isLogExpanded, setIsLogExpanded] = useState<boolean>(true);
  const logContainerRef = useRef<HTMLDivElement>(null);

  const isConnected = tvState.status === 'connected' && Boolean(tvState.connectedDevice);
  const isConnecting = tvState.status === 'connecting' || tvState.status === 'scanning' || tvState.status === 'pairing';
  const isPlaying = tvState.playbackState === 'playing';

  // Normalize Connection Status Label
  const connectionStatusLabel = isConnected
    ? 'CONNECTED'
    : isConnecting
    ? 'CONNECTING'
    : 'DISCONNECTED';

  // Auto-scroll logs to top when updated
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = 0;
    }
  }, [tvState.diagnosticLogs]);

  const logs = tvState.diagnosticLogs || [];
  const filteredLogs = logs.filter((log) => {
    if (logFilter === 'handshake') {
      return log.statusTag === 'Handshake' || log.statusTag === 'Discovering...' || log.statusTag === 'Pairing...';
    }
    if (logFilter === 'connected') {
      return log.statusTag === 'Connected';
    }
    if (logFilter === 'errors') {
      return log.level === 'error' || log.statusTag === 'Error';
    }
    return true;
  });

  return (
    <div className="hud-panel corner-brackets p-3 sm:p-4 rounded-lg border-hud flex flex-col gap-3">
      {/* 1. TOP HEADER & CONNECTION STATUS BADGE */}
      <div className="flex items-center justify-between pb-2 border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-hud font-semibold text-cyan-200 tracking-wider uppercase">
            Smart TV Command Console
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Explicit Connection Status Indicator */}
          <span
            className={`text-[10px] font-mono px-2.5 py-0.5 rounded border uppercase flex items-center gap-1.5 transition-all ${
              isConnected
                ? 'bg-emerald-950/70 text-emerald-400 border-emerald-500/50 glow-text-cyan shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                : isConnecting
                ? 'bg-amber-950/70 text-amber-300 border-amber-500/50 animate-pulse shadow-[0_0_10px_rgba(245,158,11,0.3)]'
                : 'bg-cyan-950/40 text-cyan-500/80 border-cyan-500/30'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isConnected
                  ? 'bg-emerald-400 animate-ping'
                  : isConnecting
                  ? 'bg-amber-400 animate-spin'
                  : 'bg-cyan-600'
              }`}
            />
            <span className="font-bold tracking-wider">{connectionStatusLabel}</span>
          </span>

          <button
            onClick={() => setShowInfoModal(true)}
            className="text-cyan-400/80 hover:text-cyan-100 p-1 rounded hover:bg-cyan-950/40 transition-colors"
            title="Xiaomi Android TV Protocol & Companion Guide"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. TELEMETRY STATUS STRIP */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
        {/* Google Cast / Wi-Fi */}
        <div className="bg-black/40 border border-cyan-500/20 p-1.5 rounded flex items-center justify-between">
          <div className="flex items-center gap-1 text-cyan-400">
            <Cast className="w-3 h-3" />
            <span>Google Cast</span>
          </div>
          <span
            className={`font-semibold ${
              tvState.connectionType === 'google_cast'
                ? 'text-emerald-400'
                : tvState.isCastFrameworkAvailable
                ? 'text-cyan-300'
                : 'text-cyan-600'
            }`}
          >
            {tvState.connectionType === 'google_cast'
              ? 'CONNECTED'
              : tvState.isCastFrameworkAvailable
              ? 'READY'
              : 'STANDBY'}
          </span>
        </div>

        {/* Xiaomi / DIAL Link */}
        <div className="bg-black/40 border border-cyan-500/20 p-1.5 rounded flex items-center justify-between">
          <div className="flex items-center gap-1 text-cyan-400">
            <Tv className="w-3 h-3" />
            <span>Xiaomi DIAL</span>
          </div>
          <span
            className={`font-semibold ${
              tvState.connectedDevice?.isXiaomi
                ? 'text-emerald-400'
                : isConnected
                ? 'text-cyan-300'
                : 'text-cyan-600'
            }`}
          >
            {tvState.connectedDevice?.isXiaomi ? 'MI TV LINK' : isConnected ? 'ACTIVE' : 'READY'}
          </span>
        </div>

        {/* Local Wi-Fi Network */}
        <div className="bg-black/40 border border-cyan-500/20 p-1.5 rounded flex items-center justify-between">
          <div className="flex items-center gap-1 text-cyan-400">
            <Wifi className="w-3 h-3" />
            <span>Wi-Fi Subnet</span>
          </div>
          <span className="font-semibold text-emerald-400">ONLINE</span>
        </div>
      </div>

      {/* Error Banner when connection fails */}
      {tvState.error && (
        <div className="p-2.5 rounded bg-rose-950/80 border border-rose-500/50 text-xs font-mono text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold text-rose-300 block mb-0.5">Connection Alert</span>
            <p className="text-[11px] leading-relaxed text-rose-200/90">{tvState.error}</p>
          </div>
        </div>
      )}

      {/* 3. QUICK SCENES SECTION (PRESET CONFIGURATIONS) */}
      <div className="bg-black/50 border border-cyan-500/30 p-2.5 sm:p-3 rounded-lg flex flex-col gap-2">
        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-500/20">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="text-[11px] font-hud font-bold text-cyan-200 uppercase tracking-wider">
              Quick Scenes // Preset Configurations
            </span>
          </div>
          {tvState.activeScene && (
            <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-400/50 text-cyan-200 uppercase tracking-widest glow-text-cyan animate-pulse">
              Active: {tvState.activeScene.replace('_', ' ')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => onTriggerScene('cinematic')}
            className={`p-2 rounded border text-left transition-all flex flex-col justify-between ${
              tvState.activeScene === 'cinematic'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold shadow-[0_0_12px_rgba(0,240,255,0.6)]'
                : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200 hover:border-cyan-400/60 hover:bg-cyan-900/40'
            }`}
          >
            <span className="text-xs font-hud uppercase">Cinematic Mode</span>
            <span className="text-[9px] font-mono opacity-80">Darken room · 95% Vol</span>
          </button>

          <button
            onClick={() => onTriggerScene('morning_news')}
            className={`p-2 rounded border text-left transition-all flex flex-col justify-between ${
              tvState.activeScene === 'morning_news'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold shadow-[0_0_12px_rgba(0,240,255,0.6)]'
                : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200 hover:border-cyan-400/60 hover:bg-cyan-900/40'
            }`}
          >
            <span className="text-xs font-hud uppercase">Morning News</span>
            <span className="text-[9px] font-mono opacity-80">Live stream · 20% Vol</span>
          </button>

          <button
            onClick={() => onTriggerScene('late_night')}
            className={`p-2 rounded border text-left transition-all flex flex-col justify-between ${
              tvState.activeScene === 'late_night'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold shadow-[0_0_12px_rgba(0,240,255,0.6)]'
                : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200 hover:border-cyan-400/60 hover:bg-cyan-900/40'
            }`}
          >
            <span className="text-xs font-hud uppercase">Late Night</span>
            <span className="text-[9px] font-mono opacity-80">Lofi relax · 15% Vol</span>
          </button>

          <button
            onClick={() => onTriggerScene('party')}
            className={`p-2 rounded border text-left transition-all flex flex-col justify-between ${
              tvState.activeScene === 'party'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold shadow-[0_0_12px_rgba(0,240,255,0.6)]'
                : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200 hover:border-cyan-400/60 hover:bg-cyan-900/40'
            }`}
          >
            <span className="text-xs font-hud uppercase">Stark Party</span>
            <span className="text-[9px] font-mono opacity-80">High energy · 85% Vol</span>
          </button>
        </div>
      </div>

      {/* 4. MAIN CONNECTIVITY SECTION */}
      {isConnected ? (
        /* ================= STATE A: CONNECTED CONTROLS ================= */
        <div className="bg-black/60 border border-emerald-500/40 p-3 rounded-lg space-y-3 shadow-[0_0_15px_rgba(16,185,129,0.15)]">
          <div className="flex items-center justify-between pb-2 border-b border-cyan-500/20">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-emerald-950 border border-emerald-400 flex items-center justify-center glow-cyan-sm">
                <Tv className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h4 className="font-hud font-bold text-xs text-emerald-300 glow-text-cyan uppercase">
                  {tvState.connectedDevice?.name || 'Connected Smart TV'}
                </h4>
                <p className="text-[10px] font-mono text-cyan-400/80">
                  {tvState.connectedDevice?.ipAddress
                    ? `IP: ${tvState.connectedDevice.ipAddress} · DIAL 8008`
                    : tvState.connectedDevice?.details || 'Wi-Fi Google Cast Active'}
                </p>
              </div>
            </div>

            <button
              onClick={onDisconnect}
              className="px-2.5 py-1 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-300 text-xs font-mono transition-colors flex items-center gap-1"
            >
              <Power className="w-3 h-3 text-rose-400" />
              <span>Disconnect</span>
            </button>
          </div>

          {/* YouTube Video Launch on TV */}
          <div className="bg-cyan-950/30 border border-cyan-500/30 p-2.5 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs font-hud text-cyan-200 uppercase">
              <div className="flex items-center gap-1.5">
                <Youtube className="w-3.5 h-3.5 text-rose-500" />
                <span>Launch YouTube on Connected TV</span>
              </div>
              {isPlaying && (
                <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  CONFIRMED STREAMING
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={ytTitleInput}
                onChange={(e) => setYtTitleInput(e.target.value)}
                placeholder="Video title / topic to play on TV"
                className="flex-1 bg-black/60 border border-cyan-500/40 rounded px-2.5 py-1.5 text-xs font-mono text-cyan-100 focus:outline-none focus:border-cyan-300"
              />
              <button
                onClick={() => onCastCurrentYouTube(ytVideoInput, ytTitleInput)}
                className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold uppercase transition-all shadow-[0_0_10px_rgba(0,240,255,0.5)] flex items-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play on TV</span>
              </button>
            </div>
          </div>

          {/* Media Playback Controls & Volume */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onPlay}
                className="p-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300"
                title="Play / Resume"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                onClick={onPause}
                className="p-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300"
                title="Pause"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onStop}
                className="p-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300"
                title="Stop"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>

            {/* Volume Slider & Controls */}
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
              <button onClick={onToggleMute} className="p-1 text-cyan-400 hover:text-cyan-200">
                {tvState.isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onVolumeDown}
                className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-[10px] hover:bg-cyan-900/60"
              >
                -
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={tvState.isMuted ? 0 : tvState.volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-16 sm:w-20 accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded"
              />
              <button
                onClick={onVolumeUp}
                className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-[10px] hover:bg-cyan-900/60"
              >
                +
              </button>
              <span className="text-[10px] w-7 text-right tabular-nums">
                {tvState.isMuted ? '0%' : `${tvState.volume}%`}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* ================= STATE B: DISCONNECTED / CONNECTION SETUP ================= */
        <div className="space-y-3">
          {/* PRIMARY FUNCTIONAL CONNECT TV BUTTON */}
          <button
            onClick={() => onConnectTv(customTvIp)}
            disabled={isConnecting}
            className={`w-full py-2.5 px-4 rounded-lg font-hud text-xs font-black tracking-widest uppercase transition-all flex items-center justify-center gap-2 ${
              isConnecting
                ? 'bg-amber-500 text-slate-950 border border-amber-300 animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.7)]'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border border-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.6)] active:scale-[0.99]'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{isConnecting ? 'CONNECTING TO TV...' : 'CONNECT SMART TV'}</span>
          </button>

          {/* XIAOMI ANDROID TV DIRECT IP PROBE CARD */}
          <div className="bg-black/50 border border-cyan-500/30 p-2.5 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs font-hud text-cyan-200">
              <span className="uppercase flex items-center gap-1.5">
                <Tv className="w-3.5 h-3.5 text-cyan-400" />
                <span>Xiaomi Android TV Direct Wi-Fi Link</span>
              </span>
              <span className="text-[10px] font-mono text-cyan-400/70">DIAL / Cast Subnet</span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customTvIp}
                onChange={(e) => setCustomTvIp(e.target.value)}
                placeholder="TV IP (e.g. 192.168.1.105)"
                className="flex-1 bg-slate-950 border border-cyan-500/40 rounded px-2.5 py-1.5 text-xs font-mono text-cyan-100 focus:outline-none focus:border-cyan-300"
              />
              <button
                onClick={() => onProbeXiaomiTv(customTvIp)}
                disabled={isConnecting}
                className="px-3 py-1.5 rounded bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 font-mono text-xs flex items-center gap-1 transition-all"
              >
                <Activity className="w-3 h-3 text-cyan-400" />
                <span>Probe & Connect</span>
              </button>
            </div>
            <p className="text-[10px] font-mono text-cyan-500/80">
              Directly probes port 8008 (DIAL YouTube receiver) & 8009 (Google Cast TLS) on your Xiaomi TV.
            </p>
          </div>

          {/* ALTERNATIVE CONNECTION PROTOCOLS GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Google Cast Picker */}
            <button
              onClick={onConnectCast}
              disabled={isConnecting}
              className="p-2 rounded bg-cyan-950/30 hover:bg-cyan-900/40 border border-cyan-500/30 hover:border-cyan-400 text-left transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-hud font-semibold text-cyan-200 flex items-center gap-1.5">
                  <Cast className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Google Cast (Native)</span>
                </span>
                <ChevronRight className="w-3 h-3 text-cyan-500" />
              </div>
              <p className="text-[10px] font-mono text-cyan-400/70">
                Chromecast built-in selector dialog.
              </p>
            </button>

            {/* Bluetooth */}
            <button
              onClick={onConnectBluetooth}
              disabled={isConnecting || !tvState.isBluetoothSupported}
              className={`p-2 rounded border text-left transition-all flex flex-col justify-between ${
                tvState.isBluetoothSupported
                  ? 'bg-cyan-950/30 hover:bg-cyan-900/40 border-cyan-500/30 hover:border-cyan-400'
                  : 'bg-slate-950/30 border-slate-800/60 opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-hud font-semibold text-cyan-200 flex items-center gap-1.5">
                  <Bluetooth className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Web Bluetooth</span>
                </span>
                <ChevronRight className="w-3 h-3 text-cyan-500" />
              </div>
              <p className="text-[10px] font-mono text-cyan-400/70">
                GATT audio & remote peripherals.
              </p>
            </button>
          </div>

          {/* Manual PIN / Companion Pairing Button */}
          <div className="flex gap-2">
            <button
              onClick={() => setShowManualModal(true)}
              className="flex-1 py-1.5 px-3 rounded bg-black/40 hover:bg-cyan-950/40 border border-cyan-500/25 hover:border-cyan-400/50 text-cyan-300 text-xs font-mono flex items-center justify-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
              <span>Manual PIN Pairing</span>
            </button>
            <button
              onClick={() => setShowInfoModal(true)}
              className="py-1.5 px-3 rounded bg-black/40 hover:bg-cyan-950/40 border border-cyan-500/25 text-cyan-400 text-xs font-mono flex items-center gap-1"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Companion Guide</span>
            </button>
          </div>

          {/* Remembered / Authorized Devices Section */}
          {tvState.availableDevices.length > 0 && (
            <div className="pt-2 border-t border-cyan-500/20 space-y-1.5">
              <span className="text-[10px] font-mono text-cyan-400/70 uppercase block">
                Authorized Known Devices:
              </span>
              {tvState.availableDevices.map((dev) => (
                <div
                  key={dev.id}
                  onClick={() => {
                    if (dev.ipAddress) {
                      onProbeXiaomiTv(dev.ipAddress);
                    } else if (dev.type === 'google_cast') {
                      onConnectCast();
                    } else {
                      onConnectTv(dev.ipAddress);
                    }
                  }}
                  className="flex items-center justify-between p-2 rounded bg-cyan-950/30 border border-cyan-500/20 hover:border-cyan-400/50 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-2">
                    <Tv className="w-3.5 h-3.5 text-cyan-300" />
                    <div>
                      <p className="text-xs font-hud text-cyan-100">{dev.name}</p>
                      <p className="text-[9px] font-mono text-cyan-400/60 uppercase">
                        {dev.ipAddress ? `IP: ${dev.ipAddress} · ` : ''}Protocol: {dev.type.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-300 px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30">
                    Connect
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. DEDICATED DIAGNOSTIC LOGS SECTION (REAL-TIME CONNECTION EVENTS & HANDSHAKE STATUS) */}
      <div className="bg-[#010611] border border-cyan-500/30 rounded-lg p-3 flex flex-col gap-2 relative">
        {/* Diagnostic Console Header */}
        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-500/20">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-xs font-hud font-bold text-cyan-200 uppercase tracking-wider">
              Diagnostic Telemetry & Handshake Console
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Live Handshake Stage Pill */}
            <span
              className={`text-[9px] font-mono px-2 py-0.5 rounded border uppercase flex items-center gap-1 ${
                isConnected
                  ? 'bg-emerald-950 text-emerald-400 border-emerald-500/40'
                  : isConnecting
                  ? 'bg-amber-950 text-amber-300 border-amber-500/40 animate-pulse'
                  : 'bg-slate-900 text-cyan-400/80 border-cyan-500/30'
              }`}
            >
              <span
                className={`w-1 h-1 rounded-full ${
                  isConnected ? 'bg-emerald-400' : isConnecting ? 'bg-amber-400 animate-ping' : 'bg-cyan-500'
                }`}
              />
              <span>
                {isConnected
                  ? 'HANDSHAKE VERIFIED'
                  : isConnecting
                  ? 'DISCOVERING...'
                  : 'STANDBY'}
              </span>
            </span>

            {/* Toggle Collapse */}
            <button
              onClick={() => setIsLogExpanded((prev) => !prev)}
              className="text-cyan-400/70 hover:text-cyan-200 p-0.5"
              title={isLogExpanded ? 'Minimize console' : 'Expand console'}
            >
              {isLogExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Toolbar & Filter Controls */}
        {isLogExpanded && (
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono pb-1 border-b border-cyan-500/10">
            {/* Filter buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setLogFilter('all')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  logFilter === 'all'
                    ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50'
                    : 'text-cyan-400/60 hover:text-cyan-300'
                }`}
              >
                All ({logs.length})
              </button>
              <button
                onClick={() => setLogFilter('handshake')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  logFilter === 'handshake'
                    ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50'
                    : 'text-cyan-400/60 hover:text-cyan-300'
                }`}
              >
                Handshake
              </button>
              <button
                onClick={() => setLogFilter('connected')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  logFilter === 'connected'
                    ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50'
                    : 'text-cyan-400/60 hover:text-cyan-300'
                }`}
              >
                Connected
              </button>
              <button
                onClick={() => setLogFilter('errors')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  logFilter === 'errors'
                    ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                    : 'text-rose-400/60 hover:text-rose-300'
                }`}
              >
                Errors
              </button>
            </div>

            {/* Diagnostic Actions */}
            <div className="flex items-center gap-1.5">
              {onRunDiagnostics && (
                <button
                  onClick={onRunDiagnostics}
                  className="px-2 py-0.5 rounded bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 text-[10px] flex items-center gap-1 transition-colors"
                  title="Run real-time socket and protocol test"
                >
                  <RefreshCw className="w-3 h-3 text-cyan-400" />
                  <span>Self-Test</span>
                </button>
              )}
              {onClearLogs && (
                <button
                  onClick={onClearLogs}
                  className="p-1 rounded text-cyan-400/60 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                  title="Clear diagnostic log history"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dedicated Log Window Terminal */}
        {isLogExpanded && (
          <div
            ref={logContainerRef}
            className="w-full bg-[#00040a] rounded border border-cyan-500/25 p-2 font-mono text-[11px] leading-relaxed max-h-48 overflow-y-auto space-y-1.5 select-text shadow-inner no-scrollbar"
          >
            {filteredLogs.length === 0 ? (
              <div className="text-cyan-500/50 py-4 text-center italic text-[10px]">
                [ No telemetry events matching filter. Connect your TV or click 'Self-Test' above ]
              </div>
            ) : (
              filteredLogs.map((log) => {
                // Determine status badge color
                let badgeClass = 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30';
                if (log.statusTag === 'Discovering...') {
                  badgeClass = 'bg-amber-950/80 text-amber-300 border-amber-500/50';
                } else if (log.statusTag === 'Pairing...') {
                  badgeClass = 'bg-purple-950/80 text-purple-300 border-purple-500/50';
                } else if (log.statusTag === 'Connected') {
                  badgeClass = 'bg-emerald-950/90 text-emerald-300 border-emerald-500/50 font-bold';
                } else if (log.statusTag === 'Error' || log.level === 'error') {
                  badgeClass = 'bg-rose-950/90 text-rose-300 border-rose-500/50';
                } else if (log.statusTag === 'Stream') {
                  badgeClass = 'bg-blue-950/80 text-blue-300 border-blue-500/40';
                }

                return (
                  <div key={log.id} className="flex flex-col gap-0.5 border-b border-cyan-950/50 pb-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-cyan-500/60 tabular-nums">[{log.timestamp}]</span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded border uppercase font-mono ${badgeClass}`}>
                        {log.statusTag}
                      </span>
                      <span
                        className={`break-all ${
                          log.level === 'error'
                            ? 'text-rose-300 font-semibold'
                            : log.level === 'success'
                            ? 'text-emerald-300 font-semibold'
                            : 'text-cyan-100'
                        }`}
                      >
                        {log.message}
                      </span>
                    </div>
                    {log.details && (
                      <p className="text-[9px] text-cyan-400/60 pl-4 font-mono truncate">
                        └─ {log.details}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Console Prompt Status Footer */}
        <div className="flex items-center justify-between text-[9px] font-mono text-cyan-400/60 pt-0.5">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span>STARK NET BRIDGE // PORTS: 8008, 8009, 5353</span>
          </span>
          <span className="text-cyan-300/80">{tvState.lastLog || 'Standby'}</span>
        </div>
      </div>

      {/* 6. MANUAL PIN PAIRING MODAL */}
      {(showManualModal || tvState.pairingPinRequired) && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="hud-panel corner-brackets max-w-md w-full p-5 rounded-xl border border-cyan-400 shadow-[0_0_30px_rgba(0,240,255,0.4)]">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-cyan-500/30">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-cyan-400" />
                <h3 className="font-hud font-bold text-sm text-cyan-100 uppercase tracking-wide">
                  Smart TV Authorization & PIN
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowManualModal(false);
                  onCancelPairing();
                }}
                className="text-cyan-400/80 hover:text-cyan-100 text-xs font-mono"
              >
                ✕ CLOSE
              </button>
            </div>

            <p className="text-xs font-mono text-cyan-200/90 leading-relaxed mb-3">
              To pair directly with your Xiaomi Android TV or Chromecast receiver:
            </p>

            <ol className="text-[11px] font-mono text-cyan-400/80 space-y-1.5 mb-4 pl-4 list-decimal">
              <li>Ensure your TV and this device are on the same Wi-Fi network.</li>
              <li>Enter your TV's local IP address (find it in TV Settings -&gt; Network).</li>
              <li>If a 4 or 6-digit confirmation PIN appears on your TV, enter it below.</li>
            </ol>

            <div className="space-y-2 mb-4">
              <div>
                <label className="text-[10px] font-mono text-cyan-400 uppercase block mb-1">
                  Device Name:
                </label>
                <input
                  type="text"
                  value={customTvName}
                  onChange={(e) => setCustomTvName(e.target.value)}
                  placeholder="e.g. Xiaomi Mi TV 4X / Horizon"
                  className="w-full bg-slate-950 border border-cyan-500/40 rounded px-2.5 py-1.5 text-xs font-mono text-cyan-100 focus:outline-none focus:border-cyan-300"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono text-cyan-400 uppercase block mb-1">
                  TV IP Address:
                </label>
                <input
                  type="text"
                  value={customTvIp}
                  onChange={(e) => setCustomTvIp(e.target.value)}
                  placeholder="e.g. 192.168.1.105"
                  className="w-full bg-slate-950 border border-cyan-500/40 rounded px-2.5 py-1.5 text-xs font-mono text-cyan-100 focus:outline-none focus:border-cyan-300"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono text-cyan-400 uppercase block mb-1">
                  Confirmation PIN (from TV screen if prompted):
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter 4-6 digit PIN (or leave blank if none)"
                  className="w-full bg-slate-950 border border-cyan-400 rounded px-2.5 py-2 text-center text-sm font-mono tracking-widest text-cyan-100 focus:outline-none focus:ring-1 focus:ring-cyan-300"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (customTvIp.trim()) {
                    onProbeXiaomiTv(customTvIp.trim());
                  } else {
                    onConfirmPin(pinInput || '1234');
                  }
                  setShowManualModal(false);
                }}
                className="flex-1 py-2 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold uppercase tracking-wider shadow-[0_0_12px_rgba(0,240,255,0.7)] transition-all"
              >
                Probe & Authorize
              </button>
              <button
                onClick={() => {
                  setShowManualModal(false);
                  onCancelPairing();
                }}
                className="px-4 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-xs font-mono"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. ANDROID TV & XIAOMI COMPANION PROTOCOL GUIDE MODAL */}
      {showInfoModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="hud-panel corner-brackets max-w-lg w-full p-5 rounded-xl border border-cyan-400">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-cyan-500/30">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="font-hud font-bold text-sm text-cyan-100 uppercase tracking-wide">
                  Xiaomi & Android TV Setup Guide
                </h3>
              </div>
              <button
                onClick={() => setShowInfoModal(false)}
                className="text-cyan-400/80 hover:text-cyan-100 text-xs font-mono"
              >
                ✕ CLOSE
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono text-cyan-200/90 leading-relaxed max-h-80 overflow-y-auto pr-1">
              <div>
                <h4 className="text-cyan-300 font-bold uppercase mb-0.5">1. Xiaomi TV & Chromecast Built-In</h4>
                <p className="text-[11px] text-cyan-400/80">
                  Xiaomi Mi TVs (PatchWall / Android TV) come with official Chromecast built-in. Go to TV Settings -&gt; Device Preferences -&gt; Chromecast built-in -&gt; Ensure "Let others control your cast media" is set to "Always".
                </p>
              </div>

              <div>
                <h4 className="text-cyan-300 font-bold uppercase mb-0.5">2. Same Wi-Fi Network Requirement</h4>
                <p className="text-[11px] text-cyan-400/80">
                  Both your browser device and the TV must be on the same router subnet (e.g. 192.168.1.x). Make sure "AP Isolation" or "Client Isolation" is turned OFF on your Wi-Fi router.
                </p>
              </div>

              <div>
                <h4 className="text-cyan-300 font-bold uppercase mb-0.5">3. DIAL Protocol (Port 8008) YouTube Control</h4>
                <p className="text-[11px] text-cyan-400/80">
                  J.A.R.V.I.S uses the DIAL protocol over port 8008 to directly launch and control YouTube on your Android TV screen with verified confirmation.
                </p>
              </div>

              <div>
                <h4 className="text-cyan-300 font-bold uppercase mb-0.5">4. Companion Service / ADB over Wi-Fi</h4>
                <p className="text-[11px] text-cyan-400/80">
                  For deeper system key commands: On Xiaomi TV, go to Settings -&gt; About -&gt; Tap "Build Number" 7 times to enable Developer Options, then enable "Network Debugging" (Port 5555).
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-cyan-500/20 text-right">
              <button
                onClick={() => setShowInfoModal(false)}
                className="px-4 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-hud uppercase"
              >
                Acknowledged
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
