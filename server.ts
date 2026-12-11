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
  type CheckersColor,
  type CheckersMove,
  type CheckersState,
  type Connect4State,
  type TicTacToeState,
  applyCheckersMove,
  applyConnect4Move,
  applyTicTacToeMove,
  createCheckersState,
  createConnect4State,
  createShuffledMemoryDeck,
  createTicTacToeState,
} from './src/game/miniGamesCore.js';
import {
  BlockId,
  type MinecraftEdit,
  applyWorldEdit,
  computeTntExplosionEdits,
  createMinecraftWorldData,
  getBlock,
  isInsideWorld,
} from './src/game/minecraftCore.js';
import {
  EMPTY_ROCKET_INPUT,
  type RocketInput,
  type RocketMatchState,
  createRocketMatchState,
  sanitizeRocketInput,
  stepRocketMatch,
} from './src/game/rocketLeagueCore.js';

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
}

interface Connect4RoomState {
  state: Connect4State;
  redPlayerId: string | null;
  yellowPlayerId: string | null;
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

interface MinecraftRoomState {
  seed: number;
  blocks: Uint8Array;
  edits: Map<string, MinecraftEdit>;
}

interface RocketLeagueRoomState {
  match: RocketMatchState;
  p1Id: string | null;
  p2Id: string | null;
  inputs: Map<string, RocketInput>;
  tickTimer: NodeJS.Timeout | null;
  lastTickAt: number;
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
  minecraft: MinecraftRoomState | null;
  rocketLeague: RocketLeagueRoomState | null;
  game2048: Game2048RoomState | null;
}

interface ClientMeta {
  clientId: string;
  roomId: string | null;
}

const rooms = new Map<string, Room>();
const clientSockets = new Map<string, WebSocket>();
const socketMeta = new WeakMap<WebSocket, ClientMeta>();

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
  'minecraft',
  'rocket_league',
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
    gameType === 'rocket_league'
  ) {
    return 2;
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
  return false;
}

