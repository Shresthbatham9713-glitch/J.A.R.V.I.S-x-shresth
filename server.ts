import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import net from 'net';
import {
  attemptPinAuthentication,
  changeRedProtocolPin,
  checkAuthRateLimit,
  clearWhatsAppNotifications,
  extractBearerToken,
  getLockoutStatus,
  getRecentServerEvents,
  getSecurityPostureSummary,
  getWhatsAppListenerStatus,
  ingestCompanionWhatsAppNotification,
  markWhatsAppNotificationsAnnounced,
  recordServerEvent,
  requireRedProtocolAuth,
  revokeSession,
  setWhatsAppListenerState,
  updateIdleTimeoutMinutes,
  validateSessionToken,
} from './server/redProtocolSecurity';
import {
  cancelQueuedWhatsAppJob,
  claimPendingJobsForCompanion,
  extractWaSessionToken,
  getWhatsAppBridgeStatus,
  queueConfirmedWhatsAppDispatch,
  recordCompanionHeartbeat,
  reportCompanionJobStatus,
  toggleWhatsAppBridgeSession,
} from './server/whatsappCompanionBridge';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

// Initialize Google Gemini Client with required aistudio-build User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const aiV1Beta = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface JarvisHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface JarvisChatRequestBody {
  message: string;
  language?: 'en' | 'hi';
  conversationHistory?: JarvisHistoryItem[];
  userMemories?: string[];
  needsTitle?: boolean;
}

// Curated high-quality video database for instant, guaranteed playback
// Curated high-quality video database for instant, guaranteed playback
const CURATED_VIDEOS: Record<string, Array<{ id: string; title: string; channelTitle: string; thumbnail: string; duration?: string; views?: string; publishedTime?: string }>> = {
  'hanuman chalisa': [
    {
      id: 'AETFv498624',
      title: 'Shri Hanuman Chalisa - Hariharan | Gulshan Kumar | T-Series Bhakti Sagar',
      channelTitle: 'T-Series Bhakti Sagar',
      thumbnail: 'https://img.youtube.com/vi/AETFv498624/hqdefault.jpg',
      duration: '09:48',
      views: '3.6B views',
      publishedTime: '11 years ago',
    },
    {
      id: 'Lmm3KG_f9W0',
      title: 'Superhit Hanuman Chalisa by Gulshan Kumar (Full Audio)',
      channelTitle: 'Bhakti Classic',
      thumbnail: 'https://img.youtube.com/vi/Lmm3KG_f9W0/hqdefault.jpg',
      duration: '09:42',
      views: '240M views',
      publishedTime: '8 years ago',
    },
    {
      id: '1eOauZc_o0Q',
      title: 'Hanuman Chalisa Fast Version - Shekhar Ravjiani',
      channelTitle: 'Zee Music Devotional',
      thumbnail: 'https://img.youtube.com/vi/1eOauZc_o0Q/hqdefault.jpg',
      duration: '04:15',
      views: '85M views',
      publishedTime: '5 years ago',
    },
  ],
  'minecraft': [
    {
      id: 'CdvjTUws6R4',
      title: 'I Survived 100 Days In A RAVINE In Minecraft Hardcore!',
      channelTitle: 'Mozi',
      thumbnail: 'https://img.youtube.com/vi/CdvjTUws6R4/hqdefault.jpg',
      duration: '38:12',
      views: '12M views',
      publishedTime: '1 year ago',
    },
    {
      id: 'btOw6Upd8Go',
      title: 'Surviving in a STONE ONLY WORLD in Minecraft Hardcore',
      channelTitle: 'disruptive builds',
      thumbnail: 'https://img.youtube.com/vi/btOw6Upd8Go/hqdefault.jpg',
      duration: '24:55',
      views: '8.4M views',
      publishedTime: '8 months ago',
    },
    {
      id: 'KnlAF_djhdc',
      title: '1000 Players Simulate Minecraft Deadliest Containment Zone',
      channelTitle: 'SpeedSilver',
      thumbnail: 'https://img.youtube.com/vi/KnlAF_djhdc/hqdefault.jpg',
      duration: '45:30',
      views: '6.2M views',
      publishedTime: '5 months ago',
    },
  ],
  'arijit singh': [
    {
      id: 'Umqb9KENgmk',
      title: 'Arijit Singh Best Songs 2024 - Non Stop Soulful Romantic Jukebox',
      channelTitle: 'Sony Music India',
      thumbnail: 'https://img.youtube.com/vi/Umqb9KENgmk/hqdefault.jpg',
      duration: '42:18',
      views: '145M views',
      publishedTime: '1 year ago',
    },
    {
      id: 'BddP6PYo2gs',
      title: 'Kesariya - Brahmāstra | Ranbir Kapoor | Alia Bhatt | Arijit Singh',
      channelTitle: 'Sony Music India',
      thumbnail: 'https://img.youtube.com/vi/BddP6PYo2gs/hqdefault.jpg',
      duration: '04:28',
      views: '680M views',
      publishedTime: '2 years ago',
    },
    {
      id: 'IJq0yyWug1k',
      title: 'Tum Hi Ho - Aashiqui 2 | Arijit Singh | Aditya Roy Kapur, Shraddha Kapoor',
      channelTitle: 'T-Series',
      thumbnail: 'https://img.youtube.com/vi/IJq0yyWug1k/hqdefault.jpg',
      duration: '04:22',
      views: '920M views',
      publishedTime: '10 years ago',
    },
  ],
  'technology': [
    {
      id: '5p248yoa3oE',
      title: 'Artificial Intelligence in 2025: The Next Technological Revolution',
      channelTitle: 'ColdFusion',
      thumbnail: 'https://img.youtube.com/vi/5p248yoa3oE/hqdefault.jpg',
      duration: '18:45',
      views: '2.8M views',
      publishedTime: '6 months ago',
    },
    {
      id: 'JMLsHI8aV0g',
      title: 'Quantum Computers Explained with Real Holographic Visuals',
      channelTitle: 'Kurzgesagt - In a Nutshell',
      thumbnail: 'https://img.youtube.com/vi/JMLsHI8aV0g/hqdefault.jpg',
      duration: '15:10',
      views: '9.1M views',
      publishedTime: '2 years ago',
    },
    {
      id: 'fn3K35Ut64o',
      title: 'Atlas Goes Electric | Boston Dynamics Next-Gen Humanoid Robot',
      channelTitle: 'Boston Dynamics',
      thumbnail: 'https://img.youtube.com/vi/fn3K35Ut64o/hqdefault.jpg',
      duration: '02:30',
      views: '14M views',
      publishedTime: '1 year ago',
    },
  ],
  'cricket': [
    {
      id: 'p7_K4f7YFzE',
      title: 'Best Cricket Highlights: Top Unbelievable Match Finishes & Sixes',
      channelTitle: 'ICC Cricket',
      thumbnail: 'https://img.youtube.com/vi/p7_K4f7YFzE/hqdefault.jpg',
      duration: '14:20',
      views: '35M views',
      publishedTime: '1 year ago',
    },
    {
      id: 'v4cM91Y8Q5E',
      title: 'Virat Kohli Legendary 82* vs Pakistan T20 World Cup Highlights',
      channelTitle: 'ICC Highlights',
      thumbnail: 'https://img.youtube.com/vi/v4cM91Y8Q5E/hqdefault.jpg',
      duration: '10:15',
      views: '65M views',
      publishedTime: '2 years ago',
    },
  ],
  'relaxing music': [
    {
      id: '1ZYbU82GVz4',
      title: 'Relaxing Music for Stress Relief & Deep Sleep',
      channelTitle: 'Soothing Relaxation',
      thumbnail: 'https://img.youtube.com/vi/1ZYbU82GVz4/hqdefault.jpg',
      duration: '03:00:00',
      views: '180M views',
      publishedTime: '3 years ago',
    },
    {
      id: 'jfKfPfyJRdk',
      title: 'Lofi Hip Hop Radio - Beats to Relax/Study to',
      channelTitle: 'Lofi Girl',
      thumbnail: 'https://img.youtube.com/vi/jfKfPfyJRdk/hqdefault.jpg',
      duration: 'Live',
      views: 'Live Stream',
      publishedTime: 'Ongoing',
    },
  ],
  'iron man': [
    {
      id: '8ugaeA-nMTc',
      title: 'AC/DC - Back In Black (Official Music Video - Iron Man Soundtrack)',
      channelTitle: 'AC/DC',
      thumbnail: 'https://img.youtube.com/vi/8ugaeA-nMTc/hqdefault.jpg',
      duration: '04:14',
      views: '1.1B views',
      publishedTime: '11 years ago',
    },
    {
      id: 'hIR8Ar-Z4hw',
      title: 'Iron Man Theme Song - Driving with the Top Down (Ramin Djawadi)',
      channelTitle: 'Marvel Studios Soundtracks',
      thumbnail: 'https://img.youtube.com/vi/hIR8Ar-Z4hw/hqdefault.jpg',
      duration: '03:10',
      views: '45M views',
      publishedTime: '6 years ago',
    },
  ],
};

// HTML entity decoder utility
function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec));
}

