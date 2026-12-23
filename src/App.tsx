import {
  ArrowLeft,
  Check,
  Clock,
  Gamepad2,
  Lock,
  LogOut,
  RotateCcw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ArsenalModal } from './components/ArsenalModal';
import { AuthGate } from './components/AuthGate';
import { BlockTile, type ClearAnimStyle } from './components/BlockTile';
import { CheckersGame } from './components/CheckersGame';
import { ChessGame } from './components/ChessGame';
import { ColorMatchGame } from './components/ColorMatchGame';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Connect4Game } from './components/Connect4Game';
import { FriendsModal } from './components/FriendsModal';
import { Game2048 } from './components/Game2048';
import { MainMenu } from './components/MainMenu';
import { MemoryGame } from './components/MemoryGame';
import { MonopolyGame } from './components/MonopolyGame';
import { MoreGamesView } from './components/MoreGamesView';
import { MultiplayerView } from './components/MultiplayerView';
import { PlayerAvatar } from './components/PlayerAvatar';
import { RaftDuelGame } from './components/RaftDuelGame';
import { RocketLeagueGame } from './components/RocketLeagueGame';
import { SettingsView } from './components/SettingsView';
import { TicTacToeGame } from './components/TicTacToeGame';
import { auth } from './firebase';
import {
  type FriendshipRecord,
  type PlayerProfile,
  fetchPlayerProfile,
  logoutAccount,
  subscribeFriendships,
  syncCloudBestScore,
} from './game/accountService';
import {
  BlockBlastEngine,
  type BlockPiece,
  GRID_SIZE,
  TRAY_SIZE,
  clearSoloGame,
  loadBestScore,
  loadSoloGame,
  saveSoloGame,
} from './game/blockBlastEngine';
import {
  canPieceFitBoard,
  canPlacePieceOnBoard,
  previewLineClears,
} from './game/gameCore';
import { getTranslations, type Translations } from './game/i18n';
import {
  type MenuAttackRecord,
  type PlayerArsenal,
  type VesselTier,
  collectVesselReward,
  dismissBoatAttack,
  subscribeArsenal,
  subscribeMenuAttacks,
} from './game/seaAttackService';
import { haptics, soundFX } from './game/soundFx';
import {
  BLOCK_COLOR_PALETTE,
  type GameSettings,
  THEME_STAGES,
  getBlockColorStyle,
  loadSettings,
  saveSettings,
} from './game/themes';
import {
  type RoomDetail,
  type RoomGameType,
  type RoomMoveEvent,
  useRoomClient,
} from './game/useRoomClient';

type ScreenView =
  | 'MENU'
  | 'PLAYING'
  | 'MULTIPLAYER'
  | 'MORE_GAMES'
  | 'CHESS'
  | 'MEMORY'
  | 'COLOR_MATCH'
  | 'GAME_2048'
  | 'TICTACTOE'
  | 'CONNECT4'
  | 'CHECKERS'
  | 'ROCKET_LEAGUE'
  | 'RAFT_DUEL'
  | 'MONOPOLY';
type GameOverPhase = 'NONE' | 'FILLING' | 'MODAL';

function getScreenGameType(
  screen: ScreenView,
  activeRoom: RoomDetail | null
): RoomGameType | null {
  switch (screen) {
    case 'PLAYING':
      return activeRoom ? activeRoom.gameType : 'block_blast';
    case 'GAME_2048':
      return '2048';
    case 'CHESS':
      return 'chess';
    case 'MEMORY':
      return 'memory';
    case 'COLOR_MATCH':
      return 'color_match';
    case 'TICTACTOE':
      return 'tictactoe';
    case 'CONNECT4':
      return 'connect4';
    case 'CHECKERS':
      return 'checkers';
    case 'ROCKET_LEAGUE':
      return 'rocket_league';
    case 'RAFT_DUEL':
      return 'raft_duel';
    case 'MONOPOLY':
      return 'monopoly';
    case 'MENU':
    case 'MORE_GAMES':
    case 'MULTIPLAYER':
      return null;
  }
}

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

const MEMORY_MAX_LEVEL_KEY = 'blok_blast_memory_max_level_v1';

