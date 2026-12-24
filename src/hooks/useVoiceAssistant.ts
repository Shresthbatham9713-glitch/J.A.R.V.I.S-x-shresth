import { useState, useEffect, useRef, useCallback } from 'react';
import { AssistantState, Language, VoiceSettings, GeminiMaleVoiceName } from '../types/jarvis';
import { playNeuralTtsWav, stopActiveNeuralAudio } from '../utils/jarvisAudio';

interface IWindow extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

const STORAGE_KEY_VOICE = 'jarvis_voice_settings';
const CURRENT_VOICE_CONFIG_VERSION = 2;

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  provider: 'gemini', // Real Gemini 3.8 Neural Male TTS (guaranteed male across English, Hindi, Hinglish)
  geminiVoice: 'Charon', // Deep, rich, authoritative male baritone
  voiceURI: '',
  rate: 0.88, // Exact 0.88x calm, authoritative cadence
  pitch: 0.78, // Low baritone depth for browser fallback
  volume: 1.0,
  metallicResonance: true, // Subtle futuristic robotic texture without distortion
  version: CURRENT_VOICE_CONFIG_VERSION,
};

export const GEMINI_MALE_VOICES: Array<{
  id: GeminiMaleVoiceName;
  label: string;
  tagline: string;
  accentNote: string;
}> = [
  {
    id: 'Charon',
    label: 'Charon — Deep Baritone Core (Recommended)',
    tagline: 'Deep, rich, calm & authoritative male baritone',
    accentNote: 'British English & Natural Indian Hindi/Hinglish',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Commanding Low Bass',
    tagline: 'Mature, resonant lower-register male presence',
    accentNote: 'British English & Natural Indian Hindi/Hinglish',
  },
  {
    id: 'Puck',
    label: 'Puck — Crisp Analytical Male',
    tagline: 'Smooth, articulate, intelligent male delivery',
    accentNote: 'British English & Natural Indian Hindi/Hinglish',
  },
];

// Explicit female keywords strictly excluded from browser fallback TTS
export const FEMALE_VOICE_KEYWORDS = [
  'female', 'woman', 'girl', 'lady', 'zira', 'samantha', 'victoria', 'karen', 'hazel',
  'susan', 'fiona', 'moira', 'tessa', 'veena', 'kalpana', 'heera', 'swara',
  'geeta', 'anjali', 'priya', 'cindy', 'agnes', 'kathy', 'vicki', 'eva',
  'jenny', 'aria', 'sonia', 'libby', 'mia', 'steffi', 'yelena', 'ting-ting',
  'sin-ji', 'kyoko', 'yuna', 'amira', 'siri female', 'kore', 'zephyr', 'aoede',
  'leda', 'callirrhoe', 'autonoe', 'despina', 'erinome', 'laomedeia', 'pulcherrima',
  'vindemiatrix', 'sulafat', 'google हिन्दी'
];

export function isExplicitFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  const nameLower = voice.name.toLowerCase();
  return FEMALE_VOICE_KEYWORDS.some((kw) => nameLower.includes(kw));
}

const BRITISH_MALE_KEYWORDS = [
  'google uk english male',
  'daniel',
  'george',
  'oliver',
  'arthur',
  'en-gb-x-rjs',
  'en-gb-x-gba',
  'uk english male',
  'united kingdom male',
];

const GENERAL_MALE_KEYWORDS = [
  'male', 'david', 'mark', 'guy', 'ryan', 'james', 'alex', 'fred',
  'madhav', 'hemant', 'rishi', 'neel', 'paul', 'brian', 'richard',
  'en-us-x-sfg', 'hi-in-x-hie',
];

export function isMaleVoiceCandidate(voice: SpeechSynthesisVoice): boolean {
  if (isExplicitFemaleVoice(voice)) return false;

  const nameLower = voice.name.toLowerCase();
  if (BRITISH_MALE_KEYWORDS.some((kw) => nameLower.includes(kw))) return true;
  if (GENERAL_MALE_KEYWORDS.some((kw) => nameLower.includes(kw))) return true;
  return false;
}

export function rankVoiceForJarvis(voice: SpeechSynthesisVoice, lang: Language): number {
  if (isExplicitFemaleVoice(voice)) return -1000;

  const nameLower = voice.name.toLowerCase();
  const langLower = voice.lang.toLowerCase();
  let score = 0;

  if (lang === 'hi') {
    if (langLower.startsWith('hi')) {
      score += 100;
      if (nameLower.includes('madhav') || nameLower.includes('hemant') || nameLower.includes('male')) {
        score += 100;
      }
    } else if (nameLower.includes('rishi') || langLower.includes('en-in')) {
      score += 90;
    }
  } else {
    if (langLower.includes('gb') || langLower.includes('uk')) score += 60;
    if (nameLower.includes('google uk english male')) score += 180;
    else if (nameLower.includes('daniel')) score += 160;
    else if (nameLower.includes('george')) score += 145;
    else if (nameLower.includes('oliver') || nameLower.includes('arthur')) score += 135;
    else if (nameLower.includes('david') || nameLower.includes('guy') || nameLower.includes('ryan')) score += 100;
    else if (nameLower.includes('male')) score += 85;
  }

  return score;
}

