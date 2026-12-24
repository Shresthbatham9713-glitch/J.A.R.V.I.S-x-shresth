import { useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  onAuthStateChanged,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  handleFirestoreError,
  OperationType,
  User,
} from '../lib/firebase';
import {
  ChatMessage,
  ConversationSummary,
  Language,
  SaveStatus,
  UserMemoryItem,
} from '../types/jarvis';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function timestampToMs(ts: any): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export function useChatPersistence() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [persistedMessages, setPersistedMessages] = useState<ChatMessage[]>([]);
  const [memories, setMemories] = useState<UserMemoryItem[]>([]);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);

  // Track pending failed writes for safe idempotent retry without duplicates
  const pendingRetryRef = useRef<Array<() => Promise<void>>>([]);
  const activeConversationIdRef = useRef<string | null>(activeConversationId);
  activeConversationIdRef.current = activeConversationId;

  // Listen to Firebase Auth state & upsert private user profile on sign-in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && firebaseUser.emailVerified) {
        const profilePath = `users/${firebaseUser.uid}`;
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const profilePayload: Record<string, any> = {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || 'Shresth Sir').slice(0, 120),
            email: (firebaseUser.email || 'user@example.com').slice(0, 254),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.photoURL) {
            profilePayload.photoURL = firebaseUser.photoURL.slice(0, 512);
          }

          // Create or update profile cleanly respecting immutable createdAt
          try {
            await updateDoc(userRef, {
              displayName: profilePayload.displayName,
              email: profilePayload.email,
              ...(profilePayload.photoURL ? { photoURL: profilePayload.photoURL } : {}),
              updatedAt: serverTimestamp(),
            });
          } catch {
            await setDoc(userRef, profilePayload);
          }
        } catch (err) {
          console.warn('User profile sync notice:', err);
        }
      } else if (!firebaseUser) {
        setConversations([]);
        setActiveConversationId(null);
        setPersistedMessages([]);
        setMemories([]);
        setSaveStatus('idle');
      }
    });

    return () => unsub();
  }, []);

  // Subscribe to user's conversations in real time (only when authenticated)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const convPath = `users/${user.uid}/conversations`;
    const q = query(collection(db, convPath), orderBy('updatedAt', 'desc'), limit(100));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ConversationSummary[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            title: data.title || 'New Conversation',
            language: data.language === 'hi' ? 'hi' : 'en',
            lastMessagePreview: data.lastMessagePreview || '',
            messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setConversations(list);

        // Auto-select most recent conversation if none selected yet
        if (!activeConversationIdRef.current && list.length > 0) {
          setActiveConversationId(list[0].id);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, convPath);
        } catch (wrapped: any) {
          setSaveError(wrapped.message);
        }
      }
    );

    return () => unsub();
  }, [authReady, user]);

  // Subscribe to messages of the active conversation
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeConversationId) {
      setPersistedMessages([]);
      return;
    }

    setLoadingMessages(true);
    const msgPath = `users/${user.uid}/conversations/${activeConversationId}/messages`;
    const q = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(500));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const msgs: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role === 'user' ? 'user' : 'assistant',
            text: data.text || '',
            timestamp: data.timestampLabel || '',
            language: data.language === 'hi' ? 'hi' : 'en',
            youtubeAction: data.youtubeAction || null,
            tvAction: data.tvAction || null,
            saveStatus: 'saved',
          };
        });
        setPersistedMessages(msgs);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        try {
          handleFirestoreError(err, OperationType.LIST, msgPath);
        } catch (wrapped: any) {
          setSaveError(wrapped.message);
        }
      }
    );

    return () => unsub();
  }, [authReady, user, activeConversationId]);

  // Subscribe to user's saved AI memories
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const memPath = `users/${user.uid}/memories`;
    const q = query(collection(db, memPath), orderBy('updatedAt', 'desc'), limit(50));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: UserMemoryItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            fact: data.fact || '',
            category: data.category || 'general',
            sourceConversationId: data.sourceConversationId || '',
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setMemories(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, memPath);
        } catch (wrapped: any) {
          setSaveError(wrapped.message);
        }
      }
    );

    return () => unsub();
  }, [authReady, user]);

  // Sign in / Sign out
  const signIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in was cancelled or failed.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOutGoogleAccount();
  }, []);

  // Create a brand-new conversation (never overwrites or deletes existing conversations)
  const createNewConversation = useCallback(
    async (language: Language, initialTitle = 'New Tactical Session'): Promise<string | null> => {
      if (!user || !user.emailVerified) return null;
      const conversationId = generateId('conv');
      const convPath = `users/${user.uid}/conversations/${conversationId}`;
      const convRef = doc(db, convPath);

      setSaveStatus('saving');
      setSaveError(null);
      try {
        await setDoc(convRef, {
          id: conversationId,
          userId: user.uid,
          title: initialTitle.slice(0, 140),
          language,
          lastMessagePreview: '',
          messageCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setActiveConversationId(conversationId);
        activeConversationIdRef.current = conversationId;
        setSaveStatus('saved');
        return conversationId;
      } catch (err) {
        setSaveStatus('error');
        setSaveError('Failed to create conversation. Check connection.');
        handleFirestoreError(err, OperationType.CREATE, convPath);
      }
    },
    [user]
  );

  // Persist a single message with automatic retry (idempotent by deterministic messageId)
  const saveMessageToConversation = useCallback(
    async (params: {
      conversationId: string;
      message: ChatMessage;
      newMessageCount: number;
      autoTitle?: string | null;
    }): Promise<boolean> => {
      if (!user || !user.emailVerified) return false;

      const { conversationId, message, newMessageCount, autoTitle } = params;
      const safeMsgId = sanitizeId(message.id);
      const msgPath = `users/${user.uid}/conversations/${conversationId}/messages/${safeMsgId}`;
      const convPath = `users/${user.uid}/conversations/${conversationId}`;

      const executeWrite = async () => {
        setSaveStatus('saving');
        setSaveError(null);

        const msgPayload: Record<string, any> = {
          id: safeMsgId,
          conversationId,
          userId: user.uid,
          role: message.role,
          text: message.text.slice(0, 12000),
          timestampLabel: (message.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })).slice(0, 40),
          language: message.language === 'hi' ? 'hi' : 'en',
          createdAt: serverTimestamp(),
        };
        if (message.youtubeAction) {
          msgPayload.youtubeAction = String(message.youtubeAction).slice(0, 64);
        }
        if (message.tvAction) {
          msgPayload.tvAction = String(message.tvAction).slice(0, 64);
        }

        // Idempotent write (same messageId guarantees zero duplicates on retry)
        await setDoc(doc(db, msgPath), msgPayload);

        const convUpdate: Record<string, any> = {
          lastMessagePreview: message.text.replace(/\s+/g, ' ').trim().slice(0, 220),
          messageCount: Math.max(0, Math.min(100000, newMessageCount)),
          language: message.language === 'hi' ? 'hi' : 'en',
          updatedAt: serverTimestamp(),
        };
        if (autoTitle && autoTitle.trim()) {
          convUpdate.title = autoTitle.trim().slice(0, 140);
        }

        await updateDoc(doc(db, convPath), convUpdate);
        setSaveStatus('saved');
      };

      // Exponential backoff retry (up to 3 attempts) for transient network glitches
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await executeWrite();
          return true;
        } catch (err: any) {
          lastErr = err;
          if (err?.code === 'permission-denied') {
            setSaveStatus('error');
            setSaveError('Database permission denied.');
            handleFirestoreError(err, OperationType.CREATE, msgPath);
          }
          await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
        }
      }

      // Queue for manual or online-reconnect retry without creating duplicates
      pendingRetryRef.current.push(executeWrite);
      setSaveStatus('error');
      setSaveError('Network issue: message not yet confirmed saved. Click Retry.');
      console.warn('Firestore save deferred for retry:', lastErr);
      return false;
    },
    [user]
  );

  const retryPendingSaves = useCallback(async () => {
    if (pendingRetryRef.current.length === 0) return;
    const tasks = [...pendingRetryRef.current];
    pendingRetryRef.current = [];
    for (const task of tasks) {
      try {
        await task();
      } catch {
        pendingRetryRef.current.push(task);
        setSaveStatus('error');
        return;
      }
    }
    setSaveStatus('saved');
    setSaveError(null);
  }, []);

  // Auto-retry queued writes when browser comes back online
  useEffect(() => {
    const handleOnline = () => {
      void retryPendingSaves();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [retryPendingSaves]);

  // Rename conversation
  const renameConversation = useCallback(
    async (conversationId: string, newTitle: string) => {
      if (!user || !user.emailVerified) return;
      const trimmed = newTitle.trim().slice(0, 140);
      if (!trimmed) return;
      const convPath = `users/${user.uid}/conversations/${conversationId}`;
      try {
        setSaveStatus('saving');
        await updateDoc(doc(db, convPath), {
          title: trimmed,
          updatedAt: serverTimestamp(),
        });
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        handleFirestoreError(err, OperationType.UPDATE, convPath);
      }
    },
    [user]
  );

  // Delete a single conversation and its messages subcollection
  const deleteConversation = useCallback(
    async (conversationId: string) => {
      if (!user || !user.emailVerified) return;
      const convPath = `users/${user.uid}/conversations/${conversationId}`;
      const msgColPath = `${convPath}/messages`;
      try {
        setSaveStatus('saving');
        const msgSnap = await getDocs(collection(db, msgColPath));
        const batch = writeBatch(db);
        msgSnap.docs.forEach((m) => batch.delete(m.ref));
        batch.delete(doc(db, convPath));
        await batch.commit();

        if (activeConversationIdRef.current === conversationId) {
          const remaining = conversations.filter((c) => c.id !== conversationId);
          setActiveConversationId(remaining[0]?.id || null);
        }
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        handleFirestoreError(err, OperationType.DELETE, convPath);
      }
    },
    [user, conversations]
  );

  // Clear ALL conversations for the signed-in user (called ONLY after explicit confirmation)
  const clearAllConversations = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    const basePath = `users/${user.uid}/conversations`;
    try {
      setSaveStatus('saving');
      const convSnap = await getDocs(collection(db, basePath));
      for (const convDoc of convSnap.docs) {
        const msgSnap = await getDocs(collection(db, `${basePath}/${convDoc.id}/messages`));
        const batch = writeBatch(db);
        msgSnap.docs.forEach((m) => batch.delete(m.ref));
        batch.delete(convDoc.ref);
        await batch.commit();
      }
      setActiveConversationId(null);
      setPersistedMessages([]);
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      handleFirestoreError(err, OperationType.DELETE, basePath);
    }
  }, [user]);

  // Save a verified user memory/preference across conversations
  const saveUserMemory = useCallback(
    async (
      fact: string,
      category: 'preference' | 'profile' | 'project' | 'general',
      sourceConversationId: string
    ) => {
      if (!user || !user.emailVerified) return;
      const cleanFact = fact.trim().slice(0, 500);
      if (cleanFact.length < 2) return;

      // Avoid duplicate memory entries
      const alreadyExists = memories.some(
        (m) => m.fact.toLowerCase() === cleanFact.toLowerCase()
      );
      if (alreadyExists) return;

      const memoryId = generateId('mem');
      const memPath = `users/${user.uid}/memories/${memoryId}`;
      try {
        await setDoc(doc(db, memPath), {
          id: memoryId,
          userId: user.uid,
          fact: cleanFact,
          category,
          sourceConversationId: sanitizeId(sourceConversationId || 'general'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Memory persistence notice:', err);
      }
    },
    [user, memories]
  );

  // Delete a specific saved memory
  const deleteUserMemory = useCallback(
    async (memoryId: string) => {
      if (!user || !user.emailVerified) return;
      const memPath = `users/${user.uid}/memories/${memoryId}`;
      try {
        await deleteDoc(doc(db, memPath));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, memPath);
      }
    },
    [user]
  );

  // Export all or current conversations as JSON
  const exportChatHistory = useCallback(
    async (format: 'json' | 'markdown' = 'json') => {
      if (!user || !user.emailVerified) return;
      const basePath = `users/${user.uid}/conversations`;
      const exported: Array<{ conversation: ConversationSummary; messages: ChatMessage[] }> = [];

      for (const conv of conversations) {
        const msgSnap = await getDocs(
          query(collection(db, `${basePath}/${conv.id}/messages`), orderBy('createdAt', 'asc'))
        );
        const msgs: ChatMessage[] = msgSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role === 'user' ? 'user' : 'assistant',
            text: data.text || '',
            timestamp: data.timestampLabel || '',
            language: data.language === 'hi' ? 'hi' : 'en',
          };
        });
        exported.push({ conversation: conv, messages: msgs });
      }

      let content = '';
      let mime = 'application/json';
      let ext = 'json';

      if (format === 'markdown') {
        mime = 'text/markdown';
        ext = 'md';
        content = `# J.A.R.V.I.S-x-shresth Chat Archive\nExported: ${new Date().toISOString()}\nAccount: ${user.email}\n\n`;
        for (const item of exported) {
          content += `## ${item.conversation.title}\nDate: ${new Date(item.conversation.createdAtMs).toLocaleString()}\n\n`;
          for (const m of item.messages) {
            content += `**${m.role === 'user' ? 'User' : 'J.A.R.V.I.S'}** (${m.timestamp}):\n${m.text}\n\n`;
          }
          content += `---\n\n`;
        }
      } else {
        content = JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            project: 'J.A.R.V.I.S-x-shresth',
            conversations: exported,
            memories: memories.map((m) => ({ fact: m.fact, category: m.category })),
          },
          null,
          2
        );
      }

      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jarvis-chat-history-${new Date().toISOString().slice(0, 10)}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [user, conversations, memories]
  );

  return {
    user,
    authReady,
    authLoading,
    authError,
    signIn,
    signOutUser,
    conversations,
    activeConversationId,
    setActiveConversationId,
    persistedMessages,
    loadingMessages,
    memories,
    saveStatus,
    saveError,
    createNewConversation,
    saveMessageToConversation,
    retryPendingSaves,
    renameConversation,
    deleteConversation,
    clearAllConversations,
    saveUserMemory,
    deleteUserMemory,
    exportChatHistory,
  };
}
