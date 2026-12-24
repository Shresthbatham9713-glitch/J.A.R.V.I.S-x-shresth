import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GmailMessagePreview, Language, WhatsAppNotificationItem } from '../types/jarvis';
import {
  authorizeGmailReadOnly,
  clearGmailAccessToken,
  getConnectedGmailEmail,
  getGmailAccessToken,
} from '../lib/firebase';
import {
  Mail,
  MessageCircle,
  Volume2,
  Power,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Copy,
  Check,
  Eye,
  EyeOff,
  AlertTriangle,
  Inbox,
  Lock,
} from 'lucide-react';

interface PersonalAssistantModuleProps {
  redToken: string;
  language: Language;
  onSpeak: (text: string, lang?: Language) => void;
  onSessionExpired: () => void;
}

export const PersonalAssistantModule: React.FC<PersonalAssistantModuleProps> = ({
  redToken,
  language,
  onSpeak,
  onSessionExpired,
}) => {
  // Gmail State (strictly in-memory; NEVER persisted to Firebase or localStorage)
  const [gmailConnected, setGmailConnected] = useState<boolean>(() => Boolean(getGmailAccessToken()));
  const [gmailEmail, setGmailEmail] = useState<string | null>(() => getConnectedGmailEmail());
  const [gmailMonitoring, setGmailMonitoring] = useState<boolean>(false);
  const [gmailActivatedAtMs, setGmailActivatedAtMs] = useState<number>(Date.now());
  const [gmailMessages, setGmailMessages] = useState<GmailMessagePreview[]>([]);
  const [unreadInboxCount, setUnreadInboxCount] = useState<number>(0);
  const [gmailBusy, setGmailBusy] = useState<boolean>(false);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [readingEmailId, setReadingEmailId] = useState<string | null>(null);

  // WhatsApp Official Android Companion State (strictly transient in-memory)
  const [waEnabled, setWaEnabled] = useState<boolean>(false);
  const [waCompanionKey, setWaCompanionKey] = useState<string | null>(null);
  const [waNotifications, setWaNotifications] = useState<WhatsAppNotificationItem[]>([]);
  const [waBusy, setWaBusy] = useState<boolean>(false);
  const [waError, setWaError] = useState<string | null>(null);
  const [showAndroidGuide, setShowAndroidGuide] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  // Privacy Setting: whether J.A.R.V.I.S reads short previews aloud automatically
  const [speakPreviewAloud, setSpeakPreviewAloud] = useState<boolean>(true);

  const announcedEmailIdsRef = useRef<Set<string>>(new Set());
  const announcedWaIdsRef = useRef<Set<string>>(new Set());

  const checkGmail = useCallback(
    async (options?: { includeHistorical?: boolean; announceNew?: boolean }) => {
      const token = getGmailAccessToken();
      if (!token) {
        setGmailConnected(false);
        return;
      }

      setGmailBusy(true);
      setGmailError(null);
      try {
        const res = await fetch('/api/red-protocol/gmail/check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${redToken}`,
            'X-Gmail-Token': token,
          },
          body: JSON.stringify({
            activatedAfterMs: gmailActivatedAtMs,
            includeHistorical: Boolean(options?.includeHistorical),
          }),
        });

        if (res.status === 401 || res.status === 423) {
          const data = await res.json().catch(() => ({}));
          if (String(data?.error || '').toLowerCase().includes('red protocol')) {
            onSessionExpired();
            return;
          }
          clearGmailAccessToken();
          setGmailConnected(false);
          setGmailMonitoring(false);
          setGmailError(data.error || 'Gmail authorization expired. Please reconnect.');
          return;
        }

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        const incoming: GmailMessagePreview[] = Array.isArray(data.messages) ? data.messages : [];
        setGmailMessages(incoming);
        setUnreadInboxCount(Number(data.unreadInboxCount) || 0);

        if (options?.announceNew) {
          const brandNew = incoming.filter((m) => !announcedEmailIdsRef.current.has(m.id));
          brandNew.forEach((m) => announcedEmailIdsRef.current.add(m.id));

          if (brandNew.length > 0) {
            const latest = brandNew[0];
            const cleanSender = latest.from.replace(/<[^>]+>/g, '').replace(/"/g, '').trim();
            const announcement = speakPreviewAloud && latest.snippet
              ? `Sir, you have received a new email from ${cleanSender}. Subject: ${latest.subject}. Preview: ${latest.snippet.slice(0, 120)}.`
              : `Sir, you have received a new email from ${cleanSender}. Subject: ${latest.subject}.`;
            onSpeak(announcement, language);
          }
        }
      } catch (err: any) {
        setGmailError(err?.message || 'Unable to check Gmail.');
      } finally {
        setGmailBusy(false);
      }
    },
    [redToken, gmailActivatedAtMs, speakPreviewAloud, onSpeak, language, onSessionExpired]
  );

  const handleConnectGmail = async () => {
    setGmailBusy(true);
    setGmailError(null);
    try {
      const result = await authorizeGmailReadOnly();
      const now = Date.now();
      setGmailConnected(true);
      setGmailEmail(result.email);
      setGmailActivatedAtMs(now);
      setGmailMonitoring(true);
      setGmailMessages([]);
      announcedEmailIdsRef.current.clear();
      onSpeak(
        `Gmail read-only access established for ${result.email}, Sir. Monitoring newly arriving emails from this moment forward.`,
        language
      );
    } catch (err: any) {
      setGmailError(err?.message || 'Google OAuth consent was cancelled or failed.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleReadEmailBodyAloud = async (msgId: string) => {
    const token = getGmailAccessToken();
    if (!token) {
      setGmailError('Connect Gmail first to read email content.');
      return;
    }

    setReadingEmailId(msgId);
    setGmailError(null);
    try {
      const res = await fetch('/api/red-protocol/gmail/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${redToken}`,
          'X-Gmail-Token': token,
        },
        body: JSON.stringify({
          messageId: msgId,
          includeBody: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load email body.');
      }
      const full: GmailMessagePreview = data.message;
      setGmailMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, bodyText: full.bodyText } : m))
      );
      const cleanSender = full.from.replace(/<[^>]+>/g, '').replace(/"/g, '').trim();
      onSpeak(
        `Reading email from ${cleanSender}, subject ${full.subject}. ${full.bodyText || full.snippet}`,
        language
      );
    } catch (err: any) {
      setGmailError(err?.message || 'Unable to read email content.');
    } finally {
      setReadingEmailId(null);
    }
  };

  const fetchWhatsAppStatus = useCallback(
    async (announceNew = false) => {
      try {
        const res = await fetch('/api/red-protocol/whatsapp/status', {
          headers: { Authorization: `Bearer ${redToken}` },
        });
        if (res.status === 401 || res.status === 423) {
          onSessionExpired();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        setWaEnabled(Boolean(data.enabled));
        setWaCompanionKey(data.companionKey || null);
        const list: WhatsAppNotificationItem[] = Array.isArray(data.notifications) ? data.notifications : [];
        setWaNotifications(list);

        if (announceNew && data.enabled) {
          const fresh = list.filter((n) => !n.announced && !announcedWaIdsRef.current.has(n.id));
          if (fresh.length > 0) {
            fresh.forEach((n) => announcedWaIdsRef.current.add(n.id));
            const item = fresh[0];
            const msg =
              item.previewHidden || !item.preview
                ? `Sir, you have a new WhatsApp notification from ${item.sender}. Message preview is hidden on your device.`
                : speakPreviewAloud
                ? `Sir, you have a new WhatsApp notification from ${item.sender}. Preview: ${item.preview.slice(0, 120)}.`
                : `Sir, you have a new WhatsApp notification from ${item.sender}.`;
            onSpeak(msg, language);

            await fetch('/api/red-protocol/whatsapp/ack', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${redToken}`,
              },
              body: JSON.stringify({ ids: fresh.map((n) => n.id) }),
            }).catch(() => {});
          }
        }
      } catch {
        // non-fatal poll failure
      }
    },
    [redToken, speakPreviewAloud, onSpeak, language, onSessionExpired]
  );

  const handleToggleWhatsApp = async () => {
    setWaBusy(true);
    setWaError(null);
    try {
      const next = !waEnabled;
      const res = await fetch('/api/red-protocol/whatsapp/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${redToken}`,
        },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.status === 401 || res.status === 423) {
        onSessionExpired();
        return;
      }
      const data = await res.json();
      setWaEnabled(Boolean(data.enabled));
      setWaCompanionKey(data.companionKey || null);
      if (!data.enabled) {
        setWaNotifications([]);
        announcedWaIdsRef.current.clear();
        onSpeak('WhatsApp notification listener stopped and transient buffer cleared, Sir.', language);
      } else {
        onSpeak(
          'WhatsApp companion notification bridge is now listening for new incoming previews from your authorized Android companion app, Sir.',
          language
        );
      }
    } catch (err: any) {
      setWaError(err?.message || 'Failed to update WhatsApp listener status.');
    } finally {
      setWaBusy(false);
    }
  };

  // Initial status fetch
  useEffect(() => {
    void fetchWhatsAppStatus(false);
  }, [fetchWhatsAppStatus]);

  // Poll Gmail ONLY while Gmail monitoring is explicitly ON
  useEffect(() => {
    if (!gmailConnected || !gmailMonitoring) return;
    const id = setInterval(() => {
      void checkGmail({ includeHistorical: false, announceNew: true });
    }, 20000);
    return () => clearInterval(id);
  }, [gmailConnected, gmailMonitoring, checkGmail]);

  // Poll WhatsApp companion buffer ONLY while WhatsApp listener is explicitly ON
  useEffect(() => {
    if (!waEnabled) return;
    const id = setInterval(() => {
      void fetchWhatsAppStatus(true);
    }, 6000);
    return () => clearInterval(id);
  }, [waEnabled, fetchWhatsAppStatus]);

  const handleReadAllNewNotifications = () => {
    const parts: string[] = [];
    if (gmailConnected) {
      if (gmailMessages.length > 0) {
        parts.push(
          `You have ${gmailMessages.length} new email${gmailMessages.length === 1 ? '' : 's'} detected since activation, and ${unreadInboxCount} unread in your inbox.`
        );
        gmailMessages.slice(0, 3).forEach((m) => {
          const sender = m.from.replace(/<[^>]+>/g, '').replace(/"/g, '').trim();
          parts.push(`From ${sender}, subject ${m.subject}.`);
        });
      } else {
        parts.push(`No new emails since activation. Total unread in inbox: ${unreadInboxCount}.`);
      }
    }

    if (waEnabled) {
      if (waNotifications.length > 0) {
        parts.push(`You have ${waNotifications.length} new WhatsApp notification${waNotifications.length === 1 ? '' : 's'}.`);
        waNotifications.slice(0, 3).forEach((n) => {
          parts.push(
            n.previewHidden || !n.preview
              ? `From ${n.sender}, preview hidden.`
              : speakPreviewAloud
              ? `From ${n.sender}: ${n.preview.slice(0, 90)}.`
              : `From ${n.sender}.`
          );
        });
      } else {
        parts.push('No new WhatsApp notifications received.');
      }
    }

    if (parts.length === 0) {
      onSpeak('Sir, neither Gmail nor WhatsApp notification monitoring is currently active.', language);
    } else {
      onSpeak(`Sir, here is your Personal Assistant notification briefing. ${parts.join(' ')}`, language);
    }
  };

  const handleDisconnectAll = async () => {
    clearGmailAccessToken();
    setGmailConnected(false);
    setGmailEmail(null);
    setGmailMonitoring(false);
    setGmailMessages([]);
    setUnreadInboxCount(0);
    announcedEmailIdsRef.current.clear();

    if (waEnabled) {
      await fetch('/api/red-protocol/whatsapp/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${redToken}`,
        },
        body: JSON.stringify({ enabled: false }),
      }).catch(() => {});
    }
    setWaEnabled(false);
    setWaCompanionKey(null);
    setWaNotifications([]);
    announcedWaIdsRef.current.clear();
    onSpeak('All Personal Assistant accounts disconnected and transient notification buffers purged, Sir.', language);
  };

  const companionEndpoint =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/red-protocol/whatsapp/companion/push`
      : '/api/red-protocol/whatsapp/companion/push';

  const copyCompanionKey = () => {
    if (!waCompanionKey) return;
    navigator.clipboard?.writeText(waCompanionKey).then(() => {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    });
  };

  return (
    <div className="space-y-4 font-mono text-xs">
      {/* Top Action Strip: Privacy Guarantee + READ NEW NOTIFICATIONS + DISCONNECT ALL ACCOUNTS */}
      <div className="red-hud-panel rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-hud font-bold uppercase tracking-wider text-red-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>PERSONAL ASSISTANT MODULE — STRICTLY READ-ONLY &amp; ZERO CLOUD STORAGE</span>
          </div>
          <p className="text-[11px] text-red-300/80">
            Tokens and incoming previews remain strictly in memory while Red Protocol is unlocked. Nothing is stored in Firebase or browser storage, and all listeners halt automatically on exit or lock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSpeakPreviewAloud((p) => !p)}
            className="px-2.5 py-1.5 rounded-lg bg-black/60 border border-red-500/35 text-[11px] text-red-200 flex items-center gap-1.5 cursor-pointer"
            title="Toggle whether message previews are spoken aloud automatically"
          >
            {speakPreviewAloud ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-amber-400" />}
            <span>{speakPreviewAloud ? 'Preview Voice: ON' : 'Sender Only'}</span>
          </button>

          <button
            type="button"
            onClick={handleReadAllNewNotifications}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-[0_0_12px_rgba(239,68,68,0.45)] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>READ NEW NOTIFICATIONS</span>
          </button>

          <button
            type="button"
            onClick={handleDisconnectAll}
            className="px-3 py-1.5 rounded-lg bg-black/75 hover:bg-red-950 border border-red-500/60 text-red-300 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
          >
            <Power className="w-3.5 h-3.5" />
            <span>DISCONNECT ALL ACCOUNTS</span>
          </button>
        </div>
      </div>

      {/* Dual Column Grid: GMAIL ACCESS & WHATSAPP NOTIFICATION ACCESS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* 1. GMAIL ACCESS */}
        <div className="red-hud-panel red-corner-brackets rounded-xl p-4 space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-red-500/25 pb-2.5">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-red-400" />
              <h3 className="font-hud font-bold text-sm text-red-100 uppercase tracking-wider">
                GMAIL ACCESS
              </h3>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase ${
                gmailConnected
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                  : 'bg-black/60 border-red-500/35 text-red-400'
              }`}
            >
              GMAIL STATUS: {gmailConnected ? (gmailMonitoring ? 'MONITORING ON' : 'CONNECTED (PAUSED)') : 'DISCONNECTED'}
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-black/50 border border-red-500/20 text-[11px] text-red-200/85 space-y-1">
            <div>
              <strong className="text-red-100">Permission Scope:</strong>{' '}
              <code className="text-emerald-300">gmail.readonly</code> (Official Google OAuth — cannot send, delete, archive, or modify emails).
            </div>
            {gmailConnected && gmailEmail && (
              <div>
                <strong className="text-red-100">Account:</strong> {gmailEmail} ·{' '}
                <span className="text-red-300">Unread in Inbox: {unreadInboxCount}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!gmailConnected ? (
              <button
                type="button"
                onClick={handleConnectGmail}
                disabled={gmailBusy}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{gmailBusy ? 'Authorizing Google OAuth...' : 'Connect My Gmail (Read-Only)'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setGmailMonitoring((m) => !m)}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[11px] border cursor-pointer ${
                    gmailMonitoring
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                      : 'bg-black/60 border-red-500/40 text-red-300'
                  }`}
                >
                  {gmailMonitoring ? 'Gmail Monitor: ON' : 'Gmail Monitor: OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => checkGmail({ includeHistorical: false, announceNew: true })}
                  disabled={gmailBusy}
                  className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-100 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${gmailBusy ? 'animate-spin' : ''}`} />
                  <span>Check New</span>
                </button>
                <button
                  type="button"
                  onClick={() => checkGmail({ includeHistorical: true, announceNew: false })}
                  disabled={gmailBusy}
                  className="px-3 py-1.5 rounded-lg bg-black/60 hover:bg-red-950/50 border border-red-500/30 text-red-300 text-[11px] flex items-center gap-1 cursor-pointer"
                  title="Explicitly load recent unread emails from before activation"
                >
                  <Inbox className="w-3 h-3" />
                  <span>Load Unread (Explicit)</span>
                </button>
              </>
            )}
          </div>

          {gmailError && (
            <div className="p-2.5 rounded bg-rose-950/70 border border-rose-500/60 text-[11px] text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{gmailError}</span>
            </div>
          )}

          {/* NEW EMAILS List */}
          <div className="space-y-2 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              NEW EMAILS ({gmailMessages.length})
            </div>

            {gmailMessages.length === 0 ? (
              <div className="p-4 rounded-lg bg-black/45 border border-red-500/15 text-center text-[11px] text-red-300/70">
                {gmailConnected
                  ? 'No new emails received since activation. Only new incoming emails are detected automatically.'
                  : 'Connect your Gmail account above to monitor new incoming emails.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1 red-scrollbar">
                {gmailMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="p-3 rounded-lg bg-black/60 border border-red-500/30 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-red-100 truncate">{msg.subject}</div>
                        <div className="text-[10px] text-red-400 truncate">From: {msg.from}</div>
                      </div>
                      <span className="text-[10px] text-red-400/75 shrink-0">{msg.receivedAtLabel}</span>
                    </div>
                    <p className="text-[11px] text-red-200/80 line-clamp-2">{msg.snippet}</p>
                    {msg.bodyText && (
                      <div className="p-2 rounded bg-red-950/35 border border-red-500/20 text-[11px] text-red-100 whitespace-pre-wrap max-h-28 overflow-y-auto">
                        {msg.bodyText}
                      </div>
                    )}
                    <div className="pt-1 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleReadEmailBodyAloud(msg.id)}
                        disabled={readingEmailId === msg.id}
                        className="px-2.5 py-1 rounded bg-red-600/25 hover:bg-red-600/40 border border-red-500/50 text-[10px] text-red-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{readingEmailId === msg.id ? 'Loading...' : 'Read Email Content Aloud'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 2. WHATSAPP NOTIFICATION ACCESS */}
        <div className="red-hud-panel red-corner-brackets rounded-xl p-4 space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-red-500/25 pb-2.5">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-red-400" />
              <h3 className="font-hud font-bold text-sm text-red-100 uppercase tracking-wider">
                WHATSAPP NOTIFICATION ACCESS
              </h3>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase ${
                waEnabled
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                  : 'bg-black/60 border-red-500/35 text-red-400'
              }`}
            >
              WHATSAPP STATUS: {waEnabled ? 'LISTENER ON' : 'OFF'}
            </span>
          </div>

          {/* Honest Browser Limitation Explanation */}
          <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/40 text-[11px] text-amber-100/90 space-y-1">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>Browser Security Boundary (Honest Architecture)</span>
            </div>
            <p>
              A browser website cannot directly read personal WhatsApp notifications or databases. To announce new WhatsApp alerts safely without bypassing security, pair an official Android companion app using Android&apos;s <code>NotificationListenerService</code> permission with the session bridge below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleWhatsApp}
              disabled={waBusy}
              className={`px-3.5 py-2 rounded-lg font-bold text-xs flex items-center gap-2 cursor-pointer border ${
                waEnabled
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                  : 'bg-red-600 hover:bg-red-500 border-red-400 text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{waEnabled ? 'WhatsApp Listener: ON (Click to Stop)' : 'Enable WhatsApp Companion Listener'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAndroidGuide((v) => !v)}
              className="px-3 py-2 rounded-lg bg-black/60 hover:bg-red-950/50 border border-red-500/35 text-red-200 text-[11px] cursor-pointer"
            >
              {showAndroidGuide ? 'Hide Android Companion Setup' : 'Android Companion Setup'}
            </button>
          </div>

          {waError && (
            <div className="p-2 rounded bg-rose-950/70 border border-rose-500/60 text-[11px] text-rose-200">
              {waError}
            </div>
          )}

          {/* Session Pairing Key when Listener is Enabled */}
          {waEnabled && waCompanionKey && (
            <div className="p-2.5 rounded-lg bg-black/65 border border-red-500/35 space-y-1.5 text-[11px]">
              <div className="text-[10px] text-red-400 uppercase font-bold">
                Active Session Companion Webhook (Revoked Automatically on Exit/Lock)
              </div>
              <div className="text-red-200 break-all">
                POST <code className="text-emerald-300">{companionEndpoint}</code>
              </div>
              <div className="flex items-center justify-between gap-2 bg-red-950/40 px-2.5 py-1.5 rounded border border-red-500/25">
                <code className="text-[10px] text-red-100 truncate">X-Companion-Key: {waCompanionKey}</code>
                <button
                  type="button"
                  onClick={copyCompanionKey}
                  className="px-2 py-0.5 rounded bg-red-600/30 hover:bg-red-600/50 text-red-100 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                </button>
              </div>
            </div>
          )}

          {showAndroidGuide && (
            <div className="p-3 rounded-lg bg-black/75 border border-red-500/30 space-y-2 text-[10px] text-red-200/85">
              <div className="font-bold text-red-100 uppercase">
                Android NotificationListenerService Companion Blueprint (Kotlin)
              </div>
              <p>
                1. Enable Android Notification Access for your companion app (<code>BIND_NOTIFICATION_LISTENER_SERVICE</code>).<br />
                2. Filter strictly for <code>sbn.packageName == &quot;com.whatsapp&quot;</code> and forward ONLY new notifications posted after activation.<br />
                3. Never read local databases or send replies; POST <code>{`{ sender, preview, previewHidden, postedAtMs }`}</code> with header <code>X-Companion-Key</code>.
              </p>
              <pre className="p-2 rounded bg-black border border-red-500/20 overflow-x-auto text-[10px] text-emerald-300">
{`class JarvisWhatsAppListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName != "com.whatsapp") return
    val extras = sbn.notification.extras
    val sender = extras.getString("android.title") ?: "Unknown"
    val text = extras.getCharSequence("android.text")?.toString()
    val hidden = text.isNullOrBlank() || text.contains("new message", true)
    // POST JSON { sender, preview: hidden ? null : text, previewHidden: hidden, postedAtMs: sbn.postTime }
    // to ${companionEndpoint} with header X-Companion-Key
  }
}`}
              </pre>
            </div>
          )}

          {/* NEW WHATSAPP NOTIFICATIONS List */}
          <div className="space-y-2 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              NEW WHATSAPP NOTIFICATIONS ({waNotifications.length})
            </div>

            {waNotifications.length === 0 ? (
              <div className="p-4 rounded-lg bg-black/45 border border-red-500/15 text-center text-[11px] text-red-300/70">
                {waEnabled
                  ? 'Listening for incoming WhatsApp notification previews from your authorized Android companion app. Old chat history is never accessed.'
                  : 'WhatsApp listener is OFF. Enable the companion listener above when ready.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1 red-scrollbar">
                {waNotifications.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-black/60 border border-red-500/30 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-red-100">{item.sender}</span>
                      <span className="text-[10px] text-red-400/75">
                        {new Date(item.receivedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-red-200/85">
                      {item.previewHidden || !item.preview
                        ? 'Preview hidden by device notification settings.'
                        : item.preview}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
