import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface PuzzleGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type GemKind = 0 | 1 | 2 | 3 | 4 | 5;

interface GemCell {
  id: number;
  kind: GemKind;
  isStar: boolean;
}

const GRID_SIZE = 8;
const INITIAL_MOVES = 25;

const GEM_STYLES: Record<GemKind, { bg: string; label: string; symbol: string }> = {
  0: { bg: '#E11D48', label: 'Ruby', symbol: '◆' },
  1: { bg: '#0284C7', label: 'Sapphire', symbol: '●' },
  2: { bg: '#10B981', label: 'Emerald', symbol: '▲' },
  3: { bg: '#F59E0B', label: 'Amber', symbol: '■' },
  4: { bg: '#9333EA', label: 'Amethyst', symbol: '⬢' },
  5: { bg: '#EC4899', label: 'Tourmaline', symbol: '★' },
};

let cellUid = 1;

function randomKind(): GemKind {
  return Math.floor(Math.random() * 6) as GemKind;
}

function createCleanBoard(): GemCell[][] {
  const board: GemCell[][] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row: GemCell[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      let kind = randomKind();
      while (
        (c >= 2 && row[c - 1].kind === kind && row[c - 2].kind === kind) ||
        (r >= 2 && board[r - 1][c].kind === kind && board[r - 2][c].kind === kind)
      ) {
        kind = ((kind + 1) % 6) as GemKind;
      }
      row.push({ id: cellUid++, kind, isStar: false });
    }
    board.push(row);
  }
  return board;
}

function findMatchedPositions(board: (GemCell | null)[][]): {
  matched: Set<string>;
  starSpawn: { r: number; c: number; kind: GemKind }[];
} {
  const matched = new Set<string>();
  const starSpawn: { r: number; c: number; kind: GemKind }[] = [];

  // Horizontal runs
  for (let r = 0; r < GRID_SIZE; r++) {
    let runStart = 0;
    while (runStart < GRID_SIZE) {
      const cell = board[r][runStart];
      if (!cell) {
        runStart++;
        continue;
      }
      let runEnd = runStart + 1;
      while (runEnd < GRID_SIZE && board[r][runEnd]?.kind === cell.kind) {
        runEnd++;
      }
      const len = runEnd - runStart;
      if (len >= 3) {
        for (let c = runStart; c < runEnd; c++) matched.add(`${r},${c}`);
        if (len >= 4) {
          starSpawn.push({ r, c: runStart + 1, kind: cell.kind });
        }
      }
      runStart = runEnd;
    }
  }

  // Vertical runs
  for (let c = 0; c < GRID_SIZE; c++) {
    let runStart = 0;
    while (runStart < GRID_SIZE) {
      const cell = board[runStart][c];
      if (!cell) {
        runStart++;
        continue;
      }
      let runEnd = runStart + 1;
      while (runEnd < GRID_SIZE && board[runEnd][c]?.kind === cell.kind) {
        runEnd++;
      }
      const len = runEnd - runStart;
      if (len >= 3) {
        for (let r = runStart; r < runEnd; r++) matched.add(`${r},${c}`);
        if (len >= 4) {
          starSpawn.push({ r: runStart + 1, c, kind: cell.kind });
        }
      }
      runStart = runEnd;
    }
  }

  // Star gem blast expansion (clears full row & column)
  const extraQueue: string[] = [];
  matched.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    if (board[r][c]?.isStar) {
      for (let i = 0; i < GRID_SIZE; i++) {
        extraQueue.push(`${r},${i}`, `${i},${c}`);
      }
    }
  });
  extraQueue.forEach((k) => matched.add(k));

  return { matched, starSpawn };
}

function hasPossibleMove(board: GemCell[][]): boolean {
  const testSwap = (r1: number, c1: number, r2: number, c2: number) => {
    const copy = board.map((row) => row.map((c) => ({ ...c })));
    const tmp = copy[r1][c1];
    copy[r1][c1] = copy[r2][c2];
    copy[r2][c2] = tmp;
    return findMatchedPositions(copy).matched.size > 0;
  };

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (c + 1 < GRID_SIZE && testSwap(r, c, r, c + 1)) return true;
      if (r + 1 < GRID_SIZE && testSwap(r, c, r + 1, c)) return true;
    }
  }
  return false;
}

