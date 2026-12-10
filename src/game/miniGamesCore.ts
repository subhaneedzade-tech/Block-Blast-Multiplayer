// Shared pure logic for Tic-Tac-Toe, Connect Four, Checkers, Minesweeper, Math Blitz, and Online Memory

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// ==================== TIC-TAC-TOE (3x3) ====================

export type TttMark = 'X' | 'O' | null;

export interface TicTacToeState {
  board: TttMark[]; // length 9
  turn: 'X' | 'O';
  winner: 'X' | 'O' | 'DRAW' | null;
  winLine: number[] | null;
}

const TTT_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createTicTacToeState(): TicTacToeState {
  return {
    board: Array(9).fill(null),
    turn: 'X',
    winner: null,
    winLine: null,
  };
}

export function evaluateTicTacToe(board: TttMark[]): {
  winner: 'X' | 'O' | 'DRAW' | null;
  winLine: number[] | null;
} {
  for (const line of TTT_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winLine: line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'DRAW', winLine: null };
  }
  return { winner: null, winLine: null };
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  index: number
): TicTacToeState | null {
  if (state.winner || index < 0 || index >= 9 || state.board[index] !== null) {
    return null;
  }
  const nextBoard = [...state.board];
  nextBoard[index] = state.turn;
  const evalRes = evaluateTicTacToe(nextBoard);
  return {
    board: nextBoard,
    turn: state.turn === 'X' ? 'O' : 'X',
    winner: evalRes.winner,
    winLine: evalRes.winLine,
  };
}

function tttMinimax(
  board: TttMark[],
  isMax: boolean,
  botMark: 'X' | 'O',
  humanMark: 'X' | 'O',
  depth: number
): number {
  const { winner } = evaluateTicTacToe(board);
  if (winner === botMark) return 10 - depth;
  if (winner === humanMark) return depth - 10;
  if (winner === 'DRAW') return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = isMax ? botMark : humanMark;
    const score = tttMinimax(board, !isMax, botMark, humanMark, depth + 1);
    board[i] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

export function chooseTicTacToeBotMove(
  state: TicTacToeState,
  difficulty: 'easy' | 'hard' = 'hard'
): number | null {
  if (state.winner) return null;
  const open: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (state.board[i] === null) open.push(i);
  }
  if (open.length === 0) return null;

  if (difficulty === 'easy' && Math.random() < 0.45) {
    return open[Math.floor(Math.random() * open.length)];
  }

  const botMark = state.turn;
  const humanMark = botMark === 'X' ? 'O' : 'X';
  const copy = [...state.board];
  let bestScore = -Infinity;
  let bestMoves: number[] = [];

  for (const idx of open) {
    copy[idx] = botMark;
    const score = tttMinimax(copy, false, botMark, humanMark, 0);
    copy[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

// ==================== CONNECT FOUR (6 rows x 7 cols) ====================

export const C4_ROWS = 6;
export const C4_COLS = 7;
export type C4Color = 'R' | 'Y'; // R = Red/Rose, Y = Yellow/Amber

export interface Connect4State {
  board: (C4Color | null)[][]; // 6 x 7
  turn: C4Color;
  winner: C4Color | 'DRAW' | null;
  winCells: { row: number; col: number }[] | null;
  lastDrop: { row: number; col: number } | null;
}

export function createConnect4State(): Connect4State {
  return {
    board: Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(null)),
    turn: 'R',
    winner: null,
    winCells: null,
    lastDrop: null,
  };
}

export function findConnect4DropRow(
  board: (C4Color | null)[][],
  col: number
): number {
  if (col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === null) return r;
  }
  return -1;
}

function checkConnect4Win(board: (C4Color | null)[][]): {
  winner: C4Color | 'DRAW' | null;
  winCells: { row: number; col: number }[] | null;
} {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const color = board[r][c];
      if (!color) continue;
      for (const [dr, dc] of dirs) {
        const cells = [{ row: r, col: c }];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (
            nr < 0 ||
            nr >= C4_ROWS ||
            nc < 0 ||
            nc >= C4_COLS ||
            board[nr][nc] !== color
          ) {
            break;
          }
          cells.push({ row: nr, col: nc });
        }
        if (cells.length === 4) {
          return { winner: color, winCells: cells };
        }
      }
    }
  }

  let full = true;
  for (let c = 0; c < C4_COLS; c++) {
    if (board[0][c] === null) {
      full = false;
      break;
    }
  }
  return { winner: full ? 'DRAW' : null, winCells: null };
}

