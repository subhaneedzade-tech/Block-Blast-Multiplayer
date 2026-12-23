import { Anchor, Bomb, Ship, Swords, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FriendshipRecord, PlayerProfile } from '../game/accountService';
import type { Translations } from '../game/i18n';
import {
  type PlayerArsenal,
  SeaAttackError,
  type VesselTier,
  launchMenuAttack,
} from '../game/seaAttackService';
import { haptics, soundFX } from '../game/soundFx';

interface ArsenalModalProps {
  open: boolean;
  t: Translations;
  profile: PlayerProfile;
  arsenal: PlayerArsenal;
  friendships: FriendshipRecord[];
  onClose: () => void;
  onOpenFriends: () => void;
}

export function ArsenalModal({
  open,
  t,
  profile,
  arsenal,
  friendships,
  onClose,
  onOpenFriends,
}: ArsenalModalProps) {
  const [selectedTier, setSelectedTier] = useState<VesselTier | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setSelectedTier(null);
      setFeedback(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => {
      const isReq = f.requesterId === profile.uid;
      return {
        uid: isReq ? f.recipientId : f.requesterId,
        username: isReq ? f.recipientUsername : f.requesterUsername,
      };
    });

  const tiers: {
    tier: VesselTier;
    count: number;
    name: string;
    rarity: string;
    desc: string;
    badgeBg: string;
    cardBg: string;
  }[] = [
    {
      tier: 'boat',
      count: arsenal.boatCount,
      name: t.arsenalBoatName,
      rarity: t.arsenalBoatRarity,
      desc: t.arsenalBoatDesc,
      badgeBg: 'bg-[#FDBA74]',
      cardBg: 'bg-white',
    },
    {
      tier: 'boot',
      count: arsenal.bootCount,
      name: t.arsenalBootName,
      rarity: t.arsenalBootRarity,
      desc: t.arsenalBootDesc,
      badgeBg: 'bg-[#06D6FA]',
      cardBg: 'bg-[#F0FDFF]',
    },
    {
      tier: 'ship',
      count: arsenal.shipCount,
      name: t.arsenalShipName,
      rarity: t.arsenalShipRarity,
      desc: t.arsenalShipDesc,
      badgeBg: 'bg-[#FFD22E]',
      cardBg: 'bg-[#FFFBEB]',
    },
  ];

  const handleLaunchOnFriend = async (friend: {
    uid: string;
    username: string;
  }) => {
    if (!selectedTier || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await launchMenuAttack(profile, friend, selectedTier, arsenal);
      soundFX.playClear(1, 1);
      haptics.playPlace();
      setFeedback({
        kind: 'ok',
        text: `@${friend.username} · ${t.attackSentNotice}`,
      });
      setSelectedTier(null);
    } catch (err) {
      soundFX.playInvalid();
      const text =
        err instanceof SeaAttackError && err.code === 'NO_ITEM'
          ? t.attackNoItemsErr
          : err instanceof Error
          ? err.message
          : 'Error';
      setFeedback({ kind: 'err', text });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arsenal-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B1120]/82 flex items-center justify-center px-4 py-6 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[410px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-4 sm:p-5 shadow-[0_8px_0_#131C33] animate-modal-enter flex flex-col gap-3.5"
      >
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] text-[#131C33] flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <h2
              id="arsenal-modal-title"
              className="font-display text-lg font-extrabold text-[#131C33] truncate"
            >
              {t.arsenalTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <p className="text-xs font-semibold text-slate-600 leading-relaxed">
          {t.arsenalEmptyHint}
        </p>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-xl border-2 border-[#131C33] text-xs font-bold ${
              feedback.kind === 'ok'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {tiers.map((item) => {
            const isSelected = selectedTier === item.tier;
            return (
              <div
                key={item.tier}
                className={`p-3 rounded-2xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] ${item.cardBg}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shrink-0 ${item.badgeBg}`}
                    >
                      {item.tier === 'boat' ? (
                        <Bomb className="w-5 h-5" />
                      ) : item.tier === 'boot' ? (
                        <Anchor className="w-5 h-5" />
                      ) : (
                        <Ship className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display text-sm font-extrabold text-[#131C33]">
                          {item.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md border border-[#131C33] text-[10px] font-extrabold text-[#131C33] ${item.badgeBg}`}
                        >
                          {item.rarity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-[#131C33] text-white font-display text-xs font-extrabold tabular-nums">
                      ×{item.count}
                    </span>
                    <button
                      type="button"
                      disabled={item.count < 1 || busy}
                      onClick={() => {
                        setSelectedTier(isSelected ? null : item.tier);
                        setFeedback(null);
                        soundFX.playPickup();
                      }}
                      className={`min-h-[34px] px-2.5 rounded-lg border-2 border-[#131C33] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                        isSelected
                          ? 'bg-[#FF5A4E] text-white'
                          : 'bg-[#FFD22E] hover:bg-[#FFDF5E] text-[#131C33]'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>{t.attackBtn}</span>
                    </button>
                  </div>
                </div>

                {/* Inline Target Friend Selector */}
                {isSelected && (
                  <div className="mt-2.5 pt-2.5 border-t-2 border-dashed border-slate-300">
                    {acceptedFriends.length === 0 ? (
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                        <span>{t.friendsEmptyList}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenFriends();
                          }}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#06D6FA] border-2 border-[#131C33] text-[11px] font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{t.friendsTabAdd}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {acceptedFriends.map((friend) => (
                          <button
                            key={friend.uid}
                            type="button"
                            disabled={busy}
                            onClick={() => void handleLaunchOnFriend(friend)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-white hover:bg-[#FFDF5E] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>@{friend.username}</span>
                            <Swords className="w-3.5 h-3.5 text-[#DC2626]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
