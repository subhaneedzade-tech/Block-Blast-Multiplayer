import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChessMove, ChessState, ChessStatus, PieceColor } from './chessEngine';
import type { RgbColor } from './colorMatchCore';
import type { BlockPiece, ColorId } from './gameCore';
import type {
  C4Color,
  CheckersColor,
  CheckersMove,
  CheckersState,
  Connect4State,
  TicTacToeState,
} from './miniGamesCore';
import type { RocketInput, RocketMatchState } from './rocketLeagueCore';

export type RoomGameType =
  | 'block_blast'
  | '2048'
  | 'chess'
  | 'memory'
  | 'color_match'
  | 'tictactoe'
  | 'connect4'
  | 'checkers'
  | 'minecraft'
  | 'rocket_league';

export interface RoomSummary {
  id: string;
  name: string;
  gameType: RoomGameType;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  isPrivate: boolean;
}

export interface RoomPlayer {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  assignedPiece: BlockPiece;
  chessColor: PieceColor | null;
}

export interface ColorMatchSubmissionView {
  playerId: string;
  locked: boolean;
  color: RgbColor | null;
  similarity: number | null;
  pointsEarned: number;
}

export interface ColorMatchRoomView {
  phase: 'WAITING' | 'SHOWING' | 'GUESSING' | 'RESULT' | 'FINISHED';
  round: number;
  maxRounds: number;
  targetColor: RgbColor | null;
  targetThreshold: number;
  phaseDeadline: number | null;
  phaseDurationMs: number;
  roundWinnerId: string | null;
  submissions: ColorMatchSubmissionView[];
}

export interface ChessRoomView {
  state: ChessState;
  status: ChessStatus;
  winner: PieceColor | 'DRAW' | null;
}

export interface TicTacToeRoomView {
  state: TicTacToeState;
  xPlayerId: string | null;
  oPlayerId: string | null;
}

export interface Connect4RoomView {
  state: Connect4State;
  redPlayerId: string | null;
  yellowPlayerId: string | null;
}

export interface CheckersRoomView {
  state: CheckersState;
  whitePlayerId: string | null;
  blackPlayerId: string | null;
  winner: CheckersColor | null;
}

export interface MemoryOnlineRoomView {
  phase: 'WAITING' | 'PLAYING' | 'FINISHED';
  totalCards: number;
  totalPairs: number;
  revealedSymbols: (string | null)[]; // null while face down so clients cannot peek
  flippedIndices: number[];
  matchedIndices: number[];
  turnPlayerId: string | null;
  locked: boolean;
}

export interface MinecraftEditItem {
  x: number;
  y: number;
  z: number;
  blockId: number;
}

