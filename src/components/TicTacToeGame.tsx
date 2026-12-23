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
  type TicTacToeState,
  applyTicTacToeMove,
  chooseTicTacToeBotMove,
  createTicTacToeState,
} from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface TicTacToeGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onMainMenu?: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendOnlineMove?: (index: number) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

export function TicTacToeGame({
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
}: TicTacToeGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.tictactoe);

  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<'easy' | 'hard'>('hard');
  const [localState, setLocalState] = useState<TicTacToeState>(() =>
    createTicTacToeState()
  );
  const [scoreboard, setScoreboard] = useState({ x: 0, draws: 0, o: 0 });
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

  const myMark: 'X' | 'O' | 'T' | null = useMemo(() => {
    if (!isOnline || !onlineRoom?.tictactoe || !clientId) return null;
    if (onlineRoom.tictactoe.xPlayerId === clientId) return 'X';
    if (onlineRoom.tictactoe.oPlayerId === clientId) return 'O';
    if (onlineRoom.tictactoe.tPlayerId === clientId) return 'T';
    return null;
  }, [isOnline, onlineRoom, clientId]);

  const waitingForOpponent = isOnline && (onlineRoom?.players.length ?? 0) < 2;
  const state = isOnline ? onlineRoom!.tictactoe!.state : localState;
  const isTerminal = state.winner !== null;

  useEffect(() => {
    if (!isTerminal) {
      setShowEndModal(false);
      setInspectingBoard(false);
      return;
    }
    const id = window.setTimeout(() => setShowEndModal(true), 550);
    return () => window.clearTimeout(id);
  }, [isTerminal]);

  const applyLocalMove = useCallback((index: number) => {
    setLocalState((prev) => {
      const next = applyTicTacToeMove(prev, index);
      if (!next) return prev;
      if (next.winner === 'X' || next.winner === 'O') {
        soundFX.playClear(1, 2);
        setScoreboard((sb) => ({
          ...sb,
          x: sb.x + (next.winner === 'X' ? 1 : 0),
          o: sb.o + (next.winner === 'O' ? 1 : 0),
        }));
      } else if (next.winner === 'DRAW') {
        soundFX.playPlace();
        setScoreboard((sb) => ({ ...sb, draws: sb.draws + 1 }));
      } else {
        soundFX.playPickup();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (isOnline || mode !== 'bot' || state.turn !== 'O' || isTerminal) return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const move = chooseTicTacToeBotMove(state, difficulty);
      if (move !== null) {
        applyLocalMove(move);
      }
    }, 340);
    return () => clearBotTimer();
  }, [isOnline, mode, state, difficulty, isTerminal, clearBotTimer, applyLocalMove]);

  const handleCellTap = (index: number) => {
    if (isTerminal || state.board[index] !== null) return;
    if (isOnline) {
      if (waitingForOpponent || !myMark || state.turn !== myMark) return;
      soundFX.playPickup();
      onSendOnlineMove?.(index);
      return;
    }
    if (mode === 'bot' && state.turn === 'O') return;
    applyLocalMove(index);
  };

  const handleRestart = (
    nextMode: 'bot' | 'local' = mode,
    nextDiff: 'easy' | 'hard' = difficulty
  ) => {
    if (isOnline) {
      if (myPlayer?.isHost) onRestartRoom?.();
      return;
    }
    clearBotTimer();
    setMode(nextMode);
    setDifficulty(nextDiff);
    setLocalState(createTicTacToeState());
    setShowEndModal(false);
    setInspectingBoard(false);
    soundFX.playPickup();
  };

  const hasMoves = state.board.some((c) => c !== null);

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
                {isOnline ? onlineRoom!.name : t.tttTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.tttTitle} ·{' '}
                  {myMark === 'X' ? 'X' : myMark === 'T' ? '△' : 'O'}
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
                  if (isTerminal || !hasMoves) handleRestart();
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

        {/* Mode Selector (Offline) / Player Strip (Online) */}
        {!isOnline ? (
          <section className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-1">
              <button
                type="button"
                onClick={() => handleRestart('bot', difficulty)}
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
                onClick={() => handleRestart('local', difficulty)}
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

            {mode === 'bot' && (
              <div className="inline-flex p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-1">
                {(['easy', 'hard'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleRestart('bot', d)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      difficulty === d
                        ? 'bg-[#06D6FA] text-[#131C33] border border-[#131C33]/30'
                        : 'text-slate-800 hover:text-[#131C33]'
                    }`}
                  >
                    {d === 'easy' ? t.chessDiffEasy : t.chessDiffHard}
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section
            className={`grid gap-2 shrink-0 ${
              onlineRoom!.players.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {onlineRoom!.players.map((p) => {
              const mark =
                p.id === onlineRoom!.tictactoe!.xPlayerId
                  ? 'X'
                  : p.id === onlineRoom!.tictactoe!.tPlayerId
                  ? 'T'
                  : 'O';
              const isTurn = !isTerminal && state.turn === mark && !waitingForOpponent;
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-2 rounded-xl border-2 border-[#131C33] flex items-center justify-between text-xs tabular-nums shadow-[0_3px_0_#131C33] ${
                    isTurn
                      ? 'bg-[#FFF6D6] text-[#131C33]'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-display font-black shrink-0 ${
                        mark === 'X'
                          ? 'text-[#0284C7]'
                          : mark === 'T'
                          ? 'text-[#16A34A]'
                          : 'text-[#D97706]'
                      }`}
                    >
                      {mark === 'T' ? '△' : mark}
                    </span>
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

        {/* Turn / Scoreboard Strip */}
        <section className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-[0_3px_0_#131C33] shrink-0">
          <div className="text-xs font-extrabold">
            {waitingForOpponent ? (
              <span className="text-[#D97706]">{t.chessOpponentWaiting}</span>
            ) : state.winner === 'X' ? (
              <span className="text-[#0284C7]">{t.tttXWins}</span>
            ) : state.winner === 'O' ? (
              <span className="text-[#D97706]">{t.tttOWins}</span>
            ) : state.winner === 'T' ? (
              <span className="text-[#16A34A]">{t.tttTWins}</span>
            ) : state.winner === 'DRAW' ? (
              <span className="text-[#131C33]">{t.chessDraw}</span>
            ) : isOnline ? (
              <span
                className={
                  state.turn === myMark ? 'text-[#16A34A]' : 'text-slate-800'
                }
              >
                {state.turn === myMark
                  ? t.yourTurn
                  : state.turn === 'X'
                  ? t.tttTurnX
                  : state.turn === 'T'
                  ? t.tttTurnT
                  : t.tttTurnO}
              </span>
            ) : (
              <span className={state.turn === 'X' ? 'text-[#0284C7]' : 'text-[#D97706]'}>
                {state.turn === 'X' ? t.tttTurnX : t.tttTurnO}
              </span>
            )}
          </div>

          {!isOnline && (
            <div className="flex items-center gap-3 text-xs font-extrabold tabular-nums">
              <span className="text-[#0284C7]">X: {scoreboard.x}</span>
              <span className="text-slate-700">· {scoreboard.draws} ·</span>
              <span className="text-[#D97706]">O: {scoreboard.o}</span>
            </div>
          )}
        </section>

        {/* 3x3 or 4x4 Board */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-[min(86vw,44dvh,350px)] aspect-square bg-[#131C33] border-[3px] border-[#0B1120] rounded-3xl p-3.5 shadow-[0_6px_0_#0B1120,0_0_24px_rgba(6,214,250,0.22)]">
            <div
              className={`grid w-full h-full ${
                state.board.length === 16
                  ? 'grid-cols-4 grid-rows-4 gap-2'
                  : 'grid-cols-3 grid-rows-3 gap-3'
              }`}
            >
              {state.board.map((cell, idx) => {
                const isWinCell = Boolean(state.winLine?.includes(idx));
                const markSize =
                  state.board.length === 16
                    ? 'text-3xl sm:text-4xl'
                    : 'text-5xl sm:text-6xl';
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={
                      isTerminal ||
                      cell !== null ||
                      waitingForOpponent ||
                      (isOnline && state.turn !== myMark)
                    }
                    onClick={() => handleCellTap(idx)}
                    aria-label={`Cell ${idx + 1}`}
                    className={`rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                      isWinCell
                        ? 'bg-[#34D366]/25 border-[#34D366] shadow-[0_0_20px_rgba(52,211,102,0.3)]'
                        : cell
                        ? 'bg-[#1B2747] border-[#2A3C6B]'
                        : 'bg-[#1B2747] border-[#263761] hover:border-[#06D6FA] active:scale-95'
                    }`}
                  >
                    {cell === 'X' && (
                      <span className={`font-display ${markSize} font-black text-[#06D6FA] animate-piece-pop leading-none`}>
                        X
                      </span>
                    )}
                    {cell === 'O' && (
                      <span className={`font-display ${markSize} font-black text-[#FFD22E] animate-piece-pop leading-none`}>
                        O
                      </span>
                    )}
                    {cell === 'T' && (
                      <span className={`font-display ${markSize} font-black text-[#34D366] animate-piece-pop leading-none`}>
                        △
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {isTerminal && showEndModal && !inspectingBoard && (
              <div className="absolute inset-0 z-20 rounded-3xl bg-[#0B1120]/82 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[260px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2 shadow-[0_2px_0_#131C33]">
                    <Crown className="w-6 h-6 text-[#131C33]" />
                  </div>
                  <h2 className="font-display text-2xl font-black text-[#131C33] mb-4">
                    {state.winner === 'X'
                      ? t.tttXWins
                      : state.winner === 'O'
                      ? t.tttOWins
                      : state.winner === 'T'
                      ? t.tttTWins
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
          <div className="flex items-center justify-center gap-2 shrink-0">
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
