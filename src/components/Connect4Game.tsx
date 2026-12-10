import {
  ArrowLeft,
  Bot,
  Crown,
  Eye,
  Home,
  LogOut,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import {
  C4_COLS,
  C4_ROWS,
  type Connect4State,
  applyConnect4Move,
  chooseConnect4BotMove,
  createConnect4State,
  findConnect4DropRow,
} from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface Connect4GameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onMainMenu?: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendOnlineMove?: (col: number) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

export function Connect4Game({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onMainMenu,
  onlineRoom = null,
  clientId = null,
  onSendOnlineMove,
  onLeaveRoom,
  onRestartRoom,
}: Connect4GameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.connect4);

  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [localState, setLocalState] = useState<Connect4State>(() =>
    createConnect4State()
  );
  const [showEndModal, setShowEndModal] = useState(false);
  const [inspectingBoard, setInspectingBoard] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const botTimerRef = useRef<number | null>(null);

  const clearBotTimer = useCallback(() => {
    if (botTimerRef.current) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearBotTimer();
  }, [clearBotTimer]);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const myColor: 'R' | 'Y' | null = useMemo(() => {
    if (!isOnline || !onlineRoom?.connect4 || !clientId) return null;
    if (onlineRoom.connect4.redPlayerId === clientId) return 'R';
    if (onlineRoom.connect4.yellowPlayerId === clientId) return 'Y';
    return null;
  }, [isOnline, onlineRoom, clientId]);

  const waitingForOpponent = isOnline && (onlineRoom?.players.length ?? 0) < 2;
  const state = isOnline ? onlineRoom!.connect4!.state : localState;
  const isTerminal = state.winner !== null;

  useEffect(() => {
    if (!isTerminal) {
      setShowEndModal(false);
      setInspectingBoard(false);
      return;
    }
    const id = window.setTimeout(() => setShowEndModal(true), 650);
    return () => window.clearTimeout(id);
  }, [isTerminal]);

  const applyLocalDrop = useCallback((col: number) => {
    setLocalState((prev) => {
      const next = applyConnect4Move(prev, col);
      if (!next) return prev;
      if (next.winner === 'R' || next.winner === 'Y') {
        soundFX.playClear(2, 2);
      } else if (next.winner === 'DRAW') {
        soundFX.playPlace();
      } else {
        soundFX.playPlace();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (isOnline || mode !== 'bot' || state.turn !== 'Y' || isTerminal) return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const col = chooseConnect4BotMove(state);
      if (col !== null) {
        applyLocalDrop(col);
      }
    }, 380);
    return () => clearBotTimer();
  }, [isOnline, mode, state, isTerminal, clearBotTimer, applyLocalDrop]);

  const handleColumnTap = (col: number) => {
    if (isTerminal || findConnect4DropRow(state.board, col) === -1) return;
    if (isOnline) {
      if (waitingForOpponent || !myColor || state.turn !== myColor) return;
      soundFX.playPickup();
      onSendOnlineMove?.(col);
      return;
    }
    if (mode === 'bot' && state.turn === 'Y') return;
    applyLocalDrop(col);
  };

  const handleRestart = (nextMode: 'bot' | 'local' = mode) => {
    if (isOnline) {
      if (myPlayer?.isHost) onRestartRoom?.();
      return;
    }
    clearBotTimer();
    setMode(nextMode);
    setLocalState(createConnect4State());
    setShowEndModal(false);
    setInspectingBoard(false);
    soundFX.playPickup();
  };

  const hasDiscs = state.lastDrop !== null;
  const winCellSet = useMemo(() => {
    const set = new Set<string>();
    if (state.winCells) {
      for (const c of state.winCells) set.add(`${c.row},${c.col}`);
    }
    return set;
  }, [state.winCells]);

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6 select-none">
      <div className="w-full max-w-[460px] flex-1 flex flex-col justify-between gap-3">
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
                {isOnline ? onlineRoom!.name : t.c4Title}
              </h1>
              {isOnline && (
                <div className="text-[11px] text-slate-400 truncate">
                  {t.c4Title} · {myColor === 'R' ? t.c4Red : t.c4Gold}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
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
                  if (isTerminal || !hasDiscs) handleRestart();
                  else setConfirmRestartOpen(true);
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

        {/* Mode / Online Players */}
        {!isOnline ? (
          <section className="flex items-center justify-between gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-[#161F33]/95 border border-slate-800 gap-1">
              <button
                type="button"
                onClick={() => handleRestart('bot')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'bot'
                    ? 'bg-slate-100 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>{t.chessVsBot}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestart('local')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'local'
                    ? 'bg-slate-100 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t.chessLocal2P}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className={`w-3.5 h-3.5 rounded-full ${
                  state.turn === 'R'
                    ? 'bg-rose-500 ring-2 ring-rose-300/60'
                    : 'bg-amber-400 ring-2 ring-amber-200/60'
                }`}
              />
              <span className="text-slate-200">
                {state.turn === 'R' ? t.c4Red : t.c4Gold}
              </span>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-2 gap-2 shrink-0">
            {onlineRoom!.players.map((p) => {
              const color =
                p.id === onlineRoom!.connect4!.redPlayerId ? 'R' : 'Y';
              const isTurn = !isTerminal && state.turn === color && !waitingForOpponent;
              return (
                <div
                  key={p.id}
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs tabular-nums ${
                    isTurn
                      ? 'bg-emerald-500/15 border-emerald-400/70 text-white'
                      : 'bg-[#161F33]/90 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${
                        color === 'R' ? 'bg-rose-500' : 'bg-amber-400'
                      }`}
                    />
                    <span className="truncate font-semibold">{p.name}</span>
                  </div>
                  <span className="font-display font-bold text-emerald-400">
                    {p.score}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {/* Turn Status Banner */}
        <section className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2 text-center shrink-0">
          <div className="text-xs font-bold">
            {waitingForOpponent ? (
              <span className="text-amber-300">{t.chessOpponentWaiting}</span>
            ) : state.winner === 'R' ? (
              <span className="text-rose-400">{t.c4RedWins}</span>
            ) : state.winner === 'Y' ? (
              <span className="text-amber-400">{t.c4GoldWins}</span>
            ) : state.winner === 'DRAW' ? (
              <span className="text-slate-200">{t.chessDraw}</span>
            ) : isOnline ? (
              <span
                className={
                  state.turn === myColor ? 'text-emerald-400' : 'text-slate-300'
                }
              >
                {state.turn === myColor
                  ? t.yourTurn
                  : `${state.turn === 'R' ? t.c4Red : t.c4Gold}`}
              </span>
            ) : (
              <span className={state.turn === 'R' ? 'text-rose-400' : 'text-amber-400'}>
                {state.turn === 'R' ? t.c4Red : t.c4Gold}
              </span>
            )}
          </div>
        </section>

        {/* 7x6 Connect Four Board */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-full max-w-[400px] aspect-[7/6] bg-[#1D3564] border-2 border-[#335391] rounded-3xl p-2.5 sm:p-3 shadow-2xl">
            <div className="grid grid-cols-7 grid-rows-6 gap-1.5 sm:gap-2 w-full h-full">
              {Array.from({ length: C4_ROWS }).map((_, r) =>
                Array.from({ length: C4_COLS }).map((__, c) => {
                  const val = state.board[r][c];
                  const isWin = winCellSet.has(`${r},${c}`);
                  const isLast =
                    state.lastDrop?.row === r && state.lastDrop?.col === c;
                  const canDrop =
                    !isTerminal &&
                    !waitingForOpponent &&
                    (!isOnline || state.turn === myColor) &&
                    findConnect4DropRow(state.board, c) !== -1;

                  return (
                    <button
                      key={`${r},${c}`}
                      type="button"
                      disabled={!canDrop}
                      onClick={() => handleColumnTap(c)}
                      aria-label={`Column ${c + 1}`}
                      className={`relative rounded-full bg-[#0B1221] border border-[#2B467C]/70 shadow-inner flex items-center justify-center transition-transform ${
                        canDrop ? 'cursor-pointer hover:border-sky-300/60' : 'cursor-default'
                      }`}
                    >
                      {val && (
                        <div
                          className={`w-[88%] h-[88%] rounded-full border-b-[3px] shadow-md ${
                            isLast ? 'animate-piece-pop' : ''
                          } ${
                            val === 'R'
                              ? 'bg-gradient-to-b from-rose-400 to-rose-600 border-rose-800'
                              : 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-700'
                          } ${isWin ? 'ring-3 ring-white animate-match-bounce' : ''}`}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {isTerminal && showEndModal && !inspectingBoard && (
              <div className="absolute inset-0 z-20 rounded-3xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <Crown className="w-10 h-10 text-amber-400 mb-2" />
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-5">
                  {state.winner === 'R'
                    ? t.c4RedWins
                    : state.winner === 'Y'
                    ? t.c4GoldWins
                    : t.chessDraw}
                </h2>
                <div className="w-full max-w-[230px] flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectingBoard(true)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 font-display text-xs font-bold text-sky-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>{t.chessInspectPosition}</span>
                  </button>
                  {(!isOnline || myPlayer?.isHost) && (
                    <button
                      type="button"
                      onClick={() => handleRestart()}
                      className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-white font-display text-sm font-bold text-slate-950 cursor-pointer"
                    >
                      {isOnline ? t.restartForAll : t.playAgain}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onMainMenu ?? onBack}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#161F33] hover:bg-[#1E2A45] border border-slate-700 font-display text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    <span>{t.backToMenu}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {isTerminal && inspectingBoard ? (
          <div className="flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => setInspectingBoard(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-white font-display text-xs font-bold text-slate-950 cursor-pointer"
            >
              {t.chessBackToResult}
            </button>
          </div>
        ) : (
          <div className="h-2 shrink-0" />
        )}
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
