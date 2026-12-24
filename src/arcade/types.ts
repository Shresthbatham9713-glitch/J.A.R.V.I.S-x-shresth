export type ArcadeGameId =
  | 'sky_flap'
  | 'snake_x'
  | 'block_puzzle'
  | 'hamster_pop'
  | 'reaction_rush'
  | 'memory_match'
  | 'tic_tac_toe'
  | 'game_2048'
  | 'color_reflex'
  | 'math_challenge'
  | 'bubble_pop';

export type ArcadeDifficulty = 'easy' | 'medium' | 'hard';

export type ArcadeCategory = 'all' | 'action' | 'puzzle' | 'reflex';

export interface GameRecord {
  highScore: number;
  bestMetric?: number;
  bestMetricLabel?: string;
  gamesPlayed: number;
  lastPlayedAt: number | null;
}

export interface ArcadeStats {
  soundEnabled: boolean;
  totalGamesPlayed: number;
  records: Record<ArcadeGameId, GameRecord>;
}

export interface ArcadeGameProps {
  difficulty: ArcadeDifficulty;
  soundEnabled: boolean;
  highScore: number;
  onGameStart: () => void;
  onGameEnd: (score: number, bestMetric?: number, bestMetricLabel?: string) => void;
}

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  title: string;
  tagline: string;
  category: Exclude<ArcadeCategory, 'all'>;
  featured?: boolean;
  controlsHint: string;
  scoreUnit: string;
  accent: 'lime' | 'blue' | 'silver';
}

export const ARCADE_GAMES: ArcadeGameMeta[] = [
  {
    id: 'sky_flap',
    title: 'SKY FLAP',
    tagline: 'Tap to fly your thruster drone through narrowing cyber gates with rising speed.',
    category: 'action',
    featured: true,
    controlsHint: 'Tap / Click / Space to fly',
    scoreUnit: 'pts',
    accent: 'lime',
  },
  {
    id: 'snake_x',
    title: 'SNAKE X',
    tagline: 'Guide the cyber serpent, absorb neon cores, and survive high-speed turns.',
    category: 'action',
    featured: true,
    controlsHint: 'Swipe / D-Pad / Arrow & WASD keys',
    scoreUnit: 'pts',
    accent: 'lime',
  },
  {
    id: 'block_puzzle',
    title: 'BLOCK PUZZLE',
    tagline: 'Rotate and lock falling geometric blocks to clear full rows as velocity rises.',
    category: 'puzzle',
    featured: true,
    controlsHint: 'On-screen controls / Arrow keys & Space',
    scoreUnit: 'pts',
    accent: 'blue',
  },
  {
    id: 'hamster_pop',
    title: 'HAMSTER POP',
    tagline: '60-second arcade challenge: tap cute cartoon hamsters fast and avoid empty holes.',
    category: 'reflex',
    featured: true,
    controlsHint: 'Tap / Click popping hamsters',
    scoreUnit: 'pts',
    accent: 'lime',
  },
  {
    id: 'reaction_rush',
    title: 'REACTION RUSH',
    tagline: '3-2-1 countdown, tap every glowing dot instantly, and track millisecond reflexes.',
    category: 'reflex',
    featured: true,
    controlsHint: 'Tap / Click target dots immediately',
    scoreUnit: 'pts',
    accent: 'blue',
  },
  {
    id: 'memory_match',
    title: 'MEMORY MATCH',
    tagline: 'Flip luminous Stark cards and clear all matching pairs in minimum moves.',
    category: 'puzzle',
    controlsHint: 'Tap cards to flip & match',
    scoreUnit: 'pts',
    accent: 'silver',
  },
  {
    id: 'tic_tac_toe',
    title: 'TIC TAC TOE',
    tagline: 'Challenge the tactical JARVIS AI (up to unbeatable minimax) or play 2P pass-and-play.',
    category: 'puzzle',
    controlsHint: 'Tap any open grid cell',
    scoreUnit: 'pts',
    accent: 'blue',
  },
  {
    id: 'game_2048',
    title: '2048',
    tagline: 'Slide and merge matching neon power tiles to forge the 2048 core and beyond.',
    category: 'puzzle',
    controlsHint: 'Swipe / Arrow keys / D-Pad',
    scoreUnit: 'pts',
    accent: 'lime',
  },
  {
    id: 'color_reflex',
    title: 'COLOR REFLEX',
    tagline: 'Beat the Stroop trap: tap the actual ink color before the reflex timer runs dry.',
    category: 'reflex',
    controlsHint: 'Tap matching ink color button',
    scoreUnit: 'pts',
    accent: 'blue',
  },
  {
    id: 'math_challenge',
    title: 'MATH CHALLENGE',
    tagline: 'Solve rapid-fire arithmetic equations under pressure to build massive streaks.',
    category: 'reflex',
    controlsHint: 'Tap the correct numerical answer',
    scoreUnit: 'pts',
    accent: 'silver',
  },
  {
    id: 'bubble_pop',
    title: 'BUBBLE POP',
    tagline: '60 FPS rising neon bubbles: chain rapid pops and dodge hazard mines.',
    category: 'action',
    controlsHint: 'Tap rising neon bubbles',
    scoreUnit: 'pts',
    accent: 'lime',
  },
];

export function createEmptyRecord(): GameRecord {
  return {
    highScore: 0,
    gamesPlayed: 0,
    lastPlayedAt: null,
  };
}