export function applyConnect4Move(
  state: Connect4State,
  col: number
): Connect4State | null {
  if (state.winner) return null;
  const row = findConnect4DropRow(state.board, col);
  if (row === -1) return null;

  const nextBoard = state.board.map((r) => [...r]);
  nextBoard[row][col] = state.turn;
  const evalRes = checkConnect4Win(nextBoard);
  return {
    board: nextBoard,
    turn: state.turn === 'R' ? 'Y' : 'R',
    winner: evalRes.winner,
    winCells: evalRes.winCells,
    lastDrop: { row, col },
  };
}

export function chooseConnect4BotMove(state: Connect4State): number | null {
  if (state.winner) return null;
  const validCols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (findConnect4DropRow(state.board, c) !== -1) validCols.push(c);
  }
  if (validCols.length === 0) return null;

  const bot = state.turn;
  const opp: C4Color = bot === 'R' ? 'Y' : 'R';

  // 1. Immediate win
  for (const c of validCols) {
    const next = applyConnect4Move(state, c);
    if (next?.winner === bot) return c;
  }
  // 2. Immediate block
  const oppState: Connect4State = { ...state, turn: opp };
  for (const c of validCols) {
    const next = applyConnect4Move(oppState, c);
    if (next?.winner === opp) return c;
  }

  // 3. Score heuristic preferring center & avoiding giving opponent immediate win
  let bestCol = validCols[0];
  let bestScore = -Infinity;
  for (const c of validCols) {
    let score = 3 - Math.abs(3 - c);
    const afterBot = applyConnect4Move(state, c);
    if (afterBot && !afterBot.winner) {
      // Penalize if it allows opponent immediate win directly above
      if (findConnect4DropRow(afterBot.board, c) !== -1) {
        const oppNext = applyConnect4Move(afterBot, c);
        if (oppNext?.winner === opp) score -= 50;
      }
    }
    score += Math.random() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      bestCol = c;
    }
  }
  return bestCol;
}

// ==================== CHECKERS / DAMA (8x8) ====================

export type CheckersColor = 'w' | 'b';

export interface CheckersPiece {
  color: CheckersColor;
  king: boolean;
}

export interface CheckersCoord {
  row: number;
  col: number;
}

export interface CheckersMove {
  from: CheckersCoord;
  to: CheckersCoord;
  captured?: CheckersCoord;
}

export interface CheckersState {
  board: (CheckersPiece | null)[][];
  turn: CheckersColor;
  winner: CheckersColor | null;
  mustContinueFrom: CheckersCoord | null;
  lastMove: CheckersMove | null;
  moveCount: number;
}

export function createCheckersState(): CheckersState {
  const board: (CheckersPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = { color: 'b', king: false };
        else if (r > 4) board[r][c] = { color: 'w', king: false };
      }
    }
  }
  return {
    board,
    turn: 'w',
    winner: null,
    mustContinueFrom: null,
    lastMove: null,
    moveCount: 0,
  };
}

function getPieceCaptures(
  board: (CheckersPiece | null)[][],
  r: number,
  c: number,
  piece: CheckersPiece
): CheckersMove[] {
  const dirs = piece.king
    ? [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]
    : piece.color === 'w'
    ? [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]
    : [
        [1, -1],
        [1, 1],
        [-1, -1],
        [-1, 1],
      ];

  const moves: CheckersMove[] = [];
  for (const [dr, dc] of dirs) {
    const mr = r + dr;
    const mc = c + dc;
    const jr = r + dr * 2;
    const jc = c + dc * 2;
    if (jr < 0 || jr >= 8 || jc < 0 || jc >= 8) continue;
    const mid = board[mr][mc];
    if (mid && mid.color !== piece.color && board[jr][jc] === null) {
      moves.push({
        from: { row: r, col: c },
        to: { row: jr, col: jc },
        captured: { row: mr, col: mc },
      });
    }
  }
  return moves;
}

