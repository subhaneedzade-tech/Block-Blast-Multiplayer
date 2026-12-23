import {
  Anchor,
  ArrowLeft,
  Bomb,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Gamepad2,
  LogOut,
  Pencil,
  Search,
  Ship,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AVATAR_COLORS,
  AVATAR_PRESETS,
  AccountServiceError,
  type FriendshipRecord,
  type PlayerProfile,
  acceptFriendRequest,
  compressProfileImage,
  fetchPlayerProfile,
  lookupProfileByUsername,
  normalizeUsername,
  removeFriendship,
  sendFriendRequestToProfile,
  updatePlayerProfile,
} from '../game/accountService';
import type { Translations } from '../game/i18n';
import {
  type MenuAttackRecord,
  type PlayerArsenal,
  SeaAttackError,
  type VesselTier,
  formatRemainingDuration,
  launchMenuAttack,
} from '../game/seaAttackService';
import { haptics, soundFX } from '../game/soundFx';
import type { FriendPresence, RoomGameType } from '../game/useRoomClient';
import { AvatarPresetGlyph, PlayerAvatar } from './PlayerAvatar';

export type FriendsModalView = 'hub' | 'editProfile' | 'friends';

function getGameDisplayName(gameType: RoomGameType, t: Translations): string {
  switch (gameType) {
    case 'block_blast':
      return t.appTitle;
    case '2048':
      return t.game2048Title;
    case 'chess':
      return t.chessTitle;
    case 'memory':
      return t.memoryTitle;
    case 'color_match':
      return t.colorMatchTitle;
    case 'tictactoe':
      return t.tttTitle;
    case 'connect4':
      return t.c4Title;
    case 'checkers':
      return t.checkersTitle;
    case 'rocket_league':
      return t.rocketTitle;
    case 'raft_duel':
      return t.raftTitle;
    case 'monopoly':
      return t.monopolyTitle;
  }
}

interface FriendsModalProps {
  open: boolean;
  initialView?: 'hub' | 'friends' | 'attacks';
  t: Translations;
  profile: PlayerProfile;
  friendships: FriendshipRecord[];
  arsenal: PlayerArsenal;
  incomingAttacks: MenuAttackRecord[];
  outgoingAttacks: MenuAttackRecord[];
  onlineFriends: Record<string, FriendPresence>;
  outgoingInviteTargetUid: string | null;
  onSendGameInvite: (payload: {
    targetUid: string;
    gameType: RoomGameType;
    roomId: string | null;
    kind: 'invite' | 'join_request';
  }) => void;
  onProfileUpdated: (patch: Partial<PlayerProfile>) => void;
  onClose: () => void;
  onRequestLogout: () => void;
}