export function useVoiceAssistant(language: Language, onSpeechResult: (transcript: string) => void) {
  const [state, setState] = useState<AssistantState>('idle');
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [transcriptPreview, setTranscriptPreview] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [maleVoices, setMaleVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [activeTtsEngineLabel, setActiveTtsEngineLabel] = useState<string>(
    'Gemini Neural Male (Charon · 0.88x Baritone)'
  );

  // Persistent Voice Settings (auto-upgrades legacy v1 defaults to Deep Robotic Male Voice v2)
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_VOICE);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.version === CURRENT_VOICE_CONFIG_VERSION) {
          return { ...DEFAULT_VOICE_SETTINGS, ...parsed };
        }
        // Migrate previous config cleanly into new Deep Robotic Male Voice defaults
        const migrated: VoiceSettings = {
          ...DEFAULT_VOICE_SETTINGS,
          voiceURI: parsed.voiceURI || '',
          volume: typeof parsed.volume === 'number' ? parsed.volume : 1.0,
        };
        localStorage.setItem(STORAGE_KEY_VOICE, JSON.stringify(migrated));
        return migrated;
      }
    } catch {
      // ignore
    }
    return DEFAULT_VOICE_SETTINGS;
  });

  const onSpeechResultRef = useRef(onSpeechResult);
  onSpeechResultRef.current = onSpeechResult;

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const isSessionActiveRef = useRef<boolean>(false);
  const isTransitioningRef = useRef<boolean>(false);
  const lastToggleTimeRef = useRef<number>(0);
  const voiceSettingsRef = useRef(voiceSettings);
  voiceSettingsRef.current = voiceSettings;

  // Monotonic speech request token + session WAV cache + 429 quota pause guard
  const speechRequestIdRef = useRef<number>(0);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const clientWavCacheRef = useRef<Map<string, { audioBase64: string; voiceName: string }>>(new Map());
  const neuralQuotaPausedUntilRef = useRef<number>(0);

  // Load filtered browser male voices as secondary fallback list
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;

      const updateVoices = () => {
        const rawVoices = synthRef.current?.getVoices() || [];
        setAvailableVoices(rawVoices);

        const filteredMale = rawVoices
          .filter(isMaleVoiceCandidate)
          .sort((a, b) => rankVoiceForJarvis(b, 'en') - rankVoiceForJarvis(a, 'en'));

        setMaleVoices(filteredMale);

        setVoiceSettings((prev) => {
          const hasValidSelection = prev.voiceURI && filteredMale.some((v) => v.voiceURI === prev.voiceURI);
          if (!hasValidSelection && filteredMale.length > 0) {
            const updated = { ...prev, voiceURI: filteredMale[0].voiceURI };
            try {
              localStorage.setItem(STORAGE_KEY_VOICE, JSON.stringify(updated));
            } catch {}
            return updated;
          }
          return prev;
        });
      };

      updateVoices();
      if (synthRef.current.onvoiceschanged !== undefined) {
        synthRef.current.onvoiceschanged = updateVoices;
      }
    }
  }, []);

  const updateVoiceSettings = useCallback((newSettings: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => {
      const updated: VoiceSettings = {
        ...prev,
        ...newSettings,
        version: CURRENT_VOICE_CONFIG_VERSION,
      };
      try {
        localStorage.setItem(STORAGE_KEY_VOICE, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Setup Speech Recognition (preserving anti-duplicate-session fix)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const win = window as IWindow;
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-GB';

    recognition.onstart = () => {
      isSessionActiveRef.current = true;
      isTransitioningRef.current = false;
      setState('listening');
      setTranscriptPreview('');
      setErrorMessage(null);
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      const current = final || interim;
      setTranscriptPreview(current);

      if (final.trim()) {
        isSessionActiveRef.current = false;
        isTransitioningRef.current = false;
        setState('thinking');
        onSpeechResultRef.current?.(final.trim());
      }
    };

    recognition.onerror = (event: any) => {
      isSessionActiveRef.current = false;
      isTransitioningRef.current = false;
      if (event.error === 'not-allowed') {
        setErrorMessage('Microphone access blocked. Please enable mic permissions in your browser.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setErrorMessage(`Audio sensor anomaly: ${event.error}`);
      }
      setState('idle');
    };

    recognition.onend = () => {
      isSessionActiveRef.current = false;
      isTransitioningRef.current = false;
      setState((prev) => (prev === 'listening' ? 'idle' : prev));
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        isSessionActiveRef.current = false;
        isTransitioningRef.current = false;
        recognition.abort();
      } catch {}
    };
  }, [language]);

  // Stop all active audio (both Neural Web Audio and Browser SpeechSynthesis)
  const stopSpeaking = useCallback(() => {
    speechRequestIdRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    stopActiveNeuralAudio();
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    setState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const startListening = useCallback(() => {
    const now = Date.now();
    if (now - lastToggleTimeRef.current < 250) return;
    lastToggleTimeRef.current = now;

    stopSpeaking();

    if (isSessionActiveRef.current || isTransitioningRef.current) return;

    if (recognitionRef.current) {
      try {
        isTransitioningRef.current = true;
        recognitionRef.current.lang = language === 'hi' ? 'hi-IN' : 'en-GB';
        recognitionRef.current.start();
        setErrorMessage(null);
      } catch (err: any) {
        isTransitioningRef.current = false;
        if (err.name === 'InvalidStateError' || (err.message && err.message.includes('already started'))) {
          isSessionActiveRef.current = true;
          setState('listening');
        }
      }
    } else {
      setErrorMessage('Speech recognition is not supported in this browser environment.');
    }
  }, [language, stopSpeaking]);

  const stopListening = useCallback(() => {
    lastToggleTimeRef.current = Date.now();

    if (!isSessionActiveRef.current && !isTransitioningRef.current) {
      setState('idle');
      return;
    }

    isTransitioningRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    }
    isSessionActiveRef.current = false;
    isTransitioningRef.current = false;
    setState('idle');
  }, []);

  const toggleListening = useCallback(() => {
    const now = Date.now();
    if (now - lastToggleTimeRef.current < 250) return;
    if (isSessionActiveRef.current || state === 'listening') {
      stopListening();
    } else {
      startListening();
    }
  }, [state, startListening, stopListening]);

  // Strict Male-Only Browser SpeechSynthesis Fallback (NEVER falls back to female voice)
  const speakViaBrowserMaleFallback = useCallback(
    (
      cleanText: string,
      lang: Language,
      settings: VoiceSettings,
      requestId: number,
      reasonNote?: string
    ) => {
      if (!synthRef.current) {
        setState('idle');
        return;
      }

      synthRef.current.cancel();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.resume();
      }

      const allVoices = synthRef.current.getVoices().length ? synthRef.current.getVoices() : availableVoices;
      const maleCandidates = allVoices
        .filter(isMaleVoiceCandidate)
        .sort((a, b) => rankVoiceForJarvis(b, lang) - rankVoiceForJarvis(a, lang));

      let selectedVoice: SpeechSynthesisVoice | undefined;
      if (settings.voiceURI) {
        selectedVoice = maleCandidates.find((v) => v.voiceURI === settings.voiceURI);
      }
      if (!selectedVoice) {
        selectedVoice = maleCandidates[0];
      }

      if (!selectedVoice) {
        // Strictly refuse to silently fall back to a female browser voice
        setActiveTtsEngineLabel(
          reasonNote || 'No local male browser voice — Select a billing-enabled API key in Settings > Secrets'
        );
        setState('idle');
        return;
      }

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.voice = selectedVoice;
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-GB';
      utterance.rate = Math.max(0.75, Math.min(1.25, settings.rate || 0.88));
      utterance.pitch = Math.max(0.65, Math.min(0.95, settings.pitch || 0.78));
      utterance.volume = Math.max(0.1, Math.min(1.0, settings.volume || 1.0));

      setActiveTtsEngineLabel(
        reasonNote
          ? `Browser Male (${selectedVoice.name}) · ${reasonNote}`
          : `Browser Male (${selectedVoice.name} · ${utterance.rate.toFixed(2)}x)`
      );

      utterance.onstart = () => {
        if (speechRequestIdRef.current === requestId) setState('speaking');
      };
      utterance.onend = () => {
        if (speechRequestIdRef.current === requestId) setState('idle');
      };
      utterance.onerror = () => {
        if (speechRequestIdRef.current === requestId) setState('idle');
      };

      synthRef.current.speak(utterance);
    },
    [availableVoices]
  );

  // Unified Deep Robotic Male AI Voice Engine (Gemini 3.8 Neural Male TTS primary + session cache)
  const speakInternal = useCallback(
    async (text: string, lang: Language, settings: VoiceSettings, forceRetry = false) => {
      const cleanText = text
        .replace(/```[\s\S]*?```/g, ' Code block displayed on HUD. ')
        .replace(/[*#_`]/g, '')
        .replace(/\[.*?\]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanText) {
        setState('idle');
        return;
      }

      speechRequestIdRef.current += 1;
      const requestId = speechRequestIdRef.current;

      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }
      stopActiveNeuralAudio();
      if (synthRef.current) {
        synthRef.current.cancel();
      }

      const effectiveLang: Language = /[\u0900-\u097F]/.test(cleanText) ? 'hi' : lang;

      if (settings.provider === 'browser') {
        speakViaBrowserMaleFallback(cleanText, effectiveLang, settings, requestId);
        return;
      }

      const chosenVoice = settings.geminiVoice || 'Charon';
      const cacheKey = `${chosenVoice}|${effectiveLang}|${cleanText.slice(0, 1200)}`;
      const cached = clientWavCacheRef.current.get(cacheKey);

      const playWav = async (audioBase64: string, resolvedVoice: string) => {
        if (speechRequestIdRef.current !== requestId) return;
        setActiveTtsEngineLabel(
          `Gemini Neural Male (${resolvedVoice} · ${(settings.rate || 0.88).toFixed(2)}x)`
        );
        await playNeuralTtsWav(audioBase64, {
          rate: settings.rate || 0.88,
          volume: settings.volume ?? 1.0,
          metallicResonance: settings.metallicResonance !== false,
          onStart: () => {
            if (speechRequestIdRef.current === requestId) setState('speaking');
          },
          onEnd: () => {
            if (speechRequestIdRef.current === requestId) setState('idle');
          },
          onError: () => {
            if (speechRequestIdRef.current === requestId) setState('idle');
          },
        });
      };

      // Instant zero-quota replay if already synthesized this session
      if (cached) {
        try {
          setState('speaking');
          await playWav(cached.audioBase64, cached.voiceName);
          return;
        } catch {
          // fall through to network/fallback
        }
      }

      // Skip hammering server if free-tier daily quota was recently exhausted (unless user explicitly clicks Test)
      if (!forceRetry && neuralQuotaPausedUntilRef.current > Date.now()) {
        speakViaBrowserMaleFallback(
          cleanText,
          effectiveLang,
          settings,
          requestId,
          'Free-tier Neural TTS daily limit reached'
        );
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        setState('speaking');
        const response = await fetch('/api/jarvis/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleanText.slice(0, 1200),
            language: effectiveLang,
            voiceName: chosenVoice,
            forceRetry,
          }),
          signal: controller.signal,
        });

        if (speechRequestIdRef.current !== requestId) return;

        if (response.status === 429) {
          neuralQuotaPausedUntilRef.current = Date.now() + 10 * 60 * 1000;
          speakViaBrowserMaleFallback(
            cleanText,
            effectiveLang,
            settings,
            requestId,
            'Free-tier Neural TTS daily limit reached'
          );
          return;
        }

        if (!response.ok) {
          throw new Error(`Neural TTS returned HTTP ${response.status}`);
        }

        const data = await response.json();
        if (!data.audioBase64) {
          throw new Error('Neural TTS returned empty audio');
        }

        neuralQuotaPausedUntilRef.current = 0;
        const resolvedVoice = data.voiceName || chosenVoice;
        if (clientWavCacheRef.current.size >= 40) {
          const oldest = clientWavCacheRef.current.keys().next().value;
          if (oldest) clientWavCacheRef.current.delete(oldest);
        }
        clientWavCacheRef.current.set(cacheKey, {
          audioBase64: data.audioBase64,
          voiceName: resolvedVoice,
        });

        await playWav(data.audioBase64, resolvedVoice);
      } catch (err: any) {
        if (err?.name === 'AbortError' || speechRequestIdRef.current !== requestId) {
          return;
        }
        speakViaBrowserMaleFallback(cleanText, effectiveLang, settings, requestId);
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }
    },
    [speakViaBrowserMaleFallback]
  );

  const speakText = useCallback(
    (text: string, lang: Language = language) => {
      void speakInternal(text, lang, voiceSettingsRef.current, false);
    },
    [language, speakInternal]
  );

  const previewVoice = useCallback(
    (customText?: string, overrideSettings?: Partial<VoiceSettings>, previewLang?: Language) => {
      const merged: VoiceSettings = { ...voiceSettingsRef.current, ...overrideSettings };
      const sample =
        customText ||
        'Good evening, Sir. J.A.R.V.I.S. deep baritone voice synthesis is calibrated and operating at peak clarity. At your service, Sir.';
      const targetLang: Language = previewLang || (/[\u0900-\u097F]/.test(sample) ? 'hi' : 'en');
      neuralQuotaPausedUntilRef.current = 0;
      void speakInternal(sample, targetLang, merged, true);
    },
    [speakInternal]
  );

  return {
    state,
    setState,
    isSupported,
    transcriptPreview,
    errorMessage,
    startListening,
    stopListening,
    toggleListening,
    speakText,
    stopSpeaking,
    availableVoices,
    maleVoices,
    voiceSettings,
    updateVoiceSettings,
    previewVoice,
    activeTtsEngineLabel,
  };
}
