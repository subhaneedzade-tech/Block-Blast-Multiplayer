import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock,
  Crown,
  LogOut,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import { createSeeded2048Grid } from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface Game2048Props {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  serverOffsetMs?: number;
  onSendProgress?: (score: number, maxTile: number, gameOver: boolean) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface Saved2048State {
  grid: number[][];
  score: number;
  wonAcknowledged: boolean;
}

interface TileEntity {
  id: number;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  isMerged?: boolean;
}

interface MergingGhost {
  id: number;
  value: number;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
}

const SIZE = 4;
const BEST_KEY = 'blok_blast_2048_best_v1';
const STATE_KEY = 'blok_blast_2048_state_v1';

let nextTileUid = 1;

function createEmptyGrid(): number[][] {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function gridToTiles(grid: number[][]): TileEntity[] {
  const result: TileEntity[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const val = grid[r]?.[c] ?? 0;
      if (val > 0) {
        result.push({
          id: nextTileUid++,
          value: val,
          row: r,
          col: c,
        });
      }
    }
  }
  return result;
}

function tilesToGrid(tiles: TileEntity[]): number[][] {
  const grid = createEmptyGrid();
  for (const t of tiles) {
    if (t.row >= 0 && t.row < SIZE && t.col >= 0 && t.col < SIZE) {
      grid[t.row][t.col] = t.value;
    }
  }
  return grid;
}

function cloneTiles(tiles: TileEntity[]): TileEntity[] {
  return tiles.map((t) => ({
    id: t.id,
    value: t.value,
    row: t.row,
    col: t.col,
  }));
}

function createInitialTiles(): TileEntity[] {
  const grid = createEmptyGrid();
  const spawnOnce = (g: number[][]) => {
    const empty: { r: number; c: number }[] = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (g[r][c] === 0) empty.push({ r, c });
      }
    }
    if (empty.length === 0) return;
    const pick = empty[Math.floor(Math.random() * empty.length)];
    g[pick.r][pick.c] = Math.random() < 0.9 ? 2 : 4;
  };
  spawnOnce(grid);
  spawnOnce(grid);
  return gridToTiles(grid);
}

function coordForLinePos(dir: Direction, lineIdx: number, pos: number): { row: number; col: number } {
  if (dir === 'LEFT') return { row: lineIdx, col: pos };
  if (dir === 'RIGHT') return { row: lineIdx, col: SIZE - 1 - pos };
  if (dir === 'UP') return { row: pos, col: lineIdx };
  return { row: SIZE - 1 - pos, col: lineIdx };
}

function slideTilesWithTracking(
  currentTiles: TileEntity[],
  dir: Direction
): {
  nextTiles: TileEntity[];
  ghosts: MergingGhost[];
  moved: boolean;
  gained: number;
} {
  const board: (TileEntity | null)[][] = Array.from({ length: SIZE }, () =>
    Array<TileEntity | null>(SIZE).fill(null)
  );
  for (const t of currentTiles) {
    board[t.row][t.col] = t;
  }

  const nextTiles: TileEntity[] = [];
  const ghosts: MergingGhost[] = [];
  let moved = false;
  let totalGained = 0;

  for (let i = 0; i < SIZE; i++) {
    const line: TileEntity[] = [];
    for (let j = 0; j < SIZE; j++) {
      const { row, col } = coordForLinePos(dir, i, j);
      const cell = board[row][col];
      if (cell) line.push(cell);
    }

    let idx = 0;
    let writePos = 0;
    while (idx < line.length) {
      const target = coordForLinePos(dir, i, writePos);
      const first = line[idx];
      const second = idx + 1 < line.length ? line[idx + 1] : null;

      if (second && first.value === second.value) {
        moved = true;
        const mergedVal = first.value * 2;
        totalGained += mergedVal;
        ghosts.push(
          {
            id: first.id,
            value: first.value,
            fromRow: first.row,
            fromCol: first.col,
            toRow: target.row,
            toCol: target.col,
          },
          {
            id: second.id,
            value: second.value,
            fromRow: second.row,
            fromCol: second.col,
            toRow: target.row,
            toCol: target.col,
          }
        );
        nextTiles.push({
          id: nextTileUid++,
          value: mergedVal,
          row: target.row,
          col: target.col,
          isMerged: true,
        });
        idx += 2;
        writePos += 1;
      } else {
        if (first.row !== target.row || first.col !== target.col) {
          moved = true;
        }
        nextTiles.push({
          id: first.id,
          value: first.value,
          row: target.row,
          col: target.col,
        });
        idx += 1;
        writePos += 1;
      }
    }
  }

  if (!moved) {
    return { nextTiles: currentTiles, ghosts: [], moved: false, gained: 0 };
  }

  // Spawn 1 new random tile in an empty slot
  const occupied = new Set(nextTiles.map((t) => `${t.row},${t.col}`));
  const empty: { r: number; c: number }[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!occupied.has(`${r},${c}`)) empty.push({ r, c });
    }
  }
  if (empty.length > 0) {
    const pick = empty[Math.floor(Math.random() * empty.length)];
    nextTiles.push({
      id: nextTileUid++,
      value: Math.random() < 0.9 ? 2 : 4,
      row: pick.r,
      col: pick.c,
      isNew: true,
    });
  }

  return { nextTiles, ghosts, moved: true, gained: totalGained };
}