export function FriendsModal({
  open,
  initialView = 'hub',
  t,
  profile,
  friendships,
  arsenal,
  incomingAttacks,
  outgoingAttacks,
  onlineFriends,
  outgoingInviteTargetUid,
  onSendGameInvite,
  onProfileUpdated,
  onClose,
  onRequestLogout,
}: FriendsModalProps) {
  const [view, setView] = useState<FriendsModalView>(
    initialView === 'attacks' ? 'friends' : initialView
  );
  const [friendsTab, setFriendsTab] = useState<'add' | 'list' | 'attacks'>(
    initialView === 'attacks' ? 'attacks' : 'add'
  );
  const [attackPickerUid, setAttackPickerUid] = useState<string | null>(null);
  const [attackBusy, setAttackBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Edit profile draft states
  const [draftDisplayName, setDraftDisplayName] = useState(profile.displayName);
  const [draftAvatarId, setDraftAvatarId] = useState(profile.avatarId);
  const [draftAvatarColor, setDraftAvatarColor] = useState(profile.avatarColor);
  const [draftAvatarPhoto, setDraftAvatarPhoto] = useState(profile.avatarPhoto);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Live friend lookup states
  const [searchUsername, setSearchUsername] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupDoneFor, setLookupDoneFor] = useState('');
  const [foundProfile, setFoundProfile] = useState<PlayerProfile | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendFeedback, setFriendFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Public profiles cache for friends & requests
  const [otherProfiles, setOtherProfiles] = useState<Record<string, PlayerProfile>>(
    {}
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const accepted = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships]
  );

  const incoming = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.recipientId === profile.uid
      ),
    [friendships, profile.uid]
  );

  const outgoing = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.requesterId === profile.uid
      ),
    [friendships, profile.uid]
  );

  // Reset modal view & drafts on open
  useEffect(() => {
    if (!open) {
      setProfileFeedback(null);
      setFriendFeedback(null);
      setAttackPickerUid(null);
      return;
    }
    if (initialView === 'attacks') {
      setView('friends');
      setFriendsTab('attacks');
    } else {
      const hasPlayingFriend = accepted.some((f) => {
        const otherUid = f.requesterId === profile.uid ? f.recipientId : f.requesterId;
        return Boolean(onlineFriends[otherUid]?.gameType);
      });
      setView(initialView);
      setFriendsTab(incoming.length > 0 || hasPlayingFriend ? 'list' : 'add');
    }
    setAttackPickerUid(null);
    setDraftDisplayName(profile.displayName);
    setDraftAvatarId(profile.avatarId);
    setDraftAvatarColor(profile.avatarColor);
    setDraftAvatarPhoto(profile.avatarPhoto);
    setSearchUsername('');
    setFoundProfile(null);
    setLookupDoneFor('');
  }, [open, initialView]);

  // Live countdown ticker when viewing Attacks tab
  useEffect(() => {
    if (!open || friendsTab !== 'attacks') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, friendsTab]);

  // Keep drafts synced when opening edit screen
  const openEditProfile = () => {
    setDraftDisplayName(profile.displayName);
    setDraftAvatarId(profile.avatarId);
    setDraftAvatarColor(profile.avatarColor);
    setDraftAvatarPhoto(profile.avatarPhoto);
    setProfileFeedback(null);
    setView('editProfile');
    soundFX.playPickup();
  };

  // Load friend/request public profiles when modal opens or friendships change
  useEffect(() => {
    if (!open || friendships.length === 0) return;
    let active = true;
    const loadProfiles = async () => {
      const uids = new Set<string>();
      for (const f of friendships.slice(0, 40)) {
        const otherUid =
          f.requesterId === profile.uid ? f.recipientId : f.requesterId;
        if (otherUid) uids.add(otherUid);
      }
      const next: Record<string, PlayerProfile> = {};
      await Promise.all(
        Array.from(uids).map(async (uid) => {
          try {
            const p = await fetchPlayerProfile(uid);
            if (p) next[uid] = p;
          } catch {
            // Ignore transient read failures
          }
        })
      );
      if (active) setOtherProfiles(next);
    };
    void loadProfiles();
    return () => {
      active = false;
    };
  }, [open, friendships, profile.uid]);

  // Live debounced lookup by username in "Add Friend" tab
  useEffect(() => {
    if (!open || view !== 'friends' || friendsTab !== 'add') return;
    const parsed = normalizeUsername(searchUsername);
    if (!parsed) {
      setFoundProfile(null);
      setLookupDoneFor('');
      setLookupLoading(false);
      return;
    }

    let cancelled = false;
    setLookupLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await lookupProfileByUsername(parsed.lower);
        if (!cancelled) {
          setFoundProfile(result);
          setLookupDoneFor(parsed.lower);
        }
      } catch {
        if (!cancelled) {
          setFoundProfile(null);
          setLookupDoneFor(parsed.lower);
        }
      } finally {
        if (!cancelled) setLookupLoading(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, view, friendsTab, searchUsername]);

  // Escape closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const existingRelationWithFound = useMemo(() => {
    if (!foundProfile) return null;
    return (
      friendships.find(
        (f) =>
          (f.requesterId === profile.uid && f.recipientId === foundProfile.uid) ||
          (f.recipientId === profile.uid && f.requesterId === foundProfile.uid)
      ) ?? null
    );
  }, [foundProfile, friendships, profile.uid]);

  const activeIncomingCount = useMemo(() => {
    const now = Date.now();
    return incomingAttacks.filter(
      (a) =>
        (a.vesselTier === 'boat' && !a.dismissed) ||
        (a.expiresAtMs > 0 && a.expiresAtMs > now)
    ).length;
  }, [incomingAttacks]);

  const totalArsenalItems =
    arsenal.boatCount + arsenal.bootCount + arsenal.shipCount;

  if (!open) return null;

  const getTierLabel = (tier: VesselTier): string => {
    if (tier === 'ship') return t.arsenalShipName;
    if (tier === 'boot') return t.arsenalBootName;
    return t.arsenalBoatName;
  };

  const handleLaunchAttack = async (
    target: { uid: string; username: string },
    tier: VesselTier
  ) => {
    if (attackBusy) return;
    setFriendFeedback(null);
    setAttackBusy(true);
    try {
      await launchMenuAttack(profile, target, tier, arsenal);
      soundFX.playClear(1, 1);
      haptics.playPlace();
      setAttackPickerUid(null);
      setFriendFeedback({
        kind: 'ok',
        text: `@${target.username} · ${t.attackSentNotice}`,
      });
    } catch (err) {
      soundFX.playInvalid();
      const text =
        err instanceof SeaAttackError && err.code === 'NO_ITEM'
          ? t.attackNoItemsErr
          : mapError(err);
      setFriendFeedback({ kind: 'err', text });
    } finally {
      setAttackBusy(false);
    }
  };

  const mapError = (err: unknown): string => {
    if (err instanceof AccountServiceError) {
      switch (err.code) {
        case 'INVALID_USERNAME':
          return t.authErrInvalidUsername;
        case 'INVALID_DISPLAY_NAME':
          return t.profileErrDisplayName;
        case 'IMAGE_TOO_LARGE':
          return t.profileErrImageTooLarge;
        case 'USER_NOT_FOUND':
          return t.friendsErrNotFound;
        case 'CANNOT_ADD_SELF':
          return t.friendsErrSelf;
        case 'ALREADY_FRIENDS':
          return t.friendsErrAlready;
        case 'REQUEST_ALREADY_EXISTS':
          return t.friendsErrExists;
        default:
          return err.message;
      }
    }
    return err instanceof Error ? err.message : 'Error';
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileFeedback(null);
    setProfileBusy(true);
    try {
      const compressed = await compressProfileImage(file);
      setDraftAvatarPhoto(compressed);
      soundFX.playPickup();
    } catch (err) {
      soundFX.playInvalid();
      setProfileFeedback({ kind: 'err', text: mapError(err) });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileBusy) return;
    setProfileFeedback(null);
    setProfileBusy(true);
    try {
      const updatedPatch = await updatePlayerProfile(profile.uid, {
        displayName: draftDisplayName,
        avatarId: draftAvatarId,
        avatarColor: draftAvatarColor,
        avatarPhoto: draftAvatarPhoto,
      });
      onProfileUpdated(updatedPatch);
      soundFX.playClear(1, 1);
      haptics.playPlace();
      setProfileFeedback({ kind: 'ok', text: t.profileSavedNotice });
      setView('hub');
    } catch (err) {
      soundFX.playInvalid();
      setProfileFeedback({ kind: 'err', text: mapError(err) });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleImmediateSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = normalizeUsername(searchUsername);
    if (!parsed) {
      setFriendFeedback({ kind: 'err', text: t.authErrInvalidUsername });
      return;
    }
    setFriendFeedback(null);
    setLookupLoading(true);
    try {
      const result = await lookupProfileByUsername(parsed.lower);
      setFoundProfile(result);
      setLookupDoneFor(parsed.lower);
    } catch (err) {
      setFriendFeedback({ kind: 'err', text: mapError(err) });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSendFriendRequest = async (target: PlayerProfile) => {
    if (friendBusy) return;
    setFriendFeedback(null);
    setFriendBusy(true);
    try {
      await sendFriendRequestToProfile(profile, target);
      setFriendFeedback({ kind: 'ok', text: t.friendsSentNotice });
      soundFX.playClear(1, 1);
      haptics.playPlace();
    } catch (err) {
      soundFX.playInvalid();
      setFriendFeedback({ kind: 'err', text: mapError(err) });
    } finally {
      setFriendBusy(false);
    }
  };

  const parsedSearch = normalizeUsername(searchUsername);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-friends-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B1120]/82 flex items-center justify-center px-4 py-6 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[410px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-4 sm:p-5 shadow-[0_8px_0_#131C33] animate-modal-enter flex flex-col gap-3.5"
      >
        {/* Modal Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {view !== 'hub' && (
              <button
                type="button"
                onClick={() => {
                  setProfileFeedback(null);
                  setFriendFeedback(null);
                  setView('hub');
                  soundFX.playPickup();
                }}
                aria-label={t.backToMenu}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white hover:bg-slate-100 border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none inline-flex items-center justify-center text-[#131C33] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2
              id="profile-friends-modal-title"
              className="font-display text-lg font-extrabold text-[#131C33] truncate"
            >
              {view === 'editProfile'
                ? t.profileEditTitle
                : view === 'friends'
                ? t.friendsTitle
                : t.profileMyTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRequestLogout}
              aria-label={t.authLogoutBtn}
              className="min-w-[40px] min-h-[40px] px-2 rounded-xl bg-[#FFF5F5] hover:bg-[#FFE5E5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#DC2626] transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeLabel}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* VIEW 1: HUB ("Mənim Profilim" at top + "Dostlar" below) */}
        {view === 'hub' && (
          <div className="flex flex-col gap-3">
            {profileFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border-2 border-[#131C33] text-xs font-bold ${
                  profileFeedback.kind === 'ok'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {profileFeedback.text}
              </div>
            )}

            {/* Top: My Profile Card (tap to edit name & photo) */}
            <button
              type="button"
              onClick={openEditProfile}
              className="w-full text-left p-3.5 rounded-2xl bg-white hover:bg-[#FFF9DC] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  avatarId={profile.avatarId}
                  avatarColor={profile.avatarColor}
                  avatarPhoto={profile.avatarPhoto}
                  size="lg"
                  className="shadow-[0_3px_0_#131C33]"
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold text-[#131C33] truncate">
                    {profile.displayName}
                  </div>
                  <div className="text-xs font-bold text-[#2563EB] truncate">
                    @{profile.username}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#D97706] tabular-nums">
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t.bestScore}: {profile.bestScore}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    {t.profileEditHint}
                  </div>
                </div>
              </div>

              <div className="w-9 h-9 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shrink-0">
                <Pencil className="w-4 h-4" />
              </div>
            </button>

            {/* Bottom: Friends Card (tap to open Add Friend & My Friends) */}
            <button
              type="button"
              onClick={() => {
                setFriendFeedback(null);
                setView('friends');
                soundFX.playPickup();
              }}
              className="w-full text-left p-3.5 rounded-2xl bg-[#E0F7FE] hover:bg-[#CCF2FE] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#06D6FA] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shrink-0">
                  <Users className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-extrabold text-[#131C33]">
                      {t.friendsTitle}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-[#131C33] text-[11px] font-extrabold text-[#131C33] tabular-nums">
                      {accepted.length}
                    </span>
                    {incoming.length > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#FF5A4E] border border-[#131C33] text-[11px] font-extrabold text-white tabular-nums">
                        +{incoming.length}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-700 truncate">
                    {t.friendsOpenLabel}
                  </div>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-[#131C33] shrink-0" />
            </button>
          </div>
        )}

        {/* VIEW 2: EDIT PROFILE (name + photo / icon + color) */}
        {view === 'editProfile' && (
          <form onSubmit={handleSaveProfile} className="flex flex-col gap-3.5">
            {profileFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border-2 border-[#131C33] text-xs font-bold ${
                  profileFeedback.kind === 'ok'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {profileFeedback.text}
              </div>
            )}

            {/* Avatar Preview + Photo Upload Controls */}
            <div className="p-3 rounded-2xl bg-white border-2 border-[#131C33] flex items-center gap-3.5">
              <PlayerAvatar
                avatarId={draftAvatarId}
                avatarColor={draftAvatarColor}
                avatarPhoto={draftAvatarPhoto}
                size="lg"
                className="shadow-[0_3px_0_#131C33]"
              />

              <div className="flex flex-col gap-2 flex-1 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={profileBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-xl bg-[#06D6FA] hover:bg-[#38E2FF] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none text-xs font-extrabold text-[#131C33] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{t.profilePhotoUploadBtn}</span>
                </button>
                {draftAvatarPhoto && (
                  <button
                    type="button"
                    disabled={profileBusy}
                    onClick={() => setDraftAvatarPhoto('')}
                    className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-rose-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.profileRemovePhotoBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Display Name Input */}
            <div>
              <label className="block text-xs font-extrabold text-[#131C33] mb-1">
                {t.profileDisplayNameLabel}
              </label>
              <input
                type="text"
                maxLength={24}
                value={draftDisplayName}
                onChange={(e) => {
                  setDraftDisplayName(e.target.value);
                  setProfileFeedback(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border-2 border-[#131C33] text-sm font-bold text-[#131C33] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {/* Pop-Art Icon Picker + Color Picker */}
            <div>
              <div className="text-xs font-extrabold text-[#131C33] mb-1.5">
                {t.profileChooseAvatarLabel}
              </div>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {AVATAR_PRESETS.map((id) => {
                  const selected = !draftAvatarPhoto && draftAvatarId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setDraftAvatarId(id);
                        setDraftAvatarPhoto('');
                        soundFX.playPickup();
                      }}
                      className={`min-h-[44px] rounded-xl border-2 border-[#131C33] flex items-center justify-center transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-[#2563EB] shadow-[0_2px_0_#131C33]'
                          : 'bg-white hover:bg-slate-100'
                      }`}
                      style={selected ? { backgroundColor: draftAvatarColor } : undefined}
                    >
                      <AvatarPresetGlyph avatarId={id} className="w-5 h-5 text-[#131C33]" />
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_COLORS.map((color) => {
                  const active = !draftAvatarPhoto && draftAvatarColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setDraftAvatarColor(color);
                        setDraftAvatarPhoto('');
                        soundFX.playPickup();
                      }}
                      style={{ backgroundColor: color }}
                      aria-label={color}
                      className={`h-8 rounded-lg border-2 border-[#131C33] flex items-center justify-center cursor-pointer ${
                        active ? 'ring-2 ring-[#2563EB] scale-105' : ''
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-[#131C33]" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={profileBusy || !draftDisplayName.trim()}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-sm font-extrabold text-[#131C33] cursor-pointer"
            >
              {t.profileSaveBtn}
            </button>
          </form>
        )}

        {/* VIEW 3: FRIENDS ("Dost əlavə et" + "Dostlarım" + "Hücumlar") */}
        {view === 'friends' && (
          <div className="flex flex-col gap-3">
            {/* Tabs: Add Friend, My Friends, Attacks */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-200 border-2 border-[#131C33]">
              <button
                type="button"
                onClick={() => {
                  setFriendsTab('add');
                  setFriendFeedback(null);
                }}
                className={`min-h-[42px] px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  friendsTab === 'add'
                    ? 'bg-[#FFD22E] text-[#131C33] border-2 border-[#131C33]'
                    : 'text-slate-700 hover:text-[#131C33]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.friendsTabAdd}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFriendsTab('list');
                  setFriendFeedback(null);
                }}
                className={`min-h-[42px] px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  friendsTab === 'list'
                    ? 'bg-[#FFFDF5] text-[#131C33] border-2 border-[#131C33]'
                    : 'text-slate-700 hover:text-[#131C33]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t.friendsTabList} ({accepted.length})
                </span>
                {incoming.length > 0 && (
                  <span className="px-1 py-0.5 rounded bg-[#FF5A4E] text-[9px] font-extrabold text-white leading-none">
                    {incoming.length}
                  </span>
                )}
                {accepted.some((f) => {
                  const otherUid =
                    f.requesterId === profile.uid ? f.recipientId : f.requesterId;
                  return Boolean(onlineFriends[otherUid]?.gameType);
                }) && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#22C55E] border border-[#131C33] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFriendsTab('attacks');
                  setFriendFeedback(null);
                }}
                className={`min-h-[42px] px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  friendsTab === 'attacks'
                    ? 'bg-[#FF5A4E] text-white border-2 border-[#131C33]'
                    : 'text-slate-700 hover:text-[#131C33]'
                }`}
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.friendsTabAttacks}</span>
                {activeIncomingCount > 0 && (
                  <span className="px-1 py-0.5 rounded bg-[#131C33] text-[9px] font-extrabold text-[#FFD22E] leading-none">
                    {activeIncomingCount}
                  </span>
                )}
              </button>
            </div>

            {friendFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border-2 border-[#131C33] text-xs font-bold break-words ${
                  friendFeedback.kind === 'ok'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {friendFeedback.text}
              </div>
            )}

            {friendsTab === 'add' ? (
              <div className="flex flex-col gap-3">
                <form onSubmit={handleImmediateSearchSubmit} className="relative">
                  <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={21}
                    value={searchUsername}
                    onChange={(e) => {
                      setSearchUsername(e.target.value);
                      setFriendFeedback(null);
                    }}
                    placeholder={t.friendsSearchPlaceholder}
                    className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl bg-white border-2 border-[#131C33] text-sm font-bold text-[#131C33] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </form>

                {/* Live Search Result Area */}
                {!parsedSearch ? (
                  <div className="py-6 px-4 text-center rounded-xl bg-white border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-600">
                    {t.friendsNoMatchYet}
                  </div>
                ) : lookupLoading ? (
                  <div className="py-6 px-4 text-center rounded-xl bg-white border-2 border-[#131C33] text-xs font-bold text-slate-700">
                    {t.friendsLiveSearching}
                  </div>
                ) : foundProfile &&
                  foundProfile.usernameLower === parsedSearch.lower ? (
                  /* Found Player Profile Card with "İstək at" button directly beside it */
                  <div className="p-3.5 rounded-2xl bg-white border-2 border-[#131C33] shadow-[0_4px_0_#131C33] flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        avatarId={foundProfile.avatarId}
                        avatarColor={foundProfile.avatarColor}
                        avatarPhoto={foundProfile.avatarPhoto}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                          {foundProfile.displayName}
                        </div>
                        <div className="text-[11px] font-bold text-[#2563EB] truncate">
                          @{foundProfile.username}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D97706] tabular-nums">
                          <Trophy className="w-3 h-3 shrink-0" />
                          <span>
                            {t.bestScore}: {foundProfile.bestScore}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {foundProfile.uid === profile.uid ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 border-2 border-[#131C33] text-[11px] font-extrabold text-[#131C33]">
                          {t.profileMyTitle}
                        </span>
                      ) : existingRelationWithFound?.status === 'accepted' ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-[#DCFCE7] border-2 border-[#131C33] text-[11px] font-extrabold text-[#15803D] inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{t.friendsAlreadyBadge}</span>
                        </span>
                      ) : existingRelationWithFound?.status === 'pending' &&
                        existingRelationWithFound.requesterId === profile.uid ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-[#FEF3C7] border-2 border-[#131C33] text-[11px] font-extrabold text-[#D97706] inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{t.friendsPendingTag}</span>
                        </span>
                      ) : existingRelationWithFound?.status === 'pending' &&
                        existingRelationWithFound.recipientId === profile.uid ? (
                        <button
                          type="button"
                          onClick={() => {
                            void acceptFriendRequest(existingRelationWithFound.id);
                            soundFX.playClear(1, 1);
                            haptics.playPlace();
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>{t.friendsAcceptBtn}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={friendBusy}
                          onClick={() => handleSendFriendRequest(foundProfile)}
                          className="min-h-[42px] px-3.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <UserPlus className="w-4 h-4 shrink-0" />
                          <span>{t.friendsSendBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : lookupDoneFor === parsedSearch.lower ? (
                  <div className="py-5 px-4 text-center rounded-xl bg-rose-50 border-2 border-[#131C33] text-xs font-bold text-rose-700">
                    {t.friendsErrNotFound}
                  </div>
                ) : null}
              </div>
            ) : (
              /* My Friends & Requests Tab */
              <div className="flex flex-col gap-3">
                {incoming.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">
                      {t.friendsIncomingTitle} ({incoming.length})
                    </div>
                    {incoming.map((f) => {
                      const other = otherProfiles[f.requesterId];
                      return (
                        <div
                          key={f.id}
                          className="p-3 rounded-xl bg-[#FFFDF0] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar
                              avatarId={other?.avatarId}
                              avatarColor={other?.avatarColor}
                              avatarPhoto={other?.avatarPhoto}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                                {other?.displayName ?? f.requesterUsername}
                              </div>
                              <div className="text-[11px] font-bold text-[#2563EB] truncate">
                                @{f.requesterUsername}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                void acceptFriendRequest(f.id);
                                soundFX.playClear(1, 1);
                                haptics.playPlace();
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{t.friendsAcceptBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void removeFriendship(f.id);
                                soundFX.playInvalid();
                              }}
                              className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 hover:bg-rose-100 border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] cursor-pointer"
                            >
                              {t.friendsDeclineBtn}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {accepted.length === 0 ? (
                  <div className="py-7 px-4 text-center rounded-xl bg-white border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-600 leading-relaxed">
                    {t.friendsEmptyList}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {accepted.map((f) => {
                      const isReqMe = f.requesterId === profile.uid;
                      const otherUid = isReqMe ? f.recipientId : f.requesterId;
                      const otherUsername = isReqMe
                        ? f.recipientUsername
                        : f.requesterUsername;
                      const other = otherProfiles[otherUid];
                      const pickerOpen = attackPickerUid === otherUid;
                      const presence = onlineFriends[otherUid];
                      const activeGameType = presence?.gameType ?? null;
                      const isPlayingGame = Boolean(activeGameType);
                      const inGroupRoom = Boolean(
                        presence?.roomId && presence.playerCount >= 2
                      );
                      const isGroupFull = Boolean(
                        presence?.roomId && presence.playerCount >= presence.maxPlayers
                      );
                      const invitePending = outgoingInviteTargetUid === otherUid;

                      return (
                        <div
                          key={f.id}
                          className={`p-3 rounded-xl border-2 border-[#131C33] shadow-[0_2px_0_#131C33] flex flex-col gap-2 ${
                            isPlayingGame ? 'bg-[#F0FDF4]' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                <PlayerAvatar
                                  avatarId={other?.avatarId}
                                  avatarColor={other?.avatarColor}
                                  avatarPhoto={other?.avatarPhoto}
                                  size="sm"
                                />
                                {presence && (
                                  <span
                                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-[#131C33]"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                                  {other?.displayName ?? otherUsername}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] font-bold">
                                  <span className="text-[#2563EB] truncate">
                                    @{otherUsername}
                                  </span>
                                  {other && (
                                    <span className="inline-flex items-center gap-0.5 text-[#D97706] tabular-nums shrink-0">
                                      <Trophy className="w-3 h-3" />
                                      <span>{other.bestScore}</span>
                                    </span>
                                  )}
                                </div>
                                {isPlayingGame && activeGameType ? (
                                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#15803D] leading-tight max-w-full">
                                    <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">
                                      {t.friendPlayingNow}{' '}
                                      {getGameDisplayName(activeGameType, t)}
                                      {presence?.roomId
                                        ? ` · ${presence.playerCount}/${presence.maxPlayers}`
                                        : ''}
                                    </span>
                                  </div>
                                ) : presence ? (
                                  <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#16A34A]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                                    <span>{t.friendOnlineLabel}</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                              {isPlayingGame && activeGameType && (
                                <button
                                  type="button"
                                  disabled={isGroupFull || invitePending}
                                  onClick={() => {
                                    onSendGameInvite({
                                      targetUid: otherUid,
                                      gameType: activeGameType,
                                      roomId: presence?.roomId ?? null,
                                      kind: inGroupRoom ? 'join_request' : 'invite',
                                    });
                                    soundFX.playPickup();
                                    haptics.playPlace();
                                    setFriendFeedback({
                                      kind: 'ok',
                                      text: `@${otherUsername} · ${t.friendInviteSent}`,
                                    });
                                  }}
                                  className={`min-h-[36px] px-2.5 rounded-lg border-2 border-[#131C33] text-[11px] font-extrabold inline-flex items-center gap-1 shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all ${
                                    isGroupFull
                                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed opacity-75 shadow-none'
                                      : invitePending
                                      ? 'bg-[#86EFAC] text-[#131C33] cursor-default'
                                      : 'bg-[#34D366] hover:bg-[#4ADE80] text-[#131C33] cursor-pointer'
                                  }`}
                                >
                                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {isGroupFull
                                      ? t.friendGroupFull
                                      : invitePending
                                      ? t.friendInviteSent
                                      : inGroupRoom
                                      ? t.friendJoinGroupBtn
                                      : t.friendInviteBtn}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setAttackPickerUid(pickerOpen ? null : otherUid);
                                  setFriendFeedback(null);
                                  soundFX.playPickup();
                                }}
                                className={`min-h-[36px] px-2.5 rounded-lg border-2 border-[#131C33] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                                  pickerOpen
                                    ? 'bg-[#FF5A4E] text-white'
                                    : 'bg-[#FFD22E] hover:bg-[#FFDF5E] text-[#131C33]'
                                }`}
                              >
                                <Swords className="w-3.5 h-3.5" />
                                <span>{t.attackBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void removeFriendship(f.id);
                                  soundFX.playPickup();
                                }}
                                aria-label={t.friendsRemoveBtn}
                                className="min-h-[36px] px-2 rounded-lg bg-slate-100 hover:bg-rose-100 border-2 border-[#131C33] text-[11px] font-extrabold text-[#131C33] cursor-pointer"
                              >
                                {t.friendsRemoveBtn}
                              </button>
                            </div>
                          </div>

                          {/* Weapon picker inline row */}
                          {pickerOpen && (
                            <div className="pt-2 border-t-2 border-dashed border-slate-200 flex flex-col gap-1.5">
                              <div className="text-[11px] font-extrabold text-slate-600">
                                {t.attackChooseWeapon}:
                              </div>
                              {totalArsenalItems === 0 ? (
                                <div className="text-[11px] font-semibold text-rose-600">
                                  {t.attackNoItemsErr}
                                </div>
                              ) : (
                                <div className="grid grid-cols-3 gap-1.5">
                                  <button
                                    type="button"
                                    disabled={arsenal.boatCount < 1 || attackBusy}
                                    onClick={() =>
                                      void handleLaunchAttack(
                                        { uid: otherUid, username: otherUsername },
                                        'boat'
                                      )
                                    }
                                    className="p-2 rounded-lg bg-[#FFF7ED] hover:bg-[#FDBA74] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                  >
                                    <Bomb className="w-4 h-4" />
                                    <span className="truncate w-full text-center">
                                      {t.arsenalBoatRarity}
                                    </span>
                                    <span>×{arsenal.boatCount}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={arsenal.bootCount < 1 || attackBusy}
                                    onClick={() =>
                                      void handleLaunchAttack(
                                        { uid: otherUid, username: otherUsername },
                                        'boot'
                                      )
                                    }
                                    className="p-2 rounded-lg bg-[#ECFEFF] hover:bg-[#67E8F9] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                  >
                                    <Anchor className="w-4 h-4" />
                                    <span className="truncate w-full text-center">
                                      {t.arsenalBootRarity}
                                    </span>
                                    <span>×{arsenal.bootCount}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={arsenal.shipCount < 1 || attackBusy}
                                    onClick={() =>
                                      void handleLaunchAttack(
                                        { uid: otherUid, username: otherUsername },
                                        'ship'
                                      )
                                    }
                                    className="p-2 rounded-lg bg-[#FFFBEB] hover:bg-[#FFD22E] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                  >
                                    <Ship className="w-4 h-4" />
                                    <span className="truncate w-full text-center">
                                      {t.arsenalShipRarity}
                                    </span>
                                    <span>×{arsenal.shipCount}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {outgoing.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">
                      {t.friendsOutgoingTitle}
                    </div>
                    {outgoing.map((f) => {
                      const other = otherProfiles[f.recipientId];
                      return (
                        <div
                          key={f.id}
                          className="p-3 rounded-xl bg-white border-2 border-[#131C33] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar
                              avatarId={other?.avatarId}
                              avatarColor={other?.avatarColor}
                              avatarPhoto={other?.avatarPhoto}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                                {other?.displayName ?? f.recipientUsername}
                              </div>
                              <div className="text-[11px] font-bold text-[#D97706]">
                                @{f.recipientUsername} · {t.friendsPendingTag}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void removeFriendship(f.id);
                              soundFX.playPickup();
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] text-xs font-bold text-[#131C33] cursor-pointer shrink-0"
                          >
                            {t.friendsCancelBtn}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Attacks Tab: Incoming Attack Source & Outgoing Log */}
            {friendsTab === 'attacks' && (
              <div className="flex flex-col gap-3">
                {incomingAttacks.length === 0 && outgoingAttacks.length === 0 ? (
                  <div className="py-7 px-4 text-center rounded-xl bg-white border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-600">
                    {t.attackEmptyLog}
                  </div>
                ) : (
                  <>
                    {incomingAttacks.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-extrabold text-[#DC2626] uppercase tracking-wide">
                          {t.attackSourceIncoming} ({incomingAttacks.length})
                        </div>
                        {incomingAttacks.slice(0, 15).map((atk) => {
                          const attackerProf = otherProfiles[atk.attackerId];
                          const remMs =
                            atk.expiresAtMs > 0
                              ? Math.max(0, atk.expiresAtMs - nowMs)
                              : 0;
                          const isStillActive = remMs > 0;
                          const canCounter = accepted.some(
                            (f) =>
                              f.requesterId === atk.attackerId ||
                              f.recipientId === atk.attackerId
                          );
                          const pickerOpen =
                            attackPickerUid === `counter_${atk.id}`;

                          return (
                            <div
                              key={atk.id}
                              className={`p-3 rounded-xl border-2 border-[#131C33] shadow-[0_2px_0_#131C33] flex flex-col gap-2 ${
                                isStillActive ? 'bg-[#FEF2F2]' : 'bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <PlayerAvatar
                                    avatarId={attackerProf?.avatarId}
                                    avatarColor={attackerProf?.avatarColor}
                                    avatarPhoto={attackerProf?.avatarPhoto}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                                      {attackerProf?.displayName ??
                                        atk.attackerDisplayName}
                                    </div>
                                    <div className="text-[11px] font-bold text-[#2563EB] truncate">
                                      @{atk.attackerUsername}
                                    </div>
                                    <div className="text-[11px] font-extrabold text-[#DC2626] flex items-center gap-1 flex-wrap">
                                      <span>{getTierLabel(atk.vesselTier)}</span>
                                      {isStillActive && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#131C33] text-[#FFD22E] text-[10px] tabular-nums">
                                          {t.attackRepairIn}{' '}
                                          {formatRemainingDuration(remMs)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {canCounter && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAttackPickerUid(
                                        pickerOpen ? null : `counter_${atk.id}`
                                      );
                                      soundFX.playPickup();
                                    }}
                                    className="min-h-[36px] px-2.5 rounded-lg bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] text-[11px] font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <Swords className="w-3.5 h-3.5" />
                                    <span>{t.attackCounterBtn}</span>
                                  </button>
                                )}
                              </div>

                              {pickerOpen && (
                                <div className="pt-2 border-t-2 border-dashed border-rose-200">
                                  {totalArsenalItems === 0 ? (
                                    <div className="text-[11px] font-semibold text-rose-600">
                                      {t.attackNoItemsErr}
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-3 gap-1.5">
                                      <button
                                        type="button"
                                        disabled={arsenal.boatCount < 1 || attackBusy}
                                        onClick={() =>
                                          void handleLaunchAttack(
                                            {
                                              uid: atk.attackerId,
                                              username: atk.attackerUsername,
                                            },
                                            'boat'
                                          )
                                        }
                                        className="p-2 rounded-lg bg-[#FFF7ED] hover:bg-[#FDBA74] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                      >
                                        <Bomb className="w-4 h-4" />
                                        <span>×{arsenal.boatCount}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={arsenal.bootCount < 1 || attackBusy}
                                        onClick={() =>
                                          void handleLaunchAttack(
                                            {
                                              uid: atk.attackerId,
                                              username: atk.attackerUsername,
                                            },
                                            'boot'
                                          )
                                        }
                                        className="p-2 rounded-lg bg-[#ECFEFF] hover:bg-[#67E8F9] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                      >
                                        <Anchor className="w-4 h-4" />
                                        <span>×{arsenal.bootCount}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={arsenal.shipCount < 1 || attackBusy}
                                        onClick={() =>
                                          void handleLaunchAttack(
                                            {
                                              uid: atk.attackerId,
                                              username: atk.attackerUsername,
                                            },
                                            'ship'
                                          )
                                        }
                                        className="p-2 rounded-lg bg-[#FFFBEB] hover:bg-[#FFD22E] disabled:opacity-40 border-2 border-[#131C33] flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#131C33] cursor-pointer"
                                      >
                                        <Ship className="w-4 h-4" />
                                        <span>×{arsenal.shipCount}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {outgoingAttacks.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">
                          {t.attackSourceOutgoing} ({outgoingAttacks.length})
                        </div>
                        {outgoingAttacks.slice(0, 10).map((atk) => (
                          <div
                            key={atk.id}
                            className="p-2.5 rounded-xl bg-white border-2 border-[#131C33] flex items-center justify-between gap-2 text-xs font-bold text-[#131C33]"
                          >
                            <span className="truncate">@{atk.targetUsername}</span>
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-[#131C33] text-[11px] shrink-0">
                              {getTierLabel(atk.vesselTier)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
