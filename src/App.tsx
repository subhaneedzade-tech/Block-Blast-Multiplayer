import {
  ArrowLeft,
  Clock,
  Lock,
  LogOut,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BlockTile, type ClearAnimStyle } from './components/BlockTile';
import { CheckersGame } from './components/CheckersGame';
import { ChessGame } from './components/ChessGame';
import { ColorMatchGame } from './components/ColorMatchGame';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Connect4Game } from './components/Connect4Game';
import { Game2048 } from './components/Game2048';
import { MainMenu } from './components/MainMenu';
import { MathBlitzGame } from './components/MathBlitzGame';
import { MemoryGame } from './components/MemoryGame';
import { MinesweeperGame } from './components/MinesweeperGame';
import { MoreGamesView } from './components/MoreGamesView';
import { MultiplayerView } from './components/MultiplayerView';
import { SettingsView } from './components/SettingsView';
import { TicTacToeGame } from './components/TicTacToeGame';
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
import { getTranslations } from './game/i18n';
import { soundFX } from './game/soundFx';
import {
  type GameSettings,
  THEME_STAGES,
  loadSettings,
  saveSettings,
} from './game/themes';
import {
  type RoomDetail,
  type RoomMoveEvent,
  useRoomClient,
} from './game/useRoomClient';

type ScreenView =
  | 'MENU'
  | 'PLAYING'
  | 'SETTINGS'
  | 'MULTIPLAYER'
  | 'MORE_GAMES'
  | 'CHESS'
  | 'MEMORY'
  | 'COLOR_MATCH'
  | 'GAME_2048'
  | 'TICTACTOE'
  | 'CONNECT4'
  | 'CHECKERS'
  | 'MINESWEEPER'
  | 'MATH_BLITZ';
type GameOverPhase = 'NONE' | 'FILLING' | 'MODAL';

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
  anim: ClearAnimStyle;
  delayMs: number;
  scatter: { x: number; y: number };
}

interface ScorePopup {
  id: number;
  text: string;
  subtext?: string;
  xPercent: number;
  yPercent: number;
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
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    soundFX.setEnabled(loaded.soundEnabled);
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

