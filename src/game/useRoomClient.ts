import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChessMove, ChessState, ChessStatus, PieceColor } from './chessEngine';
import type { RgbColor } from './colorMatchCore';
import type { BlockPiece, ColorId } from './gameCore';

export type RoomGameType = 'block_blast' | 'chess' | 'color_match';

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

  const connect = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const ws = new WebSocket(resolveWebSocketUrl());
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
      }
      reconnectTimerRef.current = window.setTimeout(connect, 1800);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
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
    leaveRoom,
    restartRoomMatch,
  };
}
