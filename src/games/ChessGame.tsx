import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface ChessGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type Color = 'w' | 'b';
type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
type Difficulty = 'Casual' | 'Club' | 'Master';

interface Piece {
  type: PieceType;
  color: Color;
}

interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

interface ChessState {
  board: (Piece | null)[][];
  turn: Color;
  castling: CastlingRights;
  ep: { r: number; c: number } | null;
}

interface ChessMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
}

const PIECE_UNICODE: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const PIECE_VALUE: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function createInitialState(): ChessState {
  const empty = (): (Piece | null)[][] => Array.from({ length: 8 }, () => Array(8).fill(null));
  const b = empty();
  const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

  for (let c = 0; c < 8; c++) {
    b[0][c] = { type: backRank[c], color: 'b' };
    b[1][c] = { type: 'P', color: 'b' };
    b[6][c] = { type: 'P', color: 'w' };
    b[7][c] = { type: backRank[c], color: 'w' };
  }

  return {
    board: b,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null,
  };
}

function cloneState(s: ChessState): ChessState {
  return {
    board: s.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    turn: s.turn,
    castling: { ...s.castling },
    ep: s.ep ? { ...s.ep } : null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(board: (Piece | null)[][], r: number, c: number, byColor: Color): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'P') return true;
    }
  }

  // Knight attacks
  const knightSteps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightSteps) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'N') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'K') return true;
      }
    }
  }

  // Orthogonal (Rook / Queen)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal (Bishop / Queen)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function findKing(board: (Piece | null)[][], color: Color): { r: number; c: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') return { r, c };
    }
  }
  return null;
}

function isInCheck(board: (Piece | null)[][], color: Color): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.r, king.c, color === 'w' ? 'b' : 'w');
}

