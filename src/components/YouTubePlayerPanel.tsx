import React, { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import { YouTubeVideoItem } from '../types/jarvis';
import {
  Play,
  Pause,
  Square,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  Search,
  Youtube,
  Sparkles,
  RefreshCw,
  Maximize2,
  Minimize2,
  Cast,
  Tv,
  Clock,
  Eye,
  ListMusic,
  Compass,
  AlertCircle,
  ExternalLink,
  Flame,
  Radio,
} from 'lucide-react';

export interface YouTubePlayerRef {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  nextVideo: () => void;
  prevVideo: () => void;
  playIndex: (index: number) => void;
  seekRelative: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleFullscreen: () => void;
  loadAndPlayVideo: (videoId: string, title?: string) => void;
  searchAndPlay: (query: string) => Promise<{ id: string; title: string } | null>;
  searchOnly: (query: string) => Promise<void>;
  getCurrentVideo: () => { id: string; title: string };
  getVideoQueue: () => YouTubeVideoItem[];
}

interface YouTubePlayerPanelProps {
  onStatusChange?: (statusText: string, isPlaying: boolean) => void;
  onCastToTv?: (videoId: string, title: string) => void;
  isTvConnected?: boolean;
  tvDeviceName?: string | null;
}

const CATEGORY_CHIPS = [
  { label: 'All', query: '' },
  { label: '🎵 Music & Songs', query: 'popular hindi and english songs jukebox' },
  { label: '🕉️ Hanuman Chalisa', query: 'Hanuman Chalisa Hariharan' },
  { label: '🎮 Minecraft & Gaming', query: 'Minecraft gameplay' },
  { label: '🎬 Movie Trailers', query: 'Iron Man official trailer' },
  { label: '⚡ Technology & AI', query: 'Artificial Intelligence robotics technology' },
  { label: '🏏 Cricket Highlights', query: 'Cricket highlights' },
  { label: '☕ Lofi & Relaxing', query: 'relaxing music lofi' },
];

export const YouTubePlayerPanel = forwardRef<YouTubePlayerRef, YouTubePlayerPanelProps>(
  ({ onStatusChange, onCastToTv, isTvConnected = false, tvDeviceName = null }, ref) => {
    const [currentVideoId, setCurrentVideoId] = useState<string>('AETFv498624'); // Default Hanuman Chalisa
    const [currentTitle, setCurrentTitle] = useState<string>('Shri Hanuman Chalisa - Hariharan');
    const [currentChannel, setCurrentChannel] = useState<string>('T-Series Bhakti Sagar');
    const [playerState, setPlayerState] = useState<number>(-1); // -1: unstarted, 1: playing, 2: paused, 0: ended, 3: buffering
    const [isPlayerReady, setIsPlayerReady] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [volume, setVolumeState] = useState<number>(85);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isSearching, setIsSearching] = useState<boolean>(false);
    const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
    const [embedError, setEmbedError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'queue' | 'related'>('queue');
    const [selectedCategory, setSelectedCategory] = useState<string>('All');
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    // Playback timeline telemetry
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);

    const [searchResults, setSearchResults] = useState<YouTubeVideoItem[]>([
      {
        id: 'AETFv498624',
        title: 'Shri Hanuman Chalisa - Hariharan | Gulshan Kumar | T-Series Bhakti Sagar',
        channelTitle: 'T-Series Bhakti Sagar',
        thumbnail: 'https://img.youtube.com/vi/AETFv498624/hqdefault.jpg',
        duration: '09:48',
        views: '3.6B views',
      },
      {
        id: 'Umqb9KENgmk',
        title: 'Arijit Singh Best Songs 2024 - Non Stop Soulful Romantic Jukebox',
        channelTitle: 'Sony Music India',
        thumbnail: 'https://img.youtube.com/vi/Umqb9KENgmk/hqdefault.jpg',
        duration: '42:18',
        views: '145M views',
      },
      {
        id: 'CdvjTUws6R4',
        title: 'I Survived 100 Days In A RAVINE In Minecraft Hardcore!',
        channelTitle: 'Mozi',
        thumbnail: 'https://img.youtube.com/vi/CdvjTUws6R4/hqdefault.jpg',
        duration: '38:12',
        views: '12M views',
      },
      {
        id: '5p248yoa3oE',
        title: 'Artificial Intelligence in 2025: The Next Technological Revolution',
        channelTitle: 'ColdFusion',
        thumbnail: 'https://img.youtube.com/vi/5p248yoa3oE/hqdefault.jpg',
        duration: '18:45',
        views: '2.8M views',
      },
      {
        id: 'p7_K4f7YFzE',
        title: 'Best Cricket Highlights: Top Unbelievable Match Finishes & Sixes',
        channelTitle: 'ICC Cricket',
        thumbnail: 'https://img.youtube.com/vi/p7_K4f7YFzE/hqdefault.jpg',
        duration: '14:20',
        views: '35M views',
      },
      {
        id: '1ZYbU82GVz4',
        title: 'Relaxing Music for Stress Relief & Deep Sleep',
        channelTitle: 'Soothing Relaxation',
        thumbnail: 'https://img.youtube.com/vi/1ZYbU82GVz4/hqdefault.jpg',
        duration: '03:00:00',
        views: '180M views',
      },
      {
        id: '8ugaeA-nMTc',
        title: 'AC/DC - Back In Black (Official Music Video - Iron Man Soundtrack)',
        channelTitle: 'AC/DC Official',
        thumbnail: 'https://img.youtube.com/vi/8ugaeA-nMTc/hqdefault.jpg',
        duration: '04:14',
        views: '1.1B views',
      },
    ]);

    const [relatedVideos, setRelatedVideos] = useState<YouTubeVideoItem[]>([]);

    const playerInstanceRef = useRef<any>(null);
    const containerIdRef = useRef<string>('jarvis-yt-iframe-container');
    const playerWrapperRef = useRef<HTMLDivElement>(null);
    const timelineIntervalRef = useRef<any>(null);

    // Format seconds into MM:SS or HH:MM:SS
    const formatTime = (secs: number) => {
      if (isNaN(secs) || secs < 0) return '00:00';
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const s = Math.floor(secs % 60);
      if (h > 0) {
        return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      }
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    // Load YouTube IFrame API script
    useEffect(() => {
      let isMounted = true;

      const initPlayer = () => {
        if (!window.YT || !window.YT.Player) return;

        try {
          playerInstanceRef.current = new window.YT.Player(containerIdRef.current, {
            videoId: currentVideoId,
            playerVars: {
              autoplay: 0,
              controls: 1,
              modestbranding: 1,
              rel: 0,
              origin: window.location.origin,
              playsinline: 1,
              enablejsapi: 1,
            },
            events: {
              onReady: (event: any) => {
                if (!isMounted) return;
                setIsPlayerReady(true);
                event.target.setVolume(volume);
                onStatusChange?.('YouTube Holo-Deck Standby', false);
              },
              onStateChange: (event: any) => {
                if (!isMounted) return;
                const state = event.data;
                setPlayerState(state);

                // 1 = playing, 2 = paused, 0 = ended, 3 = buffering, -1 = unstarted
                if (state === 1) {
                  setAutoplayBlocked(false);
                  setEmbedError(null);
                  onStatusChange?.('Playing Video', true);
                  // Update duration
                  if (playerInstanceRef.current?.getDuration) {
                    setDuration(playerInstanceRef.current.getDuration());
                  }
                } else if (state === 2) {
                  onStatusChange?.('Playback Paused', false);
                } else if (state === 0) {
                  onStatusChange?.('Playback Ended', false);
                  // Autoplay next track in queue when finished
                  handleAutoNext();
                } else if (state === 3) {
                  onStatusChange?.('Buffering Stream...', false);
                }
              },
              onError: (err: any) => {
                const code = err.data;
                console.warn('YouTube Player API Error code:', code);
                if (code === 101 || code === 150) {
                  setEmbedError('The owner has restricted embedding for this video. Use the button below to watch on YouTube or skip to alternative.');
                } else if (code === 100) {
                  setEmbedError('Video unavailable or removed.');
                } else {
                  setEmbedError(`Playback error (code ${code}).`);
                }
                onStatusChange?.('Playback Restriction', false);
              },
            },
          });
        } catch (e) {
          console.warn('Failed to construct YT.Player', e);
        }
      };

      if (!window.YT) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        const firstScriptTag = document.getElementsByTagName('script')[0];
        firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

        window.onYouTubeIframeAPIReady = () => {
          initPlayer();
        };
      } else {
        initPlayer();
      }

      return () => {
        isMounted = false;
        try {
          playerInstanceRef.current?.destroy();
        } catch {
          // ignore
        }
      };
    }, []);

    // Timeline tracker: updates currentTime every second while playing
    useEffect(() => {
      if (playerState === 1) {
        timelineIntervalRef.current = setInterval(() => {
          if (playerInstanceRef.current?.getCurrentTime) {
            const time = playerInstanceRef.current.getCurrentTime();
            setCurrentTime(time);
          }
          if (playerInstanceRef.current?.getDuration) {
            const d = playerInstanceRef.current.getDuration();
            if (d && d !== duration) setDuration(d);
          }
        }, 1000);
      } else {
        if (timelineIntervalRef.current) clearInterval(timelineIntervalRef.current);
      }

      return () => {
        if (timelineIntervalRef.current) clearInterval(timelineIntervalRef.current);
      };
    }, [playerState, duration]);

    // Perform Search on Backend
    const executeSearch = useCallback(async (query: string, category?: string): Promise<YouTubeVideoItem[]> => {
      const q = query.trim() || category || '';
      if (!q) return [];
      setIsSearching(true);
      setEmbedError(null);
      try {
        const url = `/api/youtube/search?q=${encodeURIComponent(q)}${category ? `&category=${encodeURIComponent(category)}` : ''}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();
        const results: YouTubeVideoItem[] = data.results || [];
        setSearchResults(results);
        return results;
      } catch (err) {
        console.warn('YouTube search fetch failed', err);
        return [];
      } finally {
        setIsSearching(false);
      }
    }, []);

    // Fetch related recommendations
    const fetchRelated = useCallback(async (videoId: string, queryTitle: string) => {
      try {
        const res = await fetch(`/api/youtube/related?videoId=${encodeURIComponent(videoId)}&q=${encodeURIComponent(queryTitle)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.results && data.results.length > 0) {
            setRelatedVideos(data.results);
          }
        }
      } catch (e) {
        console.warn('Failed fetching related videos', e);
      }
    }, []);

    // Load and play video by ID
    const loadAndPlayVideo = useCallback(
      (videoId: string, title?: string, channel?: string) => {
        setCurrentVideoId(videoId);
        if (title) setCurrentTitle(title);
        if (channel) setCurrentChannel(channel);
        setAutoplayBlocked(false);
        setEmbedError(null);
        setCurrentTime(0);

        // Fetch related recommendations in background
        fetchRelated(videoId, title || 'music');

        if (playerInstanceRef.current && typeof playerInstanceRef.current.loadVideoById === 'function') {
          try {
            playerInstanceRef.current.loadVideoById(videoId);
            playerInstanceRef.current.playVideo();

            // Detect if browser blocked audio autoplay
            setTimeout(() => {
              if (playerInstanceRef.current && typeof playerInstanceRef.current.getPlayerState === 'function') {
                const currentState = playerInstanceRef.current.getPlayerState();
                if (currentState !== 1 && currentState !== 3) {
                  setAutoplayBlocked(true);
                }
              }
            }, 1600);
          } catch (e) {
            console.warn('loadVideoById failed', e);
            setAutoplayBlocked(true);
          }
        }
      },
      [fetchRelated]
    );

    // Playback control actions
    const playVideo = useCallback(() => {
      setAutoplayBlocked(false);
      setEmbedError(null);
      if (playerInstanceRef.current && typeof playerInstanceRef.current.playVideo === 'function') {
        playerInstanceRef.current.playVideo();
      }
    }, []);

    const pauseVideo = useCallback(() => {
      if (playerInstanceRef.current && typeof playerInstanceRef.current.pauseVideo === 'function') {
        playerInstanceRef.current.pauseVideo();
      }
    }, []);

    const stopVideo = useCallback(() => {
      if (playerInstanceRef.current && typeof playerInstanceRef.current.stopVideo === 'function') {
        playerInstanceRef.current.stopVideo();
      }
    }, []);

    const nextVideo = useCallback(() => {
      const idx = searchResults.findIndex((v) => v.id === currentVideoId);
      if (idx !== -1 && idx < searchResults.length - 1) {
        const nextItem = searchResults[idx + 1];
        loadAndPlayVideo(nextItem.id, nextItem.title, nextItem.channelTitle);
      } else if (searchResults.length > 0) {
        loadAndPlayVideo(searchResults[0].id, searchResults[0].title, searchResults[0].channelTitle);
      }
    }, [searchResults, currentVideoId, loadAndPlayVideo]);

    const prevVideo = useCallback(() => {
      const idx = searchResults.findIndex((v) => v.id === currentVideoId);
      if (idx > 0) {
        const prevItem = searchResults[idx - 1];
        loadAndPlayVideo(prevItem.id, prevItem.title, prevItem.channelTitle);
      }
    }, [searchResults, currentVideoId, loadAndPlayVideo]);

    const playIndex = useCallback(
      (index: number) => {
        if (index >= 0 && index < searchResults.length) {
          const item = searchResults[index];
          loadAndPlayVideo(item.id, item.title, item.channelTitle);
        }
      },
      [searchResults, loadAndPlayVideo]
    );

    const seekRelative = useCallback((seconds: number) => {
      if (playerInstanceRef.current && typeof playerInstanceRef.current.getCurrentTime === 'function') {
        const current = playerInstanceRef.current.getCurrentTime();
        const target = Math.max(0, current + seconds);
        playerInstanceRef.current.seekTo(target, true);
        setCurrentTime(target);
      }
    }, []);

    const setVolume = useCallback((val: number) => {
      const clamped = Math.max(0, Math.min(100, val));
      setVolumeState(clamped);
      if (playerInstanceRef.current && typeof playerInstanceRef.current.setVolume === 'function') {
        playerInstanceRef.current.setVolume(clamped);
        if (clamped > 0 && isMuted) {
          playerInstanceRef.current.unMute();
          setIsMuted(false);
        }
      }
    }, [isMuted]);

    const toggleFullscreen = useCallback(() => {
      if (!playerWrapperRef.current) return;
      if (!document.fullscreenElement) {
        playerWrapperRef.current.requestFullscreen?.().catch(() => {});
        setIsFullscreen(true);
      } else {
        document.exitFullscreen?.().catch(() => {});
        setIsFullscreen(false);
      }
    }, []);

    const searchAndPlay = useCallback(
      async (query: string): Promise<{ id: string; title: string } | null> => {
        setSearchQuery(query);
        const results = await executeSearch(query);
        if (results.length > 0) {
          loadAndPlayVideo(results[0].id, results[0].title, results[0].channelTitle);
          return { id: results[0].id, title: results[0].title };
        }
        return null;
      },
      [executeSearch, loadAndPlayVideo]
    );

    const searchOnly = useCallback(
      async (query: string) => {
        setSearchQuery(query);
        await executeSearch(query);
      },
      [executeSearch]
    );

    const getCurrentVideo = useCallback(() => {
      return { id: currentVideoId, title: currentTitle };
    }, [currentVideoId, currentTitle]);

    const getVideoQueue = useCallback(() => {
      return searchResults;
    }, [searchResults]);

    // Auto next track when current ends
    const handleAutoNext = useCallback(() => {
      const idx = searchResults.findIndex((v) => v.id === currentVideoId);
      if (idx !== -1 && idx < searchResults.length - 1) {
        const next = searchResults[idx + 1];
        loadAndPlayVideo(next.id, next.title, next.channelTitle);
      }
    }, [searchResults, currentVideoId, loadAndPlayVideo]);

    // Expose control methods to parent component (e.g. voice trigger)
    useImperativeHandle(
      ref,
      () => ({
        playVideo,
        pauseVideo,
        stopVideo,
        nextVideo,
        prevVideo,
        playIndex,
        seekRelative,
        setVolume,
        toggleFullscreen,
        loadAndPlayVideo,
        searchAndPlay,
        searchOnly,
        getCurrentVideo,
        getVideoQueue,
      }),
      [
        playVideo,
        pauseVideo,
        stopVideo,
        nextVideo,
        prevVideo,
        playIndex,
        seekRelative,
        setVolume,
        toggleFullscreen,
        loadAndPlayVideo,
        searchAndPlay,
        searchOnly,
        getCurrentVideo,
        getVideoQueue,
      ]
    );

    const isPlaying = playerState === 1;
    const isBuffering = playerState === 3;

    return (
      <div className="hud-panel corner-brackets p-3 sm:p-4 rounded-lg border-hud flex flex-col gap-3">
        {/* 1. TOP HEADER & HUD RIBBON */}
        <div className="flex items-center justify-between pb-2 border-b border-cyan-500/20">
          <div className="flex items-center gap-2">
            <Youtube className="w-4 h-4 text-rose-500" />
            <span className="text-xs font-hud font-semibold text-cyan-200 tracking-wider uppercase">
              YouTube Holo-Deck Player
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Direct Smart TV Cast Action Button */}
            <button
              onClick={() => onCastToTv?.(currentVideoId, currentTitle)}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono uppercase flex items-center gap-1 transition-all ${
                isTvConnected
                  ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900/60 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                  : 'bg-cyan-950/40 text-cyan-300 border-cyan-500/30 hover:bg-cyan-900/40'
              }`}
              title={isTvConnected ? `Cast to ${tvDeviceName || 'Smart TV'}` : 'Connect & Cast to Smart TV'}
            >
              <Cast className={`w-3 h-3 ${isTvConnected ? 'text-emerald-400 animate-pulse' : 'text-cyan-400'}`} />
              <span>{isTvConnected ? `TV: ${tvDeviceName || 'CONNECTED'}` : 'CAST TO TV'}</span>
            </button>

            {/* Playback Status Ticker */}
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase flex items-center gap-1 ${
                isPlaying
                  ? 'bg-rose-950/60 text-rose-400 border-rose-500/40 glow-text-cyan'
                  : isBuffering
                  ? 'bg-amber-950/60 text-amber-300 border-amber-500/40 animate-pulse'
                  : 'bg-cyan-950/40 text-cyan-400 border-cyan-500/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isPlaying ? 'bg-rose-500 animate-ping' : isBuffering ? 'bg-amber-400 animate-spin' : 'bg-cyan-600'
                }`}
              />
              <span>{isPlaying ? 'STREAMING ACTIVE' : isBuffering ? 'BUFFERING' : 'STANDBY'}</span>
            </span>
          </div>
        </div>

        {/* 2. VIDEO DISPLAY VIEWPORT */}
        <div
          ref={playerWrapperRef}
          className="relative w-full aspect-video rounded-md overflow-hidden bg-black/95 border border-cyan-500/30 shadow-inner group"
        >
          <div id={containerIdRef.current} className="w-full h-full" />

          {/* Holographic Autoplay Block Warning Overlay */}
          {autoplayBlocked && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center z-20 animate-fade-in">
              <Youtube className="w-10 h-10 text-cyan-400 mb-2 animate-bounce" />
              <p className="text-xs sm:text-sm font-hud font-semibold text-cyan-200 mb-1">
                Audio Autoplay Blocked by Browser
              </p>
              <p className="text-[11px] font-mono text-cyan-400/80 mb-3 max-w-xs">
                Tap below to authorize and engage YouTube stream playback.
              </p>
              <button
                onClick={() => {
                  playVideo();
                  setAutoplayBlocked(false);
                }}
                className="px-4 py-2 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(0,240,255,0.8)] transition-all"
              >
                Engage Playback Now
              </button>
            </div>
          )}

          {/* Embedding Restricted Warning Overlay */}
          {embedError && (
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center z-20 animate-fade-in">
              <AlertCircle className="w-10 h-10 text-amber-400 mb-2 animate-pulse" />
              <p className="text-xs sm:text-sm font-hud font-semibold text-amber-200 mb-1">
                Playback Restriction Detected
              </p>
              <p className="text-[11px] font-mono text-amber-300/80 mb-3 max-w-sm">
                {embedError}
              </p>
              <div className="flex items-center gap-2">
                <a
                  href={`https://www.youtube.com/watch?v=${currentVideoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-hud text-xs font-semibold uppercase flex items-center gap-1.5 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open on YouTube</span>
                </a>
                <button
                  onClick={nextVideo}
                  className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-hud text-xs font-bold uppercase transition-all"
                >
                  Skip to Next Track
                </button>
              </div>
            </div>
          )}

          {/* Quick HUD Overlays for Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            className="absolute top-2 right-2 p-1.5 rounded bg-black/60 hover:bg-cyan-950 text-cyan-300 border border-cyan-500/30 opacity-70 hover:opacity-100 transition-all z-10"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* 3. NOW PLAYING READOUT & TIMELINE TELEMETRY */}
        <div className="px-2.5 py-1.5 rounded bg-cyan-950/30 border border-cyan-500/20 flex flex-col gap-1.5 text-xs font-mono">
          <div className="flex items-center justify-between">
            <div className="truncate flex-1 mr-2 text-cyan-100">
              <span className="text-cyan-400/70 mr-1.5 uppercase text-[10px]">CURRENT TRACK:</span>
              <span className="font-semibold text-cyan-200">{currentTitle}</span>
              {currentChannel && (
                <span className="text-[10px] text-cyan-400/60 ml-1.5 truncate">({currentChannel})</span>
              )}
            </div>
            <div className="text-[10px] text-cyan-300 font-mono shrink-0">
              <span>{formatTime(currentTime)}</span>
              <span className="text-cyan-600 mx-1">/</span>
              <span className="text-cyan-400">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Interactive Scrub Timeline Bar */}
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={(e) => {
                const targetSec = Number(e.target.value);
                setCurrentTime(targetSec);
                if (playerInstanceRef.current?.seekTo) {
                  playerInstanceRef.current.seekTo(targetSec, true);
                }
              }}
              className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-900 rounded"
              title="Seek scrub bar"
            />
          </div>
        </div>

        {/* 4. TACTICAL PLAYER CONTROLS */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-black/40 p-2 rounded border border-cyan-500/20">
          {/* Play/Pause/Stop/Skip Controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={prevVideo}
              className="p-1.5 rounded bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-400 border border-cyan-500/30 transition-colors"
              title="Previous Video"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {isPlaying ? (
              <button
                onClick={pauseVideo}
                className="p-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 transition-colors"
                title="Pause Video"
              >
                <Pause className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={playVideo}
                className="p-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 transition-colors"
                title="Play Video"
              >
                <Play className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={nextVideo}
              className="p-1.5 rounded bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-400 border border-cyan-500/30 transition-colors"
              title="Next Video"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              onClick={stopVideo}
              className="p-1.5 rounded bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-400 border border-cyan-500/30 transition-colors"
              title="Stop Video"
            >
              <Square className="w-4 h-4" />
            </button>

            {/* Quick Seek buttons */}
            <button
              onClick={() => seekRelative(-10)}
              className="px-1.5 py-1 rounded bg-slate-900 hover:bg-cyan-950 text-cyan-300 border border-cyan-500/20 text-[10px] font-mono"
              title="Rewind 10s"
            >
              -10s
            </button>
            <button
              onClick={() => seekRelative(30)}
              className="px-1.5 py-1 rounded bg-slate-900 hover:bg-cyan-950 text-cyan-300 border border-cyan-500/20 text-[10px] font-mono"
              title="Forward 30s"
            >
              +30s
            </button>
          </div>

          {/* Volume Control Slider */}
          <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-300">
            <button
              onClick={() => {
                if (playerInstanceRef.current) {
                  if (isMuted) {
                    playerInstanceRef.current.unMute();
                    setIsMuted(false);
                  } else {
                    playerInstanceRef.current.mute();
                    setIsMuted(true);
                  }
                }
              }}
              className="text-cyan-400 hover:text-cyan-200"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-16 sm:w-20 accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded"
              title={`Volume: ${isMuted ? 'Muted' : `${volume}%`}`}
            />
            <span className="text-[10px] text-cyan-400/80 w-6 text-right">
              {isMuted ? '0%' : `${volume}%`}
            </span>
          </div>
        </div>

        {/* 5. SEARCH BAR & CATEGORY CHIPS */}
        <div className="flex flex-col gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSearch(searchQuery);
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search YouTube by voice or text (Hanuman Chalisa, Minecraft, Songs)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950/80 border border-cyan-500/30 rounded px-2.5 py-1.5 text-xs font-mono text-cyan-100 placeholder:text-cyan-600/60 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 rounded text-cyan-200 text-xs font-hud font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
            >
              {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>Search</span>
            </button>
          </form>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {CATEGORY_CHIPS.map((chip) => (
              <button
                key={chip.label}
                onClick={() => {
                  setSelectedCategory(chip.label);
                  if (chip.query) {
                    executeSearch(chip.query);
                  }
                }}
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full border whitespace-nowrap transition-all ${
                  selectedCategory === chip.label
                    ? 'bg-cyan-500/30 text-cyan-100 border-cyan-400 glow-text-cyan'
                    : 'bg-slate-950/60 text-cyan-400/70 border-cyan-500/20 hover:border-cyan-400/50 hover:text-cyan-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* 6. TAB SELECTOR: QUEUE VS RELATED RECOMMENDATIONS */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-1">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('queue')}
              className={`text-xs font-hud uppercase tracking-wider pb-1 flex items-center gap-1.5 transition-all ${
                activeTab === 'queue'
                  ? 'text-cyan-200 border-b-2 border-cyan-400 font-bold'
                  : 'text-cyan-500/70 hover:text-cyan-300'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Search Results ({searchResults.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('related')}
              className={`text-xs font-hud uppercase tracking-wider pb-1 flex items-center gap-1.5 transition-all ${
                activeTab === 'related'
                  ? 'text-cyan-200 border-b-2 border-cyan-400 font-bold'
                  : 'text-cyan-500/70 hover:text-cyan-300'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Related ({relatedVideos.length || 0})</span>
            </button>
          </div>

          <span className="text-[10px] font-mono text-cyan-500/70 hidden sm:inline">
            Voice: "Play the first video", "Next"
          </span>
        </div>

        {/* 7. VIDEO CARDS LIST */}
        <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
          {activeTab === 'queue' &&
            searchResults.map((item, index) => (
              <div
                key={item.id}
                className={`flex items-center gap-2 p-1.5 rounded border transition-all ${
                  currentVideoId === item.id
                    ? 'bg-cyan-950/70 border-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.25)]'
                    : 'bg-slate-950/40 border-cyan-500/15 hover:border-cyan-500/40 hover:bg-cyan-950/30'
                }`}
              >
                {/* Track index badge */}
                <span className="text-[10px] font-mono text-cyan-500/60 w-4 text-center shrink-0">
                  {index + 1}
                </span>

                {/* Thumbnail with duration badge */}
                <div
                  onClick={() => loadAndPlayVideo(item.id, item.title, item.channelTitle)}
                  className="relative w-16 h-10 shrink-0 rounded overflow-hidden cursor-pointer border border-cyan-500/30 group"
                >
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  {item.duration && (
                    <span className="absolute bottom-0.5 right-0.5 bg-black/85 text-[8px] font-mono text-cyan-200 px-1 rounded">
                      {item.duration}
                    </span>
                  )}
                </div>

                {/* Video Info */}
                <div
                  onClick={() => loadAndPlayVideo(item.id, item.title, item.channelTitle)}
                  className="flex-1 min-w-0 cursor-pointer"
                >
                  <p className="text-xs font-hud text-cyan-100 truncate hover:text-cyan-300 transition-colors">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-cyan-400/60 truncate">
                    <span className="truncate">{item.channelTitle}</span>
                    {item.views && (
                      <>
                        <span>•</span>
                        <span className="shrink-0">{item.views}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Direct Action Buttons: Play & Cast */}
                <div className="flex items-center gap-1 shrink-0 pr-1">
                  {/* Cast to Smart TV Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCastToTv?.(item.id, item.title);
                    }}
                    className="p-1 rounded hover:bg-cyan-900/40 text-cyan-400 hover:text-cyan-200 transition-colors"
                    title={`Play "${item.title}" on Smart TV`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                  </button>

                  {/* Play locally */}
                  <button
                    onClick={() => loadAndPlayVideo(item.id, item.title, item.channelTitle)}
                    className="p-1 rounded hover:bg-cyan-900/40 text-cyan-400 hover:text-cyan-200 transition-colors"
                    title="Play on Holo-Deck"
                  >
                    {currentVideoId === item.id && isPlaying ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping inline-block" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}

          {/* Related Recommendations Tab */}
          {activeTab === 'related' &&
            relatedVideos.map((item, index) => (
              <div
                key={`rel-${item.id}-${index}`}
                onClick={() => loadAndPlayVideo(item.id, item.title, item.channelTitle)}
                className="flex items-center gap-2 p-1.5 rounded border border-cyan-500/15 hover:border-cyan-500/40 bg-slate-950/40 hover:bg-cyan-950/30 cursor-pointer transition-all"
              >
                <div className="relative w-16 h-10 shrink-0 rounded overflow-hidden border border-cyan-500/30">
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {item.duration && (
                    <span className="absolute bottom-0.5 right-0.5 bg-black/85 text-[8px] font-mono text-cyan-200 px-1 rounded">
                      {item.duration}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-hud text-cyan-100 truncate">{item.title}</p>
                  <p className="text-[10px] font-mono text-cyan-400/60 truncate">{item.channelTitle}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0 pr-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCastToTv?.(item.id, item.title);
                    }}
                    className="p-1 rounded text-cyan-400 hover:text-cyan-200"
                    title="Cast to Smart TV"
                  >
                    <Tv className="w-3.5 h-3.5" />
                  </button>
                  <Play className="w-3.5 h-3.5 text-cyan-400" />
                </div>
              </div>
            ))}

          {activeTab === 'related' && relatedVideos.length === 0 && (
            <div className="text-center py-6 text-xs font-mono text-cyan-400/60">
              No related recommendations loaded yet. Play a video to activate neural recommendations.
            </div>
          )}
        </div>
      </div>
    );
  }
);