function getPieceSimpleMoves(
  board: (CheckersPiece | null)[][],
  r: number,
  c: number,
  piece: CheckersPiece
): CheckersMove[] {
  const dirs = piece.king
    ? [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]
    : piece.color === 'w'
    ? [
        [-1, -1],
        [-1, 1],
      ]
    : [
        [1, -1],
        [1, 1],
      ];

  const moves: CheckersMove[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    if (board[nr][nc] === null) {
      moves.push({ from: { row: r, col: c }, to: { row: nr, col: nc } });
    }
  }
  return moves;
}

export function getLegalCheckersMoves(state: CheckersState): CheckersMove[] {
  if (state.winner) return [];

  if (state.mustContinueFrom) {
    const { row, col } = state.mustContinueFrom;
    const p = state.board[row][col];
    if (!p || p.color !== state.turn) return [];
    return getPieceCaptures(state.board, row, col, p);
  }

  const captures: CheckersMove[] = [];
  const simples: CheckersMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== state.turn) continue;
      captures.push(...getPieceCaptures(state.board, r, c, p));
      if (captures.length === 0) {
        simples.push(...getPieceSimpleMoves(state.board, r, c, p));
      }
    }
  }

  return captures.length > 0 ? captures : simples;
}

export function applyCheckersMove(
  state: CheckersState,
  move: CheckersMove
): CheckersState | null {
  const legal = getLegalCheckersMoves(state);
  const matched = legal.find(
    (m) =>
      m.from.row === move.from.row &&
      m.from.col === move.from.col &&
      m.to.row === move.to.row &&
      m.to.col === move.to.col
  );
  if (!matched) return null;

  const board = state.board.map((row) =>
    row.map((cell) => (cell ? { ...cell } : null))
  );
  const piece = board[matched.from.row][matched.from.col]!;
  board[matched.from.row][matched.from.col] = null;

  let becameKing = false;
  if (!piece.king) {
    if (
      (piece.color === 'w' && matched.to.row === 0) ||
      (piece.color === 'b' && matched.to.row === 7)
    ) {
      piece.king = true;
      becameKing = true;
    }
  }
  board[matched.to.row][matched.to.col] = piece;

  if (matched.captured) {
    board[matched.captured.row][matched.captured.col] = null;
    if (!becameKing) {
      const followUps = getPieceCaptures(
        board,
        matched.to.row,
        matched.to.col,
        piece
      );
      if (followUps.length > 0) {
        return {
          board,
          turn: state.turn,
          winner: null,
          mustContinueFrom: { row: matched.to.row, col: matched.to.col },
          lastMove: matched,
          moveCount: state.moveCount + 1,
        };
      }
    }
  }

  const nextTurn: CheckersColor = state.turn === 'w' ? 'b' : 'w';
  const nextState: CheckersState = {
    board,
    turn: nextTurn,
    winner: null,
    mustContinueFrom: null,
    lastMove: matched,
    moveCount: state.moveCount + 1,
  };

  const oppLegal = getLegalCheckersMoves(nextState);
  if (oppLegal.length === 0) {
    nextState.winner = state.turn;
  }
  return nextState;
}