function applyMoveRaw(state: ChessState, move: ChessMove): ChessState {
  const next = cloneState(state);
  const piece = next.board[move.fromR][move.fromC]!;
  next.board[move.fromR][move.fromC] = null;

  if (move.isEnPassant) {
    next.board[move.fromR][move.toC] = null;
  }

  if (move.isCastle === 'K') {
    next.board[move.fromR][5] = next.board[move.fromR][7];
    next.board[move.fromR][7] = null;
  } else if (move.isCastle === 'Q') {
    next.board[move.fromR][3] = next.board[move.fromR][0];
    next.board[move.fromR][0] = null;
  }

  next.board[move.toR][move.toC] = move.promotion
    ? { type: move.promotion, color: piece.color }
    : piece;

  // Update castling rights
  if (piece.type === 'K') {
    if (piece.color === 'w') {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
  }
  if (piece.type === 'R') {
    if (move.fromR === 7 && move.fromC === 0) next.castling.wQ = false;
    if (move.fromR === 7 && move.fromC === 7) next.castling.wK = false;
    if (move.fromR === 0 && move.fromC === 0) next.castling.bQ = false;
    if (move.fromR === 0 && move.fromC === 7) next.castling.bK = false;
  }
  if (move.toR === 7 && move.toC === 0) next.castling.wQ = false;
  if (move.toR === 7 && move.toC === 7) next.castling.wK = false;
  if (move.toR === 0 && move.toC === 0) next.castling.bQ = false;
  if (move.toR === 0 && move.toC === 7) next.castling.bK = false;

  // En passant target
  if (piece.type === 'P' && Math.abs(move.toR - move.fromR) === 2) {
    next.ep = { r: (move.fromR + move.toR) / 2, c: move.fromC };
  } else {
    next.ep = null;
  }

  next.turn = state.turn === 'w' ? 'b' : 'w';
  return next;
}

function generateLegalMoves(state: ChessState): ChessMove[] {
  const moves: ChessMove[] = [];
  const color = state.turn;
  const opp: Color = color === 'w' ? 'b' : 'w';
  const b = state.board;

  const pushIfLegal = (m: ChessMove) => {
    const after = applyMoveRaw(state, m);
    if (!isInCheck(after.board, color)) {
      moves.push(m);
    }
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.color !== color) continue;

      if (p.type === 'P') {
        const dir = color === 'w' ? -1 : 1;
        const startRank = color === 'w' ? 6 : 1;
        const promoRank = color === 'w' ? 0 : 7;

        const oneR = r + dir;
        if (inBounds(oneR, c) && !b[oneR][c]) {
          if (oneR === promoRank) {
            (['Q', 'R', 'B', 'N'] as PieceType[]).forEach((promo) =>
              pushIfLegal({ fromR: r, fromC: c, toR: oneR, toC: c, promotion: promo })
            );
          } else {
            pushIfLegal({ fromR: r, fromC: c, toR: oneR, toC: c });
            const twoR = r + dir * 2;
            if (r === startRank && !b[twoR][c]) {
              pushIfLegal({ fromR: r, fromC: c, toR: twoR, toC: c });
            }
          }
        }

        for (const dc of [-1, 1]) {
          const cr = r + dir;
          const cc = c + dc;
          if (!inBounds(cr, cc)) continue;
          const target = b[cr][cc];
          if (target && target.color === opp) {
            if (cr === promoRank) {
              (['Q', 'R', 'B', 'N'] as PieceType[]).forEach((promo) =>
                pushIfLegal({ fromR: r, fromC: c, toR: cr, toC: cc, promotion: promo })
              );
            } else {
              pushIfLegal({ fromR: r, fromC: c, toR: cr, toC: cc });
            }
          } else if (state.ep && state.ep.r === cr && state.ep.c === cc) {
            pushIfLegal({ fromR: r, fromC: c, toR: cr, toC: cc, isEnPassant: true });
          }
        }
      } else if (p.type === 'N') {
        const steps = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of steps) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && b[nr][nc]?.color !== color) {
            pushIfLegal({ fromR: r, fromC: c, toR: nr, toC: nc });
          }
        }
      } else if (p.type === 'B' || p.type === 'R' || p.type === 'Q') {
        const dirs: [number, number][] = [];
        if (p.type !== 'B') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        if (p.type !== 'R') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = b[nr][nc];
            if (!target) {
              pushIfLegal({ fromR: r, fromC: c, toR: nr, toC: nc });
            } else {
              if (target.color === opp) {
                pushIfLegal({ fromR: r, fromC: c, toR: nr, toC: nc });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (p.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (inBounds(nr, nc) && b[nr][nc]?.color !== color) {
              pushIfLegal({ fromR: r, fromC: c, toR: nr, toC: nc });
            }
          }
        }

        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isInCheck(b, color)) {
          const canK = color === 'w' ? state.castling.wK : state.castling.bK;
          const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;
          if (
            canK &&
            !b[homeRow][5] &&
            !b[homeRow][6] &&
            b[homeRow][7]?.type === 'R' &&
            b[homeRow][7]?.color === color &&
            !isSquareAttacked(b, homeRow, 5, opp) &&
            !isSquareAttacked(b, homeRow, 6, opp)
          ) {
            pushIfLegal({ fromR: r, fromC: c, toR: homeRow, toC: 6, isCastle: 'K' });
          }
          if (
            canQ &&
            !b[homeRow][3] &&
            !b[homeRow][2] &&
            !b[homeRow][1] &&
            b[homeRow][0]?.type === 'R' &&
            b[homeRow][0]?.color === color &&
            !isSquareAttacked(b, homeRow, 3, opp) &&
            !isSquareAttacked(b, homeRow, 2, opp)
          ) {
            pushIfLegal({ fromR: r, fromC: c, toR: homeRow, toC: 2, isCastle: 'Q' });
          }
        }
      }
    }
  }

  return moves;
}