function canMoveGrid(grid: number[][]): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const val = grid[r][c];
      if (val === 0) return true;
      if (r + 1 < SIZE && grid[r + 1][c] === val) return true;
      if (c + 1 < SIZE && grid[r][c + 1] === val) return true;
    }
  }
  return false;
}

function has2048Tile(grid: number[][]): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] >= 2048) return true;
    }
  }
  return false;
}

function loadBest2048(): number {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function loadSaved2048(): Saved2048State | null {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Saved2048State;
    if (
      Array.isArray(parsed.grid) &&
      parsed.grid.length === SIZE &&
      typeof parsed.score === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getTileStyle(val: number): {
  bg: string;
  border: string;
  text: string;
  fontSize: string;
} {
  switch (val) {
    case 2:
      return {
        bg: '#F8FAFC',
        border: '#CBD5E1',
        text: '#0F172A',
        fontSize: 'text-3xl',
      };
    case 4:
      return {
        bg: '#E0F2FE',
        border: '#7DD3FC',
        text: '#0C4A6E',
        fontSize: 'text-3xl',
      };
    case 8:
      return {
        bg: '#FDE68A',
        border: '#F59E0B',
        text: '#78350F',
        fontSize: 'text-3xl',
      };
    case 16:
      return {
        bg: '#FDBA74',
        border: '#EA580C',
        text: '#431407',
        fontSize: 'text-3xl',
      };
    case 32:
      return {
        bg: '#FB7185',
        border: '#E11D48',
        text: '#FFFFFF',
        fontSize: 'text-3xl',
      };
    case 64:
      return {
        bg: '#F43F5E',
        border: '#BE123C',
        text: '#FFFFFF',
        fontSize: 'text-3xl',
      };
    case 128:
      return {
        bg: '#34D399',
        border: '#059669',
        text: '#022C22',
        fontSize: 'text-2xl',
      };
    case 256:
      return {
        bg: '#38BDF8',
        border: '#0284C7',
        text: '#082F49',
        fontSize: 'text-2xl',
      };
    case 512:
      return {
        bg: '#A78BFA',
        border: '#7C3AED',
        text: '#FFFFFF',
        fontSize: 'text-2xl',
      };
    case 1024:
      return {
        bg: '#818CF8',
        border: '#4F46E5',
        text: '#FFFFFF',
        fontSize: 'text-xl',
      };
    default:
      return {
        bg: '#FBBF24',
        border: '#D97706',
        text: '#451A03',
        fontSize: val >= 10000 ? 'text-lg' : 'text-xl',
      };
  }
}

function computeMaxTile(grid: number[][]): number {
  let m = 0;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] > m) m = grid[r][c];
    }
  }
  return m;
}

