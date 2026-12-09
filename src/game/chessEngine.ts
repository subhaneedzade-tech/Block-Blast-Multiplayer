export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessDifficulty = 'easy' | 'medium' | 'hard';

export interface ChessPiece {
  type: PieceType;
  color: PieceColor;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface SquareCoord {
  row: number;
  col: number;
}

export interface ChessMove {
  from: SquareCoord;
  to: SquareCoord;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
  captured?: ChessPiece | null;
}

export type ChessStatus =
  | 'PLAYING'
  | 'CHECK'
  | 'CHECKMATE'
  | 'STALEMATE'
  | 'DRAW';

export interface ChessState {
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: SquareCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  lastMove: { from: SquareCoord; to: SquareCoord } | null;
  capturedByWhite: ChessPiece[];
  capturedByBlack: ChessPiece[];
}

export function oppositeColor(c: PieceColor): PieceColor {
  return c === 'w' ? 'b' : 'w';
}

export function createInitialChessState(): ChessState {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );

  for (let col = 0; col < 8; col++) {
    board[0][col] = { type: backRank[col], color: 'b' };
    board[1][col] = { type: 'p', color: 'b' };
    board[6][col] = { type: 'p', color: 'w' };
    board[7][col] = { type: backRank[col], color: 'w' };
  }

  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    lastMove: null,
    capturedByWhite: [],
    capturedByBlack: [],
  };
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function cloneChessState(state: ChessState): ChessState {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: { ...state.castling },
    enPassant: state.enPassant ? { ...state.enPassant } : null,
    halfMoveClock: state.halfMoveClock,
    fullMoveNumber: state.fullMoveNumber,
    lastMove: state.lastMove
      ? { from: { ...state.lastMove.from }, to: { ...state.lastMove.to } }
      : null,
    capturedByWhite: state.capturedByWhite.map((p) => ({ ...p })),
    capturedByBlack: state.capturedByBlack.map((p) => ({ ...p })),
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(
  board: (ChessPiece | null)[][],
  color: PieceColor
): SquareCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  targetRow: number,
  targetCol: number,
  byColor: PieceColor
): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  const pawnRow = targetRow + pawnDir;
  if (inBounds(pawnRow, targetCol - 1)) {
    const p = board[pawnRow][targetCol - 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }
  if (inBounds(pawnRow, targetCol + 1)) {
    const p = board[pawnRow][targetCol + 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const r = targetRow + dr;
    const c = targetCol + dc;
    if (inBounds(r, c)) {
      const p = board[r][c];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = targetRow + dr;
      const c = targetCol + dc;
      if (inBounds(r, c)) {
        const p = board[r][c];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: (ChessPiece | null)[][],
  color: PieceColor
): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, oppositeColor(color));
}

function generatePseudoMovesForSquare(
  state: ChessState,
  row: number,
  col: number
): ChessMove[] {
  const piece = state.board[row][col];
  if (!piece || piece.color !== state.turn) return [];

  const moves: ChessMove[] = [];
  const enemy = oppositeColor(piece.color);

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    const oneAhead = row + dir;
    if (inBounds(oneAhead, col) && !state.board[oneAhead][col]) {
      if (oneAhead === promoRow) {
        for (const promo of ['q', 'r', 'b', 'n'] as const) {
          moves.push({
            from: { row, col },
            to: { row: oneAhead, col },
            promotion: promo,
          });
        }
      } else {
        moves.push({ from: { row, col }, to: { row: oneAhead, col } });
        const twoAhead = row + dir * 2;
        if (row === startRow && !state.board[twoAhead][col]) {
          moves.push({ from: { row, col }, to: { row: twoAhead, col } });
        }
      }
    }

    for (const dc of [-1, 1]) {
      const cr = row + dir;
      const cc = col + dc;
      if (!inBounds(cr, cc)) continue;
      const target = state.board[cr][cc];
      if (target && target.color === enemy) {
        if (cr === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n'] as const) {
            moves.push({
              from: { row, col },
              to: { row: cr, col: cc },
              promotion: promo,
              captured: target,
            });
          }
        } else {
          moves.push({
            from: { row, col },
            to: { row: cr, col: cc },
            captured: target,
          });
        }
      } else if (
        state.enPassant &&
        state.enPassant.row === cr &&
        state.enPassant.col === cc
      ) {
        const epTarget = state.board[row][cc];
        if (epTarget && epTarget.color === enemy && epTarget.type === 'p') {
          moves.push({
            from: { row, col },
            to: { row: cr, col: cc },
            isEnPassant: true,
            captured: epTarget,
          });
        }
      }
    }
    return moves;
  }

  if (piece.type === 'n') {
    const offsets = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const r = row + dr;
      const c = col + dc;
      if (!inBounds(r, c)) continue;
      const target = state.board[r][c];
      if (!target || target.color === enemy) {
        moves.push({
          from: { row, col },
          to: { row: r, col: c },
          captured: target,
        });
      }
    }
    return moves;
  }

  if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs: number[][] = [];
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c)) {
        const target = state.board[r][c];
        if (!target) {
          moves.push({ from: { row, col }, to: { row: r, col: c } });
        } else {
          if (target.color === enemy) {
            moves.push({
              from: { row, col },
              to: { row: r, col: c },
              captured: target,
            });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }
    return moves;
  }

  if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = row + dr;
        const c = col + dc;
        if (!inBounds(r, c)) continue;
        const target = state.board[r][c];
        if (!target || target.color === enemy) {
          moves.push({
            from: { row, col },
            to: { row: r, col: c },
            captured: target,
          });
        }
      }
    }

    // Castling
    const homeRow = piece.color === 'w' ? 7 : 0;
    if (row === homeRow && col === 4 && !isKingInCheck(state.board, piece.color)) {
      const canK = piece.color === 'w' ? state.castling.wK : state.castling.bK;
      const canQ = piece.color === 'w' ? state.castling.wQ : state.castling.bQ;

      if (
        canK &&
        !state.board[homeRow][5] &&
        !state.board[homeRow][6] &&
        state.board[homeRow][7]?.type === 'r' &&
        state.board[homeRow][7]?.color === piece.color &&
        !isSquareAttacked(state.board, homeRow, 5, enemy) &&
        !isSquareAttacked(state.board, homeRow, 6, enemy)
      ) {
        moves.push({
          from: { row, col },
          to: { row: homeRow, col: 6 },
          isCastle: 'K',
        });
      }

      if (
        canQ &&
        !state.board[homeRow][3] &&
        !state.board[homeRow][2] &&
        !state.board[homeRow][1] &&
        state.board[homeRow][0]?.type === 'r' &&
        state.board[homeRow][0]?.color === piece.color &&
        !isSquareAttacked(state.board, homeRow, 3, enemy) &&
        !isSquareAttacked(state.board, homeRow, 2, enemy)
      ) {
        moves.push({
          from: { row, col },
          to: { row: homeRow, col: 2 },
          isCastle: 'Q',
        });
      }
    }
  }

  return moves;
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState {
  const next = cloneChessState(state);
  const moving = next.board[move.from.row][move.from.col];
  if (!moving) return next;

  let capturedPiece = next.board[move.to.row][move.to.col];
  next.board[move.from.row][move.from.col] = null;

  if (move.isEnPassant) {
    capturedPiece = next.board[move.from.row][move.to.col];
    next.board[move.from.row][move.to.col] = null;
  }

  if (capturedPiece) {
    if (moving.color === 'w') {
      next.capturedByWhite.push(capturedPiece);
    } else {
      next.capturedByBlack.push(capturedPiece);
    }
  }

  if (move.isCastle === 'K') {
    const r = move.from.row;
    next.board[r][5] = next.board[r][7];
    next.board[r][7] = null;
  } else if (move.isCastle === 'Q') {
    const r = move.from.row;
    next.board[r][3] = next.board[r][0];
    next.board[r][0] = null;
  }

  next.board[move.to.row][move.to.col] = move.promotion
    ? { type: move.promotion, color: moving.color }
    : moving;

  // Update castling rights
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
  }
  if (moving.type === 'r') {
    if (move.from.row === 7 && move.from.col === 7) next.castling.wK = false;
    if (move.from.row === 7 && move.from.col === 0) next.castling.wQ = false;
    if (move.from.row === 0 && move.from.col === 7) next.castling.bK = false;
    if (move.from.row === 0 && move.from.col === 0) next.castling.bQ = false;
  }
  if (move.to.row === 7 && move.to.col === 7) next.castling.wK = false;
  if (move.to.row === 7 && move.to.col === 0) next.castling.wQ = false;
  if (move.to.row === 0 && move.to.col === 7) next.castling.bK = false;
  if (move.to.row === 0 && move.to.col === 0) next.castling.bQ = false;

  // Update en passant square
  if (moving.type === 'p' && Math.abs(move.to.row - move.from.row) === 2) {
    next.enPassant = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  } else {
    next.enPassant = null;
  }

  next.halfMoveClock =
    moving.type === 'p' || capturedPiece ? 0 : next.halfMoveClock + 1;
  if (moving.color === 'b') {
    next.fullMoveNumber += 1;
  }
  next.turn = oppositeColor(moving.color);
  next.lastMove = {
    from: { ...move.from },
    to: { ...move.to },
  };

  return next;
}

