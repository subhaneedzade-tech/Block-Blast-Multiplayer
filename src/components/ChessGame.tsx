import {
  ArrowLeft,
  Bot,
  Crown,
  Eye,
  Home,
  LogOut,
  RotateCcw,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type ChessDifficulty,
  type ChessMove,
  type ChessState,
  type PieceType,
  type SquareCoord,
  applyChessMove,
  chooseBestChessMove,
  createInitialChessState,
  evaluateChessStatus,
  findKing,
  getLegalMovesForSquare,
  getMaterialAdvantage,
} from '../game/chessEngine';
import type { Translations } from '../game/i18n';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ChessPieceSvg } from './ChessPieces';
import { ConfirmDialog } from './ConfirmDialog';

interface ChessGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onMainMenu?: () => void;
  // Optional Online Multiplayer Chess props
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendOnlineMove?: (move: ChessMove) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PROMO_OPTIONS: Exclude<PieceType, 'p' | 'k'>[] = ['q', 'r', 'b', 'n'];

interface SlidingChessPiece {
  piece: NonNullable<ChessState['board'][number][number]>;
  fromVr: number;
  fromVc: number;
  toVr: number;
  toVc: number;
  toRow: number;
  toCol: number;
}

interface ActiveChessSlide {
  key: string;
  landed: boolean;
  pieces: SlidingChessPiece[];
}

