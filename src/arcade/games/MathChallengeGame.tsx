import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Calculator, Pause, Play, RotateCcw } from 'lucide-react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import {
  MathQuestion,
  MathSessionMetrics,
  computeAccuracy,
  evaluateMathTurn,
  generateMathQuestion,
} from './mathChallengeEngine';

const INITIAL_METRICS: MathSessionMetrics = {
  score: 0,
  streak: 0,
  solved: 0,
  attempts: 0,
};

export const MathChallengeGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const questionSeqRef = useRef(1);
  const nextQuestion = useCallback(
    (diff: ArcadeGameProps['difficulty']) => {
      questionSeqRef.current += 1;
      return generateMathQuestion(diff, questionSeqRef.current);
    },
    []
  );

  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [timeLeft, setTimeLeft] = useState(60);
  const [metrics, setMetrics] = useState<MathSessionMetrics>(INITIAL_METRICS);
  const [flash, setFlash] = useState<'none' | 'ok' | 'err'>('none');
  const [question, setQuestion] = useState<MathQuestion>(() => generateMathQuestion(difficulty, 1));

  // Authoritative refs prevent stale-closure bugs and duplicate-tap race conditions
  const metricsRef = useRef<MathSessionMetrics>(INITIAL_METRICS);
  const questionRef = useRef<MathQuestion>(question);
  const lastAnsweredIdRef = useRef<number | null>(null);
  const hasEndedRef = useRef<boolean>(false);
  const flashTimerRef = useRef<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const clearFlashTimer = useCallback(() => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  const triggerFlash = useCallback(
    (kind: 'ok' | 'err') => {
      clearFlashTimer();
      setFlash(kind);
      flashTimerRef.current = window.setTimeout(() => {
        setFlash('none');
        flashTimerRef.current = null;
      }, 260);
    },
    [clearFlashTimer]
  );

  const startGame = useCallback(() => {
    clearFlashTimer();
    const firstQ = nextQuestion(difficulty);
    metricsRef.current = INITIAL_METRICS;
    questionRef.current = firstQ;
    lastAnsweredIdRef.current = null;
    hasEndedRef.current = false;

    setTimeLeft(60);
    setMetrics(INITIAL_METRICS);
    setFlash('none');
    setQuestion(firstQ);
    setStatus('playing');
    arcadeSfx.start(soundRef.current);
    onGameStart();
  }, [clearFlashTimer, difficulty, nextQuestion, onGameStart]);

  // Reset full session cleanly whenever difficulty changes
  useEffect(() => {
    clearFlashTimer();
    const freshQ = nextQuestion(difficulty);
    metricsRef.current = INITIAL_METRICS;
    questionRef.current = freshQ;
    lastAnsweredIdRef.current = null;
    hasEndedRef.current = false;

    setStatus('ready');
    setTimeLeft(60);
    setMetrics(INITIAL_METRICS);
    setFlash('none');
    setQuestion(freshQ);

    return clearFlashTimer;
  }, [clearFlashTimer, difficulty, nextQuestion]);

  // 1-second countdown tick (pure updater; completion handled cleanly in separate effect)
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) return 0;
        if (prev <= 6) arcadeSfx.tick(soundRef.current);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Finalize game exactly once when timer reaches 0
  useEffect(() => {
    if (status === 'playing' && timeLeft === 0 && !hasEndedRef.current) {
      hasEndedRef.current = true;
      setStatus('over');
      arcadeSfx.win(soundRef.current);
      const { score, solved } = metricsRef.current;
      onGameEnd(score, solved, `${solved} solved`);
    }
  }, [status, timeLeft, onGameEnd]);

  const answerOption = useCallback(
    (questionId: number, selectedValue: number) => {
      if (status !== 'playing') return;

      const activeQuestion = questionRef.current;
      // Guard against rapid double-taps or stale clicks on an already-answered question
      if (activeQuestion.id !== questionId || lastAnsweredIdRef.current === questionId) {
        return;
      }
      lastAnsweredIdRef.current = questionId;

      // Validate strictly by comparing selected value against programmatic correct answer
      const turn = evaluateMathTurn(metricsRef.current, activeQuestion, selectedValue, difficulty);
      metricsRef.current = turn.nextMetrics;
      setMetrics(turn.nextMetrics);

      if (turn.isCorrect) {
        triggerFlash('ok');
        arcadeSfx.score(soundRef.current);
      } else {
        triggerFlash('err');
        arcadeSfx.miss(soundRef.current);
      }

      const upcoming = nextQuestion(difficulty);
      questionRef.current = upcoming;
      setQuestion(upcoming);
    },
    [difficulty, nextQuestion, status, triggerFlash]
  );

  const { score, streak, solved, attempts } = metrics;
  const accuracy = computeAccuracy(solved, attempts);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center gap-4">
      {/* HUD */}
      <div className="w-full grid grid-cols-4 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Score</div>
          <div className="text-base font-mono font-black text-lime-300 tabular-nums">{score}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/35 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Timer</div>
          <div
            className={`text-base font-mono font-black tabular-nums ${
              timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-sky-300'
            }`}
          >
            {timeLeft}s
          </div>
        </div>
        <div className="bg-black/75 border border-slate-700 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Streak</div>
          <div className="text-base font-mono font-bold text-slate-100 tabular-nums">{streak}x</div>
        </div>
        <div className="bg-black/75 border border-slate-700 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Acc</div>
          <div className="text-base font-mono font-bold text-slate-200 tabular-nums">
            {attempts > 0 ? `${accuracy}%` : '--'}
          </div>
        </div>
      </div>

      {/* Main Arena */}
      <div className="relative w-full rounded-2xl bg-[#050a07] border border-lime-400/25 p-5 flex flex-col items-center gap-5">
        <div
          className={`w-full py-7 rounded-2xl bg-black/85 border text-center transition-colors ${
            flash === 'ok'
              ? 'border-lime-400/70'
              : flash === 'err'
              ? 'border-rose-500/70'
              : 'border-slate-800'
          }`}
        >
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-2">
            SOLVE EQUATION
          </div>
          <div className="text-4xl sm:text-5xl font-mono font-black text-slate-100 tracking-wide">
            {question.prompt} = <span className="text-lime-400">?</span>
          </div>
        </div>

        <div className="w-full grid grid-cols-2 gap-3">
          {question.options.map((opt) => (
            <button
              key={`${question.id}-${opt}`}
              type="button"
              onClick={() => answerOption(question.id, opt)}
              disabled={status !== 'playing'}
              className="min-h-[62px] rounded-xl bg-slate-900/90 hover:bg-lime-400/15 border border-slate-700 hover:border-lime-400 text-2xl font-mono font-black text-slate-100 active:scale-95 transition-all cursor-pointer"
            >
              {opt}
            </button>
          ))}
        </div>

        {status === 'ready' && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <Calculator className="w-9 h-9 text-lime-400" />
            <div className="text-xl font-display font-black text-lime-300 tracking-wider">
              MATH CHALLENGE
            </div>
            <p className="text-xs font-mono text-slate-300 max-w-xs">
              60-second mental arithmetic sprint. Build streaks for bonus points. Wrong answers cost 10 pts.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-1 px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-mono font-black text-sm cursor-pointer"
            >
              START 60s SPRINT
            </button>
          </div>
        )}

        {status === 'paused' && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="text-lg font-display font-black text-lime-300">PAUSED</div>
            <button
              type="button"
              onClick={() => setStatus('playing')}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> RESUME
            </button>
          </div>
        )}

        {status === 'over' && (
          <div className="absolute inset-0 rounded-2xl bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="text-xs font-mono text-sky-400 uppercase tracking-widest">TIME UP</div>
            <div className="text-3xl font-display font-black text-lime-300">{score} PTS</div>
            <div className="text-xs font-mono text-slate-300">
              Solved: <strong className="text-lime-200">{solved}</strong> • Accuracy:{' '}
              <strong className="text-sky-300">{accuracy}%</strong>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full flex items-center justify-between text-xs font-mono">
        <span className="text-slate-400">Best: {Math.max(highScore, score)}</span>
        <div className="flex items-center gap-2">
          {status === 'playing' || status === 'paused' ? (
            <button
              type="button"
              onClick={() => setStatus((s) => (s === 'paused' ? 'playing' : 'paused'))}
              className="px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {status === 'paused' ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={startGame}
            className="px-3.5 py-2 rounded-lg bg-lime-400/15 border border-lime-400/50 text-lime-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>
    </div>
  );
};
