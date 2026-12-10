import {
  ArrowLeft,
  Calculator,
  Check,
  Clock,
  Crown,
  Flame,
  LogOut,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import { type MathQuestion, generateMathQuestion } from '../game/miniGamesCore';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface MathBlitzGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  serverOffsetMs?: number;
  onSendAnswer?: (round: number, optionIndex: number) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

const SOLO_DURATION_SEC = 45;
const BEST_KEY = 'blok_blast_math_best_v1';

function loadBestMath(): number {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const val = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function MathBlitzGame({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom = null,
  clientId = null,
  serverOffsetMs = 0,
  onSendAnswer,
  onLeaveRoom,
  onRestartRoom,
}: MathBlitzGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.mathBlitz);
  const mb = onlineRoom?.mathBlitz ?? null;

  // Solo state
  const [soloQuestion, setSoloQuestion] = useState<MathQuestion>(() =>
    generateMathQuestion(1)
  );
  const [soloScore, setSoloScore] = useState(0);
  const [soloBest, setSoloBest] = useState(() => loadBestMath());
  const [soloStreak, setSoloStreak] = useState(0);
  const [soloSolved, setSoloSolved] = useState(0);
  const [soloTimeLeft, setSoloTimeLeft] = useState(SOLO_DURATION_SEC);
  const [soloGameOver, setSoloGameOver] = useState(false);
  const [soloFeedback, setSoloFeedback] = useState<{
    idx: number;
    ok: boolean;
  } | null>(null);

  // Online local picked index for current round
  const [onlinePicked, setOnlinePicked] = useState<number | null>(null);
  const [onlineMsLeft, setOnlineMsLeft] = useState(0);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const lastRoundRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Solo timer
  useEffect(() => {
    if (isOnline || soloGameOver) return;
    const id = window.setInterval(() => {
      setSoloTimeLeft((prev) => {
        if (prev <= 1) {
          setSoloGameOver(true);
          soundFX.playGameOver();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOnline, soloGameOver]);

  // Online countdown + round reset
  useEffect(() => {
    if (!isOnline || !mb) return;
    if (mb.round !== lastRoundRef.current) {
      lastRoundRef.current = mb.round;
      setOnlinePicked(null);
    }
    if (!mb.phaseDeadline) {
      setOnlineMsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, mb.phaseDeadline! - (Date.now() + serverOffsetMs));
      setOnlineMsLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [isOnline, mb, serverOffsetMs]);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const myAnswer = useMemo(() => {
    if (!mb || !clientId) return null;
    return mb.answers.find((a) => a.playerId === clientId) ?? null;
  }, [mb, clientId]);

  const handleRestartSolo = useCallback(() => {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setSoloQuestion(generateMathQuestion(1));
    setSoloScore(0);
    setSoloStreak(0);
    setSoloSolved(0);
    setSoloTimeLeft(SOLO_DURATION_SEC);
    setSoloGameOver(false);
    setSoloFeedback(null);
    soundFX.playPickup();
  }, []);

  const handleSoloOptionTap = (idx: number) => {
    if (soloGameOver || soloFeedback) return;
    const ok = idx === soloQuestion.correctIndex;
    setSoloFeedback({ idx, ok });

    if (ok) {
      const nextStreak = soloStreak + 1;
      const nextSolved = soloSolved + 1;
      const earned = 10 + Math.min(20, nextStreak * 2);
      const nextScore = soloScore + earned;
      setSoloStreak(nextStreak);
      setSoloSolved(nextSolved);
      setSoloScore(nextScore);
      if (nextScore > soloBest) {
        setSoloBest(nextScore);
        try {
          window.localStorage.setItem(BEST_KEY, String(nextScore));
        } catch {
          // ignore
        }
      }
      soundFX.playClear(1, Math.min(5, nextStreak));
    } else {
      setSoloStreak(0);
      soundFX.playInvalid();
    }

    feedbackTimerRef.current = window.setTimeout(() => {
      setSoloFeedback(null);
      setSoloQuestion(generateMathQuestion(1 + Math.floor(soloSolved / 3)));
    }, 280);
  };

  const handleOnlineOptionTap = (idx: number) => {
    if (!isOnline || !mb || mb.phase !== 'QUESTION' || myAnswer?.answered) {
      return;
    }
    setOnlinePicked(idx);
    soundFX.playPickup();
    onSendAnswer?.(mb.round, idx);
  };

  const activeQuestion = isOnline ? mb?.question : soloQuestion;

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
                {isOnline ? onlineRoom!.name : t.mathTitle}
              </h1>
              {isOnline && mb && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.mathRoundLabel} {mb.round}/{mb.maxRounds}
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
                  if (
                    (!isOnline && (soloGameOver || soloScore === 0)) ||
                    (isOnline && mb?.phase === 'FINISHED')
                  ) {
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
          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-2xl px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">{t.score}</span>
            <span className="font-display text-lg font-black text-[#131C33] tabular-nums">
              {isOnline ? myPlayer?.score ?? 0 : soloScore}
            </span>
          </div>

          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-2xl px-3 py-2 flex items-center justify-between">
            <Clock className="w-4 h-4 text-[#0284C7]" />
            <span
              className={`font-display text-lg font-black tabular-nums ${
                (isOnline ? Math.ceil(onlineMsLeft / 1000) : soloTimeLeft) <= 5
                  ? 'text-rose-600'
                  : 'text-[#0284C7]'
              }`}
            >
              {isOnline
                ? `${Math.ceil(onlineMsLeft / 1000)}s`
                : `${soloTimeLeft}s`}
            </span>
          </div>

          <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-2xl px-3 py-2 flex items-center justify-between">
            {isOnline ? (
              <>
                <Calculator className="w-4 h-4 text-[#D97706]" />
                <span className="font-display text-sm font-black text-[#D97706] tabular-nums">
                  {mb?.round ?? 1}/{mb?.maxRounds ?? 10}
                </span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 text-[#D97706]" />
                <span className="font-display text-sm font-black text-[#D97706] tabular-nums">
                  x{soloStreak} · {soloBest}
                </span>
              </>
            )}
          </div>
        </section>

        {/* Online Player Strip */}
        {isOnline && onlineRoom && mb && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
            {onlineRoom.players.map((p) => {
              const ans = mb.answers.find((a) => a.playerId === p.id);
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 rounded-xl border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs flex items-center justify-between gap-1 tabular-nums ${
                    ans?.answered
                      ? ans.correct === true
                        ? 'bg-[#E6FCEF] text-[#131C33]'
                        : ans.correct === false
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-[#E0F7FE] text-[#131C33]'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <span className="truncate font-bold">{p.name}</span>
                  <span className="font-display font-black text-[#D97706]">
                    {p.score}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {/* Main Question Card */}
        <section className="relative flex-1 flex flex-col justify-center min-h-0">
          {isOnline && mb?.phase === 'WAITING' ? (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-3xl p-6 text-center space-y-2">
              <div className="font-display text-lg font-extrabold text-[#131C33]">
                {t.waitingFriend}
              </div>
              <p className="text-xs font-semibold text-slate-600">
                {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
              </p>
            </div>
          ) : (isOnline && mb?.phase === 'FINISHED') ||
            (!isOnline && soloGameOver) ? (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] rounded-3xl p-6 text-center space-y-4 animate-modal-enter">
              <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mx-auto shadow-[0_2px_0_#131C33]">
                <Crown className="w-6 h-6 text-[#131C33]" />
              </div>
              <h2 className="font-display text-3xl font-black text-[#131C33]">
                {t.gameOver}
              </h2>

              {!isOnline ? (
                <div className="grid grid-cols-2 gap-3 max-w-[260px] mx-auto">
                  <div className="bg-slate-100 border-2 border-[#131C33] rounded-xl p-3">
                    <div className="text-[11px] font-bold uppercase text-slate-500">{t.score}</div>
                    <div className="font-display text-2xl font-black text-[#131C33] tabular-nums">
                      {soloScore}
                    </div>
                  </div>
                  <div className="bg-[#FFF6D6] border-2 border-[#131C33] rounded-xl p-3">
                    <div className="text-[11px] font-bold uppercase text-slate-500">{t.bestScore}</div>
                    <div className="font-display text-2xl font-black text-[#D97706] tabular-nums">
                      {soloBest}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 max-w-[280px] mx-auto text-left">
                  {[...(onlineRoom?.players ?? [])]
                    .sort((a, b) => b.score - a.score)
                    .map((p, idx) => (
                      <div
                        key={p.id}
                        className="px-3 py-2 rounded-xl bg-slate-100 border-2 border-[#131C33] flex items-center justify-between text-xs tabular-nums"
                      >
                        <span className="font-bold text-[#131C33] truncate">
                          {idx + 1}. {p.name}
                        </span>
                        <span className="font-display font-black text-[#D97706]">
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
                  className="w-full max-w-[220px] min-h-[48px] px-5 py-3 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                >
                  {isOnline ? t.restartForAll : t.playAgain}
                </button>
              )}
            </div>
          ) : activeQuestion ? (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="bg-[#131C33] border-2 border-[#0B1120] rounded-2xl py-8 px-4 text-center shadow-inner">
                <div className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight tabular-nums">
                  {activeQuestion.prompt}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {activeQuestion.options.map((opt, idx) => {
                  let btnStyle =
                    'bg-white hover:bg-[#FFF6D6] border-[#131C33] text-[#131C33] shadow-[0_3px_0_#131C33]';
                  let IconBadge: typeof Check | null = null;

                  if (!isOnline && soloFeedback) {
                    if (idx === soloQuestion.correctIndex) {
                      btnStyle =
                        'bg-[#34D366] border-[#131C33] text-[#131C33] shadow-[0_3px_0_#131C33]';
                      IconBadge = Check;
                    } else if (idx === soloFeedback.idx && !soloFeedback.ok) {
                      btnStyle = 'bg-[#FF5A4E] border-[#131C33] text-white shadow-[0_3px_0_#131C33]';
                      IconBadge = X;
                    }
                  } else if (isOnline && mb) {
                    if (
                      mb.phase === 'ROUND_END' &&
                      mb.question?.correctIndex !== null
                    ) {
                      if (idx === mb.question?.correctIndex) {
                        btnStyle =
                          'bg-[#34D366] border-[#131C33] text-[#131C33] shadow-[0_3px_0_#131C33]';
                        IconBadge = Check;
                      } else if (idx === onlinePicked) {
                        btnStyle =
                          'bg-[#FF5A4E] border-[#131C33] text-white shadow-[0_3px_0_#131C33]';
                        IconBadge = X;
                      }
                    } else if (idx === onlinePicked) {
                      btnStyle =
                        'bg-[#06D6FA] border-[#131C33] text-[#131C33] shadow-[0_3px_0_#131C33]';
                    }
                  }

                  return (
                    <button
                      key={`${opt}-${idx}`}
                      type="button"
                      onClick={() =>
                        isOnline
                          ? handleOnlineOptionTap(idx)
                          : handleSoloOptionTap(idx)
                      }
                      className={`min-h-[68px] rounded-2xl border-2 font-display text-2xl sm:text-3xl font-black tabular-nums flex items-center justify-center gap-2 transition-all active:translate-y-[1px] active:shadow-none cursor-pointer ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {IconBadge && <IconBadge className="w-5 h-5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        <div className="h-2 shrink-0" />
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
