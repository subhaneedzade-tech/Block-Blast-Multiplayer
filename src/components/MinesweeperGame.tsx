import {
  ArrowLeft,
  Bomb,
  Clock,
  Crown,
  Flag,
  LogOut,
  Pickaxe,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import {
  MINE_COUNT,
  MINE_GRID_SIZE,
  countAdjacentMines,
  generateMinesweeperMines,
} from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface MinesweeperGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  serverOffsetMs?: number;
  onSendProgress?: (revealed: number, status: 'PLAYING' | 'WON' | 'LOST') => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

const TOTAL_SAFE_CELLS = MINE_GRID_SIZE * MINE_GRID_SIZE - MINE_COUNT;
const BEST_TIME_KEY = 'blok_blast_mines_best_time_v1';

function loadBestTime(): number | null {
  try {
    const raw = window.localStorage.getItem(BEST_TIME_KEY);
    const val = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function createEmptyGrid<T>(val: T): T[][] {
  return Array.from({ length: MINE_GRID_SIZE }, () =>
    Array(MINE_GRID_SIZE).fill(val)
  );
}

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-violet-400',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-pink-400',
  8: 'text-slate-200',
};

export function MinesweeperGame({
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
}: MinesweeperGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.minesweeper);
  const msRoom = onlineRoom?.minesweeper ?? null;

  const [mines, setMines] = useState<boolean[][] | null>(null);
  const [revealed, setRevealed] = useState<boolean[][]>(() =>
    createEmptyGrid(false)
  );
  const [flagged, setFlagged] = useState<boolean[][]>(() =>
    createEmptyGrid(false)
  );
  const [tool, setTool] = useState<'dig' | 'flag'>('dig');
  const [status, setStatus] = useState<'PLAYING' | 'WON' | 'LOST'>('PLAYING');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bestTime, setBestTime] = useState<number | null>(() => loadBestTime());
  const [onlineMsLeft, setOnlineMsLeft] = useState(0);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  const onlineSeedRef = useRef<number | null>(null);

  const floodReveal = useCallback(
    (
      mineGrid: boolean[][],
      prevRevealed: boolean[][],
      flagGrid: boolean[][],
      startR: number,
      startC: number
    ): { nextRevealed: boolean[][]; revealedCount: number } => {
      const next = prevRevealed.map((row) => [...row]);
      const queue: [number, number][] = [[startR, startC]];
      while (queue.length > 0) {
        const [r, c] = queue.shift()!;
        if (r < 0 || r >= MINE_GRID_SIZE || c < 0 || c >= MINE_GRID_SIZE) continue;
        if (next[r][c] || flagGrid[r][c] || mineGrid[r][c]) continue;
        next[r][c] = true;
        if (countAdjacentMines(mineGrid, r, c) === 0) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr !== 0 || dc !== 0) queue.push([r + dr, c + dc]);
            }
          }
        }
      }
      let count = 0;
      for (let r = 0; r < MINE_GRID_SIZE; r++) {
        for (let c = 0; c < MINE_GRID_SIZE; c++) {
          if (next[r][c] && !mineGrid[r][c]) count += 1;
        }
      }
      return { nextRevealed: next, revealedCount: count };
    },
    []
  );

  const initOnlineBoard = useCallback(
    (seed: number, startRow: number, startCol: number) => {
      const m = generateMinesweeperMines(seed, startRow, startCol);
      const emptyRev = createEmptyGrid(false);
      const emptyFlags = createEmptyGrid(false);
      const { nextRevealed, revealedCount } = floodReveal(
        m,
        emptyRev,
        emptyFlags,
        startRow,
        startCol
      );
      setMines(m);
      setRevealed(nextRevealed);
      setFlagged(emptyFlags);
      setStatus('PLAYING');
      setTool('dig');
      onSendProgress?.(revealedCount, 'PLAYING');
    },
    [floodReveal, onSendProgress]
  );

  // Sync online board whenever seed changes
  useEffect(() => {
    if (!isOnline || !msRoom) return;
    if (msRoom.phase === 'PLAYING' && onlineSeedRef.current !== msRoom.seed) {
      onlineSeedRef.current = msRoom.seed;
      initOnlineBoard(msRoom.seed, msRoom.startRow, msRoom.startCol);
    } else if (msRoom.phase === 'WAITING') {
      onlineSeedRef.current = null;
      setMines(null);
      setRevealed(createEmptyGrid(false));
      setFlagged(createEmptyGrid(false));
      setStatus('PLAYING');
    }
  }, [isOnline, msRoom, initOnlineBoard]);

  // Solo elapsed timer
  useEffect(() => {
    if (isOnline || !startedAt || status !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [isOnline, startedAt, status]);

  // Online countdown timer
  useEffect(() => {
    if (!isOnline || !msRoom?.deadline) {
      setOnlineMsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, msRoom.deadline! - (Date.now() + serverOffsetMs));
      setOnlineMsLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isOnline, msRoom, serverOffsetMs]);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const revealedCount = useMemo(() => {
    let count = 0;
    for (let r = 0; r < MINE_GRID_SIZE; r++) {
      for (let c = 0; c < MINE_GRID_SIZE; c++) {
        if (revealed[r][c] && !(mines && mines[r][c])) count += 1;
      }
    }
    return count;
  }, [revealed, mines]);

  const flagCount = useMemo(() => {
    let count = 0;
    for (let r = 0; r < MINE_GRID_SIZE; r++) {
      for (let c = 0; c < MINE_GRID_SIZE; c++) {
        if (flagged[r][c]) count += 1;
      }
    }
    return count;
  }, [flagged]);

  const handleRestartSolo = () => {
    setMines(null);
    setRevealed(createEmptyGrid(false));
    setFlagged(createEmptyGrid(false));
    setStatus('PLAYING');
    setStartedAt(null);
    setElapsedSec(0);
    setTool('dig');
    soundFX.playPickup();
  };

  const revealSquare = (r: number, c: number) => {
    if (status !== 'PLAYING') return;
    if (isOnline && msRoom?.phase !== 'PLAYING') return;
    if (flagged[r][c]) return;

    // Chord reveal if tapping an already revealed number whose neighboring flags == count
    if (revealed[r][c] && mines) {
      const adj = countAdjacentMines(mines, r, c);
      if (adj === 0) return;
      let adjFlags = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < MINE_GRID_SIZE &&
            nc >= 0 &&
            nc < MINE_GRID_SIZE &&
            flagged[nr][nc]
          ) {
            adjFlags += 1;
          }
        }
      }
      if (adjFlags !== adj) return;

      let workingRev = revealed.map((row) => [...row]);
      let hitMine = false;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr < 0 ||
            nr >= MINE_GRID_SIZE ||
            nc < 0 ||
            nc >= MINE_GRID_SIZE ||
            flagged[nr][nc] ||
            workingRev[nr][nc]
          ) {
            continue;
          }
          if (mines[nr][nc]) {
            hitMine = true;
            workingRev[nr][nc] = true;
          } else {
            workingRev = floodReveal(
              mines,
              workingRev,
              flagged,
              nr,
              nc
            ).nextRevealed;
          }
        }
      }

      if (hitMine) {
        setRevealed(workingRev);
        setStatus('LOST');
        soundFX.playGameOver();
        if (isOnline) onSendProgress?.(revealedCount, 'LOST');
        return;
      }

      let count = 0;
      for (let rr = 0; rr < MINE_GRID_SIZE; rr++) {
        for (let cc = 0; cc < MINE_GRID_SIZE; cc++) {
          if (workingRev[rr][cc] && !mines[rr][cc]) count += 1;
        }
      }
      setRevealed(workingRev);
      if (count >= TOTAL_SAFE_CELLS) {
        setStatus('WON');
        soundFX.playClear(2, 3);
        if (isOnline) {
          onSendProgress?.(count, 'WON');
        } else if (startedAt) {
          const sec = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
          setElapsedSec(sec);
          if (!bestTime || sec < bestTime) {
            setBestTime(sec);
            try {
              window.localStorage.setItem(BEST_TIME_KEY, String(sec));
            } catch {
              // ignore
            }
          }
        }
      } else {
        soundFX.playPickup();
        if (isOnline) onSendProgress?.(count, 'PLAYING');
      }
      return;
    }

    if (revealed[r][c]) return;

    let activeMines = mines;
    if (!activeMines) {
      activeMines = generateMinesweeperMines(
        Math.floor(Math.random() * 1_000_000) + 1,
        r,
        c
      );
      setMines(activeMines);
      setStartedAt(Date.now());
    }

    if (activeMines[r][c]) {
      const nextRev = revealed.map((row) => [...row]);
      nextRev[r][c] = true;
      setRevealed(nextRev);
      setStatus('LOST');
      soundFX.playGameOver();
      if (isOnline) onSendProgress?.(revealedCount, 'LOST');
      return;
    }

    const { nextRevealed, revealedCount: nextCount } = floodReveal(
      activeMines,
      revealed,
      flagged,
      r,
      c
    );
    setRevealed(nextRevealed);

    if (nextCount >= TOTAL_SAFE_CELLS) {
      setStatus('WON');
      soundFX.playClear(2, 3);
      if (isOnline) {
        onSendProgress?.(nextCount, 'WON');
      } else if (startedAt) {
        const sec = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
        setElapsedSec(sec);
        if (!bestTime || sec < bestTime) {
          setBestTime(sec);
          try {
            window.localStorage.setItem(BEST_TIME_KEY, String(sec));
          } catch {
            // ignore
          }
        }
      }
    } else {
      soundFX.playPickup();
      if (isOnline) onSendProgress?.(nextCount, 'PLAYING');
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (status !== 'PLAYING' || revealed[r][c]) return;
    if (isOnline && msRoom?.phase !== 'PLAYING') return;
    setFlagged((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = !next[r][c];
      return next;
    });
    soundFX.playPlace();
  };

  const handleCellTap = (r: number, c: number) => {
    if (tool === 'flag' && !revealed[r][c]) {
      toggleFlag(r, c);
    } else {
      revealSquare(r, c);
    }
  };

  const isRoomFinished = isOnline && msRoom?.phase === 'FINISHED';

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6 select-none">
      <div className="w-full max-w-[460px] flex-1 flex flex-col justify-between gap-2.5">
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
                {isOnline ? onlineRoom!.name : t.minesTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.minesTitle} · {revealedCount}/{TOTAL_SAFE_CELLS}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? t.soundToggleMute : t.soundToggleUnmute}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {(!isOnline || myPlayer?.isHost) && (
              <button
                type="button"
                onClick={() => {
                  if (status !== 'PLAYING' || !startedAt) {
                    if (isOnline) onRestartRoom?.();
                    else handleRestartSolo();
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

        {/* HUD Bar */}
        <section className="grid grid-cols-3 gap-2 shrink-0">
          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-xl px-3 py-2 flex items-center justify-between">
            <Bomb className="w-4 h-4 text-rose-500" />
            <span className="font-display font-black text-[#131C33] tabular-nums">
              {MINE_COUNT - flagCount}
            </span>
          </div>

          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-xl px-3 py-2 flex items-center justify-between">
            <Clock className="w-4 h-4 text-[#0284C7]" />
            <span className="font-display font-black text-[#131C33] tabular-nums">
              {isOnline ? `${Math.ceil(onlineMsLeft / 1000)}s` : `${elapsedSec}s`}
            </span>
          </div>

          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-xl px-3 py-2 flex items-center justify-between">
            <Trophy className="w-4 h-4 text-[#D97706]" />
            <span className="font-display font-black text-[#D97706] tabular-nums text-xs">
              {isOnline
                ? `${revealedCount}/${TOTAL_SAFE_CELLS}`
                : bestTime
                ? `${bestTime}s`
                : '—'}
            </span>
          </div>
        </section>

        {/* Online Live Race Strip */}
        {isOnline && msRoom && onlineRoom && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
            {onlineRoom.players.map((p) => {
              const prog = msRoom.progress.find((item) => item.playerId === p.id);
              const pct = Math.round(
                ((prog?.revealed ?? 0) / TOTAL_SAFE_CELLS) * 100
              );
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 rounded-xl border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs tabular-nums ${
                    prog?.status === 'WON'
                      ? 'bg-[#E6FCEF] text-[#131C33]'
                      : prog?.status === 'LOST'
                      ? 'bg-rose-100 text-rose-900'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-bold">{p.name}</span>
                    <span className="font-black text-[#16A34A]">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Dig / Flag Toggle */}
        <section className="flex items-center justify-center shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-1">
            <button
              type="button"
              onClick={() => setTool('dig')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tool === 'dig'
                  ? 'bg-[#06D6FA] text-[#131C33] border border-[#131C33]/30'
                  : 'text-slate-600 hover:text-[#131C33]'
              }`}
            >
              <Pickaxe className="w-3.5 h-3.5" />
              <span>{t.minesDigMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('flag')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tool === 'flag'
                  ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]/30'
                  : 'text-slate-600 hover:text-[#131C33]'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{t.minesFlagMode}</span>
            </button>
          </div>
        </section>

        {/* 8x8 Minesweeper Grid */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-[min(92vw,47dvh,400px)] aspect-square bg-[#131C33] border-[3px] border-[#0B1120] rounded-2xl p-2 shadow-[0_6px_0_#0B1120,0_0_24px_rgba(6,214,250,0.22)]">
            <div className="grid grid-cols-8 grid-rows-8 gap-1 w-full h-full">
              {Array.from({ length: MINE_GRID_SIZE }).map((_, r) =>
                Array.from({ length: MINE_GRID_SIZE }).map((__, c) => {
                  const isRev = revealed[r][c];
                  const isFlag = flagged[r][c];
                  const isMine = Boolean(mines && mines[r][c]);
                  const showMine =
                    isMine && (isRev || status === 'LOST' || isRoomFinished);
                  const adj =
                    isRev && mines && !isMine
                      ? countAdjacentMines(mines, r, c)
                      : 0;

                  return (
                    <button
                      key={`${r},${c}`}
                      type="button"
                      onClick={() => handleCellTap(r, c)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        toggleFlag(r, c);
                      }}
                      aria-label={`Mine cell ${r},${c}`}
                      className={`rounded-lg flex items-center justify-center font-display text-sm sm:text-base font-extrabold transition-colors cursor-pointer ${
                        showMine
                          ? 'bg-[#FF5A4E] border border-[#FFD4D0] text-white'
                          : isRev
                          ? 'bg-[#10182E] border border-[#1D2B4F]'
                          : 'bg-[#2B4377] hover:bg-[#365394] border border-[#4E6CB3] active:scale-95'
                      }`}
                    >
                      {showMine ? (
                        <Bomb className="w-4 h-4" />
                      ) : isRev ? (
                        adj > 0 ? (
                          <span className={NUMBER_COLORS[adj]}>{adj}</span>
                        ) : null
                      ) : isFlag ? (
                        <Flag className="w-4 h-4 text-[#FFD22E] fill-[#FFD22E]" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {/* Online Waiting Overlay */}
            {isOnline && msRoom?.phase === 'WAITING' && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#0B1120]/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center">
                <div className="w-full max-w-[260px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33]">
                  <div className="font-display text-lg font-extrabold text-[#131C33] mb-1">
                    {t.waitingFriend}
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
                  </div>
                </div>
              </div>
            )}

            {/* End Overlay (Solo or Online Finished) */}
            {((!isOnline && status !== 'PLAYING') || isRoomFinished) && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#0B1120]/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[270px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                  {status === 'WON' ||
                  (isRoomFinished && msRoom?.winnerId === clientId) ? (
                    <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                      <Crown className="w-6 h-6 text-[#131C33]" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#FF5A4E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                      <Bomb className="w-6 h-6 text-white" />
                    </div>
                  )}
                  <h2 className="font-display text-2xl sm:text-3xl font-black text-[#131C33] mb-3">
                    {isRoomFinished
                      ? msRoom?.winnerId === clientId
                        ? t.youWon
                        : msRoom?.winnerId
                        ? onlineRoom?.players.find((p) => p.id === msRoom.winnerId)
                            ?.name ?? t.gameOver
                        : t.gameOver
                      : status === 'WON'
                      ? t.minesWin
                      : t.minesBoom}
                  </h2>

                  {isOnline && onlineRoom && (
                    <div className="w-full mb-4 bg-slate-100 border-2 border-[#131C33] rounded-xl p-3 space-y-1.5 text-left">
                      {[...onlineRoom.players]
                        .sort((a, b) => b.score - a.score)
                        .map((p, idx) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs tabular-nums"
                          >
                            <span className="truncate font-bold text-[#131C33]">
                              {idx + 1}. {p.name}
                            </span>
                            <span className="font-black text-[#D97706]">
                              {p.score}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}

                  {(!isOnline || myPlayer?.isHost) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOnline) onRestartRoom?.();
                        else handleRestartSolo();
                      }}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      {isOnline ? t.restartForAll : t.playAgain}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="h-1 shrink-0" />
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
          if (isOnline) onRestartRoom?.();
          else handleRestartSolo();
        }}
      />
    </div>
  );
}