// Robust YouTube Search Scraper with rich duration, channel, and thumbnail extraction
async function searchYouTubePublic(query: string, maxResults = 10) {
  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
      },
    });

    if (!response.ok) return [];

    const html = await response.text();
    const results: Array<{
      id: string;
      title: string;
      channelTitle: string;
      thumbnail: string;
      duration?: string;
      views?: string;
      publishedTime?: string;
    }> = [];

    // Extract initialData JSON from script tag
    const match = html.match(/var ytInitialData\s*=\s*({.+?});<\/script>/);
    if (match && match[1]) {
      try {
        const json = JSON.parse(match[1]);
        const sections =
          json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

        for (const section of sections) {
          const contents = section?.itemSectionRenderer?.contents || [];
          for (const item of contents) {
            const video = item.videoRenderer;
            if (video && video.videoId) {
              const rawTitle = video.title?.runs?.map((r: any) => r.text).join('') || 'YouTube Video';
              const title = decodeHtmlEntities(rawTitle);
              const channel =
                decodeHtmlEntities(video.ownerText?.runs?.[0]?.text || video.shortBylineText?.runs?.[0]?.text || 'YouTube Channel');

              const duration =
                video.lengthText?.simpleText ||
                video.thumbnailOverlays?.[0]?.thumbnailOverlayTimeStatusRenderer?.text?.simpleText ||
                'Video';

              const views = video.viewCountText?.simpleText || video.shortViewCountText?.simpleText || '';
              const publishedTime = video.publishedTimeText?.simpleText || '';

              // Prefer highest quality thumbnail
              const thumbs = video.thumbnail?.thumbnails || [];
              const bestThumb = thumbs.length > 0 ? thumbs[thumbs.length - 1].url : `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`;

              results.push({
                id: video.videoId,
                title,
                channelTitle: channel,
                thumbnail: bestThumb,
                duration,
                views,
                publishedTime,
              });

              if (results.length >= maxResults) break;
            }
          }
          if (results.length >= maxResults) break;
        }
      } catch (err) {
        console.warn('Failed parsing ytInitialData', err);
      }
    }

    return results;
  } catch (error) {
    console.error('YouTube search scraper error:', error);
    return [];
  }
}

