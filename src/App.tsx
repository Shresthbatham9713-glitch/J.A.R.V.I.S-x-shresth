/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Language, ChatMessage, RedProtocolModuleId } from './types/jarvis';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { useSmartTv } from './hooks/useSmartTv';
import { useChatPersistence } from './hooks/useChatPersistence';
import { useWhatsAppAssistant } from './hooks/useWhatsAppAssistant';
import { clearGmailAccessToken } from './lib/firebase';
import { HeaderHUD } from './components/HeaderHUD';
import { ArcReactor } from './components/ArcReactor';
import { TelemetryLeft } from './components/TelemetryLeft';
import { YouTubePlayerPanel, YouTubePlayerRef } from './components/YouTubePlayerPanel';
import { SmartTvPanel } from './components/SmartTvPanel';
import { WhatsAppAssistantPanel } from './components/WhatsAppAssistantPanel';
import { ChatTerminal } from './components/ChatTerminal';
import { ChatHistoryDrawer } from './components/ChatHistoryDrawer';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { AboutProjectModal } from './components/AboutProjectModal';
import { PresentationModeOverlay } from './components/PresentationModeOverlay';
import { BootloaderLoadingScreen } from './components/BootloaderLoadingScreen';
import { RedProtocolAuthScreen } from './components/RedProtocolAuthScreen';
import { RedProtocolWorkspace } from './components/RedProtocolWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JarvisArcadeCenter } from './arcade/JarvisArcadeCenter';
import { useArcadeStats } from './arcade/useArcadeStats';
import { parseArcadeVoiceCommand } from './arcade/arcadeVoiceCommands';
import { ArcadeGameId } from './arcade/types';
import {
  ShieldAlert,
  Sparkles,
  Youtube,
  MessageSquare,
  MessageCircle,
  Activity,
  Tv,
  Volume2,
  Power,
  Cloud,
} from 'lucide-react';

// Dynamic, authentic Tony Stark JARVIS greeting generator for Sir / Shresth Sir
export function getTimeOfDayGreeting(lang: Language): { text: string; salutation: string; timeLabel: string } {
  const hour = new Date().getHours();
  const seed = Math.floor(new Date().getMinutes() / 15) % 2;

  if (lang === 'hi') {
    if (hour >= 4 && hour < 12) {
      const variants = [
        'सुप्रभात, श्रेष्ठ सर। जार्विस मार्क VII पूर्णतः ऑनलाइन है। कोर आर्क रिएक्टर 99.4% दक्षता पर है और सभी प्रणालियाँ आपके आदेश के लिए तैयार हैं।',
        'सुप्रभात, सर। जार्विस तैयार है। स्मार्ट टीवी और यूट्यूब प्रणालियाँ आपके आदेश की प्रतीक्षा कर रही हैं। आदेश दीजिए, सर।',
      ];
      return { salutation: 'सुप्रभात, श्रेष्ठ सर', timeLabel: 'सुबह (Morning)', text: variants[seed] };
    } else if (hour >= 12 && hour < 17) {
      const variants = [
        'नमस्कार, श्रेष्ठ सर। जार्विस मार्क VII ऑनलाइन है। सभी प्रणालियाँ सुचारू रूप से कार्य कर रही हैं, सर।',
        'नमस्कार, सर। जार्विस आपकी सेवा में हाज़िर है। सभी न्यूरल लिंक्स सामान्य स्थिति में हैं। आज्ञा दीजिए, सर।',
      ];
      return { salutation: 'नमस्कार, श्रेष्ठ सर', timeLabel: 'दोपहर (Afternoon)', text: variants[seed] };
    } else if (hour >= 17 && hour < 22) {
      const variants = [
        'शुभ संध्या, श्रेष्ठ सर। जार्विस मार्क VII ऑनलाइन है और आपकी सेवा के लिए तत्पर है। सभी प्रणालियाँ सामान्य हैं, सर।',
        'शुभ संध्या, सर। कोर आर्क रिएक्टर स्थिर है। स्मार्ट टीवी और यूट्यूब होलो-डेक आपके निर्देश के लिए तैयार हैं।',
      ];
      return { salutation: 'शुभ संध्या, श्रेष्ठ सर', timeLabel: 'शाम (Evening)', text: variants[seed] };
    } else {
      const variants = [
        'शुभ संध्या, श्रेष्ठ सर। लेट-नाइट सुरक्षा और मॉनिटरिंग प्रणालियाँ सक्रिय हैं। सब कुछ सुचारू रूप से चल रहा है, सर।',
        'शुभ रात्रि, सर। जार्विस मार्क VII स्टैंडबाय पर है। आपकी सेवा में सदैव तत्पर।',
      ];
      return { salutation: 'शुभ रात्रि, श्रेष्ठ सर', timeLabel: 'रात (Night)', text: variants[seed] };
    }
  } else {
    if (hour >= 4 && hour < 12) {
      const variants = [
        'Good morning, Sir. J.A.R.V.I.S. is online and all systems are operating at peak efficiency. Ready for your directives.',
        'Good morning, Sir. Core Arc Reactor is nominal. Smart TV link and YouTube Holo-Deck standing by at your service.',
      ];
      return { salutation: 'Good morning, Sir', timeLabel: 'Morning Protocol', text: variants[seed] };
    } else if (hour >= 12 && hour < 17) {
      const variants = [
        'Good afternoon, Sir. Mark VII telemetry confirms all protocols are functioning optimally. Ready when you are.',
        'Good afternoon, Sir. All systems are online and running smoothly, Sir. Standing by for voice or tactical directives.',
      ];
      return { salutation: 'Good afternoon, Sir', timeLabel: 'Afternoon Protocol', text: variants[seed] };
    } else if (hour >= 17 && hour < 22) {
      const variants = [
        'Good evening, Sir. J.A.R.V.I.S. is online and ready to assist you. All systems are nominal.',
        'Good evening, Sir. Core Arc Reactor at 99.4% efficiency. Smart TV wireless link and YouTube Holo-Deck standing by at your service.',
      ];
      return { salutation: 'Good evening, Sir', timeLabel: 'Evening Protocol', text: variants[seed] };
    } else {
      const variants = [
        'Good evening, Sir. J.A.R.V.I.S. Mark VII on duty. Late night protocols are active and everything is running smoothly, Sir.',
        'Good evening, Sir. Core systems are quiet and nominal. Standing by at your service, Sir.',
      ];
      return { salutation: 'Good evening, Sir', timeLabel: 'Night Protocol', text: variants[seed] };
    }
  }
}

