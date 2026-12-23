import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Crosshair,
  Crown,
  Dices,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  ShieldAlert,
  Shuffle,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import houseImg from '../assets/images/monopoly_house_1797778138956.jpg';
import mallImg from '../assets/images/monopoly_avm_mall_1797779628717.jpg';
import miniMarketImg from '../assets/images/monopoly_mini_market_1797779628423.jpg';
import perkCenterImg from '../assets/images/monopoly_perk_center_1797778139801.jpg';
import perkMarketImg from '../assets/images/monopoly_perk_market_1797778139788.jpg';
import perkPoliceImg from '../assets/images/monopoly_perk_police_1797778140928.jpg';
import supermarketImg from '../assets/images/monopoly_supermarket_1797779627560.jpg';
import towerImg from '../assets/images/monopoly_tower_1797778138283.jpg';
import villaImg from '../assets/images/monopoly_villa_1797778139030.jpg';
import type { FriendshipRecord, PlayerProfile } from '../game/accountService';
import type { Translations } from '../game/i18n';
import {
  MONOPOLY_BUILDING_ORDER,
  MONOPOLY_COLORS,
  MONOPOLY_MAPS,
  MONOPOLY_MARKET_ORDER,
  MONOPOLY_PERK_ORDER,
  MONOPOLY_STARTING_CASH_OPTIONS,
  MONOPOLY_TOKENS,
  type MonopolyBuildingType,
  type MonopolyMapId,
  type MonopolyMarketTier,
  type MonopolyPerkId,
  type MonopolyState,
  type MonopolyTokenId,
  buyMonopolyJumper,
  buyMonopolyMarket,
  buyMonopolyTeleport,
  buyMonopolyTrap,
  computeMonopolyBotAction,
  computeOfferTotal,
  computeStayFee,
  confirmMonopolyBuild,
  createMonopolyState,
  endMonopolyTurn,
  executeMonopolyTeleport,
  getActiveMonopolyPlayer,
  payMonopolyJailFine,
  pickRandomMonopolyMap,
  placeMonopolyTrap,
  resolveMonopolyRivalChoice,
  resolveMonopolySwap,
  rollMonopolyDice,
  selectMonopolyBuildingType,
  skipMonopolyBuild,
  skipMonopolyMarket,
  skipMonopolyMarketShop,
  skipMonopolySwap,
  toggleMonopolyBuildingPerk,
} from '../game/monopolyCore';
import { haptics, soundFX } from '../game/soundFx';
import type { RoomDetail, RoomGameType, RoomSummary } from '../game/useRoomClient';
import { MonopolyBoard3D } from './MonopolyBoard3D';
import { MonopolyTokenSvg } from './MonopolyTokens';

const BUILDING_IMAGES: Record<MonopolyBuildingType, string> = {
  house: houseImg,
  villa: villaImg,
  tower: towerImg,
};

const MARKET_IMAGES: Record<MonopolyMarketTier, string> = {
  mini_market: miniMarketImg,
  supermarket: supermarketImg,
  mall: mallImg,
};

const PERK_IMAGES: Record<MonopolyPerkId, string> = {
  center: perkCenterImg,
  market: perkMarketImg,
  police: perkPoliceImg,
};

interface MonopolyRoomControls {
  connected: boolean;
  clientId: string | null;
  rooms: RoomSummary[];
  currentRoom: RoomDetail | null;
  errorMessage: string | null;
  onlineFriends: Record<
    string,
    { uid: string; gameType: RoomGameType | null; roomId: string | null }
  >;
  outgoingInviteTargetUid: string | null;
  kickedTick: number;
  clearError: () => void;
  refreshRooms: () => void;
  createRoom: (
    roomName: string,
    playerName: string,
    gameType?: RoomGameType,
    isPrivate?: boolean,
    passcode?: string,
    extra?: { startingCash?: number; maxPlayers?: number; mapId?: MonopolyMapId }
  ) => boolean;
  joinRoom: (roomId: string, playerName: string, passcode?: string) => boolean;
  leaveRoom: () => void;
  restartRoomMatch: () => void;
  sendGroupInvite: (payload: {
    targetUid: string;
    gameType: RoomGameType;
    roomId: string | null;
    kind: 'invite' | 'join_request';
  }) => boolean;
  sendMonopolySettings: (payload: {
    startingCash?: number;
    maxPlayers?: number;
    mapId?: MonopolyMapId;
  }) => boolean;
  sendMonopolyCustomize: (payload: { color?: string; token?: MonopolyTokenId }) => boolean;
  sendMonopolyKick: (targetId: string) => boolean;
  sendMonopolyStart: () => boolean;
  sendMonopolyRoll: () => boolean;
  sendMonopolySelectType: (buildingType: MonopolyBuildingType) => boolean;
  sendMonopolyTogglePerk: (perkId: MonopolyPerkId) => boolean;
  sendMonopolyConfirmBuild: () => boolean;
  sendMonopolySkipBuild: () => boolean;
  sendMonopolyBuyMarket: (marketTier: MonopolyMarketTier) => boolean;
  sendMonopolySkipMarket: () => boolean;
  sendMonopolyBuyJumper: (direction: 1 | -1, steps: number) => boolean;
  sendMonopolyBuyTeleport: () => boolean;
  sendMonopolyExecuteTeleport: (tileIndex: number) => boolean;
  sendMonopolyBuyTrap: () => boolean;
  sendMonopolyPlaceTrap: (tileIndex: number) => boolean;
  sendMonopolySkipMarketShop: () => boolean;
  sendMonopolySwapPlayer: (targetPlayerId: string) => boolean;
  sendMonopolySkipSwap: () => boolean;
  sendMonopolyRivalChoice: (choice: 'stay' | 'buyout') => boolean;
  sendMonopolyPayJail: () => boolean;
  sendMonopolyEndTurn: () => boolean;
}

interface MonopolyGameProps {
  t: Translations;
  lang: string;
  playerName: string;
  profile: PlayerProfile | null;
  friendships: FriendshipRecord[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  roomClient: MonopolyRoomControls;
  onBack: () => void;
}

interface SoloSlotConfig {
  id: string;
  name: string;
  color: string;
  token: MonopolyTokenId;
  isBot: boolean;
}

type MonopolyViewMode = 'MODE_SELECT' | 'SOLO_SETUP' | 'SOLO_PLAY' | 'MP_BROWSER';

function getTokenLabel(tokenId: MonopolyTokenId, lang: string): string {
  const item = MONOPOLY_TOKENS.find((tk) => tk.id === tokenId);
  if (!item) return tokenId;
  if (lang === 'az') return item.labelAz;
  if (lang === 'tr') return item.labelTr;
  return item.labelEn;
}

function getMapLabel(mapId: MonopolyMapId, lang: string): string {
  const item = MONOPOLY_MAPS.find((m) => m.id === mapId);
  if (!item) return mapId;
  if (lang === 'az') return item.labelAz;
  if (lang === 'tr') return item.labelTr;
  return item.labelEn;
}

function getPerkLabel(perkId: MonopolyPerkId, lang: string): string {
  if (perkId === 'center') {
    if (lang === 'tr') return 'Şehir merkezi';
    if (lang === 'en') return 'City center';
    return 'Şəhər mərkəzi';
  }
  if (perkId === 'market') {
    if (lang === 'tr') return 'Markete yakın';
    if (lang === 'en') return 'Near market';
    return 'Marketə yaxın';
  }
  if (lang === 'tr') return 'Polis merkezi';
  if (lang === 'en') return 'Police station';
  return 'Polis şöbəsi';
}

function getPerkSentence(perkId: MonopolyPerkId, lang: string): string {
  if (perkId === 'center') {
    if (lang === 'tr') return 'Şehrin merkezinde olsun';
    if (lang === 'en') return 'Located in the city center';
    return 'Şəhərin mərkəzində olsun';
  }
  if (perkId === 'market') {
    if (lang === 'tr') return 'Markete yakın olsun';
    if (lang === 'en') return 'Located near a market';
    return 'Marketə yaxın olsun';
  }
  if (lang === 'tr') return 'Polis merkezinin yanında olsun';
  if (lang === 'en') return 'Located next to the police station';
  return 'Polis şöbəsinin yanında olsun';
}

function getRandomMapLabel(lang: string): string {
  if (lang === 'tr') return 'Rastgele';
  if (lang === 'en') return 'Random';
  return 'Təsadüfi';
}

function getMarketTierLabel(tier: MonopolyMarketTier, lang: string): string {
  if (tier === 'mini_market') {
    if (lang === 'en') return 'Mini Market';
    return 'Adi Market';
  }
  if (tier === 'supermarket') {
    return 'Supermarket';
  }
  return lang === 'en' ? 'Mall (AVM)' : 'AVM';
}

function getNetWorth(state: MonopolyState, playerId: string): number {
  const p = state.players.find((pl) => pl.id === playerId);
  if (!p) return 0;
  let total = p.cash;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === playerId) {
      total += prop.totalValue;
    }
  }
  return total;
}