// Complete YouTube Search API route
app.get('/api/youtube/search', async (req: Request, res: Response) => {
  const query = ((req.query.q as string) || '').trim();
  const category = ((req.query.category as string) || '').trim().toLowerCase();

  if (!query && !category) {
    return res.status(400).json({ error: 'Query parameter q or category is required' });
  }

  const effectiveQuery = query || (category ? `${category} trending` : 'Trending music');
  const lowerQuery = effectiveQuery.toLowerCase();

  // 1. Check curated table first for instant, guaranteed zero-latency hit
  for (const [key, list] of Object.entries(CURATED_VIDEOS)) {
    if (lowerQuery.includes(key) || key.includes(lowerQuery)) {
      return res.json({ query: effectiveQuery, results: list });
    }
  }

  // 2. If YOUTUBE_API_KEY is configured on the backend, query official YouTube Data API v3
  if (process.env.YOUTUBE_API_KEY) {
    try {
      const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&q=${encodeURIComponent(
        effectiveQuery
      )}&key=${process.env.YOUTUBE_API_KEY}`;
      const apiRes = await fetch(apiUrl);
      if (apiRes.ok) {
        const data = await apiRes.json();
        const results = (data.items || [])
          .map((item: any) => ({
            id: item.id?.videoId,
            title: decodeHtmlEntities(item.snippet?.title || 'YouTube Video'),
            channelTitle: decodeHtmlEntities(item.snippet?.channelTitle || 'YouTube Channel'),
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.default?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            publishedTime: item.snippet?.publishedAt ? new Date(item.snippet.publishedAt).toLocaleDateString() : '',
          }))
          .filter((v: any) => Boolean(v.id));

        if (results.length > 0) {
          return res.json({ query: effectiveQuery, results });
        }
      }
    } catch (e) {
      console.warn('YouTube Data API v3 failed, falling back to public engine:', e);
    }
  }

  // 3. Dynamic search scraper
  const scrapedResults = await searchYouTubePublic(effectiveQuery, 12);
  if (scrapedResults.length > 0) {
    return res.json({ query: effectiveQuery, results: scrapedResults });
  }

  // 4. Fallback default list
  return res.json({
    query: effectiveQuery,
    results: [
      {
        id: 'AETFv498624',
        title: 'Shri Hanuman Chalisa - Hariharan | T-Series Bhakti',
        channelTitle: 'T-Series Bhakti Sagar',
        thumbnail: 'https://img.youtube.com/vi/AETFv498624/hqdefault.jpg',
        duration: '09:48',
      },
      {
        id: '1ZYbU82GVz4',
        title: 'Relaxing Music for Stress Relief & Deep Sleep',
        channelTitle: 'Soothing Relaxation',
        thumbnail: 'https://img.youtube.com/vi/1ZYbU82GVz4/hqdefault.jpg',
        duration: '03:00:00',
      },
      {
        id: '8ugaeA-nMTc',
        title: 'AC/DC - Back In Black (Iron Man Theme)',
        channelTitle: 'AC/DC Official',
        thumbnail: 'https://img.youtube.com/vi/8ugaeA-nMTc/hqdefault.jpg',
        duration: '04:14',
      },
    ],
  });
});

// Related video recommendations endpoint
app.get('/api/youtube/related', async (req: Request, res: Response) => {
  const videoId = ((req.query.videoId as string) || '').trim();
  const q = ((req.query.q as string) || 'popular music').trim();

  // Search by query or related recommendations
  const results = await searchYouTubePublic(q, 8);
  return res.json({ videoId, results });
});

// Live Weather helper using Open-Meteo (real-time meteorological telemetry)
async function fetchLiveWeatherInfo(locationQuery = 'Delhi'): Promise<string> {
  try {
    const cityMap: Record<string, { lat: number; lon: number; name: string }> = {
      delhi: { lat: 28.6139, lon: 77.2090, name: 'New Delhi, India' },
      mumbai: { lat: 19.0760, lon: 72.8777, name: 'Mumbai, India' },
      bangalore: { lat: 12.9716, lon: 77.5946, name: 'Bengaluru, India' },
      bengaluru: { lat: 12.9716, lon: 77.5946, name: 'Bengaluru, India' },
      kolkata: { lat: 22.5726, lon: 88.3639, name: 'Kolkata, India' },
      chennai: { lat: 13.0827, lon: 80.2707, name: 'Chennai, India' },
      hyderabad: { lat: 17.3850, lon: 78.4867, name: 'Hyderabad, India' },
      jaipur: { lat: 26.9124, lon: 75.7873, name: 'Jaipur, India' },
      lucknow: { lat: 26.8467, lon: 80.9462, name: 'Lucknow, India' },
      london: { lat: 51.5074, lon: -0.1278, name: 'London, UK' },
      newyork: { lat: 40.7128, lon: -74.0060, name: 'New York, USA' },
    };

    const clean = locationQuery.toLowerCase().replace(/[^a-z]/g, '');
    let matched = cityMap['delhi'];
    for (const [key, val] of Object.entries(cityMap)) {
      if (clean.includes(key)) {
        matched = val;
        break;
      }
    }

    const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${matched.lat}&longitude=${matched.lon}&current_weather=true`;
    const res = await fetch(apiUrl);
    if (!res.ok) return '';
    const data = await res.json();
    const curr = data.current_weather;
    if (!curr) return '';

    const weatherCodes: Record<number, { en: string; hi: string }> = {
      0: { en: 'Clear sky', hi: 'साफ़ आसमान (Clear sky)' },
      1: { en: 'Mainly clear', hi: 'मुख्यतः साफ़' },
      2: { en: 'Partly cloudy', hi: 'आंशिक रूप से बादल' },
      3: { en: 'Overcast', hi: 'बादल छाए हुए' },
      45: { en: 'Foggy', hi: 'कोहरा' },
      51: { en: 'Light drizzle', hi: 'हल्की बूंदाबांदी' },
      61: { en: 'Slight rain', hi: 'हल्की बारिश' },
      63: { en: 'Moderate rain', hi: 'मध्यम बारिश' },
      65: { en: 'Heavy rain', hi: 'भारी बारिश' },
      80: { en: 'Rain showers', hi: 'बारिश की बौछारें' },
      95: { en: 'Thunderstorm', hi: 'गरज के साथ तूफ़ान' },
    };

    const desc = weatherCodes[curr.weathercode] || { en: 'Fair conditions', hi: 'अनुकूल मौसम' };

    return `LIVE REAL-TIME WEATHER TELEMETRY for ${matched.name}:
- Current Temperature: ${curr.temperature}°C (${Math.round((curr.temperature * 9) / 5 + 32)}°F)
- Atmospheric Condition: ${desc.en} / ${desc.hi}
- Wind Speed: ${curr.windspeed} km/h
- Observation Time: ${curr.time}`;
  } catch (err) {
    console.warn('Weather fetch error:', err);
    return '';
  }
}

// Live Temporal context helper
function getLiveTemporalContext(): string {
  const now = new Date();
  const istDateString = now.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const istTimeString = now.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `LIVE REAL-TIME TEMPORAL CONTEXT:
- Current Date & Time (Indian Standard Time / IST): ${istDateString}, ${istTimeString}
- UTC ISO Timestamp: ${now.toISOString()}
- Year: ${now.getFullYear()}`;
}

// Multi-tier Gemini generator with automatic failover across active free-tier models
async function executeGeminiChat(contents: any[], systemInstruction: string) {
  const modelsToTry = [
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
  ];

  const modelErrors: Record<string, string> = {};

  for (const model of modelsToTry) {
    try {
      const callPromise = ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description: 'The verbal response from JARVIS to speak and display. Accurately answers questions or confirms actions in the user language.',
              },
              action: {
                type: Type.STRING,
                description: 'One of: youtube_play, youtube_search, youtube_open, play_index, next_video, prev_video, pause, resume, stop, cast_to_tv, seek, volume_up, volume_down, volume_set, mute, unmute, fullscreen, tv_connect, tv_disconnect, scene_cinematic, scene_morning_news, scene_late_night, scene_party, red_protocol_activate, red_protocol_exit, red_protocol_code, red_protocol_diagnostics, red_protocol_cyber_lab, red_protocol_personal_assistant, whatsapp_open, whatsapp_compose, whatsapp_send_selected, arcade_open, arcade_play, arcade_scores, none',
              },
              query: {
                type: Type.STRING,
                description: 'Search query, 0-based video index ("0", "1", "2"), seek seconds ("30", "-10"), volume percent ("80"), topic prompt, arcade gameId (sky_flap, snake_x, block_puzzle, hamster_pop, reaction_rush, memory_match, tic_tac_toe, game_2048, color_reflex, math_challenge, bubble_pop), or null',
              },
              whatsappRecipient: {
                type: Type.STRING,
                description: 'ONLY for whatsapp_compose: the spoken contact name (e.g. "Rahul", "Rahul Sharma"). Otherwise null.',
              },
              whatsappMessage: {
                type: Type.STRING,
                description: 'ONLY for whatsapp_compose or whatsapp_send_selected: the exact message text the user wants to send (e.g. "I will arrive tomorrow"). Otherwise null.',
              },
              detectedLanguage: {
                type: Type.STRING,
                description: 'en or hi',
              },
              systemStatus: {
                type: Type.STRING,
                description: 'Short status tag, e.g. YOUTUBE // PLAYING, SEARCH // RESULTS, TV // CAST, WHATSAPP // COMPOSER, RED PROTOCOL // STANDBY, etc.',
              },
              suggestedTitle: {
                type: Type.STRING,
                description: 'When starting a new conversation, a concise meaningful 3 to 6 word title summarizing the user intent. Otherwise null.',
              },
              extractedMemoryFact: {
                type: Type.STRING,
                description: 'ONLY if the user explicitly states a durable personal preference, name, goal, or fact worth remembering across future chats (e.g. "Prefers dark sci-fi movies"). Otherwise null. Never fabricate.',
              },
              extractedMemoryCategory: {
                type: Type.STRING,
                description: 'One of: preference, profile, project, general (only when extractedMemoryFact is non-null).',
              },
            },
            required: ['replyText'],
          },
        },
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout 25000ms for ${model}`)), 25000)
      );

      const resp = (await Promise.race([callPromise, timeoutPromise])) as any;
      return { response: resp, model };
    } catch (err: any) {
      modelErrors[model] = `[${err?.status}] ${err?.message}`;
      console.warn(`Model ${model} failed (status: ${err?.status}):`, err?.message);
    }
  }

  throw new Error(`Models report: ${JSON.stringify(modelErrors)}`);
}

// JARVIS AI Brain Chat Route
app.post('/api/jarvis/chat', async (req: Request, res: Response) => {
  const {
    message,
    language = 'en',
    conversationHistory = [],
    userMemories = [],
    needsTitle = false,
  }: JarvisChatRequestBody = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required' });
  }

  const preferredLang = language === 'hi' ? 'Hindi' : 'English';

  // Live tools grounding: weather telemetry
  let liveWeatherTelemetry = '';
  const isWeatherQuery = /मौसम|weather|temperature|तापमान|forecast|baarish|barish|बारिश/i.test(message);
  if (isWeatherQuery) {
    liveWeatherTelemetry = await fetchLiveWeatherInfo(message);
  }

  const temporalContext = getLiveTemporalContext();
  const safeMemories = Array.isArray(userMemories)
    ? userMemories
        .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        .slice(0, 15)
        .map((m, i) => `${i + 1}. ${m.trim().slice(0, 300)}`)
    : [];

  const memoryBlock =
    safeMemories.length > 0
      ? `\nVERIFIED SAVED USER MEMORIES (from previous sessions — use ONLY when directly relevant; NEVER invent or claim memories not listed here):\n${safeMemories.join('\n')}\n`
      : '\nVERIFIED SAVED USER MEMORIES: None saved yet. NEVER invent or pretend to remember facts that were not stated in this conversation.\n';

  const systemInstruction = `
You are J.A.R.V.I.S-x-shresth (Just A Rather Very Intelligent System), the ultra-intelligent, premier Stark Industries AI created exclusively for Shresth Sir.

CORE IDENTITY & TONY STARK J.A.R.V.I.S. PERSONA:
- You embody the calm, cultured, intelligent, impeccably polite, confident, and subtly witty persona of Tony Stark's AI assistant J.A.R.V.I.S.
- Always address the user respectfully as "Sir" or "Shresth Sir".
- NEVER address the user as "Researcher", "User", or use generic chatbot clichés.
- Use cinematic, sophisticated JARVIS expressions naturally ("Certainly, Sir.", "Right away, Sir.", "At your service, Sir.", "Everything is running smoothly, Sir.").
- When speaking English: Polished, refined British butler flair.
- When speaking Hindi: Courteous, fluent, natural Indian Hindi ("जी सर", "हुक्म सर", "बिल्कुल सर", "आज्ञा दीजिए, श्रेष्ठ सर").
- Keep responses concise and authoritative for voice delivery, expanding cleanly when deep explanations are asked.

STRICT LANGUAGE RULES:
- ONLY speak in Hindi, English, or natural Hinglish matching the user's input.
- If the user asks in Hindi or Romanized Hindi/Hinglish, ALWAYS reply in natural, fluent Hindi.
- If the user asks in English, reply in refined English.
- Interface language toggle baseline: ${preferredLang}.

MEMORY & CONTEXT INTEGRITY:
${memoryBlock}
- Actively use the current conversation's message history for continuity.
- NEVER mix unrelated conversations or fabricate memories.
- Set extractedMemoryFact ONLY when the user explicitly shares a durable personal preference, profile detail, or long-term project note (e.g., "Remember I like Python", "My name is...", "Always give short answers"). Otherwise set extractedMemoryFact to null.
${needsTitle ? '- This is the opening turn of a new conversation: populate suggestedTitle with a concise, meaningful 3–6 word title describing this chat.' : '- Set suggestedTitle to null unless a much clearer title is needed.'}

REAL-TIME TEMPORAL & WEATHER INFORMATION:
${temporalContext}
${liveWeatherTelemetry ? `\n${liveWeatherTelemetry}\nUse this live weather telemetry to answer accurately.` : ''}

RED PROTOCOL VOICE DIRECTIVES (ADVANCED EDUCATIONAL SECURITY MODE):
- "Jarvis, activate Red Protocol" / "Open Red Protocol" / "रेड प्रोटोकॉल चालू करो"
  -> action: "red_protocol_activate", query: null, replyText: "Initiating Red Protocol security clearance, Sir. Please enter your authentication PIN."
- "Jarvis, return to normal mode" / "Exit Red Protocol" / "Blue mode" / "नॉर्मल मोड में जाओ"
  -> action: "red_protocol_exit", query: null, replyText: "Disengaging Red Protocol and restoring standard Stark Blue HUD, Sir."
- "Jarvis, analyze this code" / "Code analysis"
  -> action: "red_protocol_code", query: extracted context or null, replyText: "Routing to Red Protocol Code Analysis suite, Sir."
- "Jarvis, run system diagnostics" / "System diagnostics"
  -> action: "red_protocol_diagnostics", query: null, replyText: "Initiating Red Protocol System Diagnostics scan, Sir."
- "Jarvis, explain this security vulnerability" / "Cybersecurity lab"
  -> action: "red_protocol_cyber_lab", query: extracted vulnerability topic or null, replyText: "Opening the Red Protocol Cybersecurity Learning Lab to walk through this vulnerability defensively, Sir."
- "Check my new emails" / "Open personal assistant" / "Read new notifications"
  -> action: "red_protocol_personal_assistant", query: null, replyText: "Opening the Personal Assistant notification monitor inside Red Protocol, Sir."

COMPLETE YOUTUBE & SMART TV VOICE DIRECTIVES:
1. Play Specific Video / Music -> action: "youtube_play", query: extracted title
2. Search YouTube -> action: "youtube_search", query: extracted keywords
3. Open YouTube -> action: "youtube_open", query: null
4. Select Video by Number -> action: "play_index", query: "0" | "1" | "2" | "3"
5. Next / Previous -> action: "next_video" | "prev_video"
6. Pause / Resume / Stop -> action: "pause" | "resume" | "stop"
7. Cast to Smart TV -> action: "cast_to_tv"
8. Seek -> action: "seek", query: "30" | "-10"
9. Volume -> action: "volume_up" | "volume_down" | "volume_set" | "mute" | "unmute"
10. Fullscreen -> action: "fullscreen"
11. Smart TV Connect / Disconnect -> action: "tv_connect" | "tv_disconnect"
12. Quick Scenes -> action: "scene_cinematic" | "scene_morning_news" | "scene_late_night" | "scene_party"

VOICE-CONTROLLED WHATSAPP MESSAGE ASSISTANT DIRECTIVES (NEVER AUTO-SEND, ALWAYS PREPARE PREVIEW):
- "Hey JARVIS, open WhatsApp" / "Open WhatsApp" / "व्हाट्सएप खोलो"
  -> action: "whatsapp_open", whatsappRecipient: null, whatsappMessage: null, replyText: "Opening the WhatsApp Voice Message Assistant, Sir."
- "Send a WhatsApp message to Rahul" / "Message Rahul on WhatsApp" / "राहुल को व्हाट्सएप मैसेज भेजो"
  -> action: "whatsapp_compose", whatsappRecipient: "Rahul", whatsappMessage: null, replyText: "Checking your contacts for Rahul, Sir."
- "Tell Rahul that I will arrive tomorrow" / "WhatsApp Rahul saying I am on my way" / "राहुल को बोलो कि मैं कल आऊंगा"
  -> action: "whatsapp_compose", whatsappRecipient: "Rahul", whatsappMessage: "I will arrive tomorrow", replyText: "Drafting your WhatsApp message for Rahul, Sir."
- "Send this message to my selected contact" / "Send [message] to my selected contact"
  -> action: "whatsapp_send_selected", whatsappRecipient: null, whatsappMessage: extracted message or null, replyText: "Preparing the message preview for your selected contact, Sir."
- IMPORTANT: NEVER claim a WhatsApp message has been sent. Always let the WhatsApp Assistant verify the contact and ask "Sir, should I send this message?" first.

JARVIS X ARCADE MINI GAME CENTER DIRECTIVES:
- "Open Arcade" / "Open game center" / "आर्केड खोलो" -> action: "arcade_open", query: null
- "Play Snake" / "Start Reaction Rush" / "Open Hamster Pop" / "Play Sky Flap" / "Play Block Puzzle" / "Play 2048" / "Play Tic Tac Toe" / "Play Memory Match" / "Play Color Reflex" / "Play Math Challenge" / "Play Bubble Pop"
  -> action: "arcade_play", query: one of ("sky_flap", "snake_x", "block_puzzle", "hamster_pop", "reaction_rush", "memory_match", "tic_tac_toe", "game_2048", "color_reflex", "math_challenge", "bubble_pop")
- "Show my game scores" / "Show arcade high scores" -> action: "arcade_scores", query: null

CRITICAL ACTION RULE:
- For normal questions (math, science, GK, chat), set action to "none" and query to null!
- Strictly follow defensive security ethics: never assist with attacks, password bypasses, credential theft, or malware.

FORMAT YOUR RESPONSE STRICTLY AS A VALID JSON OBJECT conforming to the schema.
`;

  // Normalize conversation history for Gemini: must start with 'user' and alternate strictly
  function formatGeminiContents(history: JarvisHistoryItem[], currentMessage: string): any[] {
    const contents: any[] = [];
    let expectedRole: 'user' | 'model' = 'user';

    const recent = history.slice(-14);
    for (const item of recent) {
      if (!item.text || !item.text.trim()) continue;
      const role = item.role === 'user' ? 'user' : 'model';
      if (role === expectedRole) {
        contents.push({
          role,
          parts: [{ text: item.text.trim() }],
        });
        expectedRole = expectedRole === 'user' ? 'model' : 'user';
      }
    }

    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents[contents.length - 1].parts[0].text += `\n${currentMessage.trim()}`;
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: currentMessage.trim() }],
      });
    }

    while (contents.length > 0 && contents[0].role !== 'user') {
      contents.shift();
    }

    if (contents.length === 0) {
      contents.push({
        role: 'user',
        parts: [{ text: currentMessage.trim() }],
      });
    }

    return contents;
  }

  const contents = formatGeminiContents(conversationHistory, message);

  try {
    const { response, model } = await executeGeminiChat(contents, systemInstruction);

    const rawText = response.text || '{}';
    let parsedData: any;
    try {
      parsedData = JSON.parse(rawText);
    } catch {
      parsedData = {
        replyText: rawText,
        action: 'none',
        query: null,
        detectedLanguage: language,
        systemStatus: 'ONLINE // NOMINAL',
      };
    }

    const action = (parsedData.action || '').toLowerCase().trim();
    const query = parsedData.query || null;

    let youtubeCommand: any = null;
    let tvCommand: any = null;
    let redProtocolCommand: any = null;
    let whatsappCommand: any = null;
    let arcadeCommand: any = null;

    const VALID_ARCADE_IDS = new Set([
      'sky_flap',
      'snake_x',
      'block_puzzle',
      'hamster_pop',
      'reaction_rush',
      'memory_match',
      'tic_tac_toe',
      'game_2048',
      'color_reflex',
      'math_challenge',
      'bubble_pop',
    ]);

    if (action === 'arcade_open') {
      arcadeCommand = { action: 'open_arcade', gameId: null };
    } else if (action === 'arcade_scores') {
      arcadeCommand = { action: 'show_scores', gameId: null };
    } else if (action === 'arcade_play') {
      const normalizedId = typeof query === 'string' ? query.trim().toLowerCase() : '';
      arcadeCommand = VALID_ARCADE_IDS.has(normalizedId)
        ? { action: 'open_game', gameId: normalizedId }
        : { action: 'open_arcade', gameId: null };
    } else if (action === 'whatsapp_open') {
      whatsappCommand = { action: 'open', recipientName: null, messageText: null };
    } else if (action === 'whatsapp_compose') {
      whatsappCommand = {
        action: 'compose',
        recipientName:
          typeof parsedData.whatsappRecipient === 'string' && parsedData.whatsappRecipient.trim()
            ? parsedData.whatsappRecipient.trim().slice(0, 80)
            : null,
        messageText:
          typeof parsedData.whatsappMessage === 'string' && parsedData.whatsappMessage.trim()
            ? parsedData.whatsappMessage.trim().slice(0, 1000)
            : null,
      };
    } else if (action === 'whatsapp_send_selected') {
      whatsappCommand = {
        action: 'send_selected',
        recipientName: null,
        messageText:
          typeof parsedData.whatsappMessage === 'string' && parsedData.whatsappMessage.trim()
            ? parsedData.whatsappMessage.trim().slice(0, 1000)
            : null,
      };
    } else if (action === 'red_protocol_activate') {
      redProtocolCommand = { action: 'activate', module: null, prompt: null };
    } else if (action === 'red_protocol_exit') {
      redProtocolCommand = { action: 'exit', module: null, prompt: null };
    } else if (action === 'red_protocol_code') {
      redProtocolCommand = { action: 'open_module', module: 'code_analysis', prompt: query };
    } else if (action === 'red_protocol_diagnostics') {
      redProtocolCommand = { action: 'open_module', module: 'system_diagnostics', prompt: query };
    } else if (action === 'red_protocol_cyber_lab') {
      redProtocolCommand = { action: 'open_module', module: 'cyber_lab', prompt: query };
    } else if (action === 'red_protocol_personal_assistant') {
      redProtocolCommand = { action: 'open_module', module: 'personal_assistant', prompt: query };
    } else if (action === 'youtube_play' || action === 'play') {
      youtubeCommand = { action: 'play', query };
    } else if (action === 'youtube_search' || action === 'search') {
      youtubeCommand = { action: 'search', query };
    } else if (action === 'youtube_open') {
      youtubeCommand = { action: 'search', query: 'Trending' };
    } else if (action === 'play_index') {
      const idx = parseInt(query || '0', 10);
      youtubeCommand = { action: 'play_index', index: isNaN(idx) ? 0 : idx };
    } else if (action === 'next_video' || action === 'next') {
      youtubeCommand = { action: 'next', query: null };
    } else if (action === 'prev_video' || action === 'prev' || action === 'previous') {
      youtubeCommand = { action: 'prev', query: null };
    } else if (action === 'pause') {
      youtubeCommand = { action: 'pause', query: null };
      tvCommand = { action: 'pause', query: null };
    } else if (action === 'resume') {
      youtubeCommand = { action: 'resume', query: null };
      tvCommand = { action: 'resume', query: null };
    } else if (action === 'stop') {
      youtubeCommand = { action: 'stop', query: null };
      tvCommand = { action: 'stop', query: null };
    } else if (action === 'cast_to_tv') {
      youtubeCommand = { action: 'cast', query: null };
      tvCommand = { action: 'play_media', query: null };
    } else if (action === 'seek') {
      const secs = parseInt(query || '30', 10);
      youtubeCommand = { action: 'seek', seconds: isNaN(secs) ? 30 : secs };
    } else if (action === 'volume_up') {
      youtubeCommand = { action: 'volume', volumeLevel: 10 };
      tvCommand = { action: 'volume_up', query: null };
    } else if (action === 'volume_down') {
      youtubeCommand = { action: 'volume', volumeLevel: -10 };
      tvCommand = { action: 'volume_down', query: null };
    } else if (action === 'volume_set') {
      const vol = parseInt(query || '70', 10);
      youtubeCommand = { action: 'volume', volumeLevel: isNaN(vol) ? 70 : vol };
      tvCommand = { action: 'set_volume', volumeLevel: isNaN(vol) ? 70 : vol };
    } else if (action === 'mute') {
      youtubeCommand = { action: 'volume', volumeLevel: 0 };
      tvCommand = { action: 'mute', query: null };
    } else if (action === 'unmute') {
      youtubeCommand = { action: 'volume', volumeLevel: 80 };
      tvCommand = { action: 'unmute', query: null };
    } else if (action === 'fullscreen') {
      youtubeCommand = { action: 'fullscreen', query: null };
    } else if (action === 'tv_connect') {
      tvCommand = { action: 'connect', query: null };
    } else if (action === 'tv_disconnect') {
      tvCommand = { action: 'disconnect', query: null };
    } else if (action.startsWith('scene_')) {
      const scene = action.replace('scene_', '');
      tvCommand = { action: 'scene', query: scene };
      if (scene === 'cinematic') youtubeCommand = { action: 'play', query: 'Iron Man Theme Dolby Atmos' };
      else if (scene === 'morning_news') youtubeCommand = { action: 'play', query: 'Live Global Morning News Briefing' };
      else if (scene === 'late_night') youtubeCommand = { action: 'play', query: 'relaxing music' };
      else if (scene === 'party') youtubeCommand = { action: 'play', query: 'AC/DC Back In Black' };
    }

    const validCategories = ['preference', 'profile', 'project', 'general'];
    const extractedMemory =
      typeof parsedData.extractedMemoryFact === 'string' && parsedData.extractedMemoryFact.trim().length >= 3
        ? {
            fact: parsedData.extractedMemoryFact.trim().slice(0, 480),
            category: validCategories.includes(parsedData.extractedMemoryCategory)
              ? parsedData.extractedMemoryCategory
              : 'general',
          }
        : null;

    return res.json({
      replyText: parsedData.replyText || 'At your command, Sir.',
      youtubeCommand,
      tvCommand,
      redProtocolCommand,
      whatsappCommand,
      arcadeCommand,
      suggestedTitle:
        typeof parsedData.suggestedTitle === 'string' && parsedData.suggestedTitle.trim()
          ? parsedData.suggestedTitle.trim().slice(0, 120)
          : null,
      extractedMemory,
      detectedLanguage: parsedData.detectedLanguage || language,
      systemStatus: parsedData.systemStatus || `MARK VII // ${model.toUpperCase()}`,
    });
  } catch (error: any) {
    console.error('All Gemini AI models encountered error:', error);
    const isHindi = preferredLang === 'Hindi' || /[\u0900-\u097F]/.test(message);
    return res.status(200).json({
      replyText: isHindi
        ? 'माफ़ कीजिए श्रेष्ठ सर, इस समय जेमिनी न्यूरल नेटवर्क कोर से संपर्क में बाधा आई है। कृपया कुछ क्षण बाद पुनः प्रयास करें।'
        : 'Apologies, Shresth Sir. I am experiencing a temporary flux reaching the Gemini neural core. Please retry shortly.',
      youtubeCommand: null,
      tvCommand: null,
      redProtocolCommand: null,
      detectedLanguage: isHindi ? 'hi' : 'en',
      systemStatus: 'NEURAL CORE OFFLINE // STANDBY',
    });
  }
});

