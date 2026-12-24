import { ArcadeDifficulty } from '../types';

export type MathOperator = '+' | '-' | '×' | '÷';

export interface MathQuestion {
  id: number;
  a: number;
  b: number;
  op: MathOperator;
  prompt: string;
  correctAnswer: number;
  options: number[];
}

export interface MathSessionMetrics {
  score: number;
  streak: number;
  solved: number;
  attempts: number;
}

export interface MathTurnResult {
  isCorrect: boolean;
  nextMetrics: MathSessionMetrics;
  accuracy: number;
}

/**
 * Single programmatic source of truth for evaluating any generated equation.
 */
export function computeAnswer(a: number, op: MathOperator, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0) {
        throw new Error('Division by zero is not allowed');
      }
      if (a % b !== 0) {
        throw new Error(`Non-integer division generated: ${a} ÷ ${b}`);
      }
      return a / b;
  }
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates three unique incorrect integer distractors that are close enough
 * to be challenging while guaranteed never to equal correctAnswer.
 */
function generateIncorrectOptions(correctAnswer: number, op: MathOperator): number[] {
  const distractors = new Set<number>();
  const minAllowed = 0;

  // Step 1: Plausible near-answer candidates (e.g., off-by-1, off-by-2, off-by-10, nearby range)
  const spread = Math.max(5, Math.min(20, Math.round(Math.abs(correctAnswer) * 0.25) + 4));
  const preferredOffsets =
    op === '×'
      ? [-10, -4, -3, -2, -1, 1, 2, 3, 4, 10]
      : [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10];

  let guard = 0;
  while (distractors.size < 3 && guard < 120) {
    guard++;
    let candidate: number;
    if (guard <= 30 && Math.random() < 0.55) {
      const offset = preferredOffsets[Math.floor(Math.random() * preferredOffsets.length)];
      candidate = correctAnswer + offset;
    } else {
      const offset = randomInt(-spread, spread);
      candidate = correctAnswer + offset;
    }

    if (
      Number.isInteger(candidate) &&
      candidate >= minAllowed &&
      candidate !== correctAnswer
    ) {
      distractors.add(candidate);
    }
  }

  // Deterministic fallback so we can NEVER hang or produce fewer than 3 unique distractors
  let fallbackOffset = 1;
  while (distractors.size < 3) {
    const plus = correctAnswer + fallbackOffset;
    if (plus !== correctAnswer && plus >= minAllowed) {
      distractors.add(plus);
    }
    if (distractors.size < 3) {
      const minus = correctAnswer - fallbackOffset;
      if (minus !== correctAnswer && minus >= minAllowed) {
        distractors.add(minus);
      }
    }
    fallbackOffset++;
  }

  return Array.from(distractors).slice(0, 3);
}

/**
 * Generates a validated arithmetic question with:
 * - Programmatically computed exact integer correctAnswer
 * - Exactly 1 correct option + 3 unique incorrect options
 * - Fisher-Yates shuffled options array
 */
export function generateMathQuestion(
  difficulty: ArcadeDifficulty,
  id: number = Date.now()
): MathQuestion {
  const ops: MathOperator[] =
    difficulty === 'easy'
      ? ['+', '-']
      : difficulty === 'medium'
      ? ['+', '-', '×']
      : ['+', '-', '×', '÷'];

  const op = ops[Math.floor(Math.random() * ops.length)];

  let a = 0;
  let b = 0;

  if (op === '+') {
    if (difficulty === 'easy') {
      a = randomInt(2, 20);
      b = randomInt(2, 20);
    } else if (difficulty === 'medium') {
      a = randomInt(10, 55);
      b = randomInt(5, 50);
    } else {
      a = randomInt(20, 99);
      b = randomInt(15, 99);
    }
  } else if (op === '-') {
    if (difficulty === 'easy') {
      a = randomInt(8, 30);
      b = randomInt(1, a - 1);
    } else if (difficulty === 'medium') {
      a = randomInt(20, 75);
      b = randomInt(5, a - 1);
    } else {
      a = randomInt(40, 140);
      b = randomInt(12, a - 1);
    }
  } else if (op === '×') {
    if (difficulty === 'medium') {
      a = randomInt(2, 12);
      b = randomInt(2, 9);
    } else {
      a = randomInt(3, 16);
      b = randomInt(3, 12);
    }
  } else {
    // Exact integer division: choose divisor b and quotient q, then set dividend a = b * q
    // and compute correctAnswer programmatically via computeAnswer(a, '÷', b).
    const divisor = randomInt(2, 12);
    const quotient = randomInt(2, 15);
    a = divisor * quotient;
    b = divisor;
  }

  const correctAnswer = computeAnswer(a, op, b);
  const wrongOptions = generateIncorrectOptions(correctAnswer, op);
  const options = fisherYatesShuffle([correctAnswer, ...wrongOptions]);

  // Strict runtime invariant verification
  const uniqueCount = new Set(options).size;
  const correctCount = options.filter((opt) => opt === correctAnswer).length;
  if (options.length !== 4 || uniqueCount !== 4 || correctCount !== 1) {
    throw new Error(
      `Invalid MathQuestion options generated for ${a} ${op} ${b} = ${correctAnswer}`
    );
  }

  return {
    id,
    a,
    b,
    op,
    prompt: `${a} ${op} ${b}`,
    correctAnswer,
    options,
  };
}

/**
 * Validates the user's selected option value directly against the programmatically
 * calculated answer of the equation (never by array index).
 */
export function validateMathAnswer(question: MathQuestion, selectedValue: number): boolean {
  if (typeof selectedValue !== 'number' || !Number.isFinite(selectedValue)) {
    return false;
  }
  const actualAnswer = computeAnswer(question.a, question.op, question.b);
  return selectedValue === actualAnswer && selectedValue === question.correctAnswer;
}

/**
 * Calculates integer percentage accuracy (0-100). Returns 0 when no attempts have been made.
 */
export function computeAccuracy(solved: number, attempts: number): number {
  if (attempts <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((solved / attempts) * 100)));
}

/**
 * Evaluates a single answered turn and returns updated score, streak, solved, attempts, and accuracy.
 */
export function evaluateMathTurn(
  current: MathSessionMetrics,
  question: MathQuestion,
  selectedValue: number,
  difficulty: ArcadeDifficulty
): MathTurnResult {
  const isCorrect = validateMathAnswer(question, selectedValue);
  const nextAttempts = current.attempts + 1;

  if (isCorrect) {
    const nextStreak = current.streak + 1;
    const diffBase = difficulty === 'hard' ? 35 : difficulty === 'medium' ? 25 : 15;
    const streakBonus = Math.min(30, nextStreak * 4);
    const nextScore = current.score + diffBase + streakBonus;
    const nextSolved = current.solved + 1;
    const nextMetrics: MathSessionMetrics = {
      score: nextScore,
      streak: nextStreak,
      solved: nextSolved,
      attempts: nextAttempts,
    };
    return {
      isCorrect: true,
      nextMetrics,
      accuracy: computeAccuracy(nextSolved, nextAttempts),
    };
  }

  const nextMetrics: MathSessionMetrics = {
    score: Math.max(0, current.score - 10),
    streak: 0,
    solved: current.solved,
    attempts: nextAttempts,
  };
  return {
    isCorrect: false,
    nextMetrics,
    accuracy: computeAccuracy(current.solved, nextAttempts),
  };
}