function JarvisAppCore() {
  const [language, setLanguage] = useState<Language>('en');
  const [isVoiceMuted, setIsVoiceMuted] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'youtube' | 'tv' | 'whatsapp' | 'telemetry'>('chat');
  const [desktopRightTab, setDesktopRightTab] = useState<'youtube' | 'tv' | 'whatsapp'>('youtube');
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState<boolean>(false);
  const [isAboutOpen, setIsAboutOpen] = useState<boolean>(false);
  const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState<boolean>(false);
  const [isBootloading, setIsBootloading] = useState<boolean>(true);
  const [isPowerOn, setIsPowerOn] = useState<boolean>(true);

  // Separate RED PROTOCOL State (PIN Auth screen ALWAYS precedes active Red Workspace)
  const [redModeStage, setRedModeStage] = useState<'blue' | 'auth' | 'active'>('blue');
  const [redToken, setRedToken] = useState<string | null>(null);
  const [redIdleTimeoutMinutes, setRedIdleTimeoutMinutes] = useState<number>(15);
  const [redActiveModule, setRedActiveModule] = useState<RedProtocolModuleId>('code_analysis');
  const [redPendingPrompt, setRedPendingPrompt] = useState<string | null>(null);

  // Built-in JARVIS X ARCADE state (localStorage-persisted single-player scores)
  const [isArcadeOpen, setIsArcadeOpen] = useState<boolean>(false);
  const [activeArcadeGame, setActiveArcadeGame] = useState<ArcadeGameId | null>(null);
  const [isArcadeScoresOpen, setIsArcadeScoresOpen] = useState<boolean>(false);
  const arcade = useArcadeStats();
  const arcadeScoreSummaryRef = useRef(arcade.getSpokenScoreSummary);
  arcadeScoreSummaryRef.current = arcade.getSpokenScoreSummary;

  // Local fallback chat state when not yet signed in with Google (seamless upgrade once signed in)
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(() => {
    const greeting = getTimeOfDayGreeting('en');
    return [
      {
        id: 'welcome-1',
        role: 'assistant',
        text: greeting.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: 'en',
      },
    ];
  });

  // Permanent Firebase Firestore Chat History & AI Memory
  const {
    user,
    authLoading,
    authError,
    signIn,
    signOutUser,
    conversations,
    activeConversationId,
    setActiveConversationId,
    persistedMessages,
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
  } = useChatPersistence();

  // Merge cloud persisted messages when signed in + active conversation selected
  const isCloudSignedIn = Boolean(user && user.emailVerified);
  const displayedMessages = isCloudSignedIn && activeConversationId ? persistedMessages : localMessages;
  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;

  const youtubePlayerRef = useRef<YouTubePlayerRef | null>(null);
  const hasGreetedRef = useRef<boolean>(false);
  const lastRedActivityRef = useRef<number>(Date.now());

  const displayedMessagesRef = useRef(displayedMessages);
  displayedMessagesRef.current = displayedMessages;

  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;

  const isCloudSignedInRef = useRef(isCloudSignedIn);
  isCloudSignedInRef.current = isCloudSignedIn;

  const memoriesRef = useRef(memories);
  memoriesRef.current = memories;

  const redModeStageRef = useRef(redModeStage);
  redModeStageRef.current = redModeStage;

  const redTokenRef = useRef(redToken);
  redTokenRef.current = redToken;

  // Memoized notification callback for Smart TV subsystem
  const handleTvNotify = useCallback(
    (notification: string) => {
      if (notification) {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setLocalMessages((prev) => [
          ...prev,
          {
            id: `tv-notify-${Date.now()}`,
            role: 'assistant',
            text: `[Smart TV Subsystem] ${notification}`,
            timestamp: time,
            language,
          },
        ]);
      }
    },
    [language]
  );

  // Hook for Smart TV Wireless Connectivity & Media Control
  const {
    tvState,
    connectSmartTv,
    probeAndConnectXiaomiTv,
    connectGoogleCast,
    connectBluetooth,
    connectPresentation,
    initiateManualIpPairing,
    confirmManualPairing,
    cancelPairing,
    disconnectTv,
    castVideoToTv,
    playTv,
    pauseTv,
    stopTv,
    setTvVolume,
    volumeUpTv,
    volumeDownTv,
    toggleMuteTv,
    triggerQuickScene,
    runSelfDiagnostics,
    clearDiagnosticLogs,
  } = useSmartTv(handleTvNotify);

  const tvStateRef = useRef(tvState);
  tvStateRef.current = tvState;

  const isVoiceMutedRef = useRef(isVoiceMuted);
  isVoiceMutedRef.current = isVoiceMuted;

  const languageRef = useRef(language);
  languageRef.current = language;

  const mobileTabRef = useRef(mobileTab);
  mobileTabRef.current = mobileTab;

  const speakTextRef = useRef<(text: string, lang?: Language) => void>(() => {});
  const stopSpeakingRef = useRef<() => void>(() => {});
  const stopListeningRef = useRef<() => void>(() => {});

  // Voice-Controlled WhatsApp Message Assistant (strictly transient drafts; never auto-sends)
  const openWhatsAppPanel = useCallback(() => {
    setDesktopRightTab('whatsapp');
    setMobileTab('whatsapp');
  }, []);

  const speakViaRef = useCallback((text: string, lang?: Language) => {
    speakTextRef.current(text, lang || languageRef.current);
  }, []);

  const whatsappAssistant = useWhatsAppAssistant({
    language,
    isVoiceMuted,
    onSpeak: speakViaRef,
    onOpenPanel: openWhatsAppPanel,
  });

  const whatsappTryVoiceRef = useRef(whatsappAssistant.tryHandleVoiceTurn);
  whatsappTryVoiceRef.current = whatsappAssistant.tryHandleVoiceTurn;
  const whatsappHandleCmdRef = useRef(whatsappAssistant.handleWhatsAppCommand);
  whatsappHandleCmdRef.current = whatsappAssistant.handleWhatsAppCommand;
  const whatsappShutdownRef = useRef(whatsappAssistant.shutdownWhatsAppAssistant);
  whatsappShutdownRef.current = whatsappAssistant.shutdownWhatsAppAssistant;

  // Clean Exit from Red Protocol (revokes backend token, clears Gmail token, halts WhatsApp listener)
  const exitRedProtocol = useCallback(async (announce = true) => {
    const token = redTokenRef.current;
    clearGmailAccessToken();
    setRedToken(null);
    setRedModeStage('blue');
    if (token) {
      await fetch('/api/red-protocol/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    if (announce && !isVoiceMutedRef.current) {
      speakTextRef.current('Red Protocol disengaged, Sir. Restoring standard Stark Blue HUD.', languageRef.current);
    }
  }, []);

  // Open Red Protocol — ALWAYS opens the PIN authentication screen first
  const requestOpenRedProtocol = useCallback(
    (targetModule?: RedProtocolModuleId, prompt?: string | null) => {
      if (targetModule) setRedActiveModule(targetModule);
      if (prompt) setRedPendingPrompt(prompt);

      if (redModeStageRef.current === 'active' && redTokenRef.current) {
        return;
      }
      setRedModeStage('auth');
    },
    []
  );

  // Idle Auto-Lock monitor while Red Protocol is active
  useEffect(() => {
    if (redModeStage !== 'active' || !redToken) return;

    lastRedActivityRef.current = Date.now();
    const markActivity = () => {
      lastRedActivityRef.current = Date.now();
    };

    window.addEventListener('mousemove', markActivity);
    window.addEventListener('keydown', markActivity);
    window.addEventListener('click', markActivity);
    window.addEventListener('touchstart', markActivity);

    const idleCheck = setInterval(() => {
      const idleMs = Date.now() - lastRedActivityRef.current;
      if (idleMs >= redIdleTimeoutMinutes * 60 * 1000) {
        void exitRedProtocol(false);
        if (!isVoiceMutedRef.current) {
          speakTextRef.current(
            'Red Protocol auto-locked due to inactivity, Sir. Returning to Blue Mode.',
            languageRef.current
          );
        }
      }
    }, 15_000);

    return () => {
      clearInterval(idleCheck);
      window.removeEventListener('mousemove', markActivity);
      window.removeEventListener('keydown', markActivity);
      window.removeEventListener('click', markActivity);
      window.removeEventListener('touchstart', markActivity);
    };
  }, [redModeStage, redToken, redIdleTimeoutMinutes, exitRedProtocol]);

  // Master Power ON/OFF toggle (works identically from Blue Mode and Red Protocol)
  const handleMasterPowerOff = useCallback(() => {
    stopSpeakingRef.current();
    stopListeningRef.current();
    whatsappShutdownRef.current();
    if (redModeStageRef.current !== 'blue') {
      void exitRedProtocol(false);
    }
    setIsPowerOn(false);
  }, [exitRedProtocol]);

  const handleMasterPowerOn = useCallback(() => {
    setIsPowerOn(true);
    if (!isVoiceMutedRef.current) {
      const g = getTimeOfDayGreeting(languageRef.current);
      setTimeout(() => {
        speakTextRef.current(g.text, languageRef.current);
      }, 300);
    }
  }, []);

  // Start a brand-new conversation (NEVER overwrites or deletes previous conversations)
  const handleStartNewChat = useCallback(async () => {
    const lang = languageRef.current;
    if (isCloudSignedInRef.current) {
      await createNewConversation(lang, 'New Tactical Session');
    } else {
      const greeting = getTimeOfDayGreeting(lang);
      setLocalMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          text: greeting.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          language: lang,
        },
      ]);
    }
  }, [createNewConversation]);

  // Cast callback for YouTube Panel & Voice Controls
  const handleCastToTv = useCallback(
    async (videoId: string, title: string) => {
      if (tvState.status !== 'connected') {
        await connectSmartTv();
      }
      castVideoToTv(videoId, title);
      setDesktopRightTab('tv');
      if (mobileTabRef.current !== 'chat') {
        setMobileTab('tv');
      }
    },
    [tvState.status, connectSmartTv, castVideoToTv]
  );

  // Handle incoming user directive (Voice or Text)
  const processUserDirective = useCallback(
    async (userText: string) => {
      if (!userText.trim()) return;

      // Intercept WhatsApp voice assistant flows BEFORE cloud persistence so private message contents are never stored unnecessarily
      if (whatsappTryVoiceRef.current(userText)) {
        if (isVoiceMutedRef.current) {
          setAssistantState('idle');
        }
        return;
      }

      // Intercept JARVIS X ARCADE voice & text commands for instant zero-latency execution
      const arcadeIntent = parseArcadeVoiceCommand(userText);
      if (arcadeIntent) {
        const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const langNow = languageRef.current;
        let replyText = '';

        if (arcadeIntent.action === 'open_arcade') {
          setActiveArcadeGame(null);
          setIsArcadeScoresOpen(false);
          setIsArcadeOpen(true);
          replyText =
            langNow === 'hi'
              ? 'जी सर, JARVIS X ARCADE खोला जा रहा है। सभी 11 गेम तैयार हैं।'
              : 'Opening JARVIS X Arcade, Sir. All eleven built-in simulations are standing by.';
        } else if (arcadeIntent.action === 'open_game' && arcadeIntent.gameId) {
          setIsArcadeScoresOpen(false);
          setActiveArcadeGame(arcadeIntent.gameId);
          setIsArcadeOpen(true);
          replyText =
            langNow === 'hi'
              ? `जी सर, JARVIS X ARCADE में ${arcadeIntent.gameTitle || arcadeIntent.gameId} शुरू किया जा रहा है।`
              : `Launching ${arcadeIntent.gameTitle || arcadeIntent.gameId} in JARVIS X Arcade, Sir. Good luck.`;
        } else if (arcadeIntent.action === 'show_scores') {
          setActiveArcadeGame(null);
          setIsArcadeScoresOpen(true);
          setIsArcadeOpen(true);
          replyText = arcadeScoreSummaryRef.current();
        } else if (arcadeIntent.action === 'close_arcade') {
          setActiveArcadeGame(null);
          setIsArcadeScoresOpen(false);
          setIsArcadeOpen(false);
          replyText =
            langNow === 'hi'
              ? 'जी सर, JARVIS X ARCADE बंद कर दिया गया है।'
              : 'Closing JARVIS X Arcade and restoring the main Stark HUD, Sir.';
        }

        if (!isCloudSignedInRef.current) {
          setLocalMessages((prev) => [
            ...prev,
            {
              id: `user_arc_${Date.now()}`,
              role: 'user',
              text: userText,
              timestamp: nowLabel,
              language: langNow,
            },
            {
              id: `asst_arc_${Date.now() + 1}`,
              role: 'assistant',
              text: replyText,
              timestamp: nowLabel,
              language: langNow,
            },
          ]);
        }

        if (!isVoiceMutedRef.current) {
          speakTextRef.current(replyText, langNow);
        } else {
          setAssistantState('idle');
        }
        return;
      }

      const userTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMessageId = `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const currentLang = languageRef.current;
      const currentTvState = tvStateRef.current;
      const currentMuted = isVoiceMutedRef.current;

      const userMsg: ChatMessage = {
        id: userMessageId,
        role: 'user',
        text: userText,
        timestamp: userTime,
        language: currentLang,
      };

      // Ensure an active cloud conversation exists if signed in
      let convId = activeConversationIdRef.current;
      const priorMsgs = displayedMessagesRef.current;
      const isFirstUserTurn = priorMsgs.filter((m) => m.role === 'user').length === 0;

      if (isCloudSignedInRef.current) {
        if (!convId) {
          convId = await createNewConversation(currentLang, userText.slice(0, 48));
        }
        if (convId) {
          void saveMessageToConversation({
            conversationId: convId,
            message: userMsg,
            newMessageCount: priorMsgs.length + 1,
          });
        }
      } else {
        setLocalMessages((prev) => [...prev, userMsg]);
      }

      setAssistantState('thinking');

      try {
        const historyForApi = priorMsgs.map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const response = await fetch('/api/jarvis/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userText,
            language: currentLang,
            conversationHistory: historyForApi,
            userMemories: memoriesRef.current.map((m) => m.fact),
            needsTitle: isFirstUserTurn,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP Error ${response.status}`);
        }

        const data = await response.json();
        const reply = data.replyText || 'Directive acknowledged, Sir.';
        const detectedLang: Language = data.detectedLanguage === 'hi' ? 'hi' : 'en';
        const ytCommand = data.youtubeCommand;
        const tvCommand = data.tvCommand;
        const redCommand = data.redProtocolCommand;
        const waCommand = data.whatsappCommand;
        const arcadeCommand = data.arcadeCommand;

        const assistantTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const assistantMsg: ChatMessage = {
          id: `assistant_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: reply,
          timestamp: assistantTime,
          language: detectedLang,
          youtubeAction: ytCommand?.action || null,
          tvAction: tvCommand?.action || null,
        };

        if (isCloudSignedInRef.current && convId) {
          void saveMessageToConversation({
            conversationId: convId,
            message: assistantMsg,
            newMessageCount: priorMsgs.length + 2,
            autoTitle: isFirstUserTurn ? data.suggestedTitle || userText.slice(0, 54) : null,
          });
          if (data.extractedMemory?.fact) {
            void saveUserMemory(
              data.extractedMemory.fact,
              data.extractedMemory.category || 'general',
              convId
            );
          }
        } else {
          setLocalMessages((prev) => [...prev, assistantMsg]);
        }

        // ==========================================
        // 0. RED PROTOCOL, WHATSAPP & ARCADE VOICE DIRECTIVES
        // ==========================================
        let handledByWhatsAppVoice = false;
        let waVoiceReplyOverride: string | null = null;
        if (waCommand && waCommand.action) {
          handledByWhatsAppVoice = true;
          waVoiceReplyOverride = whatsappHandleCmdRef.current(waCommand);
        }

        if (arcadeCommand && arcadeCommand.action) {
          if (arcadeCommand.action === 'open_arcade') {
            setActiveArcadeGame(null);
            setIsArcadeScoresOpen(false);
            setIsArcadeOpen(true);
          } else if (arcadeCommand.action === 'open_game' && arcadeCommand.gameId) {
            setIsArcadeScoresOpen(false);
            setActiveArcadeGame(arcadeCommand.gameId as ArcadeGameId);
            setIsArcadeOpen(true);
          } else if (arcadeCommand.action === 'show_scores') {
            setActiveArcadeGame(null);
            setIsArcadeScoresOpen(true);
            setIsArcadeOpen(true);
          }
        }

        if (redCommand && redCommand.action) {
          if (redCommand.action === 'activate') {
            requestOpenRedProtocol();
          } else if (redCommand.action === 'exit') {
            if (redModeStageRef.current !== 'blue') {
              void exitRedProtocol(false);
            }
          } else if (redCommand.action === 'open_module' && redCommand.module) {
            requestOpenRedProtocol(redCommand.module, redCommand.prompt || null);
          }
        }

        // ==========================================
        // 1. SMART TV VOICE DIRECTIVES EXECUTION
        // ==========================================
        const isChatActive = mobileTabRef.current === 'chat';
        let handledByTv = false;
        if (tvCommand && tvCommand.action) {
          const action = tvCommand.action.toLowerCase();
          const query = tvCommand.query;

          if (action === 'scene' && query) {
            handledByTv = true;
            triggerQuickScene(query as any);
            setDesktopRightTab('tv');
            if (!isChatActive) setMobileTab('tv');
            if (query === 'cinematic') {
              youtubePlayerRef.current?.searchAndPlay('Iron Man Theme Dolby Atmos');
            } else if (query === 'morning_news') {
              youtubePlayerRef.current?.searchAndPlay('Live Global Morning News Briefing');
            } else if (query === 'late_night') {
              youtubePlayerRef.current?.searchAndPlay('relaxing music');
            } else if (query === 'party') {
              youtubePlayerRef.current?.searchAndPlay('AC/DC Back In Black');
            }
          } else if (action === 'connect') {
            handledByTv = true;
            connectSmartTv();
            setDesktopRightTab('tv');
            if (!isChatActive) setMobileTab('tv');
          } else if (action === 'disconnect') {
            handledByTv = true;
            disconnectTv();
          } else if (action === 'open_youtube') {
            handledByTv = true;
            setDesktopRightTab('tv');
            if (!isChatActive) setMobileTab('tv');
            if (currentTvState.status !== 'connected') {
              connectSmartTv();
            } else {
              const current = youtubePlayerRef.current?.getCurrentVideo();
              castVideoToTv(current?.id || 'AETFv498624', current?.title || 'YouTube on Smart TV');
            }
          } else if (action === 'cast_media' || action === 'cast') {
            handledByTv = true;
            const currentVid = youtubePlayerRef.current?.getCurrentVideo();
            const vidId = tvCommand.videoId || currentVid?.id || 'AETFv498624';
            const vidTitle = tvCommand.title || currentVid?.title || 'YouTube Broadcast';
            if (currentTvState.status !== 'connected') {
              await connectSmartTv();
            }
            castVideoToTv(vidId, vidTitle);
            setDesktopRightTab('tv');
            if (!isChatActive) setMobileTab('tv');
          } else if (action === 'play_media') {
            handledByTv = true;
            if (query) {
              const played = await youtubePlayerRef.current?.searchAndPlay(query);
              if (currentTvState.status === 'connected') {
                castVideoToTv(played?.id || 'AETFv498624', played?.title || query);
                setDesktopRightTab('tv');
                if (!isChatActive) setMobileTab('tv');
              } else {
                setDesktopRightTab('youtube');
                if (!isChatActive) setMobileTab('youtube');
              }
            }
          } else if (action === 'pause') {
            handledByTv = true;
            if (currentTvState.status === 'connected') pauseTv();
            youtubePlayerRef.current?.pauseVideo();
          } else if (action === 'resume') {
            handledByTv = true;
            if (currentTvState.status === 'connected') playTv();
            youtubePlayerRef.current?.playVideo();
          } else if (action === 'stop') {
            handledByTv = true;
            if (currentTvState.status === 'connected') stopTv();
            youtubePlayerRef.current?.stopVideo();
          } else if (action === 'volume_up') {
            handledByTv = true;
            if (currentTvState.status === 'connected') volumeUpTv();
          } else if (action === 'volume_down') {
            handledByTv = true;
            if (currentTvState.status === 'connected') volumeDownTv();
          }
        }

        // ==========================================
        // 2. YOUTUBE VOICE DIRECTIVES EXECUTION
        // ==========================================
        if (ytCommand && ytCommand.action && !handledByTv) {
          const action = ytCommand.action.toLowerCase();
          const query = ytCommand.query;

          if (action === 'play' && query) {
            youtubePlayerRef.current?.searchAndPlay(query);
            setDesktopRightTab('youtube');
            if (!isChatActive) setMobileTab('youtube');
          } else if (action === 'search' && query) {
            youtubePlayerRef.current?.searchOnly(query);
            setDesktopRightTab('youtube');
            if (!isChatActive) setMobileTab('youtube');
          } else if (action === 'play_index') {
            youtubePlayerRef.current?.playIndex(ytCommand.index ?? 0);
            setDesktopRightTab('youtube');
            if (!isChatActive) setMobileTab('youtube');
          } else if (action === 'next') {
            youtubePlayerRef.current?.nextVideo();
          } else if (action === 'prev') {
            youtubePlayerRef.current?.prevVideo();
          } else if (action === 'pause') {
            youtubePlayerRef.current?.pauseVideo();
            if (currentTvState.status === 'connected') pauseTv();
          } else if (action === 'resume') {
            youtubePlayerRef.current?.playVideo();
            if (currentTvState.status === 'connected') playTv();
          } else if (action === 'stop') {
            youtubePlayerRef.current?.stopVideo();
            if (currentTvState.status === 'connected') stopTv();
          } else if (action === 'seek') {
            youtubePlayerRef.current?.seekRelative(ytCommand.seconds ?? 30);
          } else if (action === 'volume') {
            if (typeof ytCommand.volumeLevel === 'number') {
              youtubePlayerRef.current?.setVolume(ytCommand.volumeLevel);
            }
          } else if (action === 'fullscreen') {
            youtubePlayerRef.current?.toggleFullscreen();
          } else if (action === 'cast') {
            const currentVid = youtubePlayerRef.current?.getCurrentVideo();
            if (currentVid) {
              if (currentTvState.status !== 'connected') await connectSmartTv();
              castVideoToTv(currentVid.id, currentVid.title);
              setDesktopRightTab('tv');
              if (!isChatActive) setMobileTab('tv');
            } else if (query) {
              const played = await youtubePlayerRef.current?.searchAndPlay(query);
              if (played) {
                if (currentTvState.status !== 'connected') await connectSmartTv();
                castVideoToTv(played.id, played.title);
                setDesktopRightTab('tv');
                if (!isChatActive) setMobileTab('tv');
              }
            }
          }
        }

        // Deep Robotic Male Voice response if not muted
        if (!currentMuted) {
          if (handledByWhatsAppVoice) {
            if (waVoiceReplyOverride) {
              speakTextRef.current(waVoiceReplyOverride, detectedLang);
            }
          } else {
            speakTextRef.current(reply, detectedLang);
          }
        } else {
          setAssistantState('idle');
        }
      } catch (error: any) {
        console.error('Error handling directive:', error);
        const errorReply =
          currentLang === 'hi'
            ? 'माफ़ कीजिए सर, सर्वर संपर्क में बाधा आई है। सभी बुनियादी प्रणालियाँ सुरक्षित हैं।'
            : 'Apologies, Sir. A minor flux occurred in the neural relay. Systems remain functional.';

        const errMsg: ChatMessage = {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: errorReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          language: currentLang,
        };

        if (isCloudSignedInRef.current && convId) {
          void saveMessageToConversation({
            conversationId: convId,
            message: errMsg,
            newMessageCount: priorMsgs.length + 2,
          });
        } else {
          setLocalMessages((prev) => [...prev, errMsg]);
        }

        if (!currentMuted) {
          speakTextRef.current(errorReply, currentLang);
        } else {
          setAssistantState('idle');
        }
      }
    },
    [
      connectSmartTv,
      disconnectTv,
      castVideoToTv,
      pauseTv,
      playTv,
      stopTv,
      volumeUpTv,
      volumeDownTv,
      triggerQuickScene,
      createNewConversation,
      saveMessageToConversation,
      saveUserMemory,
      requestOpenRedProtocol,
      exitRedProtocol,
    ]
  );

  // Hook for Speech-To-Text and Deep Robotic Male Text-To-Speech
  const {
    state: assistantState,
    setState: setAssistantState,
    transcriptPreview,
    errorMessage: voiceError,
    stopListening,
    toggleListening,
    speakText,
    stopSpeaking,
    maleVoices,
    voiceSettings,
    updateVoiceSettings,
    previewVoice,
    activeTtsEngineLabel,
  } = useVoiceAssistant(language, processUserDirective);

  speakTextRef.current = speakText;
  stopSpeakingRef.current = stopSpeaking;
  stopListeningRef.current = stopListening;

  const isListening = assistantState === 'listening';

  const handleToggleListening = useCallback(() => {
    toggleListening();
  }, [toggleListening]);

  const handleLanguageChange = (newLang: Language) => {
    setLanguage(newLang);
    const switchMsg =
      newLang === 'hi'
        ? 'जी सर, अब हम हिंदी में संवाद करेंगे। आदेश दीजिए।'
        : 'Acknowledged, Sir. Switching primary communication protocol to English.';

    if (!isCloudSignedIn) {
      setLocalMessages((prev) => [
        ...prev,
        {
          id: `lang-switch-${Date.now()}`,
          role: 'assistant',
          text: switchMsg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          language: newLang,
        },
      ]);
    }

    if (!isVoiceMutedRef.current) {
      speakTextRef.current(switchMsg, newLang);
    }
  };

  // Personalized Startup Voice Greeting upon App Mounting
  useEffect(() => {
    if (hasGreetedRef.current) return;

    const currentLang = languageRef.current;
    const greeting = getTimeOfDayGreeting(currentLang);

    const timer = setTimeout(() => {
      if (!isVoiceMutedRef.current && !hasGreetedRef.current) {
        speakTextRef.current(greeting.text, currentLang);
        hasGreetedRef.current = true;
      }
    }, 800);

    const triggerAudioOnFirstInteraction = () => {
      if (!hasGreetedRef.current && !isVoiceMutedRef.current) {
        speakTextRef.current(greeting.text, currentLang);
        hasGreetedRef.current = true;
      }
      window.removeEventListener('click', triggerAudioOnFirstInteraction);
      window.removeEventListener('keydown', triggerAudioOnFirstInteraction);
      window.removeEventListener('touchstart', triggerAudioOnFirstInteraction);
    };

    window.addEventListener('click', triggerAudioOnFirstInteraction, { once: true });
    window.addEventListener('keydown', triggerAudioOnFirstInteraction, { once: true });
    window.addEventListener('touchstart', triggerAudioOnFirstInteraction, { once: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', triggerAudioOnFirstInteraction);
      window.removeEventListener('keydown', triggerAudioOnFirstInteraction);
      window.removeEventListener('touchstart', triggerAudioOnFirstInteraction);
    };
  }, []);

  const isTvConnected = tvState.status === 'connected';

  // =========================================================================
  // MASTER POWER STANDBY SCREEN (POWER OFF STATE)
  // =========================================================================
  if (!isPowerOn) {
    return (
      <div className="min-h-screen w-full bg-[#010308] text-cyan-200 font-hud flex flex-col items-center justify-center p-6 select-none">
        <div className="hud-panel corner-brackets rounded-2xl p-8 max-w-sm w-full text-center space-y-5">
          <div className="w-20 h-20 mx-auto rounded-full bg-cyan-950/60 border-2 border-cyan-500/50 flex items-center justify-center shadow-[0_0_30px_rgba(0,240,255,0.2)]">
            <Power className="w-10 h-10 text-cyan-400" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display font-black text-lg tracking-[0.22em] text-cyan-100 uppercase">
              SYSTEM STANDBY
            </h1>
            <p className="text-xs font-mono text-cyan-400/75">
              J.A.R.V.I.S-x-shresth Master Power is OFF. All voice sensors and Red Protocol links are disengaged.
            </p>
          </div>
          <button
            type="button"
            onClick={handleMasterPowerOn}
            className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs tracking-[0.2em] uppercase shadow-[0_0_24px_rgba(0,240,255,0.5)] cursor-pointer transition-all"
          >
            POWER ON J.A.R.V.I.S
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RED PROTOCOL PIN AUTHENTICATION GATE (ALWAYS SHOWN FIRST — NEVER BYPASSED)
  // =========================================================================
  if (redModeStage === 'auth') {
    return (
      <RedProtocolAuthScreen
        onAuthenticated={(token, timeoutMins) => {
          setRedToken(token);
          setRedIdleTimeoutMinutes(timeoutMins);
          setRedModeStage('active');
          if (!isVoiceMutedRef.current) {
            speakTextRef.current(
              'Access granted, Sir. Red Protocol activated. All defensive educational security modules and personal assistant controls are online.',
              languageRef.current
            );
          }
        }}
        onCancel={() => setRedModeStage('blue')}
        onSpeak={(text) => {
          if (!isVoiceMutedRef.current) speakTextRef.current(text, languageRef.current);
        }}
      />
    );
  }

  // =========================================================================
  // RED PROTOCOL — ACTIVE CRIMSON SECURITY WORKSPACE
  // =========================================================================
  if (redModeStage === 'active' && redToken) {
    return (
      <>
        <RedProtocolWorkspace
          redToken={redToken}
          idleTimeoutMinutes={redIdleTimeoutMinutes}
          onUpdateIdleTimeout={setRedIdleTimeoutMinutes}
          activeModule={redActiveModule}
          onSelectModule={setRedActiveModule}
          initialPrompt={redPendingPrompt}
          onClearInitialPrompt={() => setRedPendingPrompt(null)}
          assistantState={assistantState}
          isListening={isListening}
          transcriptPreview={transcriptPreview}
          onReactorClick={handleToggleListening}
          language={language}
          onSpeak={(text, lang) => {
            if (!isVoiceMutedRef.current) speakText(text, lang || language);
          }}
          onExitRedMode={() => void exitRedProtocol(true)}
          onMasterPowerOff={handleMasterPowerOff}
          onOpenVoiceSettings={() => setIsVoiceSettingsOpen(true)}
        />

        {/* Shared Deep Robotic Male Voice Calibration Modal */}
        <VoiceSettingsModal
          isOpen={isVoiceSettingsOpen}
          onClose={() => setIsVoiceSettingsOpen(false)}
          maleVoices={maleVoices}
          voiceSettings={voiceSettings}
          onUpdateSettings={updateVoiceSettings}
          onPreviewVoice={previewVoice}
          isSpeaking={assistantState === 'speaking'}
          onStopSpeaking={stopSpeaking}
          activeTtsEngineLabel={activeTtsEngineLabel}
        />
      </>
    );
  }

  // =========================================================================
  // ORIGINAL CYAN-BLUE IRON MAN HUD (100% PRESERVED)
  // =========================================================================
  return (
    <div className="min-h-screen flex flex-col bg-[#02050c] text-cyan-100 font-hud relative overflow-x-hidden">
      {/* Cinematic Mode Room Dimming Ambient Overlay */}
      {tvState.activeScene === 'cinematic' && (
        <div className="fixed inset-0 pointer-events-none bg-black/55 backdrop-blur-[0.5px] transition-all duration-1000 z-10" />
      )}

      {/* Top HUD Header Ribbon */}
      <HeaderHUD
        language={language}
        onLanguageChange={handleLanguageChange}
        assistantState={assistantState}
        isVoiceMuted={isVoiceMuted}
        onToggleVoiceMute={() => {
          if (!isVoiceMuted) stopSpeaking();
          setIsVoiceMuted((prev) => !prev);
        }}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenPresentation={() => setIsPresentationMode(true)}
        onOpenVoiceSettings={() => setIsVoiceSettingsOpen(true)}
        onOpenHistory={() => setIsHistoryDrawerOpen(true)}
        onOpenRedProtocol={() => requestOpenRedProtocol()}
        onOpenArcade={() => {
          setActiveArcadeGame(null);
          setIsArcadeScoresOpen(false);
          setIsArcadeOpen(true);
        }}
        onToggleMasterPower={handleMasterPowerOff}
        isCloudSignedIn={isCloudSignedIn}
        conversationCount={conversations.length}
      />

      {/* Personalized Time-of-Day Startup Greeting HUD Strip */}
      <div className="bg-[#030b1e]/90 border-b border-cyan-500/20 px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2 truncate">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0 animate-pulse" />
          <span className="text-cyan-400/80 uppercase text-[10px]">TIME-OF-DAY SALUTATION:</span>
          <span className="text-cyan-200 font-bold truncate glow-text-cyan">
            {getTimeOfDayGreeting(language).salutation}
          </span>
          <span className="text-[10px] text-cyan-500/70 hidden sm:inline">
            · {getTimeOfDayGreeting(language).timeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isCloudSignedIn && (
            <button
              type="button"
              onClick={() => setIsHistoryDrawerOpen(true)}
              className="px-2 py-0.5 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-400/40 text-cyan-200 text-[10px] flex items-center gap-1 cursor-pointer"
              title="Sign in with Google for Permanent Cloud Chat History & Memory"
            >
              <Cloud className="w-3 h-3 text-cyan-400" />
              <span className="hidden sm:inline">Enable Cloud History</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const g = getTimeOfDayGreeting(language);
              speakText(g.text, language);
            }}
            className="px-2 py-0.5 rounded bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 hover:text-cyan-100 text-[10px] flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            title="Replay Voice Greeting"
          >
            <Volume2 className="w-3 h-3 text-cyan-400" />
            <span>Vocalize Greeting</span>
          </button>
        </div>
      </div>

      {/* Voice Error Notification if permission denied */}
      {voiceError && (
        <div className="bg-rose-950/70 border-y border-rose-500/40 px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-mono text-rose-200">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{voiceError}</span>
        </div>
      )}

      {/* Main Command Console Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-2 sm:p-4 md:p-5 flex flex-col gap-4">
        {/* Mobile Navigation Tabs */}
        <div className="flex lg:hidden items-center justify-around bg-cyan-950/40 p-1 rounded-lg border border-cyan-500/30 text-xs font-mono">
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1 uppercase transition-all ${
              mobileTab === 'chat'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.6)]'
                : 'text-cyan-400'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('youtube')}
            className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1 uppercase transition-all ${
              mobileTab === 'youtube'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.6)]'
                : 'text-cyan-400'
            }`}
          >
            <Youtube className="w-3 h-3" />
            <span>YouTube</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('tv')}
            className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1 uppercase transition-all relative ${
              mobileTab === 'tv'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.6)]'
                : 'text-cyan-400'
            }`}
          >
            <Tv className="w-3 h-3" />
            <span>Smart TV</span>
            {isTvConnected && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-1 right-2 animate-ping" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('whatsapp')}
            className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1 uppercase transition-all relative ${
              mobileTab === 'whatsapp'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.6)]'
                : 'text-cyan-400'
            }`}
          >
            <MessageCircle className="w-3 h-3" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('telemetry')}
            className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1 uppercase transition-all ${
              mobileTab === 'telemetry'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.6)]'
                : 'text-cyan-400'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>Telemetry</span>
          </button>
        </div>

        {/* Desktop 3-Column Asymmetric Tactical HUD Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* COLUMN 1: LEFT TELEMETRY PANELS */}
          <div className={`lg:col-span-3 ${mobileTab === 'telemetry' ? 'block' : 'hidden lg:block'} transition-all`}>
            <TelemetryLeft assistantState={assistantState} />
          </div>

          {/* COLUMN 2: CENTER HOLOGRAPHIC ARC REACTOR STAGE */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center gap-3">
            <ArcReactor
              state={assistantState}
              onReactorClick={handleToggleListening}
              isListening={isListening}
              transcriptPreview={transcriptPreview}
            />

            {/* Quick Context & System Diagnostics Readout under reactor */}
            <div className="w-full max-w-md hud-panel corner-brackets p-3 rounded-lg border-hud text-center mt-2 hidden sm:block">
              <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400/80 pb-1 mb-1 border-b border-cyan-500/20">
                <span>STARK CORE MARK VII // ID: #9EAF-9AFC</span>
                <span className="text-emerald-400 font-bold">ONLINE</span>
              </div>
              <p className="text-xs text-cyan-200/90 leading-relaxed font-mono">
                {language === 'hi'
                  ? 'सर, आप "Jarvis, activate Red Protocol", "Hey Jarvis, connect to my TV" या "यूट्यूब पर स्पाइडर-मैन चलाओ" कह सकते हैं।'
                  : 'Say "Jarvis, activate Red Protocol", "Hey Jarvis, connect to my TV", or "Open YouTube on my TV".'}
              </p>
            </div>
          </div>

          {/* COLUMN 3: RIGHT PANEL (YOUTUBE, SMART TV & DIALOGUE CONTROLS) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="hidden lg:flex items-center p-1 rounded-lg bg-black/60 border border-cyan-500/30 text-xs font-mono">
              <button
                type="button"
                onClick={() => setDesktopRightTab('youtube')}
                className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1.5 uppercase transition-all cursor-pointer ${
                  desktopRightTab === 'youtube'
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.5)]'
                    : 'text-cyan-400 hover:text-cyan-200'
                }`}
              >
                <Youtube className="w-3.5 h-3.5 text-rose-500" />
                <span>YouTube Holo-Deck</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopRightTab('tv')}
                className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1.5 uppercase transition-all relative cursor-pointer ${
                  desktopRightTab === 'tv'
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.5)]'
                    : 'text-cyan-400 hover:text-cyan-200'
                }`}
              >
                <Tv className="w-3.5 h-3.5 text-cyan-300" />
                <span>Smart TV</span>
                {isTvConnected && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1 right-2 animate-ping" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setDesktopRightTab('whatsapp')}
                className={`flex-1 py-1.5 rounded flex items-center justify-center gap-1.5 uppercase transition-all cursor-pointer ${
                  desktopRightTab === 'whatsapp'
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.5)]'
                    : 'text-cyan-400 hover:text-cyan-200'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>WhatsApp</span>
              </button>
            </div>

            <div
              className={`${mobileTab === 'youtube' ? 'block' : 'hidden'} lg:${
                desktopRightTab === 'youtube' ? 'block' : 'hidden'
              }`}
            >
              <YouTubePlayerPanel
                ref={youtubePlayerRef}
                onCastToTv={handleCastToTv}
                isTvConnected={isTvConnected}
                tvDeviceName={tvState.connectedDevice?.name}
              />
            </div>

            <div
              className={`${mobileTab === 'tv' ? 'block' : 'hidden'} lg:${
                desktopRightTab === 'tv' ? 'block' : 'hidden'
              }`}
            >
              <SmartTvPanel
                tvState={tvState}
                onConnectTv={connectSmartTv}
                onProbeXiaomiTv={probeAndConnectXiaomiTv}
                onConnectCast={connectGoogleCast}
                onConnectBluetooth={connectBluetooth}
                onConnectPresentation={connectPresentation}
                onInitiateManualPairing={initiateManualIpPairing}
                onConfirmPin={confirmManualPairing}
                onCancelPairing={cancelPairing}
                onDisconnect={disconnectTv}
                onPlay={playTv}
                onPause={pauseTv}
                onStop={stopTv}
                onVolumeChange={setTvVolume}
                onVolumeUp={volumeUpTv}
                onVolumeDown={volumeDownTv}
                onToggleMute={toggleMuteTv}
                onCastCurrentYouTube={(videoId, title) => {
                  const cur = youtubePlayerRef.current?.getCurrentVideo();
                  castVideoToTv(videoId || cur?.id || 'AETFv498624', title || cur?.title || 'YouTube Media');
                }}
                onTriggerScene={(sceneId) => {
                  triggerQuickScene(sceneId);
                  if (sceneId === 'cinematic') {
                    youtubePlayerRef.current?.searchAndPlay('Iron Man Theme Dolby Atmos');
                  } else if (sceneId === 'morning_news') {
                    youtubePlayerRef.current?.searchAndPlay('Live Global Morning News Briefing');
                  } else if (sceneId === 'late_night') {
                    youtubePlayerRef.current?.searchAndPlay('relaxing music');
                  } else if (sceneId === 'party') {
                    youtubePlayerRef.current?.searchAndPlay('AC/DC Back In Black');
                  }
                }}
                onRunDiagnostics={runSelfDiagnostics}
                onClearLogs={clearDiagnosticLogs}
              />
            </div>

            <div
              className={`${mobileTab === 'whatsapp' ? 'block' : 'hidden'} lg:${
                desktopRightTab === 'whatsapp' ? 'block' : 'hidden'
              }`}
            >
              <WhatsAppAssistantPanel
                contacts={whatsappAssistant.contacts}
                selectedContact={whatsappAssistant.selectedContact}
                disambiguationCandidates={whatsappAssistant.disambiguationCandidates}
                unresolvedName={whatsappAssistant.unresolvedName}
                messageDraft={whatsappAssistant.messageDraft}
                onChangeMessageDraft={whatsappAssistant.setMessageDraft}
                stage={whatsappAssistant.stage}
                statusNotice={whatsappAssistant.statusNotice}
                errorNotice={whatsappAssistant.errorNotice}
                officialHandoffUrl={whatsappAssistant.officialHandoffUrl}
                bridge={whatsappAssistant.bridge}
                bridgeBusy={whatsappAssistant.bridgeBusy}
                isListening={isListening}
                onToggleListening={handleToggleListening}
                onToggleConnection={whatsappAssistant.toggleConnection}
                onSelectContact={whatsappAssistant.selectContact}
                onAddContact={whatsappAssistant.addContact}
                onRemoveContact={whatsappAssistant.removeContact}
                onImportDeviceContacts={whatsappAssistant.importDeviceContacts}
                onPreparePreview={whatsappAssistant.preparePreviewFromComposer}
                onConfirmSend={whatsappAssistant.confirmSend}
                onCancelMessage={() => whatsappAssistant.cancelDraft(true)}
              />
            </div>

            {/* Interactive Dialogue & Log Terminal */}
            <div className={mobileTab === 'chat' ? 'block' : 'hidden lg:block'}>
              <ChatTerminal
                messages={displayedMessages}
                assistantState={assistantState}
                selectedLanguage={language}
                onSendMessage={processUserDirective}
                onMicClick={handleToggleListening}
                onStopSpeaking={stopSpeaking}
                onReplayVoice={(text, lang) => speakText(text, lang)}
                onClearHistory={() => setIsHistoryDrawerOpen(true)}
                isListening={isListening}
                saveStatus={saveStatus}
                isCloudSignedIn={isCloudSignedIn}
                activeConversationTitle={activeConversation?.title}
                onOpenHistory={() => setIsHistoryDrawerOpen(true)}
                onNewChat={handleStartNewChat}
                onRetrySave={retryPendingSaves}
              />
            </div>
          </div>
        </div>
      </main>

      {/* BOTTOM FOOTER & STARK WORDMARK */}
      <footer className="w-full border-t border-cyan-500/20 bg-[#01040a]/90 backdrop-blur-md py-3 px-4 sm:px-8 mt-auto z-20">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div>
            <div className="font-display font-black text-sm tracking-[0.25em] text-cyan-300 glow-text-cyan uppercase">
              J.A.R.V.I.S - X - S H R E S T H
            </div>
            <p className="text-[10px] font-mono text-cyan-500/70 tracking-widest uppercase">
              STARK INDUSTRIES // MARK VII QUANTUM ASSISTANT // PERMANENT MEMORY &amp; RED PROTOCOL
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono text-cyan-400/80">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span>REACTOR 100%</span>
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Tv className="w-3 h-3 text-cyan-400" />
              <span>{isTvConnected ? tvState.connectedDevice?.name : 'TV READY'}</span>
            </span>
            <span>·</span>
            <span>DEEP MALE AI VOICE</span>
            <span>·</span>
            <span className="text-cyan-300">USER: SHRESTH SIR</span>
          </div>
        </div>
      </footer>

      {/* Permanent Chat History & AI Memory Slide-Over Drawer */}
      <ChatHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        user={user}
        authLoading={authLoading}
        authError={authError}
        onSignIn={signIn}
        onSignOut={signOutUser}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onNewChat={handleStartNewChat}
        onRenameConversation={renameConversation}
        onDeleteConversation={deleteConversation}
        onClearAllConversations={clearAllConversations}
        onExportHistory={exportChatHistory}
        memories={memories}
        onDeleteMemory={deleteUserMemory}
        saveStatus={saveStatus}
        saveError={saveError}
        onRetrySave={retryPendingSaves}
      />

      {/* Futuristic Stark HUD Modals & Overlays */}
      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
        maleVoices={maleVoices}
        voiceSettings={voiceSettings}
        onUpdateSettings={updateVoiceSettings}
        onPreviewVoice={previewVoice}
        isSpeaking={assistantState === 'speaking'}
        onStopSpeaking={stopSpeaking}
        activeTtsEngineLabel={activeTtsEngineLabel}
      />

      <AboutProjectModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      <PresentationModeOverlay
        isOpen={isPresentationMode}
        onClose={() => setIsPresentationMode(false)}
        assistantState={assistantState}
        onToggleListening={handleToggleListening}
        isListening={isListening}
        transcriptPreview={transcriptPreview}
        onTriggerDirective={processUserDirective}
        lastMessage={displayedMessages[displayedMessages.length - 1] || null}
        language={language}
      />

      {/* Built-in Mini Game Center: JARVIS X ARCADE */}
      {isArcadeOpen && (
        <JarvisArcadeCenter
          stats={arcade.stats}
          activeGameId={activeArcadeGame}
          showScoresView={isArcadeScoresOpen}
          onSelectGame={(id) => {
            setActiveArcadeGame(id);
            if (id) setIsArcadeScoresOpen(false);
          }}
          onToggleScoresView={setIsArcadeScoresOpen}
          onToggleSound={arcade.toggleSound}
          onRecordGameStart={arcade.recordGameStart}
          onRecordGameResult={arcade.recordGameResult}
          onResetAllStats={arcade.resetAllStats}
          onExitArcade={() => {
            setActiveArcadeGame(null);
            setIsArcadeScoresOpen(false);
            setIsArcadeOpen(false);
          }}
        />
      )}

      {isBootloading && <BootloaderLoadingScreen onComplete={() => setIsBootloading(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JarvisAppCore />
    </ErrorBoundary>
  );
}