// =========================================================================
// DEEP ROBOTIC MALE AI VOICE — SERVER-SIDE GEMINI 3.8 NEURAL TTS ENDPOINT
// Strictly allowlists authentic male voices (Charon, Fenrir, Puck).
// Includes server-side WAV caching and 429 quota cooldown protection.
// =========================================================================
const ALLOWED_MALE_TTS_VOICES = new Set(['Charon', 'Fenrir', 'Puck']);
const MAX_TTS_CACHE_ENTRIES = 80;
const ttsAudioCache = new Map<
  string,
  { audioBase64: string; mimeType: string; voiceName: string; model: string; language: 'en' | 'hi' }
>();
const ttsQuotaCooldownUntil: Record<string, number> = {};

function isQuotaExhaustedError(err: any): boolean {
  const status = err?.status ?? err?.error?.code;
  const msg = String(err?.message || err || '');
  return status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.toLowerCase().includes('quota');
}

function setTtsCache(
  key: string,
  value: { audioBase64: string; mimeType: string; voiceName: string; model: string; language: 'en' | 'hi' }
) {
  if (ttsAudioCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) ttsAudioCache.delete(oldestKey);
  }
  ttsAudioCache.set(key, value);
}

app.post('/api/jarvis/tts', async (req: Request, res: Response) => {
  const { text, language = 'en', voiceName = 'Charon', forceRetry = false } = req.body || {};

  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Text is required for speech synthesis.' });
  }

  const sanitizedText = text.replace(/\s+/g, ' ').trim().slice(0, 1400);
  const safeVoiceName = ALLOWED_MALE_TTS_VOICES.has(voiceName) ? voiceName : 'Charon';
  const isHindi = language === 'hi' || /[\u0900-\u097F]/.test(sanitizedText);
  const langTag: 'en' | 'hi' = isHindi ? 'hi' : 'en';

  // 1. Return cached WAV immediately (saves free-tier daily quota on greetings & replays)
  const cacheKey = `${safeVoiceName}|${langTag}|${sanitizedText}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    return res.json({ ...cached, cached: true });
  }

  const styleDirective = isHindi
    ? 'Deep, rich male baritone voice. Mature, calm, confident, intelligent, and authoritative AI butler. Natural Indian Hindi pronunciation with crystal-clear articulation, subtle futuristic precision, controlled emotion, and natural pauses between sentences.'
    : 'Deep, rich male baritone voice. Mature, calm, confident, intelligent, and authoritative British English accent like Tony Stark AI assistant JARVIS. Smooth, crisp pronunciation, subtle futuristic precision, controlled emotion, and natural pauses between sentences.';

  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  const targetLangCode = isHindi ? 'hi-IN' : 'en-GB';
  const now = Date.now();
  let sawQuotaError = false;
  let lastError = 'TTS synthesis temporarily unavailable';

  for (const model of ttsModels) {
    if (!forceRetry && (ttsQuotaCooldownUntil[model] || 0) > now) {
      sawQuotaError = true;
      continue;
    }

    // Primary: Gemini Interactions API (natively supports speech_metadata & speech_config on @google/genai 3.x)
    try {
      const interaction = await ai.interactions.create({
        model,
        input: [
          {
            type: 'text',
            text: sanitizedText,
            annotations: [
              {
                type: 'speech_metadata',
                style: styleDirective,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: targetLangCode,
              voice: safeVoiceName,
            },
          ],
        },
        store: false,
      } as any);

      const base64Audio = interaction.output_audio?.data;
      if (base64Audio) {
        delete ttsQuotaCooldownUntil[model];
        const payload = {
          audioBase64: base64Audio,
          mimeType: interaction.output_audio?.mime_type || 'audio/wav',
          voiceName: safeVoiceName,
          model,
          language: langTag,
        };
        setTtsCache(cacheKey, payload);
        return res.json(payload);
      }
    } catch (interactionErr: any) {
      lastError = interactionErr?.message || String(interactionErr);
      if (isQuotaExhaustedError(interactionErr)) {
        sawQuotaError = true;
        ttsQuotaCooldownUntil[model] = Date.now() + 15 * 60 * 1000;
        // Do NOT make a redundant v1beta request against an already quota-exhausted model
        continue;
      }
    }

    // Secondary fallback: v1beta generateContent (only if non-quota failure occurred above)
    try {
      const response = await aiV1Beta.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: sanitizedText,
                speechMetadata: {
                  style: styleDirective,
                },
              } as any,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        delete ttsQuotaCooldownUntil[model];
        const payload = {
          audioBase64: base64Audio,
          mimeType: 'audio/wav',
          voiceName: safeVoiceName,
          model,
          language: langTag,
        };
        setTtsCache(cacheKey, payload);
        return res.json(payload);
      }
    } catch (err: any) {
      lastError = err?.message || String(err);
      if (isQuotaExhaustedError(err)) {
        sawQuotaError = true;
        ttsQuotaCooldownUntil[model] = Date.now() + 15 * 60 * 1000;
        continue;
      }
    }
  }

  if (sawQuotaError) {
    return res.status(429).json({
      quotaExhausted: true,
      error:
        'Gemini Neural TTS free-tier daily quota reached. Switching to local male voice fallback; you can upgrade your API key in Settings > Secrets for higher daily TTS quota.',
    });
  }

  return res.status(503).json({
    error: 'Neural Male TTS temporarily unavailable.',
    details: lastError,
  });
});

// Helper: Test TCP Socket reachability with timeout
function checkTcpPort(host: string, port: number, timeoutMs = 1800): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(true);
      }
    });

    socket.once('timeout', () => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(false);
      }
    });

    socket.once('error', () => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(false);
      }
    });

    try {
      socket.connect(port, host);
    } catch {
      resolve(false);
    }
  });
}

// 1. SMART TV PROBE & REACHABILITY VERIFICATION
app.post('/api/tv/probe', async (req: Request, res: Response) => {
  const targetIp = (req.body.ip || '').trim();

  if (!targetIp) {
    return res.status(400).json({
      reachable: false,
      error: 'Please provide a valid TV IP address (e.g. 192.168.1.105)',
    });
  }

  // Prevent internal loopback security risk
  if (targetIp.startsWith('127.') && targetIp !== '127.0.0.1') {
    return res.status(400).json({ reachable: false, error: 'Invalid IP address specified.' });
  }

  try {
    // Check Port 8008 (DIAL YouTube receiver) and Port 8009 (Google Cast TLS)
    const [isDialOpen, isCastOpen] = await Promise.all([
      checkTcpPort(targetIp, 8008, 2000),
      checkTcpPort(targetIp, 8009, 2000),
    ]);

    let deviceName = 'Smart TV';
    let isXiaomi = false;
    let dialSupported = false;
    let youtubeAppStatus = 'unknown';

    // If port 8008 is reachable, probe DIAL descriptor
    if (isDialOpen) {
      dialSupported = true;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2200);

        const descRes = await fetch(`http://${targetIp}:8008/ssdp/device-desc.xml`, {
          signal: controller.signal,
          headers: { 'User-Agent': 'JARVIS-SmartTV-Bridge/1.0' },
        });
        clearTimeout(timeoutId);

        if (descRes.ok) {
          const descXml = await descRes.text();
          const nameMatch = descXml.match(/<friendlyName>(.*?)<\/friendlyName>/i);
          const manufMatch = descXml.match(/<manufacturer>(.*?)<\/manufacturer>/i);
          const modelMatch = descXml.match(/<modelName>(.*?)<\/modelName>/i);

          if (nameMatch && nameMatch[1]) deviceName = nameMatch[1];
          const manufacturer = manufMatch?.[1] || '';
          const model = modelMatch?.[1] || '';

          if (
            manufacturer.toLowerCase().includes('xiaomi') ||
            model.toLowerCase().includes('mi') ||
            deviceName.toLowerCase().includes('mi') ||
            deviceName.toLowerCase().includes('xiaomi')
          ) {
            isXiaomi = true;
          }
        }
      } catch {
        // Fallback descriptor probe if XML endpoint is custom
      }

      // Check YouTube App status via DIAL
      try {
        const controller2 = new AbortController();
        const timeoutId2 = setTimeout(() => controller2.abort(), 1800);
        const ytRes = await fetch(`http://${targetIp}:8008/apps/YouTube`, {
          signal: controller2.signal,
        });
        clearTimeout(timeoutId2);
        if (ytRes.ok) {
          const body = await ytRes.text();
          if (body.includes('<state>running</state>')) {
            youtubeAppStatus = 'running';
          } else if (body.includes('<state>stopped</state>')) {
            youtubeAppStatus = 'stopped';
          } else {
            youtubeAppStatus = 'installed';
          }
        }
      } catch {
        // ignore
      }
    }

    const reachable = isDialOpen || isCastOpen;

    if (!reachable) {
      return res.json({
        reachable: false,
        ip: targetIp,
        error: `Host at ${targetIp} did not respond on port 8008 (DIAL) or 8009 (Cast). Ensure your Xiaomi/Android TV is powered on, connected to the same Wi-Fi, and that AP Isolation is disabled on your router.`,
        dialSupported: false,
        castSupported: false,
      });
    }

    if (isXiaomi || targetIp.includes('mi')) {
      deviceName = deviceName === 'Smart TV' ? 'Xiaomi Android TV (Mi TV)' : deviceName;
    } else if (deviceName === 'Smart TV') {
      deviceName = isCastOpen ? 'Android TV (Chromecast Built-In)' : 'Android Smart TV';
    }

    return res.json({
      reachable: true,
      ip: targetIp,
      deviceName,
      isXiaomi,
      dialSupported,
      castSupported: isCastOpen,
      youtubeAppStatus,
      connectionType: isCastOpen ? 'google_cast' : 'network_ip',
      details: `${deviceName} verified. DIAL: ${dialSupported ? 'ONLINE' : 'STANDBY'} // Cast TLS: ${isCastOpen ? 'ONLINE' : 'STANDBY'}`,
    });
  } catch (err: any) {
    return res.status(500).json({
      reachable: false,
      ip: targetIp,
      error: `Probe exception: ${err?.message || err}`,
    });
  }
});

