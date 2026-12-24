import React, { useMemo, useState } from 'react';
import { ConversationSummary, SaveStatus, UserMemoryItem } from '../types/jarvis';
import type { User } from '../lib/firebase';
import {
  X,
  Plus,
  Search,
  MessageSquare,
  Brain,
  Pencil,
  Trash2,
  Download,
  Check,
  AlertTriangle,
  LogOut,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface ChatHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onRenameConversation: (conversationId: string, newTitle: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onClearAllConversations: () => void;
  onExportHistory: (format: 'json' | 'markdown') => void;
  memories: UserMemoryItem[];
  onDeleteMemory: (memoryId: string) => void;
  saveStatus: SaveStatus;
  saveError: string | null;
  onRetrySave: () => void;
}

function formatConversationDate(ms: number): string {
  try {
    const d = new Date(ms);
    return d.toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ChatHistoryDrawer: React.FC<ChatHistoryDrawerProps> = ({
  isOpen,
  onClose,
  user,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onClearAllConversations,
  onExportHistory,
  memories,
  onDeleteMemory,
  saveStatus,
  saveError,
  onRetrySave,
}) => {
  const [activeTab, setActiveTab] = useState<'chats' | 'memories'>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  if (!isOpen) return null;

  const startRename = (conv: ConversationSummary) => {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameConversation(editingId, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#020817] border-l border-cyan-500/45 shadow-[0_0_45px_rgba(0,240,255,0.22)] flex flex-col font-mono"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3 bg-cyan-950/60 border-b border-cyan-500/30 flex items-center justify-between">
          <div>
            <h2 className="font-hud font-bold text-sm text-cyan-100 uppercase tracking-wider glow-text-cyan">
              Permanent Chat Archive &amp; Memory
            </h2>
            <p className="text-[10px] text-cyan-400/75 uppercase tracking-widest">
              CLOUD FIRESTORE SYNC // MULTI-DEVICE PERSISTENCE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-cyan-400 hover:text-white hover:bg-cyan-900/50 cursor-pointer"
            title="Close History Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account & Cloud Sync Banner */}
        <div className="p-3 border-b border-cyan-500/20 bg-black/40 space-y-2">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-cyan-400/60 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-cyan-900/60 border border-cyan-400 flex items-center justify-center text-xs font-bold text-cyan-200 shrink-0">
                    {(user.displayName || user.email || 'S')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-cyan-100 truncate">
                    {user.displayName || 'Shresth Sir'}
                  </div>
                  <div className="text-[10px] text-cyan-400/75 truncate">{user.email}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-rose-950/60 border border-cyan-500/30 hover:border-rose-500/50 text-[10px] text-cyan-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer shrink-0"
                title="Sign out of Google account"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[11px] text-cyan-200/90">
                <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Sign in with Google to save chats permanently across devices &amp; restarts.</span>
              </div>
              {/* Official Google Sign-In styling */}
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="w-full py-2 px-4 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-sans font-semibold text-xs flex items-center justify-center gap-2.5 shadow transition-all cursor-pointer disabled:opacity-60"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                    <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                    <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                )}
                <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
              {authError && (
                <p className="text-[10px] text-rose-400">{authError}</p>
              )}
            </div>
          )}

          {/* Live Save Status Pill */}
          {user && (
            <div className="flex items-center justify-between text-[10px] pt-1 border-t border-cyan-500/15">
              <div className="flex items-center gap-1.5">
                {saveStatus === 'saving' ? (
                  <>
                    <Loader2 className="w-3 h-3 text-cyan-400 animate-spin" />
                    <span className="text-cyan-300">Saving to permanent archive...</span>
                  </>
                ) : saveStatus === 'error' ? (
                  <>
                    <AlertTriangle className="w-3 h-3 text-rose-400" />
                    <span className="text-rose-300">{saveError || 'Save pending retry'}</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-300">Saved &amp; Synced</span>
                  </>
                )}
              </div>
              {saveStatus === 'error' && (
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mode Tabs: Chats vs AI Memory */}
        <div className="flex items-center gap-1.5 p-2.5 border-b border-cyan-500/20 bg-slate-950/80">
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className={`flex-1 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'chats'
                ? 'bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(0,240,255,0.45)]'
                : 'bg-cyan-950/30 text-cyan-300 hover:bg-cyan-950/60'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chats ({conversations.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('memories')}
            className={`flex-1 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'memories'
                ? 'bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(0,240,255,0.45)]'
                : 'bg-cyan-950/30 text-cyan-300 hover:bg-cyan-950/60'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>AI Memory ({memories.length})</span>
          </button>
        </div>

        {/* Tab Body */}
        {activeTab === 'chats' ? (
          <>
            {/* New Chat & Search Bar */}
            <div className="p-3 space-y-2 border-b border-cyan-500/15">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-100 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_14px_rgba(0,240,255,0.2)]"
              >
                <Plus className="w-4 h-4 text-cyan-300" />
                <span>Start New Chat (Preserves Previous)</span>
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-cyan-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-lg pl-8 pr-3 py-1.5 text-xs text-cyan-100 placeholder:text-cyan-600 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {!user ? (
                <div className="p-6 text-center text-xs text-cyan-400/70">
                  Sign in with Google above to view and sync your permanent chat history.
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-cyan-400/70">
                  {searchQuery
                    ? 'No conversations match your search.'
                    : 'No saved conversations yet. Send a message or start a New Chat.'}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  const isEditing = editingId === conv.id;
                  const isConfirmingDelete = confirmDeleteId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        if (!isEditing && !isConfirmingDelete) {
                          onSelectConversation(conv.id);
                          onClose();
                        }
                      }}
                      className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-cyan-950/75 border-cyan-400 shadow-[0_0_12px_rgba(0,240,255,0.18)]'
                          : 'bg-black/45 border-cyan-500/20 hover:border-cyan-500/50 hover:bg-cyan-950/30'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="flex-1 bg-slate-950 border border-cyan-400 rounded px-2 py-1 text-xs text-cyan-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={commitRename}
                            className="p-1 rounded bg-cyan-500 text-slate-950 cursor-pointer"
                            title="Save title"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <p className="text-[11px] text-rose-300">
                            Permanently delete &ldquo;{conv.title}&rdquo;?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteConversation(conv.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded bg-slate-800 text-cyan-200 text-[10px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-cyan-100 truncate">
                                {conv.title}
                              </div>
                              <div className="text-[10px] text-cyan-400/70 mt-0.5">
                                {formatConversationDate(conv.updatedAtMs)} · {conv.messageCount} msgs
                              </div>
                            </div>
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => startRename(conv)}
                                className="p-1 rounded text-cyan-400/75 hover:text-cyan-100 hover:bg-cyan-900/50 cursor-pointer"
                                title="Rename conversation"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(conv.id)}
                                className="p-1 rounded text-cyan-400/75 hover:text-rose-300 hover:bg-rose-950/50 cursor-pointer"
                                title="Delete conversation"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {conv.lastMessagePreview && (
                            <p className="text-[11px] text-cyan-200/70 truncate mt-1.5">
                              {conv.lastMessagePreview}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Export & Clear All Actions */}
            {user && conversations.length > 0 && (
              <div className="p-3 border-t border-cyan-500/25 bg-black/50 space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onExportHistory('json')}
                    className="flex-1 py-1.5 px-2 rounded bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 text-[11px] text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-cyan-400" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportHistory('markdown')}
                    className="flex-1 py-1.5 px-2 rounded bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 text-[11px] text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-cyan-400" />
                    <span>Export MD</span>
                  </button>
                </div>

                {!showClearAllConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowClearAllConfirm(true)}
                    className="w-full py-1.5 px-2 rounded bg-rose-950/35 hover:bg-rose-950/60 border border-rose-500/30 text-[11px] text-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear All Chat History</span>
                  </button>
                ) : (
                  <div className="p-2.5 rounded bg-rose-950/60 border border-rose-500/60 space-y-2">
                    <p className="text-[11px] text-rose-200">
                      Permanently erase ALL {conversations.length} saved conversations? This cannot be undone.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllConversations();
                          setShowClearAllConfirm(false);
                        }}
                        className="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Yes, Erase All
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowClearAllConfirm(false)}
                        className="flex-1 py-1 rounded bg-slate-800 text-cyan-200 text-[11px] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* AI Memory Tab */
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            <div className="p-2.5 rounded-lg bg-cyan-950/35 border border-cyan-500/25 text-[11px] text-cyan-200/85">
              J.A.R.V.I.S automatically remembers verified personal preferences and long-term facts you share, without mixing unrelated conversations or inventing memories.
            </div>
            {!user ? (
              <div className="p-6 text-center text-xs text-cyan-400/70">
                Sign in with Google to persist AI Memory across sessions and devices.
              </div>
            ) : memories.length === 0 ? (
              <div className="p-6 text-center text-xs text-cyan-400/70">
                No memories stored yet. Tell J.A.R.V.I.S a preference (for example, &ldquo;Remember I prefer concise technical explanations&rdquo;).
              </div>
            ) : (
              memories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/25 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="inline-block text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 mb-1">
                      {mem.category}
                    </span>
                    <p className="text-xs text-cyan-100 leading-relaxed break-words">{mem.fact}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(mem.id)}
                    className="p-1 rounded text-cyan-400/70 hover:text-rose-300 hover:bg-rose-950/50 cursor-pointer shrink-0"
                    title="Forget this memory"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
