import React, { useState, useEffect, useCallback } from 'react';
import {
  AssistantState,
  Language,
  RedProtocolAnalysisResult,
  RedProtocolModuleId,
} from '../types/jarvis';
import { ArcReactor } from './ArcReactor';
import { PersonalAssistantModule } from './PersonalAssistantModule';
import {
  ShieldAlert,
  Code2,
  Network,
  GraduationCap,
  Activity,
  FileSearch,
  BellRing,
  LogOut,
  KeyRound,
  Power,
  Sliders,
  Upload,
  Play,
  Volume2,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  X,
  Lock,
} from 'lucide-react';

interface RedProtocolWorkspaceProps {
  redToken: string;
  idleTimeoutMinutes: number;
  onUpdateIdleTimeout: (minutes: number) => void;
  activeModule: RedProtocolModuleId;
  onSelectModule: (mod: RedProtocolModuleId) => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  assistantState: AssistantState;
  isListening: boolean;
  transcriptPreview?: string;
  onReactorClick: () => void;
  language: Language;
  onSpeak: (text: string, lang?: Language) => void;
  onExitRedMode: () => void;
  onMasterPowerOff: () => void;
  onOpenVoiceSettings: () => void;
}

const MODULES: Array<{ id: RedProtocolModuleId; label: string; short: string; icon: React.ReactNode }> = [
  { id: 'code_analysis', label: 'A. Code Analysis', short: 'Code', icon: <Code2 className="w-3.5 h-3.5" /> },
  { id: 'network_education', label: 'B. Network Security', short: 'Network', icon: <Network className="w-3.5 h-3.5" /> },
  { id: 'cyber_lab', label: 'C. Cybersecurity Lab', short: 'Lab', icon: <GraduationCap className="w-3.5 h-3.5" /> },
  { id: 'system_diagnostics', label: 'D. System Diagnostics', short: 'Diagnostics', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'ai_research', label: 'E. AI Research Mode', short: 'Research', icon: <FileSearch className="w-3.5 h-3.5" /> },
  { id: 'personal_assistant', label: 'F. Personal Assistant', short: 'Assistant', icon: <BellRing className="w-3.5 h-3.5" /> },
];

const CYBER_LAB_SANDBOX_SCENARIOS = [
  {
    title: 'SQL Injection Defense (Parameterized Queries)',
    prompt:
      'Explain SQL Injection conceptually, show why string concatenation like `SELECT * FROM users WHERE email = "${email}"` is vulnerable in an educational sandbox, and walk through the exact parameterized query defense.',
  },
  {
    title: 'Cross-Site Scripting (XSS) Prevention',
    prompt:
      'Explain stored vs reflected XSS conceptually in a web app, why raw innerHTML injection is risky, and how output encoding + Content-Security-Policy prevent it.',
  },
  {
    title: 'Broken Access Control (IDOR) Hardening',
    prompt:
      'Explain Insecure Direct Object Reference (IDOR) in a multi-user API and show how server-side ownership checks and Firestore security rules enforce strict tenant isolation.',
  },
  {
    title: 'Secure Password & PIN Storage (scrypt + Timing-Safe)',
    prompt:
      'Explain why plaintext or unsalted SHA-256 is unsafe for PINs/passwords, and demonstrate salted scrypt hashing with timing-safe comparison and lockout controls.',
  },
];

const NETWORK_SAMPLES = [
  {
    label: 'Audit Home Router Config',
    content:
      'Router Security Review:\n- Wi-Fi Security: WPA2-PSK (AES)\n- WPS: Enabled\n- UPnP: Enabled\n- Remote Admin WAN Access: Port 8080 open\n- Guest Network Isolation: Off\n- Firmware: Last updated 2022\nPlease explain each security risk and provide safe defensive hardening steps for my home router.',
  },
  {
    label: 'Explain TLS / HTTPS & DNSSEC',
    content:
      'Explain how TLS 1.3 protects data in transit, what DNS-over-HTTPS (DoH) prevents on public Wi-Fi, and how to harden a home lab VLAN defensively.',
  },
];