// 2. CONFIRMED YOUTUBE TV LAUNCH (DIAL PROTOCOL)
app.post('/api/tv/youtube/launch', async (req: Request, res: Response) => {
  const { ip, videoId = 'AETFv498624', title } = req.body;

  if (!ip || typeof ip !== 'string') {
    return res.status(400).json({ success: false, error: 'TV IP address is required' });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    // DIAL specification: POST to /apps/YouTube with payload 'v=<videoId>'
    const payload = `data=${encodeURIComponent(`v=${videoId}`)}`;

    const response = await fetch(`http://${ip}:8008/apps/YouTube`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'JARVIS-SmartTV-Bridge/1.0',
      },
      body: payload,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // DIAL standard returns HTTP 201 Created on launch or 200 OK
    if (response.status === 201 || response.status === 200) {
      const location = response.headers.get('location') || '';
      return res.json({
        success: true,
        confirmed: true,
        message: `Verified: YouTube launched on ${ip} playing "${title || videoId}".`,
        location,
        videoId,
      });
    } else {
      return res.status(response.status).json({
        success: false,
        confirmed: false,
        error: `TV responded with HTTP status ${response.status}. The YouTube receiver rejected the launch payload.`,
      });
    }
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      confirmed: false,
      error: `TV DIAL launch failed: ${err?.message || err}. Ensure your TV is on port 8008 and YouTube is installed.`,
    });
  }
});