function serializeRoomSummary(room: Room) {
  const host = Array.from(room.players.values()).find((p) => p.isHost);
  return {
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    hostName: host?.name ?? 'Oyunçu',
    playerCount: room.players.size,
    maxPlayers: room.maxPlayers,
    status: isRoomGameOver(room) ? ('GAME_OVER' as const) : ('PLAYING' as const),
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
  const mc = room.minecraft;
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
        }
      : null,
    // Connect Four
    connect4: room.connect4
      ? {
          state: room.connect4.state,
          redPlayerId: room.connect4.redPlayerId,
          yellowPlayerId: room.connect4.yellowPlayerId,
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
    // Minecraft 3D Sandbox
    minecraft: mc
      ? {
          seed: mc.seed,
          edits: Array.from(mc.edits.values()),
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
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoomList() {
  const list = Array.from(rooms.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(serializeRoomSummary);

  for (const ws of clientSockets.values()) {
    sendJson(ws, { type: 'room:list', rooms: list });
  }
}

function broadcastToRoom(room: Room, payload: Record<string, unknown>) {
  const fullPayload = { ...payload, serverNow: Date.now() };
  for (const playerId of room.players.keys()) {
    const ws = clientSockets.get(playerId);
    if (ws) {
      sendJson(ws, fullPayload);
    }
  }
}

function broadcastRoomState(room: Room) {
  broadcastToRoom(room, {
    type: 'room:state',
    room: serializeRoomDetail(room),
  });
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

function initMinecraftRoomState(seed: number): MinecraftRoomState {
  const data = createMinecraftWorldData(seed);
  return {
    seed,
    blocks: data.blocks,
    edits: new Map(),
  };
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
    stepRocketMatch(latestRl.match, i1, i2, dtSec);

    if (latestRl.p1Id) {
      const p1 = latest.players.get(latestRl.p1Id);
      if (p1) p1.score = latestRl.match.score1;
    }
    if (latestRl.p2Id) {
      const p2 = latest.players.get(latestRl.p2Id);
      if (p2) p2.score = latestRl.match.score2;
    }

    broadcastRoomState(latest);

    if (prevPhase !== 'FINISHED' && latestRl.match.phase === 'FINISHED') {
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
    if (room.rocketLeague.p1Id === meta.clientId) room.rocketLeague.p1Id = null;
    if (room.rocketLeague.p2Id === meta.clientId) room.rocketLeague.p2Id = null;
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
  } else if (room.gameType === 'tictactoe' && room.tictactoe) {
    if (room.tictactoe.xPlayerId === meta.clientId) room.tictactoe.xPlayerId = null;
    if (room.tictactoe.oPlayerId === meta.clientId) room.tictactoe.oPlayerId = null;
  } else if (room.gameType === 'connect4' && room.connect4) {
    if (room.connect4.redPlayerId === meta.clientId) room.connect4.redPlayerId = null;
    if (room.connect4.yellowPlayerId === meta.clientId) room.connect4.yellowPlayerId = null;
  } else if (room.gameType === 'checkers' && room.checkers) {
    if (room.checkers.whitePlayerId === meta.clientId) room.checkers.whitePlayerId = null;
    if (room.checkers.blackPlayerId === meta.clientId) room.checkers.blackPlayerId = null;
  }

  broadcastRoomState(room);
  broadcastRoomList();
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
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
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

          removeClientFromCurrentRoom(ws);
          const gameType = sanitizeGameType(msg.gameType);
          const playerName = sanitizeText(msg.playerName, 20, 'Player');
          const roomName = sanitizeText(msg.roomName, 32, `${playerName} Room`);
          const roomId = crypto.randomBytes(3).toString('hex').toUpperCase();

          const salt = isPrivate ? crypto.randomBytes(16).toString('hex') : null;
          const hash = isPrivate && salt ? hashPasscode(passcode, salt) : null;

          const bbBoard = createEmptyBoard();
          const mcSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
          const room: Room = {
            id: roomId,
            name: roomName,
            gameType,
            maxPlayers: getMaxPlayersForGame(gameType),
            createdAt: Date.now(),
            isPrivate,
            passcodeSalt: salt,
            passcodeHash: hash,
            playerOrder: [clientId],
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
                    state: createTicTacToeState(),
                    xPlayerId: clientId,
                    oPlayerId: null,
                  }
                : null,
            connect4:
              gameType === 'connect4'
                ? {
                    state: createConnect4State(),
                    redPlayerId: clientId,
                    yellowPlayerId: null,
                  }
                : null,
            checkers:
              gameType === 'checkers'
                ? {
                    state: createCheckersState(),
                    whitePlayerId: clientId,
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
            minecraft:
              gameType === 'minecraft'
                ? initMinecraftRoomState(mcSeed)
                : null,
            rocketLeague:
              gameType === 'rocket_league'
                ? {
                    match: createRocketMatchState('WAITING'),
                    p1Id: clientId,
                    p2Id: null,
                    inputs: new Map(),
                    tickTimer: null,
                    lastTickAt: Date.now(),
                  }
                : null,
            game2048:
              gameType === '2048'
                ? {
                    phase: 'WAITING',
                    seed: Math.floor(Math.random() * 1_000_000_000) + 1,
                    deadline: null,
                    raceTimer: null,
                    progress: new Map([[clientId, { score: 0, maxTile: 2, gameOver: false }]]),
                  }
                : null,
          };

          room.players.set(clientId, {
            id: clientId,
            name: playerName,
            score: 0,
            isHost: true,
            assignedPiece: generatePlayablePieceForBoard(bbBoard, Math.random),
            chessColor: gameType === 'chess' ? 'w' : null,
          });

          rooms.set(roomId, room);
          meta.roomId = roomId;

          sendJson(ws, {
            type: 'room:joined',
            room: serializeRoomDetail(room),
            serverNow: Date.now(),
          });
          broadcastRoomList();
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

          const candidatePasscode = sanitizePasscode(msg.passcode);
          if (!verifyPasscode(room, candidatePasscode)) {
            sendJson(ws, {
              type: 'room:error',
              code: 'INVALID_PASSCODE',
              message: 'Otaq kodu yanlışdır.',
            });
            return;
          }

          removeClientFromCurrentRoom(ws);
          const playerName = sanitizeText(msg.playerName, 20, 'Oyunçu');

          let assignedChessColor: PieceColor | null = null;
          if (room.gameType === 'chess') {
            const hasWhite = Array.from(room.players.values()).some(
              (p) => p.chessColor === 'w'
            );
            assignedChessColor = hasWhite ? 'b' : 'w';
          }

          room.players.set(clientId, {
            id: clientId,
            name: playerName,
            score: 0,
            isHost: false,
            assignedPiece: generatePlayablePieceForBoard(
              room.blockBlast?.board ?? createEmptyBoard(),
              Math.random
            ),
            chessColor: assignedChessColor,
          });
          if (!room.playerOrder.includes(clientId)) {
            room.playerOrder.push(clientId);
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
            if (!room.tictactoe.xPlayerId) room.tictactoe.xPlayerId = clientId;
            else if (!room.tictactoe.oPlayerId) room.tictactoe.oPlayerId = clientId;
          } else if (room.gameType === 'connect4' && room.connect4) {
            if (!room.connect4.redPlayerId) room.connect4.redPlayerId = clientId;
            else if (!room.connect4.yellowPlayerId) room.connect4.yellowPlayerId = clientId;
          } else if (room.gameType === 'checkers' && room.checkers) {
            if (!room.checkers.whitePlayerId) room.checkers.whitePlayerId = clientId;
            else if (!room.checkers.blackPlayerId) room.checkers.blackPlayerId = clientId;
          } else if (room.gameType === 'memory' && room.memoryOnline) {
            if (
              room.playerOrder.length >= 2 &&
              room.memoryOnline.phase === 'WAITING'
            ) {
              room.memoryOnline.phase = 'PLAYING';
            }
          } else if (room.gameType === 'rocket_league' && room.rocketLeague) {
            if (!room.rocketLeague.p1Id) room.rocketLeague.p1Id = clientId;
            else if (!room.rocketLeague.p2Id) room.rocketLeague.p2Id = clientId;
            if (
              room.playerOrder.length >= 2 &&
              room.rocketLeague.p1Id &&
              room.rocketLeague.p2Id &&
              room.rocketLeague.match.phase === 'WAITING'
            ) {
              startRocketMatch(room);
            }
          } else if (room.gameType === '2048' && room.game2048) {
            room.game2048.progress.set(clientId, {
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
          }

          sendJson(ws, {
            type: 'room:joined',
            room: serializeRoomDetail(room),
            serverNow: Date.now(),
          });
          broadcastRoomState(room);
          broadcastRoomList();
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
          const myMark =
            ttt.xPlayerId === clientId
              ? 'X'
              : ttt.oPlayerId === clientId
              ? 'O'
              : null;
          if (!myMark || ttt.state.turn !== myMark) return;
          const idx = typeof msg.index === 'number' ? Math.floor(msg.index) : -1;
          const next = applyTicTacToeMove(ttt.state, idx);
          if (!next) return;
          ttt.state = next;
          if (next.winner === 'X' || next.winner === 'O') {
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
          const myColor =
            c4.redPlayerId === clientId
              ? 'R'
              : c4.yellowPlayerId === clientId
              ? 'Y'
              : null;
          if (!myColor || c4.state.turn !== myColor) return;
          const col = typeof msg.col === 'number' ? Math.floor(msg.col) : -1;
          const next = applyConnect4Move(c4.state, col);
          if (!next) return;
          c4.state = next;
          if (next.winner === 'R' || next.winner === 'Y') {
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

        case 'mc:edit': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          const mc = room?.minecraft;
          if (!room || !mc) return;
          const x = typeof msg.x === 'number' ? Math.floor(msg.x) : 999;
          const y = typeof msg.y === 'number' ? Math.floor(msg.y) : 999;
          const z = typeof msg.z === 'number' ? Math.floor(msg.z) : 999;
          const blockId =
            typeof msg.blockId === 'number' ? Math.floor(msg.blockId) : -1;
          if (!isInsideWorld(x, y, z) || y <= 0 || y >= 31) return;
          if (blockId < 0 || blockId > BlockId.WoolGreen) return;

          const existing = getBlock(mc.blocks, x, y, z);
          let editsToApply: MinecraftEdit[];
          if (existing === BlockId.TNT && blockId === BlockId.Air) {
            editsToApply = computeTntExplosionEdits(mc.blocks, x, y, z);
          } else {
            editsToApply = [{ x, y, z, blockId }];
          }

          const appliedAll: MinecraftEdit[] = [];
          for (const ed of editsToApply) {
            const res = applyWorldEdit(mc.blocks, ed);
            for (const item of res) {
              mc.edits.set(`${item.x},${item.y},${item.z}`, item);
              appliedAll.push(item);
            }
          }

          if (appliedAll.length > 0) {
            const p = room.players.get(clientId);
            if (p && blockId === BlockId.Air) {
              p.score += appliedAll.length;
            }
            broadcastToRoom(room, {
              type: 'mc:edited',
              actorId: clientId,
              actorScore: p?.score ?? 0,
              edits: appliedAll,
            });
          }
          break;
        }

        case 'mc:pos': {
          if (!meta.roomId) return;
          const room = rooms.get(meta.roomId);
          if (!room?.minecraft) return;
          if (
            typeof msg.x !== 'number' ||
            typeof msg.y !== 'number' ||
            typeof msg.z !== 'number' ||
            typeof msg.yaw !== 'number' ||
            typeof msg.pitch !== 'number'
          ) {
            return;
          }
          const payload = {
            type: 'mc:peer_pos',
            clientId,
            x: msg.x,
            y: msg.y,
            z: msg.z,
            yaw: msg.yaw,
            pitch: msg.pitch,
          };
          for (const pid of room.playerOrder) {
            if (pid === clientId) continue;
            const peerWs = clientSockets.get(pid);
            if (peerWs) sendJson(peerWs, payload);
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
            room.tictactoe.state = createTicTacToeState();
          } else if (room.gameType === 'connect4' && room.connect4) {
            room.connect4.state = createConnect4State();
          } else if (room.gameType === 'checkers' && room.checkers) {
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
          } else if (room.gameType === 'minecraft' && room.minecraft) {
            for (const p of room.players.values()) p.score = 0;
            const nextSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
            room.minecraft = initMinecraftRoomState(nextSeed);
          } else if (room.gameType === 'rocket_league' && room.rocketLeague) {
            startRocketMatch(room);
            return;
          } else if (room.gameType === '2048' && room.game2048) {
            start2048Race(room);
            return;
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
          break;
        }

        default:
          break;
      }
    });

    ws.on('close', () => {
      removeClientFromCurrentRoom(ws);
      clientSockets.delete(clientId);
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
