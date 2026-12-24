export type Language = 'en' | 'hi';

export type AssistantState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  language: Language;
  youtubeAction?: string | null;
  tvAction?: string | null;
  saveStatus?: SaveStatus;
}

export interface ConversationSummary {
  id: string;
  userId: string;
  title: string;
  language: Language;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserMemoryItem {
  id: string;
  userId: string;
  fact: string;
  category: 'preference' | 'profile' | 'project' | 'general';
  sourceConversationId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  channelTitle: string;
  thumbnail: string;
  duration?: string;
  views?: string;
  publishedTime?: string;
  category?: string;
}

export interface YouTubeCommand {
  action:
    | 'play'
    | 'search'
    | 'play_index'
    | 'next'
    | 'prev'
    | 'pause'
    | 'resume'
    | 'stop'
    | 'seek'
    | 'volume'
    | 'fullscreen'
    | 'cast'
    | null;
  query?: string | null;
  index?: number | null;
  seconds?: number | null;
  volumeLevel?: number | null;
  target?: 'local' | 'tv';
}

export type TvAction =
  | 'connect'
  | 'disconnect'
  | 'open_youtube'
  | 'play_media'
  | 'pause'
  | 'resume'
  | 'stop'
  | 'volume_up'
  | 'volume_down'
  | 'set_volume'
  | 'mute'
  | 'unmute'
  | 'scene'
  | null;

export interface TvCommand {
  action: TvAction;
  query?: string | null;
  volumeLevel?: number | null;
}

export type RedProtocolModuleId =
  | 'code_analysis'
  | 'network_education'
  | 'cyber_lab'
  | 'system_diagnostics'
  | 'ai_research'
  | 'personal_assistant';

export interface RedProtocolCommand {
  action: 'activate' | 'exit' | 'open_module' | null;
  module?: RedProtocolModuleId | null;
  prompt?: string | null;
}

export interface WhatsAppCommand {
  action: 'open' | 'compose' | 'send_selected' | null;
  recipientName?: string | null;
  messageText?: string | null;
}

export interface ArcadeCommand {
  action: 'open_arcade' | 'open_game' | 'show_scores' | null;
  gameId?: string | null;
}

export interface JarvisApiResponse {
  replyText: string;
  youtubeCommand?: YouTubeCommand | null;
  tvCommand?: TvCommand | null;
  redProtocolCommand?: RedProtocolCommand | null;
  whatsappCommand?: WhatsAppCommand | null;
  arcadeCommand?: ArcadeCommand | null;
  suggestedTitle?: string | null;
  extractedMemory?: {
    fact: string;
    category: 'preference' | 'profile' | 'project' | 'general';
  } | null;
  detectedLanguage?: Language;
  systemStatus?: string;
  error?: string;
}

export type SmartTvConnectionType = 'google_cast' | 'presentation' | 'bluetooth' | 'network_ip';

export interface SmartTvDevice {
  id: string;
  name: string;
  type: SmartTvConnectionType;
  status: 'available' | 'pairing' | 'connecting' | 'connected' | 'disconnected';
  ipAddress?: string;
  details?: string;
  isXiaomi?: boolean;
  dialSupported?: boolean;
  castSupported?: boolean;
  lastConnected?: string;
}

export interface TvDiagnosticLog {
  id: string;
  timestamp: string;
  statusTag: 'Discovering...' | 'Pairing...' | 'Connected' | 'Handshake' | 'Stream' | 'Standby' | 'Error';
  level: 'info' | 'handshake' | 'success' | 'warn' | 'error';
  message: string;
  details?: string;
}

export interface SmartTvState {
  status: 'disconnected' | 'connecting' | 'scanning' | 'pairing' | 'connected';
  connectedDevice: SmartTvDevice | null;
  connectionType: SmartTvConnectionType | null;
  isCastFrameworkAvailable: boolean;
  isBluetoothSupported: boolean;
  isPresentationSupported: boolean;
  availableDevices: SmartTvDevice[];
  playbackState: 'idle' | 'playing' | 'paused' | 'stopped';
  currentMediaTitle: string;
  currentVideoId: string | null;
  volume: number; // 0-100
  isMuted: boolean;
  lastLog: string;
  diagnosticLogs: TvDiagnosticLog[];
  error: string | null;
  pairingPinRequired: boolean;
  pairingDeviceName: string | null;
  activeScene: 'cinematic' | 'morning_news' | 'late_night' | 'party' | null;
}

export type GeminiMaleVoiceName = 'Charon' | 'Fenrir' | 'Puck';

export interface VoiceSettings {
  provider: 'gemini' | 'browser';
  geminiVoice: GeminiMaleVoiceName;
  voiceURI: string;
  rate: number; // default 0.88x
  pitch: number; // default 0.78 (low baritone)
  volume: number; // 0.0 - 1.0
  metallicResonance: boolean;
  version?: number;
}

export interface RedProtocolAuthStatus {
  locked: boolean;
  remainingMs: number;
  lockedUntil: number | null;
  serverNowMs?: number;
  consecutiveFailedAttempts: number;
  maxAttempts: number;
  remainingAttempts: number;
  sessionValid: boolean;
  idleTimeoutMinutes: number;
}

export interface RedProtocolFinding {
  title: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  detail: string;
  remediation: string;
}

export interface RedProtocolAnalysisResult {
  summary: string;
  riskLevel: 'critical' | 'high' | 'medium' | 'low' | 'informational';
  findings: RedProtocolFinding[];
  stepByStep: string[];
  correctedCode?: string | null;
  safeRecommendations: string[];
  spokenBriefing: string;
  modelUsed?: string;
}

export interface GmailMessagePreview {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  snippet: string;
  internalDateMs: number;
  receivedAtLabel: string;
  isUnread: boolean;
  bodyText?: string;
}

export interface WhatsAppNotificationItem {
  id: string;
  sender: string;
  preview: string | null;
  previewHidden: boolean;
  receivedAtIso: string;
  receivedAtMs: number;
  announced: boolean;
}

export interface WhatsAppContact {
  id: string;
  name: string;
  phoneDigits: string; // E.164 digits only (7-15 digits, e.g., 919876543210)
  label?: string; // e.g., "Work", "College", "Family"
}

export type WhatsAppComposerStage =
  | 'idle'
  | 'needs_contact'
  | 'needs_disambiguation'
  | 'recipient_not_found'
  | 'needs_message'
  | 'awaiting_confirmation'
  | 'handed_off_browser'
  | 'dispatched_to_companion'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export interface WhatsAppDispatchJob {
  id: string;
  recipientName: string;
  recipientPhoneDigits: string;
  status: 'queued' | 'claimed_by_companion' | 'handed_off_to_whatsapp' | 'delivered' | 'failed' | 'cancelled';
  statusDetail: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WhatsAppBridgeState {
  enabled: boolean;
  permissionGranted: boolean;
  companionConnected: boolean;
  companionDeviceName: string | null;
  companionKey: string | null;
  lastHeartbeatMs: number | null;
  recentJobs: WhatsAppDispatchJob[];
}

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
    cast?: any;
    chrome?: any;
    __onGCastApiAvailable?: (isAvailable: boolean) => void;
    PresentationRequest?: any;
  }
  interface Navigator {
    bluetooth?: any;
    contacts?: {
      select: (
        properties: string[],
        options?: { multiple?: boolean }
      ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    };
  }
}