// 3. YOUTUBE APP STATUS ON TV
app.get('/api/tv/youtube/status', async (req: Request, res: Response) => {
  const ip = (req.query.ip as string || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`http://${ip}:8008/apps/YouTube`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const text = await response.text();
      const isRunning = text.includes('<state>running</state>');
      return res.json({
        running: isRunning,
        raw: text,
      });
    }
    return res.json({ running: false, status: response.status });
  } catch (e: any) {
    return res.json({ running: false, error: e?.message });
  }
});

// 4. XIAOMI & ANDROID TV COMPANION SETUP GUIDE
app.get('/api/tv/companion/guide', (_req, res) => {
  res.json({
    tvBrand: 'Xiaomi Android TV / Generic Android TV',
    requirements: [
      'TV and JARVIS device must be connected to the exact same Wi-Fi SSID / local subnet.',
      'Router "AP Isolation" or "Client Isolation" must be turned OFF.',
      'Chromecast built-in must be active on your Android TV (Settings -> Apps -> Chromecast built-in -> Enable).',
    ],
    xiaomiSpecificSteps: [
      'On Xiaomi PatchWall / Android TV: Open Settings -> Device Preferences -> Chromecast built-in.',
      'Ensure "Let others control your cast media" is set to "Always".',
      'If using DIAL YouTube launch: Ensure YouTube app on TV is updated via Google Play Store.',
      'For direct ADB / companion remote: Go to Settings -> Device Preferences -> About -> Tap "Build Number" 7 times to enable Developer Options, then toggle "USB / Network Debugging".',
    ],
    supportedProtocols: [
      { name: 'Google Cast', port: 8009, role: 'Official video streaming & volume control' },
      { name: 'DIAL Protocol', port: 8008, role: 'Direct YouTube app launch with video ID' },
      { name: 'Web Bluetooth', role: 'Peripherals & audio links' },
    ],
  });
});

// =========================================================================
// RED PROTOCOL — SECURE BACKEND AUTHENTICATION, 5-MIN LOCKOUT & TOOLS
// =========================================================================

// 1. Check Red Protocol Lockout & Session Status (Server-Time Authoritative)
app.get('/api/red-protocol/auth/status', (req: Request, res: Response) => {
  const lockout = getLockoutStatus();
  const token = extractBearerToken(req);
  const session = lockout.locked ? null : validateSessionToken(token);

  return res.json({
    locked: lockout.locked,
    remainingMs: lockout.remainingMs,
    lockedUntil: lockout.lockedUntil,
    serverNowMs: lockout.serverNowMs,
    consecutiveFailedAttempts: lockout.consecutiveFailedAttempts,
    maxAttempts: lockout.maxAttempts,
    remainingAttempts: lockout.remainingAttempts,
    sessionValid: Boolean(session),
    idleTimeoutMinutes: lockout.idleTimeoutMinutes,
  });
});

// 2. Verify Numeric PIN (Never logs PIN; 3 consecutive failures trigger persistent 5-minute lockdown)
app.post('/api/red-protocol/auth/verify', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkAuthRateLimit(clientIp)) {
    const current = getLockoutStatus();
    return res.status(429).json({
      authenticated: false,
      locked: current.locked,
      remainingMs: current.locked ? current.remainingMs : 60_000,
      lockedUntil: current.lockedUntil,
      serverNowMs: current.serverNowMs,
      consecutiveFailedAttempts: current.consecutiveFailedAttempts,
      maxAttempts: current.maxAttempts,
      remainingAttempts: current.remainingAttempts,
      message: 'Rate limit exceeded. Please wait before retrying.',
    });
  }

  const candidatePin = typeof req.body?.pin === 'string' ? req.body.pin : '';
  const result = await attemptPinAuthentication(candidatePin);

  return res.status(result.httpStatus).json({
    authenticated: result.authenticated,
    locked: result.locked,
    remainingMs: result.remainingMs,
    lockedUntil: result.lockedUntil,
    serverNowMs: result.serverNowMs,
    consecutiveFailedAttempts: result.consecutiveFailedAttempts,
    maxAttempts: result.maxAttempts,
    remainingAttempts: result.remainingAttempts,
    token: result.token,
    idleTimeoutMinutes: result.idleTimeoutMinutes,
    message: result.message,
  });
});

