import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArcadeGameProps } from '../types';
import { arcadeSfx } from '../arcadeAudio';
import { ArrowLeft, ArrowRight, ArrowDown, RotateCw, ChevronsDown, Play, Pause, RotateCcw } from 'lucide-react';

const COLS = 10;
const ROWS = 18;

const SHAPES: Array<{ matrix: number[][]; color: string }> = [
  { matrix: [[1, 1, 1, 1]], color: '#38bdf8' }, // I
  { matrix: [[1, 1], [1, 1]], color: '#a3e635' }, // O
  { matrix: [[0, 1, 0], [1, 1, 1]], color: '#c084fc' }, // T
  { matrix: [[0, 1, 1], [1, 1, 0]], color: '#4ade80' }, // S
  { matrix: [[1, 1, 0], [0, 1, 1]], color: '#fb7185' }, // Z
  { matrix: [[1, 0, 0], [1, 1, 1]], color: '#60a5fa' }, // J
  { matrix: [[0, 0, 1], [1, 1, 1]], color: '#facc15' }, // L
];

interface ActivePiece {
  matrix: number[][];
  color: string;
  x: number;
  y: number;
}

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

function rotateMatrix(mat: number[][]): number[][] {
  const rows = mat.length;
  const cols = mat[0].length;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => mat[rows - 1 - r][c])
  );
}

function randomPiece(): ActivePiece {
  const pick = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const matrix = pick.matrix.map((r) => [...r]);
  return {
    matrix,
    color: pick.color,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

function collides(board: (string | null)[][], piece: ActivePiece, ox = 0, oy = 0, mat = piece.matrix): boolean {
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat[r].length; c++) {
      if (!mat[r][c]) continue;
      const nx = piece.x + c + ox;
      const ny = piece.y + r + oy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== null) return true;
    }
  }
  return false;
}

