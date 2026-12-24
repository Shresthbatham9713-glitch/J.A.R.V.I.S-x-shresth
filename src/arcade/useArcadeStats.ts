import { useState, useCallback, useEffect } from 'react';
import { ARCADE_GAMES, ArcadeGameId, ArcadeStats, GameRecord, createEmptyRecord } from './types';

const STORAGE_KEY = 'jarvis_x_arcade_stats_v1';

function buildDefaultStats(): ArcadeStats {
  const records = {} as Record<ArcadeGameId, GameRecord>;
  for (const g of ARCADE_GAMES) {
    records[g.id] = createEmptyRecord();
  }
  return {
    soundEnabled: true,
    totalGamesPlayed: 0,
    records,
  };
}

function loadArcadeStats(): ArcadeStats {
  const defaults = buildDefaultStats();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const records = { ...defaults.records };
    if (parsed && typeof parsed.records === 'object' && parsed.records !== null) {
      for (const g of ARCADE_GAMES) {
        const entry = parsed.records[g.id];
        if (entry && typeof entry === 'object') {
          records[g.id] = {
            highScore: typeof entry.highScore === 'number' && Number.isFinite(entry.highScore) ? Math.max(0, entry.highScore) : 0,
            bestMetric: typeof entry.bestMetric === 'number' && Number.isFinite(entry.bestMetric) ? entry.bestMetric : undefined,
            bestMetricLabel: typeof entry.bestMetricLabel === 'string' ? entry.bestMetricLabel.slice(0, 60) : undefined,
            gamesPlayed: typeof entry.gamesPlayed === 'number' && Number.isFinite(entry.gamesPlayed) ? Math.max(0, Math.floor(entry.gamesPlayed)) : 0,
            lastPlayedAt: typeof entry.lastPlayedAt === 'number' ? entry.lastPlayedAt : null,
          };
        }
      }
    }
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      totalGamesPlayed:
        typeof parsed.totalGamesPlayed === 'number' && Number.isFinite(parsed.totalGamesPlayed)
          ? Math.max(0, Math.floor(parsed.totalGamesPlayed))
          : Object.values(records).reduce((acc, r) => acc + r.gamesPlayed, 0),
      records,
    };
  } catch {
    return defaults;
  }
}

export function useArcadeStats() {
  const [stats, setStats] = useState<ArcadeStats>(() => loadArcadeStats());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage quota failures
    }
  }, [stats]);

  const toggleSound = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }, []);

  const recordGameStart = useCallback((gameId: ArcadeGameId) => {
    setStats((prev) => {
      const existing = prev.records[gameId] || createEmptyRecord();
      return {
        ...prev,
        totalGamesPlayed: prev.totalGamesPlayed + 1,
        records: {
          ...prev.records,
          [gameId]: {
            ...existing,
            gamesPlayed: existing.gamesPlayed + 1,
            lastPlayedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const recordGameResult = useCallback(
    (gameId: ArcadeGameId, score: number, bestMetric?: number, bestMetricLabel?: string) => {
      const cleanScore = Math.max(0, Math.round(score));
      setStats((prev) => {
        const existing = prev.records[gameId] || createEmptyRecord();
        const isLowerBetter = gameId === 'reaction_rush' || gameId === 'memory_match';
        let nextBestMetric = existing.bestMetric;
        let nextBestLabel = existing.bestMetricLabel;

        if (typeof bestMetric === 'number' && Number.isFinite(bestMetric) && bestMetric > 0) {
          const shouldReplace =
            nextBestMetric === undefined ||
            (isLowerBetter ? bestMetric < nextBestMetric : bestMetric > nextBestMetric);
          if (shouldReplace) {
            nextBestMetric = bestMetric;
            nextBestLabel = bestMetricLabel;
          }
        }

        return {
          ...prev,
          records: {
            ...prev.records,
            [gameId]: {
              ...existing,
              highScore: Math.max(existing.highScore, cleanScore),
              bestMetric: nextBestMetric,
              bestMetricLabel: nextBestLabel,
              lastPlayedAt: Date.now(),
            },
          },
        };
      });
    },
    []
  );

  const resetAllStats = useCallback(() => {
    setStats((prev) => ({
      ...buildDefaultStats(),
      soundEnabled: prev.soundEnabled,
    }));
  }, []);

  const getSpokenScoreSummary = useCallback(() => {
    const played = ARCADE_GAMES.filter((g) => (stats.records[g.id]?.gamesPlayed || 0) > 0);
    if (stats.totalGamesPlayed === 0 || played.length === 0) {
      return 'Sir, your JARVIS X Arcade leaderboard is freshly initialized. No games have been played yet.';
    }
    const topGames = [...played]
      .sort((a, b) => (stats.records[b.id]?.highScore || 0) - (stats.records[a.id]?.highScore || 0))
      .slice(0, 3)
      .map((g) => `${g.title}: ${stats.records[g.id].highScore} points`);

    return `Sir, you have played ${stats.totalGamesPlayed} arcade ${
      stats.totalGamesPlayed === 1 ? 'game' : 'games'
    } across ${played.length} titles. Top records: ${topGames.join(', ')}.`;
  }, [stats]);

  return {
    stats,
    toggleSound,
    recordGameStart,
    recordGameResult,
    resetAllStats,
    getSpokenScoreSummary,
  };
}
