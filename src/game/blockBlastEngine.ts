import {
  ALL_SHAPES,
  type BlockPiece,
  type CellOffset,
  type ClearPreview,
  type ColorId,
  GRID_SIZE,
  TRAY_SIZE,
  canPieceFitBoard,
  canPlacePieceOnBoard,
  createEmptyBoard,
  generateBlockPiece,
  previewLineClears,
} from './gameCore';

export {
  ALL_SHAPES,
  GRID_SIZE,
  TRAY_SIZE,
  type BlockPiece,
  type CellOffset,
  type ClearPreview,
  type ColorId,
};

export interface MoveResult {
  valid: boolean;
  cellsPlaced: number;
  linesCleared: number;
  clearedRows: number[];
  clearedCols: number[];
  pointsEarned: number;
  newCombo: number;
  gameOver: boolean;
}

export interface GameSnapshot {
  board: ColorId[][];
  tray: (BlockPiece | null)[];
  score: number;
  bestScore: number;
  combo: number;
  totalLinesCleared: number;
  gameOver: boolean;
}

export interface SavedSoloGame {
  board: ColorId[][];
  tray: (BlockPiece | null)[];
  score: number;
  combo: number;
  movesSinceLastClear: number;
  totalLinesCleared: number;
  colorStageIndex: number;
}

const BEST_SCORE_STORAGE_KEY = 'blok_blast_cpp_best_score';
const SOLO_SAVE_STORAGE_KEY = 'blok_blast_solo_save_v1';

