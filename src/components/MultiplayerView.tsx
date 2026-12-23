import {
  Anchor,
  ArrowLeft,
  ChevronRight,
  CircleDot,
  Crown,
  Disc,
  Globe,
  Grid2X2,
  Grid3X3,
  Layers,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Translations } from '../game/i18n';
import type { RoomDetail, RoomGameType, RoomSummary } from '../game/useRoomClient';

type MultiplayerStep = 'CHOICE' | 'CREATE' | 'SEARCH';

interface MultiplayerViewProps {
  t: Translations;
  connected: boolean;
  rooms: RoomSummary[];
  currentRoom: RoomDetail | null;
  errorCode: string | null;
  errorMessage: string | null;
  onClearError: () => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  onCreateRoom: (
    roomName: string,
    playerName: string,
    gameType: RoomGameType,
    isPrivate: boolean,
    passcode: string
  ) => void;
  onJoinRoom: (roomId: string, playerName: string, passcode?: string) => void;
  onLeaveRoom: () => void;
  onRefreshRooms: () => void;
  onResumeCurrentRoom: () => void;
  onBackToMenu: () => void;
}

function getGameMeta(gameType: RoomGameType, t: Translations) {
  switch (gameType) {
    case '2048':
      return {
        label: t.game2048Title,
        Icon: Sparkles,
        iconClass: 'text-[#D97706]',
      };
    case 'chess':
      return {
        label: t.chessTitle,
        Icon: Crown,
        iconClass: 'text-[#D97706]',
      };
    case 'memory':
      return {
        label: t.memoryTitle,
        Icon: Layers,
        iconClass: 'text-[#16A34A]',
      };
    case 'color_match':
      return {
        label: t.colorMatchTitle,
        Icon: Palette,
        iconClass: 'text-[#E11D48]',
      };
    case 'tictactoe':
      return {
        label: t.tttTitle,
        Icon: Grid3X3,
        iconClass: 'text-[#2563EB]',
      };
    case 'connect4':
      return {
        label: t.c4Title,
        Icon: CircleDot,
        iconClass: 'text-[#E11D48]',
      };
    case 'checkers':
      return {
        label: t.checkersTitle,
        Icon: Disc,
        iconClass: 'text-[#EA580C]',
      };
    case 'rocket_league':
      return {
        label: t.rocketTitle,
        Icon: Rocket,
        iconClass: 'text-[#0284C7]',
      };
    case 'raft_duel':
      return {
        label: t.raftTitle,
        Icon: Anchor,
        iconClass: 'text-[#0284C7]',
      };
    default:
      return {
        label: t.appTitle,
        Icon: Grid2X2,
        iconClass: 'text-[#2563EB]',
      };
  }
}

