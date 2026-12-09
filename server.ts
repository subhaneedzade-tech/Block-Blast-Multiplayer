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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const BLOCK_BLAST_TURN_MS = 15_000;
const COLOR_SHOW_MS = 3_000;
const COLOR_GUESS_MS = 15_000;
const COLOR_RESULT_MS = 5_000;
const COLOR_MAX_ROUNDS = 5;
const COLOR_STAGE_COUNT = 7;

export type RoomGameType = 'block_blast' | 'chess' | 'color_match';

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

function sanitizeGameType(raw: unknown): RoomGameType {
  if (raw === 'chess' || raw === 'color_match' || raw === 'block_blast') {
    return raw;
  }
  return 'block_blast';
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

// ---------- ROOM CLEANUP ON LEAVE ----------

function clearRoomTimers(room: Room) {
  clearBlockBlastTimer(room);
  clearColorMatchTimer(room);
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
          const room: Room = {
            id: roomId,
            name: roomName,
            gameType,
            maxPlayers: gameType === 'chess' ? 2 : 4,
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
