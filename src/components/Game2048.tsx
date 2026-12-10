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

const SIZE = 4;
const BEST_KEY = 'blok_blast_2048_best_v1';
const STATE_KEY = 'blok_blast_2048_state_v1';

function createEmptyGrid(): number[][] {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function addRandomTile(grid: number[][]): { grid: number[][]; spawnedKey: string | null } {
  const empty: { r: number; c: number }[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] === 0) empty.push({ r, c });
    }
  }
  if (empty.length === 0) return { grid, spawnedKey: null };
  const pick = empty[Math.floor(Math.random() * empty.length)];
  const next = cloneGrid(grid);
  next[pick.r][pick.c] = Math.random() < 0.9 ? 2 : 4;
  return { grid: next, spawnedKey: `${pick.r},${pick.c}` };
}

function createInitialGrid(): number[][] {
  let g = createEmptyGrid();
  g = addRandomTile(g).grid;
  g = addRandomTile(g).grid;
  return g;
}

function slideLineLeft(line: number[]): {
  result: number[];
  gained: number;
  mergedIndices: number[];
} {
  const nonZero = line.filter((v) => v !== 0);
  const result: number[] = [];
  const mergedIndices: number[] = [];
  let gained = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const merged = nonZero[i] * 2;
      mergedIndices.push(result.length);
      result.push(merged);
      gained += merged;
      i += 2;
    } else {
      result.push(nonZero[i]);
      i += 1;
    }
  }

  while (result.length < SIZE) {
    result.push(0);
  }
  return { result, gained, mergedIndices };
}