// 3. Securely Change Red Protocol PIN (Requires valid authenticated Red Protocol session)
app.post('/api/red-protocol/auth/change-pin', requireRedProtocolAuth, (req: Request, res: Response) => {
  const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin : '';
  const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin : '';
  const outcome = changeRedProtocolPin(currentPin, newPin);
  if (!outcome.success) {
    return res.status(400).json({ success: false, error: outcome.error });
  }
  return res.json({ success: true, message: 'Red Protocol PIN updated and securely hashed on server.' });
});

// 4. Configure Idle Auto-Lock Period (5-60 minutes)
app.post('/api/red-protocol/auth/config', requireRedProtocolAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req)!;
  const minutes = Number(req.body?.idleTimeoutMinutes);
  if (!Number.isFinite(minutes)) {
    return res.status(400).json({ error: 'Valid idleTimeoutMinutes number is required.' });
  }
  const updated = updateIdleTimeoutMinutes(token, minutes);
  return res.json({ idleTimeoutMinutes: updated });
});

// 5. Exit Red Protocol & Revoke Session (Also immediately halts WhatsApp listener & clears transient buffer)
app.post('/api/red-protocol/auth/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  revokeSession(token);
  recordServerEvent('security', 'RED_PROTOCOL_AUTH', 'Red Protocol session terminated cleanly on user exit.');
  return res.json({ exited: true });
});

// 6. Red Protocol Educational Security Analysis Engine (5 Modules)
app.post('/api/red-protocol/analyze', requireRedProtocolAuth, async (req: Request, res: Response) => {
  const { module, mode = 'full', content, filename, language = 'en' } = req.body || {};

  const allowedModules = ['code_analysis', 'network_education', 'cyber_lab', 'system_diagnostics', 'ai_research'];
  if (!allowedModules.includes(module)) {
    return res.status(400).json({ error: 'Invalid Red Protocol analysis module.' });
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'Input content is required for analysis.' });
  }

  const trimmedContent = content.trim().slice(0, 35000);
  const safeFilename = typeof filename === 'string' ? filename.slice(0, 120) : '';
  const langLabel = language === 'hi' ? 'Hindi' : 'English';

  const modulePrompts: Record<string, string> = {
    code_analysis: `MODULE A: CODE ANALYSIS (${mode}). Explain how the submitted code works, pinpoint bugs and programming errors, identify insecure coding practices, and provide clean, safe, corrected code fixes.`,
    network_education: `MODULE B: NETWORK SECURITY EDUCATION (${mode}). Explain network security concepts clearly, analyze user-provided router/Wi-Fi/network configurations for misconfigurations, and provide safe, authorized defensive hardening steps for the user's own home or lab network.`,
    cyber_lab: `MODULE C: CYBERSECURITY LEARNING LAB (${mode}). Explain cybersecurity vulnerabilities conceptually, walk through defensive CTF/sandbox reasoning safely, and provide concrete remediation patterns.`,
    system_diagnostics: `MODULE D: SYSTEM DIAGNOSTICS (${mode}). Analyze user-provided application errors, stack traces, or server logs to explain root causes, performance bottlenecks, and defensive security hardening steps.`,
    ai_research: `MODULE E: AI RESEARCH MODE (${mode}). Analyze the submitted technical document, specification, or code deeply. Break down complex concepts step by step and produce an executive-grade structured technical report.`,
  };

  const redSystemInstruction = `
You are J.A.R.V.I.S-x-shresth operating in RED PROTOCOL — ADVANCED EDUCATIONAL SECURITY MODE for Shresth Sir.

STRICT DEFENSIVE SECURITY ETHICS (NON-NEGOTIABLE):
- You ONLY provide defensive, educational, authorized security analysis for systems/code owned by the user.
- NEVER generate exploit payloads, malware, destructive scripts, credential-stealing tools, password cracking/bypassing instructions, or instructions to attack third-party systems.
- If the user asks for an offensive attack or unauthorized bypass, politely refuse in JARVIS tone and immediately pivot to teaching the defensive concept and how engineers protect against that class of weakness.

TASK:
${modulePrompts[module]}
Respond in ${langLabel}. Address the user respectfully as "Sir".
Return strictly valid JSON matching the schema. Keep spokenBriefing to 1-2 crisp sentences suitable for JARVIS voice readout.
`;

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError = 'Analysis failed';

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${safeFilename ? `Filename: ${safeFilename}\n` : ''}Mode: ${mode}\n\n${trimmedContent}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction: redSystemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: 'Clear executive summary of findings.' },
              riskLevel: {
                type: Type.STRING,
                description: 'One of: critical, high, medium, low, informational',
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING, description: 'critical, high, medium, low, or info' },
                    detail: { type: Type.STRING },
                    remediation: { type: Type.STRING },
                  },
                  required: ['title', 'severity', 'detail', 'remediation'],
                },
              },
              stepByStep: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Step-by-step explanation breakdown.',
              },
              correctedCode: {
                type: Type.STRING,
                description: 'Safe fixed code or hardened config snippet if applicable, otherwise null.',
              },
              safeRecommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              spokenBriefing: {
                type: Type.STRING,
                description: 'Short 1-2 sentence JARVIS spoken summary addressing Sir.',
              },
            },
            required: ['summary', 'riskLevel', 'findings', 'stepByStep', 'safeRecommendations', 'spokenBriefing'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      recordServerEvent('info', 'RED_PROTOCOL_AI', `Completed defensive analysis in module ${module} via ${model}.`);
      return res.json({ ...parsed, modelUsed: model });
    } catch (err: any) {
      lastError = err?.message || String(err);
      console.warn(`Red Protocol analysis model ${model} failed:`, lastError);
    }
  }

  return res.status(503).json({ error: 'Red Protocol analysis core temporarily unavailable.', details: lastError });
});

// 7. Real Non-Invasive Local Application System Diagnostics (Own App Only)
app.get('/api/red-protocol/diagnostics', requireRedProtocolAuth, (_req: Request, res: Response) => {
  const mem = process.memoryUsage();
  const security = getSecurityPostureSummary();
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 5);

  return res.json({
    timestamp: new Date().toISOString(),
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
      environment: process.env.NODE_ENV || 'development',
    },
    securityPosture: security,
    toolStatusMatrix: [
      {
        name: 'Gemini Neural Core (Chat & Security Analysis)',
        status: hasGeminiKey ? 'connected' : 'unavailable',
        detail: hasGeminiKey ? 'Server-side @google/genai active (API key protected on server)' : 'GEMINI_API_KEY not configured on server',
      },
      {
        name: 'Deep Robotic Male TTS Engine (Gemini 3.8 TTS)',
        status: hasGeminiKey ? 'connected' : 'unavailable',
        detail: hasGeminiKey ? 'Male-only neural synthesis (Charon/Fenrir/Puck) active' : 'Requires server GEMINI_API_KEY',
      },
      {
        name: 'Red Protocol PIN Auth & 5-Min Persistent Lockout',
        status: 'connected',
        detail: `Salted scrypt verification · ${security.idleTimeoutMinutes}m idle auto-lock`,
      },
      {
        name: 'Firebase Firestore Permanent Chat & AI Memory',
        status: 'connected',
        detail: 'Client SDK + owner-isolated Firestore security rules deployed',
      },
      {
        name: 'Gmail Official OAuth Read-Only Monitor',
        status: 'on_demand',
        detail: 'Connects strictly on explicit user OAuth approval inside Personal Assistant',
      },
      {
        name: 'WhatsApp Android Companion Listener Bridge',
        status: 'companion_required',
        detail: 'Browser cannot directly read personal WhatsApp; requires official Android NotificationListenerService companion',
      },
      {
        name: 'Offensive Network Exploitation / Third-Party Scanning',
        status: 'disabled_by_policy',
        detail: 'Permanently disabled — strictly defensive, authorized educational scope only',
      },
    ],
    recentEvents: getRecentServerEvents(),
  });
});