export const RedProtocolWorkspace: React.FC<RedProtocolWorkspaceProps> = ({
  redToken,
  idleTimeoutMinutes,
  onUpdateIdleTimeout,
  activeModule,
  onSelectModule,
  initialPrompt,
  onClearInitialPrompt,
  assistantState,
  isListening,
  transcriptPreview,
  onReactorClick,
  language,
  onSpeak,
  onExitRedMode,
  onMasterPowerOff,
  onOpenVoiceSettings,
}) => {
  // Shared Analysis State per module
  const [inputText, setInputText] = useState<string>('');
  const [uploadedFilename, setUploadedFilename] = useState<string>('');
  const [analysisMode, setAnalysisMode] = useState<string>('full');
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<RedProtocolAnalysisResult | null>(null);

  // Live System Diagnostics Data
  const [diagnosticsData, setDiagnosticsData] = useState<any>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState<boolean>(false);

  // Change PIN Modal
  const [isChangePinOpen, setIsChangePinOpen] = useState<boolean>(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pinChanging, setPinChanging] = useState(false);

  // Pre-fill prompt when triggered by voice command
  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInputText(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  // Fetch real Node.js diagnostics when System Diagnostics tab is opened
  const fetchDiagnostics = useCallback(async () => {
    setLoadingDiagnostics(true);
    try {
      const res = await fetch('/api/red-protocol/diagnostics', {
        headers: { Authorization: `Bearer ${redToken}` },
      });
      if (res.status === 401 || res.status === 423) {
        onExitRedMode();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setDiagnosticsData(data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingDiagnostics(false);
    }
  }, [redToken, onExitRedMode]);

  useEffect(() => {
    if (activeModule === 'system_diagnostics') {
      void fetchDiagnostics();
    }
  }, [activeModule, fetchDiagnostics]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300_000) {
      setAnalysisError('File exceeds 300 KB limit for in-HUD text/code inspection.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setInputText(String(reader.result || ''));
      setUploadedFilename(file.name);
      setAnalysisError(null);
    };
    reader.readAsText(file);
  };

  const runAnalysis = async (overrideContent?: string) => {
    const contentToAnalyze = (overrideContent ?? inputText).trim();
    if (!contentToAnalyze || activeModule === 'personal_assistant') return;

    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const res = await fetch('/api/red-protocol/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${redToken}`,
        },
        body: JSON.stringify({
          module: activeModule,
          mode: analysisMode,
          content: contentToAnalyze,
          filename: uploadedFilename || undefined,
          language,
        }),
      });

      if (res.status === 401 || res.status === 423) {
        onExitRedMode();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      setAnalysisResult(data);
      if (data.spokenBriefing) {
        onSpeak(data.spokenBriefing, language);
      }
    } catch (err: any) {
      setAnalysisError(err?.message || 'Red Protocol analysis request failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadReport = () => {
    if (!analysisResult) return;
    const md = [
      `# J.A.R.V.I.S RED PROTOCOL — Technical Report`,
      `Module: ${activeModule.toUpperCase()} | Risk Level: ${analysisResult.riskLevel.toUpperCase()}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      `## Executive Summary`,
      analysisResult.summary,
      '',
      `## Key Findings`,
      ...analysisResult.findings.map(
        (f, i) => `### ${i + 1}. [${f.severity.toUpperCase()}] ${f.title}\n${f.detail}\n**Remediation:** ${f.remediation}\n`
      ),
      `## Step-by-Step Breakdown`,
      ...analysisResult.stepByStep.map((s, i) => `${i + 1}. ${s}`),
      '',
      analysisResult.correctedCode ? `## Safe Corrected Code / Hardened Config\n\`\`\`\n${analysisResult.correctedCode}\n\`\`\`\n` : '',
      `## Defensive Recommendations`,
      ...analysisResult.safeRecommendations.map((r) => `- ${r}`),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-red-protocol-${activeModule}-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMsg(null);
    if (newPin !== confirmNewPin) {
      setPinChangeMsg({ type: 'err', text: 'New PIN and confirmation do not match.' });
      return;
    }
    setPinChanging(true);
    try {
      const res = await fetch('/api/red-protocol/auth/change-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${redToken}`,
        },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPinChangeMsg({ type: 'err', text: data.error || 'Could not update PIN.' });
      } else {
        setPinChangeMsg({ type: 'ok', text: data.message });
        setCurrentPin('');
        setNewPin('');
        setConfirmNewPin('');
        onSpeak('Red Protocol security PIN has been updated and re-encrypted on the server, Sir.', language);
      }
    } catch {
      setPinChangeMsg({ type: 'err', text: 'Network error while updating PIN.' });
    } finally {
      setPinChanging(false);
    }
  };

  const handleIdleTimeoutChange = async (mins: number) => {
    onUpdateIdleTimeout(mins);
    await fetch('/api/red-protocol/auth/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${redToken}`,
      },
      body: JSON.stringify({ idleTimeoutMinutes: mins }),
    }).catch(() => {});
  };

  // Non-invasive browser/origin posture check for Network Education tab
  const localOriginCheck =
    typeof window !== 'undefined'
      ? {
          protocol: window.location.protocol,
          isHttps: window.location.protocol === 'https:',
          online: navigator.onLine,
          host: window.location.hostname,
        }
      : { protocol: 'https:', isHttps: true, online: true, host: 'localhost' };

  return (
    <div className="min-h-screen flex flex-col red-hud-bg text-red-100 font-hud relative overflow-x-hidden">
      {/* Top Crimson Accent Line */}
      <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_14px_#ef4444]" />

      {/* RED PROTOCOL TOP HEADER */}
      <header className="w-full border-b border-red-500/35 bg-[#120205]/90 backdrop-blur-md px-3 sm:px-6 py-2.5 sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Left Identity */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-red-600/25 border border-red-500 flex items-center justify-center glow-red-sm">
              <ShieldAlert className="w-5 h-5 text-red-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-black text-sm sm:text-base tracking-[0.2em] text-red-200 glow-text-red uppercase">
                  RED PROTOCOL ACTIVATED
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/50">
                  DEFENSIVE SUITE
                </span>
              </div>
              <p className="text-[10px] font-mono text-red-400/80 tracking-widest uppercase">
                J.A.R.V.I.S-X-SHRESTH // AUTHORIZED EDUCATIONAL SECURITY &amp; PERSONAL ASSISTANT
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
            {/* Idle Auto-Lock Timeout */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/60 border border-red-500/30 text-[10px] text-red-300">
              <Clock className="w-3 h-3 text-red-400" />
              <span>Auto-Lock:</span>
              <select
                value={idleTimeoutMinutes}
                onChange={(e) => handleIdleTimeoutChange(Number(e.target.value))}
                className="bg-transparent text-red-100 font-bold focus:outline-none cursor-pointer"
                aria-label="Idle auto-lock timeout"
              >
                <option value={5} className="bg-slate-950">5m</option>
                <option value={15} className="bg-slate-950">15m</option>
                <option value={30} className="bg-slate-950">30m</option>
                <option value={60} className="bg-slate-950">60m</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenVoiceSettings}
              className="px-2.5 py-1.5 rounded bg-black/60 hover:bg-red-950/70 border border-red-500/35 text-red-200 text-[11px] flex items-center gap-1 cursor-pointer"
              title="Voice Calibration (Same Deep Male Voice)"
            >
              <Sliders className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">VOICE</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPinChangeMsg(null);
                setIsChangePinOpen(true);
              }}
              className="px-2.5 py-1.5 rounded bg-black/60 hover:bg-red-950/70 border border-red-500/35 text-red-200 text-[11px] flex items-center gap-1 cursor-pointer"
              title="Change Red Protocol PIN"
            >
              <KeyRound className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">CHANGE PIN</span>
            </button>

            <button
              type="button"
              onClick={onMasterPowerOff}
              className="px-2.5 py-1.5 rounded bg-black/60 hover:bg-red-900/80 border border-red-500/50 text-red-300 text-[11px] flex items-center gap-1 cursor-pointer"
              title="Master Power OFF (Standby)"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden md:inline">POWER OFF</span>
            </button>

            <button
              type="button"
              onClick={onExitRedMode}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-[0_0_16px_rgba(239,68,68,0.55)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>EXIT RED MODE</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: RED ARC REACTOR + MODULE NAV */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="red-hud-panel red-corner-brackets rounded-xl p-3 flex flex-col items-center">
            <ArcReactor
              theme="red"
              compact
              state={assistantState}
              onReactorClick={onReactorClick}
              isListening={isListening}
              transcriptPreview={transcriptPreview}
            />
          </div>

          {/* Module Selector Menu */}
          <nav className="red-hud-panel rounded-xl p-2.5 space-y-1.5 font-mono">
            <div className="px-2 py-1 text-[10px] text-red-400/80 uppercase tracking-widest border-b border-red-500/20">
              RED PROTOCOL MODULES
            </div>
            {MODULES.map((m) => {
              const active = activeModule === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectModule(m.id);
                    setAnalysisError(null);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-red-600 text-white font-bold shadow-[0_0_14px_rgba(239,68,68,0.5)]'
                      : 'bg-black/40 text-red-200 hover:bg-red-950/60 border border-transparent hover:border-red-500/35'
                  }`}
                >
                  {m.icon}
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Ethics & Voice Commands Reference */}
          <div className="red-hud-panel rounded-xl p-3 font-mono text-[10px] text-red-300/80 space-y-1.5">
            <div className="font-bold text-red-200 uppercase flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-red-400" />
              <span>Voice Directives</span>
            </div>
            <p>&bull; &ldquo;Jarvis, analyze this code.&rdquo;</p>
            <p>&bull; &ldquo;Jarvis, run system diagnostics.&rdquo;</p>
            <p>&bull; &ldquo;Jarvis, explain this security vulnerability.&rdquo;</p>
            <p>&bull; &ldquo;Jarvis, return to normal mode.&rdquo;</p>
          </div>
        </aside>

        {/* RIGHT COLUMN: ACTIVE MODULE CONSOLE */}
        <section className="lg:col-span-9 space-y-4">
          {activeModule === 'personal_assistant' ? (
            <PersonalAssistantModule
              redToken={redToken}
              language={language}
              onSpeak={onSpeak}
              onSessionExpired={onExitRedMode}
            />
          ) : (
            <div className="space-y-4">
              {/* System Diagnostics Live Telemetry Panel (Module D) */}
              {activeModule === 'system_diagnostics' && (
                <div className="red-hud-panel red-corner-brackets rounded-xl p-4 space-y-4 font-mono">
                  <div className="flex items-center justify-between border-b border-red-500/25 pb-2.5">
                    <div>
                      <h2 className="font-hud font-bold text-sm text-red-100 uppercase tracking-wider">
                        Live J.A.R.V.I.S Runtime Diagnostics &amp; Tool Connection Matrix
                      </h2>
                      <p className="text-[10px] text-red-400/80">
                        Real server-side Node.js telemetry of this application (strictly local &amp; non-invasive)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchDiagnostics}
                      disabled={loadingDiagnostics}
                      className="px-3 py-1.5 rounded bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-100 text-[11px] flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`} />
                      <span>Refresh Scan</span>
                    </button>
                  </div>

                  {diagnosticsData?.runtime && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="p-2.5 rounded bg-black/55 border border-red-500/25">
                        <div className="text-[10px] text-red-400">NODE RUNTIME</div>
                        <div className="font-bold text-red-100">{diagnosticsData.runtime.nodeVersion}</div>
                      </div>
                      <div className="p-2.5 rounded bg-black/55 border border-red-500/25">
                        <div className="text-[10px] text-red-400">UPTIME</div>
                        <div className="font-bold text-red-100">{diagnosticsData.runtime.uptimeSeconds}s</div>
                      </div>
                      <div className="p-2.5 rounded bg-black/55 border border-red-500/25">
                        <div className="text-[10px] text-red-400">HEAP USED</div>
                        <div className="font-bold text-red-100">
                          {diagnosticsData.runtime.heapUsedMb} / {diagnosticsData.runtime.heapTotalMb} MB
                        </div>
                      </div>
                      <div className="p-2.5 rounded bg-black/55 border border-red-500/25">
                        <div className="text-[10px] text-red-400">RSS MEMORY</div>
                        <div className="font-bold text-red-100">{diagnosticsData.runtime.memoryRssMb} MB</div>
                      </div>
                    </div>
                  )}

                  {/* Honest Tool Status Matrix */}
                  {Array.isArray(diagnosticsData?.toolStatusMatrix) && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-red-400 tracking-wider">
                        Connected vs. Unavailable Tool Matrix
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {diagnosticsData.toolStatusMatrix.map((tool: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded bg-black/55 border border-red-500/25 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-red-100">{tool.name}</div>
                              <div className="text-[10px] text-red-300/75 mt-0.5">{tool.detail}</div>
                            </div>
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold shrink-0 border ${
                                tool.status === 'connected'
                                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                                  : tool.status === 'disabled_by_policy'
                                  ? 'bg-red-950/80 border-red-500/60 text-red-300'
                                  : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                              }`}
                            >
                              {String(tool.status).replace(/_/g, ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Network Security Local Non-Invasive Posture Check (Module B) */}
              {activeModule === 'network_education' && (
                <div className="red-hud-panel rounded-xl p-3.5 font-mono text-xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-red-300">
                      Origin Transport:{' '}
                      <strong className={localOriginCheck.isHttps ? 'text-emerald-300' : 'text-amber-300'}>
                        {localOriginCheck.protocol.toUpperCase()}
                      </strong>
                    </span>
                    <span className="text-red-300">
                      Host: <strong className="text-red-100">{localOriginCheck.host}</strong>
                    </span>
                    <span className="text-red-300">
                      Link: <strong className="text-emerald-300">{localOriginCheck.online ? 'ONLINE' : 'OFFLINE'}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {NETWORK_SAMPLES.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setInputText(s.content)}
                        className="px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-[10px] text-red-200 cursor-pointer"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Cybersecurity Learning Lab Presets (Module C) */}
              {activeModule === 'cyber_lab' && (
                <div className="red-hud-panel rounded-xl p-3.5 space-y-2 font-mono">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                    Safe Defensive CTF &amp; Sandbox Exercises (Click to Load)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CYBER_LAB_SANDBOX_SCENARIOS.map((sc) => (
                      <button
                        key={sc.title}
                        type="button"
                        onClick={() => {
                          setInputText(sc.prompt);
                          void runAnalysis(sc.prompt);
                        }}
                        className="p-2.5 rounded-lg bg-black/55 hover:bg-red-950/60 border border-red-500/30 hover:border-red-400 text-left text-xs text-red-100 transition-all cursor-pointer"
                      >
                        <div className="font-bold text-red-200">{sc.title}</div>
                        <div className="text-[10px] text-red-400/80 line-clamp-1 mt-0.5">{sc.prompt}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Analysis Input Console (Modules A, B, C, D Log Analyzer, E Research) */}
              <div className="red-hud-panel red-corner-brackets rounded-xl p-4 space-y-3 font-mono">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/25 pb-2.5">
                  <div>
                    <h2 className="font-hud font-bold text-sm text-red-100 uppercase tracking-wider">
                      {activeModule === 'code_analysis' && 'Code Analysis & Defensive Fix Engine'}
                      {activeModule === 'network_education' && 'Network Security Config & Hardening Analyzer'}
                      {activeModule === 'cyber_lab' && 'Cybersecurity Concept & Remediation Tutor'}
                      {activeModule === 'system_diagnostics' && 'Application Log & Error Stack Trace Analyzer'}
                      {activeModule === 'ai_research' && 'AI Research Mode — Deep Technical Report Builder'}
                    </h2>
                    <p className="text-[10px] text-red-400/80">
                      Strictly defensive, educational, and authorized analysis only. Offensive exploits are blocked.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {(activeModule === 'code_analysis' || activeModule === 'ai_research' || activeModule === 'system_diagnostics') && (
                      <label className="px-2.5 py-1.5 rounded bg-black/60 hover:bg-red-950/60 border border-red-500/40 text-[11px] text-red-200 flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-red-400" />
                        <span>{uploadedFilename ? uploadedFilename : 'Upload File'}</span>
                        <input
                          type="file"
                          accept=".txt,.md,.js,.ts,.tsx,.jsx,.py,.java,.c,.cpp,.go,.rs,.json,.yaml,.yml,.log,.html,.css,.sql,.conf"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    )}

                    <select
                      value={analysisMode}
                      onChange={(e) => setAnalysisMode(e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-black/70 border border-red-500/40 text-[11px] text-red-100 focus:outline-none cursor-pointer"
                    >
                      <option value="full">Full Deep Analysis</option>
                      <option value="explain">Step-by-Step Explain</option>
                      <option value="security_audit">Defensive Security Audit</option>
                      <option value="fix_and_harden">Safe Remediation &amp; Fix</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    activeModule === 'code_analysis'
                      ? 'Paste code here (JavaScript, Python, TypeScript, SQL, etc.) or upload a file to explain logic, detect bugs, find insecure patterns, and generate safe fixes...'
                      : activeModule === 'network_education'
                      ? 'Paste your own router/Wi-Fi/firewall settings or ask a network security question for defensive hardening guidance...'
                      : activeModule === 'cyber_lab'
                      ? 'Ask J.A.R.V.I.S to explain a security vulnerability, defense pattern, or click a safe CTF sandbox challenge above...'
                      : activeModule === 'system_diagnostics'
                      ? 'Paste an application error message, stack trace, or server log for root-cause and hardening diagnosis...'
                      : 'Paste technical documentation, architecture notes, or code (or upload a file) to produce a structured technical research report...'
                  }
                  className="w-full bg-black/70 border border-red-500/35 focus:border-red-400 rounded-lg p-3 text-xs text-red-100 placeholder:text-red-500/50 focus:outline-none red-scrollbar"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-red-400/75">
                    {inputText.length} characters ready for secure backend Gemini analysis
                  </span>
                  <button
                    type="button"
                    onClick={() => runAnalysis()}
                    disabled={analyzing || !inputText.trim()}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-2 shadow-[0_0_16px_rgba(239,68,68,0.5)] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{analyzing ? 'ANALYZING...' : 'EXECUTE ANALYSIS'}</span>
                  </button>
                </div>

                {analysisError && (
                  <div className="p-2.5 rounded bg-rose-950/70 border border-rose-500/60 text-xs text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{analysisError}</span>
                  </div>
                )}
              </div>

              {/* Structured Analysis Results */}
              {analysisResult && (
                <div className="red-hud-panel red-corner-brackets rounded-xl p-4 space-y-4 font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/25 pb-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <h3 className="font-hud font-bold text-sm text-red-100 uppercase tracking-wider">
                        Analysis Report
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-red-600/25 border border-red-500/60 text-red-200 uppercase font-bold">
                        RISK: {analysisResult.riskLevel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {analysisResult.spokenBriefing && (
                        <button
                          type="button"
                          onClick={() => onSpeak(analysisResult.spokenBriefing, language)}
                          className="px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-[11px] text-red-100 flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-red-400" />
                          <span>Speak Briefing</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleDownloadReport}
                        className="px-2.5 py-1 rounded bg-black/60 hover:bg-red-950/60 border border-red-500/40 text-[11px] text-red-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download MD</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="p-3 rounded-lg bg-black/55 border border-red-500/25 text-xs text-red-100 leading-relaxed">
                    {analysisResult.summary}
                  </div>

                  {/* Findings */}
                  {analysisResult.findings?.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                        Findings ({analysisResult.findings.length})
                      </div>
                      <div className="space-y-2">
                        {analysisResult.findings.map((f, idx) => (
                          <div key={idx} className="p-3 rounded-lg bg-black/60 border border-red-500/30 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-xs text-red-100">{f.title}</span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-950 border border-red-500/50 text-red-300 uppercase">
                                {f.severity}
                              </span>
                            </div>
                            <p className="text-[11px] text-red-200/85">{f.detail}</p>
                            <p className="text-[11px] text-emerald-300/90">
                              <strong>Safe Fix:</strong> {f.remediation}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step-by-Step Breakdown */}
                  {analysisResult.stepByStep?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                        Step-by-Step Technical Breakdown
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-red-100/90 bg-black/45 p-3 rounded-lg border border-red-500/20">
                        {analysisResult.stepByStep.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* Safe Corrected Code */}
                  {analysisResult.correctedCode && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                        Safe Corrected Code / Hardened Configuration
                      </div>
                      <pre className="p-3 rounded-lg bg-black/80 border border-emerald-500/35 text-[11px] text-emerald-200 overflow-x-auto red-scrollbar">
                        {analysisResult.correctedCode}
                      </pre>
                    </div>
                  )}

                  {/* Safe Recommendations */}
                  {analysisResult.safeRecommendations?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                        Defensive Recommendations
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-[11px] text-red-200/90">
                        {analysisResult.safeRecommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* CHANGE PIN MODAL */}
      {isChangePinOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={() => setIsChangePinOpen(false)}
        >
          <div
            className="w-full max-w-sm red-hud-panel red-corner-brackets rounded-xl p-5 space-y-4 font-mono"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-red-500/30 pb-2.5">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-red-400" />
                <h3 className="font-hud font-bold text-sm text-red-100 uppercase">Change Red Protocol PIN</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsChangePinOpen(false)}
                className="p-1 rounded text-red-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePinSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] text-red-400 uppercase mb-1">Current PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  required
                  className="w-full bg-black/75 border border-red-500/45 rounded-lg px-3 py-2 text-red-100 focus:outline-none focus:border-red-400"
                />
              </div>
              <div>
                <label className="block text-[10px] text-red-400 uppercase mb-1">New Numeric PIN (4–12 digits)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  required
                  className="w-full bg-black/75 border border-red-500/45 rounded-lg px-3 py-2 text-red-100 focus:outline-none focus:border-red-400"
                />
              </div>
              <div>
                <label className="block text-[10px] text-red-400 uppercase mb-1">Confirm New PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={confirmNewPin}
                  onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  required
                  className="w-full bg-black/75 border border-red-500/45 rounded-lg px-3 py-2 text-red-100 focus:outline-none focus:border-red-400"
                />
              </div>

              {pinChangeMsg && (
                <div
                  className={`p-2 rounded text-[11px] ${
                    pinChangeMsg.type === 'ok'
                      ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-200'
                      : 'bg-rose-950/70 border border-rose-500/60 text-rose-200'
                  }`}
                >
                  {pinChangeMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={pinChanging || newPin.length < 4}
                className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
              >
                {pinChanging ? 'Updating...' : 'Save New Encrypted PIN'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
