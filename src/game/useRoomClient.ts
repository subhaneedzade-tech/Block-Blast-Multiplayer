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
import type {
  RocketCompactFrame,
  RocketInput,
  RocketMatchState,
} from './rocketLeagueCore';
import type { RaftCompactFrame, RaftDuelState } from './raftDuelCore';
import type {
  MonopolyBuildingType,
  MonopolyMarketTier,
  MonopolyMapId,
  MonopolyPerkId,
  MonopolyState,
  MonopolyTokenId,
} from './monopolyCore';

export type RoomGameType =
  | 'block_blast'
  | '2048'
  | 'chess'
  | 'memory'
  | 'color_match'
  | 'tictactoe'
  | 'connect4'
  | 'checkers'
  | 'rocket_league'
  | 'raft_duel'
  | 'monopoly';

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
  tPlayerId: string | null;
}

export interface Connect4RoomView {
  state: Connect4State;
  redPlayerId: string | null;
  yellowPlayerId: string | null;
  greenPlayerId: string | null;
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

export interface RocketLeagueRoomView {
  p1Id: string | null;
  p2Id: string | null;
  match: RocketMatchState;
}

export interface RaftDuelRoomView {
  p1Id: string | null;
  p2Id: string | null;
  state: RaftDuelState;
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
  rocketLeague: RocketLeagueRoomView | null;
  game2048: Game2048RoomView | null;
  raftDuel: RaftDuelRoomView | null;
  monopoly: MonopolyState | null;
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

export interface FriendPresence {
  uid: string;
  gameType: RoomGameType | null;
  roomId: string | null;
  playerCount: number;
  maxPlayers: number;
}

export interface IncomingGroupInvite {
  requestId: string;
  kind: 'invite' | 'join_request';
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  fromAvatarId: string;
  fromAvatarColor: string;
  gameType: RoomGameType;
  roomId: string | null;
  createdAt: number;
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
  const serverOffsetRef = useRef(0);
  const rocketFrameListenersRef = useRef<
    Set<(frame: RocketCompactFrame) => void>
  >(new Set());
  const raftFrameListenersRef = useRef<
    Set<(frame: RaftCompactFrame) => void>
  >(new Set());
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
  const [onlineFriends, setOnlineFriends] = useState<Record<string, FriendPresence>>({});
  const [incomingInvites, setIncomingInvites] = useState<IncomingGroupInvite[]>([]);
  const [outgoingInviteTargetUid, setOutgoingInviteTargetUid] = useState<string | null>(null);
  const [inviteDeclinedTick, setInviteDeclinedTick] = useState<number>(0);
  const [kickedTick, setKickedTick] = useState<number>(0);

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

      if (msg.type === 'rocket:frame') {
        const frame = msg.frame as RocketCompactFrame | undefined;
        if (frame) {
          for (const listener of rocketFrameListenersRef.current) {
            listener(frame);
          }
        }
        return;
      }

      if (msg.type === 'raft:frame') {
        const frame = msg.frame as RaftCompactFrame | undefined;
        if (frame) {
          for (const listener of raftFrameListenersRef.current) {
            listener(frame);
          }
        }
        return;
      }