export function Game2048({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom = null,
  clientId = null,
  serverOffsetMs = 0,
  onSendProgress,
  onLeaveRoom,
  onRestartRoom,
}: Game2048Props) {
  const isOnline = Boolean(onlineRoom && onlineRoom.game2048);
  const g2048Room = onlineRoom?.game2048 ?? null;

  const initialSaved = useRef<Saved2048State | null>(
    isOnline ? null : loadSaved2048()
  );
  const [tiles, setTiles] = useState<TileEntity[]>(() =>
    isOnline && g2048Room
      ? gridToTiles(createSeeded2048Grid(g2048Room.seed))
      : initialSaved.current?.grid
      ? gridToTiles(initialSaved.current.grid)
      : createInitialTiles()
  );
  const [mergingGhosts, setMergingGhosts] = useState<MergingGhost[]>([]);
  const [ghostsLanded, setGhostsLanded] = useState(false);
  const [ghostBatchId, setGhostBatchId] = useState(0);
  const [score, setScore] = useState<number>(() =>
    isOnline ? 0 : initialSaved.current?.score ?? 0
  );
  const [bestScore, setBestScore] = useState<number>(() => loadBest2048());
  const [wonAcknowledged, setWonAcknowledged] = useState<boolean>(() =>
    isOnline ? false : initialSaved.current?.wonAcknowledged ?? false
  );
  const [prevSnapshot, setPrevSnapshot] = useState<{
    tiles: TileEntity[];
    score: number;
  } | null>(null);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [onlineMsLeft, setOnlineMsLeft] = useState<number>(0);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState<boolean>(false);

  const swipeStartRef = useRef<{ x: number; y: number; active: boolean } | null>(
    null
  );
  const animTimerRef = useRef<number | null>(null);
  const ghostRaf1Ref = useRef<number | null>(null);
  const ghostRaf2Ref = useRef<number | null>(null);
  const onlineSeedRef = useRef<number | null>(
    isOnline && g2048Room ? g2048Room.seed : null
  );

  const grid = useMemo(() => tilesToGrid(tiles), [tiles]);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const clearAnimHelpers = useCallback(() => {
    if (animTimerRef.current) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    if (ghostRaf1Ref.current) {
      window.cancelAnimationFrame(ghostRaf1Ref.current);
      ghostRaf1Ref.current = null;
    }
    if (ghostRaf2Ref.current) {
      window.cancelAnimationFrame(ghostRaf2Ref.current);
      ghostRaf2Ref.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isOnline || !g2048Room) return;
    if (onlineSeedRef.current !== g2048Room.seed) {
      onlineSeedRef.current = g2048Room.seed;
      clearAnimHelpers();
      const startGrid = createSeeded2048Grid(g2048Room.seed);
      setTiles(gridToTiles(startGrid));
      setMergingGhosts([]);
      setScore(0);
      setPrevSnapshot(null);
      setWonAcknowledged(false);
      setGameOver(false);
    }
  }, [isOnline, g2048Room, clearAnimHelpers]);

  useEffect(() => {
    if (!isOnline || !g2048Room?.deadline) {
      setOnlineMsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(
        0,
        g2048Room.deadline! - (Date.now() + serverOffsetMs)
      );
      setOnlineMsLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isOnline, g2048Room, serverOffsetMs]);

  useEffect(() => {
    setGameOver(!canMoveGrid(grid));
  }, [grid]);

  useEffect(() => {
    if (isOnline) return;
    try {
      window.localStorage.setItem(
        STATE_KEY,
        JSON.stringify({ grid, score, wonAcknowledged })
      );
    } catch {
      // ignore
    }
  }, [isOnline, grid, score, wonAcknowledged]);

  useEffect(() => {
    return () => clearAnimHelpers();
  }, [clearAnimHelpers]);

  const showWinModal = !isOnline && !wonAcknowledged && has2048Tile(grid);

  const applyMove = useCallback(
    (dir: Direction) => {
      if (gameOver || showWinModal) return;
      if (isOnline && g2048Room?.phase !== 'PLAYING') return;

      const { nextTiles, ghosts, moved, gained } = slideTilesWithTracking(
        tiles,
        dir
      );
      if (!moved) return;

      clearAnimHelpers();
      setPrevSnapshot({ tiles: cloneTiles(tiles), score });

      const nextGrid = tilesToGrid(nextTiles);
      const nextScore = score + gained;
      const stuck = !canMoveGrid(nextGrid);

      setTiles(nextTiles);
      setScore(nextScore);

      if (ghosts.length > 0) {
        setMergingGhosts(ghosts);
        setGhostsLanded(false);
        setGhostBatchId((b) => b + 1);
        ghostRaf1Ref.current = window.requestAnimationFrame(() => {
          ghostRaf2Ref.current = window.requestAnimationFrame(() => {
            setGhostsLanded(true);
          });
        });
      } else {
        setMergingGhosts([]);
      }

      animTimerRef.current = window.setTimeout(() => {
        setMergingGhosts([]);
        setTiles((cur) =>
          cur.map((t) =>
            t.isNew || t.isMerged
              ? { id: t.id, value: t.value, row: t.row, col: t.col }
              : t
          )
        );
      }, 240);

      if (!isOnline && nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          window.localStorage.setItem(BEST_KEY, String(nextScore));
        } catch {
          // ignore
        }
      }

      if (isOnline) {
        onSendProgress?.(nextScore, computeMaxTile(nextGrid), stuck);
      }

      if (gained >= 32) {
        soundFX.playClear(1, 2);
      } else if (gained > 0) {
        soundFX.playPlace();
      } else {
        soundFX.playPickup();
      }

      if (stuck) {
        soundFX.playGameOver();
      }
    },
    [
      tiles,
      score,
      bestScore,
      gameOver,
      showWinModal,
      isOnline,
      g2048Room?.phase,
      onSendProgress,
      clearAnimHelpers,
    ]
  );

  const handleRestart = () => {
    if (isOnline) {
      if (myPlayer?.isHost) onRestartRoom?.();
      return;
    }
    clearAnimHelpers();
    setMergingGhosts([]);
    setTiles(createInitialTiles());
    setScore(0);
    setPrevSnapshot(null);
    setWonAcknowledged(false);
    setGameOver(false);
    soundFX.playPickup();
  };

  const handleUndo = () => {
    if (isOnline || !prevSnapshot) return;
    clearAnimHelpers();
    setMergingGhosts([]);
    setTiles(prevSnapshot.tiles);
    setScore(prevSnapshot.score);
    setPrevSnapshot(null);
    setGameOver(false);
    soundFX.playPickup();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        applyMove('LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        applyMove('RIGHT');
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        applyMove('UP');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        applyMove('DOWN');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyMove]);

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6 select-none">
      <div className="w-full max-w-[440px] flex-1 flex flex-col justify-between gap-3">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_0_rgba(19,28,51,0.55)] truncate">
                {isOnline ? onlineRoom!.name : t.game2048Title}
              </h1>
              <p className="text-[11px] font-bold text-white/85 truncate">
                {isOnline ? t.game2048Title : t.game2048SwipeHint}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <button
                type="button"
                onClick={handleUndo}
                disabled={!prevSnapshot}
                aria-label={t.chessUndo}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] disabled:opacity-45 border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? t.soundToggleMute : t.soundToggleUnmute}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-700" />
              )}
            </button>
            {(!isOnline || myPlayer?.isHost) && (
              <button
                type="button"
                onClick={() => {
                  if (
                    gameOver ||
                    score === 0 ||
                    (isOnline && g2048Room?.phase === 'FINISHED')
                  ) {
                    handleRestart();
                  } else {
                    setConfirmRestartOpen(true);
                  }
                }}
                aria-label={t.restart}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            {isOnline && onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label={t.leaveRoom}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-rose-100 border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Score & Best/Timer Bar */}
        <section className="grid grid-cols-2 gap-2.5 shrink-0">
          <div className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-[0_3px_0_#131C33]">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                {t.score}
              </div>
              <div className="font-display text-2xl font-black text-[#131C33] tabular-nums leading-tight">
                {score}
              </div>
            </div>
          </div>

          <div className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-[0_3px_0_#131C33]">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                {isOnline ? t.raceTimeLeft : t.bestScore}
              </div>
              <div
                className={`font-display text-2xl font-black tabular-nums leading-tight ${
                  isOnline
                    ? Math.ceil(onlineMsLeft / 1000) <= 10
                      ? 'text-rose-600'
                      : 'text-[#0284C7]'
                    : 'text-[#D97706]'
                }`}
              >
                {isOnline
                  ? `${Math.ceil(onlineMsLeft / 1000)}s`
                  : bestScore}
              </div>
            </div>
            {isOnline ? (
              <div className="w-8 h-8 rounded-lg bg-[#06D6FA] border-2 border-[#131C33] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-[#131C33]" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-[#131C33]" />
              </div>
            )}
          </div>
        </section>

        {/* Online Live Leaderboard */}
        {isOnline && onlineRoom && g2048Room && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
            {onlineRoom.players.map((p) => {
              const prog = g2048Room.progress.find((x) => x.playerId === p.id);
              const isMe = p.id === clientId;
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 rounded-xl border-2 border-[#131C33] text-xs tabular-nums shadow-[0_2px_0_#131C33] ${
                    isMe
                      ? 'bg-[#FFF6D6] text-[#131C33]'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-bold">{p.name}</span>
                    <span className="font-black text-[#D97706]">
                      {prog?.score ?? p.score}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-700">
                    {t.maxTileLabel}: {prog?.maxTile ?? 2}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* 4x4 Interactive Swipe Board */}
        <section className="relative flex-1 min-h-0 flex items-center justify-center">
          <div
            data-no-bg-drag="true"
            onPointerDown={(e) => {
              swipeStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                active: true,
              };
            }}
            onPointerMove={(e) => {
              const start = swipeStartRef.current;
              if (!start || !start.active) return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.hypot(dx, dy) >= 24) {
                start.active = false;
                if (Math.abs(dx) > Math.abs(dy)) {
                  applyMove(dx > 0 ? 'RIGHT' : 'LEFT');
                } else {
                  applyMove(dy > 0 ? 'DOWN' : 'UP');
                }
              }
            }}
            onPointerUp={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              if (!start || !start.active) return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.hypot(dx, dy) >= 18) {
                if (Math.abs(dx) > Math.abs(dy)) {
                  applyMove(dx > 0 ? 'RIGHT' : 'LEFT');
                } else {
                  applyMove(dy > 0 ? 'DOWN' : 'UP');
                }
              }
            }}
            onPointerCancel={() => {
              swipeStartRef.current = null;
            }}
            className="relative w-[min(88vw,46dvh,390px)] sm:w-[min(90vw,400px)] aspect-square bg-[#131C33] border-[3px] border-[#0B1120] rounded-2xl p-2.5 sm:p-3 shadow-[0_6px_0_#0B1120,0_0_24px_rgba(6,214,250,0.22)] touch-none"
          >
            {/* Static 4x4 background slots + sliding tile layer */}
            <div className="relative w-full h-full [--g:8px] sm:[--g:10px]">
              <div className="grid grid-cols-4 grid-rows-4 gap-[var(--g)] w-full h-full">
                {Array.from({ length: SIZE * SIZE }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#1B2747] border border-[#263761]/80"
                  />
                ))}
              </div>

              <div className="absolute inset-0 pointer-events-none">
                {/* Merging source tiles gliding into target square */}
                {mergingGhosts.map((g) => {
                  const style = getTileStyle(g.value);
                  const r = ghostsLanded ? g.toRow : g.fromRow;
                  const c = ghostsLanded ? g.toCol : g.fromCol;
                  return (
                    <div
                      key={`ghost-${ghostBatchId}-${g.id}`}
                      className="absolute top-0 left-0 z-10 will-change-transform"
                      style={{
                        width: 'calc((100% - 3 * var(--g)) / 4)',
                        height: 'calc((100% - 3 * var(--g)) / 4)',
                        transform: `translate3d(calc(${c} * (100% + var(--g))), calc(${r} * (100% + var(--g))), 0)`,
                        transition:
                          'transform 125ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <div
                        className={`w-full h-full rounded-xl border-b-[3px] flex items-center justify-center font-display font-extrabold tabular-nums shadow-md ${style.fontSize}`}
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {g.value}
                      </div>
                    </div>
                  );
                })}

                {/* Active tiles */}
                {tiles.map((tile) => {
                  const style = getTileStyle(tile.value);
                  const animClass = tile.isMerged
                    ? 'animate-tile-merge'
                    : tile.isNew
                    ? 'animate-tile-spawn'
                    : '';
                  return (
                    <div
                      key={tile.id}
                      className={`absolute top-0 left-0 will-change-transform ${
                        tile.isMerged ? 'z-20' : 'z-10'
                      }`}
                      style={{
                        width: 'calc((100% - 3 * var(--g)) / 4)',
                        height: 'calc((100% - 3 * var(--g)) / 4)',
                        transform: `translate3d(calc(${tile.col} * (100% + var(--g))), calc(${tile.row} * (100% + var(--g))), 0)`,
                        transition:
                          'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <div
                        className={`w-full h-full rounded-xl border-b-[3px] flex items-center justify-center font-display font-extrabold tabular-nums shadow-md ${style.fontSize} ${animClass}`}
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {tile.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Online Waiting Overlay */}
            {isOnline && g2048Room?.phase === 'WAITING' && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#0B1120]/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center">
                <div className="w-full max-w-[260px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33]">
                  <div className="font-display text-lg font-extrabold text-[#131C33] mb-1">
                    {t.waitingFriend}
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
                  </div>
                </div>
              </div>
            )}

            {/* 2048 Reached Overlay (Offline) */}
            {showWinModal && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#0B1120]/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[260px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                    <Trophy className="w-6 h-6 text-[#131C33]" />
                  </div>
                  <h2 className="font-display text-3xl font-black text-[#131C33] mb-1">
                    2048!
                  </h2>
                  <p className="text-xs font-medium text-slate-700 mb-4">
                    {t.game2048WinTitle}
                  </p>
                  <div className="flex flex-col gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => setWonAcknowledged(true)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      {t.game2048KeepPlaying}
                    </button>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] font-display text-sm font-bold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      {t.playAgain}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Game Over / Online Match Finished Overlay */}
            {((!isOnline && gameOver) ||
              (isOnline && g2048Room?.phase === 'FINISHED')) && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#0B1120]/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[270px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                  {isOnline && onlineRoom && g2048Room ? (
                    <>
                      <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                        <Crown className="w-6 h-6 text-[#131C33]" />
                      </div>
                      <h2 className="font-display text-2xl font-black text-[#131C33] mb-3">
                        {t.colorMatchMatchDone}
                      </h2>
                      <div className="w-full mb-4 bg-slate-100 border-2 border-[#131C33] rounded-xl p-3 space-y-1.5 text-left">
                        {[...onlineRoom.players]
                          .sort((a, b) => b.score - a.score)
                          .map((p, idx) => {
                            const pr = g2048Room.progress.find(
                              (x) => x.playerId === p.id
                            );
                            return (
                              <div
                                key={p.id}
                                className="flex items-center justify-between text-xs tabular-nums"
                              >
                                <span className="truncate font-bold text-[#131C33]">
                                  {idx + 1}. {p.name} ({pr?.maxTile ?? 2})
                                </span>
                                <span className="font-black text-[#D97706]">
                                  {p.score}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                      {myPlayer?.isHost ? (
                        <button
                          type="button"
                          onClick={handleRestart}
                          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                        >
                          {t.restartForAll}
                        </button>
                      ) : (
                        <div className="text-xs font-semibold text-slate-700">
                          {t.waitingForHost}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-1">
                        {t.noMovesLeft}
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-black text-[#131C33] mb-3">
                        {t.gameOver}
                      </h2>
                      <div className="w-full bg-[#FFF6D6] border-2 border-[#131C33] rounded-xl px-6 py-3 mb-4">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">{t.score}</div>
                        <div className="font-display text-2xl font-black text-[#131C33] tabular-nums">
                          {score}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                      >
                        {t.playAgain}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Compact Thumb D-Pad for quick one-handed taps */}
        <section className="flex items-center justify-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => applyMove('LEFT')}
            aria-label="Move Left"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('UP')}
            aria-label="Move Up"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('DOWN')}
            aria-label="Move Down"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('RIGHT')}
            aria-label="Move Right"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={confirmRestartOpen}
        title={t.restartConfirmTitle}
        description={t.restartConfirmDesc}
        confirmLabel={t.confirmYes}
        cancelLabel={t.confirmNo}
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={() => {
          setConfirmRestartOpen(false);
          handleRestart();
        }}
      />
    </div>
  );
}
