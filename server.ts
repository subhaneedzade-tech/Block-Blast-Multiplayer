import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  type ChessMove,
  type ChessState,
  type ChessStatus,
  type PieceColor,
  applyChessMove,
  createInitialChessState,
  evaluateChessStatus,
  getAllLegalMoves,
} from './src/game/chessEngine.js';
import {
  type RgbColor,
  computeColorSimilarity,
  generateRandomTargetColor,
  generateRandomTargetThreshold,
  sanitizeRgbColor,
} from './src/game/colorMatchCore.js';
import {
  type BlockPiece,
  type ColorId,
  GRID_SIZE,
  canPieceFitBoard,
  canPlacePieceOnBoard,
  createEmptyBoard,
  findFirstValidPlacement,
  generatePlayablePieceForBoard,
} from './src/game/gameCore.js';
import {
  type C4Color,
  type CheckersColor,
  type CheckersMove,
  type CheckersState,
  type Connect4State,
  type TicTacToeState,
  type TttPlayerMark,
  applyCheckersMove,
  applyConnect4Move,
  applyTicTacToeMove,
  createCheckersState,
  createConnect4State,
  createShuffledMemoryDeck,
  createTicTacToeState,
  expandTicTacToeTo4x4,
} from './src/game/miniGamesCore.js';
import {
  EMPTY_ROCKET_INPUT,
  type RocketInput,
  type RocketMatchState,
  createRocketMatchState,
  encodeRocketFrame,
  sanitizeRocketInput,
  stepRocketMatch,
} from './src/game/rocketLeagueCore.js';

import {
  type RaftDuelState,
  castRaftLine,
  createRaftDuelState,
  encodeRaftFrame,
  stepRaftDuel,
  useRaftInventorySlot,
} from './src/game/raftDuelCore.js';

import {
  type MonopolyBuildingType,
  type MonopolyMapId,
  type MonopolyMarketTier,
  type MonopolyPerkId,
  type MonopolyState,
  MONOPOLY_COLORS,
  MONOPOLY_TOKENS,
  buyMonopolyJumper,
  buyMonopolyMarket,
  buyMonopolyTeleport,
  buyMonopolyTrap,
  confirmMonopolyBuild,
  createMonopolyState,
  endMonopolyTurn,
  executeMonopolyTeleport,
  payMonopolyJailFine,
  placeMonopolyTrap,
  resolveMonopolyRivalChoice,
  resolveMonopolySwap,
  rollMonopolyDice,
  sanitizeMaxPlayers,
  sanitizeMonopolyColor,
  sanitizeMonopolyMap,
  sanitizeMonopolyToken,
  sanitizeStartingCash,
  selectMonopolyBuildingType,
  skipMonopolyBuild,
  skipMonopolyMarket,
  skipMonopolyMarketShop,
  skipMonopolySwap,
  toggleMonopolyBuildingPerk,
} from './src/game/monopolyCore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const BLOCK_BLAST_TURN_MS = 15_000;
const COLOR_SHOW_MS = 3_000;
const COLOR_GUESS_MS = 15_000;
const COLOR_RESULT_MS = 5_000;
const COLOR_MAX_ROUNDS = 5;
const COLOR_STAGE_COUNT = 7;
const G2048_RACE_MS = 90_000;
const ROCKET_TICK_MS = 33;
const ROCKET_BROADCAST_MS = 48;
const RAFT_TICK_MS = 45;
const RAFT_BROADCAST_MS = 70;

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

interface PlayerState {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  assignedPiece: BlockPiece;
  chessColor: PieceColor | null;
}

interface BlockBlastRoomState {
  board: ColorId[][];
  turnIndex: number;
  turnDeadline: number | null;
  turnTimer: NodeJS.Timeout | null;
  teamScore: number;
  combo: number;
  movesSinceLastClear: number;
  totalLinesCleared: number;
  colorStageIndex: number;
  gameOver: boolean;
}

interface ChessRoomState {
  state: ChessState;
  status: ChessStatus;
  winner: PieceColor | 'DRAW' | null;
}

type ColorMatchPhase = 'WAITING' | 'SHOWING' | 'GUESSING' | 'RESULT' | 'FINISHED';

interface ColorSubmission {
  color: RgbColor;
  locked: boolean;
  similarity: number | null;
  pointsEarned: number;
}

interface ColorMatchRoomState {
  phase: ColorMatchPhase;
  round: number;
  maxRounds: number;
  targetColor: RgbColor | null;
  targetThreshold: number;
  phaseDeadline: number | null;
  phaseDurationMs: number;
  phaseTimer: NodeJS.Timeout | null;
  submissions: Map<string, ColorSubmission>;
  roundWinnerId: string | null;
}

interface TicTacToeRoomState {
  state: TicTacToeState;
  xPlayerId: string | null;
  oPlayerId: string | null;
  tPlayerId: string | null;
}

interface Connect4RoomState {
  state: Connect4State;
  redPlayerId: string | null;
  yellowPlayerId: string | null;
  greenPlayerId: string | null;
}

interface CheckersRoomState {
  state: CheckersState;
  whitePlayerId: string | null;
  blackPlayerId: string | null;
}

interface MemoryOnlineRoomState {
  phase: 'WAITING' | 'PLAYING' | 'FINISHED';
  deck: string[];
  flippedIndices: number[];
  matchedIndices: number[];
  turnIndex: number;
  locked: boolean;
  flipTimer: NodeJS.Timeout | null;
}

interface RocketLeagueRoomState {
  match: RocketMatchState;
  p1Id: string | null;
  p2Id: string | null;
  inputs: Map<string, RocketInput>;
  tickTimer: NodeJS.Timeout | null;
  lastTickAt: number;
  lastBroadcastAt: number;
  frameSeq: number;
}

interface Game2048Progress {
  score: number;
  maxTile: number;
  gameOver: boolean;
}

interface Game2048RoomState {
  phase: 'WAITING' | 'PLAYING' | 'FINISHED';
  seed: number;
  deadline: number | null;
  raceTimer: NodeJS.Timeout | null;
  progress: Map<string, Game2048Progress>;
}

interface RaftDuelRoomState {
  state: RaftDuelState;
  p1Id: string | null;
  p2Id: string | null;
  tickTimer: NodeJS.Timeout | null;
  lastTickAt: number;
  lastBroadcastAt: number;
}

interface Room {
  id: string;
  name: string;
  gameType: RoomGameType;
  maxPlayers: number;
  createdAt: number;
  isPrivate: boolean;
  passcodeSalt: string | null;
  passcodeHash: string | null;
  playerOrder: string[];
  players: Map<string, PlayerState>;
  blockBlast: BlockBlastRoomState | null;
  chess: ChessRoomState | null;
  colorMatch: ColorMatchRoomState | null;
  tictactoe: TicTacToeRoomState | null;
  connect4: Connect4RoomState | null;
  checkers: CheckersRoomState | null;
  memoryOnline: MemoryOnlineRoomState | null;
  rocketLeague: RocketLeagueRoomState | null;
  game2048: Game2048RoomState | null;
  raftDuel: RaftDuelRoomState | null;
  monopoly: MonopolyState | null;
}

interface ClientMeta {
  clientId: string;
  roomId: string | null;
}

interface UserPresenceEntry {
  uid: string;
  clientId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  friendUids: Set<string>;
  gameType: RoomGameType | null;
  roomId: string | null;
}

interface PendingGroupInvite {
  requestId: string;
  kind: 'invite' | 'join_request';
  fromUid: string;
  fromClientId: string;
  fromUsername: string;
  fromDisplayName: string;
  fromAvatarId: string;
  fromAvatarColor: string;
  targetUid: string;
  targetClientId: string;
  gameType: RoomGameType;
  roomId: string | null;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const clientSockets = new Map<string, WebSocket>();
const socketMeta = new WeakMap<WebSocket, ClientMeta>();
const uidToPresence = new Map<string, UserPresenceEntry>();
const clientIdToUid = new Map<string, string>();
const pendingGroupInvites = new Map<string, PendingGroupInvite>();

function sanitizeText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizePasscode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]/g, '').trim().slice(0, 16);
}

const VALID_GAME_TYPES: ReadonlySet<string> = new Set([
  'block_blast',
  '2048',
  'chess',
  'memory',
  'color_match',
  'tictactoe',
  'connect4',
  'checkers',
  'rocket_league',
  'raft_duel',
  'monopoly',
]);

function sanitizeGameType(raw: unknown): RoomGameType {
  if (typeof raw === 'string' && VALID_GAME_TYPES.has(raw)) {
    return raw as RoomGameType;
  }
  return 'block_blast';
}

