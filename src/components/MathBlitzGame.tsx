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
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                {isOnline ? onlineRoom!.name : t.mathTitle}
              </h1>
              {isOnline && mb && (
                <div className="text-[11px] text-slate-400 truncate">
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

        {/* HUD Bar */}
        <section className="grid grid-cols-3 gap-2 shrink-0">
          <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">{t.score}</span>
            <span className="font-display text-lg font-extrabold text-white tabular-nums">
              {isOnline ? myPlayer?.score ?? 0 : soloScore}
            </span>
          </div>

          <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-3 py-2 flex items-center justify-between">
            <Clock className="w-4 h-4 text-sky-400" />
            <span
              className={`font-display text-lg font-extrabold tabular-nums ${
                (isOnline ? Math.ceil(onlineMsLeft / 1000) : soloTimeLeft) <= 5
                  ? 'text-rose-400'
                  : 'text-sky-300'
              }`}
            >
              {isOnline
                ? `${Math.ceil(onlineMsLeft / 1000)}s`
                : `${soloTimeLeft}s`}
            </span>
          </div>

          <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-3 py-2 flex items-center justify-between">
            {isOnline ? (
              <>
                <Calculator className="w-4 h-4 text-amber-400" />
                <span className="font-display text-sm font-bold text-amber-300 tabular-nums">
                  {mb?.round ?? 1}/{mb?.maxRounds ?? 10}
                </span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 text-amber-400" />
                <span className="font-display text-sm font-bold text-amber-300 tabular-nums">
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
                  className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-1 tabular-nums ${
                    ans?.answered
                      ? ans.correct === true
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                        : ans.correct === false
                        ? 'bg-rose-500/15 border-rose-400/60 text-rose-200'
                        : 'bg-sky-500/15 border-sky-400/50 text-white'
                      : 'bg-[#161F33]/85 border-slate-800 text-slate-300'
                  }`}
                >
                  <span className="truncate font-semibold">{p.name}</span>
                  <span className="font-display font-bold text-amber-400">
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
            <div className="bg-[#161F33]/95 border border-slate-800 rounded-3xl p-6 text-center space-y-2">
              <div className="font-display text-lg font-bold text-white">
                {t.waitingFriend}
              </div>
              <p className="text-xs text-slate-400">
                {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
              </p>
            </div>
          ) : (isOnline && mb?.phase === 'FINISHED') ||
            (!isOnline && soloGameOver) ? (
            <div className="bg-[#161F33]/95 border border-slate-800 rounded-3xl p-6 text-center space-y-4 animate-modal-enter">
              <Crown className="w-10 h-10 text-amber-400 mx-auto" />
              <h2 className="font-display text-3xl font-extrabold text-white">
                {t.gameOver}
              </h2>

              {!isOnline ? (
                <div className="grid grid-cols-2 gap-3 max-w-[260px] mx-auto">
                  <div className="bg-[#0D1321] border border-slate-800 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">{t.score}</div>
                    <div className="font-display text-2xl font-bold text-white tabular-nums">
                      {soloScore}
                    </div>
                  </div>
                  <div className="bg-[#0D1321] border border-slate-800 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">{t.bestScore}</div>
                    <div className="font-display text-2xl font-bold text-amber-400 tabular-nums">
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
                        className="px-3 py-2 rounded-xl bg-[#0D1321] border border-slate-800 flex items-center justify-between text-xs tabular-nums"
                      >
                        <span className="font-semibold text-slate-200 truncate">
                          {idx + 1}. {p.name}
                        </span>
                        <span className="font-display font-bold text-amber-400">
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
                  className="w-full max-w-[220px] min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 hover:bg-white font-display text-sm font-bold text-slate-950 cursor-pointer"
                >
                  {isOnline ? t.restartForAll : t.playAgain}
                </button>
              )}
            </div>
          ) : activeQuestion ? (
            <div className="bg-[#161F33]/95 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl">
              <div className="bg-[#0D1321] border border-slate-800 rounded-2xl py-8 px-4 text-center">
                <div className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight tabular-nums">
                  {activeQuestion.prompt}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {activeQuestion.options.map((opt, idx) => {
                  let btnStyle =
                    'bg-[#0D1321] hover:bg-[#1A2540] border-slate-700/80 text-white';
                  let IconBadge: typeof Check | null = null;

                  if (!isOnline && soloFeedback) {
                    if (idx === soloQuestion.correctIndex) {
                      btnStyle =
                        'bg-emerald-500/20 border-emerald-400 text-emerald-200';
                      IconBadge = Check;
                    } else if (idx === soloFeedback.idx && !soloFeedback.ok) {
                      btnStyle = 'bg-rose-500/20 border-rose-400 text-rose-200';
                      IconBadge = X;
                    }
                  } else if (isOnline && mb) {
                    if (
                      mb.phase === 'ROUND_END' &&
                      mb.question?.correctIndex !== null
                    ) {
                      if (idx === mb.question?.correctIndex) {
                        btnStyle =
                          'bg-emerald-500/25 border-emerald-400 text-emerald-200';
                        IconBadge = Check;
                      } else if (idx === onlinePicked) {
                        btnStyle =
                          'bg-rose-500/25 border-rose-400 text-rose-200';
                        IconBadge = X;
                      }
                    } else if (idx === onlinePicked) {
                      btnStyle =
                        'bg-sky-500/25 border-sky-400 text-sky-200';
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
                      className={`min-h-[68px] rounded-2xl border-2 font-display text-2xl sm:text-3xl font-extrabold tabular-nums flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${btnStyle}`}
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