export interface MinecraftPeerPos {
  clientId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface MinecraftRoomView {
  seed: number;
  edits: MinecraftEditItem[];
}

export interface RocketLeagueRoomView {
  p1Id: string | null;
  p2Id: string | null;
  match: RocketMatchState;
}

export interface Game2048ProgressItem {
  playerId: string;
  score: number;
  maxTile: number;
  gameOver: boolean;
}

export interface Game2048RoomView {
  phase: 'WAITING' | 'PLAYING' | 'FINISHED';
  seed: number;
  deadline: number | null;
  durationMs: number;
  progress: Game2048ProgressItem[];
}

export interface RoomDetail {
  id: string;
  name: string;
  gameType: RoomGameType;
  maxPlayers: number;
  isPrivate: boolean;
  board: ColorId[][];
  players: RoomPlayer[];
  turnPlayerId: string | null;
  turnDeadline: number | null;
  turnDurationMs: number;
  teamScore: number;
  combo: number;
  totalLinesCleared: number;
  colorStageIndex: number;
  gameOver: boolean;
  chess: ChessRoomView | null;
  colorMatch: ColorMatchRoomView | null;
  tictactoe: TicTacToeRoomView | null;
  connect4: Connect4RoomView | null;
  checkers: CheckersRoomView | null;
  memoryOnline: MemoryOnlineRoomView | null;
  minecraft: MinecraftRoomView | null;
  rocketLeague: RocketLeagueRoomView | null;
  game2048: Game2048RoomView | null;
}

export interface RoomMoveEvent {
  playerId: string;
  playerName: string;
  autoPlaced: boolean;
  centerRow: number;
  centerCol: number;
  placedCells: { row: number; col: number }[];
  clearedRows: number[];
  clearedCols: number[];
  pointsEarned: number;
  newCombo: number;
}

export interface RemoteHoverState {
  playerId: string;
  row: number;
  col: number;
}

interface UseRoomClientOptions {
  onRoomJoined: (room: RoomDetail) => void;
  onRoomRestarted: (room: RoomDetail) => void;
  onRoomPlaced: (move: RoomMoveEvent, room: RoomDetail) => void;
  onChessMoved?: (move: ChessMove, room: RoomDetail) => void;
  onRoomState: (room: RoomDetail) => void;
}

function resolveWebSocketUrl(): string {
  const configured = import.meta.env.VITE_SERVER_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'wss:') {
        return `wss://${parsed.host}/ws`;
      }
      if (parsed.protocol === 'http:' || parsed.protocol === 'ws:') {
        return `ws://${parsed.host}/ws`;
      }
    } catch {
      // Ignore malformed VITE_SERVER_URL and fall back to current origin
    }
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function useRoomClient({
  onRoomJoined,
  onRoomRestarted,
  onRoomPlaced,
  onChessMoved,
  onRoomState,
}: UseRoomClientOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);
  const callbacksRef = useRef({
    onRoomJoined,
    onRoomRestarted,
    onRoomPlaced,
    onChessMoved,
    onRoomState,
  });
  callbacksRef.current = {
    onRoomJoined,
    onRoomRestarted,
    onRoomPlaced,
    onChessMoved,
    onRoomState,
  };

  const [connected, setConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomDetail | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [remoteHover, setRemoteHover] = useState<RemoteHoverState | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mcListenersRef = useRef<
    Set<{
      onEdited: (edits: MinecraftEditItem[], actorId: string) => void;
      onPeerPos: (peer: MinecraftPeerPos) => void;
    }>
  >(new Set());

  const connect = useCallback(() => {
    if (typeof window === 'undefined' || unmountedRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setConnected(false);
      return;
    }
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(resolveWebSocketUrl());
    } catch {
      setConnected(false);
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setErrorCode(null);
      setErrorMessage(null);
      ws.send(JSON.stringify({ type: 'room:list' }));
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data as string) as Record<string, unknown>;
      } catch {
        return;
      }

      if (typeof msg.serverNow === 'number') {
        setServerOffsetMs(msg.serverNow - Date.now());
      }

      switch (msg.type) {
        case 'session:init':
          if (typeof msg.clientId === 'string') {
            setClientId(msg.clientId);
          }
          break;
        case 'room:list':
          if (Array.isArray(msg.rooms)) {
            setRooms(msg.rooms as RoomSummary[]);
          }
          break;
        case 'room:joined': {
          const room = msg.room as RoomDetail | undefined;
          if (room) {
            setCurrentRoom(room);
            setRemoteHover(null);
            setErrorCode(null);
            setErrorMessage(null);
            callbacksRef.current.onRoomJoined(room);
          }
          break;
        }
        case 'room:restarted': {
          const room = msg.room as RoomDetail | undefined;
          if (room) {
            setCurrentRoom(room);
            setRemoteHover(null);
            setErrorCode(null);
            setErrorMessage(null);
            callbacksRef.current.onRoomRestarted(room);
          }
          break;
        }
        case 'room:placed': {
          const room = msg.room as RoomDetail | undefined;
          const move = msg.move as RoomMoveEvent | undefined;
          if (room && move) {
            setCurrentRoom(room);
            setRemoteHover(null);
            callbacksRef.current.onRoomPlaced(move, room);
          }
          break;
        }
        case 'room:hover': {
          if (
            typeof msg.playerId === 'string' &&
            typeof msg.row === 'number' &&
            typeof msg.col === 'number'
          ) {
            setRemoteHover({
              playerId: msg.playerId,
              row: msg.row,
              col: msg.col,
            });
          } else {
            setRemoteHover(null);
          }
          break;
        }
        case 'chess:moved': {
          const room = msg.room as RoomDetail | undefined;
          const move = msg.move as ChessMove | undefined;
          if (room && move) {
            setCurrentRoom(room);
            callbacksRef.current.onChessMoved?.(move, room);
          }
          break;
        }
        case 'room:state': {
          const room = msg.room as RoomDetail | undefined;
          if (room) {
            setCurrentRoom(room);
            setRemoteHover((prev) =>
              prev && prev.playerId === room.turnPlayerId && !room.gameOver
                ? prev
                : null
            );
            callbacksRef.current.onRoomState(room);
          }
          break;
        }
        case 'mc:edited': {
          const edits = Array.isArray(msg.edits) ? (msg.edits as MinecraftEditItem[]) : [];
          const actorId = typeof msg.actorId === 'string' ? msg.actorId : '';
          const actorScore = typeof msg.actorScore === 'number' ? msg.actorScore : null;
          if (actorId && actorScore !== null) {
            setCurrentRoom((prev) =>
              prev
                ? {
                    ...prev,
                    players: prev.players.map((p) =>
                      p.id === actorId ? { ...p, score: actorScore } : p
                    ),
                  }
                : prev
            );
          }
          for (const listener of mcListenersRef.current) {
            listener.onEdited(edits, actorId);
          }
          break;
        }
        case 'mc:peer_pos': {
          if (
            typeof msg.clientId === 'string' &&
            typeof msg.x === 'number' &&
            typeof msg.y === 'number' &&
            typeof msg.z === 'number' &&
            typeof msg.yaw === 'number' &&
            typeof msg.pitch === 'number'
          ) {
            const peer: MinecraftPeerPos = {
              clientId: msg.clientId,
              x: msg.x,
              y: msg.y,
              z: msg.z,
              yaw: msg.yaw,
              pitch: msg.pitch,
            };
            for (const listener of mcListenersRef.current) {
              listener.onPeerPos(peer);
            }
          }
          break;
        }
        case 'room:left':
          setCurrentRoom(null);
          setRemoteHover(null);
          break;
        case 'room:error':
          setErrorCode(typeof msg.code === 'string' ? msg.code : null);
          if (typeof msg.message === 'string') {
            setErrorMessage(msg.message);
          }
          break;
        default:
          break;
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (
        !unmountedRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        reconnectTimerRef.current = window.setTimeout(connect, 2200);
      }
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // ignore offline close errors
      }
    };
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    connect();

    const handleOnline = () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      connect();
    };

    const handleOffline = () => {
      setConnected(false);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unmountedRef.current = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [connect]);

  const sendPayload = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const clearError = useCallback(() => {
    setErrorCode(null);
    setErrorMessage(null);
  }, []);

  const refreshRooms = useCallback(() => {
    sendPayload({ type: 'room:list' });
  }, [sendPayload]);

  const createRoom = useCallback(
    (
      roomName: string,
      playerName: string,
      gameType: RoomGameType = 'block_blast',
      isPrivate = false,
      passcode = ''
    ) => {
      setErrorCode(null);
      setErrorMessage(null);
      return sendPayload({
        type: 'room:create',
        roomName,
        playerName,
        gameType,
        isPrivate,
        passcode,
      });
    },
    [sendPayload]
  );

  const joinRoom = useCallback(
    (roomId: string, playerName: string, passcode = '') => {
      setErrorCode(null);
      setErrorMessage(null);
      return sendPayload({
        type: 'room:join',
        roomId,
        playerName,
        passcode,
      });
    },
    [sendPayload]
  );

  const placePieceInRoom = useCallback(
    (row: number, col: number) => {
      return sendPayload({ type: 'room:place', row, col });
    },
    [sendPayload]
  );

  const sendHoverInRoom = useCallback(
    (row: number | null, col: number | null) => {
      return sendPayload({ type: 'room:hover', row, col });
    },
    [sendPayload]
  );

  const sendChessMove = useCallback(
    (move: ChessMove) => {
      return sendPayload({
        type: 'chess:move',
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
    },
    [sendPayload]
  );

  const sendColorDraft = useCallback(
    (color: RgbColor) => {
      return sendPayload({ type: 'color:draft', color });
    },
    [sendPayload]
  );

  const sendColorSubmit = useCallback(
    (color: RgbColor) => {
      return sendPayload({ type: 'color:submit', color });
    },
    [sendPayload]
  );

  const sendTicTacToeMove = useCallback(
    (index: number) => {
      return sendPayload({ type: 'ttt:move', index });
    },
    [sendPayload]
  );

  const sendConnect4Move = useCallback(
    (col: number) => {
      return sendPayload({ type: 'c4:move', col });
    },
    [sendPayload]
  );

  const sendCheckersMove = useCallback(
    (move: CheckersMove) => {
      return sendPayload({
        type: 'checkers:move',
        from: move.from,
        to: move.to,
      });
    },
    [sendPayload]
  );

  const sendMemoryFlip = useCallback(
    (index: number) => {
      return sendPayload({ type: 'memory:flip', index });
    },
    [sendPayload]
  );

  const sendMinecraftEdit = useCallback(
    (x: number, y: number, z: number, blockId: number) => {
      return sendPayload({ type: 'mc:edit', x, y, z, blockId });
    },
    [sendPayload]
  );

  const sendMinecraftPos = useCallback(
    (x: number, y: number, z: number, yaw: number, pitch: number) => {
      return sendPayload({ type: 'mc:pos', x, y, z, yaw, pitch });
    },
    [sendPayload]
  );

  const subscribeMinecraftEvents = useCallback(
    (handlers: {
      onEdited: (edits: MinecraftEditItem[], actorId: string) => void;
      onPeerPos: (peer: MinecraftPeerPos) => void;
    }) => {
      mcListenersRef.current.add(handlers);
      return () => {
        mcListenersRef.current.delete(handlers);
      };
    },
    []
  );

  const sendRocketInput = useCallback(
    (input: RocketInput) => {
      return sendPayload({
        type: 'rocket:input',
        moveX: input.moveX,
        moveY: input.moveY,
        boost: input.boost,
      });
    },
    [sendPayload]
  );

  const send2048Progress = useCallback(
    (score: number, maxTile: number, gameOver: boolean) => {
      return sendPayload({ type: 'g2048:progress', score, maxTile, gameOver });
    },
    [sendPayload]
  );

  const leaveRoom = useCallback(() => {
    sendPayload({ type: 'room:leave' });
    setCurrentRoom(null);
    setRemoteHover(null);
  }, [sendPayload]);

  const restartRoomMatch = useCallback(() => {
    sendPayload({ type: 'room:restart' });
  }, [sendPayload]);

  return {
    connected,
    clientId,
    rooms,
    currentRoom,
    serverOffsetMs,
    remoteHover,
    errorCode,
    errorMessage,
    clearError,
    refreshRooms,
    createRoom,
    joinRoom,
    placePieceInRoom,
    sendHoverInRoom,
    sendChessMove,
    sendColorDraft,
    sendColorSubmit,
    sendTicTacToeMove,
    sendConnect4Move,
    sendCheckersMove,
    sendMemoryFlip,
    sendMinecraftEdit,
    sendMinecraftPos,
    subscribeMinecraftEvents,
    sendRocketInput,
    send2048Progress,
    leaveRoom,
    restartRoomMatch,
  };
}

export type { C4Color, CheckersColor };