export const PuzzleGame: React.FC<PuzzleGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [board, setBoard] = useState<GemCell[][]>(() => createCleanBoard());
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(INITIAL_MOVES);
  const [comboText, setComboText] = useState('Select two adjacent crystals to swap.');
  const [resolving, setResolving] = useState(false);

  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const startGame = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    let fresh = createCleanBoard();
    while (!hasPossibleMove(fresh)) {
      fresh = createCleanBoard();
    }
    setBoard(fresh);
    setSelected(null);
    setScore(0);
    setMovesLeft(INITIAL_MOVES);
    setResolving(false);
    setPhase('PLAYING');
    setComboText('Match 3 or more! Match 4+ to forge a Star Gem.');
    arcadeAudio.click();
  }, []);

  const resolveCascades = useCallback(
    (startBoard: GemCell[][], startingScore: number, remainingMoves: number) => {
      let working: (GemCell | null)[][] = startBoard.map((row) => row.map((c) => ({ ...c })));
      let currentScore = startingScore;
      let chain = 1;

      const step = () => {
        const { matched, starSpawn } = findMatchedPositions(working);
        if (matched.size === 0) {
          let finalized = working as GemCell[][];
          if (!hasPossibleMove(finalized)) {
            finalized = createCleanBoard();
            setComboText('No moves left — board reshuffled!');
          }
          setBoard(finalized);
          setResolving(false);
          if (remainingMoves <= 0) {
            setPhase('GAME_OVER');
            arcadeAudio.fanfare();
            onGameEnd(currentScore);
          }
          return;
        }

        const gained = matched.size * 15 * chain;
        currentScore += gained;
        setScore(currentScore);
        setComboText(
          chain > 1 ? `Chain Cascade x${chain}! +${gained} pts` : `Cleared ${matched.size} gems (+${gained})`
        );
        if (chain > 1) arcadeAudio.fanfare();
        else arcadeAudio.score();

        // Clear matched cells
        matched.forEach((key) => {
          const [r, c] = key.split(',').map(Number);
          working[r][c] = null;
        });

        // Spawn Star Gems if 4+ matched
        starSpawn.forEach((s) => {
          working[s.r][s.c] = { id: cellUid++, kind: s.kind, isStar: true };
        });

        // Collapse columns downward & refill
        for (let c = 0; c < GRID_SIZE; c++) {
          const colItems: GemCell[] = [];
          for (let r = GRID_SIZE - 1; r >= 0; r--) {
            const cell = working[r][c];
            if (cell) colItems.push(cell);
          }
          for (let r = GRID_SIZE - 1; r >= 0; r--) {
            const idx = GRID_SIZE - 1 - r;
            working[r][c] =
              idx < colItems.length
                ? colItems[idx]
                : { id: cellUid++, kind: randomKind(), isStar: false };
          }
        }

        setBoard(working.map((row) => row.map((c) => c!)));
        chain += 1;
        timeoutRef.current = window.setTimeout(step, 260);
      };

      step();
    },
    [onGameEnd]
  );

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'PLAYING' || resolving) return;

    if (!selected) {
      setSelected({ r, c });
      arcadeAudio.click();
      return;
    }

    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }

    const isAdjacent = Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1;
    if (!isAdjacent) {
      setSelected({ r, c });
      arcadeAudio.click();
      return;
    }

    // Attempt swap
    const swapped = board.map((row) => row.map((cell) => ({ ...cell })));
    const temp = swapped[selected.r][selected.c];
    swapped[selected.r][selected.c] = swapped[r][c];
    swapped[r][c] = temp;

    const { matched } = findMatchedPositions(swapped);
    setSelected(null);

    if (matched.size === 0) {
      arcadeAudio.error();
      setComboText('No match formed — try another swap.');
      return;
    }

    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setResolving(true);
    setBoard(swapped);

    timeoutRef.current = window.setTimeout(() => {
      resolveCascades(swapped, score, nextMoves);
    }, 140);
  };

  const handleManualShuffle = () => {
    if (phase !== 'PLAYING' || resolving || movesLeft <= 1) return;
    let fresh = createCleanBoard();
    while (!hasPossibleMove(fresh)) fresh = createCleanBoard();
    setBoard(fresh);
    setMovesLeft((m) => m - 1);
    setSelected(null);
    setComboText('Board reshuffled (-1 move).');
    arcadeAudio.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629] tabular-nums">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono text-xl font-bold text-white">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Moves Left</div>
              <div
                className={`font-mono text-xl font-bold ${
                  movesLeft <= 5 ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                {movesLeft}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-purple-300 hidden sm:inline">{comboText}</span>
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={handleManualShuffle}
                disabled={resolving || movesLeft <= 1}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-lg transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative p-4 sm:p-6 flex items-center justify-center bg-[#0B1120]">
          <div className="grid grid-cols-8 gap-1.5 sm:gap-2 p-2.5 bg-[#131C31] border border-slate-800 rounded-xl w-full max-w-[460px] aspect-square">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const isSel = selected?.r === r && selected?.c === c;
                const style = GEM_STYLES[cell.kind];
                return (
                  <button
                    key={cell.id}
                    type="button"
                    aria-label={`${style.label} gem`}
                    onClick={() => handleCellClick(r, c)}
                    className={`relative rounded-lg flex items-center justify-center text-lg sm:text-xl font-bold text-white transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      isSel ? 'scale-105 ring-2 ring-white z-10' : 'hover:scale-[1.03]'
                    }`}
                    style={{
                      backgroundColor: style.bg,
                      boxShadow: cell.isStar ? 'inset 0 0 0 2px #FDE047' : undefined,
                    }}
                  >
                    <span className="drop-shadow-sm">{cell.isStar ? '✦' : style.symbol}</span>
                  </button>
                );
              })
            )}
          </div>

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Crystal Grid Match-3</h2>
                <p className="text-sm text-slate-300">
                  Swap adjacent gems to line up 3 or more matching crystals. Match 4 in a row to forge a Star Gem that clears an entire row and column!
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-purple-400 hover:bg-purple-300 rounded-lg transition-colors"
                >
                  Start 25-Move Puzzle
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-purple-300">PUZZLE COMPLETE</div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">{score} pts</h2>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Gem Scoring</h3>
        <ul className="space-y-3 text-sm text-slate-300">
          <li>Each matched gem scores 15 base points.</li>
          <li>Cascading chain reactions multiply points by x2, x3, and higher.</li>
          <li>Matching 4+ gems spawns a ✦ Star Gem that blasts its entire row &amp; column when cleared.</li>
        </ul>
      </aside>
    </div>
  );
};