export function getLegalMovesForSquare(
  state: ChessState,
  row: number,
  col: number
): ChessMove[] {
  const pseudo = generatePseudoMovesForSquare(state, row, col);
  const color = state.turn;
  return pseudo.filter((move) => {
    const after = applyChessMove(state, move);
    return !isKingInCheck(after.board, color);
  });
}

export function getAllLegalMoves(state: ChessState): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === state.turn) {
        all.push(...getLegalMovesForSquare(state, r, c));
      }
    }
  }
  return all;
}

function isInsufficientMaterial(board: (ChessPiece | null)[][]): boolean {
  const minors: ChessPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      minors.push(p);
    }
  }
  return minors.length <= 1;
}

export function evaluateChessStatus(state: ChessState): ChessStatus {
  const legal = getAllLegalMoves(state);
  const inCheck = isKingInCheck(state.board, state.turn);
  if (legal.length === 0) {
    return inCheck ? 'CHECKMATE' : 'STALEMATE';
  }
  if (state.halfMoveClock >= 100 || isInsufficientMaterial(state.board)) {
    return 'DRAW';
  }
  return inCheck ? 'CHECK' : 'PLAYING';
}

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 12, 12, 6, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

function evaluateBoardScore(state: ChessState): number {
  let score = 0; // Positive = White advantage
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p.type];
      const pstRow = p.color === 'w' ? r : 7 - r;
      if (p.type === 'p') val += PAWN_PST[pstRow][c];
      else if (p.type === 'n') val += KNIGHT_PST[pstRow][c];
      else if (p.type === 'b') val += BISHOP_PST[pstRow][c];
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured.type] * 10 : 0) +
      (a.promotion ? PIECE_VALUES[a.promotion] : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured.type] * 10 : 0) +
      (b.promotion ? PIECE_VALUES[b.promotion] : 0);
    return scoreB - scoreA;
  });
}

function alphabeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  const legal = getAllLegalMoves(state);
  if (legal.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -99999 - depth : 99999 + depth;
    }
    return 0;
  }
  if (depth === 0) {
    return evaluateBoardScore(state);
  }

  const ordered = orderMoves(legal);

  if (maximizingWhite) {
    let maxEval = -Infinity;
    for (const move of ordered) {
      const evalScore = alphabeta(
        applyChessMove(state, move),
        depth - 1,
        alpha,
        beta,
        false
      );
      if (evalScore > maxEval) maxEval = evalScore;
      if (evalScore > alpha) alpha = evalScore;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of ordered) {
      const evalScore = alphabeta(
        applyChessMove(state, move),
        depth - 1,
        alpha,
        beta,
        true
      );
      if (evalScore < minEval) minEval = evalScore;
      if (evalScore < beta) beta = evalScore;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function chooseBestChessMove(
  state: ChessState,
  difficulty: ChessDifficulty
): ChessMove | null {
  const legal = orderMoves(getAllLegalMoves(state));
  if (legal.length === 0) return null;

  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
  const maximizingWhite = state.turn === 'w';

  const scored: { move: ChessMove; score: number }[] = [];
  for (const move of legal) {
    const nextState = applyChessMove(state, move);
    const val = alphabeta(
      nextState,
      depth - 1,
      -Infinity,
      Infinity,
      !maximizingWhite
    );
    scored.push({ move, score: val });
  }

  scored.sort((a, b) =>
    maximizingWhite ? b.score - a.score : a.score - b.score
  );

  if (difficulty === 'easy') {
    const topScore = scored[0].score;
    const pool = scored.filter((s) =>
      maximizingWhite ? topScore - s.score <= 120 : s.score - topScore <= 120
    );
    return pool[Math.floor(Math.random() * Math.min(3, pool.length))].move;
  }

  return scored[0].move;
}

export function getMaterialAdvantage(
  capturedByWhite: ChessPiece[],
  capturedByBlack: ChessPiece[]
): number {
  const whiteSum = capturedByWhite.reduce(
    (sum, p) => sum + Math.round(PIECE_VALUES[p.type] / 100),
    0
  );
  const blackSum = capturedByBlack.reduce(
    (sum, p) => sum + Math.round(PIECE_VALUES[p.type] / 100),
    0
  );
  return whiteSum - blackSum;
}