      if (typeof msg.serverNow === 'number') {
        const nextOffset = msg.serverNow - Date.now();
        if (Math.abs(nextOffset - serverOffsetRef.current) > 80) {
          serverOffsetRef.current = nextOffset;
          setServerOffsetMs(nextOffset);
        }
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
            setOutgoingInviteTargetUid(null);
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
        case 'room:kicked':
          setCurrentRoom(null);
          setRemoteHover(null);
          setErrorCode('ROOM_KICKED');
          setErrorMessage('Otaq sahibi sizi otaqdan çıxardı.');
          setKickedTick(Date.now());
          break;
        case 'room:error':
          setErrorCode(typeof msg.code === 'string' ? msg.code : null);
          if (typeof msg.message === 'string') {
            setErrorMessage(msg.message);
          }
          break;
        case 'presence:friends': {
          if (Array.isArray(msg.friends)) {
            const nextMap: Record<string, FriendPresence> = {};
            for (const entry of msg.friends as FriendPresence[]) {
              if (entry && typeof entry.uid === 'string') {
                nextMap[entry.uid] = entry;
              }
            }
            setOnlineFriends(nextMap);
          }
          break;
        }
        case 'group:invite_received': {
          const invite = msg.invite as IncomingGroupInvite | undefined;
          if (invite && typeof invite.requestId === 'string') {
            setIncomingInvites((prev) => {
              const filtered = prev.filter(
                (i) => i.requestId !== invite.requestId && i.fromUid !== invite.fromUid
              );
              return [invite, ...filtered].slice(0, 5);
            });
          }
          break;
        }
        case 'group:invite_sent': {
          if (typeof msg.targetUid === 'string') {
            setOutgoingInviteTargetUid(msg.targetUid);
          }
          break;
        }
        case 'group:invite_declined': {
          setOutgoingInviteTargetUid(null);
          setInviteDeclinedTick(Date.now());
          break;
        }
        case 'group:invite_expired': {
          if (typeof msg.requestId === 'string') {
            const expiredId = msg.requestId;
            setIncomingInvites((prev) => prev.filter((i) => i.requestId !== expiredId));
          }
          setOutgoingInviteTargetUid(null);
          break;
        }
        default:
          break;
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setOnlineFriends({});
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
      passcode = '',
      extra?: { startingCash?: number; maxPlayers?: number; mapId?: MonopolyMapId }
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
        ...(extra ?? {}),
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

  const sendRaftCast = useCallback(
    (x: number, y: number) => {
      return sendPayload({ type: 'raft:cast', x, y });
    },
    [sendPayload]
  );

  const sendRaftUse = useCallback(
    (slot: number) => {
      return sendPayload({ type: 'raft:use', slot });
    },
    [sendPayload]
  );

  const sendMonopolySettings = useCallback(
    (payload: { startingCash?: number; maxPlayers?: number; mapId?: MonopolyMapId }) => {
      return sendPayload({ type: 'monopoly:settings', ...payload });
    },
    [sendPayload]
  );

  const sendMonopolyCustomize = useCallback(
    (payload: { color?: string; token?: MonopolyTokenId }) => {
      return sendPayload({ type: 'monopoly:customize', ...payload });
    },
    [sendPayload]
  );

  const sendMonopolyKick = useCallback(
    (targetId: string) => {
      return sendPayload({ type: 'monopoly:kick', targetId });
    },
    [sendPayload]
  );

  const sendMonopolyStart = useCallback(() => {
    return sendPayload({ type: 'monopoly:start' });
  }, [sendPayload]);

  const sendMonopolyRoll = useCallback(() => {
    return sendPayload({ type: 'monopoly:roll' });
  }, [sendPayload]);

  const sendMonopolySelectType = useCallback(
    (buildingType: MonopolyBuildingType) => {
      return sendPayload({ type: 'monopoly:select_type', buildingType });
    },
    [sendPayload]
  );

  const sendMonopolyTogglePerk = useCallback(
    (perkId: MonopolyPerkId) => {
      return sendPayload({ type: 'monopoly:toggle_perk', perkId });
    },
    [sendPayload]
  );

  const sendMonopolyConfirmBuild = useCallback(() => {
    return sendPayload({ type: 'monopoly:confirm_build' });
  }, [sendPayload]);

  const sendMonopolySkipBuild = useCallback(() => {
    return sendPayload({ type: 'monopoly:skip_build' });
  }, [sendPayload]);

  const sendMonopolyBuyMarket = useCallback(
    (marketTier: MonopolyMarketTier) => {
      return sendPayload({ type: 'monopoly:buy_market', tier: marketTier });
    },
    [sendPayload]
  );

  const sendMonopolySkipMarket = useCallback(() => {
    return sendPayload({ type: 'monopoly:skip_market' });
  }, [sendPayload]);

  const sendMonopolyBuyJumper = useCallback(
    (direction: 1 | -1, steps: number) => {
      return sendPayload({ type: 'monopoly:buy_jumper', direction, steps });
    },
    [sendPayload]
  );

  const sendMonopolyBuyTeleport = useCallback(() => {
    return sendPayload({ type: 'monopoly:buy_teleport' });
  }, [sendPayload]);

  const sendMonopolyExecuteTeleport = useCallback(
    (tileIndex: number) => {
      return sendPayload({ type: 'monopoly:execute_teleport', tileIndex });
    },
    [sendPayload]
  );

  const sendMonopolyBuyTrap = useCallback(() => {
    return sendPayload({ type: 'monopoly:buy_trap' });
  }, [sendPayload]);

  const sendMonopolyPlaceTrap = useCallback(
    (tileIndex: number) => {
      return sendPayload({ type: 'monopoly:place_trap', tileIndex });
    },
    [sendPayload]
  );

  const sendMonopolySkipMarketShop = useCallback(() => {
    return sendPayload({ type: 'monopoly:skip_market_shop' });
  }, [sendPayload]);

  const sendMonopolySwapPlayer = useCallback(
    (targetPlayerId: string) => {
      return sendPayload({ type: 'monopoly:swap_player', targetPlayerId });
    },
    [sendPayload]
  );

  const sendMonopolySkipSwap = useCallback(() => {
    return sendPayload({ type: 'monopoly:skip_swap' });
  }, [sendPayload]);

  const sendMonopolyRivalChoice = useCallback(
    (choice: 'stay' | 'buyout') => {
      return sendPayload({ type: 'monopoly:rival_choice', choice });
    },
    [sendPayload]
  );

  const sendMonopolyPayJail = useCallback(() => {
    return sendPayload({ type: 'monopoly:pay_jail' });
  }, [sendPayload]);

  const sendMonopolyEndTurn = useCallback(() => {
    return sendPayload({ type: 'monopoly:end_turn' });
  }, [sendPayload]);

  const leaveRoom = useCallback(() => {
    sendPayload({ type: 'room:leave' });
    setCurrentRoom(null);
    setRemoteHover(null);
  }, [sendPayload]);

  const restartRoomMatch = useCallback(() => {
    sendPayload({ type: 'room:restart' });
  }, [sendPayload]);

  const subscribeRocketFrame = useCallback(
    (listener: (frame: RocketCompactFrame) => void) => {
      rocketFrameListenersRef.current.add(listener);
      return () => {
        rocketFrameListenersRef.current.delete(listener);
      };
    },
    []
  );

  const subscribeRaftFrame = useCallback(
    (listener: (frame: RaftCompactFrame) => void) => {
      raftFrameListenersRef.current.add(listener);
      return () => {
        raftFrameListenersRef.current.delete(listener);
      };
    },
    []
  );

  const syncPresence = useCallback(
    (payload: {
      uid: string;
      username: string;
      displayName: string;
      avatarId: string;
      avatarColor: string;
      friendUids: string[];
      gameType: RoomGameType | null;
      roomId: string | null;
    }) => {
      return sendPayload({ type: 'presence:sync', ...payload });
    },
    [sendPayload]
  );

  const sendGroupInvite = useCallback(
    (payload: {
      targetUid: string;
      gameType: RoomGameType;
      roomId: string | null;
      kind: 'invite' | 'join_request';
    }) => {
      setOutgoingInviteTargetUid(payload.targetUid);
      return sendPayload({ type: 'group:invite', ...payload });
    },
    [sendPayload]
  );

  const respondGroupInvite = useCallback(
    (requestId: string, accept: boolean) => {
      setIncomingInvites((prev) => prev.filter((i) => i.requestId !== requestId));
      return sendPayload({ type: 'group:respond', requestId, accept });
    },
    [sendPayload]
  );

  const clearOutgoingInvite = useCallback(() => {
    setOutgoingInviteTargetUid(null);
  }, []);

  return {
    connected,
    clientId,
    rooms,
    currentRoom,
    serverOffsetMs,
    remoteHover,
    errorCode,
    errorMessage,
    onlineFriends,
    incomingInvites,
    outgoingInviteTargetUid,
    inviteDeclinedTick,
    kickedTick,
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
    sendRocketInput,
    send2048Progress,
    sendRaftCast,
    sendRaftUse,
    sendMonopolySettings,
    sendMonopolyCustomize,
    sendMonopolyKick,
    sendMonopolyStart,
    sendMonopolyRoll,
    sendMonopolySelectType,
    sendMonopolyTogglePerk,
    sendMonopolyConfirmBuild,
    sendMonopolySkipBuild,
    sendMonopolyBuyMarket,
    sendMonopolySkipMarket,
    sendMonopolyBuyJumper,
    sendMonopolyBuyTeleport,
    sendMonopolyExecuteTeleport,
    sendMonopolyBuyTrap,
    sendMonopolyPlaceTrap,
    sendMonopolySkipMarketShop,
    sendMonopolySwapPlayer,
    sendMonopolySkipSwap,
    sendMonopolyRivalChoice,
    sendMonopolyPayJail,
    sendMonopolyEndTurn,
    leaveRoom,
    restartRoomMatch,
    subscribeRocketFrame,
    subscribeRaftFrame,
    syncPresence,
    sendGroupInvite,
    respondGroupInvite,
    clearOutgoingInvite,
  };
}

export type { C4Color, CheckersColor };