function loadMaxMemoryLevel(): number {
  try {
    const raw = window.localStorage.getItem(MEMORY_MAX_LEVEL_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 1;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

interface DragState {
  slotIndex: number;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  moved: boolean;
}

interface ClearingTile {
  id: string;
  row: number;
  col: number;
  color: number;
  anim: ClearAnimStyle;
  delayMs: number;
  scatter: { x: number; y: number };
}

interface ClearParticle {
  id: string;
  xPercent: number;
  yPercent: number;
  dx: number;
  dy: number;
  rot: number;
  color: string;
  size: number;
  shape: 'dot' | 'diamond' | 'bar';
  delayMs: number;
}

interface ScorePopup {
  id: number;
  text: string;
  subtext?: string;
  xPercent: number;
  yPercent: number;
}

function useRollingNumber(
  target: number,
  durationMs = 340
): { display: number; bumping: boolean } {
  const [display, setDisplay] = useState(target);
  const [bumping, setBumping] = useState(false);
  const prevTargetRef = useRef(target);
  const currentValRef = useRef(target);

  useEffect(() => {
    const prev = prevTargetRef.current;
    prevTargetRef.current = target;
    if (target === currentValRef.current) return;

    if (target > prev) {
      setBumping(true);
    }

    const from = currentValRef.current;
    const diff = target - from;
    if (target === 0 || Math.abs(diff) < 1) {
      currentValRef.current = target;
      setDisplay(target);
      const timer = window.setTimeout(() => setBumping(false), 240);
      return () => window.clearTimeout(timer);
    }

    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(from + diff * eased);
      currentValRef.current = nextVal;
      setDisplay(nextVal);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentValRef.current = target;
        setDisplay(target);
        setBumping(false);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return { display, bumping };
}

const TOUCH_LIFT_PX = 76;
const TOUCH_DRAG_SENSITIVITY = 1.55;
const CLEAR_ANIMS: ClearAnimStyle[] = ['burst', 'spin', 'shatter', 'cascade'];

function computeAmplifiedPoint(
  startX: number,
  startY: number,
  clientX: number,
  clientY: number,
  pointerType: string
): { x: number; y: number } {
  const mult = pointerType === 'touch' ? TOUCH_DRAG_SENSITIVITY : 1;
  return {
    x: startX + (clientX - startX) * mult,
    y: startY + (clientY - startY) * mult,
  };
}

export default function App() {
  const engineRef = useRef<BlockBlastEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new BlockBlastEngine(loadBestScore());
  }

  const [screen, setScreen] = useState<ScreenView>('MENU');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    soundFX.setEnabled(loaded.soundEnabled);
    haptics.setEnabled(loaded.hapticsEnabled);
    return loaded;
  });
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const [colorStageIndex, setColorStageIndex] = useState(0);
  const [savedSoloScore, setSavedSoloScore] = useState<number | null>(() => {
    const saved = loadSoloGame();
    return saved && saved.score > 0 ? saved.score : null;
  });

  const [snapshot, setSnapshot] = useState(() => engineRef.current!.getSnapshot());
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverTarget, setHoverTarget] = useState<{ row: number; col: number } | null>(
    null
  );
  const [clearingTiles, setClearingTiles] = useState<ClearingTile[]>([]);
  const [clearParticles, setClearParticles] = useState<ClearParticle[]>([]);
  const [justPlacedCells, setJustPlacedCells] = useState<Set<string>>(new Set());
  const [scorePopups, setScorePopups] = useState<ScorePopup[]>([]);
  const [gameOverPhase, setGameOverPhase] = useState<GameOverPhase>('NONE');
  const [gameOverFillCells, setGameOverFillCells] = useState<Set<string>>(
    new Set()
  );
  const [remainingTurnMs, setRemainingTurnMs] = useState<number>(15_000);
  const [maxMemoryLevel, setMaxMemoryLevel] = useState<number>(() =>
    loadMaxMemoryLevel()
  );
  const [activeMemoryLevel, setActiveMemoryLevel] = useState<number>(() =>
    loadMaxMemoryLevel()
  );
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [friendsInitialView, setFriendsInitialView] = useState<
    'hub' | 'friends' | 'attacks'
  >('hub');
  const [arsenal, setArsenal] = useState<PlayerArsenal>({
    uid: '',
    boatCount: 0,
    bootCount: 0,
    shipCount: 0,
  });
  const [incomingAttacks, setIncomingAttacks] = useState<MenuAttackRecord[]>([]);
  const [outgoingAttacks, setOutgoingAttacks] = useState<MenuAttackRecord[]>([]);
  const [arsenalOpen, setArsenalOpen] = useState(false);
  const [lootToast, setLootToast] = useState<{ id: number; text: string } | null>(
    null
  );
  const [inviteToast, setInviteToast] = useState<string | null>(null);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const lootToastTimerRef = useRef<number | null>(null);
  const inviteToastTimerRef = useRef<number | null>(null);
  const lastDeclinedTickRef = useRef(0);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const floatingDragRef = useRef<HTMLDivElement | null>(null);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastHoverSentRef = useRef<{ key: string; at: number }>({
    key: 'null',
    at: 0,
  });
  const clearTimerRef = useRef<number | null>(null);
  const particleTimerRef = useRef<number | null>(null);
  const placeTimerRef = useRef<number | null>(null);
  const gameOverTimersRef = useRef<number[]>([]);
  const popupIdRef = useRef(0);
  const clearAnimIndexRef = useRef(0);

  const clearGameOverTimers = useCallback(() => {
    for (const id of gameOverTimersRef.current) {
      window.clearTimeout(id);
    }
    gameOverTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearGameOverTimers();
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      if (particleTimerRef.current) window.clearTimeout(particleTimerRef.current);
      if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
    };
  }, [clearGameOverTimers]);

  const triggerGameOverSequence = useCallback(
    (finalBoard: number[][]) => {
      clearGameOverTimers();
      setGameOverPhase('FILLING');
      setGameOverFillCells(new Set());
      soundFX.playGameOver();

      const freezeDelayMs = 280;
      const stepDelayMs = 75;
      let stepIndex = 0;

      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        const emptyColsInRow: number[] = [];
        for (let c = 0; c < GRID_SIZE; c++) {
          if (finalBoard[r][c] === 0) {
            emptyColsInRow.push(c);
          }
        }
        if (emptyColsInRow.length === 0) continue;

        const rowIndexFromBottom = GRID_SIZE - 1 - r;
        const timerId = window.setTimeout(() => {
          setGameOverFillCells((prev) => {
            const next = new Set(prev);
            for (const c of emptyColsInRow) {
              next.add(`${r},${c}`);
            }
            return next;
          });
          soundFX.playFillTick(rowIndexFromBottom);
        }, freezeDelayMs + stepIndex * stepDelayMs);
        gameOverTimersRef.current.push(timerId);
        stepIndex += 1;
      }

      const modalTimerId = window.setTimeout(() => {
        setGameOverPhase('MODAL');
      }, freezeDelayMs + stepIndex * stepDelayMs + 320);
      gameOverTimersRef.current.push(modalTimerId);
    },
    [clearGameOverTimers]
  );

  const spawnClearingEffects = useCallback(
    (
      clearedRows: number[],
      clearedCols: number[],
      originRow: number,
      originCol: number,
      boardColors?: number[][],
      fallbackColor = 5
    ) => {
      if (clearedRows.length === 0 && clearedCols.length === 0) return;
      const animStyle =
        CLEAR_ANIMS[clearAnimIndexRef.current % CLEAR_ANIMS.length];
      clearAnimIndexRef.current += 1;

      const stamp = Date.now();
      const clearedList: ClearingTile[] = [];
      const particles: ClearParticle[] = [];
      const shapes: ('dot' | 'diamond' | 'bar')[] = ['dot', 'diamond', 'bar'];
      const seen = new Set<string>();

      const pushCell = (r: number, c: number) => {
        const key = `${r},${c}`;
        if (seen.has(key)) return;
        seen.add(key);
        const dist = Math.hypot(r - originRow, c - originCol);
        const dx = (c - originCol) * 5;
        const dy = (r - originRow) * 5;
        const cellClr = boardColors?.[r]?.[c] || fallbackColor;
        clearedList.push({
          id: `${key}-${stamp}`,
          row: r,
          col: c,
          color: cellClr,
          anim: animStyle,
          delayMs: Math.min(110, Math.round(dist * 16)),
          scatter: {
            x: Math.round(dx === 0 ? (c % 2 === 0 ? -12 : 12) : dx),
            y: Math.round(dy === 0 ? -14 : dy),
          },
        });

        if (particles.length < 16) {
          const paletteEntry =
            BLOCK_COLOR_PALETTE[(r + c + particles.length) % BLOCK_COLOR_PALETTE.length];
          const baseXPct = ((c + 0.5) / GRID_SIZE) * 100;
          const baseYPct = ((r + 0.5) / GRID_SIZE) * 100;
          const angle = ((r * 7 + c * 11 + particles.length * 5) % 12) * (Math.PI / 6);
          const radius = 26 + ((r * 3 + c * 5) % 34);
          const pClr =
            particles.length % 2 === 0
              ? paletteEntry.blockBg
              : BLOCK_COLOR_PALETTE[cellClr % BLOCK_COLOR_PALETTE.length].blockBg;
          particles.push({
            id: `pt-${key}-${stamp}`,
            xPercent: baseXPct,
            yPercent: baseYPct,
            dx: Math.round(Math.cos(angle) * radius),
            dy: Math.round(Math.sin(angle) * radius - 14),
            rot: ((r + c) % 2 === 0 ? 1 : -1) * (120 + ((r * 19) % 160)),
            color: pClr,
            size: 6,
            shape: shapes[(r + c) % shapes.length],
            delayMs: Math.min(90, Math.round(dist * 12)),
          });
        }
      };

      for (const r of clearedRows) {
        for (let c = 0; c < GRID_SIZE; c++) pushCell(r, c);
      }
      for (const c of clearedCols) {
        for (let r = 0; r < GRID_SIZE; r++) pushCell(r, c);
      }

      setClearingTiles(clearedList);
      setClearParticles(particles);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setClearingTiles([]);
      }, 360);
      if (particleTimerRef.current) window.clearTimeout(particleTimerRef.current);
      particleTimerRef.current = window.setTimeout(() => {
        setClearParticles([]);
      }, 640);
    },
    []
  );

  const spawnPopup = useCallback(
    (text: string, subtext: string | undefined, centerRow: number, centerCol: number) => {
      const popupId = ++popupIdRef.current;
      setScorePopups((prev) => [
        ...prev.slice(-3),
        {
          id: popupId,
          text,
          subtext,
          xPercent: Math.min(84, Math.max(16, (centerCol / GRID_SIZE) * 100)),
          yPercent: Math.min(84, Math.max(16, (centerRow / GRID_SIZE) * 100)),
        },
      ]);
      window.setTimeout(() => {
        setScorePopups((prev) => prev.filter((p) => p.id !== popupId));
      }, 860);
    },
    []
  );

  const resetVisualTransients = useCallback(() => {
    clearGameOverTimers();
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    if (particleTimerRef.current) window.clearTimeout(particleTimerRef.current);
    if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
    setSelectedSlot(null);
    setDragState(null);
    setHoverTarget(null);
    setClearingTiles([]);
    setClearParticles([]);
    setJustPlacedCells(new Set());
    setScorePopups([]);
    setGameOverPhase('NONE');
    setGameOverFillCells(new Set());
  }, [clearGameOverTimers]);

  const handleRoomPlaced = useCallback(
    (move: RoomMoveEvent, room: RoomDetail) => {
      setSelectedSlot(null);
      setDragState(null);
      setHoverTarget(null);

      const placedSet = new Set<string>();
      for (const cell of move.placedCells) {
        placedSet.add(`${cell.row},${cell.col}`);
      }
      setJustPlacedCells(placedSet);
      if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
      placeTimerRef.current = window.setTimeout(() => {
        setJustPlacedCells(new Set());
      }, 190);

      const totalLines = move.clearedRows.length + move.clearedCols.length;
      if (totalLines > 0) {
        spawnClearingEffects(
          move.clearedRows,
          move.clearedCols,
          move.centerRow,
          move.centerCol
        );
        soundFX.playClear(totalLines, move.newCombo);
        haptics.playClear(totalLines);
      } else {
        soundFX.playPlace();
        haptics.playPlace();
      }

      const subtext = move.autoPlaced
        ? t.autoPlacedPopup
        : totalLines > 0 && move.newCombo > 1
        ? `${t.combo} x${move.newCombo}!`
        : totalLines > 1
        ? `${totalLines} ${t.linesClearedPopup}`
        : undefined;

      spawnPopup(`+${move.pointsEarned}`, subtext, move.centerRow, move.centerCol);

      if (room.gameOver) {
        triggerGameOverSequence(room.board);
      }
    },
    [spawnClearingEffects, spawnPopup, t, triggerGameOverSequence]
  );

  const roomClient = useRoomClient({
    onRoomJoined: (room) => {
      setFriendsOpen(false);
      setArsenalOpen(false);
      setSettingsOpen(false);
      resetVisualTransients();
      soundFX.playPickup();
      if (room.gameType === 'monopoly') {
        setScreen('MONOPOLY');
      } else {
        setScreen('PLAYING');
      }
    },
    onRoomRestarted: (room) => {
      setFriendsOpen(false);
      resetVisualTransients();
      soundFX.playPickup();
      if (room.gameType === 'monopoly') {
        setScreen('MONOPOLY');
      } else {
        setScreen('PLAYING');
      }
    },
    onRoomPlaced: handleRoomPlaced,
    onChessMoved: (_move, room) => {
      if (room.chess?.status === 'CHECKMATE') {
        soundFX.playClear(2, 2);
      } else if (room.chess?.status === 'CHECK') {
        soundFX.playClear(1, 1);
      } else {
        soundFX.playPlace();
      }
    },
    onRoomState: (room) => {
      if (
        room.gameType === 'block_blast' &&
        room.gameOver &&
        gameOverPhase === 'NONE'
      ) {
        triggerGameOverSequence(room.board);
      }
    },
  });

  const isMultiplayer = Boolean(roomClient.currentRoom);
  const activeRoom = roomClient.currentRoom;
  const currentActiveGameType = getScreenGameType(screen, activeRoom);

  const acceptedFriendUids = useMemo(() => {
    if (!playerProfile) return [];
    return friendships
      .filter((f) => f.status === 'accepted')
      .map((f) =>
        f.requesterId === playerProfile.uid ? f.recipientId : f.requesterId
      )
      .filter(Boolean);
  }, [friendships, playerProfile]);

  useEffect(() => {
    if (!roomClient.connected || !authReady || !authUser || !playerProfile) {
      return;
    }
    roomClient.syncPresence({
      uid: playerProfile.uid,
      username: playerProfile.username,
      displayName: playerProfile.displayName || playerProfile.username,
      avatarId: playerProfile.avatarId,
      avatarColor: playerProfile.avatarColor,
      friendUids: acceptedFriendUids,
      gameType: currentActiveGameType,
      roomId: activeRoom?.id ?? null,
    });
  }, [
    roomClient.connected,
    roomClient.syncPresence,
    authReady,
    authUser,
    playerProfile,
    acceptedFriendUids,
    currentActiveGameType,
    activeRoom?.id,
  ]);

  useEffect(() => {
    if (
      roomClient.inviteDeclinedTick <= lastDeclinedTickRef.current ||
      roomClient.inviteDeclinedTick === 0
    ) {
      return;
    }
    lastDeclinedTickRef.current = roomClient.inviteDeclinedTick;
    soundFX.playInvalid();
    setInviteToast(t.inviteDeclinedNotice);
    if (inviteToastTimerRef.current !== null) {
      window.clearTimeout(inviteToastTimerRef.current);
    }
    inviteToastTimerRef.current = window.setTimeout(() => {
      setInviteToast(null);
    }, 3000);
  }, [roomClient.inviteDeclinedTick, t.inviteDeclinedNotice]);

  // Countdown tick for Multiplayer 15-second turn timer
  useEffect(() => {
    if (!activeRoom || !activeRoom.turnDeadline || activeRoom.gameOver) {
      setRemainingTurnMs(activeRoom?.turnDurationMs ?? 15_000);
      return;
    }

    const updateTimer = () => {
      const serverNow = Date.now() + roomClient.serverOffsetMs;
      const left = Math.max(0, activeRoom.turnDeadline! - serverNow);
      setRemainingTurnMs(left);
    };

    updateTimer();
    const id = window.setInterval(updateTimer, 100);
    return () => window.clearInterval(id);
  }, [activeRoom, roomClient.serverOffsetMs]);

  const effectiveStageIndex = isMultiplayer
    ? activeRoom!.colorStageIndex
    : colorStageIndex;

  const activeStage = settings.shiftColorsOnClear
    ? THEME_STAGES[effectiveStageIndex % THEME_STAGES.length]
    : THEME_STAGES[0];
  const activeStageName =
    t.stages[effectiveStageIndex % THEME_STAGES.length] ?? activeStage.name;

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    soundFX.setEnabled(next.soundEnabled);
    haptics.setEnabled(next.hapticsEnabled);
    saveSettings(next);
  }, []);

  const syncSnapshot = useCallback(() => {
    setSnapshot(engineRef.current!.getSnapshot());
  }, []);

  const applyAuthenticatedProfile = useCallback(
    (profile: PlayerProfile) => {
      setPlayerProfile(profile);
      const localBest = engineRef.current!.getSnapshot().bestScore;
      const mergedBest = Math.max(localBest, profile.bestScore);
      if (mergedBest !== localBest) {
        engineRef.current!.setBestScore(mergedBest);
        syncSnapshot();
      }
      if (mergedBest > profile.bestScore) {
        void syncCloudBestScore(profile.uid, mergedBest).catch(() => {});
      }
      const labelName = profile.displayName || profile.username;
      setSettings((prev) => {
        if (prev.playerName === labelName) return prev;
        const next = { ...prev, playerName: labelName };
        saveSettings(next);
        return next;
      });
    },
    [syncSnapshot]
  );

  // Firebase Auth readiness gate + cloud profile load
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setAuthUser(user);
      if (!user) {
        setPlayerProfile(null);
        setFriendships([]);
        setFriendsOpen(false);
        setArsenal({ uid: '', boatCount: 0, bootCount: 0, shipCount: 0 });
        setIncomingAttacks([]);
        setOutgoingAttacks([]);
        setArsenalOpen(false);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await fetchPlayerProfile(user.uid);
        if (!active) return;
        if (profile) {
          applyAuthenticatedProfile(profile);
        } else {
          setPlayerProfile(null);
        }
      } catch {
        if (active) setPlayerProfile(null);
      } finally {
        if (active) setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyAuthenticatedProfile]);

  // Live friend requests & accepted friendships subscription (strictly gated on authReady & profile)
  useEffect(() => {
    if (!authReady || !authUser || !playerProfile) return;
    return subscribeFriendships(playerProfile.uid, (items) => {
      setFriendships(items);
    });
  }, [authReady, authUser, playerProfile]);

  // Live sea arsenal & menu attacks subscriptions
  useEffect(() => {
    if (!authReady || !authUser || !playerProfile) return;
    const unsubArsenal = subscribeArsenal(playerProfile.uid, setArsenal);
    const unsubAttacks = subscribeMenuAttacks(
      playerProfile.uid,
      ({ incoming, outgoing }) => {
        setIncomingAttacks(incoming);
        setOutgoingAttacks(outgoing);
      }
    );
    return () => {
      unsubArsenal();
      unsubAttacks();
    };
  }, [authReady, authUser, playerProfile]);

  useEffect(() => {
    return () => {
      if (lootToastTimerRef.current !== null) {
        window.clearTimeout(lootToastTimerRef.current);
      }
      if (inviteToastTimerRef.current !== null) {
        window.clearTimeout(inviteToastTimerRef.current);
      }
    };
  }, []);

  const incomingFriendRequestsCount = useMemo(() => {
    if (!playerProfile) return 0;
    return friendships.filter(
      (f) => f.status === 'pending' && f.recipientId === playerProfile.uid
    ).length;
  }, [friendships, playerProfile]);

  const arsenalTotalCount =
    arsenal.boatCount + arsenal.bootCount + arsenal.shipCount;

  const activeBoatAttack = useMemo(
    () =>
      incomingAttacks.find((a) => a.vesselTier === 'boat' && !a.dismissed) ??
      null,
    [incomingAttacks]
  );

  const brokenUntilMs = useMemo(
    () =>
      incomingAttacks.reduce(
        (max, a) =>
          a.vesselTier === 'boot' && a.expiresAtMs > max ? a.expiresAtMs : max,
        0
      ),
    [incomingAttacks]
  );

  const sunkUntilMs = useMemo(
    () =>
      incomingAttacks.reduce(
        (max, a) =>
          a.vesselTier === 'ship' && a.expiresAtMs > max ? a.expiresAtMs : max,
        0
      ),
    [incomingAttacks]
  );

  const activeShipAttack = useMemo(() => {
    const now = Date.now();
    let latest: MenuAttackRecord | null = null;
    for (const a of incomingAttacks) {
      if (a.vesselTier === 'ship' && a.expiresAtMs > now) {
        if (!latest || a.expiresAtMs > latest.expiresAtMs) {
          latest = a;
        }
      }
    }
    return latest;
  }, [incomingAttacks]);

  const activeAttacksBadge = useMemo(() => {
    const now = Date.now();
    return incomingAttacks.filter(
      (a) =>
        (a.vesselTier === 'boat' && !a.dismissed) ||
        (a.vesselTier !== 'boat' && a.expiresAtMs > now)
    ).length;
  }, [incomingAttacks]);

  const handleVesselCaptured = useCallback(
    (tier: VesselTier) => {
      if (!playerProfile) return;
      void collectVesselReward(playerProfile.uid, tier);
      const text =
        tier === 'boat'
          ? t.vesselLootBoat
          : tier === 'boot'
          ? t.vesselLootBoot
          : t.vesselLootShip;
      setLootToast({ id: Date.now(), text });
      if (lootToastTimerRef.current !== null) {
        window.clearTimeout(lootToastTimerRef.current);
      }
      lootToastTimerRef.current = window.setTimeout(() => {
        setLootToast(null);
      }, 2600);
    },
    [playerProfile, t]
  );

  const handleDismissBoatAttack = useCallback((attackId: string) => {
    void dismissBoatAttack(attackId);
  }, []);

  const startSoloWithSeed = useCallback(
    (seed?: number) => {
      resetVisualTransients();
      engineRef.current!.reset(seed);
      setColorStageIndex(0);
      soundFX.playPickup();
      syncSnapshot();
    },
    [resetVisualTransients, syncSnapshot]
  );

  const currentPlayer = useMemo(() => {
    if (!activeRoom || !roomClient.clientId) return null;
    return (
      activeRoom.players.find((p) => p.id === roomClient.clientId) ?? null
    );
  }, [activeRoom, roomClient.clientId]);

  const activeTurnPlayer = useMemo(() => {
    if (!activeRoom || !activeRoom.turnPlayerId) return null;
    return (
      activeRoom.players.find((p) => p.id === activeRoom.turnPlayerId) ?? null
    );
  }, [activeRoom]);

  const isMyTurn = useMemo(() => {
    if (!isMultiplayer) return !snapshot.gameOver;
    if (!activeRoom || !roomClient.clientId) return false;
    return (
      !activeRoom.gameOver && activeRoom.turnPlayerId === roomClient.clientId
    );
  }, [isMultiplayer, snapshot.gameOver, activeRoom, roomClient.clientId]);

  const displayedBoard = isMultiplayer ? activeRoom!.board : snapshot.board;
  const displayedGameOver = isMultiplayer
    ? activeRoom!.gameOver
    : snapshot.gameOver;

  const handleStartSinglePlayer = useCallback(() => {
    if (roomClient.currentRoom) {
      roomClient.leaveRoom();
    }
    resetVisualTransients();
    const saved = loadSoloGame();
    if (saved && engineRef.current!.restoreSoloState(saved)) {
      setColorStageIndex(
        Number.isFinite(saved.colorStageIndex) ? saved.colorStageIndex : 0
      );
      soundFX.playPickup();
      syncSnapshot();
    } else {
      clearSoloGame();
      setSavedSoloScore(null);
      startSoloWithSeed();
    }
    setScreen('PLAYING');
  }, [roomClient, resetVisualTransients, startSoloWithSeed, syncSnapshot]);

  const handleRestart = useCallback(() => {
    if (activeRoom) {
      if (currentPlayer?.isHost) {
        roomClient.restartRoomMatch();
      }
      return;
    }
    clearSoloGame();
    setSavedSoloScore(null);
    startSoloWithSeed();
  }, [activeRoom, currentPlayer, roomClient, startSoloWithSeed]);

  const handleResetBestScore = useCallback(() => {
    engineRef.current!.resetBestScore();
    syncSnapshot();
  }, [syncSnapshot]);

  const toggleSound = useCallback(() => {
    handleUpdateSettings({
      ...settings,
      soundEnabled: !settings.soundEnabled,
    });
  }, [settings, handleUpdateSettings]);

  const getPieceForSlot = useCallback(
    (slotIndex: number): BlockPiece | null => {
      if (isMultiplayer) {
        if (slotIndex !== 0) return null;
        return currentPlayer?.assignedPiece ?? null;
      }
      return snapshot.tray[slotIndex] ?? null;
    },
    [isMultiplayer, currentPlayer, snapshot.tray]
  );

  const canPlaceActiveSlot = useCallback(
    (slotIndex: number, row: number, col: number): boolean => {
      if (isMultiplayer) {
        if (!isMyTurn || slotIndex !== 0 || !currentPlayer) return false;
        return canPlacePieceOnBoard(
          activeRoom!.board,
          currentPlayer.assignedPiece,
          row,
          col
        );
      }
      return engineRef.current!.canPlace(slotIndex, row, col);
    },
    [isMultiplayer, isMyTurn, currentPlayer, activeRoom]
  );

  const computeGridTarget = useCallback(
    (clientX: number, clientY: number, piece: BlockPiece, pointerType: string) => {
      const boardEl = boardRef.current;
      if (!boardEl) return null;
      const rect = boardEl.getBoundingClientRect();
      const cellStep = rect.width / GRID_SIZE;
      const effectiveY = pointerType === 'touch' ? clientY - TOUCH_LIFT_PX : clientY;

      const pieceWidth = piece.cols * cellStep;
      const pieceHeight = piece.rows * cellStep;
      const topLeftX = clientX - pieceWidth / 2;
      const topLeftY = effectiveY - pieceHeight / 2;

      const col = Math.round((topLeftX - rect.left) / cellStep);
      const row = Math.round((topLeftY - rect.top) / cellStep);

      if (row < -1 || col < -1 || row > GRID_SIZE || col > GRID_SIZE) {
        return null;
      }

      return { row, col };
    },
    []
  );

  const commitMove = useCallback(
    (slotIndex: number, row: number, col: number) => {
      if (isMultiplayer) {
        if (!canPlaceActiveSlot(slotIndex, row, col)) {
          soundFX.playInvalid();
          return false;
        }
        setSelectedSlot(null);
        setHoverTarget(null);
        roomClient.placePieceInRoom(row, col);
        return true;
      }

      const engine = engineRef.current!;
      const preSnap = engine.getSnapshot();
      const piece = preSnap.tray[slotIndex];
      if (!piece || !engine.canPlace(slotIndex, row, col)) {
        soundFX.playInvalid();
        return false;
      }

      const preBoardWithPiece = preSnap.board.map((r) => [...r]);
      for (const off of piece.cells) {
        preBoardWithPiece[row + off.row][col + off.col] = piece.color;
      }

      const preview = engine.previewClears(slotIndex, row, col);
      const result = engine.placePiece(slotIndex, row, col);
      if (!result.valid) {
        soundFX.playInvalid();
        return false;
      }

      const placedSet = new Set<string>();
      for (const off of piece.cells) {
        placedSet.add(`${row + off.row},${col + off.col}`);
      }
      setJustPlacedCells(placedSet);
      if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
      placeTimerRef.current = window.setTimeout(() => {
        setJustPlacedCells(new Set());
      }, 190);

      const updated = engine.getSnapshot();
      const boardCompletelyCleared = updated.board.every((r) =>
        r.every((cell) => cell === 0)
      );

      let nextStageIdx = colorStageIndex;

      if (result.linesCleared > 0) {
        spawnClearingEffects(
          preview.rows,
          preview.cols,
          row + piece.rows / 2,
          col + piece.cols / 2,
          preBoardWithPiece,
          piece.color
        );

        if (settings.shiftColorsOnClear) {
          nextStageIdx = (colorStageIndex + 1) % THEME_STAGES.length;
          setColorStageIndex(nextStageIdx);
        }

        soundFX.playClear(result.linesCleared, result.newCombo);
        haptics.playClear(result.linesCleared);
      } else {
        soundFX.playPlace();
        haptics.playPlace();
      }

      const centerCol = col + piece.cols / 2;
      const centerRow = row + piece.rows / 2;
      const subtext = boardCompletelyCleared
        ? t.cleanBoardBonus
        : result.linesCleared > 0 && result.newCombo > 1
        ? `${t.combo} x${result.newCombo}!`
        : result.linesCleared > 1
        ? `${result.linesCleared} ${t.linesClearedPopup}`
        : undefined;

      spawnPopup(`+${result.pointsEarned}`, subtext, centerRow, centerCol);

      setSelectedSlot(null);
      setHoverTarget(null);
      setSnapshot(updated);

      if (playerProfile && updated.bestScore > playerProfile.bestScore) {
        setPlayerProfile((prev) =>
          prev ? { ...prev, bestScore: updated.bestScore } : prev
        );
        void syncCloudBestScore(playerProfile.uid, updated.bestScore).catch(() => {});
      }

      if (result.gameOver) {
        triggerGameOverSequence(updated.board);
        clearSoloGame();
        setSavedSoloScore(null);
      } else {
        saveSoloGame(engine.exportSoloState(nextStageIdx));
        setSavedSoloScore(updated.score);
      }

      return true;
    },
    [
      isMultiplayer,
      canPlaceActiveSlot,
      roomClient,
      colorStageIndex,
      settings.shiftColorsOnClear,
      t,
      playerProfile,
      spawnClearingEffects,
      spawnPopup,
      triggerGameOverSequence,
    ]
  );

  // Broadcast local hover coordinates to opponent during our turn in online Block Blast
  useEffect(() => {
    if (
      !isMultiplayer ||
      activeRoom?.gameType !== 'block_blast' ||
      screen !== 'PLAYING'
    ) {
      return;
    }

    if (!isMyTurn || activeRoom.gameOver) {
      if (lastHoverSentRef.current.key !== 'null') {
        lastHoverSentRef.current = { key: 'null', at: Date.now() };
        roomClient.sendHoverInRoom(null, null);
      }
      return;
    }

    const nextKey = hoverTarget ? `${hoverTarget.row},${hoverTarget.col}` : 'null';
    if (nextKey === lastHoverSentRef.current.key) return;

    const now = Date.now();
    const elapsed = now - lastHoverSentRef.current.at;
    if (nextKey === 'null' || elapsed >= 50) {
      lastHoverSentRef.current = { key: nextKey, at: now };
      roomClient.sendHoverInRoom(
        hoverTarget ? hoverTarget.row : null,
        hoverTarget ? hoverTarget.col : null
      );
      return;
    }

    const timer = window.setTimeout(() => {
      lastHoverSentRef.current = { key: nextKey, at: Date.now() };
      roomClient.sendHoverInRoom(
        hoverTarget ? hoverTarget.row : null,
        hoverTarget ? hoverTarget.col : null
      );
    }, 50 - elapsed);
    return () => window.clearTimeout(timer);
  }, [
    isMultiplayer,
    activeRoom?.gameType,
    activeRoom?.gameOver,
    screen,
    isMyTurn,
    hoverTarget,
    roomClient,
  ]);

  // Global pointer drag listeners (GPU-transform without per-pixel React re-renders)
  useEffect(() => {
    if (!dragState) return;
    let isMoved = dragState.moved;

    const applyFloatingTransform = (pt: { x: number; y: number }) => {
      const el = floatingDragRef.current;
      if (!el) return;
      const lift = dragState.pointerType === 'touch' ? TOUCH_LIFT_PX : 0;
      el.style.transform = `translate3d(${pt.x}px, ${pt.y - lift}px, 0) translate(-50%, -50%) scale(1.03)`;
    };

    if (isMoved) {
      applyFloatingTransform(dragPosRef.current);
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (!isMoved && Math.hypot(dx, dy) > 4) {
        isMoved = true;
        setDragState((prev) => (prev ? { ...prev, moved: true } : null));
      }

      const pt = computeAmplifiedPoint(
        dragState.startX,
        dragState.startY,
        e.clientX,
        e.clientY,
        dragState.pointerType
      );
      dragPosRef.current = pt;
      if (!isMoved) return;

      applyFloatingTransform(pt);

      const piece = getPieceForSlot(dragState.slotIndex);
      if (piece) {
        const target = computeGridTarget(
          pt.x,
          pt.y,
          piece,
          dragState.pointerType
        );
        const valid =
          target && canPlaceActiveSlot(dragState.slotIndex, target.row, target.col)
            ? target
            : null;
        setHoverTarget((prev) => {
          if (prev?.row === valid?.row && prev?.col === valid?.col) {
            return prev;
          }
          return valid;
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;

      const piece = getPieceForSlot(dragState.slotIndex);
      if (!isMoved) {
        if (!isMultiplayer || isMyTurn) {
          setSelectedSlot((prev) =>
            prev === dragState.slotIndex ? null : dragState.slotIndex
          );
        }
        setHoverTarget(null);
      } else if (piece) {
        const pt = computeAmplifiedPoint(
          dragState.startX,
          dragState.startY,
          e.clientX,
          e.clientY,
          dragState.pointerType
        );
        const target = computeGridTarget(
          pt.x,
          pt.y,
          piece,
          dragState.pointerType
        );
        if (target && canPlaceActiveSlot(dragState.slotIndex, target.row, target.col)) {
          commitMove(dragState.slotIndex, target.row, target.col);
        } else {
          soundFX.playInvalid();
          setHoverTarget(null);
        }
      }

      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    dragState,
    getPieceForSlot,
    computeGridTarget,
    canPlaceActiveSlot,
    commitMove,
    isMultiplayer,
    isMyTurn,
  ]);

  // Desktop keyboard shortcuts while playing
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        if (isMultiplayer) {
          if (idx === 0 && isMyTurn) {
            setSelectedSlot((prev) => (prev === 0 ? null : 0));
            soundFX.playPickup();
          }
          return;
        }
        const slot = snapshot.tray[idx];
        if (slot && !slot.used && !snapshot.gameOver) {
          setSelectedSlot((prev) => (prev === idx ? null : idx));
          soundFX.playPickup();
        }
      } else if (e.key.toLowerCase() === 'r' && !isMultiplayer) {
        handleRestart();
      } else if (e.key.toLowerCase() === 'm') {
        toggleSound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    isMultiplayer,
    isMyTurn,
    snapshot.tray,
    snapshot.gameOver,
    handleRestart,
    toggleSound,
  ]);

  const activeSlotIndex = dragState?.moved ? dragState.slotIndex : selectedSlot;
  const activePiece =
    activeSlotIndex !== null && activeSlotIndex !== undefined
      ? getPieceForSlot(activeSlotIndex)
      : null;

  const isHoverValid = useMemo(() => {
    if (activeSlotIndex === null || !hoverTarget) return false;
    return canPlaceActiveSlot(activeSlotIndex, hoverTarget.row, hoverTarget.col);
  }, [activeSlotIndex, hoverTarget, canPlaceActiveSlot]);

  const ghostCellSet = useMemo(() => {
    const set = new Set<string>();
    if (
      !settings.placementGuideEnabled ||
      !isHoverValid ||
      !activePiece ||
      !hoverTarget
    ) {
      return set;
    }
    for (const off of activePiece.cells) {
      set.add(`${hoverTarget.row + off.row},${hoverTarget.col + off.col}`);
    }
    return set;
  }, [settings.placementGuideEnabled, isHoverValid, activePiece, hoverTarget]);

  const remoteGhostCellSet = useMemo(() => {
    const set = new Set<string>();
    if (
      !isMultiplayer ||
      isMyTurn ||
      !activeRoom ||
      activeRoom.gameOver ||
      !roomClient.remoteHover ||
      !activeTurnPlayer ||
      roomClient.remoteHover.playerId !== activeTurnPlayer.id
    ) {
      return set;
    }
    const { row, col } = roomClient.remoteHover;
    const remotePiece = activeTurnPlayer.assignedPiece;
    if (!canPlacePieceOnBoard(activeRoom.board, remotePiece, row, col)) {
      return set;
    }
    for (const off of remotePiece.cells) {
      set.add(`${row + off.row},${col + off.col}`);
    }
    return set;
  }, [
    isMultiplayer,
    isMyTurn,
    activeRoom,
    roomClient.remoteHover,
    activeTurnPlayer,
  ]);

  const clearPreview = useMemo(() => {
    if (
      !settings.placementGuideEnabled ||
      !isHoverValid ||
      !activePiece ||
      !hoverTarget
    ) {
      return { rows: new Set<number>(), cols: new Set<number>() };
    }
    const preview = previewLineClears(
      displayedBoard,
      activePiece,
      hoverTarget.row,
      hoverTarget.col
    );
    return {
      rows: new Set(preview.rows),
      cols: new Set(preview.cols),
    };
  }, [
    settings.placementGuideEnabled,
    isHoverValid,
    activePiece,
    hoverTarget,
    displayedBoard,
  ]);

  const floatingCellPx = useMemo(() => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return 42;
    return rect.width / GRID_SIZE;
  }, [dragState?.slotIndex]);

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState || selectedSlot === null || displayedGameOver) return;
    const piece = getPieceForSlot(selectedSlot);
    if (!piece) return;
    const target = computeGridTarget(e.clientX, e.clientY, piece, e.pointerType);
    if (target && canPlaceActiveSlot(selectedSlot, target.row, target.col)) {
      setHoverTarget(target);
    } else {
      setHoverTarget(null);
    }
  };

  const handleBoardClick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState || selectedSlot === null || displayedGameOver) return;
    const piece = getPieceForSlot(selectedSlot);
    if (!piece) return;
    const target = computeGridTarget(e.clientX, e.clientY, piece, e.pointerType);
    if (target) {
      commitMove(selectedSlot, target.row, target.col);
    }
  };

  const isBlockBlastPlayScreen =
    screen === 'PLAYING' &&
    (!isMultiplayer || activeRoom?.gameType === 'block_blast');
  const isSoloPlaying = isBlockBlastPlayScreen && !isMultiplayer;

  // Draggable/detachable swimming physics for the top-center Single Player score
  const soloScoreElRef = useRef<HTMLDivElement | null>(null);
  const soloScoreBodyRef = useRef({
    detached: false,
    homeX: 0,
    homeY: 0,
    hw: 48,
    hh: 24,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    swimDir: 1 as 1 | -1,
    phase: 0.4,
  });
  const soloScoreDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastAt: number;
    moved: boolean;
    vx: number;
    vy: number;
  } | null>(null);

  useEffect(() => {
    const body = soloScoreBodyRef.current;
    const el = soloScoreElRef.current;
    if (!isSoloPlaying) {
      body.detached = false;
      body.vx = 0;
      body.vy = 0;
      if (el) {
        el.style.transform = '';
        el.style.position = '';
        el.style.zIndex = '';
      }
      return;
    }

    const clampNum = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

    let rafId = 0;
    let lastTime = performance.now();
    let tickFn: ((now: number) => void) | null = null;

    const ensureLoop = () => {
      if (rafId || !tickFn) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tickFn);
    };

    const detachScore = () => {
      const node = soloScoreElRef.current;
      if (!node || body.detached) return;
      const rect = node.getBoundingClientRect();
      body.homeX = rect.left + rect.width / 2;
      body.homeY = rect.top + rect.height / 2;
      body.hw = Math.max(30, rect.width / 2);
      body.hh = Math.max(18, rect.height / 2);
      body.x = body.homeX;
      body.y = body.homeY;
      body.vx = 0;
      body.vy = 0;
      body.detached = true;
      node.style.position = 'relative';
      node.style.zIndex = '40';
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = soloScoreDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) {
        return;
      }
      if (!drag.moved) {
        drag.moved = true;
        detachScore();
      }
      const now = performance.now();
      const dt = Math.max(0.004, (now - drag.lastAt) / 1000);
      const dxStep = e.clientX - drag.lastX;
      const dyStep = e.clientY - drag.lastY;
      drag.vx = drag.vx * 0.45 + clampNum(dxStep / dt, -680, 680) * 0.55;
      drag.vy = drag.vy * 0.45 + clampNum(dyStep / dt, -680, 680) * 0.55;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastAt = now;

      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(480, window.innerHeight);
      const padX = Math.min(body.hw, vw * 0.35);
      const padY = Math.min(body.hh, vh * 0.35);
      body.x = clampNum(body.x + dxStep, padX + 8, vw - padX - 8);
      body.y = clampNum(body.y + dyStep, padY + 8, vh - padY - 8);
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = soloScoreDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (drag.moved) {
        body.vx = clampNum(drag.vx * 0.78, -560, 560);
        body.vy = clampNum(drag.vy * 0.78, -560, 560);
        if (Math.abs(drag.vx) > 20) {
          body.swimDir = drag.vx > 0 ? 1 : -1;
        }
      }
      soloScoreDragRef.current = null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (soloScoreDragRef.current?.moved) e.preventDefault();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const tick = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const node = soloScoreElRef.current;
      if (node && body.detached) {
        const isGrabbed = Boolean(soloScoreDragRef.current?.moved);
        const vw = Math.max(320, window.innerWidth);
        const vh = Math.max(480, window.innerHeight);
        if (!isGrabbed) {
          const damping = Math.exp(-1.9 * dt);
          body.vx *= damping;
          body.vy *= damping;
          body.x += (body.swimDir * 18 + body.vx) * dt;
          body.y += body.vy * dt;

          const padX = Math.min(body.hw, vw * 0.35);
          const padY = Math.min(body.hh, vh * 0.35);
          if (body.x <= padX + 8) {
            body.x = padX + 8;
            body.swimDir = 1;
            body.vx = Math.abs(body.vx) * 0.65;
          } else if (body.x >= vw - padX - 8) {
            body.x = vw - padX - 8;
            body.swimDir = -1;
            body.vx = -Math.abs(body.vx) * 0.65;
          }
          if (body.y <= padY + 8) {
            body.y = padY + 8;
            body.vy = Math.abs(body.vy) * 0.65;
          } else if (body.y >= vh - padY - 8) {
            body.y = vh - padY - 8;
            body.vy = -Math.abs(body.vy) * 0.65;
          }
        }
        const tSec = now / 1000;
        const bobY = isGrabbed ? 0 : Math.sin(tSec * 0.8 + body.phase) * 9;
        const rot = isGrabbed
          ? clampNum(body.vx * 0.03, -8, 8)
          : Math.sin(tSec * 0.56 + body.phase) * 4.5 + clampNum(body.vx * 0.025, -10, 10);
        const dx = body.x - body.homeX;
        const dy = body.y + bobY - body.homeY;
        const scale = isGrabbed ? 1.06 : 1;
        node.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})`;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tickFn = tick;
    if (body.detached) {
      ensureLoop();
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isSoloPlaying]);

  const handleSoloScorePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soloScoreDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastAt: performance.now(),
      moved: false,
      vx: 0,
      vy: 0,
    };
  }, []);

  const backdropStage = isBlockBlastPlayScreen ? activeStage : THEME_STAGES[0];
  const colorShiftOffset = settings.shiftColorsOnClear ? effectiveStageIndex : 0;
  const targetScoreVal = isMultiplayer ? currentPlayer?.score ?? 0 : snapshot.score;
  const targetSecondaryScoreVal = isMultiplayer
    ? activeRoom!.teamScore
    : snapshot.bestScore;
  const rollingScore = useRollingNumber(targetScoreVal);
  const rollingSecondaryScore = useRollingNumber(targetSecondaryScoreVal);
  const activePieceColorStyle = activePiece
    ? getBlockColorStyle(activePiece.color, colorShiftOffset)
    : null;

  const turnSecondsLeft = Math.ceil(remainingTurnMs / 1000);
  const turnProgressPct = activeRoom?.turnDurationMs
    ? Math.max(0, Math.min(100, (remainingTurnMs / activeRoom.turnDurationMs) * 100))
    : 100;

  if (!authReady) {
    return (
      <div
        className="relative min-h-[100dvh] text-white flex flex-col items-center justify-center"
        style={{ backgroundColor: '#2255D6' }}
      >
        <AmbientBackdrop stage={THEME_STAGES[0]} intense={false} />
        <div className="relative z-10 w-12 h-12 rounded-2xl bg-[#FFD22E] border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] animate-bounce" />
      </div>
    );
  }

  if (!authUser || !playerProfile) {
    return (
      <div
        className="relative min-h-[100dvh] text-white flex flex-col"
        style={{ backgroundColor: '#2255D6' }}
      >
        <AmbientBackdrop stage={THEME_STAGES[0]} intense={false} />
        <AuthGate
          t={t}
          language={settings.language}
          onChangeLanguage={(lang) =>
            handleUpdateSettings({ ...settings, language: lang })
          }
          needsUsernameOnly={Boolean(authUser && !playerProfile)}
          localBestScore={snapshot.bestScore}
          onAuthenticated={applyAuthenticatedProfile}
        />
      </div>
    );
  }

  return (
    <div
      className="relative min-h-[100dvh] text-white flex flex-col transition-colors duration-700 ease-out"
      style={{
        backgroundColor: '#2255D6',
      }}
    >
      <AmbientBackdrop
        stage={backdropStage}
        intense={screen === 'PLAYING'}
        enableVessels={Boolean(
          authReady &&
            authUser &&
            playerProfile &&
            screen === 'MENU' &&
            !friendsOpen &&
            !settingsOpen &&
            !arsenalOpen
        )}
        onVesselCaptured={handleVesselCaptured}
      />

      {screen === 'MENU' && (
        <MainMenu
          t={t}
          bestScore={snapshot.bestScore}
          savedSoloScore={savedSoloScore}
          materialTheme={settings.materialTheme}
          activeRoomsCount={roomClient.rooms.length}
          accountProfile={playerProfile}
          pendingRequestsCount={incomingFriendRequestsCount}
          arsenalCount={arsenalTotalCount}
          activeBoatAttack={activeBoatAttack}
          activeShipAttack={activeShipAttack}
          brokenUntilMs={brokenUntilMs}
          sunkUntilMs={sunkUntilMs}
          activeAttacksBadge={activeAttacksBadge}
          lootToast={lootToast}
          onDismissBoatAttack={handleDismissBoatAttack}
          onStartSinglePlayer={handleStartSinglePlayer}
          onOpenMultiplayer={() => {
            roomClient.clearError();
            roomClient.refreshRooms();
            setScreen('MULTIPLAYER');
          }}
          onOpenMoreGames={() => setScreen('MORE_GAMES')}
          onOpenProfile={() => {
            setFriendsInitialView('hub');
            setFriendsOpen(true);
          }}
          onOpenFriends={() => {
            setFriendsInitialView('friends');
            setFriendsOpen(true);
          }}
          onOpenAttacksLog={() => {
            setFriendsInitialView('attacks');
            setFriendsOpen(true);
          }}
          onOpenArsenal={() => setArsenalOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'MORE_GAMES' && (
        <MoreGamesView
          t={t}
          memoryLevel={activeMemoryLevel}
          onSelectChess={() => setScreen('CHESS')}
          onSelectMemory={() => setScreen('MEMORY')}
          onSelectColorMatch={() => setScreen('COLOR_MATCH')}
          onSelect2048={() => setScreen('GAME_2048')}
          onSelectTicTacToe={() => setScreen('TICTACTOE')}
          onSelectConnect4={() => setScreen('CONNECT4')}
          onSelectCheckers={() => setScreen('CHECKERS')}
          onSelectRocketLeague={() => setScreen('ROCKET_LEAGUE')}
          onSelectRaftDuel={() => setScreen('RAFT_DUEL')}
          onSelectMonopoly={() => setScreen('MONOPOLY')}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'CHESS' && (
        <ChessGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
          onMainMenu={() => setScreen('MENU')}
        />
      )}

      {screen === 'MEMORY' && (
        <MemoryGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          level={activeMemoryLevel}
          maxUnlockedLevel={maxMemoryLevel}
          onSelectLevel={(nextLvl) => setActiveMemoryLevel(nextLvl)}
          onCompleteLevel={(completedLvl) => {
            const nextUnlocked = Math.max(maxMemoryLevel, completedLvl + 1);
            setMaxMemoryLevel(nextUnlocked);
            try {
              window.localStorage.setItem(
                MEMORY_MAX_LEVEL_KEY,
                String(nextUnlocked)
              );
            } catch {
              // Ignore storage errors
            }
          }}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'COLOR_MATCH' && (
        <ColorMatchGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'GAME_2048' && (
        <Game2048
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'TICTACTOE' && (
        <TicTacToeGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
          onMainMenu={() => setScreen('MENU')}
        />
      )}

      {screen === 'CONNECT4' && (
        <Connect4Game
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
          onMainMenu={() => setScreen('MENU')}
        />
      )}

      {screen === 'CHECKERS' && (
        <CheckersGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
          onMainMenu={() => setScreen('MENU')}
        />
      )}

      {screen === 'ROCKET_LEAGUE' && (
        <RocketLeagueGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'RAFT_DUEL' && (
        <RaftDuelGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'MONOPOLY' && (
        <MonopolyGame
          t={t}
          lang={settings.language}
          playerName={settings.playerName}
          profile={playerProfile}
          friendships={friendships}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          roomClient={roomClient}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'MULTIPLAYER' && (
        <MultiplayerView
          t={t}
          connected={roomClient.connected}
          rooms={roomClient.rooms}
          currentRoom={roomClient.currentRoom}
          errorCode={roomClient.errorCode}
          errorMessage={roomClient.errorMessage}
          onClearError={roomClient.clearError}
          playerName={settings.playerName}
          onPlayerNameChange={(name) =>
            handleUpdateSettings({ ...settings, playerName: name })
          }
          onCreateRoom={roomClient.createRoom}
          onJoinRoom={roomClient.joinRoom}
          onLeaveRoom={roomClient.leaveRoom}
          onRefreshRooms={roomClient.refreshRooms}
          onResumeCurrentRoom={() => setScreen('PLAYING')}
          onBackToMenu={() => setScreen('MENU')}
        />
      )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'chess' && (
          <ChessGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onMainMenu={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendOnlineMove={roomClient.sendChessMove}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'color_match' && (
          <ColorMatchGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            serverOffsetMs={roomClient.serverOffsetMs}
            onSendColorDraft={roomClient.sendColorDraft}
            onSendColorSubmit={roomClient.sendColorSubmit}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === '2048' && (
          <Game2048
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            serverOffsetMs={roomClient.serverOffsetMs}
            onSendProgress={roomClient.send2048Progress}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'memory' && (
          <MemoryGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            level={activeMemoryLevel}
            maxUnlockedLevel={maxMemoryLevel}
            onSelectLevel={(nextLvl) => setActiveMemoryLevel(nextLvl)}
            onCompleteLevel={() => {}}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendOnlineFlip={roomClient.sendMemoryFlip}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'tictactoe' && (
          <TicTacToeGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onMainMenu={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendOnlineMove={roomClient.sendTicTacToeMove}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'connect4' && (
          <Connect4Game
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onMainMenu={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendOnlineMove={roomClient.sendConnect4Move}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'checkers' && (
          <CheckersGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onMainMenu={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendOnlineMove={roomClient.sendCheckersMove}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'rocket_league' && (
          <RocketLeagueGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendRocketInput={roomClient.sendRocketInput}
            subscribeRocketFrame={roomClient.subscribeRocketFrame}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'raft_duel' && (
          <RaftDuelGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            onSendRaftCast={roomClient.sendRaftCast}
            onSendRaftUse={roomClient.sendRaftUse}
            subscribeRaftFrame={roomClient.subscribeRaftFrame}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {isBlockBlastPlayScreen && (
        <main className="relative z-10 h-[100dvh] sm:min-h-[100dvh] sm:h-auto w-full max-w-[460px] mx-auto px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] sm:py-6 flex flex-col justify-between gap-2.5 sm:gap-3.5">
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  clearGameOverTimers();
                  setScreen('MENU');
                }}
                aria-label={t.backToMenu}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              {isMultiplayer ? (
                <h1
                  style={{ textShadow: '0 2px 0 #131C33' }}
                  className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap truncate flex items-baseline gap-1.5"
                >
                  <span>{t.appTitle}</span>
                  <span
                    style={{ textShadow: '0 2px 0 #131C33' }}
                    className="text-[0.52em] font-extrabold tracking-normal text-[#FFD22E]"
                  >
                    Multiplayer
                  </span>
                </h1>
              ) : (
                <div
                  aria-label={t.bestScore}
                  style={{ textShadow: '0 2px 0 #131C33' }}
                  className="inline-flex items-center gap-1.5 px-2 py-1 text-white shrink-0"
                >
                  <Trophy className="w-4.5 h-4.5 text-[#FFD22E] shrink-0" />
                  <span className="text-[11px] font-extrabold text-blue-100 hidden sm:inline">
                    {t.bestScore}:
                  </span>
                  <span className="font-display text-base sm:text-lg font-black tabular-nums leading-none">
                    {rollingSecondaryScore.display}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.settings}
                className="min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
              >
                <Settings className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={toggleSound}
                aria-label={
                  settings.soundEnabled ? t.soundToggleMute : t.soundToggleUnmute
                }
                className="min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-5 h-5" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-700" />
                )}
              </button>

              {(!isMultiplayer || currentPlayer?.isHost) && (
                <button
                  type="button"
                  onClick={() => {
                    if (displayedGameOver || (!isMultiplayer && snapshot.score === 0)) {
                      handleRestart();
                    } else {
                      setConfirmRestartOpen(true);
                    }
                  }}
                  aria-label={t.restart}
                  className="min-w-[42px] min-h-[42px] sm:min-w-[44px] sm:min-h-[44px] px-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
              )}
            </div>
          </header>

          {/* Single Player: Bare Top-Center Draggable Floating Score (no white card) */}
          {!isMultiplayer ? (
            <section
              aria-label={t.score}
              className="relative flex flex-col items-center justify-center shrink-0 min-h-[54px]"
            >
              <div
                ref={soloScoreElRef}
                data-no-bg-drag="true"
                onPointerDown={handleSoloScorePointerDown}
                className="inline-flex flex-col items-center cursor-grab active:cursor-grabbing select-none touch-none px-4 py-0.5"
              >
                <div
                  style={{ textShadow: '0 4px 0 #131C33' }}
                  className={`font-display text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums leading-none ${
                    rollingScore.bumping ? 'animate-score-bump' : ''
                  }`}
                >
                  {rollingScore.display}
                </div>
                {snapshot.combo > 1 && (
                  <div
                    style={{ textShadow: '0 2px 0 #131C33' }}
                    className="font-display text-sm font-extrabold text-[#FFD22E] tabular-nums mt-0.5"
                  >
                    {t.combo} x{snapshot.combo}
                  </div>
                )}
              </div>
            </section>
          ) : (
            /* Multiplayer: Score & Team Score Cards */
            <section
              aria-label={t.score}
              className="grid grid-cols-2 gap-2.5 shrink-0"
            >
              <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-extrabold text-slate-700">
                    {t.score}
                  </div>
                  <div
                    className={`font-display text-2xl sm:text-3xl font-extrabold text-[#131C33] tabular-nums leading-tight origin-left ${
                      rollingScore.bumping ? 'animate-score-bump' : ''
                    }`}
                  >
                    {rollingScore.display}
                  </div>
                </div>
                {activeRoom!.combo > 1 ? (
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-slate-700">
                      {t.combo}
                    </div>
                    <div className="font-display text-lg font-extrabold tabular-nums leading-tight text-[#D62E22]">
                      x{activeRoom!.combo}
                    </div>
                  </div>
                ) : (
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-slate-700">
                      {t.colorLabel}
                    </div>
                    <div className="text-xs font-extrabold text-[#131C33] flex items-center justify-end gap-1.5">
                      <span
                        className="w-3 h-3 rounded-full inline-block border border-[#131C33]"
                        style={{ backgroundColor: activeStage.blockBg }}
                      />
                      <span>{activeStageName}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] rounded-2xl px-4 py-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-extrabold text-slate-700">
                    {t.teamScore}
                  </div>
                  <div
                    className={`font-display text-2xl sm:text-3xl font-extrabold text-[#131C33] tabular-nums leading-tight origin-left ${
                      rollingSecondaryScore.bumping ? 'animate-score-bump' : ''
                    }`}
                  >
                    {rollingSecondaryScore.display}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center shrink-0">
                  <Trophy className="w-4.5 h-4.5 text-[#131C33]" />
                </div>
              </div>
            </section>
          )}

          {/* Multiplayer Turn + 15s Timer + Queue Strip */}
          {isMultiplayer && activeRoom && (
            <section
              aria-label={t.ranking}
              className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] rounded-2xl p-2.5 space-y-2 shrink-0"
            >
              {/* Room title + Turn status + 15s timer */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-display text-xs font-extrabold text-[#131C33] truncate">
                    {activeRoom.name}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`text-xs font-extrabold truncate ${
                      isMyTurn ? 'text-[#159E42]' : 'text-slate-700'
                    }`}
                  >
                    {activeRoom.players.length < 2
                      ? t.waitingFriend
                      : isMyTurn
                      ? t.yourTurn
                      : `${activeTurnPlayer?.name ?? ''} ${t.playerTurnSuffix}`}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!activeRoom.gameOver && (
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-[#131C33] font-mono-code text-sm font-extrabold tabular-nums transition-colors ${
                        !activeRoom.turnDeadline
                          ? 'bg-[#8CF0FF] text-[#131C33]'
                          : turnSecondsLeft <= 3
                          ? 'bg-[#FF9A92] text-[#131C33]'
                          : turnSecondsLeft <= 5
                          ? 'bg-[#FFD22E] text-[#131C33]'
                          : 'bg-[#8CEFA9] text-[#131C33]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeRoom.turnDeadline ? turnSecondsLeft : 15}s
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      roomClient.leaveRoom();
                      setScreen('MENU');
                    }}
                    aria-label={t.leaveRoom}
                    className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] text-[11px] font-bold text-[#131C33] inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 15s Timer progress bar */}
              {!activeRoom.gameOver && (
                <div className="h-2 w-full rounded-full bg-slate-200 border border-[#131C33] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-100 ease-linear ${
                      !activeRoom.turnDeadline
                        ? 'bg-[#06D6FA]'
                        : turnSecondsLeft <= 3
                        ? 'bg-[#FF5A4E]'
                        : turnSecondsLeft <= 5
                        ? 'bg-[#FFD22E]'
                        : 'bg-[#34D366]'
                    }`}
                    style={{
                      width: activeRoom.turnDeadline
                        ? `${turnProgressPct}%`
                        : '100%',
                    }}
                  />
                </div>
              )}

              {/* Player Queue Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {activeRoom.players.map((p, idx) => {
                  const isTurn = p.id === activeRoom.turnPlayerId && !activeRoom.gameOver;
                  const isMe = p.id === roomClient.clientId;
                  return (
                    <div
                      key={p.id}
                      className={`px-2.5 py-1.5 rounded-xl border-2 flex items-center justify-between gap-2 text-xs tabular-nums transition-colors ${
                        isTurn
                          ? 'bg-[#8CEFA9] border-[#131C33] text-[#131C33]'
                          : isMe
                          ? 'bg-[#FFFDF5] border-[#131C33] text-[#131C33]'
                          : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      <span className="truncate font-bold">
                        {idx + 1}. {p.name}
                      </span>
                      <span className="font-display font-extrabold text-[#131C33] shrink-0">
                        {p.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 8x8 Ink-Navy Grid Board with Cyan Outer Halo */}
          <section className="relative flex-1 min-h-0 flex items-center justify-center">
            <div
              ref={boardRef}
              data-no-bg-drag="true"
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardClick}
              onPointerLeave={() => {
                if (!dragState) setHoverTarget(null);
              }}
              className={`relative aspect-square border-[3px] border-[#0B1120] rounded-2xl p-2 sm:p-2.5 touch-none select-none transition-colors duration-500 ${
                isMultiplayer
                  ? 'w-[min(86vw,38dvh,390px)] sm:w-[min(90vw,420px)]'
                  : 'w-[min(88vw,47dvh,410px)] sm:w-[min(90vw,420px)]'
              }`}
              style={
                isMultiplayer
                  ? {
                      backgroundColor: '#131C33',
                      boxShadow:
                        '0 0 28px rgba(6, 214, 250, 0.35), 0 6px 0 #0B1120',
                    }
                  : {
                      backgroundColor: '#FFFFFF',
                      borderColor: '#131C33',
                      boxShadow:
                        '0 8px 28px rgba(11, 17, 32, 0.25), 0 6px 0 #131C33',
                    }
              }
            >
              <div className="grid grid-cols-8 grid-rows-8 gap-1 sm:gap-1.5 w-full h-full">
                {displayedBoard.map((rowArr, r) =>
                  rowArr.map((cellColor, c) => {
                    const key = `${r},${c}`;
                    const isGhost = ghostCellSet.has(key);
                    const isRemoteGhost = !isGhost && remoteGhostCellSet.has(key);
                    const willClear =
                      clearPreview.rows.has(r) || clearPreview.cols.has(c);
                    const justPlaced = justPlacedCells.has(key);
                    const isGameOverFilled = gameOverFillCells.has(key);

                    return (
                      <div
                        key={key}
                        className="relative rounded-[6px]"
                        style={
                          cellColor === 0 &&
                          !isGhost &&
                          !isRemoteGhost &&
                          !isGameOverFilled
                            ? isMultiplayer
                              ? {
                                  backgroundColor: '#1B2747',
                                  boxShadow:
                                    'inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 -1px 0 rgba(11, 17, 32, 0.5)',
                                }
                              : {
                                  backgroundColor: '#E9EFF8',
                                  boxShadow:
                                    'inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 -1px 0 rgba(19, 28, 51, 0.1), 0 0 0 1px rgba(19, 28, 51, 0.08)',
                                }
                            : undefined
                        }
                      >
                        {/* Luminous Clear-Line Preview Highlight */}
                        {cellColor === 0 &&
                          !isGhost &&
                          !isRemoteGhost &&
                          !isGameOverFilled &&
                          willClear &&
                          activePieceColorStyle && (
                            <div
                              className="absolute inset-0 rounded-[6px] pointer-events-none animate-clear-slot-shimmer"
                              style={{
                                backgroundColor: isMultiplayer
                                  ? '#FFFDF5'
                                  : activePieceColorStyle.blockBg,
                                opacity: isMultiplayer ? 0.34 : 0.36,
                                boxShadow: `inset 0 0 0 1.5px ${
                                  isMultiplayer
                                    ? activePieceColorStyle.topBevel
                                    : activePieceColorStyle.bottomBevel
                                }`,
                              }}
                            />
                          )}

                        {cellColor !== 0 && (
                          <BlockTile
                            colorId={cellColor}
                            stageShift={colorShiftOffset}
                            stage={activeStage}
                            material={settings.materialTheme}
                            highlightClear={willClear}
                            justPlaced={justPlaced}
                            onLightBoard={!isMultiplayer}
                          />
                        )}
                        {cellColor === 0 && isGameOverFilled && (
                          <BlockTile
                            colorId={((r + c) % 6) + 1}
                            stageShift={colorShiftOffset}
                            stage={activeStage}
                            material={settings.materialTheme}
                            justPlaced
                            onLightBoard={!isMultiplayer}
                          />
                        )}
                        {cellColor === 0 &&
                          !isGameOverFilled &&
                          isGhost &&
                          activePiece && (
                            <BlockTile
                              colorId={activePiece.color}
                              stageShift={colorShiftOffset}
                              stage={activeStage}
                              material={settings.materialTheme}
                              ghost
                              highlightClear={willClear}
                              onLightBoard={!isMultiplayer}
                            />
                          )}
                        {cellColor === 0 &&
                          !isGameOverFilled &&
                          !isGhost &&
                          isRemoteGhost && (
                            <BlockTile
                              stage={activeStage}
                              material={settings.materialTheme}
                              opponentGhost
                            />
                          )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Transient Clearing Tiles Overlay */}
              {clearingTiles.length > 0 && (
                <div className="absolute inset-2 sm:inset-2.5 grid grid-cols-8 grid-rows-8 gap-1 sm:gap-1.5 pointer-events-none">
                  {clearingTiles.map((tile) => (
                    <div
                      key={tile.id}
                      style={{
                        gridRowStart: tile.row + 1,
                        gridColumnStart: tile.col + 1,
                      }}
                    >
                      <BlockTile
                        colorId={tile.color}
                        stageShift={colorShiftOffset}
                        stage={activeStage}
                        material={settings.materialTheme}
                        clearing
                        clearAnim={tile.anim}
                        clearDelayMs={tile.delayMs}
                        clearScatter={tile.scatter}
                        highlightClear
                        onLightBoard={!isMultiplayer}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Confetti Burst Particles */}
              {clearParticles.length > 0 && (
                <div className="absolute inset-2 sm:inset-2.5 pointer-events-none overflow-visible z-20">
                  {clearParticles.map((p) => (
                    <span
                      key={p.id}
                      className="absolute animate-confetti-particle"
                      style={
                        {
                          left: `${p.xPercent}%`,
                          top: `${p.yPercent}%`,
                          width: p.shape === 'bar' ? `${p.size + 3}px` : `${p.size}px`,
                          height: p.shape === 'bar' ? `${Math.max(3, p.size - 3)}px` : `${p.size}px`,
                          backgroundColor: p.color,
                          borderRadius:
                            p.shape === 'dot'
                              ? '9999px'
                              : p.shape === 'diamond'
                              ? '2px'
                              : '3px',
                          border: '1px solid rgba(19, 28, 51, 0.45)',
                          animationDelay: `${p.delayMs}ms`,
                          '--px': `${p.dx}px`,
                          '--py': `${p.dy}px`,
                          '--pr': `${p.rot}deg`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              )}

              {/* Floating Score Popups */}
              {scorePopups.map((popup) => (
                <div
                  key={popup.id}
                  className="absolute pointer-events-none z-30 text-center animate-float-score"
                  style={{
                    left: `${popup.xPercent}%`,
                    top: `${popup.yPercent}%`,
                  }}
                >
                  <div
                    style={{ textShadow: '0 3px 0 #131C33' }}
                    className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFD22E] tabular-nums"
                  >
                    {popup.text}
                  </div>
                  {popup.subtext && (
                    <div
                      style={{ textShadow: '0 2px 0 #131C33' }}
                      className="font-display text-xs sm:text-sm font-extrabold text-white whitespace-nowrap"
                    >
                      {popup.subtext}
                    </div>
                  )}
                </div>
              ))}

              {/* Game Over Overlay */}
              {displayedGameOver && gameOverPhase === 'MODAL' && (
                <div className="absolute inset-0 z-30 rounded-[13px] bg-[#0B1120]/84 flex flex-col items-center justify-center p-5 text-center animate-modal-enter">
                  <div className="w-full max-w-[290px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_6px_0_#131C33]">
                    <div className="text-xs font-bold text-slate-700 mb-1">
                      {t.noMovesLeft}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#131C33] mb-4">
                      {t.gameOver}
                    </h2>

                    <div className="grid grid-cols-2 gap-2.5 mb-4">
                      <div className="bg-slate-100 border-2 border-[#131C33] rounded-xl py-2.5 px-2">
                        <div className="text-[11px] font-bold text-slate-700">
                          {isMultiplayer ? t.teamScore : t.score}
                        </div>
                        <div className="font-display text-2xl font-extrabold text-[#131C33] tabular-nums">
                          {isMultiplayer ? activeRoom!.teamScore : snapshot.score}
                        </div>
                      </div>
                      <div className="bg-slate-100 border-2 border-[#131C33] rounded-xl py-2.5 px-2">
                        <div className="text-[11px] font-bold text-slate-700">
                          {t.clearedLines}
                        </div>
                        <div className="font-display text-2xl font-extrabold text-[#159E42] tabular-nums">
                          {isMultiplayer
                            ? activeRoom!.totalLinesCleared
                            : snapshot.totalLinesCleared}
                        </div>
                      </div>
                    </div>

                    {isMultiplayer && activeRoom && (
                      <div className="mb-4 bg-slate-100 border-2 border-[#131C33] rounded-xl p-2.5 text-left space-y-1">
                        <div className="text-[11px] font-bold text-slate-700">
                          {activeRoom.name} · {t.ranking}
                        </div>
                        {[...activeRoom.players]
                          .sort((a, b) => b.score - a.score)
                          .map((p, idx) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between text-xs tabular-nums"
                            >
                              <span className="font-bold text-[#131C33] truncate">
                                {idx + 1}. {p.name}
                              </span>
                              <span className="font-extrabold text-[#D97706]">
                                {p.score}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}

                    {!isMultiplayer || currentPlayer?.isHost ? (
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] shadow-[0_4px_0_#131C33] font-display text-base font-extrabold text-[#131C33] transition-all cursor-pointer whitespace-nowrap"
                      >
                        {isMultiplayer ? t.restartForAll : t.playAgain}
                      </button>
                    ) : (
                      <div className="text-xs font-bold text-slate-700">
                        {t.waitingForHost}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Bottom Pop-Art Double-Framed Dock: Cream Bezel + Deep Cobalt-Navy Tray */}
          <section
            aria-label={t.appTitle}
            data-no-bg-drag="true"
            className="bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_5px_0_#131C33] rounded-2xl p-1.5 shrink-0 touch-none select-none"
          >
            <div className="bg-[#162756] border-2 border-[#131C33] rounded-xl px-2 py-2 sm:py-3">
              {isMultiplayer ? (
                <div className="flex flex-col items-center justify-center min-h-[92px] sm:min-h-[114px] gap-1">
                  {currentPlayer ? (
                    <>
                      {(() => {
                        const myPiece = currentPlayer.assignedPiece;
                        const fits = canPieceFitBoard(displayedBoard, myPiece);
                        const isDraggingThis =
                          dragState?.slotIndex === 0 && dragState.moved;
                        const isSelected = selectedSlot === 0;
                        const miniCell =
                          Math.max(myPiece.rows, myPiece.cols) >= 4 ? 19 : 24;

                        return (
                          <button
                            type="button"
                            disabled={!isMyTurn}
                            aria-label={t.yourBlockLabel}
                            onPointerDown={(e) => {
                              if (!isMyTurn || displayedGameOver) return;
                              e.preventDefault();
                              soundFX.playPickup();
                              dragPosRef.current = { x: e.clientX, y: e.clientY };
                              setDragState({
                                slotIndex: 0,
                                pointerId: e.pointerId,
                                pointerType: e.pointerType,
                                startX: e.clientX,
                                startY: e.clientY,
                                moved: false,
                              });
                            }}
                            className={`relative px-8 h-24 rounded-xl flex items-center justify-center transition-all duration-200 touch-none ${
                              isMyTurn
                                ? isSelected
                                  ? 'bg-white/15 ring-2 ring-[#FFD22E] scale-105 cursor-grab active:cursor-grabbing'
                                  : 'bg-white/5 hover:bg-white/10 ring-1 ring-[#34D366]/65 cursor-grab active:cursor-grabbing'
                                : 'opacity-40 cursor-not-allowed'
                            } ${isDraggingThis ? 'opacity-20 scale-95' : ''}`}
                          >
                            <div
                              className="grid gap-[2px]"
                              style={{
                                gridTemplateRows: `repeat(${myPiece.rows}, ${miniCell}px)`,
                                gridTemplateColumns: `repeat(${myPiece.cols}, ${miniCell}px)`,
                              }}
                            >
                              {myPiece.cells.map((cell, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    gridRowStart: cell.row + 1,
                                    gridColumnStart: cell.col + 1,
                                  }}
                                >
                                  <BlockTile
                                    colorId={myPiece.color}
                                    stageShift={colorShiftOffset}
                                    stage={activeStage}
                                    material={settings.materialTheme}
                                    dimmed={!isMyTurn || !fits}
                                  />
                                </div>
                              ))}
                            </div>
                            {!isMyTurn && (
                              <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#FFFDF5] border-2 border-[#131C33] flex items-center justify-center text-[#131C33]">
                                <Lock className="w-3 h-3" />
                              </div>
                            )}
                          </button>
                        );
                      })()}
                      <div
                        className={`text-[11px] font-bold ${
                          isMyTurn ? 'text-[#8CEFA9]' : 'text-blue-200/80'
                        }`}
                      >
                        {isMyTurn ? t.yourBlockLabel : t.waitYourTurnHint}
                      </div>
                    </>
                  ) : null}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 items-center min-h-[84px] sm:min-h-[112px]">
                  {Array.from({ length: TRAY_SIZE }).map((_, slotIdx) => {
                    const piece = snapshot.tray[slotIdx];
                    const isDraggingThis =
                      dragState?.slotIndex === slotIdx && dragState.moved;
                    const isSelected = selectedSlot === slotIdx;
                    const fits =
                      piece && !piece.used
                        ? engineRef.current!.canPieceFitAnywhere(slotIdx)
                        : false;

                    if (!piece || piece.used) {
                      return (
                        <div
                          key={slotIdx}
                          className="h-22 sm:h-24 flex items-center justify-center"
                        />
                      );
                    }

                    const miniCell =
                      Math.max(piece.rows, piece.cols) >= 4 ? 17 : 21;

                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        aria-label={`Block ${slotIdx + 1}`}
                        onPointerDown={(e) => {
                          if (snapshot.gameOver) return;
                          e.preventDefault();
                          soundFX.playPickup();
                          dragPosRef.current = { x: e.clientX, y: e.clientY };
                          setDragState({
                            slotIndex: slotIdx,
                            pointerId: e.pointerId,
                            pointerType: e.pointerType,
                            startX: e.clientX,
                            startY: e.clientY,
                            moved: false,
                          });
                        }}
                        className={`relative h-22 sm:h-28 rounded-xl flex items-center justify-center transition-transform duration-150 touch-none cursor-grab active:cursor-grabbing ${
                          isSelected
                            ? 'bg-white/15 ring-2 ring-[#FFD22E] scale-105'
                            : 'hover:bg-white/8'
                        } ${isDraggingThis ? 'opacity-20 scale-95' : 'opacity-100'}`}
                      >
                        <div
                          className="grid gap-[2px]"
                          style={{
                            gridTemplateRows: `repeat(${piece.rows}, ${miniCell}px)`,
                            gridTemplateColumns: `repeat(${piece.cols}, ${miniCell}px)`,
                          }}
                        >
                          {piece.cells.map((cell, idx) => (
                            <div
                              key={idx}
                              style={{
                                gridRowStart: cell.row + 1,
                                gridColumnStart: cell.col + 1,
                              }}
                            >
                              <BlockTile
                                colorId={piece.color}
                                stageShift={colorShiftOffset}
                                stage={activeStage}
                                material={settings.materialTheme}
                                dimmed={!fits}
                              />
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {/* FLOATING DRAGGED PIECE (GPU-composited translate3d, zero drop-shadow blur) */}
      {isBlockBlastPlayScreen &&
        dragState?.moved &&
        getPieceForSlot(dragState.slotIndex) && (
          <div
            ref={floatingDragRef}
            className="fixed top-0 left-0 z-50 pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${dragPosRef.current.x}px, ${
                dragState.pointerType === 'touch'
                  ? dragPosRef.current.y - TOUCH_LIFT_PX
                  : dragPosRef.current.y
              }px, 0) translate(-50%, -50%) scale(1.03)`,
            }}
          >
            {(() => {
              const piece = getPieceForSlot(dragState.slotIndex)!;
              const cellPx = Math.max(32, Math.round(floatingCellPx - 4));
              return (
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateRows: `repeat(${piece.rows}, ${cellPx}px)`,
                    gridTemplateColumns: `repeat(${piece.cols}, ${cellPx}px)`,
                  }}
                >
                  {piece.cells.map((cell, idx) => (
                    <div
                      key={idx}
                      style={{
                        gridRowStart: cell.row + 1,
                        gridColumnStart: cell.col + 1,
                      }}
                    >
                      <BlockTile
                        colorId={piece.color}
                        stageShift={colorShiftOffset}
                        stage={activeStage}
                        material={settings.materialTheme}
                        largeRadius
                      />
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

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

      <SettingsView
        open={settingsOpen}
        t={t}
        settings={settings}
        bestScore={snapshot.bestScore}
        canRestart={!isMultiplayer || Boolean(currentPlayer?.isHost)}
        accountUsername={playerProfile.username}
        onUpdateSettings={handleUpdateSettings}
        onRestartGame={() => {
          setSettingsOpen(false);
          handleRestart();
          if (screen === 'MENU') {
            setScreen('PLAYING');
          }
        }}
        onResetBestScore={handleResetBestScore}
        onLogout={() => {
          setSettingsOpen(false);
          setConfirmLogoutOpen(true);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <FriendsModal
        open={friendsOpen}
        initialView={friendsInitialView}
        t={t}
        profile={playerProfile}
        friendships={friendships}
        arsenal={arsenal}
        incomingAttacks={incomingAttacks}
        outgoingAttacks={outgoingAttacks}
        onlineFriends={roomClient.onlineFriends}
        outgoingInviteTargetUid={roomClient.outgoingInviteTargetUid}
        onSendGameInvite={roomClient.sendGroupInvite}
        onProfileUpdated={(patch) => {
          setPlayerProfile((prev) => (prev ? { ...prev, ...patch } : prev));
          if (patch.displayName) {
            handleUpdateSettings({ ...settings, playerName: patch.displayName });
          }
        }}
        onClose={() => setFriendsOpen(false)}
        onRequestLogout={() => {
          setFriendsOpen(false);
          setConfirmLogoutOpen(true);
        }}
      />

      <ArsenalModal
        open={arsenalOpen}
        t={t}
        profile={playerProfile}
        arsenal={arsenal}
        friendships={friendships}
        onClose={() => setArsenalOpen(false)}
        onOpenFriends={() => {
          setArsenalOpen(false);
          setFriendsInitialView('friends');
          setFriendsOpen(true);
        }}
      />

      <ConfirmDialog
        open={confirmLogoutOpen}
        title={t.authLogoutConfirmTitle}
        description={t.authLogoutConfirmDesc}
        confirmLabel={t.confirmYes}
        cancelLabel={t.cancel}
        onCancel={() => setConfirmLogoutOpen(false)}
        onConfirm={() => {
          setConfirmLogoutOpen(false);
          if (roomClient.currentRoom) {
            roomClient.leaveRoom();
          }
          setScreen('MENU');
          void logoutAccount();
        }}
      />

      {/* Global Incoming Group Invite / 3rd-Player Join Request Popup */}
      {roomClient.incomingInvites.length > 0 && (
        <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-1.5rem)] max-w-[420px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] p-3.5 text-[#131C33]">
          {(() => {
            const invite = roomClient.incomingInvites[0];
            const isJoinReq = invite.kind === 'join_request';
            return (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start gap-2.5">
                  <PlayerAvatar
                    avatarId={invite.fromAvatarId}
                    avatarColor={invite.fromAvatarColor}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#15803D]">
                      {isJoinReq ? t.inviteJoinGroupTitle : t.inviteIncomingTitle}
                    </div>
                    <div className="font-display text-sm font-extrabold text-[#131C33] truncate">
                      {invite.fromDisplayName}{' '}
                      <span className="text-xs font-bold text-[#2563EB]">
                        @{invite.fromUsername}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-700 leading-snug mt-0.5">
                      {isJoinReq ? t.inviteJoinGroupDesc : t.inviteIncomingDesc}
                    </p>
                    <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#DCFCE7] border border-[#131C33] text-[11px] font-extrabold text-[#131C33]">
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
                      <span>{getGameDisplayName(invite.gameType, t)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playInvalid();
                      roomClient.respondGroupInvite(invite.requestId, false);
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 hover:bg-rose-100 border-2 border-[#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span>{t.inviteDeclineBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClear(1, 1);
                      haptics.playPlace();
                      roomClient.respondGroupInvite(invite.requestId, true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" strokeWidth={2.75} />
                    <span>{t.inviteAcceptBtn}</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {inviteToast && (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[75] px-4 py-2.5 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] text-xs font-extrabold text-[#131C33]">
          {inviteToast}
        </div>
      )}
    </div>
  );
}