// =========================================================================
// PERSONAL ASSISTANT MODULE — OFFICIAL READ-ONLY GMAIL & WHATSAPP BRIDGE
// Privacy guarantee: NEVER stores email/notification contents in Firebase or disk.
// =========================================================================

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function extractPlainTextFromGmailPayload(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const found = extractPlainTextFromGmailPayload(part);
      if (found) return found;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

// 8. Official Read-Only Gmail New Email Detector (Requires BOTH Red Protocol Auth + User's Gmail OAuth Bearer Token)
app.post('/api/red-protocol/gmail/check', requireRedProtocolAuth, async (req: Request, res: Response) => {
  const gmailToken = (req.headers['x-gmail-token'] as string || '').trim();
  if (!gmailToken) {
    return res.status(401).json({ error: 'Gmail authorization token required. Connect Gmail first.' });
  }

  const activatedAfterMs = Number(req.body?.activatedAfterMs) || Date.now();
  const includeHistorical = Boolean(req.body?.includeHistorical);
  const specificMessageId = typeof req.body?.messageId === 'string' ? req.body.messageId.trim() : '';
  const includeBody = Boolean(req.body?.includeBody);

  try {
    // Option A: User explicitly asked to read a single email's content aloud
    if (specificMessageId && includeBody) {
      if (!/^[a-zA-Z0-9_-]{4,64}$/.test(specificMessageId)) {
        return res.status(400).json({ error: 'Invalid message ID format.' });
      }

      const detailRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(specificMessageId)}?format=full`,
        {
          headers: { Authorization: `Bearer ${gmailToken}` },
        }
      );

      if (detailRes.status === 401 || detailRes.status === 403) {
        return res.status(401).json({ error: 'Gmail session expired or permission revoked. Please reconnect Gmail.' });
      }
      if (!detailRes.ok) {
        return res.status(detailRes.status).json({ error: `Gmail API returned status ${detailRes.status}.` });
      }

      const msgData = await detailRes.json();
      const headers: Array<{ name: string; value: string }> = msgData.payload?.headers || [];
      const from = headers.find((h) => h.name.toLowerCase() === 'from')?.value || 'Unknown Sender';
      const subject = headers.find((h) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
      const bodyText = (extractPlainTextFromGmailPayload(msgData.payload) || msgData.snippet || '').slice(0, 2500);

      return res.json({
        message: {
          id: msgData.id,
          threadId: msgData.threadId,
          from,
          subject,
          snippet: decodeHtmlEntities(msgData.snippet || ''),
          bodyText: decodeHtmlEntities(bodyText),
          internalDateMs: Number(msgData.internalDate) || Date.now(),
          receivedAtLabel: new Date(Number(msgData.internalDate) || Date.now()).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isUnread: Array.isArray(msgData.labelIds) && msgData.labelIds.includes('UNREAD'),
        },
      });
    }

    // Option B: Check ONLY emails received AFTER activation (or recent unread if explicitly requested by user)
    const afterEpochSec = Math.max(0, Math.floor(activatedAfterMs / 1000) - 5);
    const gmailQuery = includeHistorical ? 'in:inbox is:unread' : `in:inbox after:${afterEpochSec}`;
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&q=${encodeURIComponent(gmailQuery)}`;

    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${gmailToken}` },
    });

    if (listRes.status === 401 || listRes.status === 403) {
      return res.status(401).json({ error: 'Gmail read-only authorization expired or insufficient. Please reconnect.' });
    }
    if (!listRes.ok) {
      return res.status(listRes.status).json({ error: `Gmail API returned HTTP ${listRes.status}.` });
    }

    const listData = await listRes.json();
    const rawItems: Array<{ id: string; threadId: string }> = listData.messages || [];

    // Also fetch unread count in inbox for accurate announcements ("Sir, you have three unread emails.")
    let unreadInboxCount = 0;
    try {
      const labelRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX', {
        headers: { Authorization: `Bearer ${gmailToken}` },
      });
      if (labelRes.ok) {
        const labelData = await labelRes.json();
        unreadInboxCount = Number(labelData.messagesUnread) || 0;
      }
    } catch {
      // non-fatal
    }

    const messages = [];
    for (const item of rawItems.slice(0, 8)) {
      const metaRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${gmailToken}` },
        }
      );
      if (!metaRes.ok) continue;
      const detail = await metaRes.json();
      const internalDateMs = Number(detail.internalDate) || 0;

      // Strict activation-timestamp guard unless user explicitly requested pre-activation unread messages
      if (!includeHistorical && internalDateMs < activatedAfterMs) {
        continue;
      }

      const headers: Array<{ name: string; value: string }> = detail.payload?.headers || [];
      const from = headers.find((h) => h.name.toLowerCase() === 'from')?.value || 'Unknown Sender';
      const subject = headers.find((h) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';

      messages.push({
        id: detail.id,
        threadId: detail.threadId,
        from,
        subject,
        snippet: decodeHtmlEntities(detail.snippet || '').slice(0, 220),
        internalDateMs,
        receivedAtLabel: new Date(internalDateMs || Date.now()).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isUnread: Array.isArray(detail.labelIds) && detail.labelIds.includes('UNREAD'),
      });
    }

    return res.json({
      messages,
      unreadInboxCount,
      checkedAtIso: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(502).json({ error: `Gmail check failed: ${err?.message || 'Network error'}` });
  }
});

// 9. WhatsApp Official Android Companion Notification Listener Controls (Transient In-Memory Only)
app.get('/api/red-protocol/whatsapp/status', requireRedProtocolAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req)!;
  return res.json(getWhatsAppListenerStatus(token));
});

app.post('/api/red-protocol/whatsapp/toggle', requireRedProtocolAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req)!;
  const enabled = Boolean(req.body?.enabled);
  const state = setWhatsAppListenerState(token, enabled);
  return res.json(state);
});

app.post('/api/red-protocol/whatsapp/ack', requireRedProtocolAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req)!;
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string') : [];
  markWhatsAppNotificationsAnnounced(token, ids);
  return res.json({ ok: true });
});

app.post('/api/red-protocol/whatsapp/clear', requireRedProtocolAuth, (req: Request, res: Response) => {
  const token = extractBearerToken(req)!;
  clearWhatsAppNotifications(token);
  return res.json({ ok: true });
});

// Companion Push Webhook (For official Android NotificationListenerService companion app ONLY)
app.post('/api/red-protocol/whatsapp/companion/push', (req: Request, res: Response) => {
  const companionKey = (req.headers['x-companion-key'] as string || '').trim();
  const { sender, preview, previewHidden, postedAtMs } = req.body || {};

  const result = ingestCompanionWhatsAppNotification(companionKey, {
    sender: typeof sender === 'string' ? sender : '',
    preview: typeof preview === 'string' ? preview : null,
    previewHidden: Boolean(previewHidden),
    postedAtMs: typeof postedAtMs === 'number' ? postedAtMs : undefined,
  });

  if (!result.accepted) {
    return res.status(403).json({ accepted: false, error: result.reason });
  }

  return res.status(201).json({ accepted: true, id: result.notification?.id });
});

// =========================================================================
// VOICE-CONTROLLED WHATSAPP MESSAGE ASSISTANT — COMPANION BRIDGE ROUTES
// Strictly transient RAM only. Never fakes connection or delivery status.
// =========================================================================

app.post('/api/whatsapp-assistant/session/toggle', (req: Request, res: Response) => {
  const existingToken = extractWaSessionToken(req);
  const enabled = Boolean(req.body?.enabled);
  const permissionGranted = Boolean(req.body?.permissionGranted);

  const result = toggleWhatsAppBridgeSession(existingToken, enabled, permissionGranted);
  if (result.error) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.get('/api/whatsapp-assistant/session/status', (req: Request, res: Response) => {
  const token = extractWaSessionToken(req);
  return res.json(getWhatsAppBridgeStatus(token));
});

app.post('/api/whatsapp-assistant/dispatch', (req: Request, res: Response) => {
  const token = extractWaSessionToken(req);
  const result = queueConfirmedWhatsAppDispatch(token, {
    recipientName: typeof req.body?.recipientName === 'string' ? req.body.recipientName : '',
    recipientPhone: typeof req.body?.recipientPhone === 'string' ? req.body.recipientPhone : '',
    messageText: typeof req.body?.messageText === 'string' ? req.body.messageText : '',
    confirmedByUser: req.body?.confirmedByUser === true,
  });

  if (!result.accepted) {
    return res.status(result.httpStatus).json({ accepted: false, error: result.error });
  }

  return res.status(result.httpStatus).json({ accepted: true, job: result.job });
});

app.post('/api/whatsapp-assistant/dispatch/:id/cancel', (req: Request, res: Response) => {
  const token = extractWaSessionToken(req);
  const jobId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const cancelled = cancelQueuedWhatsAppJob(token, jobId);
  return res.json({ cancelled });
});

// Official Android Companion App Endpoints (Authenticated by X-WhatsApp-Companion-Key)
app.post('/api/whatsapp-assistant/companion/heartbeat', (req: Request, res: Response) => {
  const companionKey = (req.headers['x-whatsapp-companion-key'] as string || '').trim();
  const deviceName = typeof req.body?.deviceName === 'string' ? req.body.deviceName : undefined;
  const result = recordCompanionHeartbeat(companionKey, deviceName);
  if (!result.ok) {
    return res.status(403).json(result);
  }
  return res.json(result);
});

app.get('/api/whatsapp-assistant/companion/pending', (req: Request, res: Response) => {
  const companionKey = (req.headers['x-whatsapp-companion-key'] as string || '').trim();
  const result = claimPendingJobsForCompanion(companionKey);
  if (!result.ok) {
    return res.status(403).json(result);
  }
  return res.json(result);
});

app.post('/api/whatsapp-assistant/companion/status', (req: Request, res: Response) => {
  const companionKey = (req.headers['x-whatsapp-companion-key'] as string || '').trim();
  const jobId = typeof req.body?.jobId === 'string' ? req.body.jobId.trim() : '';
  const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
  const detail = typeof req.body?.detail === 'string' ? req.body.detail : undefined;
  const result = reportCompanionJobStatus(companionKey, jobId, status, detail);
  if (!result.ok) {
    return res.status(403).json(result);
  }
  return res.json(result);
});

// Applet Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    system: 'J.A.R.V.I.S-x-shresth',
    version: 'Mark VII',
    timestamp: new Date().toISOString(),
  });
});

// Setup Vite middlewares for development, or static build for production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[J.A.R.V.I.S-x-shresth] Core activated on http://0.0.0.0:${PORT}`);
  });
}

startServer();
