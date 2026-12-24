import React, { useState, useMemo } from 'react';
import {
  Gamepad2,
  ArrowLeft,
  Volume2,
  VolumeX,
  Trophy,
  Play,
  Sparkles,
  Flame,
  Brain,
  Zap,
  Grid2x2,
  Target,
  Calculator,
  Palette,
  Layers,
  Bird,
  Orbit,
  Trash2,
  BarChart3,
} from 'lucide-react';
import {
  ARCADE_GAMES,
  ArcadeCategory,
  ArcadeDifficulty,
  ArcadeGameId,
  ArcadeStats,
} from './types';
import { SkyFlapGame } from './games/SkyFlapGame';
import { SnakeXGame } from './games/SnakeXGame';
import { BlockPuzzleGame } from './games/BlockPuzzleGame';
import { HamsterPopGame } from './games/HamsterPopGame';
import { ReactionRushGame } from './games/ReactionRushGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { TicTacToeGame } from './games/TicTacToeGame';
import { Game2048 } from './games/Game2048';
import { ColorReflexGame } from './games/ColorReflexGame';
import { MathChallengeGame } from './games/MathChallengeGame';
import { BubblePopGame } from './games/BubblePopGame';

interface JarvisArcadeCenterProps {
  stats: ArcadeStats;
  activeGameId: ArcadeGameId | null;
  showScoresView: boolean;
  onSelectGame: (gameId: ArcadeGameId | null) => void;
  onToggleScoresView: (open: boolean) => void;
  onToggleSound: () => void;
  onRecordGameStart: (gameId: ArcadeGameId) => void;
  onRecordGameResult: (
    gameId: ArcadeGameId,
    score: number,
    bestMetric?: number,
    bestMetricLabel?: string
  ) => void;
  onResetAllStats: () => void;
  onExitArcade: () => void;
}

const GAME_ICONS: Record<ArcadeGameId, React.ComponentType<{ className?: string }>> = {
  sky_flap: Bird,
  snake_x: Orbit,
  block_puzzle: Layers,
  hamster_pop: Sparkles,
  reaction_rush: Target,
  memory_match: Brain,
  tic_tac_toe: Grid2x2,
  game_2048: Flame,
  color_reflex: Palette,
  math_challenge: Calculator,
  bubble_pop: Zap,
};