export function MultiplayerView({
  t,
  connected,
  rooms,
  currentRoom,
  errorCode,
  errorMessage,
  onClearError,
  playerName,
  onPlayerNameChange,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onRefreshRooms,
  onResumeCurrentRoom,
  onBackToMenu,
}: MultiplayerViewProps) {
  const [step, setStep] = useState<MultiplayerStep>('CHOICE');
  const [roomNameInput, setRoomNameInput] = useState(() =>
    playerName ? `${playerName} Room` : 'Oyun Otağı'
  );
  const [selectedGameType, setSelectedGameType] =
    useState<RoomGameType>('block_blast');
  const [isPrivate, setIsPrivate] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [joiningPrivateRoom, setJoiningPrivateRoom] =
    useState<RoomSummary | null>(null);
  const [joinPasscodeInput, setJoinPasscodeInput] = useState('');

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter((r) => {
      const meta = getGameMeta(r.gameType, t);
      return (
        r.name.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q)
      );
    });
  }, [rooms, searchQuery, t]);

  const resolvedError = useMemo(() => {
    if (localError) return localError;
    if (!errorCode && !errorMessage) return null;
    switch (errorCode) {
      case 'PASSCODE_TOO_SHORT':
        return t.errPasscodeTooShort;
      case 'INVALID_PASSCODE':
        return t.errInvalidPasscode;
      case 'ROOM_NOT_FOUND':
        return t.errRoomNotFound;
      case 'ROOM_FULL':
        return t.errRoomFull;
      default:
        return errorMessage;
    }
  }, [localError, errorCode, errorMessage, t]);

  const handleBack = () => {
    setLocalError(null);
    onClearError();
    if (joiningPrivateRoom) {
      setJoiningPrivateRoom(null);
      setJoinPasscodeInput('');
      return;
    }
    if (step !== 'CHOICE') {
      setStep('CHOICE');
    } else {
      onBackToMenu();
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    const trimmedPass = passcodeInput.trim();
    if (isPrivate && trimmedPass.length < 2) {
      setLocalError(t.errPasscodeTooShort);
      return;
    }
    const fallbackPlayer =
      playerName.trim() || `player${Math.floor(100000 + Math.random() * 900000)}`;
    const cleanRoom = roomNameInput.trim() || `${fallbackPlayer} Room`;
    onCreateRoom(cleanRoom, fallbackPlayer, selectedGameType, isPrivate, trimmedPass);
  };

  const handleJoinClick = (room: RoomSummary) => {
    setLocalError(null);
    onClearError();
    if (room.isPrivate) {
      setJoiningPrivateRoom(room);
      setJoinPasscodeInput('');
      return;
    }
    const cleanPlayer =
      playerName.trim() || `player${Math.floor(100000 + Math.random() * 900000)}`;
    onJoinRoom(room.id, cleanPlayer, '');
  };

  const handlePrivateJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningPrivateRoom) return;
    setLocalError(null);
    onClearError();
    const cleanPlayer =
      playerName.trim() || `player${Math.floor(100000 + Math.random() * 900000)}`;
    onJoinRoom(
      joiningPrivateRoom.id,
      cleanPlayer,
      joinPasscodeInput.trim()
    );
  };

  const gameOptions: {
    id: RoomGameType;
    label: string;
    Icon: typeof Grid2X2;
    iconClass: string;
  }[] = [
    { id: 'block_blast', label: t.appTitle, Icon: Grid2X2, iconClass: 'text-[#2563EB]' },
    { id: '2048', label: t.game2048Title, Icon: Sparkles, iconClass: 'text-[#D97706]' },
    { id: 'chess', label: t.chessTitle, Icon: Crown, iconClass: 'text-[#D97706]' },
    { id: 'tictactoe', label: t.tttTitle, Icon: Grid3X3, iconClass: 'text-[#2563EB]' },
    { id: 'connect4', label: t.c4Title, Icon: CircleDot, iconClass: 'text-[#E11D48]' },
    { id: 'checkers', label: t.checkersTitle, Icon: Disc, iconClass: 'text-[#EA580C]' },
    { id: 'rocket_league', label: t.rocketTitle, Icon: Rocket, iconClass: 'text-[#0284C7]' },
    { id: 'raft_duel', label: t.raftTitle, Icon: Anchor, iconClass: 'text-[#0284C7]' },
    { id: 'memory', label: t.memoryTitle, Icon: Layers, iconClass: 'text-[#16A34A]' },
    { id: 'color_match', label: t.colorMatchTitle, Icon: Palette, iconClass: 'text-[#E11D48]' },
  ];

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.25rem,calc(env(safe-area-inset-bottom)+1.25rem))] sm:py-8 overflow-y-auto overflow-x-hidden">
      <div className="relative z-10 w-full max-w-[460px] flex flex-col gap-5">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label={t.back}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1
                style={{ textShadow: '0 2px 0 #131C33' }}
                className="font-display text-2xl font-extrabold text-white truncate"
              >
                {step === 'CREATE'
                  ? t.createRoomBtn
                  : step === 'SEARCH'
                  ? t.searchRoomsBtn
                  : t.roomsTitle}
              </h1>
              <p className="text-xs font-medium text-blue-100/90 truncate">
                {connected ? t.serverConnected : t.serverConnecting}
              </p>
            </div>
          </div>

          {step === 'SEARCH' && !joiningPrivateRoom && (
            <button
              type="button"
              onClick={onRefreshRooms}
              aria-label={t.refresh}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </header>

        {resolvedError && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border-2 border-[#131C33] text-xs font-bold text-rose-700 shadow-[0_3px_0_#131C33]">
            {resolvedError}
          </div>
        )}

        {/* Active Room Card */}
        {currentRoom && (() => {
          const activeMeta = getGameMeta(currentRoom.gameType, t);
          const ActiveGameIcon = activeMeta.Icon;
          return (
            <div className="p-4 rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#16A34A] flex items-center gap-1.5">
                  <span>{t.activeRoomLabel}</span>
                  <span aria-hidden="true">·</span>
                  <ActiveGameIcon className="w-3.5 h-3.5" />
                  <span>{activeMeta.label}</span>
                </div>
                <div className="font-display text-base font-extrabold text-[#131C33] truncate flex items-center gap-1.5 mt-0.5">
                  {currentRoom.isPrivate && (
                    <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  )}
                  <span className="truncate">{currentRoom.name}</span>
                </div>
                <div className="text-xs font-medium text-slate-700 tabular-nums">
                  {currentRoom.players.length}/{currentRoom.maxPlayers}{' '}
                  {t.playersCount} · {t.roomCode}: {currentRoom.id}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onResumeCurrentRoom}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] shadow-[0_2px_0_#131C33] cursor-pointer whitespace-nowrap"
                >
                  {t.continueGame}
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] text-xs font-bold text-[#131C33] shadow-[0_2px_0_#131C33] cursor-pointer whitespace-nowrap"
                >
                  {t.leaveRoom}
                </button>
              </div>
            </div>
          );
        })()}

        {/* STEP 1: CHOICE SCREEN */}
        {step === 'CHOICE' && (
          <div className="space-y-4">
            <div className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl p-4 shadow-[0_4px_0_#131C33]">
              <label
                htmlFor="mp-player-name"
                className="block text-xs font-bold text-[#131C33] mb-2"
              >
                {t.playerNameLabel}
              </label>
              <input
                id="mp-player-name"
                type="text"
                maxLength={20}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder={t.playerNamePlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border-2 border-[#131C33] text-sm font-semibold text-[#131C33] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onClearError();
                  setStep('CREATE');
                }}
                className="group w-full p-4 sm:p-5 rounded-2xl bg-[#FFD22E] hover:bg-[#FFDF5E] active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-[#131C33] transition-all cursor-pointer flex items-center justify-between gap-3.5 text-left shadow-[0_4px_0_#131C33]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#131C33] text-white flex items-center justify-center shrink-0">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-extrabold leading-tight">
                      {t.createRoomBtn}
                    </div>
                    <div className="text-xs text-[#131C33]/80 font-medium mt-1">
                      {t.createRoomDesc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#131C33] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onClearError();
                  onRefreshRooms();
                  setStep('SEARCH');
                }}
                className="group w-full p-4 sm:p-5 rounded-2xl bg-[#FFFDF5] hover:bg-white active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-[#131C33] transition-all cursor-pointer flex items-center justify-between gap-3.5 text-left shadow-[0_4px_0_#131C33]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#06D6FA] border-2 border-[#131C33] text-[#131C33] flex items-center justify-center shrink-0">
                    <Search className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-extrabold leading-tight flex items-center gap-2">
                      <span>{t.searchRoomsBtn}</span>
                      {rooms.length > 0 && (
                        <span className="text-xs font-extrabold text-[#2563EB] tabular-nums">
                          · {rooms.length}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-1">
                      {t.searchRoomsDesc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#131C33] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CREATE ROOM (GAME TYPE + PUBLIC/PRIVATE) */}
        {step === 'CREATE' && (
          <form
            onSubmit={handleCreateSubmit}
            className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl p-5 space-y-4 shadow-[0_4px_0_#131C33]"
          >
            {/* Select Game for Room (All 10 games) */}
            <div>
              <div className="block text-xs font-bold text-[#131C33] mb-2">
                {t.selectRoomGameLabel}
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-0.5">
                {gameOptions.map((opt) => {
                  const active = selectedGameType === opt.id;
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedGameType(opt.id)}
                      className={`min-h-[52px] px-3 py-2 rounded-xl border-2 flex items-center gap-2 text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FFD22E] text-[#131C33] border-[#131C33] shadow-[0_2px_0_#131C33]'
                          : 'bg-slate-100 text-[#131C33] border-slate-300 hover:border-[#131C33]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#131C33]' : opt.iconClass
                        }`}
                      />
                      <span className="text-xs font-extrabold leading-tight truncate">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="mp-room-name"
                className="block text-xs font-bold text-[#131C33] mb-2"
              >
                {t.roomNameLabel}
              </label>
              <input
                id="mp-room-name"
                type="text"
                maxLength={32}
                value={roomNameInput}
                onChange={(e) => setRoomNameInput(e.target.value)}
                placeholder={t.roomNamePlaceholder}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-base font-semibold text-[#131C33] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {/* Public vs Private segmented toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-200 border-2 border-[#131C33]">
              <button
                type="button"
                onClick={() => {
                  setIsPrivate(false);
                  setLocalError(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  !isPrivate
                    ? 'bg-[#FFFDF5] text-[#131C33] border border-[#131C33]'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{t.publicRoom}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPrivate(true);
                  setLocalError(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isPrivate
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]'
                    : 'text-slate-800 hover:text-[#131C33]'
                }`}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{t.privateRoom}</span>
              </button>
            </div>

            {/* Custom Passcode input when Private */}
            {isPrivate && (
              <div>
                <label
                  htmlFor="mp-room-passcode"
                  className="block text-xs font-bold text-[#D97706] mb-2"
                >
                  {t.privateRoomPasscodeLabel}
                </label>
                <input
                  id="mp-room-passcode"
                  type="text"
                  maxLength={16}
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder={t.privateRoomPasscodePlaceholder}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-base font-mono-code font-bold text-[#131C33] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#FFD22E]"
                />
              </div>
            )}

            <div className="text-xs font-medium text-slate-700">
              {t.playerNameLabel}:{' '}
              <span className="font-bold text-[#131C33]">
                {playerName.trim() || 'player'}
              </span>
            </div>

            <button
              type="submit"
              disabled={!connected}
              className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] disabled:opacity-50 active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] shadow-[0_4px_0_#131C33] font-display text-base font-extrabold text-[#131C33] transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
            >
              {isPrivate ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <Plus className="w-5 h-5 shrink-0" />
              )}
              <span>{t.openRoomBtn}</span>
            </button>
          </form>
        )}

        {/* STEP 3: SEARCH ROOMS (OR ENTER PRIVATE PASSCODE) */}
        {step === 'SEARCH' && joiningPrivateRoom && (
          <form
            onSubmit={handlePrivateJoinSubmit}
            className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl p-5 space-y-4 shadow-[0_4px_0_#131C33]"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] text-[#131C33] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-extrabold text-[#131C33] truncate">
                  {joiningPrivateRoom.name}
                </div>
                <div className="text-xs font-medium text-slate-700">
                  {t.enterPasscodeDesc}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="mp-join-passcode"
                className="block text-xs font-bold text-[#131C33] mb-2"
              >
                {t.enterPasscodeTitle}
              </label>
              <input
                id="mp-join-passcode"
                type="text"
                maxLength={16}
                value={joinPasscodeInput}
                onChange={(e) => {
                  setJoinPasscodeInput(e.target.value);
                  onClearError();
                }}
                placeholder={t.privateRoomPasscodePlaceholder}
                autoFocus
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-base font-mono-code font-bold text-[#131C33] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setJoiningPrivateRoom(null);
                  setJoinPasscodeInput('');
                  onClearError();
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-bold text-[#131C33] cursor-pointer whitespace-nowrap"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={!connected || joinPasscodeInput.trim().length === 0}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] disabled:opacity-50 text-xs font-extrabold text-[#131C33] cursor-pointer whitespace-nowrap"
              >
                {t.confirmJoin}
              </button>
            </div>
          </form>
        )}

        {step === 'SEARCH' && !joiningPrivateRoom && (
          <div className="space-y-3.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-700 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchInputPlaceholder}
                autoFocus
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-sm font-semibold text-[#131C33] placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#FFD22E]"
              />
            </div>

            {filteredRooms.length === 0 ? (
              <div className="py-10 px-5 text-center rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] space-y-4">
                <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                  {t.noRoomsFound}
                </p>
                <button
                  type="button"
                  onClick={() => setStep('CREATE')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.createRoomBtn}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredRooms.map((room) => {
                  const isCurrent = currentRoom?.id === room.id;
                  const isFull = room.playerCount >= room.maxPlayers;
                  const meta = getGameMeta(room.gameType, t);
                  const GameIcon = meta.Icon;

                  return (
                    <div
                      key={room.id}
                      className="p-4 rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-display text-base font-extrabold text-[#131C33] flex items-center gap-1.5">
                          {room.isPrivate && (
                            <Lock className="w-4 h-4 text-[#D97706] shrink-0" />
                          )}
                          <span className="truncate">{room.name}</span>
                        </div>

                        <div className="flex items-center gap-1.5 mt-1 text-xs font-bold">
                          <GameIcon className={`w-3.5 h-3.5 shrink-0 ${meta.iconClass}`} />
                          <span className="text-[#131C33]">{meta.label}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-700 font-semibold truncate">
                            {room.hostName}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 mt-1">
                          <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                            <Users className="w-3 h-3" />
                            {room.playerCount}/{room.maxPlayers}
                          </span>
                          {room.isPrivate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#B45309] font-bold">
                                {t.privateTag}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!connected || isCurrent || isFull}
                        onClick={() => handleJoinClick(room)}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] disabled:bg-slate-200 disabled:text-slate-600 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-extrabold text-[#131C33] transition-all cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isCurrent ? t.joined : isFull ? t.full : t.join}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