export function MonopolyGame({
  t,
  lang,
  playerName,
  profile,
  friendships,
  soundEnabled,
  onToggleSound,
  roomClient,
  onBack,
}: MonopolyGameProps) {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const [allowPortraitFallback, setAllowPortraitFallback] = useState(true);

  useEffect(() => {
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => {
    const orientation = (
      screen as Screen & {
        orientation?: { lock?: (mode: string) => Promise<void>; unlock?: () => void };
      }
    ).orientation;
    let locked = false;
    if (orientation?.lock) {
      orientation
        .lock('landscape')
        .then(() => {
          locked = true;
        })
        .catch(() => {
          // Fallback rotation wrapper handles portrait phones
        });
    }
    return () => {
      if (locked && orientation?.unlock) {
        try {
          orientation.unlock();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const isPortraitNarrow = viewport.h > viewport.w && viewport.w < 768;
  const shouldRotate = isPortraitNarrow && allowPortraitFallback;

  const onlineRoom =
    roomClient.currentRoom?.gameType === 'monopoly' ? roomClient.currentRoom : null;
  const onlineMonopoly = onlineRoom?.monopoly ?? null;

  const [viewMode, setViewMode] = useState<MonopolyViewMode>('MODE_SELECT');
  const [soloCash, setSoloCash] = useState<number>(5000);
  const [soloMapId, setSoloMapId] = useState<MonopolyMapId | 'random'>('city');
  const [soloBotCount, setSoloBotCount] = useState<number>(3);
  const [liveMapOverride, setLiveMapOverride] = useState<MonopolyMapId | null>(null);
  const [mapMenuOpen, setMapMenuOpen] = useState(false);

  const [soloSlots, setSoloSlots] = useState<SoloSlotConfig[]>(() => [
    {
      id: 'p1',
      name: (profile?.displayName || playerName || 'Oyunçu 1').slice(0, 16),
      color: MONOPOLY_COLORS[0],
      token: 'hat',
      isBot: false,
    },
    { id: 'p2', name: 'Bot 1', color: MONOPOLY_COLORS[1], token: 'chess', isBot: true },
    { id: 'p3', name: 'Bot 2', color: MONOPOLY_COLORS[2], token: 'bed', isBot: true },
    { id: 'p4', name: 'Bot 3', color: MONOPOLY_COLORS[3], token: 'car', isBot: true },
  ]);
  const [soloState, setSoloState] = useState<MonopolyState | null>(null);
  const [inspectedTileIdx, setInspectedTileIdx] = useState<number | null>(null);
  const [boardAnimBusy, setBoardAnimBusy] = useState(false);
  const [jumperDir, setJumperDir] = useState<1 | -1>(1);
  const [jumperSteps, setJumperSteps] = useState<number>(3);
  const [placeTrapMode, setPlaceTrapMode] = useState(false);

  const handleSetSoloBotCount = useCallback(
    (count: number) => {
      const clamped = Math.max(0, Math.min(3, count));
      soundFX.playPickup();
      setSoloBotCount(clamped);
      const humanCount = 4 - clamped;
      setSoloSlots((prev) =>
        prev.map((slot, idx) => {
          const isBot = idx >= humanCount;
          const wasBot = slot.isBot;
          let nextName = slot.name;
          if (isBot && !wasBot) {
            nextName = `Bot ${idx - humanCount + 1}`;
          } else if (!isBot && wasBot) {
            nextName =
              lang === 'tr' ? `Oyuncu ${idx + 1}` : lang === 'en' ? `Player ${idx + 1}` : `Oyunçu ${idx + 1}`;
          } else if (isBot) {
            nextName = `Bot ${idx - humanCount + 1}`;
          }
          return { ...slot, isBot, name: nextName };
        })
      );
    },
    [lang]
  );

  // Multiplayer browser form state
  const [roomNameInput, setRoomNameInput] = useState(
    () => `${(profile?.displayName || playerName || 'Oyunçu').slice(0, 14)} Monopoly`
  );
  const [createPrivate, setCreatePrivate] = useState(false);
  const [createPasscode, setCreatePasscode] = useState('');
  const [createCash, setCreateCash] = useState<number>(5000);
  const [createMaxPlayers, setCreateMaxPlayers] = useState<number>(4);
  const [createMapId, setCreateMapId] = useState<MonopolyMapId | 'random'>('city');
  const [searchQuery, setSearchQuery] = useState('');
  const [passcodeRoom, setPasscodeRoom] = useState<RoomSummary | null>(null);
  const [joinPasscode, setJoinPasscode] = useState('');
  const [inviteSentUids, setInviteSentUids] = useState<Record<string, number>>({});
  const [kickedBanner, setKickedBanner] = useState(false);
  const lastKickedTickRef = useRef(roomClient.kickedTick);

  useEffect(() => {
    if (roomClient.kickedTick > lastKickedTickRef.current) {
      lastKickedTickRef.current = roomClient.kickedTick;
      setKickedBanner(true);
      setViewMode('MP_BROWSER');
      const timer = window.setTimeout(() => setKickedBanner(false), 3800);
      return () => window.clearTimeout(timer);
    }
  }, [roomClient.kickedTick]);

  useEffect(() => {
    if (viewMode === 'MP_BROWSER' && !onlineRoom) {
      roomClient.clearError();
      roomClient.refreshRooms();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, onlineRoom]);

  const activeState: MonopolyState | null =
    onlineMonopoly ?? (viewMode === 'SOLO_PLAY' ? soloState : null);

  const fallbackMapId: MonopolyMapId =
    viewMode === 'MP_BROWSER'
      ? createMapId === 'random'
        ? 'city'
        : createMapId
      : soloMapId === 'random'
      ? 'city'
      : soloMapId;
  const displayedMapId: MonopolyMapId = liveMapOverride ?? activeState?.mapId ?? fallbackMapId;

  // Sound feedback when dice rolls
  const prevRollRef = useRef(0);
  useEffect(() => {
    const rc = activeState?.rollCount ?? 0;
    if (rc > prevRollRef.current) {
      soundFX.playPickup();
    }
    prevRollRef.current = rc;
  }, [activeState?.rollCount]);

  // Single player smart bot loop (strictly waits until dice stop & token hops finish!)
  useEffect(() => {
    if (
      onlineMonopoly ||
      viewMode !== 'SOLO_PLAY' ||
      !soloState ||
      soloState.phase !== 'PLAYING' ||
      boardAnimBusy
    ) {
      return;
    }
    const current = getActiveMonopolyPlayer(soloState);
    if (!current || !current.isBot) return;

    const delay =
      soloState.turnStep === 'ROLL'
        ? 1100
        : soloState.turnStep === 'BUILD_OFFER' ||
          soloState.turnStep === 'MARKET_OFFER' ||
          soloState.turnStep === 'MARKET_SHOP' ||
          soloState.turnStep === 'SWAP_OFFER'
        ? 1000
        : soloState.turnStep === 'TELEPORT_PICK'
        ? 750
        : soloState.turnStep === 'RIVAL_OFFER'
        ? 1150
        : 950;
    const timer = window.setTimeout(() => {
      const action = computeMonopolyBotAction(soloState);
      if (!action) return;
      if (action.type === 'ROLL') {
        // Optimistically lock animation immediately before dice tumble starts
        setBoardAnimBusy(true);
      }
      setSoloState((prev) => {
        if (!prev) return prev;
        switch (action.type) {
          case 'PAY_JAIL':
            return payMonopolyJailFine(prev, current.id) ?? prev;
          case 'ROLL':
            return rollMonopolyDice(prev, current.id) ?? prev;
          case 'SELECT_TYPE':
            return selectMonopolyBuildingType(prev, current.id, action.buildingType) ?? prev;
          case 'TOGGLE_PERK':
            return toggleMonopolyBuildingPerk(prev, current.id, action.perkId) ?? prev;
          case 'CONFIRM_BUILD':
            soundFX.playPlace();
            return confirmMonopolyBuild(prev, current.id) ?? prev;
          case 'SKIP_BUILD':
            return skipMonopolyBuild(prev, current.id) ?? prev;
          case 'BUY_MARKET':
            soundFX.playPlace();
            return buyMonopolyMarket(prev, current.id, action.tier) ?? prev;
          case 'SKIP_MARKET':
            return skipMonopolyMarket(prev, current.id) ?? prev;
          case 'BUY_JUMPER':
            soundFX.playPlace();
            return buyMonopolyJumper(prev, current.id, action.direction, action.steps) ?? prev;
          case 'BUY_TELEPORT':
            return buyMonopolyTeleport(prev, current.id) ?? prev;
          case 'EXECUTE_TELEPORT':
            soundFX.playPlace();
            return executeMonopolyTeleport(prev, current.id, action.tileIndex) ?? prev;
          case 'BUY_TRAP':
            return buyMonopolyTrap(prev, current.id) ?? prev;
          case 'SKIP_MARKET_SHOP':
            return skipMonopolyMarketShop(prev, current.id) ?? prev;
          case 'SWAP_PLAYER':
            soundFX.playPlace();
            return resolveMonopolySwap(prev, current.id, action.targetPlayerId) ?? prev;
          case 'SKIP_SWAP':
            return skipMonopolySwap(prev, current.id) ?? prev;
          case 'RIVAL_CHOICE':
            soundFX.playPlace();
            return resolveMonopolyRivalChoice(prev, current.id, action.choice) ?? prev;
          case 'END_TURN':
            return endMonopolyTurn(prev, current.id) ?? prev;
        }
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [boardAnimBusy, onlineMonopoly, soloState, viewMode]);

  const activePlayer = activeState ? getActiveMonopolyPlayer(activeState) : null;
  const myPlayerId = onlineRoom ? roomClient.clientId : activePlayer?.id ?? 'p1';
  const myMonopolyPlayer = activeState?.players.find((p) => p.id === myPlayerId) ?? null;
  const isMyTurn = Boolean(
    activeState?.phase === 'PLAYING' &&
      activePlayer &&
      (onlineRoom ? activePlayer.id === roomClient.clientId : !activePlayer.isBot)
  );
  const amHost = Boolean(
    onlineRoom ? onlineRoom.players.find((p) => p.id === roomClient.clientId)?.isHost : true
  );

  // AUTOMATIC TURN END (NO "End Turn" button — cleanly advances after dice + token settle!)
  useEffect(() => {
    if (
      !activeState ||
      activeState.phase !== 'PLAYING' ||
      activeState.turnStep !== 'END_TURN' ||
      boardAnimBusy ||
      !activePlayer
    ) {
      return;
    }
    if (onlineRoom && activePlayer.id !== roomClient.clientId) return;
    if (!onlineRoom && activePlayer.isBot) return; // bot loop already handles bot end-turn

    const timer = window.setTimeout(() => {
      setInspectedTileIdx(null);
      if (onlineRoom) {
        roomClient.sendMonopolyEndTurn();
      } else {
        setSoloState((prev) => (prev ? endMonopolyTurn(prev, activePlayer.id) ?? prev : prev));
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [activePlayer, activeState, boardAnimBusy, onlineRoom, roomClient]);

  const acceptedFriends = useMemo(() => {
    if (!profile) return [];
    return friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => {
        const isReq = f.requesterId === profile.uid;
        return {
          uid: isReq ? f.recipientId : f.requesterId,
          displayName: isReq ? f.recipientUsername : f.requesterUsername,
          username: isReq ? f.recipientUsername : f.requesterUsername,
        };
      })
      .filter((f) => f.uid);
  }, [friendships, profile]);

  const monopolyRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roomClient.rooms.filter((r) => {
      if (r.gameType !== 'monopoly') return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [roomClient.rooms, searchQuery]);

  const handleStartSolo = useCallback(() => {
    soundFX.playClear(1, 1);
    haptics.playPlace();
    setLiveMapOverride(null);
    const chosenMap = soloMapId === 'random' ? pickRandomMonopolyMap() : soloMapId;
    const state = createMonopolyState(
      soloSlots.map((s, idx) => ({
        id: s.id,
        name: s.name.trim() || (s.isBot ? `Bot ${idx + 1}` : `Oyunçu ${idx + 1}`),
        color: s.color,
        token: s.token,
        isBot: s.isBot,
        isHost: idx === 0,
      })),
      soloCash,
      4,
      'PLAYING',
      chosenMap
    );
    state.eventSeq = 1;
    state.lastEvent = { id: 1, actorId: state.players[0]?.id ?? 'p1', kind: 'start', text: t.monopolyGameStarted };
    setInspectedTileIdx(null);
    setBoardAnimBusy(false);
    setSoloState(state);
    setViewMode('SOLO_PLAY');
  }, [soloCash, soloMapId, soloSlots, t.monopolyGameStarted]);

  const handleRoll = useCallback(() => {
    if (!isMyTurn || !myPlayerId || boardAnimBusy) return;
    haptics.playPlace();
    soundFX.playPickup();
    if (onlineRoom) {
      roomClient.sendMonopolyRoll();
    } else {
      setBoardAnimBusy(true);
      setSoloState((prev) => (prev ? rollMonopolyDice(prev, myPlayerId) ?? prev : prev));
    }
  }, [boardAnimBusy, isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handlePayJail = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPlace();
    if (onlineRoom) roomClient.sendMonopolyPayJail();
    else setSoloState((prev) => (prev ? payMonopolyJailFine(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleSelectType = useCallback(
    (bt: MonopolyBuildingType) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playPickup();
      if (onlineRoom) roomClient.sendMonopolySelectType(bt);
      else
        setSoloState((prev) =>
          prev ? selectMonopolyBuildingType(prev, myPlayerId, bt) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleTogglePerk = useCallback(
    (pk: MonopolyPerkId) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playPickup();
      if (onlineRoom) roomClient.sendMonopolyTogglePerk(pk);
      else
        setSoloState((prev) =>
          prev ? toggleMonopolyBuildingPerk(prev, myPlayerId, pk) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleConfirmBuild = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playClear(2, 2);
    haptics.playPlace();
    if (onlineRoom) roomClient.sendMonopolyConfirmBuild();
    else setSoloState((prev) => (prev ? confirmMonopolyBuild(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleSkipBuild = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPickup();
    if (onlineRoom) roomClient.sendMonopolySkipBuild();
    else setSoloState((prev) => (prev ? skipMonopolyBuild(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleBuyMarket = useCallback(
    (tier: MonopolyMarketTier) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playClear(2, 2);
      haptics.playPlace();
      if (onlineRoom) roomClient.sendMonopolyBuyMarket(tier);
      else setSoloState((prev) => (prev ? buyMonopolyMarket(prev, myPlayerId, tier) ?? prev : prev));
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleSkipMarket = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPickup();
    if (onlineRoom) roomClient.sendMonopolySkipMarket();
    else setSoloState((prev) => (prev ? skipMonopolyMarket(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleBuyJumper = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playClear(2, 2);
    haptics.playPlace();
    if (onlineRoom) roomClient.sendMonopolyBuyJumper(jumperDir, jumperSteps);
    else
      setSoloState((prev) =>
        prev ? buyMonopolyJumper(prev, myPlayerId, jumperDir, jumperSteps) ?? prev : prev
      );
  }, [isMyTurn, jumperDir, jumperSteps, myPlayerId, onlineRoom, roomClient]);

  const handleBuyTeleport = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPickup();
    setPlaceTrapMode(false);
    if (onlineRoom) roomClient.sendMonopolyBuyTeleport();
    else setSoloState((prev) => (prev ? buyMonopolyTeleport(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleExecuteTeleport = useCallback(
    (tileIndex: number) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playClear(2, 2);
      haptics.playPlace();
      if (onlineRoom) roomClient.sendMonopolyExecuteTeleport(tileIndex);
      else
        setSoloState((prev) =>
          prev ? executeMonopolyTeleport(prev, myPlayerId, tileIndex) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleBuyTrap = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPlace();
    haptics.playPlace();
    if (onlineRoom) roomClient.sendMonopolyBuyTrap();
    else setSoloState((prev) => (prev ? buyMonopolyTrap(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handlePlaceTrapOnTile = useCallback(
    (tileIndex: number) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playClear(1, 2);
      haptics.playPlace();
      setPlaceTrapMode(false);
      if (onlineRoom) roomClient.sendMonopolyPlaceTrap(tileIndex);
      else
        setSoloState((prev) =>
          prev ? placeMonopolyTrap(prev, myPlayerId, tileIndex) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleSkipMarketShop = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPickup();
    if (onlineRoom) roomClient.sendMonopolySkipMarketShop();
    else setSoloState((prev) => (prev ? skipMonopolyMarketShop(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleSwapPlayer = useCallback(
    (targetPlayerId: string) => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playClear(2, 2);
      haptics.playPlace();
      if (onlineRoom) roomClient.sendMonopolySwapPlayer(targetPlayerId);
      else
        setSoloState((prev) =>
          prev ? resolveMonopolySwap(prev, myPlayerId, targetPlayerId) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleSkipSwap = useCallback(() => {
    if (!isMyTurn || !myPlayerId) return;
    soundFX.playPickup();
    if (onlineRoom) roomClient.sendMonopolySkipSwap();
    else setSoloState((prev) => (prev ? skipMonopolySwap(prev, myPlayerId) ?? prev : prev));
  }, [isMyTurn, myPlayerId, onlineRoom, roomClient]);

  const handleRivalChoice = useCallback(
    (choice: 'stay' | 'buyout') => {
      if (!isMyTurn || !myPlayerId) return;
      soundFX.playClear(choice === 'buyout' ? 2 : 1, 1);
      haptics.playPlace();
      if (onlineRoom) roomClient.sendMonopolyRivalChoice(choice);
      else
        setSoloState((prev) =>
          prev ? resolveMonopolyRivalChoice(prev, myPlayerId, choice) ?? prev : prev
        );
    },
    [isMyTurn, myPlayerId, onlineRoom, roomClient]
  );

  const handleLeaveOrBack = useCallback(() => {
    soundFX.playPickup();
    setMapMenuOpen(false);
    setLiveMapOverride(null);
    setBoardAnimBusy(false);
    if (onlineRoom) {
      roomClient.leaveRoom();
      setViewMode('MP_BROWSER');
      return;
    }
    if (viewMode === 'SOLO_PLAY') {
      setSoloState(null);
      setViewMode('SOLO_SETUP');
      return;
    }
    if (viewMode === 'SOLO_SETUP' || viewMode === 'MP_BROWSER') {
      setViewMode('MODE_SELECT');
      return;
    }
    onBack();
  }, [onBack, onlineRoom, roomClient, viewMode]);

  const handleCreateRoom = () => {
    const trimmedName = roomNameInput.trim() || `${playerName || 'Oyunçu'} Monopoly`;
    if (createPrivate && createPasscode.trim().length < 2) return;
    soundFX.playClear(1, 1);
    const chosenMap = createMapId === 'random' ? pickRandomMonopolyMap() : createMapId;
    roomClient.createRoom(
      trimmedName,
      (profile?.displayName || playerName || 'Oyunçu').slice(0, 20),
      'monopoly',
      createPrivate,
      createPasscode.trim(),
      { startingCash: createCash, maxPlayers: createMaxPlayers, mapId: chosenMap }
    );
  };

  const handleJoinRoom = (room: RoomSummary) => {
    if (room.isPrivate) {
      setPasscodeRoom(room);
      setJoinPasscode('');
      return;
    }
    soundFX.playPickup();
    roomClient.joinRoom(
      room.id,
      (profile?.displayName || playerName || 'Oyunçu').slice(0, 20),
      ''
    );
  };

  const handleConfirmPasscodeJoin = () => {
    if (!passcodeRoom || joinPasscode.trim().length < 2) return;
    soundFX.playPickup();
    roomClient.joinRoom(
      passcodeRoom.id,
      (profile?.displayName || playerName || 'Oyunçu').slice(0, 20),
      joinPasscode.trim()
    );
    setPasscodeRoom(null);
  };

  const handleSendInvite = (targetUid: string) => {
    if (!onlineRoom) return;
    soundFX.playPickup();
    roomClient.sendGroupInvite({
      targetUid,
      gameType: 'monopoly',
      roomId: onlineRoom.id,
      kind: 'invite',
    });
    setInviteSentUids((prev) => ({ ...prev, [targetUid]: Date.now() }));
  };

  const wrapperClass = shouldRotate
    ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 origin-center z-40 flex flex-col overflow-hidden bg-[#1D3566]'
    : 'fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#1D3566]';

  const wrapperStyle = shouldRotate
    ? { width: `${viewport.h}px`, height: `${viewport.w}px` }
    : undefined;

  const inLobby = Boolean(onlineRoom && onlineMonopoly?.phase === 'LOBBY');
  const inGame = Boolean(
    activeState && (activeState.phase === 'PLAYING' || activeState.phase === 'FINISHED')
  );

  // Wait until dice fully stop AND 3D token finishes hopping before popping open action modals!
  const buildOffer =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'BUILD_OFFER'
      ? activeState.buildOffer
      : null;
  const marketOffer =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'MARKET_OFFER'
      ? activeState.marketOffer
      : null;
  const marketShop =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'MARKET_SHOP'
      ? activeState.marketShop
      : null;
  const teleportPickMode =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'TELEPORT_PICK';
  const swapOffer =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'SWAP_OFFER'
      ? activeState.swapOffer
      : null;
  const rivalOffer =
    !boardAnimBusy && isMyTurn && activeState?.turnStep === 'RIVAL_OFFER'
      ? activeState.rivalOffer
      : null;
  const boardPickMode: 'teleport' | 'trap' | null = teleportPickMode
    ? 'teleport'
    : placeTrapMode && isMyTurn && (myMonopolyPlayer?.traps ?? 0) > 0
    ? 'trap'
    : null;
  const offerTotal = buildOffer ? computeOfferTotal(buildOffer) : 0;
  const offerStayFee = buildOffer && offerTotal > 0
    ? computeStayFee(offerTotal, buildOffer.selectedPerks.length)
    : 0;

  const inspectedProp =
    inspectedTileIdx !== null && activeState ? activeState.properties[inspectedTileIdx] : undefined;
  const inspectedOwner =
    inspectedProp && activeState
      ? activeState.players.find((p) => p.id === inspectedProp.ownerId) ?? null
      : null;

  return (
    <div className={wrapperClass} style={wrapperStyle}>
      {/* Live 3D canvas background fills entire game viewport when playing */}
      {inGame && activeState && (
        <div className="absolute inset-0 z-0">
          <MonopolyBoard3D
            state={activeState}
            mapId={displayedMapId}
            activePlayerId={activePlayer?.id ?? null}
            pickMode={boardPickMode}
            onAnimBusyChange={setBoardAnimBusy}
            onDiceLand={() => soundFX.playPlace()}
            onHopTick={() => soundFX.playPickup()}
            onTileClick={(idx) => {
              if (teleportPickMode) {
                if (idx !== activePlayer?.pos) handleExecuteTeleport(idx);
                return;
              }
              if (placeTrapMode && isMyTurn && (myMonopolyPlayer?.traps ?? 0) > 0) {
                const tile = activeState.tiles[idx];
                if (
                  tile &&
                  tile.kind !== 'start' &&
                  tile.kind !== 'jail' &&
                  tile.kind !== 'goto_jail' &&
                  !activeState.traps?.[idx]
                ) {
                  handlePlaceTrapOnTile(idx);
                }
                return;
              }
              if (activeState.properties[idx]) {
                setInspectedTileIdx((prev) => (prev === idx ? null : idx));
              } else {
                setInspectedTileIdx(null);
              }
            }}
          />
        </div>
      )}

      {/* Subtle gradient ambiance for non-3D setup/lobby screens */}
      {!inGame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #06D6FA 0%, transparent 45%), radial-gradient(circle at 80% 75%, #FFD22E 0%, transparent 45%)',
          }}
        />
      )}

      {/* COMPACT TOP BAR (solid surface — no backdrop-blur over WebGL!) */}
      <header className="relative z-20 shrink-0 h-11 px-2 sm:px-3 bg-[#131C33]/92 border-b-2 border-[#06D6FA]/40 flex items-center gap-2">
        <button
          type="button"
          onClick={handleLeaveOrBack}
          aria-label={t.backToMenu}
          className="h-8 px-2.5 rounded-lg bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] text-[#131C33] inline-flex items-center gap-1 text-xs font-extrabold cursor-pointer shrink-0 active:translate-y-[1px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{onlineRoom ? t.monopolyLeaveBtn : t.backToMenu}</span>
        </button>

        {inGame && activeState ? (
          <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
            {activeState.players.map((p, idx) => {
              const isTurn =
                activeState.phase === 'PLAYING' &&
                activeState.turnIndex % activeState.players.length === idx;
              return (
                <div
                  key={p.id}
                  className={`shrink-0 h-8 px-1.5 sm:px-2 rounded-lg border-2 flex items-center gap-1.5 transition-all ${
                    p.bankrupt
                      ? 'bg-slate-800/80 border-slate-600 opacity-50 grayscale'
                      : isTurn
                      ? 'bg-[#FFFDF5] border-[#FFD22E]'
                      : 'bg-[#1D2E54] border-[#334E88] text-white'
                  }`}
                >
                  <div
                    className="w-6 h-6 rounded-md bg-white border border-[#131C33] flex items-center justify-center shrink-0"
                    style={{ boxShadow: `0 0 0 1.5px ${p.color}` }}
                  >
                    <MonopolyTokenSvg token={p.token} color={p.color} className="w-5 h-5" />
                  </div>
                  <div className="leading-none min-w-0">
                    <div
                      className={`text-[9px] font-extrabold truncate max-w-[58px] sm:max-w-[78px] flex items-center gap-0.5 ${
                        isTurn ? 'text-[#131C33]' : 'text-blue-100'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      {p.inJail && <Lock className="w-2.5 h-2.5 text-[#EF4444] shrink-0" />}
                    </div>
                    <div
                      className={`text-[10px] font-black tabular-nums flex items-center gap-1 ${
                        isTurn ? 'text-[#15803D]' : 'text-[#FFD22E]'
                      }`}
                    >
                      <span>{p.bankrupt ? '✕' : `$${p.cash}`}</span>
                      {!p.bankrupt && (p.traps ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1 rounded bg-[#EA580C] text-white text-[8px] font-black leading-tight">
                          <ShieldAlert className="w-2 h-2" />
                          {p.traps}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <span className="font-display text-sm sm:text-base font-extrabold text-[#FFD22E] truncate">
              {t.monopolyTitle}
            </span>
            {onlineRoom && (
              <span className="px-2 py-0.5 rounded-md bg-[#2563EB] text-white text-[10px] font-extrabold shrink-0">
                #{onlineRoom.id}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {inGame && (
            <button
              type="button"
              onClick={() => setMapMenuOpen((v) => !v)}
              aria-label="Map"
              className="h-8 px-2 rounded-lg bg-[#253560] hover:bg-[#31467E] border border-[#06D6FA]/50 text-[#FFD22E] inline-flex items-center gap-1 text-[10px] font-extrabold cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{getMapLabel(displayedMapId, lang)}</span>
            </button>
          )}
          {isPortraitNarrow && (
            <button
              type="button"
              onClick={() => setAllowPortraitFallback((v) => !v)}
              aria-label="Rotate"
              className="h-8 w-8 rounded-lg bg-[#253560] hover:bg-[#31467E] border border-[#06D6FA]/50 text-[#06D6FA] flex items-center justify-center cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="Sound"
            className="h-8 w-8 rounded-lg bg-[#253560] hover:bg-[#31467E] border border-[#06D6FA]/50 text-white flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-300" />
            )}
          </button>
        </div>
      </header>

      {/* LIVE MAP SWITCHER POPOVER (in 3D play) */}
      {inGame && mapMenuOpen && (
        <div className="fixed top-12 right-2 z-30 w-[210px] rounded-xl bg-[#131C33] border-2 border-[#06D6FA] p-2 shadow-lg flex flex-col gap-1">
          {MONOPOLY_MAPS.map((mp) => (
            <button
              key={mp.id}
              type="button"
              onClick={() => {
                soundFX.playPickup();
                setLiveMapOverride(mp.id);
                setMapMenuOpen(false);
              }}
              className={`h-8 px-2.5 rounded-lg text-xs font-extrabold flex items-center gap-2 cursor-pointer border ${
                displayedMapId === mp.id
                  ? 'bg-[#FFD22E] text-[#131C33] border-[#131C33]'
                  : 'bg-[#1D2E54] text-white border-[#334E88] hover:bg-[#253A6A]'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-[#131C33] shrink-0"
                style={{ backgroundColor: mp.swatch }}
              />
              <span className="truncate">{getMapLabel(mp.id, lang)}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              soundFX.playPickup();
              setLiveMapOverride(pickRandomMonopolyMap());
              setMapMenuOpen(false);
            }}
            className="h-8 px-2.5 rounded-lg text-xs font-extrabold flex items-center gap-2 cursor-pointer border bg-[#2563EB] text-white border-[#06D6FA] hover:bg-[#3B82F6]"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{getRandomMapLabel(lang)}</span>
          </button>
        </div>
      )}

      {/* SETUP / LOBBY SCREENS */}
      {!inGame && (
        <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 overflow-hidden">
          {/* 1) MODE SELECTION */}
          {!onlineRoom && viewMode === 'MODE_SELECT' && (
            <div className="w-full max-w-[680px] flex flex-col gap-3">
              <div className="text-center">
                <h2
                  className="font-display text-xl sm:text-2xl font-black text-white"
                  style={{ textShadow: '0 2px 0 #131C33' }}
                >
                  {t.monopolyTitle} 3D
                </h2>
                <p className="text-xs font-semibold text-blue-100/90 mt-0.5">
                  {t.monopolySubtitle}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playPickup();
                    setViewMode('SOLO_SETUP');
                  }}
                  className="rounded-2xl bg-[#FFFDF5] hover:bg-white border-[3px] border-[#131C33] shadow-[0_5px_0_#131C33] active:translate-y-[2px] active:shadow-none p-4 sm:p-5 flex flex-col items-center gap-2 text-center cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center shadow-[0_3px_0_#131C33]">
                    <MonopolyTokenSvg token="hat" color="#EF4444" className="w-9 h-9" />
                  </div>
                  <div className="font-display text-base sm:text-lg font-extrabold text-[#131C33]">
                    {t.monopolySingleTitle}
                  </div>
                  <p className="text-[11px] font-bold text-slate-600 leading-snug">
                    {t.monopolySingleDesc}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playPickup();
                    setViewMode('MP_BROWSER');
                  }}
                  className="rounded-2xl bg-[#FFFDF5] hover:bg-white border-[3px] border-[#131C33] shadow-[0_5px_0_#131C33] active:translate-y-[2px] active:shadow-none p-4 sm:p-5 flex flex-col items-center gap-2 text-center cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#06D6FA] border-2 border-[#131C33] flex items-center justify-center shadow-[0_3px_0_#131C33]">
                    <Users className="w-7 h-7 text-[#131C33]" strokeWidth={2.5} />
                  </div>
                  <div className="font-display text-base sm:text-lg font-extrabold text-[#131C33]">
                    {t.monopolyMultiTitle}
                  </div>
                  <p className="text-[11px] font-bold text-slate-600 leading-snug">
                    {t.monopolyMultiDesc}
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* 2) SINGLE PLAYER SETUP (Bot Count + Names + Colors + Colored 3D Tokens + Random/Map + Cash) */}
          {!onlineRoom && viewMode === 'SOLO_SETUP' && (
            <div className="w-full max-w-[820px] h-full max-h-full flex flex-col gap-2 overflow-hidden">
              {/* Bot count selector for same-phone pass-and-play */}
              <div className="shrink-0 bg-[#131C33] rounded-xl border-2 border-[#FFD22E]/60 px-3 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[#FFD22E] shrink-0" />
                  <span className="text-xs font-black text-white truncate">
                    {lang === 'tr' ? 'Kaç bot olsun?' : lang === 'en' ? 'How many bots?' : 'Neçə bot olsun?'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[0, 1, 2, 3].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleSetSoloBotCount(cnt)}
                      className={`h-7 min-w-[34px] px-2 rounded-lg text-xs font-black border-2 cursor-pointer tabular-nums ${
                        soloBotCount === cnt
                          ? 'bg-[#FFD22E] text-[#131C33] border-[#131C33]'
                          : 'bg-[#1D2E54] text-white border-[#334E88]'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                  <span className="hidden sm:inline text-[10px] font-extrabold text-[#06D6FA] pl-1 tabular-nums">
                    {4 - soloBotCount} {lang === 'tr' ? 'oyuncu' : lang === 'en' ? 'human' : 'oyunçu'} · {soloBotCount} bot
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-h-0 overflow-y-auto pr-0.5">
                {soloSlots.map((slot, idx) => (
                  <div
                    key={slot.id}
                    className={`rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] p-2 flex flex-col gap-1.5 ${
                      slot.isBot ? 'bg-[#EEF2FF]' : 'bg-[#FFFDF5]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-9 h-9 rounded-lg bg-white border-2 border-[#131C33] flex items-center justify-center shrink-0"
                        style={{ boxShadow: `0 0 0 1.5px ${slot.color}` }}
                      >
                        <MonopolyTokenSvg token={slot.token} color={slot.color} className="w-7 h-7" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-[9px] font-black uppercase ${
                            slot.isBot ? 'text-indigo-700' : 'text-[#15803D]'
                          }`}
                        >
                          {slot.isBot
                            ? `BOT ${idx - (4 - soloBotCount) + 1}`
                            : lang === 'tr'
                            ? `OYUNCU ${idx + 1}`
                            : lang === 'en'
                            ? `PLAYER ${idx + 1}`
                            : `OYUNÇU ${idx + 1}`}
                        </div>
                        <input
                          type="text"
                          maxLength={16}
                          value={slot.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSoloSlots((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, name: val } : s))
                            );
                          }}
                          className="w-full h-6 px-1.5 rounded-md bg-slate-100 border border-[#131C33] text-[11px] font-bold text-[#131C33]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {MONOPOLY_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            soundFX.playPickup();
                            setSoloSlots((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, color: hex } : s))
                            );
                          }}
                          className={`h-4 rounded border-2 cursor-pointer ${
                            slot.color === hex
                              ? 'border-[#131C33] ring-1 ring-[#FFD22E]'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {MONOPOLY_TOKENS.map((tk) => (
                        <button
                          key={tk.id}
                          type="button"
                          title={getTokenLabel(tk.id, lang)}
                          onClick={() => {
                            soundFX.playPickup();
                            setSoloSlots((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, token: tk.id } : s))
                            );
                          }}
                          className={`h-7 rounded-md border flex items-center justify-center cursor-pointer ${
                            slot.token === tk.id
                              ? 'bg-[#FEF08A] border-[#131C33] border-2'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <MonopolyTokenSvg token={tk.id} color={slot.color} className="w-5 h-5" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Map Picker (with Random!) + Cash + Play */}
              <div className="shrink-0 bg-[#131C33] rounded-xl border-2 border-[#06D6FA]/40 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPickup();
                      setSoloMapId('random');
                    }}
                    className={`h-7 px-2 rounded-lg text-[10px] font-extrabold border-2 inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                      soloMapId === 'random'
                        ? 'bg-[#06D6FA] text-[#131C33] border-[#131C33]'
                        : 'bg-[#2563EB] text-white border-[#334E88]'
                    }`}
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>{getRandomMapLabel(lang)}</span>
                  </button>
                  {MONOPOLY_MAPS.map((mp) => (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => {
                        soundFX.playPickup();
                        setSoloMapId(mp.id);
                      }}
                      className={`h-7 px-2 rounded-lg text-[10px] font-extrabold border-2 inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                        soloMapId === mp.id
                          ? 'bg-[#FFD22E] text-[#131C33] border-[#131C33]'
                          : 'bg-[#1D2E54] text-white border-[#334E88]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#131C33]"
                        style={{ backgroundColor: mp.swatch }}
                      />
                      <span>{getMapLabel(mp.id, lang)}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 ml-auto">
                  {MONOPOLY_STARTING_CASH_OPTIONS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setSoloCash(amt)}
                      className={`h-7 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer tabular-nums ${
                        soloCash === amt
                          ? 'bg-[#06D6FA] text-[#131C33] border-[#131C33]'
                          : 'bg-[#1D2E54] text-white border-[#334E88]'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleStartSolo}
                    className="h-8 px-5 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] font-display text-xs font-black text-[#131C33] cursor-pointer"
                  >
                    {t.monopolyPlayBtn}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3) MULTIPLAYER BROWSER */}
          {!onlineRoom && viewMode === 'MP_BROWSER' && (
            <div className="w-full max-w-[820px] h-full max-h-full grid grid-cols-1 sm:grid-cols-[280px_1fr] gap-2.5 overflow-hidden">
              <div className="rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] p-3 flex flex-col gap-2 overflow-y-auto">
                <div className="font-display text-sm font-extrabold text-[#131C33]">
                  {t.monopolyCreateRoom}
                </div>
                <input
                  type="text"
                  maxLength={28}
                  value={roomNameInput}
                  onChange={(e) => setRoomNameInput(e.target.value)}
                  placeholder={t.monopolyRoomName}
                  className="h-8 px-2.5 rounded-lg bg-slate-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33]"
                />
                <div className="grid grid-cols-3 gap-1">
                  {MONOPOLY_MAPS.map((mp) => (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => setCreateMapId(mp.id)}
                      className={`h-6 px-1 rounded-md border text-[9px] font-extrabold truncate cursor-pointer ${
                        createMapId === mp.id
                          ? 'bg-[#FFD22E] border-[#131C33] text-[#131C33]'
                          : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      {getMapLabel(mp.id, lang)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCreateMapId('random')}
                    className={`col-span-3 h-6 px-2 rounded-md border text-[9px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                      createMapId === 'random'
                        ? 'bg-[#06D6FA] border-[#131C33] text-[#131C33]'
                        : 'bg-blue-50 border-blue-300 text-blue-900'
                    }`}
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>{getRandomMapLabel(lang)}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#131C33]">
                  <span>{t.monopolyMaxPlayers}</span>
                  <div className="flex gap-1">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setCreateMaxPlayers(n)}
                        className={`w-7 h-6 rounded-md border-2 text-xs font-black cursor-pointer ${
                          createMaxPlayers === n
                            ? 'bg-[#FFD22E] border-[#131C33]'
                            : 'bg-slate-100 border-slate-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {MONOPOLY_STARTING_CASH_OPTIONS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCreateCash(amt)}
                      className={`h-6 rounded-md border text-[10px] font-extrabold tabular-nums cursor-pointer ${
                        createCash === amt
                          ? 'bg-[#06D6FA] border-[#131C33] text-[#131C33]'
                          : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#131C33] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createPrivate}
                    onChange={(e) => setCreatePrivate(e.target.checked)}
                    className="w-4 h-4 accent-[#2563EB]"
                  />
                  <span>{t.monopolyPrivateRoom}</span>
                </label>
                {createPrivate && (
                  <input
                    type="text"
                    maxLength={12}
                    value={createPasscode}
                    onChange={(e) => setCreatePasscode(e.target.value)}
                    placeholder={t.monopolyPasscode}
                    className="h-8 px-2.5 rounded-lg bg-slate-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33]"
                  />
                )}
                <button
                  type="button"
                  disabled={!roomClient.connected || (createPrivate && createPasscode.trim().length < 2)}
                  onClick={handleCreateRoom}
                  className="mt-auto h-9 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] font-display text-xs font-black text-[#131C33] cursor-pointer"
                >
                  {t.monopolyCreateBtn}
                </button>
              </div>

              <div className="rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] p-3 flex flex-col gap-2 min-h-0 overflow-hidden">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.monopolySearchRooms}
                      className="w-full h-8 pl-8 pr-2 rounded-lg bg-slate-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => roomClient.refreshRooms()}
                    className="h-8 w-8 rounded-lg bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#131C33]" />
                  </button>
                </div>

                {(kickedBanner || roomClient.errorMessage) && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-rose-100 border border-rose-500 text-rose-800 text-[11px] font-extrabold">
                    {kickedBanner ? t.monopolyKickedNotice : roomClient.errorMessage}
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                  {monopolyRooms.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-slate-500 text-xs font-bold py-6">
                      {t.monopolyNoRooms}
                    </div>
                  ) : (
                    monopolyRooms.map((rm) => {
                      const isFull = rm.playerCount >= rm.maxPlayers;
                      const joinable = !isFull && rm.status === 'LOBBY';
                      return (
                        <div
                          key={rm.id}
                          className="p-2 rounded-xl bg-slate-50 border-2 border-[#131C33] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#131C33] truncate flex items-center gap-1">
                              {rm.isPrivate && <Lock className="w-3 h-3 text-[#D97706] shrink-0" />}
                              <span className="truncate">{rm.name}</span>
                            </div>
                            <div className="text-[10px] font-bold text-slate-600 tabular-nums">
                              #{rm.id} · {rm.hostName} · {rm.playerCount}/{rm.maxPlayers}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!joinable}
                            onClick={() => handleJoinRoom(rm)}
                            className="h-7 px-3 rounded-lg bg-[#06D6FA] disabled:bg-slate-200 disabled:text-slate-400 border-2 border-[#131C33] text-[11px] font-extrabold text-[#131C33] cursor-pointer shrink-0"
                          >
                            {rm.status !== 'LOBBY'
                              ? t.monopolyInGame
                              : isFull
                              ? t.monopolyFull
                              : t.monopolyJoinBtn}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4) MULTIPLAYER LOBBY */}
          {inLobby && onlineRoom && onlineMonopoly && (
            <div className="w-full max-w-[820px] h-full max-h-full grid grid-cols-1 sm:grid-cols-[1.15fr_1fr] gap-2.5 overflow-hidden">
              <div className="rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] p-3 flex flex-col gap-2 min-h-0 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                    {onlineRoom.name}
                  </div>
                  <span className="text-[11px] font-extrabold text-[#2563EB] tabular-nums">
                    {onlineMonopoly.players.length}/{onlineMonopoly.maxPlayers}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  {onlineMonopoly.players.map((p) => (
                    <div
                      key={p.id}
                      className="p-1.5 rounded-xl bg-slate-50 border-2 border-[#131C33] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg bg-white border-2 border-[#131C33] flex items-center justify-center shrink-0"
                          style={{ boxShadow: `0 0 0 1.5px ${p.color}` }}
                        >
                          <MonopolyTokenSvg token={p.token} color={p.color} className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#131C33] truncate flex items-center gap-1">
                            {p.isHost && <Crown className="w-3.5 h-3.5 text-[#EAB308] shrink-0" />}
                            <span className="truncate">{p.name}</span>
                          </div>
                          <div className="text-[10px] font-bold text-slate-500">
                            {getTokenLabel(p.token, lang)}
                          </div>
                        </div>
                      </div>
                      {amHost && p.id !== roomClient.clientId && (
                        <button
                          type="button"
                          onClick={() => roomClient.sendMonopolyKick(p.id)}
                          className="h-7 px-2 rounded-lg bg-rose-100 border border-rose-500 text-rose-700 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserMinus className="w-3 h-3" />
                          <span>{t.monopolyKickBtn}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {myMonopolyPlayer && (
                  <div className="pt-1 border-t border-slate-200 flex flex-col gap-1.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      {MONOPOLY_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => roomClient.sendMonopolyCustomize({ color: hex })}
                          className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                            myMonopolyPlayer.color === hex
                              ? 'border-[#131C33] ring-2 ring-[#FFD22E]'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      {MONOPOLY_TOKENS.map((tk) => (
                        <button
                          key={tk.id}
                          type="button"
                          onClick={() => roomClient.sendMonopolyCustomize({ token: tk.id })}
                          className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                            myMonopolyPlayer.token === tk.id
                              ? 'bg-[#FEF08A] border-[#131C33]'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <MonopolyTokenSvg
                            token={tk.id}
                            color={myMonopolyPlayer.color}
                            className="w-6 h-6"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] p-3 flex flex-col gap-2 min-h-0 overflow-hidden">
                <div className="flex flex-col gap-1.5">
                  <div className="font-display text-xs font-extrabold text-[#131C33] uppercase">
                    {t.monopolyHostSettings}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {MONOPOLY_MAPS.map((mp) => (
                      <button
                        key={mp.id}
                        type="button"
                        disabled={!amHost}
                        onClick={() => roomClient.sendMonopolySettings({ mapId: mp.id })}
                        className={`h-6 px-1 rounded-md border text-[9px] font-extrabold truncate cursor-pointer disabled:opacity-60 ${
                          onlineMonopoly.mapId === mp.id
                            ? 'bg-[#FFD22E] border-[#131C33] text-[#131C33]'
                            : 'bg-slate-100 border-slate-300 text-slate-700'
                        }`}
                      >
                        {getMapLabel(mp.id, lang)}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!amHost}
                      onClick={() => roomClient.sendMonopolySettings({ mapId: pickRandomMonopolyMap() })}
                      className="col-span-3 h-6 px-2 rounded-md border bg-blue-50 border-blue-300 text-blue-900 text-[9px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>{getRandomMapLabel(lang)}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold text-[#131C33]">
                    <span>{t.monopolyStartingCash}</span>
                    <div className="flex gap-1">
                      {MONOPOLY_STARTING_CASH_OPTIONS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={!amHost}
                          onClick={() => roomClient.sendMonopolySettings({ startingCash: amt })}
                          className={`h-6 px-1.5 rounded-md border text-[9px] font-extrabold tabular-nums cursor-pointer disabled:opacity-60 ${
                            onlineMonopoly.startingCash === amt
                              ? 'bg-[#06D6FA] border-[#131C33]'
                              : 'bg-slate-100 border-slate-300'
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold text-[#131C33]">
                    <span>{t.monopolyMaxPlayers}</span>
                    <div className="flex gap-1">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={!amHost || n < onlineMonopoly.players.length}
                          onClick={() => roomClient.sendMonopolySettings({ maxPlayers: n })}
                          className={`w-7 h-6 rounded-md border text-[10px] font-extrabold cursor-pointer disabled:opacity-50 ${
                            onlineMonopoly.maxPlayers === n
                              ? 'bg-[#FFD22E] border-[#131C33]'
                              : 'bg-slate-100 border-slate-300'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-h-0 pt-1 border-t border-slate-200 flex flex-col gap-1 overflow-hidden">
                  <div className="text-[10px] font-extrabold uppercase text-[#15803D]">
                    {t.monopolyInviteFriends}
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1">
                    {acceptedFriends.length === 0 ? (
                      <div className="text-[11px] font-bold text-slate-400 py-1">
                        {t.monopolyNoFriendsOnline}
                      </div>
                    ) : (
                      acceptedFriends.map((fr) => {
                        const online = roomClient.onlineFriends[fr.uid];
                        const alreadyHere = online?.roomId === onlineRoom.id;
                        const sent = Boolean(inviteSentUids[fr.uid]);
                        return (
                          <div
                            key={fr.uid}
                            className="p-1.5 rounded-lg bg-slate-50 border border-slate-300 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  online ? 'bg-[#16A34A]' : 'bg-slate-300'
                                }`}
                              />
                              <span className="text-[11px] font-extrabold text-[#131C33] truncate">
                                {fr.displayName}
                              </span>
                            </div>
                            {alreadyHere ? (
                              <span className="text-[10px] font-extrabold text-[#15803D]">✓</span>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  !online ||
                                  onlineMonopoly.players.length >= onlineMonopoly.maxPlayers
                                }
                                onClick={() => handleSendInvite(fr.uid)}
                                className="h-6 px-2 rounded-md bg-[#34D366] disabled:bg-slate-200 disabled:text-slate-400 border border-[#131C33] text-[10px] font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-2.5 h-2.5" />
                                <span>{sent ? t.monopolyInvited : t.monopolyInviteBtn}</span>
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {amHost ? (
                  <button
                    type="button"
                    disabled={onlineMonopoly.players.length < 2}
                    onClick={() => roomClient.sendMonopolyStart()}
                    className="shrink-0 h-9 rounded-xl bg-[#34D366] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] font-display text-sm font-black text-[#131C33] cursor-pointer"
                  >
                    {t.monopolyStartBtn} ({onlineMonopoly.players.length}/2+)
                  </button>
                ) : (
                  <div className="shrink-0 h-9 rounded-xl bg-slate-100 border-2 border-slate-300 flex items-center justify-center text-xs font-extrabold text-slate-600">
                    {t.monopolyWaitingHost}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      )}

      {/* 3D GAME BOTTOM HUD DOCK (minimal occlusion!) */}
      {inGame && activeState && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[96vw]">
          {activeState.lastEvent && (
            <div className="pointer-events-auto px-3 py-1 rounded-full bg-[#131C33]/92 border-2 border-[#FFD22E] text-[#FFFDF5] text-[11px] font-extrabold shadow-md tabular-nums">
              {activeState.lastEvent.text}
            </div>
          )}

          {/* Board pick banners (Teleport or Trap Placement) */}
          {teleportPickMode && (
            <div className="pointer-events-auto px-3.5 py-1.5 rounded-xl bg-[#06D6FA] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-[#131C33] text-xs font-black flex items-center gap-1.5">
              <Zap className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'tr'
                  ? 'Işınlanmak için tahtada bir kare seç!'
                  : lang === 'en'
                  ? 'Tap any tile on the board to teleport!'
                  : 'Işınlanmaq üçün taxtada istədiyin xananı seç!'}
              </span>
            </div>
          )}
          {!teleportPickMode && placeTrapMode && isMyTurn && (myMonopolyPlayer?.traps ?? 0) > 0 && (
            <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-[#F97316] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-white text-xs font-black flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'tr'
                  ? 'Kapan koymak için bir kare seç!'
                  : lang === 'en'
                  ? 'Tap a tile to place your Bear Trap!'
                  : 'Ayı qapanı qoymaq üçün xana seç!'}
              </span>
              <button
                type="button"
                onClick={() => setPlaceTrapMode(false)}
                className="w-5 h-5 rounded-full bg-[#131C33] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#131C33]/92 border-2 border-[#06D6FA]/60 shadow-[0_5px_0_#0B1120]">
            {activeState.phase === 'PLAYING' &&
              isMyTurn &&
              !boardAnimBusy &&
              activeState.turnStep === 'ROLL' && (
                <>
                  {!onlineRoom && soloBotCount < 3 && activePlayer && (
                    <span className="inline-flex items-center gap-1.5 pr-1 text-[11px] font-black text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-white shrink-0"
                        style={{ backgroundColor: activePlayer.color }}
                      />
                      <span className="max-w-[90px] truncate">{activePlayer.name}</span>
                    </span>
                  )}
                  {(myMonopolyPlayer?.traps ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playPickup();
                        setPlaceTrapMode((v) => !v);
                      }}
                      title="Ayı qapanı"
                      className={`h-9 px-2.5 rounded-xl border-2 border-[#131C33] text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                        placeTrapMode
                          ? 'bg-[#EF4444] text-white'
                          : 'bg-[#F97316] hover:bg-[#FB923C] text-[#131C33]'
                      }`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span className="tabular-nums">{myMonopolyPlayer?.traps}</span>
                    </button>
                  )}
                  {myMonopolyPlayer?.inJail && myMonopolyPlayer.cash >= 150 && (
                    <button
                      type="button"
                      onClick={handlePayJail}
                      className="h-9 px-3 rounded-xl bg-[#FF5A4E] border-2 border-[#131C33] text-xs font-black text-white cursor-pointer"
                    >
                      $150
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPlaceTrapMode(false);
                      handleRoll();
                    }}
                    className="h-9 px-5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-xs font-black text-[#131C33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Dices className="w-4 h-4" />
                    <span>{t.monopolyRollBtn}</span>
                  </button>
                </>
              )}

            {activeState.phase === 'PLAYING' &&
              (boardAnimBusy || !isMyTurn || activeState.turnStep === 'END_TURN') && (
                <span className="px-2 text-xs font-extrabold text-blue-100">
                  {activePlayer?.name}…
                </span>
              )}
          </div>
        </div>
      )}

      {/* BUILDING PICKER MODAL (with top-right X skip button on BOTH steps!) */}
      {buildOffer && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/55 flex items-center justify-center p-3">
          <div className="relative w-full max-w-[520px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-3.5 pt-11 flex flex-col gap-3">
            {/* Prominent top-right X skip button */}
            <button
              type="button"
              onClick={handleSkipBuild}
              aria-label={t.monopolySkipBtn}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#EF4444] hover:bg-[#DC2626] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={3.2} />
            </button>

            {buildOffer.step === 'TYPE' ? (
              <div className="grid grid-cols-3 gap-2.5">
                {MONOPOLY_BUILDING_ORDER.map((bt) => {
                  const price = buildOffer.typePrices[bt];
                  const affordable = (myMonopolyPlayer?.cash ?? 0) >= price;
                  return (
                    <button
                      key={bt}
                      type="button"
                      disabled={!affordable}
                      onClick={() => handleSelectType(bt)}
                      className="group rounded-2xl bg-white hover:bg-[#FEF9C3] disabled:opacity-45 border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none overflow-hidden flex flex-col cursor-pointer transition-all"
                    >
                      <div className="aspect-square w-full overflow-hidden bg-slate-100">
                        <img
                          src={BUILDING_IMAGES[bt]}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="py-1.5 font-display text-sm font-black text-[#15803D] tabular-nums bg-[#FFFDF5] border-t-2 border-[#131C33]">
                        ${price}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 px-0.5 pr-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {buildOffer.selectedType && (
                      <img
                        src={BUILDING_IMAGES[buildOffer.selectedType]}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-lg border-2 border-[#131C33] object-cover shrink-0"
                      />
                    )}
                    <span className="font-display text-xs sm:text-sm font-black text-[#131C33] truncate">
                      {lang === 'tr'
                        ? 'İstediğin özellikleri seç'
                        : lang === 'en'
                        ? 'Choose any features'
                        : 'İstədiyin xüsusiyyətləri seç'}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#131C33] text-[#FFD22E] text-[10px] font-black tabular-nums shrink-0">
                    2 / 2
                  </span>
                </div>

                {/* Clean multi-select checkbox sentence rows */}
                <div className="flex flex-col gap-2">
                  {MONOPOLY_PERK_ORDER.map((pk) => {
                    const price = buildOffer.perkPrices[pk];
                    const active = buildOffer.selectedPerks.includes(pk);
                    const affordable =
                      active || (myMonopolyPlayer?.cash ?? 0) >= offerTotal + price;
                    return (
                      <button
                        key={pk}
                        type="button"
                        disabled={!affordable}
                        onClick={() => handleTogglePerk(pk)}
                        className={`w-full px-3 py-2.5 rounded-xl border-[2.5px] flex items-center gap-3 text-left cursor-pointer transition-all disabled:opacity-45 ${
                          active
                            ? 'bg-[#DCFCE7] border-[#16A34A] shadow-[0_3px_0_#15803D]'
                            : 'bg-white hover:bg-slate-50 border-[#131C33] shadow-[0_3px_0_#131C33]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-md border-[2.5px] shrink-0 flex items-center justify-center transition-colors ${
                            active
                              ? 'bg-[#16A34A] border-[#15803D]'
                              : 'bg-white border-[#131C33]'
                          }`}
                        >
                          {active && <Check className="w-4 h-4 text-white" strokeWidth={3.5} />}
                        </span>
                        <span className="flex-1 text-xs sm:text-sm font-extrabold text-[#131C33]">
                          {getPerkSentence(pk, lang)}
                        </span>
                        <span className="font-display text-xs sm:text-sm font-black text-[#15803D] tabular-nums shrink-0">
                          +${price}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmBuild}
                    className="flex-1 h-11 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-base font-black text-[#131C33] inline-flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                  >
                    <Check className="w-5 h-5" strokeWidth={3} />
                    <span>${offerTotal}</span>
                    <span className="text-[10px] font-extrabold text-[#064E3B] px-1.5 py-0.5 rounded bg-white/60">
                      {t.monopolyRent}: ${offerStayFee}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MARKET PURCHASE MODAL (Adi Market / Supermarket / AVM + top-right X skip button!) */}
      {marketOffer && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/55 flex items-center justify-center p-3">
          <div className="relative w-full max-w-[540px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-3.5 pt-11 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSkipMarket}
              aria-label={t.monopolySkipBtn}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#EF4444] hover:bg-[#DC2626] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={3.2} />
            </button>

            <div className="absolute top-3 left-3.5 font-display text-sm font-black text-[#131C33] uppercase">
              {lang === 'tr' ? 'Market Seç' : lang === 'en' ? 'Choose Market' : 'Market Seç'}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {MONOPOLY_MARKET_ORDER.map((tier) => {
                const price = marketOffer.prices[tier];
                const fee = marketOffer.fees[tier];
                const affordable = (myMonopolyPlayer?.cash ?? 0) >= price;
                return (
                  <button
                    key={tier}
                    type="button"
                    disabled={!affordable}
                    onClick={() => handleBuyMarket(tier)}
                    className="group rounded-2xl bg-white hover:bg-[#FEF9C3] disabled:opacity-45 border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none overflow-hidden flex flex-col cursor-pointer transition-all"
                  >
                    <div className="aspect-square w-full overflow-hidden bg-slate-100">
                      <img
                        src={MARKET_IMAGES[tier]}
                        alt={getMarketTierLabel(tier, lang)}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="w-full py-1.5 px-1 bg-[#FFFDF5] border-t-2 border-[#131C33] flex flex-col items-center gap-0.5">
                      <div className="text-[11px] font-black text-[#131C33] leading-tight truncate max-w-full">
                        {getMarketTierLabel(tier, lang)}
                      </div>
                      <div className="font-display text-sm font-black text-[#15803D] tabular-nums leading-none">
                        ${price}
                      </div>
                      <div className="text-[10px] font-extrabold text-[#B45309] bg-[#FEF3C7] border border-[#D97706] rounded px-1.5 py-0.5 mt-0.5 tabular-nums">
                        +${fee}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* RIVAL PROPERTY MODAL (Buyout +10% OR Cheaper Stay Fee into Owner's Pocket) */}
      {rivalOffer && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/55 flex items-center justify-center p-3">
          <div className="w-full max-w-[390px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-3.5 flex flex-col gap-3 items-center text-center">
            <div className="w-28 h-28 rounded-2xl overflow-hidden border-[3px] border-[#131C33] shadow-[0_3px_0_#131C33]">
              <img
                src={BUILDING_IMAGES[rivalOffer.buildingType]}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex items-center gap-1.5 text-sm font-black text-[#131C33]">
              <span
                className="w-3.5 h-3.5 rounded-full border-2 border-[#131C33]"
                style={{ backgroundColor: rivalOffer.ownerColor }}
              />
              <span>{rivalOffer.ownerName}</span>
            </div>

            {rivalOffer.perks.length > 0 && (
              <div className="flex items-center gap-2">
                {rivalOffer.perks.map((pk) => (
                  <div
                    key={pk}
                    className="flex items-center gap-1.5 pr-2 rounded-lg bg-slate-100 border-2 border-[#131C33] overflow-hidden"
                  >
                    <img
                      src={PERK_IMAGES[pk]}
                      alt={getPerkLabel(pk, lang)}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 object-cover"
                    />
                    <span className="text-[10px] font-black text-[#131C33]">
                      {getPerkLabel(pk, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={(myMonopolyPlayer?.cash ?? 0) < rivalOffer.buyoutPrice}
                onClick={() => handleRivalChoice('buyout')}
                className="h-14 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] disabled:opacity-45 border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] flex flex-col items-center justify-center cursor-pointer tabular-nums"
              >
                <span className="text-[10px] font-black uppercase text-[#131C33]">
                  +10% · {t.monopolyBuyBtn}
                </span>
                <span className="font-display text-base font-black text-[#131C33]">
                  ${rivalOffer.buyoutPrice}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleRivalChoice('stay')}
                className="h-14 rounded-xl bg-[#06D6FA] hover:bg-[#38E2FF] border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] flex flex-col items-center justify-center cursor-pointer tabular-nums"
              >
                <span className="text-[10px] font-black uppercase text-[#131C33]">
                  {t.monopolyRent}
                </span>
                <span className="font-display text-base font-black text-[#131C33]">
                  ${rivalOffer.stayFee}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MARKET SHOP MODAL (Jumper $50/x, Teleport, Bear Trap Inventory + top-right X skip!) */}
      {marketShop && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/55 flex items-center justify-center p-3">
          <div className="relative w-full max-w-[560px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-3.5 pt-11 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSkipMarketShop}
              aria-label={t.monopolySkipBtn}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#EF4444] hover:bg-[#DC2626] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={3.2} />
            </button>

            <div className="absolute top-2.5 left-3.5 flex items-center gap-2">
              <span className="font-display text-sm font-black text-[#131C33] uppercase">
                MARKET
              </span>
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-black border border-[#131C33] flex items-center gap-1"
                style={{
                  backgroundColor: marketShop.isOwnMarket ? '#FEE2E2' : '#FEF3C7',
                  color: '#131C33',
                }}
              >
                {marketShop.isOwnMarket ? (
                  <span>
                    {lang === 'tr'
                      ? 'Kendi marketin (senden düşer)'
                      : lang === 'en'
                      ? 'Your market (deducted)'
                      : 'Öz marketin (özündən silinir)'}
                  </span>
                ) : (
                  <>
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-[#131C33]"
                      style={{ backgroundColor: marketShop.ownerColor }}
                    />
                    <span>→ {marketShop.ownerName}</span>
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {/* 1) JUMPER ($50 × x steps forward or backward) */}
              <div className="rounded-2xl bg-white border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] p-2.5 flex flex-col gap-2 justify-between">
                <div className="flex flex-col items-center text-center gap-1">
                  <div className="w-9 h-9 rounded-xl bg-[#FEF08A] border-2 border-[#131C33] flex items-center justify-center">
                    <ArrowLeftRight className="w-5 h-5 text-[#131C33]" strokeWidth={2.8} />
                  </div>
                  <div className="text-xs font-black text-[#131C33]">Jumper</div>
                  <div className="text-[10px] font-bold text-slate-600 tabular-nums">
                    ${marketShop.stepPrice} × {jumperSteps}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setJumperDir(-1)}
                    className={`flex-1 h-6 rounded-md border text-[10px] font-black cursor-pointer ${
                      jumperDir === -1
                        ? 'bg-[#EF4444] text-white border-[#131C33]'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {lang === 'en' ? 'Back' : 'Geri'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setJumperDir(1)}
                    className={`flex-1 h-6 rounded-md border text-[10px] font-black cursor-pointer ${
                      jumperDir === 1
                        ? 'bg-[#16A34A] text-white border-[#131C33]'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {lang === 'en' ? 'Fwd' : lang === 'tr' ? 'İleri' : 'İrəli'}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-1 bg-slate-100 rounded-lg border border-slate-300 p-0.5">
                  <button
                    type="button"
                    onClick={() => setJumperSteps((s) => Math.max(1, s - 1))}
                    className="w-6 h-6 rounded bg-white border border-[#131C33] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3 text-[#131C33]" />
                  </button>
                  <span className="font-display text-sm font-black text-[#131C33] tabular-nums">
                    {jumperDir === 1 ? `+${jumperSteps}` : `-${jumperSteps}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setJumperSteps((s) => Math.min(12, s + 1))}
                    className="w-6 h-6 rounded bg-white border border-[#131C33] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-[#131C33]" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={(myMonopolyPlayer?.cash ?? 0) < jumperSteps * marketShop.stepPrice}
                  onClick={handleBuyJumper}
                  className="h-8 rounded-lg bg-[#FFD22E] hover:bg-[#FFDF5E] disabled:opacity-45 border-2 border-[#131C33] text-[11px] font-black text-[#131C33] cursor-pointer tabular-nums"
                >
                  ${jumperSteps * marketShop.stepPrice}
                </button>
              </div>

              {/* 2) TELEPORT (Işınlanma) */}
              <div className="rounded-2xl bg-white border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] p-2.5 flex flex-col gap-2 justify-between">
                <div className="flex flex-col items-center text-center gap-1">
                  <div className="w-9 h-9 rounded-xl bg-[#06D6FA] border-2 border-[#131C33] flex items-center justify-center">
                    <Zap className="w-5 h-5 text-[#131C33]" strokeWidth={2.8} />
                  </div>
                  <div className="text-xs font-black text-[#131C33]">
                    {lang === 'en' ? 'Teleport' : 'Işınlanma'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-600 leading-tight">
                    {lang === 'en'
                      ? 'Pick any tile'
                      : lang === 'tr'
                      ? 'İstediğin noktaya git'
                      : 'İstədiyin xanaya get'}
                  </div>
                </div>
                <div className="flex items-center justify-center py-1">
                  <Crosshair className="w-7 h-7 text-[#0284C7]" strokeWidth={2.2} />
                </div>
                <button
                  type="button"
                  disabled={(myMonopolyPlayer?.cash ?? 0) < marketShop.teleportPrice}
                  onClick={handleBuyTeleport}
                  className="h-8 rounded-lg bg-[#06D6FA] hover:bg-[#38E2FF] disabled:opacity-45 border-2 border-[#131C33] text-[11px] font-black text-[#131C33] cursor-pointer tabular-nums"
                >
                  ${marketShop.teleportPrice}
                </button>
              </div>

              {/* 3) BEAR TRAP (Ayı Qapanı -> Inventory!) */}
              <div className="rounded-2xl bg-white border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] p-2.5 flex flex-col gap-2 justify-between">
                <div className="flex flex-col items-center text-center gap-1">
                  <div className="w-9 h-9 rounded-xl bg-[#FB923C] border-2 border-[#131C33] flex items-center justify-center">
                    <ShieldAlert className="w-5 h-5 text-[#131C33]" strokeWidth={2.8} />
                  </div>
                  <div className="text-xs font-black text-[#131C33]">
                    {lang === 'en' ? 'Bear Trap' : 'Ayı Qapanı'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-600 leading-tight">
                    {lang === 'en'
                      ? 'Place on any tile'
                      : lang === 'tr'
                      ? 'İstediğin kareye koy'
                      : 'İstədiyin xanaya qoy'}
                  </div>
                </div>
                <div className="text-center">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-orange-100 border border-[#EA580C] text-[10px] font-black text-[#9A3412] tabular-nums">
                    {lang === 'en' ? 'Bag' : 'Envanter'}: {myMonopolyPlayer?.traps ?? 0}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={(myMonopolyPlayer?.cash ?? 0) < marketShop.trapPrice}
                  onClick={handleBuyTrap}
                  className="h-8 rounded-lg bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-45 border-2 border-[#131C33] text-[11px] font-black text-[#131C33] cursor-pointer tabular-nums"
                >
                  ${marketShop.trapPrice}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SWAP PLAYER MODAL (2 Swap Tiles -> exchange spots with any player + top-right X skip!) */}
      {swapOffer && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/55 flex items-center justify-center p-3">
          <div className="relative w-full max-w-[420px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-3.5 pt-11 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSkipSwap}
              aria-label={t.monopolySkipBtn}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#EF4444] hover:bg-[#DC2626] border-2 border-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={3.2} />
            </button>

            <div className="absolute top-3 left-3.5 font-display text-sm font-black text-[#131C33] flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-[#7C3AED]" />
              <span>
                {lang === 'tr'
                  ? 'Kiminle yer değiştir?'
                  : lang === 'en'
                  ? 'Swap with player'
                  : 'Kiminlə yer dəyişəsən?'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {swapOffer.targets.map((tg) => (
                <button
                  key={tg.id}
                  type="button"
                  onClick={() => handleSwapPlayer(tg.id)}
                  className="w-full px-3 py-2 rounded-xl bg-white hover:bg-[#F3E8FF] border-[2.5px] border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none flex items-center gap-2.5 cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-lg bg-white border-2 border-[#131C33] flex items-center justify-center shrink-0"
                    style={{ boxShadow: `0 0 0 1.5px ${tg.color}` }}
                  >
                    <MonopolyTokenSvg token={tg.token} color={tg.color} className="w-7 h-7" />
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <div className="text-xs font-black text-[#131C33] truncate flex items-center gap-1">
                      <span>{tg.name}</span>
                      {tg.inJail && <Lock className="w-3 h-3 text-[#EF4444]" />}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500 tabular-nums">
                      #{tg.pos + 1}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[10px] font-black border border-[#131C33]">
                    ⇄
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Compact Clicked Property Inspector */}
      {inGame && !buildOffer && !marketOffer && !marketShop && !swapOffer && !rivalOffer && inspectedProp && inspectedOwner && (
        <div className="fixed bottom-20 left-3 z-20 w-[195px] rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] p-2 flex items-center gap-2">
          <img
            src={
              inspectedProp.category === 'market' && inspectedProp.marketTier
                ? MARKET_IMAGES[inspectedProp.marketTier]
                : BUILDING_IMAGES[inspectedProp.buildingType]
            }
            alt=""
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-lg border border-[#131C33] object-cover shrink-0"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[10px] font-black text-[#131C33] truncate flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#131C33] shrink-0"
                style={{ backgroundColor: inspectedOwner.color }}
              />
              <span className="truncate">{inspectedOwner.name}</span>
            </div>
            {inspectedProp.category === 'market' && inspectedProp.marketTier && (
              <div className="text-[9px] font-black text-[#B45309] truncate">
                {getMarketTierLabel(inspectedProp.marketTier, lang)}
              </div>
            )}
            <div className="text-[11px] font-black text-[#15803D] tabular-nums mt-0.5">
              ${inspectedProp.totalValue}
            </div>
            <div className="text-[9px] font-bold text-slate-600 tabular-nums">
              {t.monopolyRent}: ${inspectedProp.stayFee}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInspectedTileIdx(null)}
            className="w-5 h-5 rounded bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3 h-3 text-[#131C33]" />
          </button>
        </div>
      )}

      {/* WINNER OVERLAY */}
      {inGame && activeState && activeState.phase === 'FINISHED' && (
        <div className="fixed inset-0 z-30 bg-[#0B1120]/70 flex items-center justify-center p-4">
          <div className="w-full max-w-[340px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_8px_0_#131C33] p-5 flex flex-col items-center gap-3 text-center">
            <Crown className="w-10 h-10 text-[#EAB308]" />
            <div className="font-display text-xl font-black text-[#131C33]">
              {activeState.players.find((p) => p.id === activeState.winnerId)?.name ?? ''}{' '}
              {t.monopolyWinner}
            </div>
            <div className="w-full flex flex-col gap-1.5">
              {[...activeState.players]
                .sort((a, b) => getNetWorth(activeState, b.id) - getNetWorth(activeState, a.id))
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#131C33] text-white text-xs font-extrabold tabular-nums"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </span>
                    <span className="text-[#FFD22E]">${getNetWorth(activeState, p.id)}</span>
                  </div>
                ))}
            </div>
            <div className="flex gap-2 w-full">
              {(!onlineRoom || amHost) && (
                <button
                  type="button"
                  onClick={() => {
                    if (onlineRoom) roomClient.restartRoomMatch();
                    else handleStartSolo();
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#34D366] border-2 border-[#131C33] font-display text-xs font-black text-[#131C33] cursor-pointer"
                >
                  {t.monopolyPlayAgain}
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveOrBack}
                className="flex-1 h-10 rounded-xl bg-slate-200 border-2 border-[#131C33] font-display text-xs font-black text-[#131C33] cursor-pointer"
              >
                {t.monopolyLeaveBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Private Room Passcode Modal */}
      {passcodeRoom && (
        <div className="fixed inset-0 z-50 bg-[#0B1120]/70 flex items-center justify-center p-4">
          <div className="w-full max-w-[300px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] p-4 flex flex-col gap-2.5">
            <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
              {passcodeRoom.name}
            </div>
            <input
              type="text"
              autoFocus
              value={joinPasscode}
              onChange={(e) => setJoinPasscode(e.target.value)}
              placeholder={t.monopolyPasscode}
              className="h-9 px-3 rounded-lg bg-slate-100 border-2 border-[#131C33] text-xs font-bold text-[#131C33]"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPasscodeRoom(null)}
                className="h-8 px-3 rounded-lg bg-slate-200 border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmPasscodeJoin}
                className="h-8 px-4 rounded-lg bg-[#06D6FA] border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] cursor-pointer"
              >
                {t.monopolyJoinBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