export const JarvisArcadeCenter: React.FC<JarvisArcadeCenterProps> = ({
  stats,
  activeGameId,
  showScoresView,
  onSelectGame,
  onToggleScoresView,
  onToggleSound,
  onRecordGameStart,
  onRecordGameResult,
  onResetAllStats,
  onExitArcade,
}) => {
  const [category, setCategory] = useState<ArcadeCategory>('all');
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [confirmReset, setConfirmReset] = useState(false);

  const activeMeta = useMemo(
    () => (activeGameId ? ARCADE_GAMES.find((g) => g.id === activeGameId) || null : null),
    [activeGameId]
  );

  const filteredGames = useMemo(() => {
    if (category === 'all') return ARCADE_GAMES;
    return ARCADE_GAMES.filter((g) => g.category === category);
  }, [category]);

  const summary = useMemo(() => {
    const entries = Object.values(stats.records);
    const titlesPlayed = entries.filter((r) => r.gamesPlayed > 0).length;
    const highestOverall = entries.reduce((max, r) => Math.max(max, r.highScore), 0);
    const bestReaction = stats.records.reaction_rush?.bestMetric;
    return { titlesPlayed, highestOverall, bestReaction };
  }, [stats]);

  const renderActiveGame = () => {
    if (!activeGameId) return null;
    const commonProps = {
      difficulty,
      soundEnabled: stats.soundEnabled,
      highScore: stats.records[activeGameId]?.highScore || 0,
      onGameStart: () => onRecordGameStart(activeGameId),
      onGameEnd: (score: number, bestMetric?: number, bestMetricLabel?: string) =>
        onRecordGameResult(activeGameId, score, bestMetric, bestMetricLabel),
    };

    switch (activeGameId) {
      case 'sky_flap':
        return <SkyFlapGame {...commonProps} />;
      case 'snake_x':
        return <SnakeXGame {...commonProps} />;
      case 'block_puzzle':
        return <BlockPuzzleGame {...commonProps} />;
      case 'hamster_pop':
        return <HamsterPopGame {...commonProps} />;
      case 'reaction_rush':
        return <ReactionRushGame {...commonProps} />;
      case 'memory_match':
        return <MemoryMatchGame {...commonProps} />;
      case 'tic_tac_toe':
        return <TicTacToeGame {...commonProps} />;
      case 'game_2048':
        return <Game2048 {...commonProps} />;
      case 'color_reflex':
        return <ColorReflexGame {...commonProps} />;
      case 'math_challenge':
        return <MathChallengeGame {...commonProps} />;
      case 'bubble_pop':
        return <BubblePopGame {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <div
      data-testid="jarvis-x-arcade"
      className="fixed inset-0 z-50 bg-[#030604] text-slate-100 overflow-y-auto overflow-x-hidden flex flex-col"
    >
      {/* Subtle futuristic cyber ambient glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 10%, rgba(163,230,53,0.14), transparent 42%), radial-gradient(circle at 88% 18%, rgba(56,189,248,0.12), transparent 40%), linear-gradient(rgba(163,230,53,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(163,230,53,0.03) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 36px 36px, 36px 36px',
        }}
      />

      {/* Sticky Futuristic Arcade Header */}
      <header className="sticky top-0 z-30 border-b border-lime-400/25 bg-[#030604]/92 backdrop-blur-md">
        <div className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-lime-400 to-sky-400" />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeMeta ? (
              <button
                type="button"
                onClick={() => onSelectGame(null)}
                data-testid="arcade-back-to-dashboard"
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-lime-400/15 border border-lime-400/40 text-lime-300 font-mono text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>ARCADE</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onExitArcade}
                data-testid="arcade-exit-to-jarvis"
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-sky-400/15 border border-slate-700 hover:border-sky-400/60 text-slate-200 font-mono text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-sky-400" />
                <span>JARVIS</span>
              </button>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-lime-400 shrink-0" />
                <h1 className="font-display font-black text-sm sm:text-lg tracking-wider text-slate-100 truncate">
                  {activeMeta ? activeMeta.title : 'JARVIS X ARCADE'}
                </h1>
              </div>
              <p className="text-[10px] font-mono text-lime-400/75 tracking-widest uppercase truncate">
                {activeMeta ? activeMeta.controlsHint : 'MINI GAME CENTER • 11 BUILT-IN TITLES'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!activeMeta && (
              <button
                type="button"
                onClick={() => onToggleScoresView(!showScoresView)}
                data-testid="arcade-scores-toggle"
                className={`px-2.5 sm:px-3 py-2 rounded-xl border font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  showScoresView
                    ? 'bg-lime-400 text-black border-lime-300'
                    : 'bg-black/70 border-sky-400/40 text-sky-300 hover:border-sky-300'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span className="hidden xs:inline sm:inline">SCORES</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              data-testid="arcade-sound-toggle"
              aria-label={stats.soundEnabled ? 'Mute Arcade Sound' : 'Enable Arcade Sound'}
              className={`px-2.5 py-2 rounded-xl border font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                stats.soundEnabled
                  ? 'bg-lime-400/15 border-lime-400/50 text-lime-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {stats.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{stats.soundEnabled ? 'SFX ON' : 'SFX OFF'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {activeMeta ? (
          /* Dedicated Playable Screen for Selected Game */
          <div className="flex flex-col items-center gap-4">
            {/* Game Sub-Bar: Difficulty + Personal Best */}
            <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-2 bg-black/70 border border-slate-800 rounded-2xl px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 mr-1">
                  LEVEL
                </span>
                {(['easy', 'medium', 'hard'] as ArcadeDifficulty[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase transition-all cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-lime-400 text-black shadow-[0_0_12px_rgba(163,230,53,0.45)]'
                        : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-lime-400/50'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-slate-400">
                  HIGH:{' '}
                  <strong className="text-lime-300">
                    {stats.records[activeMeta.id]?.highScore || 0}
                  </strong>
                </span>
                {stats.records[activeMeta.id]?.bestMetricLabel && (
                  <span className="text-sky-300 hidden sm:inline">
                    ({stats.records[activeMeta.id].bestMetricLabel})
                  </span>
                )}
              </div>
            </div>

            {/* Active Game Canvas / Board */}
            <div className="w-full">{renderActiveGame()}</div>
          </div>
        ) : showScoresView ? (
          /* Personal Best Scores & Records View */
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-black text-xl sm:text-2xl text-lime-300 tracking-wide flex items-center gap-2">
                  <BarChart3 className="w-6 h-6 text-sky-400" /> PERSONAL BEST RECORDS
                </h2>
                <p className="text-xs font-mono text-slate-400">
                  Saved locally on this device • {stats.totalGamesPlayed} total games played
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleScoresView(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-lime-400 text-slate-200 text-xs font-mono font-bold cursor-pointer"
                >
                  BACK TO GAMES
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3 py-2 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Reset
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllStats();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-500 text-black text-xs font-mono font-black cursor-pointer"
                  >
                    CONFIRM RESET
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ARCADE_GAMES.map((game) => {
                const rec = stats.records[game.id];
                const Icon = GAME_ICONS[game.id];
                return (
                  <div
                    key={game.id}
                    className="rounded-2xl bg-black/75 border border-slate-800 hover:border-lime-400/50 p-4 flex items-center justify-between gap-3 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-lime-400/10 border border-lime-400/30 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-lime-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-slate-100 truncate">
                          {game.title}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          Played: {rec?.gamesPlayed || 0}
                          {rec?.bestMetricLabel ? ` • ${rec.bestMetricLabel}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg font-mono font-black text-lime-300 tabular-nums">
                        {rec?.highScore || 0}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleScoresView(false);
                          onSelectGame(game.id);
                        }}
                        className="text-[10px] font-mono uppercase text-sky-400 hover:text-sky-200 font-bold cursor-pointer"
                      >
                        PLAY →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Arcade Dashboard Grid */
          <div className="flex flex-col gap-5">
            {/* Hero Telemetry Stats Strip */}
            <section className="rounded-2xl bg-gradient-to-br from-[#07110b] via-black to-[#040b14] border border-lime-400/30 p-4 sm:p-5 shadow-[0_0_35px_rgba(163,230,53,0.08)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-lime-400">
                    STARK ENTERTAINMENT CORE // OFFLINE LOCAL ENGINE
                  </div>
                  <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-slate-100 mt-1">
                    SELECT YOUR <span className="text-lime-400">SIMULATION</span>
                  </h2>
                  <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1">
                    Say “Play Snake”, “Start Reaction Rush”, or “Open Hamster Pop” anytime.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
                  <div className="rounded-xl bg-black/80 border border-lime-400/25 px-3 py-2 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Played</div>
                    <div className="text-lg font-mono font-black text-lime-300 tabular-nums">
                      {stats.totalGamesPlayed}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/80 border border-sky-400/25 px-3 py-2 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Top Score</div>
                    <div className="text-lg font-mono font-black text-sky-300 tabular-nums">
                      {summary.highestOverall}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/80 border border-slate-700 px-3 py-2 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">
                      {summary.bestReaction ? 'Reflex' : 'Titles'}
                    </div>
                    <div className="text-lg font-mono font-black text-slate-100 tabular-nums">
                      {summary.bestReaction ? `${summary.bestReaction}ms` : `${summary.titlesPlayed}/11`}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Category Filters & Default Difficulty */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: 'ALL (11)' },
                    { id: 'action', label: 'ACTION' },
                    { id: 'puzzle', label: 'PUZZLE' },
                    { id: 'reflex', label: 'REFLEX' },
                  ] as Array<{ id: ArcadeCategory; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold tracking-wider transition-all shrink-0 cursor-pointer ${
                      category === tab.id
                        ? 'bg-lime-400 text-black shadow-[0_0_16px_rgba(163,230,53,0.45)]'
                        : 'bg-black/70 border border-slate-800 text-slate-300 hover:border-lime-400/40'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono text-slate-400 uppercase">DIFFICULTY:</span>
                {(['easy', 'medium', 'hard'] as ArcadeDifficulty[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-bold uppercase cursor-pointer transition-all ${
                      difficulty === lvl
                        ? 'bg-sky-400 text-black'
                        : 'bg-black/70 border border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Glowing Game Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 pb-6">
              {filteredGames.map((game) => {
                const Icon = GAME_ICONS[game.id];
                const rec = stats.records[game.id];
                const accentBorder =
                  game.accent === 'blue'
                    ? 'hover:border-sky-400/80 hover:shadow-[0_0_24px_rgba(56,189,248,0.18)]'
                    : game.accent === 'silver'
                    ? 'hover:border-slate-300/75 hover:shadow-[0_0_24px_rgba(203,213,225,0.16)]'
                    : 'hover:border-lime-400/80 hover:shadow-[0_0_24px_rgba(163,230,53,0.2)]';
                const iconBox =
                  game.accent === 'blue'
                    ? 'bg-sky-400/10 border-sky-400/40 text-sky-300'
                    : game.accent === 'silver'
                    ? 'bg-slate-300/10 border-slate-400/40 text-slate-200'
                    : 'bg-lime-400/10 border-lime-400/40 text-lime-300';

                return (
                  <div
                    key={game.id}
                    data-testid={`arcade-card-${game.id}`}
                    className={`group rounded-2xl bg-gradient-to-b from-[#080f0b] to-black border border-slate-800/90 p-4 flex flex-col justify-between gap-4 transition-all duration-200 ${accentBorder}`}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${iconBox}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {game.featured && (
                            <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-lime-400/15 border border-lime-400/40 text-lime-300">
                              CORE
                            </span>
                          )}
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-300">
                            {game.category}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display font-black text-base tracking-wide text-slate-100 group-hover:text-lime-300 transition-colors">
                          {game.title}
                        </h3>
                        <p className="text-xs font-mono text-slate-400 mt-1 leading-relaxed">
                          {game.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 gap-2">
                      <div className="text-[11px] font-mono">
                        <div className="text-slate-400">
                          BEST:{' '}
                          <strong className="text-lime-300 tabular-nums">
                            {rec?.highScore || 0}
                          </strong>
                        </div>
                        {rec?.bestMetricLabel ? (
                          <div className="text-[10px] text-sky-300">{rec.bestMetricLabel}</div>
                        ) : (
                          <div className="text-[10px] text-slate-500">
                            Played {rec?.gamesPlayed || 0}×
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectGame(game.id)}
                        data-testid={`arcade-play-${game.id}`}
                        className="px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-mono font-black text-xs tracking-wider flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-[0_0_14px_rgba(163,230,53,0.3)]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        PLAY
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
