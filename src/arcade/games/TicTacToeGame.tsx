import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bot, Users, RotateCcw, Pause, Play, Trophy } from 'lucide-react';
import { ArcadeGameProps, ArcadeDifficulty } from '../types';
import { arcadeSfx } from '../arcadeAudio';

type Cell = 'X' | 'O' | null;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Cell[]): { winner: 'X' | 'O' | 'draw' | null; line: number[] } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: [] };
  }
  return { winner: null, line: [] };
}

function minimax(board: Cell[], isMaximizing: boolean, depth: number): number {
  const { winner } = checkWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (winner === 'draw') return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'O';
        best = Math.max(best, minimax(board, false, depth + 1));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'X';
        best = Math.min(best, minimax(board, true, depth + 1));
        board[i] = null;
      }
    }
    return best;
  }
}

function pickAiMove(board: Cell[], difficulty: ArcadeDifficulty): number {
  const open = board.map((c, idx) => (c === null ? idx : -1)).filter((idx) => idx !== -1);
  if (open.length === 0) return -1;

  if (difficulty === 'easy') {
    if (Math.random() < 0.72) {
      return open[Math.floor(Math.random() * open.length)];
    }
  }

  // Immediate win or block check
  for (const mark of ['O', 'X'] as const) {
    for (const idx of open) {
      const clone = [...board];
      clone[idx] = mark;
      if (checkWinner(clone).winner === mark) {
        if (difficulty === 'medium' && mark === 'X' && Math.random() < 0.22) continue;
        return idx;
      }
    }
  }

  if (difficulty === 'medium') {
    if (board[4] === null && Math.random() < 0.65) return 4;
    return open[Math.floor(Math.random() * open.length)];
  }

  // Hard: unbeatable minimax
  let bestScore = -Infinity;
  let bestMove = open[0];
  const clone = [...board];
  for (const idx of open) {
    clone[idx] = 'O';
    const score = minimax(clone, false, 0);
    clone[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

export const TicTacToeGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const [mode, setMode] = useState<'ai' | '2p'>('ai');
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<{ winner: 'X' | 'O' | 'draw' | null; line: number[] }>({
    winner: null,
    line: [],
  });
  const [wins, setWins] = useState(0);
  const [draws, setDraws] = useState(0);
  const [losses, setLosses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const startedRef = useRef(false);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const startRound = useCallback(
    (resetStats = false) => {
      setBoard(Array(9).fill(null));
      setTurn('X');
      setResult({ winner: null, line: [] });
      setPaused(false);
      startedRef.current = false;
      if (resetStats) {
        setWins(0);
        setDraws(0);
        setLosses(0);
        setStreak(0);
        setSessionScore(0);
      }
      arcadeSfx.start(soundRef.current);
    },
    []
  );

  const finalizeRound = useCallback(
    (winner: 'X' | 'O' | 'draw') => {
      if (winner === 'X') {
        const nextStreak = streak + 1;
        const diffMultiplier = difficulty === 'hard' ? 200 : difficulty === 'medium' ? 140 : 100;
        const nextScore = sessionScore + diffMultiplier + nextStreak * 30;
        setWins((w) => w + 1);
        setStreak(nextStreak);
        setSessionScore(nextScore);
        arcadeSfx.win(soundRef.current);
        onGameEnd(nextScore, nextStreak, `${nextStreak} win streak`);
      } else if (winner === 'draw') {
        const nextScore = sessionScore + (difficulty === 'hard' ? 60 : 35);
        setDraws((d) => d + 1);
        setSessionScore(nextScore);
        arcadeSfx.score(soundRef.current);
        onGameEnd(nextScore);
      } else {
        setLosses((l) => l + 1);
        setStreak(0);
        arcadeSfx.gameOver(soundRef.current);
        onGameEnd(sessionScore);
      }
    },
    [difficulty, onGameEnd, sessionScore, streak]
  );

  // Trigger AI turn
  useEffect(() => {
    if (mode !== 'ai' || turn !== 'O' || result.winner || paused) return;
    const timer = window.setTimeout(() => {
      const move = pickAiMove(board, difficulty);
      if (move === -1) return;
      const nextBoard = [...board];
      nextBoard[move] = 'O';
      arcadeSfx.move(soundRef.current);
      const evaluation = checkWinner(nextBoard);
      setBoard(nextBoard);
      if (evaluation.winner) {
        setResult(evaluation);
        finalizeRound(evaluation.winner);
      } else {
        setTurn('X');
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [board, difficulty, finalizeRound, mode, paused, result.winner, turn]);

  const handleCellTap = (idx: number) => {
    if (paused || result.winner || board[idx] !== null) return;
    if (mode === 'ai' && turn !== 'X') return;

    if (!startedRef.current) {
      startedRef.current = true;
      onGameStart();
    }

    const nextBoard = [...board];
    nextBoard[idx] = turn;
    arcadeSfx.pop(soundRef.current);
    const evaluation = checkWinner(nextBoard);
    setBoard(nextBoard);

    if (evaluation.winner) {
      setResult(evaluation);
      finalizeRound(evaluation.winner);
    } else {
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center gap-4">
      {/* Mode selector */}
      <div className="w-full grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('ai');
            startRound(false);
          }}
          className={`py-2 px-3 rounded-xl font-mono text-xs font-bold border flex items-center justify-center gap-2 transition-all cursor-pointer ${
            mode === 'ai'
              ? 'bg-lime-400/20 border-lime-400 text-lime-300 shadow-[0_0_15px_rgba(163,230,53,0.2)]'
              : 'bg-black/60 border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bot className="w-4 h-4" /> VS JARVIS AI
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('2p');
            startRound(false);
          }}
          className={`py-2 px-3 rounded-xl font-mono text-xs font-bold border flex items-center justify-center gap-2 transition-all cursor-pointer ${
            mode === '2p'
              ? 'bg-sky-400/20 border-sky-400 text-sky-300 shadow-[0_0_15px_rgba(56,189,248,0.2)]'
              : 'bg-black/60 border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" /> 2P PASS & PLAY
        </button>
      </div>

      {/* Scoreboard */}
      <div className="w-full grid grid-cols-4 gap-2 text-center">
        <div className="bg-black/75 border border-lime-400/30 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Score</div>
          <div className="text-base font-mono font-black text-lime-300 tabular-nums">{sessionScore}</div>
        </div>
        <div className="bg-black/75 border border-slate-700/80 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">X Wins</div>
          <div className="text-base font-mono font-bold text-lime-200 tabular-nums">{wins}</div>
        </div>
        <div className="bg-black/75 border border-slate-700/80 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Draws</div>
          <div className="text-base font-mono font-bold text-slate-300 tabular-nums">{draws}</div>
        </div>
        <div className="bg-black/75 border border-sky-400/30 rounded-xl py-2">
          <div className="text-[10px] font-mono text-slate-400 uppercase">{mode === 'ai' ? 'AI Wins' : 'O Wins'}</div>
          <div className="text-base font-mono font-bold text-sky-300 tabular-nums">{losses}</div>
        </div>
      </div>

      {/* Turn / Status */}
      <div className="w-full text-center py-2 px-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs font-mono tracking-wider">
        {result.winner === 'X' ? (
          <span className="text-lime-300 font-bold flex items-center justify-center gap-1.5">
            <Trophy className="w-4 h-4" /> PLAYER X VICTORY!
          </span>
        ) : result.winner === 'O' ? (
          <span className="text-sky-300 font-bold">
            {mode === 'ai' ? 'JARVIS X AI SECURED THE GRID' : 'PLAYER O VICTORY!'}
          </span>
        ) : result.winner === 'draw' ? (
          <span className="text-slate-200 font-bold">TACTICAL STALEMATE — DRAW</span>
        ) : (
          <span className="text-slate-300">
            ACTIVE TURN:{' '}
            <strong className={turn === 'X' ? 'text-lime-300' : 'text-sky-300'}>
              {turn === 'X' ? 'PLAYER X' : mode === 'ai' ? 'JARVIS AI (O)...' : 'PLAYER O'}
            </strong>
          </span>
        )}
      </div>

      {/* 3x3 Tactical Grid */}
      <div className="relative w-full max-w-[330px] aspect-square p-3 rounded-2xl bg-[#050a07] border border-lime-400/25">
        <div className="grid grid-cols-3 grid-rows-3 gap-2.5 w-full h-full">
          {board.map((cell, idx) => {
            const isWinCell = result.line.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCellTap(idx)}
                disabled={Boolean(cell) || Boolean(result.winner) || paused}
                aria-label={`Grid cell ${idx + 1}${cell ? ` ${cell}` : ''}`}
                className={`rounded-xl border text-4xl sm:text-5xl font-display font-black flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                  isWinCell
                    ? 'bg-lime-400/25 border-lime-300 shadow-[0_0_20px_rgba(163,230,53,0.45)]'
                    : cell
                    ? 'bg-slate-900/90 border-slate-700'
                    : 'bg-black/80 border-slate-800 hover:border-lime-400/50'
                }`}
              >
                {cell === 'X' && (
                  <span className="text-lime-300 drop-shadow-[0_0_12px_rgba(163,230,53,0.75)]">X</span>
                )}
                {cell === 'O' && (
                  <span className="text-sky-400 drop-shadow-[0_0_12px_rgba(56,189,248,0.75)]">O</span>
                )}
              </button>
            );
          })}
        </div>

        {paused && (
          <div className="absolute inset-0 rounded-2xl bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="text-lg font-display font-black text-lime-300 tracking-widest">PAUSED</div>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-mono font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> RESUME
            </button>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="w-full flex items-center justify-between gap-2 text-xs font-mono">
        <span className="text-slate-400">Best: {Math.max(highScore, sessionScore)}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400 text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => startRound(false)}
            className="px-4 py-2 rounded-lg bg-lime-400/15 border border-lime-400/60 hover:bg-lime-400/25 text-lime-300 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {result.winner ? 'Next Round' : 'Restart'}
          </button>
        </div>
      </div>
    </div>
  );
};