function getMaxPlayersForGame(gameType: RoomGameType): number {
  if (
    gameType === 'chess' ||
    gameType === 'tictactoe' ||
    gameType === 'connect4' ||
    gameType === 'checkers' ||
    gameType === 'rocket_league' ||
    gameType === 'raft_duel'
  ) {
    return 3;
  }
  return 4;
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

function verifyPasscode(room: Room, candidate: string): boolean {
  if (!room.isPrivate) return true;
  if (!room.passcodeSalt || !room.passcodeHash || !candidate) return false;
  const candidateBuf = Buffer.from(
    hashPasscode(candidate, room.passcodeSalt),
    'hex'
  );
  const storedBuf = Buffer.from(room.passcodeHash, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function isRoomGameOver(room: Room): boolean {
  if (room.gameType === 'block_blast' && room.blockBlast) {
    return room.blockBlast.gameOver;
  }
  if (room.gameType === 'chess' && room.chess) {
    return (
      room.chess.status === 'CHECKMATE' ||
      room.chess.status === 'STALEMATE' ||
      room.chess.status === 'DRAW'
    );
  }
  if (room.gameType === 'color_match' && room.colorMatch) {
    return room.colorMatch.phase === 'FINISHED';
  }
  if (room.gameType === 'tictactoe' && room.tictactoe) {
    return room.tictactoe.state.winner !== null;
  }
  if (room.gameType === 'connect4' && room.connect4) {
    return room.connect4.state.winner !== null;
  }
  if (room.gameType === 'checkers' && room.checkers) {
    return room.checkers.state.winner !== null;
  }
  if (room.gameType === 'memory' && room.memoryOnline) {
    return room.memoryOnline.phase === 'FINISHED';
  }
  if (room.gameType === 'rocket_league' && room.rocketLeague) {
    return room.rocketLeague.match.phase === 'FINISHED';
  }
  if (room.gameType === '2048' && room.game2048) {
    return room.game2048.phase === 'FINISHED';
  }
  if (room.gameType === 'raft_duel' && room.raftDuel) {
    return room.raftDuel.state.phase === 'FINISHED';
  }
  if (room.gameType === 'monopoly' && room.monopoly) {
    return room.monopoly.phase === 'FINISHED';
  }
  return false;
}

function serializeRoomSummary(room: Room) {
  const host = Array.from(room.players.values()).find((p) => p.isHost);
  const status =
    room.gameType === 'monopoly' && room.monopoly?.phase === 'LOBBY'
      ? ('LOBBY' as const)
      : isRoomGameOver(room)
      ? ('GAME_OVER' as const)
      : ('PLAYING' as const);
  return {
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    hostName: host?.name ?? 'Oyunçu',
    playerCount: room.players.size,
    maxPlayers: room.maxPlayers,
    status,
    isPrivate: room.isPrivate,
  };
}

function serializeRoomDetail(room: Room) {
  const orderedPlayers = room.playerOrder
    .map((id) => room.players.get(id))
    .filter((p): p is PlayerState => Boolean(p));

  const bb = room.blockBlast;
  const activePlayerId =
    bb && room.playerOrder.length > 0
      ? room.playerOrder[bb.turnIndex % room.playerOrder.length]
      : null;

  const cm = room.colorMatch;
  const revealTarget =
    cm &&
    (cm.phase === 'SHOWING' ||
      cm.phase === 'RESULT' ||
      cm.phase === 'FINISHED')
      ? cm.targetColor
      : null;
  const revealGuesses =
    cm && (cm.phase === 'RESULT' || cm.phase === 'FINISHED');

  const mem = room.memoryOnline;
  const rl = room.rocketLeague;
  const g2048 = room.game2048;

  return {
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    maxPlayers: room.maxPlayers,
    isPrivate: room.isPrivate,
    players: orderedPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      isHost: p.isHost,
      assignedPiece: p.assignedPiece,
      chessColor: p.chessColor,
    })),
    // Block Blast state
    board: bb ? bb.board.map((r) => [...r]) : createEmptyBoard(),
    turnPlayerId: activePlayerId,
    turnDeadline: bb ? bb.turnDeadline : null,
    turnDurationMs: BLOCK_BLAST_TURN_MS,
    teamScore: bb ? bb.teamScore : 0,
    combo: bb ? bb.combo : 0,
    totalLinesCleared: bb ? bb.totalLinesCleared : 0,
    colorStageIndex: bb ? bb.colorStageIndex : 0,
    gameOver: isRoomGameOver(room),
    // Chess state
    chess: room.chess
      ? {
          state: room.chess.state,
          status: room.chess.status,
          winner: room.chess.winner,
        }
      : null,
    // Color Match state
    colorMatch: cm
      ? {
          phase: cm.phase,
          round: cm.round,
          maxRounds: cm.maxRounds,
          targetColor: revealTarget,
          targetThreshold: cm.targetThreshold,
          phaseDeadline: cm.phaseDeadline,
          phaseDurationMs: cm.phaseDurationMs,
          roundWinnerId: cm.roundWinnerId,
          submissions: orderedPlayers.map((p) => {
            const sub = cm.submissions.get(p.id);
            return {
              playerId: p.id,
              locked: Boolean(sub?.locked),
              color: revealGuesses && sub ? sub.color : null,
              similarity: revealGuesses && sub ? sub.similarity : null,
              pointsEarned: revealGuesses && sub ? sub.pointsEarned : 0,
            };
          }),
        }
      : null,
    // Tic-Tac-Toe
    tictactoe: room.tictactoe
      ? {
          state: room.tictactoe.state,
          xPlayerId: room.tictactoe.xPlayerId,
          oPlayerId: room.tictactoe.oPlayerId,
          tPlayerId: room.tictactoe.tPlayerId,
        }
      : null,
    // Connect Four
    connect4: room.connect4
      ? {
          state: room.connect4.state,
          redPlayerId: room.connect4.redPlayerId,
          yellowPlayerId: room.connect4.yellowPlayerId,
          greenPlayerId: room.connect4.greenPlayerId,
        }
      : null,
    // Checkers
    checkers: room.checkers
      ? {
          state: room.checkers.state,
          whitePlayerId: room.checkers.whitePlayerId,
          blackPlayerId: room.checkers.blackPlayerId,
          winner: room.checkers.state.winner,
        }
      : null,
    // Memory Online
    memoryOnline: mem
      ? {
          phase: mem.phase,
          totalCards: mem.deck.length,
          totalPairs: mem.deck.length / 2,
          revealedSymbols: mem.deck.map((sym, idx) =>
            mem.matchedIndices.includes(idx) || mem.flippedIndices.includes(idx)
              ? sym
              : null
          ),
          flippedIndices: [...mem.flippedIndices],
          matchedIndices: [...mem.matchedIndices],
          turnPlayerId:
            room.playerOrder.length > 0
              ? room.playerOrder[mem.turnIndex % room.playerOrder.length]
              : null,
          locked: mem.locked,
        }
      : null,
    // Rocket League
    rocketLeague: rl
      ? {
          p1Id: rl.p1Id,
          p2Id: rl.p2Id,
          match: rl.match,
        }
      : null,
    // 2048 Timed Race
    game2048: g2048
      ? {
          phase: g2048.phase,
          seed: g2048.seed,
          deadline: g2048.deadline,
          durationMs: G2048_RACE_MS,
          progress: orderedPlayers.map((p) => {
            const pr = g2048.progress.get(p.id);
            return {
              playerId: p.id,
              score: pr?.score ?? p.score,
              maxTile: pr?.maxTile ?? 2,
              gameOver: Boolean(pr?.gameOver),
            };
          }),
        }
      : null,
    // Raft Fishing Duel
    raftDuel: room.raftDuel
      ? {
          p1Id: room.raftDuel.p1Id,
          p2Id: room.raftDuel.p2Id,
          state: room.raftDuel.state,
        }
      : null,
    // Monopoly
    monopoly: room.monopoly,
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendRaw(ws: WebSocket, jsonString: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(jsonString);
  }
}

function broadcastRoomList() {
  const list = Array.from(rooms.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(serializeRoomSummary);
  const raw = JSON.stringify({ type: 'room:list', rooms: list });

  for (const ws of clientSockets.values()) {
    sendRaw(ws, raw);
  }
}

function broadcastToRoom(room: Room, payload: Record<string, unknown>) {
  const raw = JSON.stringify({ ...payload, serverNow: Date.now() });
  for (const playerId of room.players.keys()) {
    const ws = clientSockets.get(playerId);
    if (ws) {
      sendRaw(ws, raw);
    }
  }
}

function broadcastRawToRoom(room: Room, raw: string) {
  for (const playerId of room.players.keys()) {
    const ws = clientSockets.get(playerId);
    if (ws) {
      sendRaw(ws, raw);
    }
  }
}

function broadcastRoomState(room: Room) {
  broadcastToRoom(room, {
    type: 'room:state',
    room: serializeRoomDetail(room),
  });
}

function buildPresenceSnapshot(entry: UserPresenceEntry) {
  const ws = clientSockets.get(entry.clientId);
  const meta = ws ? socketMeta.get(ws) : undefined;
  const activeRoom = meta?.roomId ? rooms.get(meta.roomId) : undefined;
  const gameType = activeRoom ? activeRoom.gameType : entry.gameType;
  const roomId = activeRoom ? activeRoom.id : null;
  const playerCount = activeRoom ? activeRoom.players.size : gameType ? 1 : 0;
  const maxPlayers = activeRoom
    ? activeRoom.maxPlayers
    : gameType
    ? getMaxPlayersForGame(gameType)
    : 0;

  return {
    uid: entry.uid,
    gameType,
    roomId,
    playerCount,
    maxPlayers,
  };
}

function sendFriendsPresenceToEntry(entry: UserPresenceEntry) {
  const ws = clientSockets.get(entry.clientId);
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const friends: ReturnType<typeof buildPresenceSnapshot>[] = [];
  for (const fUid of entry.friendUids) {
    const fEntry = uidToPresence.get(fUid);
    if (fEntry) {
      friends.push(buildPresenceSnapshot(fEntry));
    }
  }
  sendJson(ws, { type: 'presence:friends', friends });
}

function broadcastPresenceChange(changedUid: string) {
  const changedEntry = uidToPresence.get(changedUid);
  if (changedEntry) {
    sendFriendsPresenceToEntry(changedEntry);
  }
  for (const other of uidToPresence.values()) {
    if (other.uid === changedUid) continue;
    if (
      other.friendUids.has(changedUid) ||
      changedEntry?.friendUids.has(other.uid)
    ) {
      sendFriendsPresenceToEntry(other);
    }
  }
}

function broadcastPresenceForRoom(room: Room) {
  const notified = new Set<string>();
  for (const cid of room.players.keys()) {
    const uid = clientIdToUid.get(cid);
    if (!uid) continue;
    const entry = uidToPresence.get(uid);
    if (entry) {
      entry.roomId = room.id;
      entry.gameType = room.gameType;
    }
    for (const other of uidToPresence.values()) {
      if (other.friendUids.has(uid) && !notified.has(other.uid)) {
        notified.add(other.uid);
        sendFriendsPresenceToEntry(other);
      }
    }
  }
}

// ---------- BLOCK BLAST TIMER & MOVES ----------

function clearBlockBlastTimer(room: Room) {
  const bb = room.blockBlast;
  if (!bb) return;
  if (bb.turnTimer) {
    clearTimeout(bb.turnTimer);
    bb.turnTimer = null;
  }
  bb.turnDeadline = null;
}

function scheduleBlockBlastTimeout(room: Room) {
  const bb = room.blockBlast;
  if (!bb) return;
  clearBlockBlastTimer(room);
  if (bb.gameOver || room.playerOrder.length < 2) {
    return;
  }
  bb.turnDeadline = Date.now() + BLOCK_BLAST_TURN_MS;
  const roomId = room.id;
  bb.turnTimer = setTimeout(() => {
    handleBlockBlastTimeout(roomId);
  }, BLOCK_BLAST_TURN_MS);
}

function executeBlockBlastPlacement(
  room: Room,
  player: PlayerState,
  startRow: number,
  startCol: number,
  autoPlaced: boolean
): boolean {
  const bb = room.blockBlast;
  if (!bb) return false;
  const piece = player.assignedPiece;
  if (bb.gameOver || !canPlacePieceOnBoard(bb.board, piece, startRow, startCol)) {
    return false;
  }

  clearBlockBlastTimer(room);

  const placedCells: { row: number; col: number }[] = [];
  for (const off of piece.cells) {
    const r = startRow + off.row;
    const c = startCol + off.col;
    bb.board[r][c] = piece.color;
    placedCells.push({ row: r, col: c });
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    if (bb.board[r].every((cell) => cell !== 0)) {
      clearedRows.push(r);
    }
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (bb.board[r][c] === 0) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  for (const r of clearedRows) {
    for (let c = 0; c < GRID_SIZE; c++) {
      bb.board[r][c] = 0;
    }
  }
  for (const c of clearedCols) {
    for (let r = 0; r < GRID_SIZE; r++) {
      bb.board[r][c] = 0;
    }
  }

  const linesCleared = clearedRows.length + clearedCols.length;
  bb.totalLinesCleared += linesCleared;

  let points = piece.cells.length;
  if (linesCleared > 0) {
    bb.combo += 1;
    bb.movesSinceLastClear = 0;
    points += 10 * linesCleared * linesCleared * bb.combo;
    bb.colorStageIndex = (bb.colorStageIndex + 1) % COLOR_STAGE_COUNT;
  } else {
    bb.movesSinceLastClear += 1;
    if (bb.movesSinceLastClear >= 3) {
      bb.combo = 0;
    }
  }

  player.score += points;
  bb.teamScore += points;
  player.assignedPiece = generatePlayablePieceForBoard(bb.board, Math.random);

  if (room.playerOrder.length > 0) {
    bb.turnIndex = (bb.turnIndex + 1) % room.playerOrder.length;
  }

  const nextPlayerId = room.playerOrder[bb.turnIndex];
  const nextPlayer = nextPlayerId ? room.players.get(nextPlayerId) : undefined;
  if (!nextPlayer || !canPieceFitBoard(bb.board, nextPlayer.assignedPiece)) {
    bb.gameOver = true;
    clearBlockBlastTimer(room);
  } else {
    scheduleBlockBlastTimeout(room);
  }

  broadcastToRoom(room, {
    type: 'room:placed',
    move: {
      playerId: player.id,
      playerName: player.name,
      autoPlaced,
      centerRow: startRow + piece.rows / 2,
      centerCol: startCol + piece.cols / 2,
      placedCells,
      clearedRows,
      clearedCols,
      pointsEarned: points,
      newCombo: bb.combo,
    },
    room: serializeRoomDetail(room),
  });

  if (bb.gameOver) {
    broadcastRoomList();
  }

  return true;
}

function handleBlockBlastTimeout(roomId: string) {
  const room = rooms.get(roomId);
  const bb = room?.blockBlast;
  if (!room || !bb || bb.gameOver || room.playerOrder.length < 2) return;

  const activePlayerId = room.playerOrder[bb.turnIndex % room.playerOrder.length];
  const activePlayer = activePlayerId
    ? room.players.get(activePlayerId)
    : undefined;
  if (!activePlayer) return;

  const placement = findFirstValidPlacement(
    bb.board,
    activePlayer.assignedPiece
  );
  if (!placement) {
    bb.gameOver = true;
    clearBlockBlastTimer(room);
    broadcastRoomState(room);
    broadcastRoomList();
    return;
  }

  executeBlockBlastPlacement(
    room,
    activePlayer,
    placement.row,
    placement.col,
    true
  );
}

// ---------- COLOR MATCH TIMERS & STATE MACHINE ----------

function clearColorMatchTimer(room: Room) {
  const cm = room.colorMatch;
  if (!cm) return;
  if (cm.phaseTimer) {
    clearTimeout(cm.phaseTimer);
    cm.phaseTimer = null;
  }
  cm.phaseDeadline = null;
}

function startColorMatchRound(room: Room, nextRound: number) {
  const cm = room.colorMatch;
  if (!cm) return;
  clearColorMatchTimer(room);

  if (room.playerOrder.length < 2) {
    cm.phase = 'WAITING';
    cm.targetColor = null;
    cm.phaseDurationMs = 0;
    broadcastRoomState(room);
    return;
  }

  cm.round = nextRound;
  cm.phase = 'SHOWING';
  cm.targetColor = generateRandomTargetColor();
  cm.targetThreshold = generateRandomTargetThreshold();
  cm.roundWinnerId = null;
  cm.submissions.clear();
  for (const pid of room.playerOrder) {
    cm.submissions.set(pid, {
      color: { r: 128, g: 128, b: 128 },
      locked: false,
      similarity: null,
      pointsEarned: 0,
    });
  }

  cm.phaseDurationMs = COLOR_SHOW_MS;
  cm.phaseDeadline = Date.now() + COLOR_SHOW_MS;
  const roomId = room.id;
  cm.phaseTimer = setTimeout(() => {
    enterColorMatchGuessing(roomId);
  }, COLOR_SHOW_MS);

  broadcastRoomState(room);
}

function enterColorMatchGuessing(roomId: string) {
  const room = rooms.get(roomId);
  const cm = room?.colorMatch;
  if (!room || !cm || cm.phase !== 'SHOWING') return;

  clearColorMatchTimer(room);
  cm.phase = 'GUESSING';
  cm.phaseDurationMs = COLOR_GUESS_MS;
  cm.phaseDeadline = Date.now() + COLOR_GUESS_MS;
  cm.phaseTimer = setTimeout(() => {
    finalizeColorMatchRound(roomId);
  }, COLOR_GUESS_MS);

  broadcastRoomState(room);
}

function finalizeColorMatchRound(roomId: string) {
  const room = rooms.get(roomId);
  const cm = room?.colorMatch;
  if (!room || !cm || cm.phase !== 'GUESSING' || !cm.targetColor) return;

  clearColorMatchTimer(room);

  let bestSim = -1;
  let winnerId: string | null = null;
  let tie = false;

  for (const pid of room.playerOrder) {
    const sub = cm.submissions.get(pid) ?? {
      color: { r: 128, g: 128, b: 128 },
      locked: false,
      similarity: null,
      pointsEarned: 0,
    };
    const sim = computeColorSimilarity(cm.targetColor, sub.color);
    sub.similarity = sim;
    sub.locked = true;
    cm.submissions.set(pid, sub);

    if (sim > bestSim) {
      bestSim = sim;
      winnerId = pid;
      tie = false;
    } else if (sim === bestSim) {
      tie = true;
    }
  }

  cm.roundWinnerId = tie ? null : winnerId;

  for (const pid of room.playerOrder) {
    const sub = cm.submissions.get(pid)!;
    const player = room.players.get(pid);
    if (!player) continue;

    const sim = sub.similarity ?? 0;
    let pts = sim >= cm.targetThreshold ? sim : Math.round(sim * 0.35);
    if (cm.roundWinnerId === pid) {
      pts += 40;
    }
    sub.pointsEarned = pts;
    player.score += pts;
  }

  if (cm.round >= cm.maxRounds) {
    cm.phase = 'FINISHED';
    cm.phaseDurationMs = 0;
    cm.phaseDeadline = null;
    broadcastRoomState(room);
    broadcastRoomList();
    return;
  }

  cm.phase = 'RESULT';
  cm.phaseDurationMs = COLOR_RESULT_MS;
  cm.phaseDeadline = Date.now() + COLOR_RESULT_MS;
  cm.phaseTimer = setTimeout(() => {
    const latest = rooms.get(roomId);
    if (latest && latest.colorMatch && latest.colorMatch.phase === 'RESULT') {
      startColorMatchRound(latest, latest.colorMatch.round + 1);
    }
  }, COLOR_RESULT_MS);

  broadcastRoomState(room);
}

// ---------- NEW MULTIPLAYER MINI-GAMES STATE MACHINES ----------

function clearMemoryFlipTimer(room: Room) {
  if (room.memoryOnline?.flipTimer) {
    clearTimeout(room.memoryOnline.flipTimer);
    room.memoryOnline.flipTimer = null;
  }
}

function clearRocketTimer(room: Room) {
  if (room.rocketLeague?.tickTimer) {
    clearInterval(room.rocketLeague.tickTimer);
    room.rocketLeague.tickTimer = null;
  }
}

function clear2048Timer(room: Room) {
  if (room.game2048?.raceTimer) {
    clearTimeout(room.game2048.raceTimer);
    room.game2048.raceTimer = null;
  }
  if (room.game2048) room.game2048.deadline = null;
}

function clearRaftTimer(room: Room) {
  if (room.raftDuel?.tickTimer) {
    clearInterval(room.raftDuel.tickTimer);
    room.raftDuel.tickTimer = null;
  }
}

function emitRaftFrame(room: Room) {
  const rd = room.raftDuel;
  if (!rd) return;
  rd.lastBroadcastAt = Date.now();
  broadcastRawToRoom(
    room,
    JSON.stringify({
      type: 'raft:frame',
      frame: encodeRaftFrame(rd.state),
    })
  );
}

function startRaftMatch(room: Room) {
  const rd = room.raftDuel;
  if (!rd) return;
  clearRaftTimer(room);
  if (room.playerOrder.length < 2 || !rd.p1Id || !rd.p2Id) {
    rd.state = createRaftDuelState('WAITING');
    broadcastRoomState(room);
    return;
  }

  rd.state = createRaftDuelState('PLAYING');
  rd.lastTickAt = Date.now();
  rd.lastBroadcastAt = 0;
  const roomId = room.id;

  rd.tickTimer = setInterval(() => {
    const latest = rooms.get(roomId);
    const latestRd = latest?.raftDuel;
    if (!latest || !latestRd) return;

    const now = Date.now();
    const dtSec = Math.min(0.08, Math.max(0.01, (now - latestRd.lastTickAt) / 1000));
    latestRd.lastTickAt = now;

    const prevPhase = latestRd.state.phase;
    const prevEventSeq = latestRd.state.lastEvent?.seq ?? 0;
    const prevBubbleCount = latestRd.state.bubbles.length;

    stepRaftDuel(latestRd.state, dtSec);

    const phaseChanged = prevPhase !== latestRd.state.phase;
    const eventChanged = (latestRd.state.lastEvent?.seq ?? 0) !== prevEventSeq;
    const bubbleChanged = latestRd.state.bubbles.length !== prevBubbleCount;
    const hasActiveMotion =
      latestRd.state.p1.cast.status !== 'IDLE' ||
      latestRd.state.p2.cast.status !== 'IDLE' ||
      latestRd.state.projectiles.length > 0;

    if (
      phaseChanged ||
      eventChanged ||
      bubbleChanged ||
      (hasActiveMotion && now - latestRd.lastBroadcastAt >= RAFT_BROADCAST_MS)
    ) {
      emitRaftFrame(latest);
    }

    if (phaseChanged && latestRd.state.phase === 'FINISHED') {
      const winnerId =
        latestRd.state.winner === 1
          ? latestRd.p1Id
          : latestRd.state.winner === 2
          ? latestRd.p2Id
          : null;
      if (winnerId) {
        const wp = latest.players.get(winnerId);
        if (wp) wp.score += 1;
      }
      broadcastRoomState(latest);
      clearRaftTimer(latest);
      broadcastRoomList();
    }
  }, RAFT_TICK_MS);

  broadcastRoomState(room);
}

function startRocketMatch(room: Room) {
  const rl = room.rocketLeague;
  if (!rl) return;
  clearRocketTimer(room);
  rl.inputs.clear();
  for (const p of room.players.values()) {
    p.score = 0;
  }
  if (room.playerOrder.length < 2 || !rl.p1Id || !rl.p2Id) {
    rl.match = createRocketMatchState('WAITING');
    broadcastRoomState(room);
    return;
  }

  rl.match = createRocketMatchState('PLAYING');
  rl.lastTickAt = Date.now();
  rl.lastBroadcastAt = 0;
  rl.frameSeq = 0;
  const roomId = room.id;

  rl.tickTimer = setInterval(() => {
    const latest = rooms.get(roomId);
    const latestRl = latest?.rocketLeague;
    if (!latest || !latestRl) return;

    const now = Date.now();
    const dtSec = Math.min(0.05, Math.max(0.01, (now - latestRl.lastTickAt) / 1000));
    latestRl.lastTickAt = now;

    const i1 = latestRl.p1Id
      ? latestRl.inputs.get(latestRl.p1Id) ?? EMPTY_ROCKET_INPUT
      : EMPTY_ROCKET_INPUT;
    const i2 = latestRl.p2Id
      ? latestRl.inputs.get(latestRl.p2Id) ?? EMPTY_ROCKET_INPUT
      : EMPTY_ROCKET_INPUT;

    const prevPhase = latestRl.match.phase;
    const prevOvertime = latestRl.match.overtime;
    const prevHitSeq = latestRl.match.lastHit?.seq ?? 0;
    const prevGoalSeq = latestRl.match.lastGoal?.seq ?? 0;

    stepRocketMatch(latestRl.match, i1, i2, dtSec);

    if (latestRl.p1Id) {
      const p1 = latest.players.get(latestRl.p1Id);
      if (p1) p1.score = latestRl.match.score1;
    }
    if (latestRl.p2Id) {
      const p2 = latest.players.get(latestRl.p2Id);
      if (p2) p2.score = latestRl.match.score2;
    }

    const phaseChanged = prevPhase !== latestRl.match.phase;
    const overtimeChanged = prevOvertime !== latestRl.match.overtime;
    const hitOccurred = (latestRl.match.lastHit?.seq ?? 0) !== prevHitSeq;
    const goalOccurred = (latestRl.match.lastGoal?.seq ?? 0) !== prevGoalSeq;

    if (
      phaseChanged ||
      overtimeChanged ||
      hitOccurred ||
      goalOccurred ||
      now - latestRl.lastBroadcastAt >= ROCKET_BROADCAST_MS
    ) {
      latestRl.lastBroadcastAt = now;
      latestRl.frameSeq += 1;
      broadcastRawToRoom(
        latest,
        JSON.stringify({
          type: 'rocket:frame',
          frame: encodeRocketFrame(latestRl.match, latestRl.frameSeq),
        })
      );
    }

    if (phaseChanged && latestRl.match.phase === 'FINISHED') {
      broadcastRoomState(latest);
      clearRocketTimer(latest);
      broadcastRoomList();
    }
  }, ROCKET_TICK_MS);

  broadcastRoomState(room);
}

function start2048Race(room: Room) {
  const g = room.game2048;
  if (!g) return;
  clear2048Timer(room);
  g.seed = Math.floor(Math.random() * 1_000_000_000) + 1;
  g.progress.clear();
  for (const p of room.players.values()) {
    p.score = 0;
    g.progress.set(p.id, { score: 0, maxTile: 2, gameOver: false });
  }
  if (room.playerOrder.length < 2) {
    g.phase = 'WAITING';
    broadcastRoomState(room);
    return;
  }
  g.phase = 'PLAYING';
  g.deadline = Date.now() + G2048_RACE_MS;
  const roomId = room.id;
  g.raceTimer = setTimeout(() => {
    const latest = rooms.get(roomId);
    if (!latest?.game2048 || latest.game2048.phase !== 'PLAYING') return;
    latest.game2048.phase = 'FINISHED';
    clear2048Timer(latest);
    broadcastRoomState(latest);
    broadcastRoomList();
  }, G2048_RACE_MS);
  broadcastRoomState(room);
}

// ---------- ROOM CLEANUP ON LEAVE ----------

function clearRoomTimers(room: Room) {
  clearBlockBlastTimer(room);
  clearColorMatchTimer(room);
  clearMemoryFlipTimer(room);
  clearRocketTimer(room);
  clear2048Timer(room);
  clearRaftTimer(room);
}

function removeClientFromCurrentRoom(ws: WebSocket) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomId) return;

  const room = rooms.get(meta.roomId);
  meta.roomId = null;
  if (!room) return;

  const leavingIdx = room.playerOrder.indexOf(meta.clientId);
  const leaving = room.players.get(meta.clientId);

  room.players.delete(meta.clientId);
  if (leavingIdx >= 0) {
    room.playerOrder.splice(leavingIdx, 1);
    if (room.playerOrder.length === 0) {
      clearRoomTimers(room);
      rooms.delete(room.id);
      broadcastRoomList();
      return;
    }
  }

  if (leaving?.isHost) {
    const nextHostId = room.playerOrder[0];
    const nextHost = nextHostId ? room.players.get(nextHostId) : undefined;
    if (nextHost) {
      nextHost.isHost = true;
    }
  }

  if (room.gameType === 'block_blast' && room.blockBlast) {
    const bb = room.blockBlast;
    const wasActiveTurn =
      leavingIdx >= 0 && leavingIdx === bb.turnIndex % (room.playerOrder.length + 1);
    if (leavingIdx >= 0 && leavingIdx < bb.turnIndex) {
      bb.turnIndex = Math.max(0, bb.turnIndex - 1);
    } else if (bb.turnIndex >= room.playerOrder.length) {
      bb.turnIndex = 0;
    }

    if (room.playerOrder.length < 2) {
      clearBlockBlastTimer(room);
    } else if (wasActiveTurn && !bb.gameOver) {
      const newActiveId = room.playerOrder[bb.turnIndex];
      const newActive = newActiveId ? room.players.get(newActiveId) : undefined;
      if (!newActive || !canPieceFitBoard(bb.board, newActive.assignedPiece)) {
        bb.gameOver = true;
        clearBlockBlastTimer(room);
      } else {
        scheduleBlockBlastTimeout(room);
      }
    }
  } else if (room.gameType === 'color_match' && room.colorMatch) {
    room.colorMatch.submissions.delete(meta.clientId);
    if (room.playerOrder.length < 2) {
      clearColorMatchTimer(room);
      room.colorMatch.phase = 'WAITING';
      room.colorMatch.targetColor = null;
      room.colorMatch.phaseDurationMs = 0;
    }
  } else if (room.gameType === 'memory' && room.memoryOnline) {
    if (room.memoryOnline.turnIndex >= room.playerOrder.length) {
      room.memoryOnline.turnIndex = 0;
    }
    if (room.playerOrder.length < 2) {
      clearMemoryFlipTimer(room);
      room.memoryOnline.phase = 'WAITING';
    }
  } else if (room.gameType === 'rocket_league' && room.rocketLeague) {
    room.rocketLeague.inputs.delete(meta.clientId);
    if (room.rocketLeague.p1Id === meta.clientId) {
      room.rocketLeague.p1Id =
        room.playerOrder.find((pid) => pid !== room.rocketLeague!.p2Id) ?? null;
    }
    if (room.rocketLeague.p2Id === meta.clientId) {
      room.rocketLeague.p2Id =
        room.playerOrder.find((pid) => pid !== room.rocketLeague!.p1Id) ?? null;
    }
    if (room.playerOrder.length < 2) {
      clearRocketTimer(room);
      room.rocketLeague.match = createRocketMatchState('WAITING');
    }
  } else if (room.gameType === '2048' && room.game2048) {
    room.game2048.progress.delete(meta.clientId);
    if (room.playerOrder.length < 2) {
      clear2048Timer(room);
      room.game2048.phase = 'WAITING';
    }
  } else if (room.gameType === 'raft_duel' && room.raftDuel) {
    if (room.raftDuel.p1Id === meta.clientId) {
      room.raftDuel.p1Id =
        room.playerOrder.find((pid) => pid !== room.raftDuel!.p2Id) ?? null;
    }
    if (room.raftDuel.p2Id === meta.clientId) {
      room.raftDuel.p2Id =
        room.playerOrder.find((pid) => pid !== room.raftDuel!.p1Id) ?? null;
    }
    if (room.playerOrder.length < 2) {
      clearRaftTimer(room);
      room.raftDuel.state = createRaftDuelState('WAITING');
    }
  } else if (room.gameType === 'chess') {
    const leavingColor = leaving?.chessColor ?? null;
    if (leavingColor) {
      const queuedId = room.playerOrder.find((pid) => {
        const qp = room.players.get(pid);
        return qp && qp.chessColor === null;
      });
      if (queuedId) {
        const qp = room.players.get(queuedId);
        if (qp) qp.chessColor = leavingColor;
      }
    }
  } else if (room.gameType === 'tictactoe' && room.tictactoe) {
    if (room.tictactoe.xPlayerId === meta.clientId) room.tictactoe.xPlayerId = null;
    if (room.tictactoe.oPlayerId === meta.clientId) room.tictactoe.oPlayerId = null;
    if (room.tictactoe.tPlayerId === meta.clientId) room.tictactoe.tPlayerId = null;
  } else if (room.gameType === 'connect4' && room.connect4) {
    if (room.connect4.redPlayerId === meta.clientId) room.connect4.redPlayerId = null;
    if (room.connect4.yellowPlayerId === meta.clientId) room.connect4.yellowPlayerId = null;
    if (room.connect4.greenPlayerId === meta.clientId) room.connect4.greenPlayerId = null;
  } else if (room.gameType === 'checkers' && room.checkers) {
    if (room.checkers.whitePlayerId === meta.clientId) {
      room.checkers.whitePlayerId =
        room.playerOrder.find(
          (pid) => pid !== room.checkers!.blackPlayerId
        ) ?? null;
    }
    if (room.checkers.blackPlayerId === meta.clientId) {
      room.checkers.blackPlayerId =
        room.playerOrder.find(
          (pid) => pid !== room.checkers!.whitePlayerId
        ) ?? null;
    }
  } else if (room.gameType === 'monopoly' && room.monopoly) {
    const m = room.monopoly;
    const idx = m.players.findIndex((p) => p.id === meta.clientId);
    if (idx >= 0) {
      // Release leaving player's properties back to the bank
      for (const key of Object.keys(m.properties)) {
        const tileIdx = Number(key);
        if (m.properties[tileIdx]?.ownerId === meta.clientId) {
          delete m.properties[tileIdx];
        }
      }
      m.players.splice(idx, 1);
      if (idx < m.turnIndex) {
        m.turnIndex = Math.max(0, m.turnIndex - 1);
      } else if (m.turnIndex >= m.players.length) {
        m.turnIndex = 0;
      }
      if (idx === m.turnIndex && m.phase === 'PLAYING') {
        m.turnStep = 'ROLL';
        m.buildOffer = null;
        m.rivalOffer = null;
      }
    }
    // Sync host flags with room.players
    for (const mp of m.players) {
      mp.isHost = Boolean(room.players.get(mp.id)?.isHost);
    }
    if (m.phase === 'PLAYING') {
      const alive = m.players.filter((p) => !p.bankrupt);
      if (alive.length === 1) {
        m.phase = 'FINISHED';
        m.winnerId = alive[0].id;
        m.eventSeq += 1;
        m.lastEvent = {
          id: m.eventSeq,
          actorId: alive[0].id,
          kind: 'win',
          text: `${alive[0].name} qalib gəldi!`,
        };
      } else if (alive.length > 1 && m.players[m.turnIndex]?.bankrupt) {
        for (let i = 1; i <= m.players.length; i++) {
          const nextIdx = (m.turnIndex + i) % m.players.length;
          if (!m.players[nextIdx].bankrupt) {
            m.turnIndex = nextIdx;
            m.turnStep = 'ROLL';
            m.buildOffer = null;
            m.rivalOffer = null;
            break;
          }
        }
      }
    }
  }

  broadcastRoomState(room);
  broadcastRoomList();
  broadcastPresenceForRoom(room);
}

function createRoomInternal(
  creatorWs: WebSocket,
  opts: {
    roomName: string;
    playerName: string;
    gameType: RoomGameType;
    isPrivate: boolean;
    passcode: string;
    startingCash?: number;
    maxPlayers?: number;
    mapId?: MonopolyMapId;
  }
): Room | null {
  const meta = socketMeta.get(creatorWs);
  if (!meta) return null;

  removeClientFromCurrentRoom(creatorWs);
  const { gameType, playerName, roomName, isPrivate, passcode } = opts;
  const roomId = crypto.randomBytes(3).toString('hex').toUpperCase();
  const salt = isPrivate ? crypto.randomBytes(16).toString('hex') : null;
  const hash = isPrivate && salt ? hashPasscode(passcode, salt) : null;
  const bbBoard = createEmptyBoard();

  const resolvedMaxPlayers =
    gameType === 'monopoly'
      ? sanitizeMaxPlayers(opts.maxPlayers ?? 4)
      : getMaxPlayersForGame(gameType);

  const room: Room = {
    id: roomId,
    name: roomName,
    gameType,
    maxPlayers: resolvedMaxPlayers,
    createdAt: Date.now(),
    isPrivate,
    passcodeSalt: salt,
    passcodeHash: hash,
    playerOrder: [meta.clientId],
    players: new Map(),
    blockBlast:
      gameType === 'block_blast'
        ? {
            board: bbBoard,
            turnIndex: 0,
            turnDeadline: null,
            turnTimer: null,
            teamScore: 0,
            combo: 0,
            movesSinceLastClear: 0,
            totalLinesCleared: 0,
            colorStageIndex: 0,
            gameOver: false,
          }
        : null,
    chess:
      gameType === 'chess'
        ? {
            state: createInitialChessState(),
            status: 'PLAYING',
            winner: null,
          }
        : null,
    colorMatch:
      gameType === 'color_match'
        ? {
            phase: 'WAITING',
            round: 1,
            maxRounds: COLOR_MAX_ROUNDS,
            targetColor: null,
            targetThreshold: 65,
            phaseDeadline: null,
            phaseDurationMs: 0,
            phaseTimer: null,
            submissions: new Map(),
            roundWinnerId: null,
          }
        : null,
    tictactoe:
      gameType === 'tictactoe'
        ? {
            state: createTicTacToeState(3),
            xPlayerId: meta.clientId,
            oPlayerId: null,
            tPlayerId: null,
          }
        : null,
    connect4:
      gameType === 'connect4'
        ? {
            state: createConnect4State(),
            redPlayerId: meta.clientId,
            yellowPlayerId: null,
            greenPlayerId: null,
          }
        : null,
    checkers:
      gameType === 'checkers'
        ? {
            state: createCheckersState(),
            whitePlayerId: meta.clientId,
            blackPlayerId: null,
          }
        : null,
    memoryOnline:
      gameType === 'memory'
        ? {
            phase: 'WAITING',
            deck: createShuffledMemoryDeck(Date.now()),
            flippedIndices: [],
            matchedIndices: [],
            turnIndex: 0,
            locked: false,
            flipTimer: null,
          }
        : null,
    rocketLeague:
      gameType === 'rocket_league'
        ? {
            match: createRocketMatchState('WAITING'),
            p1Id: meta.clientId,
            p2Id: null,
            inputs: new Map(),
            tickTimer: null,
            lastTickAt: Date.now(),
            lastBroadcastAt: 0,
            frameSeq: 0,
          }
        : null,
    game2048:
      gameType === '2048'
        ? {
            phase: 'WAITING',
            seed: Math.floor(Math.random() * 1_000_000_000) + 1,
            deadline: null,
            raceTimer: null,
            progress: new Map([
              [meta.clientId, { score: 0, maxTile: 2, gameOver: false }],
            ]),
          }
        : null,
    raftDuel:
      gameType === 'raft_duel'
        ? {
            state: createRaftDuelState('WAITING'),
            p1Id: meta.clientId,
            p2Id: null,
            tickTimer: null,
            lastTickAt: Date.now(),
            lastBroadcastAt: 0,
          }
        : null,
    monopoly:
      gameType === 'monopoly'
        ? createMonopolyState(
            [
              {
                id: meta.clientId,
                name: playerName,
                color: MONOPOLY_COLORS[0],
                token: MONOPOLY_TOKENS[0].id,
                isBot: false,
                isHost: true,
              },
            ],
            sanitizeStartingCash(opts.startingCash),
            resolvedMaxPlayers,
            'LOBBY',
            sanitizeMonopolyMap(opts.mapId)
          )
        : null,
  };

  room.players.set(meta.clientId, {
    id: meta.clientId,
    name: playerName,
    score: 0,
    isHost: true,
    assignedPiece: generatePlayablePieceForBoard(bbBoard, Math.random),
    chessColor: gameType === 'chess' ? 'w' : null,
  });

  rooms.set(roomId, room);
  meta.roomId = roomId;
  return room;
}

function addPlayerToRoomInternal(
  ws: WebSocket,
  room: Room,
  playerName: string
): boolean {
  const meta = socketMeta.get(ws);
  if (!meta) return false;
  if (room.players.size >= room.maxPlayers && !room.players.has(meta.clientId)) {
    return false;
  }

  removeClientFromCurrentRoom(ws);

  let assignedChessColor: PieceColor | null = null;
  if (room.gameType === 'chess') {
    const hasWhite = Array.from(room.players.values()).some(
      (p) => p.chessColor === 'w'
    );
    const hasBlack = Array.from(room.players.values()).some(
      (p) => p.chessColor === 'b'
    );
    assignedChessColor = !hasWhite ? 'w' : !hasBlack ? 'b' : null;
  }

  room.players.set(meta.clientId, {
    id: meta.clientId,
    name: playerName,
    score: 0,
    isHost: false,
    assignedPiece: generatePlayablePieceForBoard(
      room.blockBlast?.board ?? createEmptyBoard(),
      Math.random
    ),
    chessColor: assignedChessColor,
  });
  if (!room.playerOrder.includes(meta.clientId)) {
    room.playerOrder.push(meta.clientId);
  }
  meta.roomId = room.id;

  if (room.gameType === 'block_blast' && room.blockBlast) {
    if (
      room.playerOrder.length >= 2 &&
      !room.blockBlast.turnDeadline &&
      !room.blockBlast.gameOver
    ) {
      scheduleBlockBlastTimeout(room);
    }
  } else if (room.gameType === 'color_match' && room.colorMatch) {
    if (
      room.playerOrder.length >= 2 &&
      room.colorMatch.phase === 'WAITING'
    ) {
      startColorMatchRound(room, 1);
    }
  } else if (room.gameType === 'tictactoe' && room.tictactoe) {
    if (!room.tictactoe.xPlayerId) room.tictactoe.xPlayerId = meta.clientId;
    else if (!room.tictactoe.oPlayerId) room.tictactoe.oPlayerId = meta.clientId;
    else if (!room.tictactoe.tPlayerId) {
      room.tictactoe.tPlayerId = meta.clientId;
      room.tictactoe.state = expandTicTacToeTo4x4(room.tictactoe.state);
    }
  } else if (room.gameType === 'connect4' && room.connect4) {
    if (!room.connect4.redPlayerId) room.connect4.redPlayerId = meta.clientId;
    else if (!room.connect4.yellowPlayerId)
      room.connect4.yellowPlayerId = meta.clientId;
    else if (!room.connect4.greenPlayerId)
      room.connect4.greenPlayerId = meta.clientId;
  } else if (room.gameType === 'checkers' && room.checkers) {
    if (!room.checkers.whitePlayerId) room.checkers.whitePlayerId = meta.clientId;
    else if (!room.checkers.blackPlayerId)
      room.checkers.blackPlayerId = meta.clientId;
  } else if (room.gameType === 'memory' && room.memoryOnline) {
    if (
      room.playerOrder.length >= 2 &&
      room.memoryOnline.phase === 'WAITING'
    ) {
      room.memoryOnline.phase = 'PLAYING';
    }
  } else if (room.gameType === 'rocket_league' && room.rocketLeague) {
    if (!room.rocketLeague.p1Id) room.rocketLeague.p1Id = meta.clientId;
    else if (!room.rocketLeague.p2Id) room.rocketLeague.p2Id = meta.clientId;
    if (
      room.playerOrder.length >= 2 &&
      room.rocketLeague.p1Id &&
      room.rocketLeague.p2Id &&
      room.rocketLeague.match.phase === 'WAITING'
    ) {
      startRocketMatch(room);
    }
  } else if (room.gameType === '2048' && room.game2048) {
    room.game2048.progress.set(meta.clientId, {
      score: 0,
      maxTile: 2,
      gameOver: false,
    });
    if (
      room.playerOrder.length >= 2 &&
      room.game2048.phase === 'WAITING'
    ) {
      start2048Race(room);
    }
  } else if (room.gameType === 'raft_duel' && room.raftDuel) {
    if (!room.raftDuel.p1Id) room.raftDuel.p1Id = meta.clientId;
    else if (!room.raftDuel.p2Id) room.raftDuel.p2Id = meta.clientId;
    if (
      room.playerOrder.length >= 2 &&
      room.raftDuel.p1Id &&
      room.raftDuel.p2Id &&
      room.raftDuel.state.phase === 'WAITING'
    ) {
      startRaftMatch(room);
    }
  } else if (room.gameType === 'monopoly' && room.monopoly) {
    const m = room.monopoly;
    if (!m.players.some((p) => p.id === meta.clientId)) {
      const usedColors = new Set(m.players.map((p) => p.color.toUpperCase()));
      const usedTokens = new Set(m.players.map((p) => p.token));
      const color =
        MONOPOLY_COLORS.find((c) => !usedColors.has(c.toUpperCase())) ??
        MONOPOLY_COLORS[m.players.length % MONOPOLY_COLORS.length];
      const token =
        MONOPOLY_TOKENS.find((t) => !usedTokens.has(t.id))?.id ??
        MONOPOLY_TOKENS[m.players.length % MONOPOLY_TOKENS.length].id;
      m.players.push({
        id: meta.clientId,
        name: playerName.trim().slice(0, 20) || `P${m.players.length + 1}`,
        avatarId: 'crown',
        color,
        token,
        cash: m.startingCash,
        pos: 0,
        inJail: false,
        jailTurns: 0,
        bankrupt: false,
        isBot: false,
        isHost: false,
        traps: 0,
      });
    }
  }

  return true;
}

// ---------- SERVER START ----------

async function startServer() {
  const app = express();
  app.use(express.json());

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin === 'capacitor://localhost' ||
      origin === 'ionic://localhost' ||
      origin === 'http://localhost' ||
      origin === 'https://localhost'
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(serializeRoomSummary);
    res.json({ rooms: list });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    perMessageDeflate: false,
  });

  wss.on('connection', (ws, req) => {
    (req.socket as { setNoDelay?: (noDelay: boolean) => void })?.setNoDelay?.(true);
    const clientId = crypto.randomUUID();
    clientSockets.set(clientId, ws);
    socketMeta.set(ws, { clientId, roomId: null });

    sendJson(ws, { type: 'session:init', clientId, serverNow: Date.now() });
    sendJson(ws, {
      type: 'room:list',
      rooms: Array.from(rooms.values())
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(serializeRoomSummary),
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;

      switch (msg.type) {
        case 'room:list': {
          sendJson(ws, {
            type: 'room:list',
            rooms: Array.from(rooms.values())
              .sort((a, b) => b.createdAt - a.createdAt)
              .map(serializeRoomSummary),
          });
          break;
        }

        case 'room:create': {
          const isPrivate = Boolean(msg.isPrivate);
          const passcode = sanitizePasscode(msg.passcode);
          if (isPrivate && passcode.length < 2) {
            sendJson(ws, {
              type: 'room:error',
              code: 'PASSCODE_TOO_SHORT',
              message: 'Özəl otaq kodu ən azı 2 simvol olmalıdır.',
            });
            return;
          }

          const gameType = sanitizeGameType(msg.gameType);
          const playerName = sanitizeText(msg.playerName, 20, 'Player');
          const roomName = sanitizeText(msg.roomName, 32, `${playerName} Room`);
          const room = createRoomInternal(ws, {
            roomName,
            playerName,
            gameType,
            isPrivate,
            passcode,
            startingCash:
              gameType === 'monopoly' ? sanitizeStartingCash(msg.startingCash) : undefined,
            maxPlayers:
              gameType === 'monopoly' ? sanitizeMaxPlayers(msg.maxPlayers) : undefined,
            mapId:
              gameType === 'monopoly' ? sanitizeMonopolyMap(msg.mapId) : undefined,
          });
          if (!room) return;

          sendJson(ws, {
            type: 'room:joined',
            room: serializeRoomDetail(room),
            serverNow: Date.now(),
          });
          broadcastRoomList();
          const creatorUid = clientIdToUid.get(clientId);
          if (creatorUid) broadcastPresenceChange(creatorUid);
          break;
        }

        case 'room:join': {
          const roomId = sanitizeText(msg.roomId, 16, '').toUpperCase();
          const room = rooms.get(roomId);
          if (!room) {
            sendJson(ws, {
              type: 'room:error',
              code: 'ROOM_NOT_FOUND',
              message: 'Otaq tapılmadı.',
            });
            return;
          }
          if (room.players.size >= room.maxPlayers && !room.players.has(clientId)) {
            sendJson(ws, {
              type: 'room:error',
              code: 'ROOM_FULL',
              message: 'Otaq artıq doludur.',
            });
            return;
          }
          if (
            room.gameType === 'monopoly' &&
            room.monopoly &&
            room.monopoly.phase !== 'LOBBY' &&
            !room.players.has(clientId)
          ) {
            sendJson(ws, {
              type: 'room:error',
              code: 'GAME_IN_PROGRESS',
              message: 'Oyun artıq başlayıb.',
            });
            return;
          }

          const candidatePasscode = sanitizePasscode(msg.passcode);
          if (!verifyPasscode(room, candidatePasscode)) {
            sendJson(ws, {
              type: 'room:error',
              code: 'INVALID_PASSCODE',
              message: 'Otaq kodu yanlışdır.',
            });
            return;
          }

          const playerName = sanitizeText(msg.playerName, 20, 'Oyunçu');
          addPlayerToRoomInternal(ws, room, playerName);

          sendJson(ws, {
            type: 'room:joined',
            room: serializeRoomDetail(room),
            serverNow: Date.now(),
          });
          broadcastRoomState(room);
          broadcastRoomList();
          broadcastPresenceForRoom(room);
          break;
        }

        case 'room:place': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const bb = room?.blockBlast;
          if (!room || !bb || bb.gameOver) return;

          const activePlayerId =
            room.playerOrder[bb.turnIndex % room.playerOrder.length];
          if (activePlayerId !== clientId) return;

          const player = room.players.get(clientId);
          if (!player) return;

          const row = typeof msg.row === 'number' ? Math.floor(msg.row) : -1;
          const col = typeof msg.col === 'number' ? Math.floor(msg.col) : -1;

          executeBlockBlastPlacement(room, player, row, col, false);
          break;
        }

        case 'room:hover': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const bb = room?.blockBlast;
          if (!room || !bb || bb.gameOver || room.playerOrder.length === 0) return;

          const activePlayerId =
            room.playerOrder[bb.turnIndex % room.playerOrder.length];
          if (activePlayerId !== clientId) return;

          const row =
            typeof msg.row === 'number' && Number.isFinite(msg.row)
              ? Math.floor(msg.row)
              : null;
          const col =
            typeof msg.col === 'number' && Number.isFinite(msg.col)
              ? Math.floor(msg.col)
              : null;

          const validCoords =
            row !== null &&
            col !== null &&
            row >= -1 &&
            row <= GRID_SIZE &&
            col >= -1 &&
            col <= GRID_SIZE;

          const payload = {
            type: 'room:hover',
            playerId: clientId,
            row: validCoords ? row : null,
            col: validCoords ? col : null,
          };

          for (const pid of room.players.keys()) {
            if (pid === clientId) continue;
            const peerWs = clientSockets.get(pid);
            if (peerWs) {
              sendJson(peerWs, payload);
            }
          }
          break;
        }

        case 'chess:move': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const ch = room?.chess;
          if (!room || !ch || room.playerOrder.length < 2) return;
          if (
            ch.status === 'CHECKMATE' ||
            ch.status === 'STALEMATE' ||
            ch.status === 'DRAW'
          ) {
            return;
          }

          const player = room.players.get(clientId);
          if (!player || player.chessColor !== ch.state.turn) return;

          const from = msg.from as { row?: number; col?: number } | undefined;
          const to = msg.to as { row?: number; col?: number } | undefined;
          if (
            !from ||
            !to ||
            typeof from.row !== 'number' ||
            typeof from.col !== 'number' ||
            typeof to.row !== 'number' ||
            typeof to.col !== 'number'
          ) {
            return;
          }

          const legalMoves = getAllLegalMoves(ch.state);
          const matched: ChessMove | undefined = legalMoves.find(
            (m) =>
              m.from.row === from.row &&
              m.from.col === from.col &&
              m.to.row === to.row &&
              m.to.col === to.col &&
              (m.promotion ? m.promotion === msg.promotion : !msg.promotion)
          );
          if (!matched) return;

          const nextState = applyChessMove(ch.state, matched);
          const nextStatus = evaluateChessStatus(nextState);
          ch.state = nextState;
          ch.status = nextStatus;

          if (nextStatus === 'CHECKMATE') {
            ch.winner = player.chessColor;
            player.score += 1;
          } else if (nextStatus === 'STALEMATE' || nextStatus === 'DRAW') {
            ch.winner = 'DRAW';
          }

          broadcastToRoom(room, {
            type: 'chess:moved',
            move: matched,
            room: serializeRoomDetail(room),
          });
          if (ch.winner) {
            broadcastRoomList();
          }
          break;
        }

        case 'color:draft': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const cm = room?.colorMatch;
          if (!room || !cm || cm.phase !== 'GUESSING') return;
          const color = sanitizeRgbColor(msg.color);
          if (!color) return;

          const existing = cm.submissions.get(clientId);
          if (existing?.locked) return;

          cm.submissions.set(clientId, {
            color,
            locked: false,
            similarity: null,
            pointsEarned: 0,
          });
          break;
        }

        case 'color:submit': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const cm = room?.colorMatch;
          if (!room || !cm || cm.phase !== 'GUESSING') return;
          const color = sanitizeRgbColor(msg.color);
          if (!color) return;

          cm.submissions.set(clientId, {
            color,
            locked: true,
            similarity: null,
            pointsEarned: 0,
          });

          const allLocked = room.playerOrder.every(
            (pid) => cm.submissions.get(pid)?.locked
          );
          if (allLocked) {
            finalizeColorMatchRound(room.id);
          } else {
            broadcastRoomState(room);
          }
          break;
        }

        case 'ttt:move': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const ttt = room?.tictactoe;
          if (!room || !ttt || room.playerOrder.length < 2 || ttt.state.winner) {
            return;
          }
          const myMark: TttPlayerMark | null =
            ttt.xPlayerId === clientId
              ? 'X'
              : ttt.oPlayerId === clientId
              ? 'O'
              : ttt.tPlayerId === clientId
              ? 'T'
              : null;
          if (!myMark || ttt.state.turn !== myMark) return;
          const activeMarks: TttPlayerMark[] = [];
          if (ttt.xPlayerId) activeMarks.push('X');
          if (ttt.oPlayerId) activeMarks.push('O');
          if (ttt.tPlayerId) activeMarks.push('T');
          const idx = typeof msg.index === 'number' ? Math.floor(msg.index) : -1;
          const next = applyTicTacToeMove(ttt.state, idx, activeMarks);
          if (!next) return;
          ttt.state = next;
          if (next.winner === 'X' || next.winner === 'O' || next.winner === 'T') {
            const p = room.players.get(clientId);
            if (p) p.score += 1;
          }
          broadcastRoomState(room);
          if (next.winner) broadcastRoomList();
          break;
        }

        case 'c4:move': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const c4 = room?.connect4;
          if (!room || !c4 || room.playerOrder.length < 2 || c4.state.winner) {
            return;
          }
          const myColor: C4Color | null =
            c4.redPlayerId === clientId
              ? 'R'
              : c4.yellowPlayerId === clientId
              ? 'Y'
              : c4.greenPlayerId === clientId
              ? 'G'
              : null;
          if (!myColor || c4.state.turn !== myColor) return;
          const activeColors: C4Color[] = [];
          if (c4.redPlayerId) activeColors.push('R');
          if (c4.yellowPlayerId) activeColors.push('Y');
          if (c4.greenPlayerId) activeColors.push('G');
          const col = typeof msg.col === 'number' ? Math.floor(msg.col) : -1;
          const next = applyConnect4Move(c4.state, col, activeColors);
          if (!next) return;
          c4.state = next;
          if (next.winner === 'R' || next.winner === 'Y' || next.winner === 'G') {
            const p = room.players.get(clientId);
            if (p) p.score += 1;
          }
          broadcastRoomState(room);
          if (next.winner) broadcastRoomList();
          break;
        }

        case 'checkers:move': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const ck = room?.checkers;
          if (!room || !ck || room.playerOrder.length < 2 || ck.state.winner) {
            return;
          }
          const myColor: CheckersColor | null =
            ck.whitePlayerId === clientId
              ? 'w'
              : ck.blackPlayerId === clientId
              ? 'b'
              : null;
          if (!myColor || ck.state.turn !== myColor) return;
          const from = msg.from as { row?: number; col?: number } | undefined;
          const to = msg.to as { row?: number; col?: number } | undefined;
          if (
            !from ||
            !to ||
            typeof from.row !== 'number' ||
            typeof from.col !== 'number' ||
            typeof to.row !== 'number' ||
            typeof to.col !== 'number'
          ) {
            return;
          }
          const move: CheckersMove = {
            from: { row: Math.floor(from.row), col: Math.floor(from.col) },
            to: { row: Math.floor(to.row), col: Math.floor(to.col) },
          };
          const next = applyCheckersMove(ck.state, move);
          if (!next) return;
          ck.state = next;
          if (next.winner) {
            const p = room.players.get(clientId);
            if (p) p.score += 1;
          }
          broadcastRoomState(room);
          if (next.winner) broadcastRoomList();
          break;
        }

        case 'memory:flip': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const mem = room?.memoryOnline;
          if (!room || !mem || mem.phase !== 'PLAYING' || mem.locked) return;
          const activeId =
            room.playerOrder[mem.turnIndex % room.playerOrder.length];
          if (activeId !== clientId) return;

          const idx = typeof msg.index === 'number' ? Math.floor(msg.index) : -1;
          if (
            idx < 0 ||
            idx >= mem.deck.length ||
            mem.matchedIndices.includes(idx) ||
            mem.flippedIndices.includes(idx)
          ) {
            return;
          }

          mem.flippedIndices.push(idx);
          if (mem.flippedIndices.length < 2) {
            broadcastRoomState(room);
            return;
          }

          const [a, b] = mem.flippedIndices;
          if (mem.deck[a] === mem.deck[b]) {
            mem.matchedIndices.push(a, b);
            mem.flippedIndices = [];
            const player = room.players.get(clientId);
            if (player) player.score += 100;
            if (mem.matchedIndices.length >= mem.deck.length) {
              mem.phase = 'FINISHED';
              broadcastRoomState(room);
              broadcastRoomList();
            } else {
              broadcastRoomState(room);
            }
          } else {
            mem.locked = true;
            broadcastRoomState(room);
            const roomId = room.id;
            mem.flipTimer = setTimeout(() => {
              const latest = rooms.get(roomId);
              const latestMem = latest?.memoryOnline;
              if (!latest || !latestMem) return;
              latestMem.flippedIndices = [];
              latestMem.locked = false;
              if (latest.playerOrder.length > 0) {
                latestMem.turnIndex =
                  (latestMem.turnIndex + 1) % latest.playerOrder.length;
              }
              broadcastRoomState(latest);
            }, 850);
          }
          break;
        }

        case 'rocket:input': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const rl = room?.rocketLeague;
          if (!room || !rl || rl.match.phase !== 'PLAYING') return;
          if (clientId !== rl.p1Id && clientId !== rl.p2Id) return;
          rl.inputs.set(clientId, sanitizeRocketInput(msg));
          break;
        }

        case 'raft:cast': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const rd = room?.raftDuel;
          if (!room || !rd || rd.state.phase !== 'PLAYING') return;
          const side: 1 | 2 | null =
            clientId === rd.p1Id ? 1 : clientId === rd.p2Id ? 2 : null;
          if (!side) return;
          const x = typeof msg.x === 'number' && Number.isFinite(msg.x) ? msg.x : 180;
          const y = typeof msg.y === 'number' && Number.isFinite(msg.y) ? msg.y : 220;
          if (castRaftLine(rd.state, side, x, y)) {
            emitRaftFrame(room);
          }
          break;
        }

        case 'raft:use': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const rd = room?.raftDuel;
          if (!room || !rd || rd.state.phase !== 'PLAYING') return;
          const side: 1 | 2 | null =
            clientId === rd.p1Id ? 1 : clientId === rd.p2Id ? 2 : null;
          if (!side) return;
          const slot = typeof msg.slot === 'number' ? Math.floor(msg.slot) : -1;
          if (useRaftInventorySlot(rd.state, side, slot)) {
            emitRaftFrame(room);
          }
          break;
        }

        case 'monopoly:settings': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const m = room?.monopoly;
          if (!room || !m || m.phase !== 'LOBBY') return;
          if (!room.players.get(clientId)?.isHost) return;
          if (msg.startingCash !== undefined) {
            m.startingCash = sanitizeStartingCash(msg.startingCash);
            for (const mp of m.players) {
              mp.cash = m.startingCash;
            }
          }
          if (msg.maxPlayers !== undefined) {
            const desired = sanitizeMaxPlayers(msg.maxPlayers);
            const nextMax = Math.max(m.players.length, desired);
            m.maxPlayers = nextMax;
            room.maxPlayers = nextMax;
          }
          if (msg.mapId !== undefined) {
            m.mapId = sanitizeMonopolyMap(msg.mapId, m.mapId);
          }
          broadcastRoomState(room);
          broadcastRoomList();
          break;
        }

        case 'monopoly:customize': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const m = room?.monopoly;
          if (!room || !m || m.phase !== 'LOBBY') return;
          const mp = m.players.find((p) => p.id === clientId);
          if (!mp) return;
          if (msg.color !== undefined) {
            mp.color = sanitizeMonopolyColor(msg.color, mp.color);
          }
          if (msg.token !== undefined) {
            mp.token = sanitizeMonopolyToken(msg.token, mp.token);
          }
          broadcastRoomState(room);
          break;
        }

        case 'monopoly:kick': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const m = room?.monopoly;
          if (!room || !m) return;
          if (!room.players.get(clientId)?.isHost) return;
          const targetId = sanitizeText(msg.targetId, 128, '');
          if (!targetId || targetId === clientId) return;
          const targetWs = clientSockets.get(targetId);
          if (!targetWs) return;
          const targetMeta = socketMeta.get(targetWs);
          if (!targetMeta || targetMeta.roomId !== room.id) return;
          sendJson(targetWs, { type: 'room:kicked', roomId: room.id });
          removeClientFromCurrentRoom(targetWs);
          const kickedUid = clientIdToUid.get(targetId);
          if (kickedUid) broadcastPresenceChange(kickedUid);
          break;
        }

        case 'monopoly:start': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const m = room?.monopoly;
          if (!room || !m || m.phase !== 'LOBBY') return;
          if (!room.players.get(clientId)?.isHost) return;
          if (m.players.length < 2) {
            sendJson(ws, {
              type: 'room:error',
              code: 'NEED_MORE_PLAYERS',
              message: 'Başlamaq üçün ən azı 2 oyunçu lazımdır.',
            });
            return;
          }
          room.monopoly = createMonopolyState(
            m.players.map((p) => ({
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              color: p.color,
              token: p.token,
              isBot: false,
              isHost: p.isHost,
            })),
            m.startingCash,
            m.maxPlayers,
            'PLAYING',
            m.mapId
          );
          room.monopoly.eventSeq = 1;
          room.monopoly.lastEvent = {
            id: 1,
            actorId: clientId,
            kind: 'start',
            text: 'Oyun başladı!',
          };
          broadcastRoomState(room);
          broadcastRoomList();
          break;
        }

        case 'monopoly:roll': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = rollMonopolyDice(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
            if (next.phase === 'FINISHED') broadcastRoomList();
          }
          break;
        }

        case 'monopoly:select_type': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const bt = msg.buildingType;
          if (bt !== 'house' && bt !== 'villa' && bt !== 'tower') return;
          const next = selectMonopolyBuildingType(
            room.monopoly,
            clientId,
            bt as MonopolyBuildingType
          );
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:toggle_perk': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const pk = msg.perkId;
          if (pk !== 'center' && pk !== 'market' && pk !== 'police') return;
          const next = toggleMonopolyBuildingPerk(
            room.monopoly,
            clientId,
            pk as MonopolyPerkId
          );
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:confirm_build': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = confirmMonopolyBuild(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:skip_build': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = skipMonopolyBuild(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:buy_market': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const tier = msg.tier;
          if (tier !== 'mini_market' && tier !== 'supermarket' && tier !== 'mall') return;
          const next = buyMonopolyMarket(room.monopoly, clientId, tier as MonopolyMarketTier);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:skip_market': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = skipMonopolyMarket(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:buy_jumper': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const dir = msg.direction === -1 ? -1 : 1;
          const steps = Number(msg.steps);
          if (!Number.isFinite(steps)) return;
          const next = buyMonopolyJumper(room.monopoly, clientId, dir, steps);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
            if (next.phase === 'FINISHED') broadcastRoomList();
          }
          break;
        }

        case 'monopoly:buy_teleport': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = buyMonopolyTeleport(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:execute_teleport': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const tileIndex = Number(msg.tileIndex);
          if (!Number.isFinite(tileIndex)) return;
          const next = executeMonopolyTeleport(room.monopoly, clientId, tileIndex);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
            if (next.phase === 'FINISHED') broadcastRoomList();
          }
          break;
        }

        case 'monopoly:buy_trap': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = buyMonopolyTrap(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:place_trap': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const tileIndex = Number(msg.tileIndex);
          if (!Number.isFinite(tileIndex)) return;
          const next = placeMonopolyTrap(room.monopoly, clientId, tileIndex);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:skip_market_shop': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = skipMonopolyMarketShop(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:swap_player': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly || typeof msg.targetPlayerId !== 'string') return;
          const next = resolveMonopolySwap(room.monopoly, clientId, msg.targetPlayerId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:skip_swap': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = skipMonopolySwap(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:rival_choice': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const choice = msg.choice === 'buyout' ? 'buyout' : msg.choice === 'stay' ? 'stay' : null;
          if (!choice) return;
          const next = resolveMonopolyRivalChoice(room.monopoly, clientId, choice);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
            if (next.phase === 'FINISHED') broadcastRoomList();
          }
          break;
        }

        case 'monopoly:pay_jail': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = payMonopolyJailFine(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'monopoly:end_turn': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.monopoly) return;
          const next = endMonopolyTurn(room.monopoly, clientId);
          if (next) {
            room.monopoly = next;
            broadcastRoomState(room);
          }
          break;
        }

        case 'g2048:progress': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const g = room?.game2048;
          if (!room || !g || g.phase !== 'PLAYING') return;
          const score =
            typeof msg.score === 'number'
              ? Math.max(0, Math.floor(msg.score))
              : 0;
          const maxTile =
            typeof msg.maxTile === 'number'
              ? Math.max(2, Math.floor(msg.maxTile))
              : 2;
          const gameOver = Boolean(msg.gameOver);
          g.progress.set(clientId, { score, maxTile, gameOver });
          const player = room.players.get(clientId);
          if (player) player.score = score;

          const allDone = room.playerOrder.every(
            (pid) => g.progress.get(pid)?.gameOver
          );
          if (allDone) {
            g.phase = 'FINISHED';
            clear2048Timer(room);
            broadcastRoomState(room);
            broadcastRoomList();
          } else {
            broadcastRoomState(room);
          }
          break;
        }

        case 'room:restart': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room) return;
          const player = room.players.get(clientId);
          if (!player?.isHost) return;

          clearRoomTimers(room);

          if (room.gameType === 'block_blast' && room.blockBlast) {
            const bb = room.blockBlast;
            bb.board = createEmptyBoard();
            bb.turnIndex = 0;
            bb.teamScore = 0;
            bb.combo = 0;
            bb.movesSinceLastClear = 0;
            bb.totalLinesCleared = 0;
            bb.colorStageIndex = 0;
            bb.gameOver = false;

            for (const p of room.players.values()) {
              p.score = 0;
              p.assignedPiece = generatePlayablePieceForBoard(
                bb.board,
                Math.random
              );
            }

            if (room.playerOrder.length >= 2) {
              scheduleBlockBlastTimeout(room);
            }
          } else if (room.gameType === 'chess' && room.chess) {
            if (room.playerOrder.length >= 3) {
              const queuedId = room.playerOrder.find(
                (pid) => room.players.get(pid)?.chessColor === null
              );
              const blackId = room.playerOrder.find(
                (pid) => room.players.get(pid)?.chessColor === 'b'
              );
              if (queuedId && blackId) {
                const qp = room.players.get(queuedId);
                const bp = room.players.get(blackId);
                if (qp && bp) {
                  bp.chessColor = null;
                  qp.chessColor = 'b';
                }
              }
            }
            room.chess.state = createInitialChessState();
            room.chess.status = 'PLAYING';
            room.chess.winner = null;
          } else if (room.gameType === 'color_match' && room.colorMatch) {
            for (const p of room.players.values()) {
              p.score = 0;
            }
            if (room.playerOrder.length >= 2) {
              startColorMatchRound(room, 1);
              return;
            } else {
              room.colorMatch.phase = 'WAITING';
              room.colorMatch.round = 1;
              room.colorMatch.targetColor = null;
              room.colorMatch.submissions.clear();
            }
          } else if (room.gameType === 'tictactoe' && room.tictactoe) {
            room.tictactoe.state = createTicTacToeState(
              room.tictactoe.tPlayerId ? 4 : 3
            );
          } else if (room.gameType === 'connect4' && room.connect4) {
            room.connect4.state = createConnect4State();
          } else if (room.gameType === 'checkers' && room.checkers) {
            if (room.playerOrder.length >= 3) {
              const queuedId = room.playerOrder.find(
                (pid) =>
                  pid !== room.checkers!.whitePlayerId &&
                  pid !== room.checkers!.blackPlayerId
              );
              if (queuedId) {
                room.checkers.blackPlayerId = queuedId;
              }
            }
            room.checkers.state = createCheckersState();
          } else if (room.gameType === 'memory' && room.memoryOnline) {
            for (const p of room.players.values()) p.score = 0;
            room.memoryOnline.deck = createShuffledMemoryDeck(Date.now());
            room.memoryOnline.flippedIndices = [];
            room.memoryOnline.matchedIndices = [];
            room.memoryOnline.turnIndex = 0;
            room.memoryOnline.locked = false;
            room.memoryOnline.phase =
              room.playerOrder.length >= 2 ? 'PLAYING' : 'WAITING';
          } else if (room.gameType === 'rocket_league' && room.rocketLeague) {
            if (room.playerOrder.length >= 3) {
              const queuedId = room.playerOrder.find(
                (pid) =>
                  pid !== room.rocketLeague!.p1Id &&
                  pid !== room.rocketLeague!.p2Id
              );
              if (queuedId) {
                room.rocketLeague.p2Id = queuedId;
              }
            }
            startRocketMatch(room);
            return;
          } else if (room.gameType === '2048' && room.game2048) {
            start2048Race(room);
            return;
          } else if (room.gameType === 'raft_duel' && room.raftDuel) {
            if (room.playerOrder.length >= 3) {
              const queuedId = room.playerOrder.find(
                (pid) =>
                  pid !== room.raftDuel!.p1Id && pid !== room.raftDuel!.p2Id
              );
              if (queuedId) {
                room.raftDuel.p2Id = queuedId;
              }
            }
            startRaftMatch(room);
            return;
          } else if (room.gameType === 'monopoly' && room.monopoly) {
            const m = room.monopoly;
            room.monopoly = createMonopolyState(
              m.players.map((p) => ({
                id: p.id,
                name: p.name,
                avatarId: p.avatarId,
                color: p.color,
                token: p.token,
                isBot: false,
                isHost: Boolean(room.players.get(p.id)?.isHost),
              })),
              m.startingCash,
              m.maxPlayers,
              m.players.length >= 2 ? 'PLAYING' : 'LOBBY',
              m.mapId
            );
          }

          broadcastToRoom(room, {
            type: 'room:restarted',
            room: serializeRoomDetail(room),
          });
          broadcastRoomList();
          break;
        }

        case 'room:leave': {
          removeClientFromCurrentRoom(ws);
          sendJson(ws, { type: 'room:left' });
          const uid = clientIdToUid.get(clientId);
          if (uid) broadcastPresenceChange(uid);
          break;
        }

        case 'presence:sync': {
          const uid = sanitizeText(msg.uid, 128, '');
          if (!uid) return;
          const prevUid = clientIdToUid.get(clientId);
          if (prevUid && prevUid !== uid) {
            const oldEntry = uidToPresence.get(prevUid);
            if (oldEntry && oldEntry.clientId === clientId) {
              uidToPresence.delete(prevUid);
              broadcastPresenceChange(prevUid);
            }
          }

          const rawGameType = msg.gameType;
          const gameType =
            typeof rawGameType === 'string' && VALID_GAME_TYPES.has(rawGameType)
              ? (rawGameType as RoomGameType)
              : null;
          const friendList = Array.isArray(msg.friendUids)
            ? msg.friendUids
                .filter((id): id is string => typeof id === 'string' && id.length > 0)
                .slice(0, 100)
            : [];

          const entry: UserPresenceEntry = {
            uid,
            clientId,
            username: sanitizeText(msg.username, 24, 'player'),
            displayName: sanitizeText(msg.displayName, 24, 'Player'),
            avatarId: sanitizeText(msg.avatarId, 24, 'crown'),
            avatarColor: sanitizeText(msg.avatarColor, 16, '#FFD22E'),
            friendUids: new Set(friendList),
            gameType,
            roomId: meta.roomId,
          };

          clientIdToUid.set(clientId, uid);
          uidToPresence.set(uid, entry);
          broadcastPresenceChange(uid);
          break;
        }

        case 'group:invite': {
          const fromUid = clientIdToUid.get(clientId);
          const fromEntry = fromUid ? uidToPresence.get(fromUid) : undefined;
          if (!fromUid || !fromEntry) return;

          const targetUid = sanitizeText(msg.targetUid, 128, '');
          const targetEntry = uidToPresence.get(targetUid);
          if (!targetEntry) {
            sendJson(ws, { type: 'group:invite_declined' });
            return;
          }
          const targetWs = clientSockets.get(targetEntry.clientId);
          const targetMeta = targetWs ? socketMeta.get(targetWs) : undefined;
          if (!targetWs || !targetMeta || targetWs.readyState !== WebSocket.OPEN) {
            sendJson(ws, { type: 'group:invite_declined' });
            return;
          }

          const senderRoom = meta.roomId ? rooms.get(meta.roomId) : null;
          const targetRoom = targetMeta.roomId ? rooms.get(targetMeta.roomId) : null;

          // If the sender is already inside a room, invite the target friend INTO senderRoom
          if (senderRoom && (!targetRoom || targetRoom.id !== senderRoom.id)) {
            if (senderRoom.players.size >= senderRoom.maxPlayers) {
              sendJson(ws, {
                type: 'room:error',
                code: 'ROOM_FULL',
                message: 'Otaq artıq doludur.',
              });
              return;
            }
            const requestId = crypto.randomUUID();
            const inviteRecord: PendingGroupInvite = {
              requestId,
              kind: 'invite',
              fromUid,
              fromClientId: clientId,
              fromUsername: fromEntry.username,
              fromDisplayName: fromEntry.displayName,
              fromAvatarId: fromEntry.avatarId,
              fromAvatarColor: fromEntry.avatarColor,
              targetUid,
              targetClientId: targetEntry.clientId,
              gameType: senderRoom.gameType,
              roomId: senderRoom.id,
              createdAt: Date.now(),
            };
            pendingGroupInvites.set(requestId, inviteRecord);
            sendJson(targetWs, {
              type: 'group:invite_received',
              invite: {
                requestId: inviteRecord.requestId,
                kind: inviteRecord.kind,
                fromUid: inviteRecord.fromUid,
                fromUsername: inviteRecord.fromUsername,
                fromDisplayName: inviteRecord.fromDisplayName,
                fromAvatarId: inviteRecord.fromAvatarId,
                fromAvatarColor: inviteRecord.fromAvatarColor,
                gameType: inviteRecord.gameType,
                roomId: inviteRecord.roomId,
                createdAt: inviteRecord.createdAt,
              },
            });
            sendJson(ws, {
              type: 'group:invite_sent',
              targetUid,
              requestId,
            });
            return;
          }

          const resolvedGameType = targetRoom
            ? targetRoom.gameType
            : targetEntry.gameType ?? sanitizeGameType(msg.gameType);
          if (!resolvedGameType) {
            sendJson(ws, { type: 'group:invite_declined' });
            return;
          }
          if (targetRoom && targetRoom.players.size >= targetRoom.maxPlayers) {
            sendJson(ws, {
              type: 'room:error',
              code: 'ROOM_FULL',
              message: 'Otaq artıq doludur.',
            });
            return;
          }

          const kind: 'invite' | 'join_request' =
            targetRoom && targetRoom.players.size >= 2 ? 'join_request' : 'invite';
          const requestId = crypto.randomUUID();
          const inviteRecord: PendingGroupInvite = {
            requestId,
            kind,
            fromUid,
            fromClientId: clientId,
            fromUsername: fromEntry.username,
            fromDisplayName: fromEntry.displayName,
            fromAvatarId: fromEntry.avatarId,
            fromAvatarColor: fromEntry.avatarColor,
            targetUid,
            targetClientId: targetEntry.clientId,
            gameType: resolvedGameType,
            roomId: targetRoom ? targetRoom.id : null,
            createdAt: Date.now(),
          };
          pendingGroupInvites.set(requestId, inviteRecord);

          sendJson(targetWs, {
            type: 'group:invite_received',
            invite: {
              requestId: inviteRecord.requestId,
              kind: inviteRecord.kind,
              fromUid: inviteRecord.fromUid,
              fromUsername: inviteRecord.fromUsername,
              fromDisplayName: inviteRecord.fromDisplayName,
              fromAvatarId: inviteRecord.fromAvatarId,
              fromAvatarColor: inviteRecord.fromAvatarColor,
              gameType: inviteRecord.gameType,
              roomId: inviteRecord.roomId,
              createdAt: inviteRecord.createdAt,
            },
          });
          sendJson(ws, {
            type: 'group:invite_sent',
            targetUid,
            requestId,
          });
          break;
        }

        case 'group:respond': {
          const requestId = sanitizeText(msg.requestId, 80, '');
          const accept = Boolean(msg.accept);
          const invite = pendingGroupInvites.get(requestId);
          if (!invite) return;

          const responderUid = clientIdToUid.get(clientId);
          if (!responderUid || responderUid !== invite.targetUid) return;
          pendingGroupInvites.delete(requestId);

          const senderWs = clientSockets.get(invite.fromClientId);
          if (!senderWs || senderWs.readyState !== WebSocket.OPEN) {
            return;
          }

          if (!accept) {
            sendJson(senderWs, {
              type: 'group:invite_declined',
              requestId,
            });
            return;
          }

          const targetEntry = uidToPresence.get(invite.targetUid);
          const senderEntry = uidToPresence.get(invite.fromUid);
          const targetName = sanitizeText(
            targetEntry?.displayName ?? targetEntry?.username,
            20,
            'Oyunçu 1'
          );
          const senderName = sanitizeText(
            senderEntry?.displayName ?? invite.fromDisplayName ?? invite.fromUsername,
            20,
            'Oyunçu 2'
          );

          // If the invite points to an existing room where the SENDER is seated, join the RESPONDER into it
          const invitedRoom = invite.roomId ? rooms.get(invite.roomId) : null;
          if (
            invitedRoom &&
            invite.kind === 'invite' &&
            invitedRoom.players.has(invite.fromClientId)
          ) {
            if (invitedRoom.players.size >= invitedRoom.maxPlayers) {
              sendJson(ws, {
                type: 'room:error',
                code: 'ROOM_FULL',
                message: 'Otaq artıq doludur.',
              });
              return;
            }
            if (
              invitedRoom.gameType === 'monopoly' &&
              invitedRoom.monopoly &&
              invitedRoom.monopoly.phase !== 'LOBBY'
            ) {
              sendJson(ws, {
                type: 'room:error',
                code: 'GAME_IN_PROGRESS',
                message: 'Oyun artıq başlayıb.',
              });
              return;
            }
            addPlayerToRoomInternal(ws, invitedRoom, targetName);
            sendJson(ws, {
              type: 'room:joined',
              room: serializeRoomDetail(invitedRoom),
              serverNow: Date.now(),
            });
            broadcastRoomState(invitedRoom);
            broadcastRoomList();
            broadcastPresenceForRoom(invitedRoom);
            return;
          }

          const currentTargetRoom = meta.roomId ? rooms.get(meta.roomId) : null;
          if (currentTargetRoom) {
            if (currentTargetRoom.players.size >= currentTargetRoom.maxPlayers) {
              sendJson(senderWs, {
                type: 'room:error',
                code: 'ROOM_FULL',
                message: 'Otaq artıq doludur.',
              });
              return;
            }
            addPlayerToRoomInternal(senderWs, currentTargetRoom, senderName);
            sendJson(senderWs, {
              type: 'room:joined',
              room: serializeRoomDetail(currentTargetRoom),
              serverNow: Date.now(),
            });
            broadcastRoomState(currentTargetRoom);
            broadcastRoomList();
            broadcastPresenceForRoom(currentTargetRoom);
            return;
          }

          const room = createRoomInternal(ws, {
            roomName: `${targetName} · ${senderName}`.slice(0, 32),
            playerName: targetName,
            gameType: invite.gameType,
            isPrivate: true,
            passcode: crypto.randomBytes(6).toString('hex'),
          });
          if (!room) return;

          addPlayerToRoomInternal(senderWs, room, senderName);
          const detail = serializeRoomDetail(room);
          const nowMs = Date.now();
          sendJson(ws, {
            type: 'room:joined',
            room: detail,
            serverNow: nowMs,
          });
          sendJson(senderWs, {
            type: 'room:joined',
            room: detail,
            serverNow: nowMs,
          });
          broadcastRoomList();
          broadcastPresenceForRoom(room);
          break;
        }

        default:
          break;
      }
    });

    ws.on('close', () => {
      removeClientFromCurrentRoom(ws);
      clientSockets.delete(clientId);
      const uid = clientIdToUid.get(clientId);
      clientIdToUid.delete(clientId);
      if (uid) {
        const entry = uidToPresence.get(uid);
        if (entry && entry.clientId === clientId) {
          uidToPresence.delete(uid);
          for (const [reqId, inv] of pendingGroupInvites.entries()) {
            if (inv.fromUid === uid || inv.targetUid === uid) {
              pendingGroupInvites.delete(reqId);
              const peerCid =
                inv.fromUid === uid ? inv.targetClientId : inv.fromClientId;
              const peerWs = clientSockets.get(peerCid);
              if (peerWs) {
                sendJson(peerWs, {
                  type: 'group:invite_expired',
                  requestId: reqId,
                });
              }
            }
          }
          broadcastPresenceChange(uid);
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Blok Blast server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