function evaluateBoard(state: ChessState): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 5;
      const val = PIECE_VALUE[p.type] + (p.type !== 'K' ? centerBonus : 0);
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingBlack: boolean
): number {
  if (depth === 0) return evaluateBoard(state);
  const moves = generateLegalMoves(state);
  if (moves.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return maximizingBlack ? -100000 - depth : 100000 + depth;
    }
    return 0; // stalemate
  }

  // Order captures first for better alpha-beta pruning
  moves.sort((a, b) => {
    const capA = state.board[a.toR][a.toC] ? 1 : 0;
    const capB = state.board[b.toR][b.toC] ? 1 : 0;
    return capB - capA;
  });

  if (maximizingBlack) {
    let best = -Infinity;
    for (const m of moves) {
      const child = applyMoveRaw(state, m);
      const val = minimax(child, depth - 1, alpha, beta, false);
      best = Math.max(best, val);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const child = applyMoveRaw(state, m);
      const val = minimax(child, depth - 1, alpha, beta, true);
      best = Math.min(best, val);
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function chooseBestBotMove(state: ChessState, difficulty: Difficulty): ChessMove | null {
  const moves = generateLegalMoves(state);
  if (moves.length === 0) return null;

  if (difficulty === 'Casual' && Math.random() < 0.4) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'Casual' ? 1 : difficulty === 'Club' ? 2 : 3;
  let bestVal = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const m of moves) {
    const next = applyMoveRaw(state, m);
    const val = minimax(next, depth - 1, -Infinity, Infinity, false);
    if (val > bestVal) {
      bestVal = val;
      bestMoves = [m];
    } else if (val === bestVal) {
      bestMoves.push(m);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function formatAlgebraic(prev: ChessState, move: ChessMove, next: ChessState): string {
  if (move.isCastle === 'K') return 'O-O';
  if (move.isCastle === 'Q') return 'O-O-O';
  const piece = prev.board[move.fromR][move.fromC]!;
  const captured = Boolean(prev.board[move.toR][move.toC]) || Boolean(move.isEnPassant);
  const dest = `${FILES[move.toC]}${8 - move.toR}`;
  const prefix =
    piece.type === 'P' ? (captured ? FILES[move.fromC] : '') : piece.type;
  const x = captured ? 'x' : '';
  const promo = move.promotion ? `=${move.promotion}` : '';
  const check = isInCheck(next.board, next.turn)
    ? generateLegalMoves(next).length === 0
      ? '#'
      : '+'
    : '';
  return `${prefix}${x}${dest}${promo}${check}`;
}

export const ChessGame: React.FC<ChessGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('Club');
  const [gameState, setGameState] = useState<ChessState>(() => createInitialState());
  const [selectedSq, setSelectedSq] = useState<{ r: number; c: number } | null>(null);
  const [lastMove, setLastMove] = useState<{ fromR: number; fromC: number; toR: number; toC: number } | null>(null);
  const [moveLog, setMoveLog] = useState<string[]>([]);
  const [statusText, setStatusText] = useState('White to move');
  const [resultPoints, setResultPoints] = useState(0);
  const [pendingPromotion, setPendingPromotion] = useState<ChessMove[] | null>(null);

  const botTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) window.clearTimeout(botTimeoutRef.current);
    };
  }, []);

  const legalMoves = useMemo(() => generateLegalMoves(gameState), [gameState]);

  const checkTerminalAndFinish = useCallback(
    (nextState: ChessState, movesCount: number) => {
      const nextLegal = generateLegalMoves(nextState);
      if (nextLegal.length > 0) {
        const inCheck = isInCheck(nextState.board, nextState.turn);
        setStatusText(
          nextState.turn === 'w'
            ? inCheck
              ? 'Check! Your move (White)'
              : 'Your turn (White)'
            : inCheck
            ? 'Check! Bot thinking...'
            : 'Bot thinking...'
        );
        return false;
      }

      const inCheck = isInCheck(nextState.board, nextState.turn);
      const diffMult = difficulty === 'Master' ? 3 : difficulty === 'Club' ? 2 : 1;
      let pts = 25;
      if (inCheck) {
        if (nextState.turn === 'b') {
          pts = Math.max(150, 450 * diffMult - movesCount * 4);
          setStatusText('Checkmate! You defeated the engine!');
          arcadeAudio.fanfare();
        } else {
          pts = 35;
          setStatusText('Checkmate — Black wins.');
          arcadeAudio.error();
        }
      } else {
        pts = 120 * diffMult;
        setStatusText('Stalemate — Draw.');
        arcadeAudio.score();
      }
      setResultPoints(pts);
      setPhase('GAME_OVER');
      onGameEnd(pts);
      return true;
    },
    [difficulty, onGameEnd]
  );

  const executeMove = useCallback(
    (stateSnapshot: ChessState, move: ChessMove, prevLog: string[]) => {
      const next = applyMoveRaw(stateSnapshot, move);
      const notation = formatAlgebraic(stateSnapshot, move, next);
      const updatedLog = [...prevLog, notation];

      const captured = Boolean(stateSnapshot.board[move.toR][move.toC]) || Boolean(move.isEnPassant);
      if (captured) arcadeAudio.hit();
      else arcadeAudio.click();

      setGameState(next);
      setLastMove({ fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC });
      setMoveLog(updatedLog);
      setSelectedSq(null);
      setPendingPromotion(null);

      const ended = checkTerminalAndFinish(next, updatedLog.length);
      if (!ended && next.turn === 'b') {
        botTimeoutRef.current = window.setTimeout(() => {
          const botMove = chooseBestBotMove(next, difficulty);
          if (botMove) {
            const afterBot = applyMoveRaw(next, botMove);
            const botNotation = formatAlgebraic(next, botMove, afterBot);
            const botLog = [...updatedLog, botNotation];
            const botCaptured =
              Boolean(next.board[botMove.toR][botMove.toC]) || Boolean(botMove.isEnPassant);
            if (botCaptured) arcadeAudio.hit();
            else arcadeAudio.click();

            setGameState(afterBot);
            setLastMove({
              fromR: botMove.fromR,
              fromC: botMove.fromC,
              toR: botMove.toR,
              toC: botMove.toC,
            });
            setMoveLog(botLog);
            checkTerminalAndFinish(afterBot, botLog.length);
          }
        }, 480);
      }
    },
    [checkTerminalAndFinish, difficulty]
  );

  const startGame = useCallback(() => {
    if (botTimeoutRef.current) window.clearTimeout(botTimeoutRef.current);
    setGameState(createInitialState());
    setSelectedSq(null);
    setLastMove(null);
    setMoveLog([]);
    setPendingPromotion(null);
    setStatusText('Your turn (White)');
    setPhase('PLAYING');
    arcadeAudio.click();
  }, []);

  const handleSquareClick = (r: number, c: number) => {
    if (phase !== 'PLAYING' || gameState.turn !== 'w' || pendingPromotion) return;

    if (selectedSq) {
      const matchingMoves = legalMoves.filter(
        (m) => m.fromR === selectedSq.r && m.fromC === selectedSq.c && m.toR === r && m.toC === c
      );
      if (matchingMoves.length > 0) {
        if (matchingMoves.length > 1) {
          setPendingPromotion(matchingMoves);
          return;
        }
        executeMove(gameState, matchingMoves[0], moveLog);
        return;
      }
    }

    const clicked = gameState.board[r][c];
    if (clicked && clicked.color === 'w') {
      setSelectedSq({ r, c });
      arcadeAudio.click();
    } else {
      setSelectedSq(null);
    }
  };

  const selectedDestinations = useMemo(() => {
    if (!selectedSq) return new Set<string>();
    return new Set(
      legalMoves
        .filter((m) => m.fromR === selectedSq.r && m.fromC === selectedSq.c)
        .map((m) => `${m.toR},${m.toC}`)
    );
  }, [legalMoves, selectedSq]);

  const materialBalance = useMemo(() => {
    let wMat = 0;
    let bMat = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = gameState.board[r][c];
        if (!p || p.type === 'K') continue;
        const pts = Math.round(PIECE_VALUE[p.type] / 100);
        if (p.color === 'w') wMat += pts;
        else bMat += pts;
      }
    }
    return wMat - bMat;
  }, [gameState.board]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629]">
          <div className="flex items-center gap-5 tabular-nums">
            <div>
              <div className="text-xs text-slate-400">Status</div>
              <div className="text-sm font-semibold text-amber-300">{statusText}</div>
            </div>
            <div className="pl-4 border-l border-slate-800">
              <div className="text-xs text-slate-400">Difficulty</div>
              <div className="text-sm font-semibold text-white">{difficulty}</div>
            </div>
            <div className="pl-4 border-l border-slate-800">
              <div className="text-xs text-slate-400">Material</div>
              <div className="font-mono text-sm font-semibold text-emerald-400">
                {materialBalance > 0 ? `+${materialBalance}` : materialBalance}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Moves: {Math.ceil(moveLog.length / 2)}
          </div>
        </div>

        <div className="relative p-4 sm:p-6 flex items-center justify-center bg-[#0B1120]">
          <div className="grid grid-cols-8 w-full max-w-[480px] aspect-square border-4 border-amber-900/60 rounded-lg overflow-hidden shadow-xl">
            {gameState.board.map((row, r) =>
              row.map((piece, c) => {
                const isLight = (r + c) % 2 === 0;
                const isSelected = selectedSq?.r === r && selectedSq?.c === c;
                const isLegalDest = selectedDestinations.has(`${r},${c}`);
                const isLast =
                  lastMove &&
                  ((lastMove.fromR === r && lastMove.fromC === c) ||
                    (lastMove.toR === r && lastMove.toC === c));
                const isKingCheck =
                  piece?.type === 'K' &&
                  piece.color === gameState.turn &&
                  isInCheck(gameState.board, gameState.turn);

                let squareBg = isLight ? 'bg-[#E7D8C0]' : 'bg-[#7A553A]';
                if (isLast) squareBg = isLight ? 'bg-[#F5E28C]' : 'bg-[#A68438]';
                if (isSelected) squareBg = 'bg-amber-400';
                if (isKingCheck) squareBg = 'bg-rose-600';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={`Square ${FILES[c]}${8 - r}`}
                    className={`relative flex items-center justify-center text-3xl sm:text-4xl select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${squareBg}`}
                  >
                    {piece && (
                      <span
                        className={
                          piece.color === 'w'
                            ? 'text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]'
                            : 'text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.25)]'
                        }
                      >
                        {PIECE_UNICODE[piece.color][piece.type]}
                      </span>
                    )}

                    {isLegalDest && !piece && (
                      <span className="w-3 h-3 rounded-full bg-slate-900/35 pointer-events-none" />
                    )}
                    {isLegalDest && piece && (
                      <span className="absolute inset-1 rounded-full border-2 border-slate-900/60 pointer-events-none" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Pawn Promotion Picker */}
          {pendingPromotion && (
            <div className="absolute inset-0 bg-[#0B1120]/75 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-[#131C31] border border-slate-700 rounded-xl p-5 text-center space-y-3">
                <div className="text-sm font-semibold text-white">Promote Pawn To</div>
                <div className="flex items-center gap-2">
                  {pendingPromotion.map((m) => (
                    <button
                      key={m.promotion}
                      type="button"
                      onClick={() => executeMove(gameState, m, moveLog)}
                      className="w-12 h-12 rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-3xl flex items-center justify-center transition-colors"
                    >
                      {PIECE_UNICODE.w[m.promotion!]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Grandmaster Chess</h2>
                <p className="text-sm text-slate-300">
                  Play full-rule tournament chess (including castling, en passant, and promotion) as White against an adaptive bot.
                </p>
                <div className="flex justify-center gap-2">
                  {(['Casual', 'Club', 'Master'] as Difficulty[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                        difficulty === lvl
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
                >
                  Start Match ({difficulty})
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-amber-400">MATCH COMPLETE</div>
                <h2 className="font-display text-2xl font-bold text-white">{statusText}</h2>
                <div className="text-sm text-slate-300 tabular-nums">
                  Match Score: <span className="font-mono text-white font-semibold">{resultPoints} pts</span>
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Play New Match
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Move History</h3>
        {moveLog.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
            Algebraic notation will record here starting from 1.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1 font-mono text-xs tabular-nums">
            {Array.from({ length: Math.ceil(moveLog.length / 2) }).map((_, pairIdx) => (
              <React.Fragment key={pairIdx}>
                <div className="p-2 bg-[#0E1629] rounded-md text-slate-200">
                  <span className="text-slate-500 mr-2">{pairIdx + 1}.</span>
                  {moveLog[pairIdx * 2]}
                </div>
                <div className="p-2 bg-[#0E1629] rounded-md text-slate-300">
                  {moveLog[pairIdx * 2 + 1] ?? '…'}
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
