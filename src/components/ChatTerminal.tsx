import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, AssistantState, Language, SaveStatus } from '../types/jarvis';
import {
  Send,
  Mic,
  VolumeX,
  Volume2,
  Bot,
  User,
  Sparkles,
  History,
  Plus,
  Cloud,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

interface ChatTerminalProps {
  messages: ChatMessage[];
  assistantState: AssistantState;
  selectedLanguage: Language;
  onSendMessage: (text: string) => void;
  onMicClick: () => void;
  onStopSpeaking: () => void;
  onReplayVoice: (text: string, lang: Language) => void;
  onClearHistory: () => void;
  isListening: boolean;
  saveStatus?: SaveStatus;
  isCloudSignedIn?: boolean;
  activeConversationTitle?: string;
  onOpenHistory?: () => void;
  onNewChat?: () => void;
  onRetrySave?: () => void;
}

const QUICK_COMMANDS = [
  { label: 'Red Protocol', query: 'Jarvis, activate Red Protocol.', lang: 'en' },
  { label: 'Cinematic Mode', query: 'Jarvis, activate Cinematic Mode.', lang: 'en' },
  { label: 'Morning News', query: 'Jarvis, start Morning News.', lang: 'en' },
  { label: 'Connect TV', query: 'Hey Jarvis, connect to my TV.', lang: 'en' },
  { label: 'Open YouTube on TV', query: 'Jarvis, open YouTube on my TV.', lang: 'en' },
  { label: 'सिनेमैटिक मोड', query: 'जार्विस, सिनेमैटिक मोड चालू करो', lang: 'hi' },
  { label: 'Play Hanuman Chalisa', query: 'Jarvis, YouTube par Hanuman Chalisa chalao', lang: 'hi' },
  { label: 'Spider-Man on TV', query: 'Jarvis, search for Spider-Man trailer on YouTube.', lang: 'en' },
  { label: 'TV Volume Up', query: 'Jarvis, increase TV volume.', lang: 'en' },
  { label: 'Disconnect TV', query: 'Jarvis, disconnect my TV.', lang: 'en' },
];

export const ChatTerminal: React.FC<ChatTerminalProps> = ({
  messages,
  assistantState,
  selectedLanguage,
  onSendMessage,
  onMicClick,
  onStopSpeaking,
  onReplayVoice,
  isListening,
  saveStatus = 'idle',
  isCloudSignedIn = false,
  activeConversationTitle,
  onOpenHistory,
  onNewChat,
  onRetrySave,
}) => {
  const [inputText, setInputText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, assistantState]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  return (
    <div className="hud-panel corner-brackets p-3 sm:p-4 rounded-lg border-hud flex flex-col h-full min-h-[380px]">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-cyan-500/20">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <span className="text-xs font-hud font-semibold text-cyan-200 tracking-wider uppercase block truncate">
              {activeConversationTitle || 'J.A.R.V.I.S Dialogue Interface'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Cloud Persistence Status */}
          {isCloudSignedIn && (
            <div className="flex items-center gap-1 text-[10px] font-mono">
              {saveStatus === 'saving' ? (
                <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/35 text-cyan-300 flex items-center gap-1">
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  <span>Saving...</span>
                </span>
              ) : saveStatus === 'saved' ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/35 text-emerald-300 flex items-center gap-1">
                  <Cloud className="w-2.5 h-2.5" />
                  <span>Saved</span>
                </span>
              ) : saveStatus === 'error' ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRetrySave?.();
                  }}
                  className="px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 flex items-center gap-1 cursor-pointer"
                  title="Retry saving to cloud database"
                >
                  <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>Retry</span>
                </button>
              ) : null}
            </div>
          )}

          {assistantState === 'speaking' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStopSpeaking();
              }}
              className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-[10px] font-mono flex items-center gap-1 transition-colors cursor-pointer"
              title="Silence voice"
            >
              <VolumeX className="w-3 h-3 text-rose-400" />
              <span>Mute</span>
            </button>
          )}

          {onNewChat && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNewChat();
              }}
              className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono flex items-center gap-1 transition-colors cursor-pointer"
              title="Start New Chat (Previous chats remain saved)"
            >
              <Plus className="w-3 h-3" />
              <span className="hidden sm:inline">New</span>
            </button>
          )}

          {onOpenHistory && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenHistory();
              }}
              className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono flex items-center gap-1 transition-colors cursor-pointer"
              title="Open Permanent Chat History & AI Memory"
            >
              <History className="w-3 h-3" />
              <span className="hidden sm:inline">History</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Prompts Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 border-b border-cyan-500/10 text-xs no-scrollbar">
        <span className="text-[10px] font-mono text-cyan-400/60 uppercase whitespace-nowrap flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-cyan-400" /> Directives:
        </span>
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd.label}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSendMessage(cmd.query);
            }}
            className="px-2 py-1 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/25 hover:border-cyan-400/50 text-[11px] font-mono text-cyan-200 whitespace-nowrap transition-all cursor-pointer"
          >
            {cmd.label}
          </button>
        ))}
      </div>

      {/* Message Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-2.5 pr-1 mb-3 max-h-[300px]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-cyan-400/60">
            <Bot className="w-8 h-8 text-cyan-500/40 mb-2 animate-pulse" />
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-300">
              J.A.R.V.I.S-x-shresth Initialized
            </p>
            <p className="text-[11px] font-mono text-cyan-500/70 mt-1 max-w-xs">
              Voice sensors active. Speak in Hindi or English, or type your directives below.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-2 text-xs font-mono ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-6 h-6 rounded bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-cyan-300" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-lg p-2.5 ${
                    isUser
                      ? 'bg-blue-950/50 border border-blue-500/30 text-blue-100'
                      : 'bg-cyan-950/50 border border-cyan-500/30 text-cyan-100 shadow-[0_0_12px_rgba(0,240,255,0.06)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[9px] text-cyan-400/70 mb-1">
                    <span className="uppercase font-semibold tracking-wider">
                      {isUser ? 'SHRESTH // USER' : 'J.A.R.V.I.S // AI'}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                  {!isUser && (
                    <div className="mt-1.5 pt-1 border-t border-cyan-500/20 flex items-center justify-between text-[10px]">
                      <span className="text-cyan-400/60 uppercase">
                        LANG: {msg.language === 'hi' ? 'हिंदी (HINDI)' : 'ENGLISH'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReplayVoice(msg.text, msg.language);
                        }}
                        className="text-cyan-400 hover:text-cyan-200 flex items-center gap-1 transition-colors cursor-pointer"
                        title="Replay Voice"
                      >
                        <Volume2 className="w-3 h-3 pointer-events-none" />
                        <span>Speak</span>
                      </button>
                    </div>
                  )}
                </div>
                {isUser && (
                  <div className="w-6 h-6 rounded bg-blue-500/20 border border-blue-400/40 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-blue-300" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Real-time assistant state notification */}
        {assistantState === 'thinking' && (
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 bg-cyan-950/30 p-2 rounded border border-cyan-500/20 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>JARVIS is calculating neural response...</span>
          </div>
        )}
      </div>

      {/* Input Form with Voice Button */}
      <form
        action="javascript:void(0);"
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 mt-auto"
      >
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onMicClick();
          }}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className={`p-2 rounded-lg border transition-all select-none touch-manipulation cursor-pointer ${
            isListening
              ? 'bg-rose-600 text-white border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.7)] animate-pulse'
              : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/40'
          }`}
          title={isListening ? 'Stop listening' : 'Start voice recognition'}
        >
          <Mic className="w-4 h-4 pointer-events-none" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.stopPropagation();
            }
          }}
          placeholder={
            selectedLanguage === 'hi'
              ? 'जार्विस से कुछ भी पूछें या यूट्यूब कमांड दें...'
              : 'Speak or type directive for JARVIS...'
          }
          className="flex-1 bg-slate-950/90 border border-cyan-500/30 rounded-lg px-3 py-2 text-xs font-mono text-cyan-100 placeholder:text-cyan-600/60 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
        />

        <button
          type="submit"
          onClick={(e) => e.stopPropagation()}
          disabled={!inputText.trim() || assistantState === 'thinking'}
          className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold shadow-[0_0_12px_rgba(0,240,255,0.4)] transition-all cursor-pointer"
          title="Send Directive"
        >
          <Send className="w-4 h-4 pointer-events-none" />
        </button>
      </form>
    </div>
  );
};
