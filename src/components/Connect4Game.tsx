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

  const myColor: 'R' | 'Y' | 'G' | null = useMemo(() => {
    if (!isOnline || !onlineRoom?.connect4 || !clientId) return null;
    if (onlineRoom.connect4.redPlayerId === clientId) return 'R';
    if (onlineRoom.connect4.yellowPlayerId === clientId) return 'Y';
    if (onlineRoom.connect4.greenPlayerId === clientId) return 'G';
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
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-[#FFF6D6] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_0_rgba(19,28,51,0.55)] truncate">
                {isOnline ? onlineRoom!.name : t.c4Title}
              </h1>
              {isOnline && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.c4Title} ·{' '}
                  {myColor === 'R'
                    ? t.c4Red
                    : myColor === 'G'
                    ? t.c4Green
                    : t.c4Gold}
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
                <VolumeX className="w-4 h-4 text-slate-700" />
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

        {/* Mode / Online Players */}
        {!isOnline ? (
          <section className="flex items-center justify-between gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-1">
              <button
                type="button"
                onClick={() => handleRestart('bot')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'bot'
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]/30'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>{t.chessVsBot}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestart('local')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'local'
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]/30'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t.chessLocal2P}</span>
              </button>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center gap-2 text-xs font-extrabold text-[#131C33]">
              <span
                className={`w-3.5 h-3.5 rounded-full border border-[#131C33] ${
                  state.turn === 'R' ? 'bg-[#FF5A4E]' : 'bg-[#FFD22E]'
                }`}
              />
              <span>
                {state.turn === 'R' ? t.c4Red : t.c4Gold}
              </span>
            </div>
          </section>
        ) : (
          <section
            className={`grid gap-2 shrink-0 ${
              onlineRoom!.players.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {onlineRoom!.players.map((p) => {
              const color =
                p.id === onlineRoom!.connect4!.redPlayerId
                  ? 'R'
                  : p.id === onlineRoom!.connect4!.greenPlayerId
                  ? 'G'
                  : 'Y';
              const isTurn = !isTerminal && state.turn === color && !waitingForOpponent;
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-2 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-between text-xs tabular-nums ${
                    isTurn
                      ? 'bg-[#FFF6D6] text-[#131C33]'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-3.5 h-3.5 rounded-full border border-[#131C33] shrink-0 ${
                        color === 'R'
                          ? 'bg-[#FF5A4E]'
                          : color === 'G'
                          ? 'bg-[#34D366]'
                          : 'bg-[#FFD22E]'
                      }`}
                    />
                    <span className="truncate font-bold">{p.name}</span>
                  </div>
                  <span className="font-display font-black text-[#16A34A] shrink-0">
                    {p.score}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {/* Turn Status Banner */}
        <section className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-2xl px-4 py-2 text-center shrink-0">
          <div className="text-xs font-extrabold">
            {waitingForOpponent ? (
              <span className="text-[#D97706]">{t.chessOpponentWaiting}</span>
            ) : state.winner === 'R' ? (
              <span className="text-rose-600">{t.c4RedWins}</span>
            ) : state.winner === 'Y' ? (
              <span className="text-[#D97706]">{t.c4GoldWins}</span>
            ) : state.winner === 'G' ? (
              <span className="text-[#16A34A]">{t.c4GreenWins}</span>
            ) : state.winner === 'DRAW' ? (
              <span className="text-[#131C33]">{t.chessDraw}</span>
            ) : isOnline ? (
              <span
                className={
                  state.turn === myColor ? 'text-[#16A34A]' : 'text-slate-800'
                }
              >
                {state.turn === myColor
                  ? t.yourTurn
                  : state.turn === 'R'
                  ? t.c4Red
                  : state.turn === 'G'
                  ? t.c4Green
                  : t.c4Gold}
              </span>
            ) : (
              <span className={state.turn === 'R' ? 'text-rose-600' : 'text-[#D97706]'}>
                {state.turn === 'R' ? t.c4Red : t.c4Gold}
              </span>
            )}
          </div>
        </section>

        {/* 7x6 Connect Four Board */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-full max-w-[400px] aspect-[7/6] bg-[#131C33] border-[3px] border-[#0B1120] rounded-3xl p-2.5 sm:p-3 shadow-[0_6px_0_#0B1120,0_0_24px_rgba(6,214,250,0.22)]">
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
                      className={`relative rounded-full bg-[#1B2747] border-2 border-[#2A3C6B] shadow-inner flex items-center justify-center transition-transform ${
                        canDrop ? 'cursor-pointer hover:border-[#06D6FA]' : 'cursor-default'
                      }`}
                    >
                      {val && (
                        <div
                          className={`w-[88%] h-[88%] rounded-full border-b-[3px] shadow-md ${
                            isLast ? 'animate-piece-pop' : ''
                          } ${
                            val === 'R'
                              ? 'bg-gradient-to-b from-[#FF756B] to-[#FF4236] border-[#B81D13]'
                              : val === 'G'
                              ? 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] border-[#15803D]'
                              : 'bg-gradient-to-b from-[#FFE059] to-[#F5B800] border-[#B47D00]'
                          } ${isWin ? 'ring-3 ring-white animate-match-bounce' : ''}`}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {isTerminal && showEndModal && !inspectingBoard && (
              <div className="absolute inset-0 z-20 rounded-3xl bg-[#0B1120]/82 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[260px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                    <Crown className="w-6 h-6 text-[#131C33]" />
                  </div>
                  <h2 className="font-display text-2xl font-black text-[#131C33] mb-4">
                    {state.winner === 'R'
                      ? t.c4RedWins
                      : state.winner === 'Y'
                      ? t.c4GoldWins
                      : state.winner === 'G'
                      ? t.c4GreenWins
                      : t.chessDraw}
                  </h2>
                  <div className="w-full flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectingBoard(true)}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#06D6FA] hover:bg-[#3CE1FC] border-2 border-[#131C33] font-display text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{t.chessInspectPosition}</span>
                    </button>
                    {(!isOnline || myPlayer?.isHost) && (
                      <button
                        type="button"
                        onClick={() => handleRestart()}
                        className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                      >
                        {isOnline ? t.restartForAll : t.playAgain}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onMainMenu ?? onBack}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] font-display text-xs font-bold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Home className="w-4 h-4" />
                      <span>{t.backToMenu}</span>
                    </button>
                  </div>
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
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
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
