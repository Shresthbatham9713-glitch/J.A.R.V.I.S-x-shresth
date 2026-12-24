import { ARCADE_GAMES, ArcadeGameId } from './types';

export interface ParsedArcadeIntent {
  action: 'open_arcade' | 'open_game' | 'show_scores' | 'close_arcade';
  gameId?: ArcadeGameId;
  gameTitle?: string;
}

const GAME_PATTERNS: Array<{ id: ArcadeGameId; regex: RegExp }> = [
  { id: 'sky_flap', regex: /\b(sky\s*flap|flappy(\s*bird)?)\b/i },
  { id: 'snake_x', regex: /\b(snake(\s*x)?|सांप)\b/i },
  { id: 'block_puzzle', regex: /\b(block\s*puzzle|tetris|blocks)\b/i },
  { id: 'hamster_pop', regex: /\b(hamster\s*pop|hamster|whack)\b/i },
  { id: 'reaction_rush', regex: /\b(reaction\s*rush|reaction\s*game|reflex\s*dots)\b/i },
  { id: 'memory_match', regex: /\b(memory\s*match|memory\s*game|card\s*match)\b/i },
  { id: 'tic_tac_toe', regex: /\b(tic\s*tac\s*toe|noughts\s*and\s*crosses|xo\s*game)\b/i },
  { id: 'game_2048', regex: /\b(2048)\b/i },
  { id: 'color_reflex', regex: /\b(color\s*reflex|colour\s*reflex|stroop)\b/i },
  { id: 'math_challenge', regex: /\b(math\s*challenge|maths?\s*game|math\s*quiz)\b/i },
  { id: 'bubble_pop', regex: /\b(bubble\s*pop|bubbles?)\b/i },
];

export function parseArcadeVoiceCommand(rawInput: string): ParsedArcadeIntent | null {
  const text = rawInput.trim();
  if (!text) return null;

  // Close arcade
  if (/\b(close|exit|leave|quit)\s+(the\s+)?(jarvis\s*x?\s*)?(arcade|game\s*center|games)\b/i.test(text)) {
    return { action: 'close_arcade' };
  }

  // Show scores
  if (
    /\b(show|check|read|what\s+are|display|open|view)\b.*\b(game\s*scores?|arcade\s*scores?|high\s*scores?|arcade\s*records?|my\s*scores?)\b/i.test(
      text
    ) ||
    /^(my\s+)?(game\s*scores?|arcade\s*scores?|high\s*scores?)$/i.test(text)
  ) {
    return { action: 'show_scores' };
  }

  // Specific game launch (Play / Start / Open / Launch <game>)
  const hasLaunchVerb =
    /\b(play|start|open|launch|run|load|खेलो|शुरू|खोलो)\b/i.test(text) ||
    text.split(/\s+/).length <= 3;

  if (hasLaunchVerb) {
    for (const item of GAME_PATTERNS) {
      if (item.regex.test(text)) {
        const meta = ARCADE_GAMES.find((g) => g.id === item.id);
        return {
          action: 'open_game',
          gameId: item.id,
          gameTitle: meta?.title || item.id,
        };
      }
    }
  }

  // Open Arcade dashboard
  if (
    /\b(open|launch|start|enter|show|go\s+to)\s+(the\s+)?(jarvis\s*x?\s*)?(arcade|mini\s*game\s*center|game\s*center|games)\b/i.test(
      text
    ) ||
    /\b(आर्केड|गेम\s*सेंटर|गेम्स)\s*(खोलो|शुरू\s*करो)?/i.test(text) ||
    /^(jarvis\s*x?\s*)?arcade$/i.test(text)
  ) {
    return { action: 'open_arcade' };
  }

  return null;
}
