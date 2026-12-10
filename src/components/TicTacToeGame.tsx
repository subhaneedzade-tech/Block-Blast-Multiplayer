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

  const myMark: 'X' | 'O' | null = useMemo(() => {
    if (!isOnline || !onlineRoom?.tictactoe || !clientId) return null;
    if (onlineRoom.tictactoe.xPlayerId === clientId) return 'X';
    if (onlineRoom.tictactoe.oPlayerId === clientId) return 'O';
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
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                {isOnline ? onlineRoom!.name : t.tttTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] text-slate-400 truncate">
                  {t.tttTitle} · {myMark === 'X' ? 'X' : 'O'}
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
                  if (isTerminal || !hasMoves) handleRestart();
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

        {/* Mode Selector (Offline) / Player Strip (Online) */}
        {!isOnline ? (
          <section className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-[#161F33]/95 border border-slate-800 gap-1">
              <button
                type="button"
                onClick={() => handleRestart('bot', difficulty)}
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
                onClick={() => handleRestart('local', difficulty)}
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

            {mode === 'bot' && (
              <div className="inline-flex p-1 rounded-xl bg-[#161F33]/95 border border-slate-800 gap-1">
                {(['easy', 'hard'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleRestart('bot', d)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      difficulty === d
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d === 'easy' ? t.chessDiffEasy : t.chessDiffHard}
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="grid grid-cols-2 gap-2 shrink-0">
            {onlineRoom!.players.map((p) => {
              const mark =
                p.id === onlineRoom!.tictactoe!.xPlayerId ? 'X' : 'O';
              const isTurn = !isTerminal && state.turn === mark && !waitingForOpponent;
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
                      className={`font-display font-black ${
                        mark === 'X' ? 'text-sky-400' : 'text-amber-400'
                      }`}
                    >
                      {mark}
                    </span>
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

        {/* Turn / Scoreboard Strip */}
        <section className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="text-xs font-bold">
            {waitingForOpponent ? (
              <span className="text-amber-300">{t.chessOpponentWaiting}</span>
            ) : state.winner === 'X' ? (
              <span className="text-sky-400">{t.tttXWins}</span>
            ) : state.winner === 'O' ? (
              <span className="text-amber-400">{t.tttOWins}</span>
            ) : state.winner === 'DRAW' ? (
              <span className="text-slate-200">{t.chessDraw}</span>
            ) : isOnline ? (
              <span
                className={
                  state.turn === myMark ? 'text-emerald-400' : 'text-slate-300'
                }
              >
                {state.turn === myMark
                  ? t.yourTurn
                  : state.turn === 'X'
                  ? t.tttTurnX
                  : t.tttTurnO}
              </span>
            ) : (
              <span className={state.turn === 'X' ? 'text-sky-400' : 'text-amber-400'}>
                {state.turn === 'X' ? t.tttTurnX : t.tttTurnO}
              </span>
            )}
          </div>

          {!isOnline && (
            <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
              <span className="text-sky-400">X: {scoreboard.x}</span>
              <span className="text-slate-400">· {scoreboard.draws} ·</span>
              <span className="text-amber-400">O: {scoreboard.o}</span>
            </div>
          )}
        </section>

        {/* 3x3 Board */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div className="relative w-[min(86vw,44dvh,350px)] aspect-square bg-[#161F33] border border-slate-700/80 rounded-3xl p-3.5 shadow-2xl">
            <div className="grid grid-cols-3 grid-rows-3 gap-3 w-full h-full">
              {state.board.map((cell, idx) => {
                const isWinCell = Boolean(state.winLine?.includes(idx));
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
                    className={`rounded-2xl border flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                      isWinCell
                        ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.28)]'
                        : cell
                        ? 'bg-[#0D1321] border-slate-700/80'
                        : 'bg-[#0D1321] border-slate-800 hover:border-slate-600 active:scale-95'
                    }`}
                  >
                    {cell === 'X' && (
                      <span className="font-display text-5xl sm:text-6xl font-black text-sky-400 animate-piece-pop leading-none">
                        X
                      </span>
                    )}
                    {cell === 'O' && (
                      <span className="font-display text-5xl sm:text-6xl font-black text-amber-400 animate-piece-pop leading-none">
                        O
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {isTerminal && showEndModal && !inspectingBoard && (
              <div className="absolute inset-0 z-20 rounded-3xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                <Crown className="w-10 h-10 text-amber-400 mb-2" />
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-5">
                  {state.winner === 'X'
                    ? t.tttXWins
                    : state.winner === 'O'
                    ? t.tttOWins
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
          <div className="flex items-center justify-center gap-2 shrink-0">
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