export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function saveSoloGame(state: SavedSoloGame): void {
  try {
    window.localStorage.setItem(SOLO_SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function loadSoloGame(): SavedSoloGame | null {
  try {
    const raw = window.localStorage.getItem(SOLO_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSoloGame;
    if (
      !Array.isArray(parsed.board) ||
      parsed.board.length !== GRID_SIZE ||
      !Array.isArray(parsed.tray) ||
      parsed.tray.length !== TRAY_SIZE ||
      typeof parsed.score !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSoloGame(): void {
  try {
    window.localStorage.removeItem(SOLO_SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class BlockBlastEngine {
  private board: ColorId[][] = [];
  private tray: (BlockPiece | null)[] = [null, null, null];
  private score = 0;
  private bestScore = 0;
  private combo = 0;
  private movesSinceLastClear = 0;
  private totalLinesCleared = 0;
  private gameOver = false;
  private rng: () => number;

  constructor(initialBestScore = 0, seed?: number) {
    this.bestScore = Math.max(0, initialBestScore);
    this.rng =
      seed !== undefined ? createSeededRng(seed) : () => Math.random();
    this.reset(seed);
  }

  reset(seed?: number): void {
    this.rng =
      seed !== undefined ? createSeededRng(seed) : () => Math.random();
    this.board = createEmptyBoard();
    this.score = 0;
    this.combo = 0;
    this.movesSinceLastClear = 0;
    this.totalLinesCleared = 0;
    this.gameOver = false;
    this.refillTray();
  }

  resetBestScore(): void {
    this.bestScore = 0;
    saveBestScore(0);
  }

  setBestScore(nextBest: number): void {
    const clean = Math.max(0, Math.round(nextBest));
    this.bestScore = clean;
    saveBestScore(clean);
  }

  exportSoloState(colorStageIndex: number): SavedSoloGame {
    return {
      board: this.board.map((row) => [...row]),
      tray: this.tray.map((p) => (p ? { ...p, cells: [...p.cells] } : null)),
      score: this.score,
      combo: this.combo,
      movesSinceLastClear: this.movesSinceLastClear,
      totalLinesCleared: this.totalLinesCleared,
      colorStageIndex,
    };
  }

  restoreSoloState(saved: SavedSoloGame): boolean {
    if (saved.board.length !== GRID_SIZE || saved.tray.length !== TRAY_SIZE) {
      return false;
    }
    this.board = saved.board.map((row) => [...row]);
    this.tray = saved.tray.map((p) => (p ? { ...p, cells: [...p.cells] } : null));
    this.score = Math.max(0, saved.score);
    this.combo = Math.max(0, saved.combo);
    this.movesSinceLastClear = Math.max(0, saved.movesSinceLastClear);
    this.totalLinesCleared = Math.max(0, saved.totalLinesCleared);
    this.gameOver = !this.hasAnyValidMove();
    return !this.gameOver;
  }

  getSnapshot(): GameSnapshot {
    return {
      board: this.board.map((row) => [...row]),
      tray: this.tray.map((p) => (p ? { ...p, cells: [...p.cells] } : null)),
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      totalLinesCleared: this.totalLinesCleared,
      gameOver: this.gameOver,
    };
  }

  private refillTray(): void {
    let filledCells = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (this.board[r][c] !== 0) filledCells++;
      }
    }
    const boardCrowded = filledCells > (GRID_SIZE * GRID_SIZE) / 2;

    for (let i = 0; i < TRAY_SIZE; i++) {
      this.tray[i] = generateBlockPiece(this.rng, boardCrowded && i === 0);
    }

    if (!this.hasAnyValidMove()) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const candidate = generateBlockPiece(this.rng, true);
        if (canPieceFitBoard(this.board, candidate)) {
          this.tray[0] = candidate;
          break;
        }
      }
    }

    this.gameOver = !this.hasAnyValidMove();
  }

  canPlace(trayIndex: number, startRow: number, startCol: number): boolean {
    if (trayIndex < 0 || trayIndex >= TRAY_SIZE) return false;
    const piece = this.tray[trayIndex];
    if (!piece || piece.used) return false;
    return canPlacePieceOnBoard(this.board, piece, startRow, startCol);
  }

  canPieceFitAnywhere(trayIndex: number): boolean {
    const piece = this.tray[trayIndex];
    if (!piece || piece.used) return false;
    return canPieceFitBoard(this.board, piece);
  }

  previewClears(trayIndex: number, startRow: number, startCol: number): ClearPreview {
    if (!this.canPlace(trayIndex, startRow, startCol)) {
      return { rows: [], cols: [] };
    }
    return previewLineClears(
      this.board,
      this.tray[trayIndex]!,
      startRow,
      startCol
    );
  }

  placePiece(trayIndex: number, startRow: number, startCol: number): MoveResult {
    if (this.gameOver || !this.canPlace(trayIndex, startRow, startCol)) {
      return {
        valid: false,
        cellsPlaced: 0,
        linesCleared: 0,
        clearedRows: [],
        clearedCols: [],
        pointsEarned: 0,
        newCombo: this.combo,
        gameOver: this.gameOver,
      };
    }

    const piece = this.tray[trayIndex]!;
    for (const offset of piece.cells) {
      this.board[startRow + offset.row][startCol + offset.col] = piece.color;
    }
    piece.used = true;

    const clearedRows: number[] = [];
    const clearedCols: number[] = [];

    for (let r = 0; r < GRID_SIZE; r++) {
      if (this.board[r].every((cell) => cell !== 0)) {
        clearedRows.push(r);
      }
    }

    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (this.board[r][c] === 0) {
          full = false;
          break;
        }
      }
      if (full) clearedCols.push(c);
    }

    for (const r of clearedRows) {
      for (let c = 0; c < GRID_SIZE; c++) {
        this.board[r][c] = 0;
      }
    }
    for (const c of clearedCols) {
      for (let r = 0; r < GRID_SIZE; r++) {
        this.board[r][c] = 0;
      }
    }

    const linesCleared = clearedRows.length + clearedCols.length;
    this.totalLinesCleared += linesCleared;

    let points = piece.cells.length;
    if (linesCleared > 0) {
      this.combo += 1;
      this.movesSinceLastClear = 0;
      const lineBonus = 10 * linesCleared * linesCleared;
      points += lineBonus * this.combo;
    } else {
      this.movesSinceLastClear += 1;
      if (this.movesSinceLastClear >= 3) {
        this.combo = 0;
      }
    }

    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }

    const allUsed = this.tray.every((slot) => !slot || slot.used);
    if (allUsed) {
      this.refillTray();
    } else {
      this.gameOver = !this.hasAnyValidMove();
    }

    return {
      valid: true,
      cellsPlaced: piece.cells.length,
      linesCleared,
      clearedRows,
      clearedCols,
      pointsEarned: points,
      newCombo: this.combo,
      gameOver: this.gameOver,
    };
  }

  hasAnyValidMove(): boolean {
    for (let i = 0; i < TRAY_SIZE; i++) {
      const slot = this.tray[i];
      if (slot && !slot.used && canPieceFitBoard(this.board, slot)) {
        return true;
      }
    }
    return false;
  }
}