export function ChessGame({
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
}: ChessGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.chess);

  const [mode, setMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medium');
  const [localState, setLocalState] = useState<ChessState>(() =>
    createInitialChessState()
  );
  const [history, setHistory] = useState<ChessState[]>([]);
  const [selected, setSelected] = useState<SquareCoord | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<ChessMove[] | null>(
    null
  );
  const [botThinking, setBotThinking] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [inspectingBoard, setInspectingBoard] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState<ActiveChessSlide | null>(null);

  const botTimerRef = useRef<number | null>(null);
  const skipNextAnimRef = useRef(false);
  const prevMoveKeyRef = useRef<string | null>(null);
  const initializedAnimRef = useRef(false);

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

  const myColor = isOnline ? myPlayer?.chessColor ?? null : 'w';
  const isSpectator = isOnline && myColor === null;
  const opponentPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    if (isSpectator) {
      return onlineRoom.players.find((p) => p.chessColor === 'b') ?? null;
    }
    return (
      onlineRoom.players.find(
        (p) => p.id !== clientId && p.chessColor !== null
      ) ?? null
    );
  }, [onlineRoom, clientId, isSpectator]);

  const waitingForOpponent = isOnline && (onlineRoom?.players.length ?? 0) < 2;

  const state = isOnline ? onlineRoom!.chess!.state : localState;
  const status = isOnline
    ? onlineRoom!.chess!.status
    : evaluateChessStatus(localState);

  const isTerminal =
    status === 'CHECKMATE' || status === 'STALEMATE' || status === 'DRAW';

  // Clear local selection whenever online board updates
  useEffect(() => {
    if (isOnline) {
      setSelected(null);
      setPendingPromotion(null);
    }
  }, [isOnline, state.fullMoveNumber, state.turn]);

  // Let opponent's final winning move land visibly on the board before showing the result modal
  useEffect(() => {
    if (!isTerminal) {
      setShowEndModal(false);
      setInspectingBoard(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowEndModal(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isTerminal]);

  const legalMovesForSelected = useMemo(() => {
    if (!selected || isTerminal) return [];
    if (isOnline) {
      if (waitingForOpponent || !myColor || state.turn !== myColor) return [];
    } else if (mode === 'bot' && state.turn === 'b') {
      return [];
    }
    return getLegalMovesForSquare(state, selected.row, selected.col);
  }, [
    selected,
    isTerminal,
    isOnline,
    waitingForOpponent,
    state,
    myColor,
    mode,
  ]);

  const kingInCheckCoord = useMemo(() => {
    if (status !== 'CHECK' && status !== 'CHECKMATE') return null;
    return findKing(state.board, state.turn);
  }, [status, state.board, state.turn]);

  const materialAdv = useMemo(
    () => getMaterialAdvantage(state.capturedByWhite, state.capturedByBlack),
    [state.capturedByWhite, state.capturedByBlack]
  );

  const executeMove = useCallback(
    (move: ChessMove) => {
      if (isOnline) {
        soundFX.playPlace();
        onSendOnlineMove?.(move);
        setSelected(null);
        setPendingPromotion(null);
        return;
      }

      setLocalState((prev) => {
        setHistory((h) => [...h, prev]);
        const next = applyChessMove(prev, move);
        const nextStatus = evaluateChessStatus(next);
        if (nextStatus === 'CHECKMATE') {
          soundFX.playClear(2, 2);
        } else if (nextStatus === 'CHECK') {
          soundFX.playClear(1, 1);
        } else if (move.captured) {
          soundFX.playPlace();
        } else {
          soundFX.playPickup();
        }
        return next;
      });
      setSelected(null);
      setPendingPromotion(null);
    },
    [isOnline, onSendOnlineMove]
  );

  // Offline Bot turn handler
  useEffect(() => {
    if (isOnline || mode !== 'bot' || state.turn !== 'b' || isTerminal) {
      setBotThinking(false);
      return;
    }

    setBotThinking(true);
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const botMove = chooseBestChessMove(state, difficulty);
      setBotThinking(false);
      if (botMove) {
        executeMove(botMove);
      }
    }, 450);

    return () => clearBotTimer();
  }, [isOnline, mode, state, difficulty, isTerminal, clearBotTimer, executeMove]);

  const handleRestart = (
    nextMode: 'bot' | 'local' = mode,
    nextDiff: ChessDifficulty = difficulty
  ) => {
    if (isOnline) {
      if (myPlayer?.isHost) {
        onRestartRoom?.();
      }
      return;
    }
    clearBotTimer();
    skipNextAnimRef.current = true;
    setActiveSlide(null);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setBotThinking(false);
    setLocalState(createInitialChessState());
    setHistory([]);
    setSelected(null);
    setPendingPromotion(null);
    soundFX.playPickup();
  };

  const handleUndo = () => {
    if (isOnline || history.length === 0 || botThinking) return;
    clearBotTimer();
    skipNextAnimRef.current = true;
    setActiveSlide(null);
    const stepsBack =
      mode === 'bot' && state.turn === 'w' && history.length >= 2 ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    setLocalState(history[targetIdx]);
    setHistory(history.slice(0, targetIdx));
    setSelected(null);
    setPendingPromotion(null);
    soundFX.playPickup();
  };

  const handleSquareTap = (row: number, col: number) => {
    if (isTerminal || pendingPromotion) return;
    if (isOnline) {
      if (waitingForOpponent || !myColor || state.turn !== myColor) return;
    } else if (mode === 'bot' && state.turn === 'b') {
      return;
    }

    const tappedPiece = state.board[row][col];

    if (selected) {
      const matchingMoves = legalMovesForSelected.filter(
        (m) => m.to.row === row && m.to.col === col
      );
      if (matchingMoves.length > 0) {
        if (matchingMoves.some((m) => m.promotion)) {
          setPendingPromotion(matchingMoves);
        } else {
          executeMove(matchingMoves[0]);
        }
        return;
      }
    }

    const canSelectColor = isOnline ? myColor : state.turn;
    if (canSelectColor && tappedPiece && tappedPiece.color === canSelectColor) {
      if (selected && selected.row === row && selected.col === col) {
        setSelected(null);
      } else {
        setSelected({ row, col });
        soundFX.playPickup();
      }
    } else {
      setSelected(null);
    }
  };

  const turnLabel = useMemo(() => {
    if (status === 'CHECKMATE') {
      return state.turn === 'w' ? t.chessBlackWins : t.chessWhiteWins;
    }
    if (status === 'STALEMATE') return t.chessStalemate;
    if (status === 'DRAW') return t.chessDraw;
    if (!isOnline && botThinking) return t.chessThinking;
    return state.turn === 'w' ? t.chessWhiteTurn : t.chessBlackTurn;
  }, [status, state.turn, isOnline, botThinking, t]);

  // Flip board when playing Black online
  const flipped = isOnline && myColor === 'b';
  const rowIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const moveAnimKey = state.lastMove
    ? `${state.fullMoveNumber}-${state.turn}-${state.lastMove.from.row},${state.lastMove.from.col}->${state.lastMove.to.row},${state.lastMove.to.col}`
    : null;

  useEffect(() => {
    if (!initializedAnimRef.current) {
      initializedAnimRef.current = true;
      prevMoveKeyRef.current = moveAnimKey;
      return;
    }

    if (moveAnimKey === prevMoveKeyRef.current) return;
    prevMoveKeyRef.current = moveAnimKey;

    if (skipNextAnimRef.current || !state.lastMove || !moveAnimKey) {
      skipNextAnimRef.current = false;
      setActiveSlide(null);
      return;
    }

    const { from, to } = state.lastMove;
    const movedPiece = state.board[to.row]?.[to.col];
    if (!movedPiece) {
      setActiveSlide(null);
      return;
    }

    const toVisual = (r: number, c: number) => ({
      vr: flipped ? 7 - r : r,
      vc: flipped ? 7 - c : c,
    });

    const fromV = toVisual(from.row, from.col);
    const toV = toVisual(to.row, to.col);
    const slidingPieces: SlidingChessPiece[] = [
      {
        piece: movedPiece,
        fromVr: fromV.vr,
        fromVc: fromV.vc,
        toVr: toV.vr,
        toVc: toV.vc,
        toRow: to.row,
        toCol: to.col,
      },
    ];

    if (movedPiece.type === 'k' && Math.abs(to.col - from.col) === 2) {
      const rookFromCol = to.col > from.col ? 7 : 0;
      const rookToCol = to.col > from.col ? 5 : 3;
      const rookPiece = state.board[to.row]?.[rookToCol];
      if (rookPiece) {
        const rFromV = toVisual(to.row, rookFromCol);
        const rToV = toVisual(to.row, rookToCol);
        slidingPieces.push({
          piece: rookPiece,
          fromVr: rFromV.vr,
          fromVc: rFromV.vc,
          toVr: rToV.vr,
          toVc: rToV.vc,
          toRow: to.row,
          toCol: rookToCol,
        });
      }
    }

    setActiveSlide({
      key: moveAnimKey,
      landed: false,
      pieces: slidingPieces,
    });

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setActiveSlide((cur) =>
          cur && cur.key === moveAnimKey ? { ...cur, landed: true } : cur
        );
      });
    });

    const doneTimer = window.setTimeout(() => {
      setActiveSlide((cur) => (cur && cur.key === moveAnimKey ? null : cur));
    }, 235);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(doneTimer);
    };
  }, [moveAnimKey, state.lastMove, state.board, flipped]);

  const topColor = flipped ? 'w' : 'b';
  const bottomColor = flipped ? 'b' : 'w';
  const topCaptured = topColor === 'b' ? state.capturedByBlack : state.capturedByWhite;
  const bottomCaptured =
    bottomColor === 'w' ? state.capturedByWhite : state.capturedByBlack;
  const topAdv = topColor === 'w' ? materialAdv : -materialAdv;
  const bottomAdv = bottomColor === 'w' ? materialAdv : -materialAdv;

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6">
      <div className="w-full max-w-[480px] flex flex-col gap-2.5 sm:gap-3.5">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2">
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
                {isOnline ? onlineRoom!.name : t.chessTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.chessTitle} · {t.roomCode}: {onlineRoom!.id}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || botThinking}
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
                  if (isTerminal || (!isOnline && history.length === 0)) {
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

        {/* Offline Mode & Difficulty Controls */}
        {!isOnline && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33]">
              <button
                type="button"
                onClick={() => handleRestart('bot', difficulty)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'bot'
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]/30'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Bot className="w-3.5 h-3.5 shrink-0" />
                <span>{t.chessVsBot}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestart('local', difficulty)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'local'
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]/30'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{t.chessLocal2P}</span>
              </button>
            </div>

            {mode === 'bot' && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33]">
                {(['easy', 'medium', 'hard'] as const).map((diff) => {
                  const label =
                    diff === 'easy'
                      ? t.chessDiffEasy
                      : diff === 'medium'
                      ? t.chessDiffMedium
                      : t.chessDiffHard;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => handleRestart('bot', diff)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        difficulty === diff
                          ? 'bg-[#06D6FA] text-[#131C33] border border-[#131C33]/30'
                          : 'text-slate-800 hover:text-[#131C33]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Waiting banner for Online Chess */}
        {waitingForOpponent && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FFF6D6] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-extrabold text-[#131C33] text-center">
            {t.chessOpponentWaiting}
          </div>
        )}

        {/* 3-player group / spectator status */}
        {isOnline && onlineRoom && onlineRoom.players.length >= 3 && (
          <div className="px-3 py-1.5 rounded-xl bg-[#E0F7FE] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-[11px] font-extrabold text-[#131C33] text-center">
            {isSpectator
              ? t.spectatorQueueBadge
              : `${onlineRoom.players.length}/3 · ${onlineRoom.players
                  .map((p) => p.name)
                  .join(' · ')}`}
          </div>
        )}

        {/* Top Player / Opponent Bar */}
        <div
          className={`px-3.5 py-2 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-between gap-2 transition-colors ${
            state.turn === topColor && !isTerminal
              ? 'bg-[#FFF6D6]'
              : 'bg-[#FFFDF5]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-4 h-4 rounded-sm border-2 border-[#131C33] shrink-0 ${
                topColor === 'w' ? 'bg-white' : 'bg-[#131C33]'
              }`}
            />
            <span className="text-xs font-extrabold text-[#131C33] truncate">
              {isOnline
                ? opponentPlayer?.name ?? t.waitingFriend
                : mode === 'bot'
                ? t.chessVsBot
                : t.chessBlackTurn}
            </span>
            {!isOnline && botThinking && (
              <span className="text-[11px] font-bold text-[#0284C7]">
                {t.chessThinking}
              </span>
            )}
            {isOnline && state.turn === topColor && !waitingForOpponent && !isTerminal && (
              <span className="text-[11px] font-bold text-[#0284C7]">
                {t.playerTurnSuffix}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 min-h-[20px]">
            {topCaptured.slice(-8).map((p, i) => (
              <div key={i} className="w-4 h-4">
                <ChessPieceSvg type={p.type} color={p.color} />
              </div>
            ))}
            {topAdv > 0 && (
              <span className="text-[11px] font-extrabold text-[#131C33] tabular-nums ml-1">
                +{topAdv}
              </span>
            )}
          </div>
        </div>

        {/* 8x8 Chessboard */}
        <div className="relative w-full aspect-square rounded-2xl overflow-hidden border-[3px] border-[#131C33] shadow-[0_6px_0_#0B1120,0_0_24px_rgba(6,214,250,0.22)] select-none">
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
            {rowIndices.map((r, visualRowIdx) =>
              colIndices.map((c, visualColIdx) => {
                const piece = state.board[r][c];
                const isLight = (r + c) % 2 === 0;
                const isSelected = selected?.row === r && selected?.col === c;
                const isLegalTarget = legalMovesForSelected.some(
                  (m) => m.to.row === r && m.to.col === c
                );
                const isLastMove =
                  state.lastMove &&
                  ((state.lastMove.from.row === r &&
                    state.lastMove.from.col === c) ||
                    (state.lastMove.to.row === r &&
                      state.lastMove.to.col === c));
                const isKingCheck =
                  kingInCheckCoord?.row === r && kingInCheckCoord?.col === c;

                let bgClass = isLight ? 'bg-[#EFF4FA]' : 'bg-[#3C5B8F]';
                if (isSelected) {
                  bgClass = isLight ? 'bg-[#FFE675]' : 'bg-[#D99B00]';
                } else if (isLastMove) {
                  bgClass = isLight ? 'bg-[#D9F2C2]' : 'bg-[#4E8366]';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareTap(r, c)}
                    aria-label={`${FILES[c]}${8 - r}`}
                    className={`relative flex items-center justify-center ${bgClass} transition-colors cursor-pointer`}
                  >
                    {isKingCheck && (
                      <div
                        className="absolute inset-0 pointer-events-none animate-check-pulse"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(239,68,68,0.2) 70%, transparent 100%)',
                        }}
                      />
                    )}

                    {/* Rank / File labels */}
                    {visualColIdx === 0 && (
                      <span
                        className={`absolute top-0.5 left-1 text-[9px] font-bold leading-none pointer-events-none ${
                          isLight ? 'text-slate-700' : 'text-slate-200/90'
                        }`}
                      >
                        {8 - r}
                      </span>
                    )}
                    {visualRowIdx === 7 && (
                      <span
                        className={`absolute bottom-0.5 right-1 text-[9px] font-bold leading-none pointer-events-none ${
                          isLight ? 'text-slate-700' : 'text-slate-200/90'
                        }`}
                      >
                        {FILES[c]}
                      </span>
                    )}

                    {/* Chess Piece (hidden cleanly during active glide animation) */}
                    {piece &&
                      !(
                        activeSlide &&
                        activeSlide.pieces.some(
                          (sp) => sp.toRow === r && sp.toCol === c
                        )
                      ) && (
                        <div className="relative z-10 w-[84%] h-[84%]">
                          <ChessPieceSvg type={piece.type} color={piece.color} />
                        </div>
                      )}

                    {/* Legal Move Indicators */}
                    {isLegalTarget && !piece && (
                      <div className="relative z-20 w-3 h-3 rounded-full bg-[#131C33]/35" />
                    )}
                    {isLegalTarget && piece && (
                      <div className="absolute inset-1 z-20 rounded-full border-[3px] border-[#131C33]/45 pointer-events-none" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Smooth Piece Glide Layer */}
          {activeSlide && (
            <div className="absolute inset-0 pointer-events-none z-20">
              {activeSlide.pieces.map((sp, idx) => (
                <div
                  key={`${activeSlide.key}-${idx}`}
                  className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center will-change-transform"
                  style={{
                    transform: `translate3d(${
                      (activeSlide.landed ? sp.toVc : sp.fromVc) * 100
                    }%, ${(activeSlide.landed ? sp.toVr : sp.fromVr) * 100}%, 0)`,
                    transition:
                      'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <div className="w-[84%] h-[84%]">
                    <ChessPieceSvg type={sp.piece.type} color={sp.piece.color} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pawn Promotion Picker Modal */}
          {pendingPromotion && (
            <div className="absolute inset-0 z-30 bg-[#0B1120]/82 flex flex-col items-center justify-center p-4">
              <div className="rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] text-center">
                <div className="text-sm font-display font-black text-[#131C33] mb-4">
                  {t.chessPromoteTitle}
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {PROMO_OPTIONS.map((promoType) => {
                    const move = pendingPromotion.find(
                      (m) => m.promotion === promoType
                    );
                    if (!move) return null;
                    return (
                      <button
                        key={promoType}
                        type="button"
                        onClick={() => executeMove(move)}
                        className="w-14 h-14 p-2 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-center cursor-pointer transition-all active:translate-y-[1px] active:shadow-none"
                      >
                        <ChessPieceSvg type={promoType} color={state.turn} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Checkmate / Stalemate / Draw Overlay */}
          {isTerminal && showEndModal && !inspectingBoard && (
            <div className="absolute inset-0 z-30 bg-[#0B1120]/82 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
              <div className="w-full max-w-[270px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] flex flex-col items-center">
                <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mb-2.5 shadow-[0_2px_0_#131C33]">
                  <Crown className="w-6 h-6 text-[#131C33]" />
                </div>
                <h2 className="font-display text-2xl font-black text-[#131C33] mb-1">
                  {status === 'CHECKMATE'
                    ? t.chessCheckmate
                    : status === 'STALEMATE'
                    ? t.chessStalemate
                    : t.chessDraw}
                </h2>
                <p className="text-xs font-bold text-slate-700 mb-4">{turnLabel}</p>

                <div className="w-full flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectingBoard(true)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#06D6FA] hover:bg-[#3CE1FC] border-2 border-[#131C33] font-display text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>{t.chessInspectPosition}</span>
                  </button>

                  {(!isOnline || myPlayer?.isHost) ? (
                    <button
                      type="button"
                      onClick={() => handleRestart()}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>{isOnline ? t.restartForAll : t.playAgain}</span>
                    </button>
                  ) : (
                    <div className="text-[11px] font-semibold text-slate-700 py-1">
                      {t.waitingForHost}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => (onMainMenu ? onMainMenu() : onBack())}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] font-display text-xs font-bold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Home className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.backToMenu}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Inspecting Final Position Bar */}
        {isTerminal && inspectingBoard && (
          <div className="grid grid-cols-3 gap-2 animate-card-enter">
            <button
              type="button"
              onClick={() => setInspectingBoard(false)}
              className="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#06D6FA] hover:bg-[#3CE1FC] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.chessBackToResult}</span>
            </button>

            {(!isOnline || myPlayer?.isHost) ? (
              <button
                type="button"
                onClick={() => handleRestart()}
                className="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.playAgain}</span>
              </button>
            ) : (
              <div className="min-h-[42px] px-2 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] text-[10px] font-semibold text-slate-700 flex items-center justify-center text-center">
                {t.waitingForHost}
              </div>
            )}

            <button
              type="button"
              onClick={() => (onMainMenu ? onMainMenu() : onBack())}
              className="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#FFFDF5] hover:bg-slate-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.backToMenu}</span>
            </button>
          </div>
        )}

        {/* Bottom Player / You Bar */}
        <div
          className={`px-3.5 py-2 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] flex items-center justify-between gap-2 transition-colors ${
            state.turn === bottomColor && !isTerminal
              ? 'bg-[#E6FCEF]'
              : 'bg-[#FFFDF5]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-4 h-4 rounded-sm border-2 border-[#131C33] shrink-0 ${
                bottomColor === 'w' ? 'bg-white' : 'bg-[#131C33]'
              }`}
            />
            <span className="text-xs font-extrabold text-[#131C33] truncate">
              {isOnline
                ? `${myPlayer?.name ?? ''} · ${
                    myColor === 'w' ? t.chessYouWhite : t.chessYouBlack
                  }`
                : mode === 'bot'
                ? t.chessYouWhite
                : t.chessWhiteTurn}
            </span>
            {status === 'CHECK' && (
              <span className="text-xs font-black text-rose-600">
                · {t.chessCheck}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 min-h-[20px]">
            {bottomCaptured.slice(-8).map((p, i) => (
              <div key={i} className="w-4 h-4">
                <ChessPieceSvg type={p.type} color={p.color} />
              </div>
            ))}
            {bottomAdv > 0 && (
              <span className="text-[11px] font-extrabold text-[#16A34A] tabular-nums ml-1">
                +{bottomAdv}
              </span>
            )}
          </div>
        </div>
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
