import {
  ArrowLeft,
  Check,
  Clock,
  Crown,
  EyeOff,
  LogOut,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type RgbColor,
  computeColorSimilarity,
  generateRandomTargetColor,
  generateRandomTargetThreshold,
  hslToRgb,
  rgbToHex,
} from '../game/colorMatchCore';
import type { Translations } from '../game/i18n';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ColorPalettePicker } from './ColorPalettePicker';
import { ConfirmDialog } from './ConfirmDialog';

interface ColorMatchGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  // Online Multiplayer props (optional)
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  serverOffsetMs?: number;
  onSendColorDraft?: (color: RgbColor) => void;
  onSendColorSubmit?: (color: RgbColor) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

type SoloPhase = 'SHOWING' | 'GUESSING' | 'RESULT';

const BEST_STORAGE_KEY = 'blok_blast_colormatch_best_v1';

function loadBestColorScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_STORAGE_KEY);
    const val = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function ColorMatchGame({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom = null,
  clientId = null,
  serverOffsetMs = 0,
  onSendColorDraft,
  onSendColorSubmit,
  onLeaveRoom,
  onRestartRoom,
}: ColorMatchGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.colorMatch);
  const cm = onlineRoom?.colorMatch ?? null;

  // Shared palette picker state
  const [hue, setHue] = useState(200);
  const [sat, setSat] = useState(80);
  const [light, setLight] = useState(50);
  const currentRgb = useMemo(() => hslToRgb(hue, sat, light), [hue, sat, light]);
  const currentHex = useMemo(() => rgbToHex(currentRgb), [currentRgb]);

  // Solo state
  const [soloRound, setSoloRound] = useState(1);
  const [soloScore, setSoloScore] = useState(0);
  const [soloBest, setSoloBest] = useState(() => loadBestColorScore());
  const [soloPhase, setSoloPhase] = useState<SoloPhase>('SHOWING');
  const [soloTarget, setSoloTarget] = useState<RgbColor>(() =>
    generateRandomTargetColor()
  );
  const [soloTargetThreshold, setSoloTargetThreshold] = useState<number>(() =>
    generateRandomTargetThreshold()
  );
  const [soloShowMsLeft, setSoloShowMsLeft] = useState(3000);
  const [soloResultSim, setSoloResultSim] = useState<number>(0);
  const [isLeavingAnimation, setIsLeavingAnimation] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  // Online countdown & draft throttling
  const [onlineMsLeft, setOnlineMsLeft] = useState(0);
  const lastDraftSentAtRef = useRef(0);
  const soloTimersRef = useRef<number[]>([]);

  const clearSoloTimers = useCallback(() => {
    for (const id of soloTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    soloTimersRef.current = [];
  }, []);

  const startSoloRound = useCallback(
    (roundNumber: number, resetScore: boolean) => {
      clearSoloTimers();
      setIsLeavingAnimation(false);
      if (resetScore) {
        setSoloScore(0);
      }
      setSoloRound(roundNumber);
      setSoloTarget(generateRandomTargetColor());
      setSoloTargetThreshold(generateRandomTargetThreshold());
      setSoloPhase('SHOWING');
      setSoloShowMsLeft(3000);
      soundFX.playPickup();

      const startedAt = Date.now();
      const tickId = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const left = Math.max(0, 3000 - elapsed);
        setSoloShowMsLeft(left);
        if (left <= 450) {
          setIsLeavingAnimation(true);
        }
      }, 60);

      const endId = window.setTimeout(() => {
        window.clearInterval(tickId);
        setIsLeavingAnimation(false);
        setSoloPhase('GUESSING');
      }, 3000);

      soloTimersRef.current.push(tickId, endId);
    },
    [clearSoloTimers]
  );

  useEffect(() => {
    if (!isOnline) {
      startSoloRound(1, true);
    }
    return () => clearSoloTimers();
  }, [isOnline, startSoloRound, clearSoloTimers]);

  // Online phase countdown & vanish animation near end of SHOWING
  useEffect(() => {
    if (!isOnline || !cm || !cm.phaseDeadline) {
      setOnlineMsLeft(0);
      setIsLeavingAnimation(false);
      return;
    }

    const tick = () => {
      const serverNow = Date.now() + serverOffsetMs;
      const left = Math.max(0, cm.phaseDeadline! - serverNow);
      setOnlineMsLeft(left);
      setIsLeavingAnimation(cm.phase === 'SHOWING' && left <= 450);
    };
    tick();
    const id = window.setInterval(tick, 60);
    return () => window.clearInterval(id);
  }, [isOnline, cm, serverOffsetMs]);

  // Reset palette when a new online round starts
  const lastRoundSeenRef = useRef<number>(0);
  useEffect(() => {
    if (!cm) return;
    if (cm.round !== lastRoundSeenRef.current) {
      lastRoundSeenRef.current = cm.round;
      setHue(200);
      setSat(80);
      setLight(50);
    }
  }, [cm]);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const mySubmission = useMemo(() => {
    if (!cm || !clientId) return null;
    return cm.submissions.find((s) => s.playerId === clientId) ?? null;
  }, [cm, clientId]);

  const handlePaletteChange = (next: {
    hue: number;
    sat: number;
    light: number;
    rgb: RgbColor;
  }) => {
    setHue(next.hue);
    setSat(next.sat);
    setLight(next.light);

    if (isOnline && cm?.phase === 'GUESSING' && !mySubmission?.locked) {
      const now = Date.now();
      if (now - lastDraftSentAtRef.current > 120) {
        lastDraftSentAtRef.current = now;
        onSendColorDraft?.(next.rgb);
      }
    }
  };

  const handleSoloConfirm = () => {
    if (soloPhase !== 'GUESSING') return;
    const sim = computeColorSimilarity(soloTarget, currentRgb);
    setSoloResultSim(sim);
    setSoloPhase('RESULT');

    if (sim >= soloTargetThreshold) {
      const updated = soloScore + sim;
      setSoloScore(updated);
      if (updated > soloBest) {
        setSoloBest(updated);
        try {
          window.localStorage.setItem(BEST_STORAGE_KEY, String(updated));
        } catch {
          // ignore
        }
      }
      soundFX.playClear(1, 2);
    } else {
      soundFX.playInvalid();
    }
  };

  const handleOnlineConfirm = () => {
    if (!isOnline || cm?.phase !== 'GUESSING' || mySubmission?.locked) return;
    soundFX.playPlace();
    onSendColorSubmit?.(currentRgb);
  };

  const activePhase = isOnline ? cm!.phase : soloPhase;
  const activeThreshold = isOnline
    ? cm?.targetThreshold ?? 65
    : soloTargetThreshold;
  const displayRound = isOnline ? `${cm!.round}/${cm!.maxRounds}` : `${soloRound}`;
  const secondsLeft = isOnline
    ? Math.ceil(onlineMsLeft / 1000)
    : Math.ceil(soloShowMsLeft / 1000);

  const targetColorHex = useMemo(() => {
    if (isOnline) {
      return cm?.targetColor ? rgbToHex(cm.targetColor) : '#1E293B';
    }
    return rgbToHex(soloTarget);
  }, [isOnline, cm?.targetColor, soloTarget]);

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6">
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
                {isOnline ? onlineRoom!.name : t.colorMatchTitle}
              </h1>
              {isOnline && (
                <div className="text-[11px] font-bold text-white/85 truncate">
                  {t.colorMatchTitle}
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
                  if (activePhase === 'FINISHED' || (!isOnline && activePhase === 'RESULT' && soloResultSim < activeThreshold)) {
                    if (isOnline) {
                      onRestartRoom?.();
                    } else {
                      startSoloRound(1, true);
                    }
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

        {/* Top HUD Strip: Round + 65%+ Target + Score/Timer */}
        <section className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t.colorMatchRound} {displayRound}
            </div>
            <div className="font-display text-lg font-black text-[#D97706] tabular-nums">
              {t.colorMatchTargetPrefix}: {activeThreshold}%+
            </div>
          </div>

          <div className="flex items-center gap-3">
            {((!isOnline && soloPhase === 'SHOWING') ||
              (isOnline &&
                cm?.phaseDeadline &&
                (cm.phase === 'SHOWING' ||
                  cm.phase === 'GUESSING' ||
                  cm.phase === 'RESULT'))) && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-[#131C33] font-mono-code text-sm font-black tabular-nums ${
                  secondsLeft <= 3
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-[#06D6FA] text-[#131C33]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{secondsLeft}s</span>
              </div>
            )}

            {!isOnline && (
              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-500">
                  {t.score} · {t.bestScore}: {soloBest}
                </div>
                <div className="font-display text-xl font-black text-[#131C33] tabular-nums">
                  {soloScore}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Online Player Status Strip (never reveals other players' colors until RESULT!) */}
        {isOnline && onlineRoom && cm && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
            {onlineRoom.players.map((p) => {
              const sub = cm.submissions.find((s) => s.playerId === p.id);
              const isMe = p.id === clientId;
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 rounded-xl border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs flex items-center justify-between gap-1.5 tabular-nums ${
                    isMe
                      ? 'bg-[#FFF6D6] text-[#131C33]'
                      : 'bg-[#FFFDF5] text-[#131C33]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold">{p.name}</div>
                    {cm.phase === 'GUESSING' && (
                      <div
                        className={`text-[10px] font-bold ${
                          sub?.locked ? 'text-[#16A34A]' : 'text-slate-500'
                        }`}
                      >
                        {sub?.locked
                          ? t.colorMatchLocked
                          : t.colorMatchPickingStatus}
                      </div>
                    )}
                  </div>
                  <span className="font-display font-black text-[#D97706] shrink-0">
                    {p.score}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {/* Main Center Arena */}
        <section className="flex-1 flex flex-col justify-center gap-4 min-h-0">
          {/* WAITING FOR FRIEND (ONLINE) */}
          {activePhase === 'WAITING' && (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-2xl p-6 text-center space-y-2">
              <div className="font-display text-lg font-extrabold text-[#131C33]">
                {t.waitingFriend}
              </div>
              <p className="text-xs font-semibold text-slate-600">
                {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
              </p>
            </div>
          )}

          {/* PHASE 1: SHOWING TARGET COLOR FOR 3 SECONDS */}
          {activePhase === 'SHOWING' && (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-2xl p-5 flex flex-col items-center gap-4 animate-card-enter">
              <div className="text-sm font-display font-extrabold text-[#131C33]">
                {t.colorMatchMemorize}
              </div>

              <div
                className={`w-full h-52 sm:h-60 rounded-2xl border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] transition-all duration-400 ease-in ${
                  isLeavingAnimation
                    ? 'scale-75 opacity-0 -translate-y-4'
                    : 'scale-100 opacity-100 translate-y-0'
                }`}
                style={{ backgroundColor: targetColorHex }}
              />

              <div className="w-full h-3 rounded-full bg-slate-200 border border-[#131C33] overflow-hidden">
                <div
                  className="h-full bg-[#FFD22E] transition-[width] duration-75 ease-linear"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((isOnline ? onlineMsLeft : soloShowMsLeft) / 3000) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* PHASE 2: GUESSING WITH WHITE-TO-BLACK FULL SPECTRUM PALETTE */}
          {activePhase === 'GUESSING' && (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-2xl p-4 sm:p-5 space-y-4">
              {/* Hidden Target + Live Your Color Comparison Preview */}
              <div className="grid grid-cols-2 gap-3">
                <div className="h-20 rounded-xl bg-[#131C33] border-2 border-[#0B1120] flex flex-col items-center justify-center gap-1">
                  <EyeOff className="w-5 h-5 text-slate-300" />
                  <span className="text-[11px] font-bold text-slate-300">
                    {t.colorMatchTargetWas}
                  </span>
                </div>

                <div
                  className="h-20 rounded-xl border-2 border-[#131C33] flex flex-col items-center justify-end p-2 shadow-inner"
                  style={{ backgroundColor: currentHex }}
                >
                  <span className="px-2 py-0.5 rounded bg-[#131C33]/80 text-[10px] font-bold text-white">
                    {t.colorMatchYourColor}
                  </span>
                </div>
              </div>

              <div className="text-xs font-bold text-slate-600 text-center">
                {t.colorMatchPickPrompt}
              </div>

              <ColorPalettePicker
                hue={hue}
                sat={sat}
                light={light}
                disabled={isOnline && Boolean(mySubmission?.locked)}
                onChange={handlePaletteChange}
              />

              <button
                type="button"
                disabled={isOnline && Boolean(mySubmission?.locked)}
                onClick={isOnline ? handleOnlineConfirm : handleSoloConfirm}
                className={`w-full min-h-[50px] px-6 py-3 rounded-xl border-2 border-[#131C33] font-display text-base font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 ${
                  isOnline && mySubmission?.locked
                    ? 'bg-[#E6FCEF] text-[#16A34A] cursor-default'
                    : 'bg-[#FFD22E] hover:bg-[#FFDF5E] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none text-[#131C33]'
                }`}
              >
                <Check className="w-5 h-5 shrink-0" />
                <span>
                  {isOnline && mySubmission?.locked
                    ? t.colorMatchLocked
                    : t.colorMatchConfirm}
                </span>
              </button>
            </div>
          )}

          {/* PHASE 3: SOLO RESULT */}
          {!isOnline && activePhase === 'RESULT' && (
            <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-2xl p-5 text-center space-y-4 animate-modal-enter">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div
                    className="h-28 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33]"
                    style={{ backgroundColor: targetColorHex }}
                  />
                  <div className="text-xs font-extrabold text-[#131C33]">
                    {t.colorMatchTargetWas}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div
                    className="h-28 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33]"
                    style={{ backgroundColor: currentHex }}
                  />
                  <div className="text-xs font-extrabold text-[#131C33]">
                    {t.colorMatchYourColor}
                  </div>
                </div>
              </div>

              <div>
                <div
                  className={`font-display text-4xl font-black tabular-nums ${
                    soloResultSim >= activeThreshold
                      ? 'text-[#16A34A]'
                      : 'text-rose-600'
                  }`}
                >
                  {soloResultSim}%
                </div>
                <div className="text-xs font-bold text-slate-600 mt-1">
                  {soloResultSim >= activeThreshold
                    ? t.colorMatchPassed.replace('{n}', String(activeThreshold))
                    : t.colorMatchFailed.replace('{n}', String(activeThreshold))}
                </div>
              </div>

              {soloResultSim >= activeThreshold ? (
                <button
                  type="button"
                  onClick={() => startSoloRound(soloRound + 1, false)}
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all font-display text-base font-extrabold text-[#131C33] cursor-pointer whitespace-nowrap"
                >
                  {t.colorMatchNextRound} · {soloRound + 1}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startSoloRound(1, true)}
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all font-display text-base font-extrabold text-[#131C33] cursor-pointer whitespace-nowrap"
                >
                  {t.playAgain}
                </button>
              )}
            </div>
          )}

          {/* PHASE 3 & 4: ONLINE RESULT / FINISHED */}
          {isOnline &&
            cm &&
            (activePhase === 'RESULT' || activePhase === 'FINISHED') && (
              <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] rounded-2xl p-5 space-y-4 animate-modal-enter">
                {/* Target Color Reveal */}
                <div className="flex items-center gap-3.5 p-3 rounded-xl bg-slate-100 border-2 border-[#131C33]">
                  <div
                    className="w-16 h-16 rounded-xl border-2 border-[#131C33] shrink-0 shadow-xs"
                    style={{ backgroundColor: targetColorHex }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-500">
                      {t.colorMatchTargetWas}
                    </div>
                    <div className="font-display text-lg font-black text-[#131C33]">
                      {activePhase === 'FINISHED'
                        ? t.colorMatchMatchDone
                        : cm.roundWinnerId
                        ? `${t.colorMatchWinner}: ${
                            onlineRoom!.players.find(
                              (p) => p.id === cm.roundWinnerId
                            )?.name ?? ''
                          }`
                        : t.colorMatchTie}
                    </div>
                  </div>
                </div>

                {/* All Players' Color Results */}
                <div className="space-y-2">
                  {[...onlineRoom!.players]
                    .sort((a, b) => {
                      if (activePhase === 'FINISHED') return b.score - a.score;
                      const sa =
                        cm.submissions.find((s) => s.playerId === a.id)
                          ?.similarity ?? 0;
                      const sb =
                        cm.submissions.find((s) => s.playerId === b.id)
                          ?.similarity ?? 0;
                      return sb - sa;
                    })
                    .map((p, idx) => {
                      const sub = cm.submissions.find(
                        (s) => s.playerId === p.id
                      );
                      const swatchHex = sub?.color
                        ? rgbToHex(sub.color)
                        : '#1E293B';
                      const sim = sub?.similarity ?? 0;
                      const isWinner =
                        activePhase === 'FINISHED'
                          ? idx === 0
                          : cm.roundWinnerId === p.id;

                      return (
                        <div
                          key={p.id}
                          className={`p-3 rounded-xl border-2 border-[#131C33] flex items-center justify-between gap-3 ${
                            isWinner
                              ? 'bg-[#E6FCEF]'
                              : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-lg border-2 border-[#131C33] shrink-0"
                              style={{ backgroundColor: swatchHex }}
                            />
                            <div className="min-w-0">
                              <div className="font-display text-sm font-extrabold text-[#131C33] flex items-center gap-1.5 truncate">
                                {isWinner && (
                                  <Crown className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                )}
                                <span className="truncate">{p.name}</span>
                              </div>
                              <div className="text-xs font-semibold text-slate-600 tabular-nums">
                                {t.colorMatchAccuracy}:{' '}
                                <span
                                  className={`font-black ${
                                    sim >= activeThreshold
                                      ? 'text-[#16A34A]'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {sim}%
                                </span>{' '}
                                · +{sub?.pointsEarned ?? 0}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="flex items-center gap-1 font-display text-base font-black text-[#D97706] tabular-nums">
                              <Trophy className="w-3.5 h-3.5" />
                              <span>{p.score}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {activePhase === 'FINISHED' && (
                  <div className="pt-1">
                    {myPlayer?.isHost ? (
                      <button
                        type="button"
                        onClick={onRestartRoom}
                        className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all font-display text-base font-extrabold text-[#131C33] cursor-pointer whitespace-nowrap"
                      >
                        {t.restartForAll}
                      </button>
                    ) : (
                      <div className="text-xs font-semibold text-slate-600 text-center">
                        {t.waitingForHost}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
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
          if (isOnline) {
            onRestartRoom?.();
          } else {
            startSoloRound(1, true);
          }
        }}
      />
    </div>
  );
}
