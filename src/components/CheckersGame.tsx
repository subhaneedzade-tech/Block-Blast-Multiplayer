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
  type CheckersColor,
  type CheckersCoord,
  type CheckersMove,
  type CheckersState,
  applyCheckersMove,
  chooseCheckersBotMove,
  createCheckersState,
  getLegalCheckersMoves,
} from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface CheckersGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onMainMenu?: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendOnlineMove?: (move: CheckersMove) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

export function CheckersGame({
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
}: CheckersGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.checkers);

  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [localState, setLocalState] = useState<CheckersState>(() =>
    createCheckersState()
  );
  const [selected, setSelected] = useState<CheckersCoord | null>(null);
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

  const myColor: CheckersColor = useMemo(() => {
    if (!isOnline || !onlineRoom?.checkers || !clientId) return 'w';
    if (onlineRoom.checkers.blackPlayerId === clientId) return 'b';
    return 'w';
  }, [isOnline, onlineRoom, clientId]);

  const waitingForOpponent = isOnline && (onlineRoom?.players.length ?? 0) < 2;
  const state = isOnline ? onlineRoom!.checkers!.state : localState;
  const isTerminal = state.winner !== null;
  const flipped = isOnline && myColor === 'b';

  useEffect(() => {
    setSelected(state.mustContinueFrom);
  }, [state.mustContinueFrom, state.moveCount]);

  useEffect(() => {
    if (!isTerminal) {
      setShowEndModal(false);
      setInspectingBoard(false);
      return;
    }
    const id = window.setTimeout(() => setShowEndModal(true), 750);
    return () => window.clearTimeout(id);
  }, [isTerminal]);

  const allLegalMoves = useMemo(() => {
    if (isTerminal || waitingForOpponent) return [];
    if (isOnline && state.turn !== myColor) return [];
    if (!isOnline && mode === 'bot' && state.turn === 'b') return [];
    return getLegalCheckersMoves(state);
  }, [state, isTerminal, waitingForOpponent, isOnline, myColor, mode]);

  const movesFromSelected = useMemo(() => {
    if (!selected) return [];
    return allLegalMoves.filter(
      (m) => m.from.row === selected.row && m.from.col === selected.col
    );
  }, [allLegalMoves, selected]);

  const movableSquares = useMemo(() => {
    const set = new Set<string>();
    for (const m of allLegalMoves) {
      set.add(`${m.from.row},${m.from.col}`);
    }
    return set;
  }, [allLegalMoves]);

  const executeMove = useCallback(
    (move: CheckersMove) => {
      if (isOnline) {
        soundFX.playPlace();
        onSendOnlineMove?.(move);
        return;
      }
      setLocalState((prev) => {
        const next = applyCheckersMove(prev, move);
        if (!next) return prev;
        if (next.winner) soundFX.playClear(2, 2);
        else if (move.captured) soundFX.playPlace();
        else soundFX.playPickup();
        return next;
      });
    },
    [isOnline, onSendOnlineMove]
  );

  useEffect(() => {
    if (isOnline || mode !== 'bot' || state.turn !== 'b' || isTerminal) return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const botMove = chooseCheckersBotMove(state);
      if (botMove) {
        executeMove(botMove);
      }
    }, 420);
    return () => clearBotTimer();
  }, [isOnline, mode, state, isTerminal, clearBotTimer, executeMove]);

  const handleSquareTap = (row: number, col: number) => {
    if (isTerminal || waitingForOpponent) return;
    if (isOnline && state.turn !== myColor) return;
    if (!isOnline && mode === 'bot' && state.turn === 'b') return;

    const targetMove = movesFromSelected.find(
      (m) => m.to.row === row && m.to.col === col
    );
    if (targetMove) {
      executeMove(targetMove);
      return;
    }

    if (state.mustContinueFrom) return;

    if (movableSquares.has(`${row},${col}`)) {
      setSelected({ row, col });
      soundFX.playPickup();
    } else {
      setSelected(null);
    }
  };

  const handleRestart = (nextMode: 'bot' | 'local' = mode) => {
    if (isOnline) {
      if (myPlayer?.isHost) onRestartRoom?.();
      return;
    }
    clearBotTimer();
    setMode(nextMode);
    setLocalState(createCheckersState());
    setSelected(null);
    setShowEndModal(false);
    setInspectingBoard(false);
    soundFX.playPickup();
  };

  const displayRows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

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
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                {isOnline ? onlineRoom!.name : t.checkersTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] text-slate-400 truncate">
                  {t.checkersTitle} ·{' '}
                  {myColor === 'w' ? t.checkersWhite : t.checkersBlack}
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
                  if (isTerminal || state.moveCount === 0) handleRestart();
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
            <div className="text-xs font-bold text-slate-200">
              {state.turn === 'w' ? t.checkersWhite : t.checkersBlack}
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-2 gap-2 shrink-0">
            {onlineRoom!.players.map((p) => {
              const color: CheckersColor =
                p.id === onlineRoom!.checkers!.blackPlayerId ? 'b' : 'w';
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
                      className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
                        color === 'w'
                          ? 'bg-slate-100 border-slate-300'
                          : 'bg-rose-600 border-rose-300'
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

        {/* Status Bar */}
        <section className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2 text-center shrink-0">
          <div className="text-xs font-bold">
            {waitingForOpponent ? (
              <span className="text-amber-300">{t.chessOpponentWaiting}</span>
            ) : state.winner === 'w' ? (
              <span className="text-emerald-400">{t.checkersWhiteWins}</span>
            ) : state.winner === 'b' ? (
              <span className="text-rose-400">{t.checkersBlackWins}</span>
            ) : state.mustContinueFrom ? (
              <span className="text-amber-300">{t.checkersMultiJump}</span>
            ) : isOnline ? (
              <span
                className={
                  state.turn === myColor ? 'text-emerald-400' : 'text-slate-300'
                }
              >
                {state.turn === myColor
                  ? t.yourTurn
                  : state.turn === 'w'
                  ? t.checkersWhite
                  : t.checkersBlack}
              </span>
            ) : (
              <span className="text-slate-200">
                {state.turn === 'w' ? t.checkersWhite : t.checkersBlack}
              </span>
            )}
          </div>
        </section>

        {/* 8x8 Checkers Board */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-[min(92vw,48dvh,400px)] aspect-square bg-[#161F33] border-2 border-slate-700/80 rounded-2xl p-1.5 shadow-2xl">
            <div className="grid grid-cols-8 grid-rows-8 w-full h-full rounded-xl overflow-hidden">
              {displayRows.map((r) =>
                displayCols.map((c) => {
                  const isDark = (r + c) % 2 === 1;
                  const piece = state.board[r][c];
                  const isSelected =
                    selected?.row === r && selected?.col === c;
                  const isTarget = movesFromSelected.some(
                    (m) => m.to.row === r && m.to.col === c
                  );
                  const isMovable = movableSquares.has(`${r},${c}`);
                  const isLast =
                    (state.lastMove?.from.row === r &&
                      state.lastMove?.from.col === c) ||
                    (state.lastMove?.to.row === r &&
                      state.lastMove?.to.col === c);

                  return (
                    <button
                      key={`${r},${c}`}
                      type="button"
                      onClick={() => handleSquareTap(r, c)}
                      aria-label={`Square ${r},${c}`}
                      className={`relative flex items-center justify-center cursor-pointer ${
                        isDark ? 'bg-[#1E2B45]' : 'bg-[#D7DFEC]'
                      } ${isLast ? 'ring-1 ring-inset ring-amber-400/50' : ''} ${
                        isSelected ? 'ring-2 ring-inset ring-sky-400' : ''
                      }`}
                    >
                      {isTarget && !piece && (
                        <span className="w-3.5 h-3.5 rounded-full bg-emerald-400/80 shadow" />
                      )}

                      {piece && (
                        <div
                          className={`w-[76%] h-[76%] rounded-full border-b-[3px] shadow-md flex items-center justify-center transition-transform ${
                            piece.color === 'w'
                              ? 'bg-gradient-to-b from-slate-50 to-slate-300 border-slate-400 text-amber-600'
                              : 'bg-gradient-to-b from-rose-500 to-rose-700 border-rose-900 text-amber-200'
                          } ${
                            isSelected
                              ? 'scale-110 ring-2 ring-sky-300'
                              : isMovable
                              ? 'hover:scale-105'
                              : ''
                          }`}
                        >
                          {piece.king && <Crown className="w-[54%] h-[54%]" />}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {isTerminal && showEndModal && !inspectingBoard && (
              <div className="absolute inset-0 z-20 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <Crown className="w-10 h-10 text-amber-400 mb-2" />
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-5">
                  {state.winner === 'w'
                    ? t.checkersWhiteWins
                    : t.checkersBlackWins}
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
