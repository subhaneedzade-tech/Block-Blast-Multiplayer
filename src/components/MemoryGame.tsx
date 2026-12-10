import {
  Anchor,
  Aperture,
  ArrowLeft,
  Award,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Diamond,
  Flame,
  Ghost,
  Heart,
  KeyRound,
  Leaf,
  LogOut,
  Moon,
  Rocket,
  RotateCcw,
  Shield,
  Snowflake,
  Star,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import { soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface MemoryGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  level: number;
  maxUnlockedLevel: number;
  onSelectLevel: (level: number) => void;
  onCompleteLevel: (completedLevel: number) => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendOnlineFlip?: (index: number) => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

interface CardSymbol {
  id: string;
  Icon: typeof Star;
  color: string;
  bg: string;
}

const CARD_SYMBOLS: CardSymbol[] = [
  { id: 'crown', Icon: Crown, color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' },
  { id: 'flame', Icon: Flame, color: '#F43F5E', bg: 'rgba(244, 63, 94, 0.16)' },
  { id: 'diamond', Icon: Diamond, color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.16)' },
  { id: 'leaf', Icon: Leaf, color: '#10B981', bg: 'rgba(16, 185, 129, 0.16)' },
  { id: 'moon', Icon: Moon, color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.16)' },
  { id: 'sun', Icon: Sun, color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.16)' },
  { id: 'rocket', Icon: Rocket, color: '#FB7185', bg: 'rgba(251, 113, 133, 0.16)' },
  { id: 'anchor', Icon: Anchor, color: '#60A5FA', bg: 'rgba(96, 165, 250, 0.16)' },
  { id: 'heart', Icon: Heart, color: '#EF4444', bg: 'rgba(239, 68, 68, 0.16)' },
  { id: 'zap', Icon: Zap, color: '#EAB308', bg: 'rgba(234, 179, 8, 0.16)' },
  { id: 'snowflake', Icon: Snowflake, color: '#22D3EE', bg: 'rgba(34, 211, 238, 0.16)' },
  { id: 'shield', Icon: Shield, color: '#34D399', bg: 'rgba(52, 211, 153, 0.16)' },
  { id: 'key', Icon: KeyRound, color: '#F97316', bg: 'rgba(249, 115, 22, 0.16)' },
  { id: 'compass', Icon: Compass, color: '#818CF8', bg: 'rgba(129, 140, 248, 0.16)' },
  { id: 'ghost', Icon: Ghost, color: '#E2E8F0', bg: 'rgba(226, 232, 240, 0.16)' },
  { id: 'bell', Icon: Bell, color: '#FCD34D', bg: 'rgba(252, 211, 77, 0.16)' },
  { id: 'award', Icon: Award, color: '#2DD4BF', bg: 'rgba(45, 212, 191, 0.16)' },
  { id: 'aperture', Icon: Aperture, color: '#C084FC', bg: 'rgba(192, 132, 252, 0.16)' },
];

interface LevelSpec {
  cols: number;
  rows: number;
  pairs: number;
  peekMs: number;
}

function getLevelSpec(level: number): LevelSpec {
  if (level <= 1) return { cols: 2, rows: 2, pairs: 2, peekMs: 1400 };
  if (level === 2) return { cols: 3, rows: 2, pairs: 3, peekMs: 1300 };
  if (level === 3) return { cols: 4, rows: 2, pairs: 4, peekMs: 1200 };
  if (level === 4) return { cols: 4, rows: 3, pairs: 6, peekMs: 1100 };
  if (level === 5) return { cols: 4, rows: 4, pairs: 8, peekMs: 900 };
  if (level === 6) return { cols: 5, rows: 4, pairs: 10, peekMs: 750 };
  if (level === 7) return { cols: 6, rows: 4, pairs: 12, peekMs: 500 };
  if (level === 8) return { cols: 6, rows: 5, pairs: 15, peekMs: 0 };
  return { cols: 6, rows: 6, pairs: 18, peekMs: 0 };
}

interface MemoryCard {
  uid: number;
  symbolId: string;
}

function buildDeck(pairs: number, levelSeed: number): MemoryCard[] {
  const pool = [...CARD_SYMBOLS];
  // Rotate pool starting offset by level so symbols vary across chapters
  const offset = (levelSeed * 3) % pool.length;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  const chosen = rotated.slice(0, pairs);
  const deck: MemoryCard[] = [];
  let uid = 0;
  for (const sym of chosen) {
    deck.push({ uid: uid++, symbolId: sym.id });
    deck.push({ uid: uid++, symbolId: sym.id });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryGame({
  t,
  soundEnabled,
  onToggleSound,
  level,
  maxUnlockedLevel,
  onSelectLevel,
  onCompleteLevel,
  onBack,
  onlineRoom = null,
  clientId = null,
  onSendOnlineFlip,
  onLeaveRoom,
  onRestartRoom,
}: MemoryGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.memoryOnline);
  const memOnline = onlineRoom?.memoryOnline ?? null;

  const spec = useMemo(
    () =>
      isOnline
        ? { cols: 4, rows: 4, pairs: memOnline?.totalPairs ?? 8, peekMs: 0 }
        : getLevelSpec(level),
    [isOnline, memOnline?.totalPairs, level]
  );
  const [deck, setDeck] = useState<MemoryCard[]>(() =>
    buildDeck(spec.pairs, level)
  );
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedIndices, setMatchedIndices] = useState<Set<number>>(new Set());
  const [shakeIndices, setShakeIndices] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [isPeeking, setIsPeeking] = useState(!isOnline && spec.peekMs > 0);
  const [locked, setLocked] = useState(false);
  const [levelCompleted, setLevelCompleted] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const initLevel = useCallback(
    (targetLevel: number) => {
      clearAllTimers();
      const s = getLevelSpec(targetLevel);
      setDeck(buildDeck(s.pairs, targetLevel));
      setFlippedIndices([]);
      setMatchedIndices(new Set());
      setShakeIndices(new Set());
      setMoves(0);
      setLocked(false);
      setLevelCompleted(false);

      if (s.peekMs > 0) {
        setIsPeeking(true);
        const id = window.setTimeout(() => {
          setIsPeeking(false);
        }, s.peekMs);
        timersRef.current.push(id);
      } else {
        setIsPeeking(false);
      }
    },
    [clearAllTimers]
  );

  useEffect(() => {
    if (!isOnline) {
      initLevel(level);
    }
    return () => clearAllTimers();
  }, [isOnline, level, initLevel, clearAllTimers]);

  const handleCardTap = (index: number) => {
    if (isOnline && memOnline) {
      if (
        memOnline.phase !== 'PLAYING' ||
        memOnline.locked ||
        memOnline.turnPlayerId !== clientId
      ) {
        return;
      }
      if (
        memOnline.matchedIndices.includes(index) ||
        memOnline.flippedIndices.includes(index)
      ) {
        return;
      }
      soundFX.playPickup();
      onSendOnlineFlip?.(index);
      return;
    }

    if (isPeeking || locked || levelCompleted) return;
    if (matchedIndices.has(index) || flippedIndices.includes(index)) return;

    soundFX.playPickup();
    const nextFlipped = [...flippedIndices, index];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      const [firstIdx, secondIdx] = nextFlipped;
      setMoves((m) => m + 1);
      setLocked(true);

      if (deck[firstIdx].symbolId === deck[secondIdx].symbolId) {
        const timer = window.setTimeout(() => {
          setMatchedIndices((prev) => {
            const updated = new Set(prev);
            updated.add(firstIdx);
            updated.add(secondIdx);
            if (updated.size === deck.length) {
              setLevelCompleted(true);
              soundFX.playClear(2, 3);
              onCompleteLevel(level);
            } else {
              soundFX.playClear(1, 1);
            }
            return updated;
          });
          setFlippedIndices([]);
          setLocked(false);
        }, 260);
        timersRef.current.push(timer);
      } else {
        const shakeTimer = window.setTimeout(() => {
          soundFX.playInvalid();
          setShakeIndices(new Set([firstIdx, secondIdx]));
        }, 240);
        const hideTimer = window.setTimeout(() => {
          setShakeIndices(new Set());
          setFlippedIndices([]);
          setLocked(false);
        }, 720);
        timersRef.current.push(shakeTimer, hideTimer);
      }
    }
  };

  const starCount = useMemo(() => {
    const perfect = spec.pairs;
    if (moves <= Math.ceil(perfect * 1.4)) return 3;
    if (moves <= Math.ceil(perfect * 2.0)) return 2;
    return 1;
  }, [moves, spec.pairs]);

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-6">
      <div className="w-full max-w-[480px] flex-1 flex flex-col justify-between gap-3">
        {/* Top Bar with Prominent Level Indicator */}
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
              <div className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight truncate tabular-nums">
                {isOnline ? onlineRoom!.name : `${t.memoryLevelLabel} ${level}`}
              </div>
              <div className="text-xs text-slate-400">
                {t.memoryTitle} · {spec.cols}×{spec.rows}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <>
                <button
                  type="button"
                  disabled={level <= 1}
                  onClick={() => onSelectLevel(Math.max(1, level - 1))}
                  aria-label="Previous level"
                  className="min-w-[40px] min-h-[44px] px-2 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] disabled:opacity-35 border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={level >= maxUnlockedLevel}
                  onClick={() =>
                    onSelectLevel(Math.min(maxUnlockedLevel, level + 1))
                  }
                  aria-label="Next level"
                  className="min-w-[40px] min-h-[44px] px-2 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] disabled:opacity-35 border border-slate-700/70 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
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
                  if (isOnline) {
                    if (memOnline?.phase === 'FINISHED') onRestartRoom?.();
                    else setConfirmRestartOpen(true);
                  } else if (levelCompleted || moves === 0) {
                    soundFX.playPickup();
                    initLevel(level);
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

        {/* Stats Strip (Offline) / Player Turn Strip (Online) */}
        {!isOnline ? (
          <section className="grid grid-cols-2 gap-2.5 shrink-0">
            <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                {t.memoryPairs}
              </span>
              <span className="font-display text-xl font-bold text-emerald-400 tabular-nums">
                {matchedIndices.size / 2} / {spec.pairs}
              </span>
            </div>
            <div className="bg-[#161F33]/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                {t.memoryMoves}
              </span>
              <span className="font-display text-xl font-bold text-white tabular-nums">
                {moves}
              </span>
            </div>
          </section>
        ) : (
          <section className="space-y-2 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {onlineRoom!.players.map((p) => {
                const isTurn =
                  memOnline?.phase === 'PLAYING' &&
                  memOnline.turnPlayerId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-1 tabular-nums ${
                      isTurn
                        ? 'bg-emerald-500/15 border-emerald-400/70 text-white'
                        : 'bg-[#161F33]/85 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="font-display font-bold text-emerald-400">
                      {p.score}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="text-center text-xs font-bold">
              {memOnline?.phase === 'WAITING' ? (
                <span className="text-amber-300">{t.waitingFriend}</span>
              ) : memOnline?.phase === 'FINISHED' ? (
                <span className="text-emerald-400">{t.colorMatchMatchDone}</span>
              ) : memOnline?.turnPlayerId === clientId ? (
                <span className="text-emerald-400">{t.yourTurn}</span>
              ) : (
                <span className="text-slate-300">
                  {onlineRoom!.players.find(
                    (p) => p.id === memOnline?.turnPlayerId
                  )?.name ?? ''}{' '}
                  {t.playerTurnSuffix}
                </span>
              )}
            </div>
          </section>
        )}

        {/* Peek Indicator */}
        {!isOnline && (
          <div className="h-5 flex items-center justify-center shrink-0">
            {isPeeking && (
              <span className="text-xs font-semibold text-amber-300">
                {t.memoryPeekHint}
              </span>
            )}
          </div>
        )}

        {/* Card Grid */}
        <section className="relative flex-1 flex items-center justify-center min-h-0">
          <div
            className="grid gap-2 sm:gap-2.5 w-full"
            style={{
              gridTemplateColumns: `repeat(${spec.cols}, minmax(0, 1fr))`,
              maxWidth: spec.cols <= 3 ? '340px' : '440px',
            }}
          >
            {Array.from({
              length: isOnline ? memOnline?.totalCards ?? 16 : deck.length,
            }).map((_, idx) => {
              const isMatched = isOnline
                ? Boolean(memOnline?.matchedIndices.includes(idx))
                : matchedIndices.has(idx);
              const isFaceUp = isOnline
                ? Boolean(
                    isMatched || memOnline?.flippedIndices.includes(idx)
                  )
                : Boolean(
                    isPeeking || isMatched || flippedIndices.includes(idx)
                  );
              const isShaking = !isOnline && shakeIndices.has(idx);
              const symId = isOnline
                ? memOnline?.revealedSymbols[idx] ?? 'crown'
                : deck[idx].symbolId;
              const sym =
                CARD_SYMBOLS.find((s) => s.id === symId) ?? CARD_SYMBOLS[0];
              const Icon = sym.Icon;

              return (
                <button
                  key={isOnline ? `online-${idx}` : `${level}-${deck[idx].uid}`}
                  type="button"
                  onClick={() => handleCardTap(idx)}
                  aria-label={`Card ${idx + 1}`}
                  className={`relative aspect-[4/5] w-full perspective-800 cursor-pointer select-none focus-visible:outline-none ${
                    isShaking ? 'animate-card-shake' : ''
                  }`}
                >
                  <div
                    className={`relative w-full h-full preserve-3d transition-transform duration-300 ease-out ${
                      isFaceUp ? 'rotate-y-180' : ''
                    }`}
                  >
                    {/* Card Back (Face Down) */}
                    <div
                      className="absolute inset-0 backface-hidden rounded-xl sm:rounded-2xl bg-[#1A2640] hover:bg-[#223152] border border-slate-600/70 shadow-lg flex items-center justify-center"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.08) 0%, transparent 68%)',
                      }}
                    >
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-500/45 bg-slate-900/40 rotate-45 flex items-center justify-center">
                        <div className="w-2.5 h-2.5 rounded-sm bg-slate-400/50" />
                      </div>
                    </div>

                    {/* Card Front (Face Up) */}
                    <div
                      className={`absolute inset-0 backface-hidden rotate-y-180 rounded-xl sm:rounded-2xl border shadow-lg flex items-center justify-center transition-colors ${
                        isMatched
                          ? 'bg-[#132C28] border-emerald-400/70 animate-match-bounce'
                          : 'bg-[#F8FAFC] border-white'
                      }`}
                    >
                      <div
                        className="w-[62%] aspect-square rounded-xl flex items-center justify-center"
                        style={{
                          backgroundColor: isMatched
                            ? 'rgba(16, 185, 129, 0.2)'
                            : sym.bg,
                        }}
                      >
                        <Icon
                          className="w-[62%] h-[62%]"
                          style={{
                            color: isMatched ? '#34D399' : sym.color,
                          }}
                        />
                      </div>
                      {isMatched && (
                        <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Online Waiting Overlay */}
          {isOnline && memOnline?.phase === 'WAITING' && (
            <div className="absolute inset-0 z-20 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-5 text-center">
              <div className="font-display text-lg font-bold text-white mb-1">
                {t.waitingFriend}
              </div>
              <div className="text-xs text-slate-400">
                {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
              </div>
            </div>
          )}

          {/* Level Complete / Online Match Finished Modal */}
          {((!isOnline && levelCompleted) ||
            (isOnline && memOnline?.phase === 'FINISHED')) && (
            <div className="absolute inset-0 z-30 rounded-2xl bg-[#090E1A]/90 flex flex-col items-center justify-center p-6 text-center animate-modal-enter">
              {isOnline && onlineRoom ? (
                <>
                  <Crown className="w-10 h-10 text-amber-400 mb-2" />
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-3">
                    {t.colorMatchMatchDone}
                  </h2>
                  <div className="w-full max-w-[260px] mb-5 bg-[#161F33] border border-slate-700 rounded-xl p-3 space-y-1.5 text-left">
                    {[...onlineRoom.players]
                      .sort((a, b) => b.score - a.score)
                      .map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between text-xs tabular-nums"
                        >
                          <span className="truncate text-slate-200">
                            {idx + 1}. {p.name}
                          </span>
                          <span className="font-bold text-amber-400">
                            {p.score}
                          </span>
                        </div>
                      ))}
                  </div>
                  {myPlayer?.isHost ? (
                    <button
                      type="button"
                      onClick={onRestartRoom}
                      className="w-full max-w-[220px] min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 hover:bg-white font-display text-sm font-bold text-slate-950 cursor-pointer"
                    >
                      {t.restartForAll}
                    </button>
                  ) : (
                    <div className="text-xs text-slate-400">
                      {t.waitingForHost}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 mb-3">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-8 h-8 ${
                          s <= starCount
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-xs font-semibold text-emerald-400 mb-1 tabular-nums">
                    {t.memoryLevelLabel} {level}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-2">
                    {t.memoryLevelComplete}
                  </h2>
                  <p className="text-xs text-slate-300 mb-6 tabular-nums">
                    {t.memoryMoves}: {moves} · {t.memoryPairs}: {spec.pairs}
                  </p>
                  <div className="w-full max-w-[240px] flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectLevel(level + 1)}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 font-display text-sm font-bold text-slate-950 cursor-pointer whitespace-nowrap"
                    >
                      {t.memoryNextLevel} · {level + 1}
                    </button>
                    <button
                      type="button"
                      onClick={() => initLevel(level)}
                      className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-display text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {t.memoryReplayLevel}
                    </button>
                  </div>
                </>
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
            soundFX.playPickup();
            initLevel(level);
          }
        }}
      />
    </div>
  );
}