  const boardRef = useRef<HTMLDivElement | null>(null);
  const floatingDragRef = useRef<HTMLDivElement | null>(null);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastHoverSentRef = useRef<{ key: string; at: number }>({
    key: 'null',
    at: 0,
  });
  const clearTimerRef = useRef<number | null>(null);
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
      originCol: number
    ) => {
      if (clearedRows.length === 0 && clearedCols.length === 0) return;
      const animStyle =
        CLEAR_ANIMS[clearAnimIndexRef.current % CLEAR_ANIMS.length];
      clearAnimIndexRef.current += 1;

      const clearedList: ClearingTile[] = [];
      const seen = new Set<string>();
      const pushCell = (r: number, c: number) => {
        const key = `${r},${c}`;
        if (seen.has(key)) return;
        seen.add(key);
        const dist = Math.hypot(r - originRow, c - originCol);
        const dx = (c - originCol) * 5;
        const dy = (r - originRow) * 5;
        clearedList.push({
          id: `${key}-${Date.now()}`,
          row: r,
          col: c,
          anim: animStyle,
          delayMs: Math.min(110, Math.round(dist * 16)),
          scatter: {
            x: Math.round(dx === 0 ? (c % 2 === 0 ? -12 : 12) : dx),
            y: Math.round(dy === 0 ? -14 : dy),
          },
        });
      };

      for (const r of clearedRows) {
        for (let c = 0; c < GRID_SIZE; c++) pushCell(r, c);
      }
      for (const c of clearedCols) {
        for (let r = 0; r < GRID_SIZE; r++) pushCell(r, c);
      }

      setClearingTiles(clearedList);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setClearingTiles([]);
      }, 360);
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
          xPercent: Math.min(86, Math.max(14, (centerCol / GRID_SIZE) * 100)),
          yPercent: Math.min(86, Math.max(14, (centerRow / GRID_SIZE) * 100)),
        },
      ]);
      window.setTimeout(() => {
        setScorePopups((prev) => prev.filter((p) => p.id !== popupId));
      }, 800);
    },
    []
  );

  const resetVisualTransients = useCallback(() => {
    clearGameOverTimers();
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
    setSelectedSlot(null);
    setDragState(null);
    setHoverTarget(null);
    setClearingTiles([]);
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
      } else {
        soundFX.playPlace();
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
    onRoomJoined: () => {
      resetVisualTransients();
      soundFX.playPickup();
      setScreen('PLAYING');
    },
    onRoomRestarted: () => {
      resetVisualTransients();
      soundFX.playPickup();
      setScreen('PLAYING');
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
    saveSettings(next);
  }, []);

  const syncSnapshot = useCallback(() => {
    setSnapshot(engineRef.current!.getSnapshot());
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
      const piece = engine.getSnapshot().tray[slotIndex];
      if (!piece || !engine.canPlace(slotIndex, row, col)) {
        soundFX.playInvalid();
        return false;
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
          col + piece.cols / 2
        );

        if (settings.shiftColorsOnClear) {
          nextStageIdx = (colorStageIndex + 1) % THEME_STAGES.length;
          setColorStageIndex(nextStageIdx);
        }

        soundFX.playClear(result.linesCleared, result.newCombo);
      } else {
        soundFX.playPlace();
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
    if (!isHoverValid || !activePiece || !hoverTarget) return set;
    for (const off of activePiece.cells) {
      set.add(`${hoverTarget.row + off.row},${hoverTarget.col + off.col}`);
    }
    return set;
  }, [isHoverValid, activePiece, hoverTarget]);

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
    if (!isHoverValid || !activePiece || !hoverTarget) {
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
  }, [isHoverValid, activePiece, hoverTarget, displayedBoard]);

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
  const backdropStage = isBlockBlastPlayScreen ? activeStage : THEME_STAGES[0];
  const appBgStyle = { backgroundColor: backdropStage.appBg };

  const turnSecondsLeft = Math.ceil(remainingTurnMs / 1000);
  const turnProgressPct = activeRoom?.turnDurationMs
    ? Math.max(0, Math.min(100, (remainingTurnMs / activeRoom.turnDurationMs) * 100))
    : 100;

  return (
    <div
      className="relative min-h-[100dvh] text-slate-100 flex flex-col transition-colors duration-700 ease-out"
      style={appBgStyle}
    >
      <AmbientBackdrop stage={backdropStage} intense={screen === 'PLAYING'} />

      {screen === 'MENU' && (
        <MainMenu
          t={t}
          bestScore={snapshot.bestScore}
          savedSoloScore={savedSoloScore}
          materialTheme={settings.materialTheme}
          activeRoomsCount={roomClient.rooms.length}
          onStartSinglePlayer={handleStartSinglePlayer}
          onOpenMultiplayer={() => {
            roomClient.clearError();
            roomClient.refreshRooms();
            setScreen('MULTIPLAYER');
          }}
          onOpenMoreGames={() => setScreen('MORE_GAMES')}
          onOpenSettings={() => setScreen('SETTINGS')}
        />
      )}

      {screen === 'SETTINGS' && (
        <SettingsView
          t={t}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onBack={() => setScreen('MENU')}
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
          onSelectMinesweeper={() => setScreen('MINESWEEPER')}
          onSelectMathBlitz={() => setScreen('MATH_BLITZ')}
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

      {screen === 'MINESWEEPER' && (
        <MinesweeperGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
          onBack={() => setScreen('MORE_GAMES')}
        />
      )}

      {screen === 'MATH_BLITZ' && (
        <MathBlitzGame
          t={t}
          soundEnabled={settings.soundEnabled}
          onToggleSound={toggleSound}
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
        activeRoom?.gameType === 'minesweeper' && (
          <MinesweeperGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            serverOffsetMs={roomClient.serverOffsetMs}
            onSendProgress={roomClient.sendMinesweeperProgress}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {screen === 'PLAYING' &&
        isMultiplayer &&
        activeRoom?.gameType === 'math_blitz' && (
          <MathBlitzGame
            t={t}
            soundEnabled={settings.soundEnabled}
            onToggleSound={toggleSound}
            onBack={() => setScreen('MENU')}
            onlineRoom={activeRoom}
            clientId={roomClient.clientId}
            serverOffsetMs={roomClient.serverOffsetMs}
            onSendAnswer={roomClient.sendMathSubmit}
            onRestartRoom={roomClient.restartRoomMatch}
            onLeaveRoom={() => {
              roomClient.leaveRoom();
              setScreen('MENU');
            }}
          />
        )}

      {isBlockBlastPlayScreen && (
        <main className="relative z-10 h-[100dvh] sm:min-h-[100dvh] sm:h-auto w-full max-w-[460px] mx-auto px-3 sm:px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] sm:py-6 flex flex-col justify-between gap-2 sm:gap-3.5">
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
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border border-white/10 hover:bg-white/10 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                style={{ backgroundColor: activeStage.boardBg }}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap truncate flex items-baseline gap-1.5">
                <span>{t.appTitle}</span>
                <span className="text-[0.5em] font-semibold tracking-normal text-sky-400">
                  Multiplayer
                </span>
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={
                  settings.soundEnabled ? t.soundToggleMute : t.soundToggleUnmute
                }
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border border-white/10 hover:bg-white/10 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                style={{ backgroundColor: activeStage.boardBg }}
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-5 h-5" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-500" />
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
                  className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border border-white/10 hover:bg-white/10 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
                  style={{ backgroundColor: activeStage.boardBg }}
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
              )}
            </div>
          </header>

          {/* Score & Best/Team Score Strip */}
          <section
            aria-label={t.score}
            className="grid grid-cols-2 gap-2.5 shrink-0"
          >
            <div
              className="border border-white/10 rounded-2xl px-4 py-2 flex items-center justify-between transition-colors duration-700"
              style={{ backgroundColor: activeStage.boardBg }}
            >
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  {t.score}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums leading-tight">
                  {isMultiplayer ? currentPlayer?.score ?? 0 : snapshot.score}
                </div>
              </div>
              {(isMultiplayer ? activeRoom!.combo : snapshot.combo) > 1 ? (
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 font-medium">
                    {t.combo}
                  </div>
                  <div
                    className="font-display text-lg font-bold tabular-nums leading-tight"
                    style={{ color: activeStage.accentColor }}
                  >
                    x{isMultiplayer ? activeRoom!.combo : snapshot.combo}
                  </div>
                </div>
              ) : (
                <div className="text-right">
                  <div className="text-[11px] text-slate-500 font-medium">
                    {t.colorLabel}
                  </div>
                  <div className="text-xs font-semibold text-slate-300">
                    {activeStageName}
                  </div>
                </div>
              )}
            </div>

            <div
              className="border border-white/10 rounded-2xl px-4 py-2 flex items-center justify-between transition-colors duration-700"
              style={{ backgroundColor: activeStage.boardBg }}
            >
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  {isMultiplayer ? t.teamScore : t.bestScore}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-amber-400 tabular-nums leading-tight">
                  {isMultiplayer ? activeRoom!.teamScore : snapshot.bestScore}
                </div>
              </div>
              <Trophy className="w-5 h-5 text-amber-400/75 shrink-0" />
            </div>
          </section>

          {/* Multiplayer Turn + 15s Timer + Queue Strip */}
          {isMultiplayer && activeRoom && (
            <section
              aria-label={t.ranking}
              className="border border-white/10 rounded-2xl p-2.5 space-y-2 shrink-0 transition-colors duration-700"
              style={{ backgroundColor: activeStage.boardBg }}
            >
              {/* Room title + Turn status + 15s timer */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-display text-xs font-bold text-white truncate">
                    {activeRoom.name}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`text-xs font-semibold truncate ${
                      isMyTurn ? 'text-emerald-400' : 'text-slate-300'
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono-code text-sm font-extrabold tabular-nums transition-colors ${
                        !activeRoom.turnDeadline
                          ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                          : turnSecondsLeft <= 3
                          ? 'bg-rose-500/20 border-rose-400/70 text-rose-300'
                          : turnSecondsLeft <= 5
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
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
                    className="min-h-[32px] px-2.5 rounded-lg bg-black/25 hover:bg-black/40 text-[11px] font-medium text-slate-300 inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 15s Timer progress bar (always visible during active game) */}
              {!activeRoom.gameOver && (
                <div className="h-1.5 w-full rounded-full bg-black/35 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-100 ease-linear ${
                      !activeRoom.turnDeadline
                        ? 'bg-sky-400/70'
                        : turnSecondsLeft <= 3
                        ? 'bg-rose-400'
                        : turnSecondsLeft <= 5
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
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
                      className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-xs tabular-nums transition-colors ${
                        isTurn
                          ? 'bg-emerald-500/15 border-emerald-400/70 text-white'
                          : isMe
                          ? 'bg-white/10 border-white/25 text-slate-200'
                          : 'bg-black/20 border-white/5 text-slate-400'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {p.name}
                      </span>
                      <span className="font-display font-bold text-emerald-400 shrink-0">
                        {p.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 8x8 Block Blast Board */}
          <section className="relative flex-1 min-h-0 flex items-center justify-center">
            <div
              ref={boardRef}
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardClick}
              onPointerLeave={() => {
                if (!dragState) setHoverTarget(null);
              }}
              className={`relative aspect-square border border-white/12 rounded-2xl p-2 sm:p-2.5 shadow-2xl touch-none select-none transition-colors duration-700 ${
                isMultiplayer
                  ? 'w-[min(86vw,38dvh,390px)] sm:w-[min(90vw,420px)]'
                  : 'w-[min(88vw,47dvh,410px)] sm:w-[min(90vw,420px)]'
              }`}
              style={{ backgroundColor: activeStage.boardBg }}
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
                            ? {
                                backgroundColor: activeStage.cellEmptyBg,
                                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.5)',
                              }
                            : undefined
                        }
                      >
                        {cellColor !== 0 && (
                          <BlockTile
                            stage={activeStage}
                            material={settings.materialTheme}
                            highlightClear={willClear}
                            justPlaced={justPlaced}
                          />
                        )}
                        {cellColor === 0 && isGameOverFilled && (
                          <BlockTile
                            stage={activeStage}
                            material={settings.materialTheme}
                            justPlaced
                          />
                        )}
                        {cellColor === 0 &&
                          !isGameOverFilled &&
                          isGhost &&
                          activePiece && (
                            <BlockTile
                              stage={activeStage}
                              material={settings.materialTheme}
                              ghost
                              highlightClear={willClear}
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

              {/* Transient Clearing Tiles Overlay (Varied Explosions) */}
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
                        stage={activeStage}
                        material={settings.materialTheme}
                        clearing
                        clearAnim={tile.anim}
                        clearDelayMs={tile.delayMs}
                        clearScatter={tile.scatter}
                        highlightClear
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Floating Score Popups */}
              {scorePopups.map((popup) => (
                <div
                  key={popup.id}
                  className="absolute pointer-events-none z-20 text-center animate-float-score"
                  style={{
                    left: `${popup.xPercent}%`,
                    top: `${popup.yPercent}%`,
                  }}
                >
                  <div className="font-display text-2xl font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] tabular-nums">
                    {popup.text}
                  </div>
                  {popup.subtext && (
                    <div className="font-display text-xs font-bold text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      {popup.subtext}
                    </div>
                  )}
                </div>
              ))}

              {/* Game Over Overlay */}
              {displayedGameOver && gameOverPhase === 'MODAL' && (
                <div className="absolute inset-0 z-30 rounded-2xl bg-[#090E1A]/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                  <div className="text-xs font-medium text-slate-400 mb-1">
                    {t.noMovesLeft}
                  </div>
                  <h2 className="font-display text-3xl font-extrabold text-white mb-5">
                    {t.gameOver}
                  </h2>

                  <div className="w-full max-w-[260px] grid grid-cols-2 gap-3 mb-5">
                    <div className="bg-[#161F33] border border-slate-700/70 rounded-xl py-3 px-2">
                      <div className="text-[11px] text-slate-400">
                        {isMultiplayer ? t.teamScore : t.score}
                      </div>
                      <div className="font-display text-2xl font-bold text-white tabular-nums">
                        {isMultiplayer ? activeRoom!.teamScore : snapshot.score}
                      </div>
                    </div>
                    <div className="bg-[#161F33] border border-slate-700/70 rounded-xl py-3 px-2">
                      <div className="text-[11px] text-slate-400">
                        {t.clearedLines}
                      </div>
                      <div className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                        {isMultiplayer
                          ? activeRoom!.totalLinesCleared
                          : snapshot.totalLinesCleared}
                      </div>
                    </div>
                  </div>

                  {isMultiplayer && activeRoom && (
                    <div className="w-full max-w-[280px] mb-5 bg-[#161F33] border border-slate-700/70 rounded-xl p-3 text-left space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-400">
                        {activeRoom.name} · {t.ranking}
                      </div>
                      {[...activeRoom.players]
                        .sort((a, b) => b.score - a.score)
                        .map((p, idx) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs tabular-nums"
                          >
                            <span className="text-slate-200 truncate">
                              {idx + 1}. {p.name}
                            </span>
                            <span className="font-bold text-amber-400">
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
                      className="w-full max-w-[240px] min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.98] font-display text-base font-bold text-slate-950 transition-all cursor-pointer whitespace-nowrap"
                    >
                      {isMultiplayer ? t.restartForAll : t.playAgain}
                    </button>
                  ) : (
                    <div className="text-xs text-slate-400">
                      {t.waitingForHost}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Bottom Tray: 3 Blocks in Solo, 1 Block (Active or Dimmed/Locked) in Multiplayer */}
          <section
            aria-label={t.appTitle}
            className="border border-white/10 rounded-2xl px-2 py-2 sm:py-3.5 shrink-0 touch-none select-none transition-colors duration-700"
            style={{ backgroundColor: activeStage.boardBg }}
          >
            {isMultiplayer ? (
              <div className="flex flex-col items-center justify-center min-h-[96px] sm:min-h-[120px] gap-1">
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
                                ? 'bg-white/10 ring-2 ring-white/80 scale-105 cursor-grab active:cursor-grabbing'
                                : 'bg-white/5 hover:bg-white/10 ring-1 ring-emerald-400/50 cursor-grab active:cursor-grabbing'
                              : 'opacity-35 cursor-not-allowed'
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
                                  stage={activeStage}
                                  material={settings.materialTheme}
                                  dimmed={!isMyTurn || !fits}
                                />
                              </div>
                            ))}
                          </div>
                          {!isMyTurn && (
                            <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0D1321] border border-slate-700 flex items-center justify-center text-slate-300">
                              <Lock className="w-3 h-3" />
                            </div>
                          )}
                        </button>
                      );
                    })()}
                    <div
                      className={`text-[11px] font-medium ${
                        isMyTurn ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {isMyTurn ? t.yourBlockLabel : t.waitYourTurnHint}
                    </div>
                  </>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 items-center min-h-[88px] sm:min-h-[116px]">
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
                          ? 'bg-white/10 ring-2 ring-white/80 scale-105'
                          : 'hover:bg-white/5'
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
                        stage={activeStage}
                        material={settings.materialTheme}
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
    </div>
  );
}
