export const GRID_SIZE = 8;
export const TRAY_SIZE = 3;

export type ColorId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface CellOffset {
  row: number;
  col: number;
}

export interface BlockPiece {
  shapeIndex: number;
  color: Exclude<ColorId, 0>;
  cells: CellOffset[];
  rows: number;
  cols: number;
  used: boolean;
}

export interface ClearPreview {
  rows: number[];
  cols: number[];
}

export const ALL_SHAPES: CellOffset[][] = [
  // Single & lines
  [{ row: 0, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }, { row: 3, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }, { row: 3, col: 0 }, { row: 4, col: 0 }],

  // Squares & rectangles
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 0 }, { row: 2, col: 1 }],
  [
    { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 },
    { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 },
    { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 },
  ],

  // Small 2x2 corners
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 1, col: 1 }],
  [{ row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 1 }],

  // Large 3x3 L-corners
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }],
  [{ row: 0, col: 2 }, { row: 1, col: 2 }, { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 0 }, { row: 2, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 2 }, { row: 2, col: 2 }],

  // 4-cell L & J shapes
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }, { row: 2, col: 1 }],
  [{ row: 0, col: 1 }, { row: 1, col: 1 }, { row: 2, col: 0 }, { row: 2, col: 1 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 0 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 2 }],

  // T shapes
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 1 }],
  [{ row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 2, col: 0 }, { row: 1, col: 1 }],
  [{ row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 1 }],

  // S & Z shapes
  [{ row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 0 }, { row: 1, col: 1 }],
  [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 1 }, { row: 1, col: 2 }],
  [{ row: 0, col: 0 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 1 }],
  [{ row: 0, col: 1 }, { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 0 }],
];

export function createEmptyBoard(): ColorId[][] {
  return Array.from({ length: GRID_SIZE }, () =>
    Array<ColorId>(GRID_SIZE).fill(0)
  );
}

export function canPlacePieceOnBoard(
  board: ColorId[][],
  piece: BlockPiece,
  startRow: number,
  startCol: number
): boolean {
  for (const offset of piece.cells) {
    const r = startRow + offset.row;
    const c = startCol + offset.col;
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (board[r][c] !== 0) return false;
  }
  return true;
}

export function findFirstValidPlacement(
  board: ColorId[][],
  piece: BlockPiece
): { row: number; col: number } | null {
  for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
    for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
      if (canPlacePieceOnBoard(board, piece, r, c)) {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function canPieceFitBoard(
  board: ColorId[][],
  piece: BlockPiece
): boolean {
  return findFirstValidPlacement(board, piece) !== null;
}

export function previewLineClears(
  board: ColorId[][],
  piece: BlockPiece,
  startRow: number,
  startCol: number
): ClearPreview {
  if (!canPlacePieceOnBoard(board, piece, startRow, startCol)) {
    return { rows: [], cols: [] };
  }
  const simulated = board.map((row) => [...row]);
  for (const offset of piece.cells) {
    simulated[startRow + offset.row][startCol + offset.col] = piece.color;
  }

  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (simulated[r].every((cell) => cell !== 0)) rows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (simulated[r][c] === 0) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export function generateBlockPiece(
  rng: () => number,
  preferSmall = false
): BlockPiece {
  const candidateIndices: number[] = [];
  for (let i = 0; i < ALL_SHAPES.length; i++) {
    if (!preferSmall || ALL_SHAPES[i].length <= 4) {
      candidateIndices.push(i);
    }
  }
  const shapeIndex =
    candidateIndices[Math.floor(rng() * candidateIndices.length)];
  const cells = ALL_SHAPES[shapeIndex];
  const color = (Math.floor(rng() * 7) + 1) as Exclude<ColorId, 0>;

  let maxR = 0;
  let maxC = 0;
  for (const cell of cells) {
    if (cell.row > maxR) maxR = cell.row;
    if (cell.col > maxC) maxC = cell.col;
  }

  return {
    shapeIndex,
    color,
    cells: cells.map((c) => ({ ...c })),
    rows: maxR + 1,
    cols: maxC + 1,
    used: false,
  };
}

export function generatePlayablePieceForBoard(
  board: ColorId[][],
  rng: () => number
): BlockPiece {
  let filledCells = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] !== 0) filledCells++;
    }
  }
  const crowded = filledCells > (GRID_SIZE * GRID_SIZE) / 2;
  const first = generateBlockPiece(rng, crowded);
  if (canPieceFitBoard(board, first)) return first;

  for (let attempt = 0; attempt < 20; attempt++) {
    const small = generateBlockPiece(rng, true);
    if (canPieceFitBoard(board, small)) return small;
  }
  return first;
}