export const BlockPuzzleGame: React.FC<ArcadeGameProps> = ({
  difficulty,
  soundEnabled,
  highScore,
  onGameStart,
  onGameEnd,
}) => {
  const [board, setBoard] = useState<(string | null)[][]>(() => emptyBoard());
  const [piece, setPiece] = useState<ActivePiece>(() => randomPiece());
  const [nextPiece, setNextPiece] = useState<ActivePiece>(() => randomPiece());
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');

  const boardRef = useRef(board);
  boardRef.current = board;
  const pieceRef = useRef(piece);
  pieceRef.current = piece;
  const nextRef = useRef(nextPiece);
  nextRef.current = nextPiece;
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const level = Math.floor(lines / 6) + 1;

  const startGame = useCallback(() => {
    const freshBoard = emptyBoard();
    const first = randomPiece();
    const second = randomPiece();
    boardRef.current = freshBoard;
    pieceRef.current = first;
    nextRef.current = second;
    scoreRef.current = 0;
    linesRef.current = 0;

    setBoard(freshBoard);
    setPiece(first);
    setNextPiece(second);
    setScore(0);
    setLines(0);
    setPhase('playing');
    onGameStart();
    arcadeSfx.start(soundRef.current);
  }, [onGameStart]);

  const lockPiece = useCallback(
    (active: ActivePiece) => {
      const nextBoard = boardRef.current.map((row) => [...row]);
      for (let r = 0; r < active.matrix.length; r++) {
        for (let c = 0; c < active.matrix[r].length; c++) {
          if (active.matrix[r][c]) {
            const by = active.y + r;
            const bx = active.x + c;
            if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
              nextBoard[by][bx] = active.color;
            }
          }
        }
      }

      // Clear full lines
      const remaining = nextBoard.filter((row) => row.some((cell) => cell === null));
      const cleared = ROWS - remaining.length;
      while (remaining.length < ROWS) {
        remaining.unshift(Array<string | null>(COLS).fill(null));
      }

      let nextScore = scoreRef.current + 10;
      if (cleared > 0) {
        const lineBonus = [0, 100, 300, 500, 800][cleared] || cleared * 200;
        nextScore += lineBonus * (Math.floor(linesRef.current / 6) + 1);
        arcadeSfx.lineClear(soundRef.current);
      } else {
        arcadeSfx.move(soundRef.current);
      }

      const nextLines = linesRef.current + cleared;
      const incoming = { ...nextRef.current, x: Math.floor((COLS - nextRef.current.matrix[0].length) / 2), y: 0 };
      const upcoming = randomPiece();

      boardRef.current = remaining;
      scoreRef.current = nextScore;
      linesRef.current = nextLines;
      setBoard(remaining);
      setScore(nextScore);
      setLines(nextLines);

      if (collides(remaining, incoming)) {
        setPhase('gameover');
        arcadeSfx.gameOver(soundRef.current);
        onGameEnd(nextScore, nextLines, `${nextLines} lines`);
        return;
      }

      pieceRef.current = incoming;
      nextRef.current = upcoming;
      setPiece(incoming);
      setNextPiece(upcoming);
    },
    [onGameEnd]
  );

  const moveHorizontal = useCallback((dx: number) => {
    if (phaseRef.current !== 'playing') return;
    const cur = pieceRef.current;
    if (!collides(boardRef.current, cur, dx, 0)) {
      const updated = { ...cur, x: cur.x + dx };
      pieceRef.current = updated;
      setPiece(updated);
      arcadeSfx.move(soundRef.current);
    }
  }, []);

  const rotateActive = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const cur = pieceRef.current;
    const rotated = rotateMatrix(cur.matrix);
    // Wall-kick offsets
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(boardRef.current, cur, kick, 0, rotated)) {
        const updated = { ...cur, x: cur.x + kick, matrix: rotated };
        pieceRef.current = updated;
        setPiece(updated);
        arcadeSfx.rotate(soundRef.current);
        return;
      }
    }
  }, []);

  const stepDown = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const cur = pieceRef.current;
    if (!collides(boardRef.current, cur, 0, 1)) {
      const updated = { ...cur, y: cur.y + 1 };
      pieceRef.current = updated;
      setPiece(updated);
    } else {
      lockPiece(cur);
    }
  }, [lockPiece]);

  const hardDrop = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const cur = pieceRef.current;
    let dropY = cur.y;
    while (!collides(boardRef.current, cur, 0, dropY - cur.y + 1)) {
      dropY++;
    }
    lockPiece({ ...cur, y: dropY });
  }, [lockPiece]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') setPhase('paused');
    else if (phaseRef.current === 'paused') setPhase('playing');
  }, []);

  // Gravity timer with increasing speed
  useEffect(() => {
    if (phase !== 'playing') return;
    const baseMs = difficulty === 'easy' ? 680 : difficulty === 'hard' ? 360 : 520;
    const dropMs = Math.max(115, baseMs - (level - 1) * 45);
    const id = setInterval(stepDown, dropMs);
    return () => clearInterval(id);
  }, [phase, difficulty, level, stepDown]);

  // Keyboard support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing' && e.key !== 'p' && e.key !== 'P') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        stepDown();
      } else if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        rotateActive();
      } else if (e.code === 'Space') {
        e.preventDefault();
        hardDrop();
      } else if (e.key === 'p' || e.key === 'P') {
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hardDrop, moveHorizontal, rotateActive, stepDown, togglePause]);

  // Compute ghost Y position for crisp landing guide
  let ghostY = piece.y;
  if (phase === 'playing') {
    while (!collides(board, piece, 0, ghostY - piece.y + 1)) {
      ghostY++;
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* HUD */}
      <div className="w-full max-w-[360px] flex items-center justify-between text-xs font-mono bg-black/75 border border-slate-700/80 rounded-lg px-3 py-2">
        <div className="flex items-center gap-3">
          <span>
            <span className="text-slate-400">SCORE </span>
            <span className="text-lime-400 font-bold tabular-nums">{score}</span>
          </span>
          <span>
            <span className="text-slate-400">LINES </span>
            <span className="text-sky-300 font-bold tabular-nums">{lines}</span>
          </span>
          <span>
            <span className="text-slate-400">LVL </span>
            <span className="text-slate-200 font-bold tabular-nums">{level}</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-lime-400 cursor-pointer"
              aria-label={phase === 'paused' ? 'Resume' : 'Pause'}
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={startGame}
            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-sky-400 cursor-pointer"
            aria-label="Restart Block Puzzle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Board + Next Piece Preview */}
      <div className="flex items-start justify-center gap-3 w-full max-w-[360px]">
        <div className="relative bg-[#030705] border border-sky-400/50 rounded-xl p-1.5 shadow-[0_0_24px_rgba(56,189,248,0.16)]">
          <div
            className="grid gap-[1.5px] bg-slate-900/60"
            style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
          >
            {board.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                let fill = cell;
                let isGhost = false;

                if (phase !== 'ready') {
                  const pr = rIdx - piece.y;
                  const pc = cIdx - piece.x;
                  if (pr >= 0 && pr < piece.matrix.length && pc >= 0 && pc < piece.matrix[0].length && piece.matrix[pr][pc]) {
                    fill = piece.color;
                  } else if (phase === 'playing') {
                    const gr = rIdx - ghostY;
                    if (gr >= 0 && gr < piece.matrix.length && pc >= 0 && pc < piece.matrix[0].length && piece.matrix[gr][pc]) {
                      isGhost = true;
                    }
                  }
                }

                return (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    className="w-[21px] h-[21px] sm:w-[23px] sm:h-[23px] rounded-[3px] transition-colors duration-75"
                    style={{
                      backgroundColor: fill || '#070b0e',
                      boxShadow: fill ? `inset 0 0 6px rgba(255,255,255,0.35)` : undefined,
                      border: isGhost ? `1px dashed ${piece.color}` : '1px solid rgba(255,255,255,0.03)',
                    }}
                  />
                );
              })
            )}
          </div>

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-black/75 rounded-xl flex flex-col items-center justify-center p-4 text-center gap-3">
              <div className="font-display font-black text-xl tracking-widest text-sky-300">BLOCK PUZZLE</div>
              <p className="text-[11px] font-mono text-slate-300">
                Stack falling neon blocks and clear full horizontal rows as gravity accelerates.
              </p>
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-2.5 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
              >
                Start Puzzle
              </button>
            </div>
          )}

          {phase === 'paused' && (
            <div className="absolute inset-0 bg-black/80 rounded-xl flex flex-col items-center justify-center gap-3">
              <div className="font-display font-bold text-lg tracking-widest text-slate-100">PAUSED</div>
              <button
                type="button"
                onClick={togglePause}
                className="px-5 py-2 rounded-lg bg-lime-400 text-black font-display font-bold text-xs uppercase cursor-pointer"
              >
                Resume
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 bg-black/85 rounded-xl flex flex-col items-center justify-center gap-2.5 p-4 text-center">
              <div className="font-display font-black text-xl tracking-widest text-rose-400">STACK FULL</div>
              <div className="font-mono text-xs text-slate-200">
                Score: <span className="text-lime-400 font-bold tabular-nums">{score}</span>
                <br />
                Best: <span className="text-sky-300 font-bold tabular-nums">{Math.max(highScore, score)}</span>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-2 rounded-lg bg-lime-400 hover:bg-lime-300 text-black font-display font-bold text-xs uppercase cursor-pointer"
              >
                Play Again
              </button>
            </div>
          )}
        </div>

        {/* Next Piece Sidebar */}
        <div className="bg-black/80 border border-slate-700/80 rounded-xl p-2.5 flex flex-col items-center gap-2 min-w-[74px]">
          <span className="text-[10px] font-mono text-slate-400 uppercase">NEXT</span>
          <div className="flex flex-col gap-1 items-center justify-center min-h-[54px]">
            {nextPiece.matrix.map((row, rIdx) => (
              <div key={rIdx} className="flex gap-1">
                {row.map((val, cIdx) => (
                  <div
                    key={cIdx}
                    className="w-3.5 h-3.5 rounded-[2px]"
                    style={{ backgroundColor: val ? nextPiece.color : 'transparent' }}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="text-[10px] font-mono text-slate-400 text-center border-t border-slate-800 pt-2 w-full">
            BEST
            <div className="text-lime-400 font-bold tabular-nums">{Math.max(highScore, score)}</div>
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls */}
      <div className="grid grid-cols-5 gap-2 w-full max-w-[340px] select-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveHorizontal(-1);
          }}
          aria-label="Move Left"
          className="h-12 rounded-lg bg-slate-900 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-slate-100 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            rotateActive();
          }}
          aria-label="Rotate Block"
          className="h-12 rounded-lg bg-slate-900 active:bg-sky-400 active:text-black border border-sky-500/50 flex items-center justify-center text-sky-300 cursor-pointer"
        >
          <RotateCw className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            stepDown();
          }}
          aria-label="Soft Drop"
          className="h-12 rounded-lg bg-slate-900 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-slate-100 cursor-pointer"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            hardDrop();
          }}
          aria-label="Hard Drop"
          className="h-12 rounded-lg bg-slate-900 active:bg-lime-400 active:text-black border border-lime-400/50 flex items-center justify-center text-lime-400 cursor-pointer"
        >
          <ChevronsDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveHorizontal(1);
          }}
          aria-label="Move Right"
          className="h-12 rounded-lg bg-slate-900 active:bg-lime-400 active:text-black border border-slate-600 flex items-center justify-center text-slate-100 cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
