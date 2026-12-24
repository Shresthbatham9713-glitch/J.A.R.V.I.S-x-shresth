import React, { useState } from 'react';
import {
  WhatsAppBridgeState,
  WhatsAppComposerStage,
  WhatsAppContact,
} from '../types/jarvis';
import {
  MessageCircle,
  Mic,
  MicOff,
  Send,
  X,
  UserPlus,
  Trash2,
  Volume2,
  ShieldCheck,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  Users,
  Power,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface WhatsAppAssistantPanelProps {
  contacts: WhatsAppContact[];
  selectedContact: WhatsAppContact | null;
  disambiguationCandidates: WhatsAppContact[];
  unresolvedName: string | null;
  messageDraft: string;
  onChangeMessageDraft: (text: string) => void;
  stage: WhatsAppComposerStage;
  statusNotice: string | null;
  errorNotice: string | null;
  officialHandoffUrl: string | null;
  bridge: WhatsAppBridgeState;
  bridgeBusy: boolean;
  isListening: boolean;
  onToggleListening: () => void;
  onToggleConnection: (enable: boolean, permissionConfirmed: boolean) => Promise<void>;
  onSelectContact: (contact: WhatsAppContact, triggerPrompt?: boolean) => void;
  onAddContact: (name: string, phone: string, label?: string) => { ok: boolean; error?: string; contact?: WhatsAppContact };
  onRemoveContact: (id: string) => void;
  onImportDeviceContacts: () => Promise<{ imported: number; error?: string }>;
  onPreparePreview: () => void;
  onConfirmSend: () => Promise<void>;
  onCancelMessage: () => Promise<void>;
}

export const WhatsAppAssistantPanel: React.FC<WhatsAppAssistantPanelProps> = ({
  contacts,
  selectedContact,
  disambiguationCandidates,
  unresolvedName,
  messageDraft,
  onChangeMessageDraft,
  stage,
  statusNotice,
  errorNotice,
  officialHandoffUrl,
  bridge,
  bridgeBusy,
  isListening,
  onToggleListening,
  onToggleConnection,
  onSelectContact,
  onAddContact,
  onRemoveContact,
  onImportDeviceContacts,
  onPreparePreview,
  onConfirmSend,
  onCancelMessage,
}) => {
  const [permissionChecked, setPermissionChecked] = useState<boolean>(false);
  const [showContactsManager, setShowContactsManager] = useState<boolean>(contacts.length === 0);
  const [showAndroidCompanion, setShowAndroidCompanion] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [newLabel, setNewLabel] = useState<string>('');
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  const companionBaseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/whatsapp-assistant/companion`
      : '/api/whatsapp-assistant/companion';

  const handleToggleSwitch = async () => {
    if (bridge.enabled) {
      setPermissionChecked(false);
      await onToggleConnection(false, false);
    } else {
      if (!permissionChecked) {
        setContactFeedback('Please check the explicit permission consent box before turning WhatsApp ON.');
        return;
      }
      setContactFeedback(null);
      await onToggleConnection(true, true);
    }
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddContact(newName, newPhone, newLabel);
    if (!res.ok) {
      setContactFeedback(res.error || 'Could not add contact.');
      return;
    }
    setContactFeedback(`Added ${res.contact?.name} to your local contact directory.`);
    setNewName('');
    setNewPhone('');
    setNewLabel('');
    if (res.contact && !selectedContact) {
      onSelectContact(res.contact, false);
    }
  };

  const handleImportClick = async () => {
    setContactFeedback(null);
    const res = await onImportDeviceContacts();
    if (res.error) {
      setContactFeedback(res.error);
    } else if (res.imported > 0) {
      setContactFeedback(`Imported ${res.imported} contact${res.imported === 1 ? '' : 's'} from your device.`);
    } else {
      setContactFeedback('No new contacts with valid phone numbers were imported.');
    }
  };

  const handleCopyPairingKey = () => {
    if (!bridge.companionKey) return;
    navigator.clipboard?.writeText(bridge.companionKey).then(() => {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    });
  };

  const connectionStatusLabel = !bridge.enabled
    ? 'OFF'
    : bridge.companionConnected
    ? `COMPANION CONNECTED (${bridge.companionDeviceName || 'Android'})`
    : 'ON — BROWSER HANDOFF READY (NO COMPANION PAIRED)';

  const canConfirmSend =
    bridge.enabled &&
    Boolean(selectedContact) &&
    messageDraft.trim().length > 0 &&
    stage !== 'dispatched_to_companion';

  return (
    <section
      aria-label="Voice-Controlled WhatsApp Message Assistant"
      className="hud-panel corner-brackets rounded-xl p-4 space-y-4 font-mono text-xs text-cyan-100"
    >
      {/* 1. WHATSAPP CONNECTION STATUS + EXPLICIT ON/OFF CONTROL */}
      <div className="space-y-3 border-b border-cyan-500/25 pb-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-hud font-bold text-sm tracking-wider text-cyan-100 flex items-center gap-2 uppercase">
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>WhatsApp Message Assistant</span>
            </h2>
            <p className="text-[11px] text-cyan-300/80">
              Voice-composed messaging with mandatory recipient check and explicit send confirmation.
            </p>
          </div>
        </div>

        {/* WHATSAPP CONNECTION STATUS Readout */}
        <div className="p-3 rounded-lg bg-black/55 border border-cyan-500/25 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[10px] tracking-widest uppercase text-cyan-400">
              WHATSAPP CONNECTION STATUS
            </div>
            <div
              className={`text-[11px] font-bold tracking-wide ${
                !bridge.enabled
                  ? 'text-slate-400'
                  : bridge.companionConnected
                  ? 'text-emerald-400'
                  : 'text-amber-300'
              }`}
            >
              {connectionStatusLabel}
            </div>
          </div>

          {!bridge.enabled && (
            <label className="flex items-start gap-2 text-[11px] text-cyan-200/85 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={permissionChecked}
                onChange={(e) => setPermissionChecked(e.target.checked)}
                className="mt-0.5 accent-cyan-400 cursor-pointer"
              />
              <span>
                I explicitly grant permission to enable WhatsApp Message Assistant. Messages are never sent without my confirmation and are not stored in cloud history.
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleToggleSwitch()}
              disabled={bridgeBusy || (!bridge.enabled && !permissionChecked)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
                bridge.enabled
                  ? 'bg-emerald-600/25 hover:bg-rose-950/70 border border-emerald-400/70 hover:border-rose-400 text-emerald-200 hover:text-rose-200'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {bridgeBusy
                  ? 'Updating...'
                  : bridge.enabled
                  ? 'WhatsApp Connection: ON (Turn OFF)'
                  : 'Turn WhatsApp Connection ON'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowAndroidCompanion((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/35 text-[11px] text-cyan-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
              <span>Android Companion</span>
              {showAndroidCompanion ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* Optional Collapsible Android Companion Setup & Official Blueprint */}
      {showAndroidCompanion && (
        <div className="p-3 rounded-lg bg-black/70 border border-cyan-500/30 space-y-2.5 text-[11px] text-cyan-200/90">
          <div className="font-bold text-cyan-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Official Android Companion Integration (No Private DB Access)</span>
          </div>
          <p className="text-cyan-300/85 leading-relaxed">
            Web browsers cannot send personal WhatsApp messages silently in the background. When no Android companion is paired, confirming a message opens the official <code>wa.me</code> link so you tap Send in WhatsApp. For Android device relay, pair your companion app below using supported Android <code>Intent.ACTION_VIEW</code> with <code>https://api.whatsapp.com/send</code>—never accessing private WhatsApp databases or hidden UI automation.
          </p>

          {bridge.enabled && bridge.companionKey ? (
            <div className="space-y-1.5 bg-cyan-950/40 p-2.5 rounded border border-cyan-500/25">
              <div className="text-[10px] uppercase text-cyan-400 font-bold">
                Session Pairing Credentials (Cleared Automatically When Turned OFF)
              </div>
              <div className="text-[10px] break-all text-cyan-200">
                Heartbeat: <code className="text-emerald-300">POST {companionBaseUrl}/heartbeat</code>
                <br />
                Poll Confirmed Jobs: <code className="text-emerald-300">GET {companionBaseUrl}/pending</code>
                <br />
                Report Status: <code className="text-emerald-300">POST {companionBaseUrl}/status</code>
              </div>
              <div className="flex items-center justify-between gap-2 bg-black/70 px-2 py-1.5 rounded border border-cyan-500/20">
                <code className="text-[10px] text-cyan-100 truncate">
                  X-WhatsApp-Companion-Key: {bridge.companionKey}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPairingKey}
                  className="px-2 py-0.5 rounded bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-100 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-amber-300">
              Turn WhatsApp Connection ON above to generate a temporary session pairing key for your Android companion app.
            </div>
          )}

          <pre className="p-2 rounded bg-black border border-cyan-500/20 overflow-x-auto text-[10px] text-emerald-300 leading-relaxed">
{`// Supported Official Android Companion (Kotlin)
// Uses official WhatsApp URI Intent — never reads msgstore.db or hidden clicks
fun openConfirmedWhatsAppIntent(context: Context, phoneDigits: String, text: String) {
  val uri = Uri.parse("https://api.whatsapp.com/send?phone=$phoneDigits&text=" + Uri.encode(text))
  val intent = Intent(Intent.ACTION_VIEW, uri).apply {
    setPackage("com.whatsapp")
    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  }
  context.startActivity(intent)
  // After launch, POST { jobId, status: "handed_off_to_whatsapp" } to /companion/status
}`}
          </pre>
        </div>
      )}

      {/* 2. VOICE MESSAGE COMPOSER */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-hud font-bold uppercase tracking-wider text-cyan-200">
            VOICE MESSAGE COMPOSER
          </h3>
          <button
            type="button"
            onClick={onToggleListening}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isListening
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-400/50 text-cyan-100'
            }`}
          >
            {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-cyan-300" />}
            <span>{isListening ? 'Stop Voice' : 'Speak Command'}</span>
          </button>
        </div>

        {/* Supported Voice Command Reference */}
        <div className="text-[11px] text-cyan-300/80 leading-relaxed">
          Try saying: &ldquo;Hey JARVIS, open WhatsApp&rdquo; · &ldquo;Send a WhatsApp message to Rahul&rdquo; · &ldquo;Tell Rahul that I will arrive tomorrow&rdquo; · &ldquo;Send this message to my selected contact&rdquo;
        </div>

        {/* 3. RECIPIENT NAME + CONTACT DISAMBIGUATION */}
        <div className="p-3 rounded-lg bg-black/50 border border-cyan-500/25 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] tracking-widest uppercase text-cyan-400">RECIPIENT NAME</span>
            <button
              type="button"
              onClick={() => setShowContactsManager((v) => !v)}
              className="text-[11px] text-cyan-300 hover:text-cyan-100 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Contacts ({contacts.length})</span>
            </button>
          </div>

          {selectedContact ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-cyan-100 truncate">
                  {selectedContact.name}
                  {selectedContact.label ? (
                    <span className="text-xs font-normal text-cyan-400"> · {selectedContact.label}</span>
                  ) : null}
                </div>
                <div className="text-[11px] text-cyan-400/85 tabular-nums">+{selectedContact.phoneDigits}</div>
              </div>
              <button
                type="button"
                onClick={() => setShowContactsManager(true)}
                className="px-2.5 py-1 rounded bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/35 text-[11px] text-cyan-200 cursor-pointer shrink-0"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="text-xs text-amber-300/90">
              {unresolvedName
                ? `No confirmed contact selected for "${unresolvedName}". Choose or add the exact contact below.`
                : 'No recipient selected yet. Speak a contact name or select one from your directory.'}
            </div>
          )}

          {/* Disambiguation Picker when Multiple Contacts Match Similar Names */}
          {stage === 'needs_disambiguation' && disambiguationCandidates.length > 1 && (
            <div className="pt-2 border-t border-amber-500/30 space-y-2">
              <div className="text-[11px] font-bold text-amber-300">
                Multiple contacts match &ldquo;{unresolvedName}&rdquo; — select the exact recipient (never guessed):
              </div>
              <div className="space-y-1.5">
                {disambiguationCandidates.map((cand, index) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => onSelectContact(cand, true)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-amber-950/35 hover:bg-amber-900/45 border border-amber-400/50 text-cyan-100 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <span className="truncate font-bold">
                      {index + 1}. {cand.name}
                      {cand.label ? ` (${cand.label})` : ''}
                    </span>
                    <span className="text-[11px] text-amber-200 tabular-nums shrink-0">+{cand.phoneDigits}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Local Contacts Directory (Add / Pick / Import Device Contacts) */}
          {showContactsManager && (
            <div className="pt-2.5 border-t border-cyan-500/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-cyan-300 font-bold">Your Local WhatsApp Directory</span>
                <button
                  type="button"
                  onClick={() => void handleImportClick()}
                  className="px-2 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-500/35 text-[10px] text-cyan-200 cursor-pointer"
                >
                  Import Device Contacts
                </button>
              </div>

              {contacts.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {contacts.map((c) => {
                    const isActive = selectedContact?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border ${
                          isActive
                            ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                            : 'bg-black/50 border-cyan-500/20 text-cyan-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectContact(c, false);
                            setShowContactsManager(false);
                          }}
                          className="flex-1 text-left truncate cursor-pointer"
                        >
                          <span className="font-bold">{c.name}</span>
                          {c.label ? <span className="text-cyan-400"> · {c.label}</span> : null}
                          <span className="text-[10px] text-cyan-400/80 ml-2 tabular-nums">+{c.phoneDigits}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveContact(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Name (e.g. Rahul Sharma)"
                  className="px-2.5 py-1.5 rounded bg-black/75 border border-cyan-500/30 text-cyan-100 placeholder:text-cyan-500/50 text-[11px] focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone (+919876543210)"
                  className="px-2.5 py-1.5 rounded bg-black/75 border border-cyan-500/30 text-cyan-100 placeholder:text-cyan-500/50 text-[11px] focus:outline-none focus:border-cyan-400 tabular-nums"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Label (opt.)"
                    className="flex-1 min-w-0 px-2 py-1.5 rounded bg-black/75 border border-cyan-500/30 text-cyan-100 placeholder:text-cyan-500/50 text-[11px] focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </form>

              {contactFeedback && (
                <div className="text-[11px] text-cyan-300">{contactFeedback}</div>
              )}
            </div>
          )}
        </div>

        {/* 4. MESSAGE PREVIEW + EDITABLE TEXT */}
        <div className="p-3 rounded-lg bg-black/50 border border-cyan-500/25 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="wa-message-composer" className="text-[10px] tracking-widest uppercase text-cyan-400">
              MESSAGE PREVIEW
            </label>
            <button
              type="button"
              onClick={onPreparePreview}
              disabled={!selectedContact || !messageDraft.trim()}
              className="px-2.5 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-500/35 text-[10px] text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3 h-3 text-cyan-400" />
              <span>Read Preview Aloud</span>
            </button>
          </div>

          <textarea
            id="wa-message-composer"
            rows={3}
            value={messageDraft}
            onChange={(e) => onChangeMessageDraft(e.target.value.slice(0, 1000))}
            placeholder="Dictate via voice or type your WhatsApp message here..."
            className="w-full p-2.5 rounded-lg bg-black/75 border border-cyan-500/30 text-cyan-100 placeholder:text-cyan-500/50 text-xs leading-relaxed focus:outline-none focus:border-cyan-400 resize-none"
          />

          {stage === 'awaiting_confirmation' && selectedContact && messageDraft.trim() && (
            <div className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-400/50 text-amber-200 text-xs space-y-1">
              <div className="font-bold">Sir, should I send this message?</div>
              <div className="text-[11px] text-amber-100/90">
                To: <strong>{selectedContact.name}</strong> (+{selectedContact.phoneDigits}) — &ldquo;{messageDraft.trim()}&rdquo;
              </div>
              <div className="text-[10px] text-amber-300/80">
                Say &ldquo;Yes, send&rdquo; or click CONFIRM SEND below. Say &ldquo;Cancel&rdquo; or click CANCEL MESSAGE to discard.
              </div>
            </div>
          )}

          {/* 5. CONFIRM SEND & CANCEL MESSAGE BUTTONS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void onConfirmSend()}
              disabled={!canConfirmSend}
              className="py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-950/50 disabled:text-emerald-500/50 text-slate-950 font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>CONFIRM SEND</span>
            </button>

            <button
              type="button"
              onClick={() => void onCancelMessage()}
              disabled={!messageDraft && stage === 'idle' && !officialHandoffUrl}
              className="py-2.5 px-4 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 disabled:opacity-40 border border-rose-500/60 text-rose-200 font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>CANCEL MESSAGE</span>
            </button>
          </div>
        </div>

        {/* Official Browser Handoff Action (Strictly Honest — Never Claims Delivery!) */}
        {officialHandoffUrl && selectedContact && (
          <div className="p-3 rounded-lg bg-emerald-950/35 border border-emerald-400/55 space-y-2">
            <div className="text-xs font-bold text-emerald-300">
              Official WhatsApp Handoff Ready (Not Yet Sent)
            </div>
            <p className="text-[11px] text-emerald-100/90 leading-relaxed">
              Your browser cannot send messages directly inside WhatsApp. Open the official WhatsApp link below to review and tap Send inside WhatsApp.
            </p>
            <a
              href={officialHandoffUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Official WhatsApp ({selectedContact.name})</span>
            </a>
          </div>
        )}

        {/* Honest Status / Error Readout */}
        {statusNotice && (
          <div className="p-2.5 rounded-lg bg-cyan-950/45 border border-cyan-500/30 text-[11px] text-cyan-200 leading-relaxed">
            {statusNotice}
          </div>
        )}

        {errorNotice && (
          <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/60 text-[11px] text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorNotice}</span>
          </div>
        )}

        {/* Recent Real Companion Dispatch Receipts (Only Shown If Companion Jobs Exist) */}
        {bridge.recentJobs.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-cyan-500/20">
            <div className="text-[10px] uppercase tracking-widest text-cyan-400">
              Companion Dispatch Status Log
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {bridge.recentJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-2 rounded bg-black/60 border border-cyan-500/20 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-cyan-100 truncate">{job.recipientName}</div>
                    <div className="text-[10px] text-cyan-300/80 truncate">{job.statusDetail}</div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase shrink-0 ${
                      job.status === 'delivered'
                        ? 'text-emerald-400'
                        : job.status === 'failed' || job.status === 'cancelled'
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {job.status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