export function chooseCheckersBotMove(
  state: CheckersState
): CheckersMove | null {
  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: CheckersMove[] = [];

  for (const m of legal) {
    let score = m.captured ? 12 : 0;
    const piece = state.board[m.from.row][m.from.col];
    if (piece && !piece.king) {
      if ((piece.color === 'b' && m.to.row === 7) || (piece.color === 'w' && m.to.row === 0)) {
        score += 8;
      }
      score += piece.color === 'b' ? m.to.row * 0.4 : (7 - m.to.row) * 0.4;
    }
    score += 3 - Math.abs(3.5 - m.to.col) * 0.3;
    score += Math.random() * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

// ==================== MINESWEEPER (8x8, 10 mines) ====================

export const MINE_GRID_SIZE = 8;
export const MINE_COUNT = 10;

export function generateMinesweeperMines(
  seed: number,
  safeRow?: number,
  safeCol?: number
): boolean[][] {
  const rng = createSeededRng(seed);
  const mines: boolean[][] = Array.from({ length: MINE_GRID_SIZE }, () =>
    Array(MINE_GRID_SIZE).fill(false)
  );
  const candidates: { r: number; c: number }[] = [];
  for (let r = 0; r < MINE_GRID_SIZE; r++) {
    for (let c = 0; c < MINE_GRID_SIZE; c++) {
      if (
        safeRow !== undefined &&
        safeCol !== undefined &&
        Math.abs(r - safeRow) <= 1 &&
        Math.abs(c - safeCol) <= 1
      ) {
        continue;
      }
      candidates.push({ r, c });
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (let i = 0; i < Math.min(MINE_COUNT, candidates.length); i++) {
    mines[candidates[i].r][candidates[i].c] = true;
  }
  return mines;
}

export function countAdjacentMines(
  mines: boolean[][],
  row: number,
  col: number
): number {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (
        nr >= 0 &&
        nr < MINE_GRID_SIZE &&
        nc >= 0 &&
        nc < MINE_GRID_SIZE &&
        mines[nr][nc]
      ) {
        count += 1;
      }
    }
  }
  return count;
}

// ==================== MATH BLITZ ====================

export interface MathQuestion {
  prompt: string;
  answer: number;
  options: number[];
  correctIndex: number;
}

export function generateMathQuestion(
  difficultyLevel = 1,
  rng: () => number = Math.random
): MathQuestion {
  const ops = ['+', '-', '×'] as const;
  const op = ops[Math.floor(rng() * ops.length)];
  const maxVal = Math.min(45, 12 + difficultyLevel * 4);

  let a = 0;
  let b = 0;
  let answer = 0;

  if (op === '+') {
    a = 2 + Math.floor(rng() * maxVal);
    b = 2 + Math.floor(rng() * maxVal);
    answer = a + b;
  } else if (op === '-') {
    a = 6 + Math.floor(rng() * maxVal);
    b = 1 + Math.floor(rng() * (a - 1));
    answer = a - b;
  } else {
    const maxMul = Math.min(14, 6 + Math.floor(difficultyLevel / 2));
    a = 2 + Math.floor(rng() * maxMul);
    b = 2 + Math.floor(rng() * maxMul);
    answer = a * b;
  }

  const wrongSet = new Set<number>();
  const offsets = [-10, -4, -3, -2, -1, 1, 2, 3, 4, 10];
  let safety = 0;
  while (wrongSet.size < 3 && safety < 40) {
    safety += 1;
    const off = offsets[Math.floor(rng() * offsets.length)];
    const cand = answer + off;
    if (cand > 0 && cand !== answer) {
      wrongSet.add(cand);
    }
  }
  let fallback = 1;
  while (wrongSet.size < 3) {
    if (answer + fallback !== answer) wrongSet.add(answer + fallback);
    fallback += 1;
  }

  const options = [answer, ...Array.from(wrongSet)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return {
    prompt: `${a} ${op} ${b} = ?`,
    answer,
    options,
    correctIndex: options.indexOf(answer),
  };
}

export function findMinesweeperSafeStart(seed: number): {
  row: number;
  col: number;
} {
  const rng = createSeededRng(seed ^ 0x9e3779b9);
  const row = 2 + Math.floor(rng() * (MINE_GRID_SIZE - 4));
  const col = 2 + Math.floor(rng() * (MINE_GRID_SIZE - 4));
  return { row, col };
}

// ==================== ONLINE MEMORY DECK ====================

export const ONLINE_MEMORY_SYMBOLS = [
  'crown',
  'flame',
  'diamond',
  'leaf',
  'moon',
  'sun',
  'rocket',
  'anchor',
] as const;

export function createShuffledMemoryDeck(seed: number): string[] {
  const rng = createSeededRng(seed);
  const deck: string[] = [];
  for (const sym of ONLINE_MEMORY_SYMBOLS) {
    deck.push(sym, sym);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// ==================== SEEDED 2048 START ====================

export function createSeeded2048Grid(seed: number): number[][] {
  const rng = createSeededRng(seed);
  const grid: number[][] = Array.from({ length: 4 }, () => Array(4).fill(0));
  for (let n = 0; n < 2; n++) {
    const empty: { r: number; c: number }[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) empty.push({ r, c });
      }
    }
    if (empty.length > 0) {
      const pick = empty[Math.floor(rng() * empty.length)];
      grid[pick.r][pick.c] = rng() < 0.9 ? 2 : 4;
    }
  }
  return grid;
}

