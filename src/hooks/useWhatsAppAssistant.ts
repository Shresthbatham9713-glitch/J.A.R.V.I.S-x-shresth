import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Language,
  WhatsAppBridgeState,
  WhatsAppCommand,
  WhatsAppComposerStage,
  WhatsAppContact,
  WhatsAppDispatchJob,
} from '../types/jarvis';

const CONTACTS_STORAGE_KEY = 'jarvis_wa_contacts_v1';

function sanitizePhoneDigits(raw: string): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 15);
}

export function buildSafeWhatsAppUrl(phoneDigits: string, messageText: string): string | null {
  const digits = sanitizePhoneDigits(phoneDigits);
  if (!/^\d{7,15}$/.test(digits)) return null;
  const cleanMsg = messageText.trim().slice(0, 1000);
  if (!cleanMsg) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(cleanMsg)}`;
}

function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadStoredContacts(): WhatsAppContact[] {
  try {
    const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c: any) =>
          c &&
          typeof c.id === 'string' &&
          typeof c.name === 'string' &&
          typeof c.phoneDigits === 'string' &&
          /^\d{7,15}$/.test(c.phoneDigits)
      )
      .slice(0, 200);
  } catch {
    return [];
  }
}

export function matchContactsBySpokenName(
  contacts: WhatsAppContact[],
  spokenName: string
): WhatsAppContact[] {
  const query = normalizeName(spokenName);
  if (!query) return [];

  // 1. Exact full-name matches (if multiple share identical name, return all so we never guess)
  const exact = contacts.filter((c) => normalizeName(c.name) === query);
  if (exact.length > 0) return exact;

  // 2. First-name / token-prefix matches (e.g., "Rahul" matches "Rahul Sharma" and "Rahul Verma")
  const queryTokens = query.split(' ').filter(Boolean);
  const tokenMatches = contacts.filter((c) => {
    const target = normalizeName(`${c.name} ${c.label || ''}`);
    const targetTokens = target.split(' ').filter(Boolean);
    return queryTokens.every((qt) => targetTokens.some((tt) => tt.startsWith(qt)));
  });
  if (tokenMatches.length > 0) return tokenMatches;

  // 3. Substring fallback
  return contacts.filter((c) => {
    const target = normalizeName(`${c.name} ${c.label || ''}`);
    return target.includes(query);
  });
}

interface UseWhatsAppAssistantOptions {
  language: Language;
  isVoiceMuted: boolean;
  onSpeak: (text: string, lang?: Language) => void;
  onOpenPanel: () => void;
}

export function useWhatsAppAssistant({
  language,
  isVoiceMuted,
  onSpeak,
  onOpenPanel,
}: UseWhatsAppAssistantOptions) {
  const [contacts, setContacts] = useState<WhatsAppContact[]>(() => loadStoredContacts());
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [disambiguationCandidates, setDisambiguationCandidates] = useState<WhatsAppContact[]>([]);
  const [unresolvedName, setUnresolvedName] = useState<string | null>(null);

  // Strictly transient in-memory draft state (NEVER stored in Firebase or localStorage)
  const [messageDraft, setMessageDraft] = useState<string>('');
  const [stage, setStage] = useState<WhatsAppComposerStage>('idle');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [officialHandoffUrl, setOfficialHandoffUrl] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // Honest WhatsApp Connection / Companion Bridge State (Session token held strictly in memory)
  const sessionTokenRef = useRef<string | null>(null);
  const [bridge, setBridge] = useState<WhatsAppBridgeState>({
    enabled: false,
    permissionGranted: false,
    companionConnected: false,
    companionDeviceName: null,
    companionKey: null,
    lastHeartbeatMs: null,
    recentJobs: [],
  });
  const [bridgeBusy, setBridgeBusy] = useState<boolean>(false);

  // Refs for voice turn handlers to avoid stale closures
  const contactsRef = useRef(contacts);
  contactsRef.current = contacts;
  const selectedContactIdRef = useRef(selectedContactId);
  selectedContactIdRef.current = selectedContactId;
  const disambiguationRef = useRef(disambiguationCandidates);
  disambiguationRef.current = disambiguationCandidates;
  const messageDraftRef = useRef(messageDraft);
  messageDraftRef.current = messageDraft;
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const bridgeRef = useRef(bridge);
  bridgeRef.current = bridge;
  const langRef = useRef(language);
  langRef.current = language;
  const mutedRef = useRef(isVoiceMuted);
  mutedRef.current = isVoiceMuted;
  const announcedJobStatusesRef = useRef<Map<string, string>>(new Map());

  const selectedContact = contacts.find((c) => c.id === selectedContactId) || null;

  const speakIfAllowed = useCallback(
    (text: string, langOverride?: Language) => {
      if (!mutedRef.current) {
        onSpeak(text, langOverride || langRef.current);
      }
    },
    [onSpeak]
  );

  // Persist ONLY contact names + phone digits locally (NEVER private message contents)
  useEffect(() => {
    try {
      localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // ignore storage quota errors
    }
  }, [contacts]);

  // Add a real contact manually
  const addContact = useCallback((name: string, phoneRaw: string, label?: string): { ok: boolean; error?: string; contact?: WhatsAppContact } => {
    const cleanName = name.trim().slice(0, 80);
    const digits = sanitizePhoneDigits(phoneRaw);
    const cleanLabel = (label || '').trim().slice(0, 40);

    if (!cleanName) {
      return { ok: false, error: 'Please enter a contact name.' };
    }
    if (!/^\d{7,15}$/.test(digits)) {
      return {
        ok: false,
        error: 'Enter a valid phone number with country code (7 to 15 digits, e.g. +91 9876543210).',
      };
    }

    const newContact: WhatsAppContact = {
      id: `ct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      phoneDigits: digits,
      label: cleanLabel || undefined,
    };

    setContacts((prev) => [...prev, newContact]);
    return { ok: true, contact: newContact };
  }, []);

  const removeContact = useCallback((contactId: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== contactId));
    setSelectedContactId((prev) => (prev === contactId ? null : prev));
  }, []);

  // Import contacts via official browser Contact Picker API (Android Chrome / supported mobile browsers)
  const importDeviceContacts = useCallback(async (): Promise<{ imported: number; error?: string }> => {
    if (typeof navigator === 'undefined' || !navigator.contacts || typeof navigator.contacts.select !== 'function') {
      return {
        imported: 0,
        error:
          'Device Contact Picker API is not supported on this browser (supported in Android Chrome). Please add contacts manually below.',
      };
    }

    try {
      const picked = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      const additions: WhatsAppContact[] = [];
      for (const item of picked || []) {
        const name = (item.name?.[0] || '').trim().slice(0, 80);
        const digits = sanitizePhoneDigits(item.tel?.[0] || '');
        if (name && /^\d{7,15}$/.test(digits)) {
          additions.push({
            id: `ct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name,
            phoneDigits: digits,
          });
        }
      }
      if (additions.length > 0) {
        setContacts((prev) => {
          const existingKeys = new Set(prev.map((c) => `${normalizeName(c.name)}|${c.phoneDigits}`));
          const unique = additions.filter(
            (a) => !existingKeys.has(`${normalizeName(a.name)}|${a.phoneDigits}`)
          );
          return [...prev, ...unique];
        });
      }
      return { imported: additions.length };
    } catch (err: any) {
      return { imported: 0, error: err?.message || 'Contact import was cancelled.' };
    }
  }, []);

  // Announce preview and ALWAYS ask: "Sir, should I send this message?"
  const promptConfirmationAloud = useCallback(
    (contact: WhatsAppContact, msgText: string) => {
      const clean = msgText.trim();
      if (!clean) return;
      setStage('awaiting_confirmation');
      setOfficialHandoffUrl(null);
      setErrorNotice(null);
      setStatusNotice(`Awaiting your explicit confirmation before sending to ${contact.name}.`);

      const spoken =
        langRef.current === 'hi'
          ? `सर, ${contact.name} के लिए संदेश तैयार है: ${clean}। Sir, should I send this message?`
          : `Sir, message for ${contact.name}: "${clean}". Sir, should I send this message?`;
      speakIfAllowed(spoken);
    },
    [speakIfAllowed]
  );

  // Toggle WhatsApp Connection ON/OFF with explicit user permission
  const toggleConnection = useCallback(
    async (enable: boolean, permissionConfirmed: boolean) => {
      setBridgeBusy(true);
      setErrorNotice(null);
      try {
        const res = await fetch('/api/whatsapp-assistant/session/toggle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionTokenRef.current ? { 'X-WA-Session-Token': sessionTokenRef.current } : {}),
          },
          body: JSON.stringify({
            enabled: enable,
            permissionGranted: permissionConfirmed,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not update WhatsApp connection state.');
        }

        if (data.sessionToken) {
          sessionTokenRef.current = data.sessionToken;
        }

        setBridge({
          enabled: Boolean(data.enabled),
          permissionGranted: Boolean(data.enabled),
          companionConnected: Boolean(data.companionConnected),
          companionDeviceName: data.companionDeviceName || null,
          companionKey: data.companionKey || null,
          lastHeartbeatMs: data.lastHeartbeatMs || null,
          recentJobs: enable ? bridgeRef.current.recentJobs : [],
        });

        if (!data.enabled) {
          // Immediately clear transient message draft and handoff link on disconnect
          setMessageDraft('');
          setOfficialHandoffUrl(null);
          setActiveJobId(null);
          setDisambiguationCandidates([]);
          setUnresolvedName(null);
          setStage('idle');
          setStatusNotice('WhatsApp connection turned OFF and transient message buffers cleared.');
          speakIfAllowed('WhatsApp connection turned off, Sir.');
        } else {
          setStatusNotice(
            'WhatsApp connection enabled. Official WhatsApp handoff is ready; awaiting authorized Android companion pairing for direct device relay.'
          );
          speakIfAllowed(
            'WhatsApp Message Assistant is now enabled, Sir. No messages will ever be sent without your explicit confirmation.'
          );
        }
      } catch (err: any) {
        setErrorNotice(err?.message || 'Unable to toggle WhatsApp connection.');
      } finally {
        setBridgeBusy(false);
      }
    },
    [speakIfAllowed]
  );

  // Poll backend companion status ONLY while WhatsApp connection is ON
  useEffect(() => {
    if (!bridge.enabled || !sessionTokenRef.current) return;

    const poll = async () => {
      const token = sessionTokenRef.current;
      if (!token) return;
      try {
        const res = await fetch('/api/whatsapp-assistant/session/status', {
          headers: { 'X-WA-Session-Token': token },
        });
        if (!res.ok) return;
        const data = await res.json();
        const jobs: WhatsAppDispatchJob[] = Array.isArray(data.recentJobs) ? data.recentJobs : [];

        setBridge((prev) => ({
          ...prev,
          enabled: Boolean(data.enabled),
          companionConnected: Boolean(data.companionConnected),
          companionDeviceName: data.companionDeviceName || null,
          companionKey: data.companionKey || prev.companionKey,
          lastHeartbeatMs: data.lastHeartbeatMs || null,
          recentJobs: jobs,
        }));

        // Check if our active dispatched job received a real status callback from the Android companion
        if (activeJobId) {
          const currentJob = jobs.find((j) => j.id === activeJobId);
          if (currentJob) {
            const lastAnnounced = announcedJobStatusesRef.current.get(currentJob.id);
            if (lastAnnounced !== currentJob.status) {
              announcedJobStatusesRef.current.set(currentJob.id, currentJob.status);
              if (currentJob.status === 'delivered') {
                setStage('delivered');
                setStatusNotice(currentJob.statusDetail);
                setMessageDraft('');
                speakIfAllowed(`Sir, delivery confirmed for your WhatsApp message to ${currentJob.recipientName}.`);
              } else if (currentJob.status === 'handed_off_to_whatsapp') {
                setStage('handed_off_browser');
                setStatusNotice(currentJob.statusDetail);
                speakIfAllowed(
                  `Sir, your Android companion has opened the message to ${currentJob.recipientName} in WhatsApp for final confirmation.`
                );
              } else if (currentJob.status === 'failed') {
                setStage('failed');
                setErrorNotice(currentJob.statusDetail);
                speakIfAllowed(`Sir, your WhatsApp message to ${currentJob.recipientName} could not be sent.`);
              } else if (currentJob.status === 'cancelled') {
                setStage('cancelled');
                setStatusNotice(currentJob.statusDetail);
                setMessageDraft('');
              }
            }
          }
        }
      } catch {
        // non-fatal poll failure
      }
    };

    const intervalMs = activeJobId ? 2500 : 6000;
    const id = setInterval(() => void poll(), intervalMs);
    return () => clearInterval(id);
  }, [bridge.enabled, activeJobId, speakIfAllowed]);

  // Select a specific contact (from UI click, disambiguation choice, or voice choice)
  const selectContact = useCallback(
    (contact: WhatsAppContact, triggerPrompt = true) => {
      setSelectedContactId(contact.id);
      setDisambiguationCandidates([]);
      setUnresolvedName(null);
      setErrorNotice(null);
      setOfficialHandoffUrl(null);

      const currentMsg = messageDraftRef.current.trim();
      if (triggerPrompt) {
        if (currentMsg) {
          promptConfirmationAloud(contact, currentMsg);
        } else {
          setStage('needs_message');
          setStatusNotice(`Recipient selected: ${contact.name}. Dictate or type your message.`);
          speakIfAllowed(`Recipient ${contact.name} selected, Sir. What message would you like to send?`);
        }
      }
    },
    [promptConfirmationAloud, speakIfAllowed]
  );

  // Cancel and discard draft immediately (Requirement #4: discard on cancel)
  const cancelDraft = useCallback(
    async (announce = true) => {
      const pendingJob = activeJobId;
      setMessageDraft('');
      setDisambiguationCandidates([]);
      setUnresolvedName(null);
      setOfficialHandoffUrl(null);
      setActiveJobId(null);
      setErrorNotice(null);
      setStage('cancelled');
      setStatusNotice('Message discarded. Draft cleared from memory.');

      if (pendingJob && sessionTokenRef.current) {
        await fetch(`/api/whatsapp-assistant/dispatch/${encodeURIComponent(pendingJob)}/cancel`, {
          method: 'POST',
          headers: { 'X-WA-Session-Token': sessionTokenRef.current },
        }).catch(() => {});
      }

      if (announce) {
        speakIfAllowed(
          langRef.current === 'hi'
            ? 'संदेश रद्द कर दिया गया है, सर।'
            : 'Message discarded, Sir.'
        );
      }
    },
    [activeJobId, speakIfAllowed]
  );

  // Explicit user confirmation to send (NEVER called automatically)
  const confirmSend = useCallback(async () => {
    const contact = contactsRef.current.find((c) => c.id === selectedContactIdRef.current) || null;
    const text = messageDraftRef.current.trim();
    const currentBridge = bridgeRef.current;

    setErrorNotice(null);

    if (!currentBridge.enabled || !currentBridge.permissionGranted) {
      const msg = 'WhatsApp connection is OFF. Please grant permission and turn WhatsApp connection ON first.';
      setErrorNotice(msg);
      speakIfAllowed('Sir, please turn on WhatsApp connection and grant permission before sending.');
      return;
    }

    if (!contact) {
      setStage('needs_contact');
      setErrorNotice('No recipient selected. Please choose a contact before confirming.');
      speakIfAllowed('Sir, please select a recipient contact first.');
      return;
    }

    if (!text) {
      setStage('needs_message');
      setErrorNotice('Message is empty. Please dictate or enter your message first.');
      speakIfAllowed('Sir, there is no message text to send.');
      return;
    }

    // Path A: Verified Android Companion is actively connected via live heartbeat
    if (currentBridge.companionConnected && sessionTokenRef.current) {
      try {
        const res = await fetch('/api/whatsapp-assistant/dispatch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-WA-Session-Token': sessionTokenRef.current,
          },
          body: JSON.stringify({
            recipientName: contact.name,
            recipientPhone: contact.phoneDigits,
            messageText: text,
            confirmedByUser: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.accepted) {
          throw new Error(data.error || 'Companion bridge rejected dispatch.');
        }

        const job: WhatsAppDispatchJob = data.job;
        setActiveJobId(job.id);
        setStage('dispatched_to_companion');
        setStatusNotice(
          `Confirmed & queued for Android companion (${currentBridge.companionDeviceName || 'Android Device'}). Awaiting official delivery status.`
        );
        speakIfAllowed(
          `Confirmed, Sir. Dispatched to your Android companion app for ${contact.name}. Awaiting delivery confirmation.`
        );
        return;
      } catch (err: any) {
        setErrorNotice(err?.message || 'Android companion dispatch failed.');
        setStage('failed');
        speakIfAllowed('Sir, the Android companion bridge reported an error while queuing your message.');
        return;
      }
    }

    // Path B: Official WhatsApp Click-to-Chat Handoff (Honest browser behavior — NEVER claims delivered!)
    const safeUrl = buildSafeWhatsAppUrl(contact.phoneDigits, text);
    if (!safeUrl) {
      setErrorNotice('Invalid recipient phone number format. Ensure country code digits are included.');
      return;
    }

    setOfficialHandoffUrl(safeUrl);
    setStage('handed_off_browser');
    setStatusNotice(
      `Confirmed. Click "Open in Official WhatsApp" below to launch WhatsApp pre-filled for ${contact.name}. Delivery is NOT claimed because browsers cannot verify sends inside WhatsApp.`
    );
    speakIfAllowed(
      `Confirmed, Sir. Because a web browser cannot send WhatsApp messages directly in the background, your message to ${contact.name} is ready for official WhatsApp handoff. Tap Open in Official WhatsApp to send it, or pair the Android companion app.`
    );
  }, [speakIfAllowed]);

  // Execute a structured WhatsApp voice command from /api/jarvis/chat or direct parser
  const handleWhatsAppCommand = useCallback(
    (cmd: WhatsAppCommand): string | null => {
      onOpenPanel();
      setErrorNotice(null);
      setOfficialHandoffUrl(null);

      if (cmd.action === 'open') {
        if (!bridgeRef.current.enabled) {
          setStatusNotice('WhatsApp Voice Assistant opened. Turn WhatsApp Connection ON to compose and hand off messages.');
          return 'WhatsApp Voice Message Assistant is open, Sir. Enable WhatsApp connection with your permission to begin.';
        }
        setStatusNotice('WhatsApp Voice Assistant ready. Say a contact name and message to compose.');
        return 'WhatsApp Voice Message Assistant is open and standing by, Sir.';
      }

      if (cmd.action === 'send_selected') {
        const currentSelected = contactsRef.current.find((c) => c.id === selectedContactIdRef.current) || null;
        const incomingText = (cmd.messageText || messageDraftRef.current || '').trim();

        if (!currentSelected) {
          setStage('needs_contact');
          if (incomingText) setMessageDraft(incomingText);
          setStatusNotice('No contact is currently selected. Please pick a recipient from your contacts.');
          return 'Sir, you have not selected a contact yet. Please select a recipient first—I will never guess a contact.';
        }

        if (!incomingText) {
          setStage('needs_message');
          setStatusNotice(`Selected contact: ${currentSelected.name}. Dictate or type the message to send.`);
          return `Sir, ${currentSelected.name} is selected. What message would you like to send?`;
        }

        setMessageDraft(incomingText);
        promptConfirmationAloud(currentSelected, incomingText);
        return null; // promptConfirmationAloud already speaks the exact preview + "Sir, should I send this message?"
      }

      if (cmd.action === 'compose') {
        const spokenName = (cmd.recipientName || '').trim();
        const incomingText = (cmd.messageText || '').trim();
        if (incomingText) {
          setMessageDraft(incomingText);
        } else {
          setMessageDraft('');
        }

        if (!spokenName) {
          setStage('needs_contact');
          setStatusNotice('Specify a contact name to compose your WhatsApp message.');
          return 'Who would you like to send a WhatsApp message to, Sir?';
        }

        const matches = matchContactsBySpokenName(contactsRef.current, spokenName);

        if (matches.length === 0) {
          setSelectedContactId(null);
          setDisambiguationCandidates([]);
          setUnresolvedName(spokenName);
          setStage('recipient_not_found');
          setStatusNotice(`No contact named "${spokenName}" found. Add their phone number below or select a contact.`);
          return `Sir, I could not find a contact named ${spokenName} in your directory. Please add their number or choose the right contact manually.`;
        }

        if (matches.length > 1) {
          setSelectedContactId(null);
          setDisambiguationCandidates(matches);
          setUnresolvedName(spokenName);
          setStage('needs_disambiguation');
          const optionsSpoken = matches
            .slice(0, 5)
            .map((m, idx) => `option ${idx + 1}, ${m.name}${m.label ? ` (${m.label})` : ''}`)
            .join('; ');
          setStatusNotice(
            `Multiple contacts match "${spokenName}". Select the exact recipient below—JARVIS never guesses.`
          );
          return `Sir, I found ${matches.length} contacts matching ${spokenName}: ${optionsSpoken}. Please tell me or click which contact you want.`;
        }

        // Exact single contact match
        const target = matches[0];
        setSelectedContactId(target.id);
        setDisambiguationCandidates([]);
        setUnresolvedName(null);

        if (incomingText) {
          promptConfirmationAloud(target, incomingText);
          return null; // promptConfirmationAloud already speaks the full preview + confirmation question
        }

        setStage('needs_message');
        setStatusNotice(`Contact recognized: ${target.name}. Speak or type your message.`);
        return `Contact ${target.name} recognized, Sir. What message would you like to send?`;
      }

      return null;
    },
    [onOpenPanel, promptConfirmationAloud]
  );

  // Intercept active voice follow-ups BEFORE hitting general chat/Firebase (so private message text stays transient!)
  const tryHandleVoiceTurn = useCallback(
    (rawTranscript: string): boolean => {
      const text = rawTranscript.trim();
      if (!text) return false;
      const lower = text.toLowerCase();
      const currentStage = stageRef.current;

      // 1. Active confirmation gate ("Sir, should I send this message?")
      if (currentStage === 'awaiting_confirmation') {
        const isCancel =
          /\b(cancel|discard|no|nope|stop|abort|don'?t send|do not send|never mind)\b/i.test(lower) ||
          /(मत भेजो|नहीं|रद्द|कैंसल|nahi|mat bhejo)/i.test(lower);
        if (isCancel) {
          void cancelDraft(true);
          return true;
        }

        const isConfirm =
          /\b(yes|yeah|yep|confirm|confirm send|send|send it|send now|go ahead|proceed|affirmative)\b/i.test(lower) ||
          /(हां|हाँ|भेज दो|कर दो|haan|bhej do)/i.test(lower);
        if (isConfirm) {
          void confirmSend();
          return true;
        }

        // Unclear answer during confirmation -> NEVER guess or send!
        speakIfAllowed('Sir, please say confirm send to proceed, or say cancel to discard the message.');
        return true;
      }

      // 2. Active contact disambiguation ("multiple contacts have similar names")
      if (currentStage === 'needs_disambiguation' && disambiguationRef.current.length > 1) {
        if (/\b(cancel|discard|stop|abort)\b/i.test(lower) || /(रद्द|कैंसल|mat bhejo)/i.test(lower)) {
          void cancelDraft(true);
          return true;
        }

        const candidates = disambiguationRef.current;
        // Ordinal match ("first", "1", "option 2", "second", "pehla", "doosra")
        const ordinalMap: Array<{ re: RegExp; idx: number }> = [
          { re: /\b(1|first|one|option 1|number 1|pehla|पहला)\b/i, idx: 0 },
          { re: /\b(2|second|two|option 2|number 2|doosra|dusra|दूसरा)\b/i, idx: 1 },
          { re: /\b(3|third|three|option 3|number 3|teesra|तीसरा)\b/i, idx: 2 },
          { re: /\b(4|fourth|four|option 4|number 4|chautha|चौथा)\b/i, idx: 3 },
          { re: /\b(5|fifth|five|option 5|number 5)\b/i, idx: 4 },
        ];

        for (const item of ordinalMap) {
          if (item.re.test(lower) && candidates[item.idx]) {
            selectContact(candidates[item.idx], true);
            return true;
          }
        }

        // Name match within candidates
        const narrowed = matchContactsBySpokenName(candidates, text);
        if (narrowed.length === 1) {
          selectContact(narrowed[0], true);
          return true;
        }

        speakIfAllowed('Sir, I could not uniquely identify which contact you meant. Please click the contact or state their full name.');
        return true;
      }

      // 3. Active message dictation after contact was recognized
      if (currentStage === 'needs_message' && selectedContactIdRef.current) {
        if (/\b(cancel|discard|stop|abort)\b/i.test(lower) || /(रद्द|कैंसल|मत भेजो)/i.test(lower)) {
          void cancelDraft(true);
          return true;
        }

        const target = contactsRef.current.find((c) => c.id === selectedContactIdRef.current);
        if (target) {
          const cleaned = text.replace(/^(say|message|text|tell them|that)\s+/i, '').trim() || text;
          setMessageDraft(cleaned);
          promptConfirmationAloud(target, cleaned);
          return true;
        }
      }

      // 4. Direct deterministic client-side WhatsApp voice commands (works instantaneously & keeps private message text off Gemini/Firebase!)
      // a) "Hey JARVIS, open WhatsApp"
      if (/^(?:hey\s+jarvis[,\s]+|jarvis[,\s]+)?(?:open|launch|show)\s+whatsapp\.?$/i.test(text) || /^व्हाट्सएप\s*खोलो/i.test(text)) {
        const spoken = handleWhatsAppCommand({ action: 'open' });
        if (spoken) speakIfAllowed(spoken);
        return true;
      }

      // b) "Send this message to my selected contact" / "Send [msg] to my selected contact"
      const selectedMatch = text.match(
        /^(?:hey\s+jarvis[,\s]+|jarvis[,\s]+)?send\s+(?:this\s+message|(.+?))\s+to\s+(?:my\s+)?selected\s+contact\.?$/i
      );
      if (selectedMatch) {
        const inlineMsg = selectedMatch[1]?.trim() || null;
        const spoken = handleWhatsAppCommand({
          action: 'send_selected',
          messageText: inlineMsg,
        });
        if (spoken) speakIfAllowed(spoken);
        return true;
      }

      // c) "Send a WhatsApp message to <Name> saying <Message>" OR "Send a WhatsApp message to <Name>"
      const sendToMatch = text.match(
        /^(?:hey\s+jarvis[,\s]+|jarvis[,\s]+)?(?:send\s+(?:a\s+)?whatsapp\s+message|whatsapp\s+message|message\s+on\s+whatsapp)\s+to\s+([a-zA-Z\u0900-\u097F0-9\s.'-]+?)(?:\s+(?:saying|that|:)\s+(.+))?\.?$/i
      );
      if (sendToMatch) {
        const recipient = sendToMatch[1]?.trim() || null;
        const msg = sendToMatch[2]?.trim() || null;
        const spoken = handleWhatsAppCommand({
          action: 'compose',
          recipientName: recipient,
          messageText: msg,
        });
        if (spoken) speakIfAllowed(spoken);
        return true;
      }

      // d) "Tell <Name> that <Message>" (when user is explicitly addressing a contact with a message)
      const tellMatch = text.match(
        /^(?:hey\s+jarvis[,\s]+|jarvis[,\s]+)?tell\s+([a-zA-Z\u0900-\u097F][a-zA-Z\u0900-\u097F\s.'-]{0,36}?)\s+(?:on\s+whatsapp\s+)?that\s+(.+)\.?$/i
      );
      if (tellMatch) {
        const recipient = tellMatch[1]?.trim() || '';
        const msg = tellMatch[2]?.trim() || '';
        // Guard against "tell me that..." general assistant questions
        if (recipient && !/^(me|us|everyone|yourself)$/i.test(recipient) && msg) {
          const spoken = handleWhatsAppCommand({
            action: 'compose',
            recipientName: recipient,
            messageText: msg,
          });
          if (spoken) speakIfAllowed(spoken);
          return true;
        }
      }

      return false;
    },
    [cancelDraft, confirmSend, handleWhatsAppCommand, promptConfirmationAloud, selectContact, speakIfAllowed]
  );

  // Manual composer update -> prepare preview & ask confirmation aloud when user clicks "Preview & Read Aloud"
  const preparePreviewFromComposer = useCallback(() => {
    const contact = contactsRef.current.find((c) => c.id === selectedContactIdRef.current) || null;
    const text = messageDraftRef.current.trim();
    if (!contact) {
      setErrorNotice('Select a recipient contact first.');
      return;
    }
    if (!text) {
      setErrorNotice('Enter or dictate a message first.');
      return;
    }
    promptConfirmationAloud(contact, text);
  }, [promptConfirmationAloud]);

  // Clean shutdown when Master Power turns OFF
  const shutdownWhatsAppAssistant = useCallback(() => {
    if (bridgeRef.current.enabled && sessionTokenRef.current) {
      void fetch('/api/whatsapp-assistant/session/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WA-Session-Token': sessionTokenRef.current,
        },
        body: JSON.stringify({ enabled: false, permissionGranted: false }),
      }).catch(() => {});
    }
    setBridge({
      enabled: false,
      permissionGranted: false,
      companionConnected: false,
      companionDeviceName: null,
      companionKey: null,
      lastHeartbeatMs: null,
      recentJobs: [],
    });
    setMessageDraft('');
    setOfficialHandoffUrl(null);
    setActiveJobId(null);
    setDisambiguationCandidates([]);
    setUnresolvedName(null);
    setStage('idle');
  }, []);

  return {
    contacts,
    selectedContact,
    selectedContactId,
    disambiguationCandidates,
    unresolvedName,
    messageDraft,
    setMessageDraft,
    stage,
    statusNotice,
    errorNotice,
    officialHandoffUrl,
    activeJobId,
    bridge,
    bridgeBusy,
    addContact,
    removeContact,
    importDeviceContacts,
    selectContact,
    toggleConnection,
    preparePreviewFromComposer,
    confirmSend,
    cancelDraft,
    handleWhatsAppCommand,
    tryHandleVoiceTurn,
    shutdownWhatsAppAssistant,
  };
}