function moveGrid(
  grid: number[][],
  dir: Direction
): {
  nextGrid: number[][];
  moved: boolean;
  gained: number;
  mergedKeys: Set<string>;
} {
  const nextGrid = createEmptyGrid();
  const mergedKeys = new Set<string>();
  let moved = false;
  let totalGained = 0;

  for (let i = 0; i < SIZE; i++) {
    const line: number[] = [];
    for (let j = 0; j < SIZE; j++) {
      if (dir === 'LEFT') line.push(grid[i][j]);
      else if (dir === 'RIGHT') line.push(grid[i][SIZE - 1 - j]);
      else if (dir === 'UP') line.push(grid[j][i]);
      else line.push(grid[SIZE - 1 - j][i]);
    }

    const { result, gained, mergedIndices } = slideLineLeft(line);
    totalGained += gained;

    for (let j = 0; j < SIZE; j++) {
      let r = 0;
      let c = 0;
      if (dir === 'LEFT') {
        r = i;
        c = j;
      } else if (dir === 'RIGHT') {
        r = i;
        c = SIZE - 1 - j;
      } else if (dir === 'UP') {
        r = j;
        c = i;
      } else {
        r = SIZE - 1 - j;
        c = i;
      }
      nextGrid[r][c] = result[j];
      if (nextGrid[r][c] !== grid[r][c]) {
        moved = true;
      }
      if (mergedIndices.includes(j)) {
        mergedKeys.add(`${r},${c}`);
      }
    }
  }

  return { nextGrid, moved, gained: totalGained, mergedKeys };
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
  const [grid, setGrid] = useState<number[][]>(() =>
    isOnline && g2048Room
      ? createSeeded2048Grid(g2048Room.seed)
      : initialSaved.current?.grid ?? createInitialGrid()
  );
  const [score, setScore] = useState<number>(() =>
    isOnline ? 0 : initialSaved.current?.score ?? 0
  );
  const [bestScore, setBestScore] = useState<number>(() => loadBest2048());
  const [wonAcknowledged, setWonAcknowledged] = useState<boolean>(() =>
    isOnline ? false : initialSaved.current?.wonAcknowledged ?? false
  );
  const [prevSnapshot, setPrevSnapshot] = useState<{
    grid: number[][];
    score: number;
  } | null>(null);
  const [popKeys, setPopKeys] = useState<Set<string>>(new Set());
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [onlineMsLeft, setOnlineMsLeft] = useState<number>(0);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState<boolean>(false);

  const swipeStartRef = useRef<{ x: number; y: number; active: boolean } | null>(
    null
  );
  const popTimerRef = useRef<number | null>(null);
  const onlineSeedRef = useRef<number | null>(
    isOnline && g2048Room ? g2048Room.seed : null
  );

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  useEffect(() => {
    if (!isOnline || !g2048Room) return;
    if (onlineSeedRef.current !== g2048Room.seed) {
      onlineSeedRef.current = g2048Room.seed;
      const startGrid = createSeeded2048Grid(g2048Room.seed);
      setGrid(startGrid);
      setScore(0);
      setPrevSnapshot(null);
      setWonAcknowledged(false);
      setPopKeys(new Set());
      setGameOver(false);
    }
  }, [isOnline, g2048Room]);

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
    return () => {
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const showWinModal = !isOnline && !wonAcknowledged && has2048Tile(grid);

  const applyMove = useCallback(
    (dir: Direction) => {
      if (gameOver || showWinModal) return;
      if (isOnline && g2048Room?.phase !== 'PLAYING') return;

      const { nextGrid, moved, gained, mergedKeys } = moveGrid(grid, dir);
      if (!moved) return;

      setPrevSnapshot({ grid: cloneGrid(grid), score });
      const { grid: withSpawn, spawnedKey } = addRandomTile(nextGrid);
      const nextScore = score + gained;
      const stuck = !canMoveGrid(withSpawn);

      setGrid(withSpawn);
      setScore(nextScore);

      if (!isOnline && nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          window.localStorage.setItem(BEST_KEY, String(nextScore));
        } catch {
          // ignore
        }
      }

      if (isOnline) {
        onSendProgress?.(nextScore, computeMaxTile(withSpawn), stuck);
      }

      const nextPop = new Set(mergedKeys);
      if (spawnedKey) nextPop.add(spawnedKey);
      setPopKeys(nextPop);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      popTimerRef.current = window.setTimeout(() => {
        setPopKeys(new Set());
      }, 170);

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
      grid,
      score,
      bestScore,
      gameOver,
      showWinModal,
      isOnline,
      g2048Room?.phase,
      onSendProgress,
    ]
  );

  const handleRestart = () => {
    if (isOnline) {
      if (myPlayer?.isHost) onRestartRoom?.();
      return;
    }
    setGrid(createInitialGrid());
    setScore(0);
    setPrevSnapshot(null);
    setWonAcknowledged(false);
    setPopKeys(new Set());
    setGameOver(false);
    soundFX.playPickup();
  };

  const handleUndo = () => {
    if (isOnline || !prevSnapshot) return;
    setGrid(prevSnapshot.grid);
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
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                {isOnline ? onlineRoom!.name : t.game2048Title}
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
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
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] disabled:opacity-35 border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? t.soundToggleMute : t.soundToggleUnmute}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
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
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            {isOnline && onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label={t.leaveRoom}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-rose-500/20 border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Score & Best/Timer Bar */}
        <section className="grid grid-cols-2 gap-2.5 shrink-0">
          <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-slate-400">
                {t.score}
              </div>
              <div className="font-display text-2xl font-bold text-white tabular-nums leading-tight">
                {score}
              </div>
            </div>
          </div>

          <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-medium text-slate-400">
                {isOnline ? t.raceTimeLeft : t.bestScore}
              </div>
              <div
                className={`font-display text-2xl font-bold tabular-nums leading-tight ${
                  isOnline
                    ? Math.ceil(onlineMsLeft / 1000) <= 10
                      ? 'text-rose-400'
                      : 'text-sky-300'
                    : 'text-amber-400'
                }`}
              >
                {isOnline
                  ? `${Math.ceil(onlineMsLeft / 1000)}s`
                  : bestScore}
              </div>
            </div>
            {isOnline ? (
              <Clock className="w-5 h-5 text-sky-400/80 shrink-0" />
            ) : (
              <Trophy className="w-5 h-5 text-amber-400/75 shrink-0" />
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
                  className={`px-2.5 py-1.5 rounded-xl border text-xs tabular-nums ${
                    isMe
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-[#161F33]/85 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="font-bold text-amber-400">
                      {prog?.score ?? p.score}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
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
            className="relative w-[min(88vw,46dvh,390px)] sm:w-[min(90vw,400px)] aspect-square bg-[#161F33] border border-slate-700/80 rounded-2xl p-2.5 sm:p-3 shadow-2xl touch-none"
          >
            <div className="grid grid-cols-4 grid-rows-4 gap-2 sm:gap-2.5 w-full h-full">
              {grid.map((rowArr, r) =>
                rowArr.map((val, c) => {
                  const key = `${r},${c}`;
                  if (val === 0) {
                    return (
                      <div
                        key={key}
                        className="rounded-xl bg-[#0D1321] border border-slate-800/70"
                      />
                    );
                  }
                  const style = getTileStyle(val);
                  const shouldPop = popKeys.has(key);
                  return (
                    <div
                      key={key}
                      className={`rounded-xl border-b-[3px] flex items-center justify-center font-display font-extrabold tabular-nums shadow-md ${
                        style.fontSize
                      } ${shouldPop ? 'animate-tile-place' : ''}`}
                      style={{
                        backgroundColor: style.bg,
                        borderColor: style.border,
                        color: style.text,
                      }}
                    >
                      {val}
                    </div>
                  );
                })
              )}
            </div>

            {/* Online Waiting Overlay */}
            {isOnline && g2048Room?.phase === 'WAITING' && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center">
                <div className="font-display text-lg font-bold text-white mb-1">
                  {t.waitingFriend}
                </div>
                <div className="text-xs text-slate-400">
                  {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
                </div>
              </div>
            )}

            {/* 2048 Reached Overlay (Offline) */}
            {showWinModal && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <Trophy className="w-10 h-10 text-amber-400 mb-2" />
                <h2 className="font-display text-3xl font-extrabold text-white mb-1">
                  2048!
                </h2>
                <p className="text-xs text-slate-300 mb-5">
                  {t.game2048WinTitle}
                </p>
                <div className="flex flex-col gap-2.5 w-full max-w-[210px]">
                  <button
                    type="button"
                    onClick={() => setWonAcknowledged(true)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 font-display text-sm font-bold text-slate-950 cursor-pointer"
                  >
                    {t.game2048KeepPlaying}
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161F33] hover:bg-[#1E2A45] border border-slate-700 font-display text-sm font-semibold text-white cursor-pointer"
                  >
                    {t.playAgain}
                  </button>
                </div>
              </div>
            )}

            {/* Game Over / Online Match Finished Overlay */}
            {((!isOnline && gameOver) ||
              (isOnline && g2048Room?.phase === 'FINISHED')) && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                {isOnline && onlineRoom && g2048Room ? (
                  <>
                    <Crown className="w-10 h-10 text-amber-400 mb-2" />
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-3">
                      {t.colorMatchMatchDone}
                    </h2>
                    <div className="w-full max-w-[260px] mb-4 bg-[#161F33] border border-slate-700 rounded-xl p-3 space-y-1.5 text-left">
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
                              <span className="truncate text-slate-200">
                                {idx + 1}. {p.name} ({pr?.maxTile ?? 2})
                              </span>
                              <span className="font-bold text-amber-400">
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
                        className="w-full max-w-[200px] min-h-[46px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 font-display text-sm font-bold text-slate-950 cursor-pointer"
                      >
                        {t.restartForAll}
                      </button>
                    ) : (
                      <div className="text-xs text-slate-400">
                        {t.waitingForHost}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-xs text-slate-400 mb-1">
                      {t.noMovesLeft}
                    </div>
                    <h2 className="font-display text-3xl font-extrabold text-white mb-4">
                      {t.gameOver}
                    </h2>
                    <div className="bg-[#161F33] border border-slate-700 rounded-xl px-6 py-3 mb-5">
                      <div className="text-[11px] text-slate-400">{t.score}</div>
                      <div className="font-display text-2xl font-bold text-amber-400 tabular-nums">
                        {score}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="w-full max-w-[200px] min-h-[46px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 font-display text-sm font-bold text-slate-950 cursor-pointer"
                    >
                      {t.playAgain}
                    </button>
                  </>
                )}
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
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#161F33]/95 hover:bg-[#1E2A45] active:scale-95 border border-slate-700/70 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('UP')}
            aria-label="Move Up"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#161F33]/95 hover:bg-[#1E2A45] active:scale-95 border border-slate-700/70 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('DOWN')}
            aria-label="Move Down"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#161F33]/95 hover:bg-[#1E2A45] active:scale-95 border border-slate-700/70 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => applyMove('RIGHT')}
            aria-label="Move Right"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#161F33]/95 hover:bg-[#1E2A45] active:scale-95 border border-slate-700/70 flex items-center justify-center text-slate-200 cursor-pointer"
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
