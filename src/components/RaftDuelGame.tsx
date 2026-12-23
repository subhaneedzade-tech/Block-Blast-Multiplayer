import {
  ArrowLeft,
  Bot,
  Crown,
  Heart,
  LogOut,
  RotateCcw,
  Shield,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import {
  RAFT_H,
  RAFT_INVENTORY_SIZE,
  RAFT_ITEMS,
  RAFT_MAX_HP,
  RAFT_MAX_SHIELD,
  RAFT_P1_Y,
  RAFT_P2_Y,
  RAFT_W,
  type RaftBotDifficulty,
  type RaftCompactFrame,
  type RaftDuelState,
  type RaftItemId,
  applyRaftFrame,
  castRaftLine,
  createRaftBotBrain,
  createRaftDuelState,
  stepRaftBot,
  stepRaftDuel,
  useRaftInventorySlot,
} from '../game/raftDuelCore';
import { haptics, soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

interface RaftDuelGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendRaftCast?: (x: number, y: number) => void;
  onSendRaftUse?: (slot: number) => void;
  subscribeRaftFrame?: (
    listener: (frame: RaftCompactFrame) => void
  ) => () => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

interface WaterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  outline?: boolean;
}

interface RippleWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingBadge {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function RaftItemSvg({
  item,
  className = 'w-7 h-7',
}: {
  item: RaftItemId;
  className?: string;
}) {
  switch (item) {
    case 'rocket':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <g transform="rotate(-38 18 18)">
            <path
              d="M18 3 C23 8 24 16 24 23 L12 23 C12 16 13 8 18 3 Z"
              fill="#FF5A4E"
              stroke="#131C33"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M12 18 L7 25 L12 24 Z M24 18 L29 25 L24 24 Z"
              fill="#FFD22E"
              stroke="#131C33"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle
              cx="18"
              cy="14"
              r="3.2"
              fill="#8CF0FF"
              stroke="#131C33"
              strokeWidth="2"
            />
            <path
              d="M15 24 L18 32 L21 24 Z"
              fill="#FF8E2B"
              stroke="#131C33"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );
    case 'bomb':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M21 10 C22 6 26 5 28 7"
            fill="none"
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="29" cy="6.5" r="3" fill="#FFD22E" stroke="#131C33" strokeWidth="1.6" />
          <rect
            x="14"
            y="8.5"
            width="8"
            height="4"
            rx="1.5"
            fill="#64748B"
            stroke="#131C33"
            strokeWidth="2"
          />
          <circle
            cx="17.5"
            cy="21.5"
            r="10"
            fill="#1E293B"
            stroke="#131C33"
            strokeWidth="2.5"
          />
          <circle cx="14" cy="17.5" r="2.5" fill="#94A3B8" />
        </svg>
      );
    case 'harpoon':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <g transform="rotate(-40 18 18)">
            <line
              x1="18"
              y1="6"
              x2="18"
              y2="31"
              stroke="#131C33"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <line
              x1="18"
              y1="6"
              x2="18"
              y2="31"
              stroke="#94A3B8"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M18 3 L24 14 L18 11 L12 14 Z"
              fill="#06D6FA"
              stroke="#131C33"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );
    case 'pistol':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M6 12 H28 V19 H17 L14 29 H8.5 L11.5 19 H6 Z"
            fill="#FFD22E"
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect
            x="25"
            y="13.5"
            width="5"
            height="4"
            rx="1"
            fill="#FF5A4E"
            stroke="#131C33"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'medkit':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect
            x="5"
            y="9"
            width="26"
            height="20"
            rx="5"
            fill="#34D366"
            stroke="#131C33"
            strokeWidth="2.4"
          />
          <path
            d="M14 9 V6.5 C14 5.5 14.8 5 15.8 5 H20.2 C21.2 5 22 5.5 22 6.5 V9"
            fill="none"
            stroke="#131C33"
            strokeWidth="2.4"
          />
          <path
            d="M18 14 V24 M13 19 H23"
            stroke="#FFFDF5"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 4 L30 9 V17 C30 25 24.5 30 18 32.5 C11.5 30 6 25 6 17 V9 Z"
            fill="#38BDF8"
            stroke="#131C33"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M18 8.5 L25.5 11.8 V17 C25.5 22 22 25.8 18 27.6 Z"
            fill="#BAE6FD"
          />
        </svg>
      );
  }
}

function getItemLabel(item: RaftItemId, t: Translations): string {
  switch (item) {
    case 'rocket':
      return t.raftRocket;
    case 'bomb':
      return t.raftBomb;
    case 'harpoon':
      return t.raftHarpoon;
    case 'pistol':
      return t.raftPistol;
    case 'medkit':
      return t.raftMedkit;
    case 'shield':
      return t.raftShield;
  }
}

function getItemBadgeText(item: RaftItemId): string {
  const spec = RAFT_ITEMS[item];
  if (spec.damage > 0) return `-${spec.damage}`;
  if (spec.heal > 0) return `+${spec.heal}`;
  return `+${spec.shield}`;
}

function drawCanvasItemIcon(
  ctx: CanvasRenderingContext2D,
  item: RaftItemId,
  x: number,
  y: number,
  scale = 1,
  angle = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (item === 'rocket') {
    ctx.fillStyle = '#FF5A4E';
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(6.5, -5, 5.5, 6);
    ctx.lineTo(-5.5, 6);
    ctx.quadraticCurveTo(-6.5, -5, 0, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFD22E';
    ctx.beginPath();
    ctx.moveTo(-5.5, 2);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-4.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5.5, 2);
    ctx.lineTo(10, 9);
    ctx.lineTo(4.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8CF0FF';
    ctx.beginPath();
    ctx.arc(0, -3, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FF8E2B';
    ctx.beginPath();
    ctx.moveTo(-3, 6.5);
    ctx.lineTo(0, 14);
    ctx.lineTo(3, 6.5);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'bomb') {
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.quadraticCurveTo(6, -13, 10, -11);
    ctx.stroke();

    ctx.fillStyle = '#FFD22E';
    ctx.beginPath();
    ctx.arc(10.5, -11, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(-3.2, -1.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'harpoon') {
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -8);
    ctx.stroke();

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -8);
    ctx.stroke();

    ctx.fillStyle = '#06D6FA';
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6.5, -3);
    ctx.lineTo(0, -6);
    ctx.lineTo(-6.5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item === 'pistol') {
    ctx.fillStyle = '#FFD22E';
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 7, 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-7, 0, 6, 9, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FF5A4E';
    ctx.beginPath();
    ctx.arc(9, -2.5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'medkit') {
    ctx.fillStyle = '#34D366';
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-10, -8, 20, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(0, 4.5);
    ctx.moveTo(-4.5, 0);
    ctx.lineTo(4.5, 0);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#131C33';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9.5, -6.5);
    ctx.lineTo(9.5, 1.5);
    ctx.quadraticCurveTo(9.5, 8.5, 0, 12);
    ctx.quadraticCurveTo(-9.5, 8.5, -9.5, 1.5);
    ctx.lineTo(-9.5, -6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function RaftDuelGame({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom = null,
  clientId = null,
  onSendRaftCast,
  onSendRaftUse,
  subscribeRaftFrame,
  onLeaveRoom,
  onRestartRoom,
}: RaftDuelGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.raftDuel);
  const rdOnline = onlineRoom?.raftDuel ?? null;

  const mySide: 1 | 2 | null = useMemo(() => {
    if (!isOnline || !rdOnline || !clientId) return 1;
    if (rdOnline.p1Id === clientId) return 1;
    if (rdOnline.p2Id === clientId) return 2;
    return null;
  }, [isOnline, rdOnline, clientId]);
  const isSpectator = isOnline && mySide === null;
  const viewSide: 1 | 2 = mySide ?? 1;

  const flipped = isOnline && viewSide === 2;

  const [difficulty, setDifficulty] = useState<RaftBotDifficulty>('medium');
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  const [hud, setHud] = useState<{
    phase: RaftDuelState['phase'];
    winner: 1 | 2 | null;
    myHp: number;
    myShield: number;
    enemyHp: number;
    enemyShield: number;
    myInventory: (RaftItemId | null)[];
    enemyInvCount: number;
    casting: boolean;
  }>({
    phase: isOnline ? rdOnline?.state.phase ?? 'WAITING' : 'PLAYING',
    winner: isOnline ? rdOnline?.state.winner ?? null : null,
    myHp: RAFT_MAX_HP,
    myShield: 0,
    enemyHp: RAFT_MAX_HP,
    enemyShield: 0,
    myInventory: Array.from({ length: RAFT_INVENTORY_SIZE }, () => null),
    enemyInvCount: 0,
    casting: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offlineStateRef = useRef<RaftDuelState>(createRaftDuelState('PLAYING'));
  const onlineStateRef = useRef<RaftDuelState>(createRaftDuelState('WAITING'));
  const botBrainRef = useRef(createRaftBotBrain());
  const difficultyRef = useRef<RaftBotDifficulty>(difficulty);
  difficultyRef.current = difficulty;

  const particlesRef = useRef<WaterParticle[]>([]);
  const ripplesRef = useRef<RippleWave[]>([]);
  const badgesRef = useRef<FloatingBadge[]>([]);
  const lastEventSeqRef = useRef<number>(0);
  const prevHudKeyRef = useRef<string>('');

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const p1Player = useMemo(() => {
    if (!onlineRoom || !rdOnline?.p1Id) return null;
    return onlineRoom.players.find((p) => p.id === rdOnline.p1Id) ?? null;
  }, [onlineRoom, rdOnline]);

  const p2Player = useMemo(() => {
    if (!onlineRoom || !rdOnline?.p2Id) return null;
    return onlineRoom.players.find((p) => p.id === rdOnline.p2Id) ?? null;
  }, [onlineRoom, rdOnline]);

  const myName = isOnline
    ? (viewSide === 1 ? p1Player?.name : p2Player?.name) ?? 'P1'
    : 'P1';
  const enemyName = isOnline
    ? (viewSide === 1 ? p2Player?.name : p1Player?.name) ?? t.waitingFriend
    : 'Bot';

  const resetFx = useCallback(() => {
    particlesRef.current = [];
    ripplesRef.current = [];
    badgesRef.current = [];
    lastEventSeqRef.current = 0;
  }, []);

  const spawnSplash = useCallback(
    (wx: number, wy: number, color: string, count = 8) => {
      ripplesRef.current.push({
        x: wx,
        y: wy,
        r: 6,
        maxR: 34,
        life: 0,
        maxLife: 0.45,
        color,
      });
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 38 + Math.random() * 68;
        particlesRef.current.push({
          x: wx,
          y: wy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.22,
          size: 3 + Math.random() * 3,
          color,
        });
      }
    },
    []
  );

  const processEventsFromState = useCallback(
    (state: RaftDuelState) => {
      const ev = state.lastEvent;
      if (!ev || ev.seq <= lastEventSeqRef.current) return;
      lastEventSeqRef.current = ev.seq;

      const isMine = ev.side === viewSide;
      if (ev.kind === 'catch') {
        spawnSplash(ev.x, ev.y, '#8CF0FF', 9);
        badgesRef.current.push({
          x: ev.x,
          y: ev.y - 10,
          vy: -36,
          text: ev.item ? `+ ${getItemLabel(ev.item, t)}` : '+1',
          color: '#FFD22E',
          life: 0,
          maxLife: 0.9,
        });
        if (isMine) {
          soundFX.playClear(1, 1);
          haptics.playPlace();
        }
      } else if (ev.kind === 'miss') {
        spawnSplash(ev.x, ev.y, '#FFFFFF', 5);
        if (isMine) {
          soundFX.playInvalid();
        }
      } else if (ev.kind === 'hit') {
        const ry = ev.side === 1 ? RAFT_P1_Y : RAFT_P2_Y;
        spawnSplash(ev.x, ry, '#FF5A4E', 14);
        badgesRef.current.push({
          x: ev.x,
          y: ry,
          vy: ev.side === mySide ? -32 : 32,
          text: `-${ev.amount}`,
          color: '#FF5A4E',
          life: 0,
          maxLife: 0.95,
        });
        soundFX.playClear(ev.amount >= 23 ? 2 : 1, 2);
        haptics.playClear(ev.amount >= 23 ? 2 : 1);
      } else if (ev.kind === 'heal') {
        const ry = ev.side === 1 ? RAFT_P1_Y : RAFT_P2_Y;
        spawnSplash(ev.x, ry, '#34D366', 10);
        badgesRef.current.push({
          x: ev.x,
          y: ry,
          vy: -30,
          text: `+${ev.amount} ${t.raftHpLabel}`,
          color: '#34D366',
          life: 0,
          maxLife: 0.9,
        });
        if (isMine) {
          soundFX.playPickup();
          haptics.playPlace();
        }
      } else if (ev.kind === 'shield') {
        const ry = ev.side === 1 ? RAFT_P1_Y : RAFT_P2_Y;
        spawnSplash(ev.x, ry, '#38BDF8', 10);
        badgesRef.current.push({
          x: ev.x,
          y: ry,
          vy: -30,
          text: `+${ev.amount} ${t.raftShieldLabel}`,
          color: '#38BDF8',
          life: 0,
          maxLife: 0.9,
        });
        if (isMine) {
          soundFX.playPickup();
          haptics.playPlace();
        }
      }
    },
    [mySide, spawnSplash, t]
  );

  const syncHudFromState = useCallback(
    (state: RaftDuelState) => {
      const me = mySide === 1 ? state.p1 : state.p2;
      const rival = mySide === 1 ? state.p2 : state.p1;
      const invCsv = me.inventory.map((i) => i ?? '_').join(',');
      const enemyInvCount = rival.inventory.filter((i) => i !== null).length;
      const casting = me.cast.status !== 'IDLE';
      const key = `${state.phase}|${state.winner}|${me.hp}|${me.shield}|${rival.hp}|${rival.shield}|${invCsv}|${enemyInvCount}|${casting}`;
      if (key === prevHudKeyRef.current) return;
      prevHudKeyRef.current = key;
      setHud({
        phase: state.phase,
        winner: state.winner,
        myHp: me.hp,
        myShield: me.shield,
        enemyHp: rival.hp,
        enemyShield: rival.shield,
        myInventory: [...me.inventory],
        enemyInvCount,
        casting,
      });
    },
    [mySide]
  );

  // Sync discrete room snapshot into onlineStateRef on join/restart
  useEffect(() => {
    if (!isOnline || !rdOnline) return;
    const src = rdOnline.state;
    onlineStateRef.current = {
      ...src,
      p1: { ...src.p1, inventory: [...src.p1.inventory], cast: { ...src.p1.cast } },
      p2: { ...src.p2, inventory: [...src.p2.inventory], cast: { ...src.p2.cast } },
      bubbles: src.bubbles.map((b) => ({ ...b })),
      projectiles: src.projectiles.map((pr) => ({ ...pr })),
      lastEvent: src.lastEvent ? { ...src.lastEvent } : null,
    };
    syncHudFromState(onlineStateRef.current);
  }, [isOnline, rdOnline, syncHudFromState]);

  // Fast-path subscription to ~15Hz server compact frames
  useEffect(() => {
    if (!isOnline || !subscribeRaftFrame) return;
    return subscribeRaftFrame((frame) => {
      const st = onlineStateRef.current;
      applyRaftFrame(st, frame);
      processEventsFromState(st);
      syncHudFromState(st);
    });
  }, [isOnline, subscribeRaftFrame, processEventsFromState, syncHudFromState]);

  const handleRestartOffline = useCallback(() => {
    offlineStateRef.current = createRaftDuelState('PLAYING');
    botBrainRef.current = createRaftBotBrain();
    resetFx();
    prevHudKeyRef.current = '';
    syncHudFromState(offlineStateRef.current);
    soundFX.playPickup();
  }, [resetFx, syncHudFromState]);

  const handleDifficultyChange = (nextDiff: RaftBotDifficulty) => {
    setDifficulty(nextDiff);
    handleRestartOffline();
  };

  // Main 60fps simulation + Pop-Art ocean canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawRaft = (
      side: 1 | 2,
      worldX: number,
      worldY: number,
      hp: number,
      shield: number,
      hitFlashMs: number,
      cast: RaftDuelState['p1']['cast'],
      timeSec: number,
      isBottom: boolean
    ) => {
      // Transform coordinates for flipped perspective (P2 online sees self at bottom)
      const sx = flipped ? RAFT_W - worldX : worldX;
      const sy = flipped ? RAFT_H - worldY : worldY;
      const dir = isBottom ? -1 : 1; // -1 points up into sea, +1 points down into sea

      const bob = Math.sin(timeSec * 2.5 + (isBottom ? 0 : 1.7)) * 2.2;
      const ry = sy + bob;

      // Water shadow/wake around raft
      ctx.save();
      ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
      ctx.beginPath();
      ctx.roundRect(sx - 56, ry - 15 + (isBottom ? 4 : -2), 112, 32, 10);
      ctx.fill();

      // White foam ripples around wood planks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 58, ry - 17, 116, 34, 11);
      ctx.stroke();

      // Wooden plank raft (5 vertical lashed logs)
      const plankW = 19;
      const startPlankX = sx - (plankW * 5) / 2;
      for (let i = 0; i < 5; i++) {
        const px = startPlankX + i * plankW;
        const py = ry - 14 + (i % 2 === 0 ? 0 : 1.5);
        ctx.fillStyle = hitFlashMs > 0 ? '#FCA5A5' : i % 2 === 0 ? '#C67B36' : '#D98B44';
        ctx.strokeStyle = '#131C33';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(px, py, plankW - 1.5, 27, 5);
        ctx.fill();
        ctx.stroke();

        // Wood grain notch
        ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
        ctx.fillRect(px + 4, py + 6, plankW - 9, 2.5);
      }

      // Cross lashings + rope ties
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#131C33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 50, ry - 5, 100, 9, 3);
      ctx.fill();
      ctx.stroke();

      // Stylized Block-Blast Angler Character on the raft
      const charColor = isBottom ? '#34D366' : '#FF5A4E';
      ctx.fillStyle = charColor;
      ctx.strokeStyle = '#131C33';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(sx - 13, ry - 12, 26, 22, 7);
      ctx.fill();
      ctx.stroke();

      // Glossy top highlight on character block
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.roundRect(sx - 9, ry - 9, 18, 5, 3);
      ctx.fill();

      // Eyes looking out into the sea
      const eyeY = ry + dir * 2;
      ctx.fillStyle = '#131C33';
      ctx.beginPath();
      ctx.arc(sx - 4.5, eyeY, 2.2, 0, Math.PI * 2);
      ctx.arc(sx + 4.5, eyeY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Fishing Rod ("Olta") anchored on the raft extending toward sea
      const rodBaseX = sx + (isBottom ? 15 : -15);
      const rodBaseY = ry + dir * 4;
      const castTargetX = flipped ? RAFT_W - cast.targetX : cast.targetX;
      const castTargetY = flipped ? RAFT_H - cast.targetY : cast.targetY;

      let flex = 0;
      if (cast.status === 'CASTING') {
        flex = Math.sin(cast.progress * Math.PI) * 9;
      } else if (cast.status === 'REELING') {
        flex = 7 + Math.sin(timeSec * 24) * 2.5;
      }

      const defaultTipX = sx + (isBottom ? 30 : -30);
      const defaultTipY = ry + dir * 32;
      const tipX =
        cast.status === 'IDLE'
          ? defaultTipX
          : defaultTipX + (castTargetX - defaultTipX) * 0.16;
      const tipY =
        cast.status === 'IDLE'
          ? defaultTipY
          : defaultTipY + dir * (4 + flex * 0.45);

      ctx.strokeStyle = '#131C33';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rodBaseX, rodBaseY);
      ctx.quadraticCurveTo(
        (rodBaseX + tipX) / 2 + (isBottom ? 8 : -8),
        (rodBaseY + tipY) / 2,
        tipX,
        tipY
      );
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rodBaseX, rodBaseY);
      ctx.quadraticCurveTo(
        (rodBaseX + tipX) / 2 + (isBottom ? 8 : -8),
        (rodBaseY + tipY) / 2,
        tipX,
        tipY
      );
      ctx.stroke();

      // Fishing line & hook
      let hookX = tipX;
      let hookY = tipY + dir * 16;
      if (cast.status === 'CASTING') {
        const p = 1 - Math.pow(1 - cast.progress, 2);
        hookX = tipX + (castTargetX - tipX) * p;
        hookY = tipY + (castTargetY - tipY) * p;
      } else if (cast.status === 'REELING') {
        const p = Math.pow(cast.progress, 1.4);
        hookX = castTargetX + (tipX - castTargetX) * p;
        hookY = castTargetY + (tipY - castTargetY) * p;
      }

      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      if (cast.status === 'IDLE') {
        ctx.lineTo(hookX, hookY);
      } else {
        const midX = (tipX + hookX) / 2;
        const midY = (tipY + hookY) / 2 + (cast.status === 'CASTING' ? -12 : 4);
        ctx.quadraticCurveTo(midX, midY, hookX, hookY);
      }
      ctx.stroke();

      // Curved steel hook
      ctx.strokeStyle = '#131C33';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(hookX, hookY + dir * 2, 4, 0, Math.PI * 1.25);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(hookX, hookY + dir * 2, 4, 0, Math.PI * 1.25);
      ctx.stroke();

      // Caught weapon/item dangling on the hook while reeling in!
      if (cast.status === 'REELING' && cast.caughtItem) {
        drawCanvasItemIcon(
          ctx,
          cast.caughtItem,
          hookX,
          hookY,
          0.9,
          Math.sin(timeSec * 14) * 0.14
        );
      }

      // Shield bubble around raft
      if (shield > 0) {
        const alpha = 0.22 + 0.1 * Math.sin(timeSec * 5);
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(sx, ry, 58, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Low HP subtle crack indicator
      if (hp <= 30 && hp > 0) {
        ctx.fillStyle = '#FF5A4E';
        ctx.beginPath();
        ctx.arc(sx + 44, ry - 14, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      void side;
    };

    const renderFrame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now / 1000;

      const activeState = isOnline ? onlineStateRef.current : offlineStateRef.current;

      if (!isOnline) {
        stepRaftBot(
          activeState,
          botBrainRef.current,
          difficultyRef.current,
          dtSec * 1000
        );
        stepRaftDuel(activeState, dtSec);
        processEventsFromState(activeState);
        syncHudFromState(activeState);
      } else {
        // Decay local hit flash & gentle raft bob client-side between server frames
        activeState.elapsedMs += dtSec * 1000;
        activeState.p1.hitFlashMs = Math.max(
          0,
          activeState.p1.hitFlashMs - dtSec * 1000
        );
        activeState.p2.hitFlashMs = Math.max(
          0,
          activeState.p2.hitFlashMs - dtSec * 1000
        );
        activeState.p1.x =
          RAFT_W / 2 + Math.sin(activeState.elapsedMs * 0.0014) * 14;
        activeState.p2.x =
          RAFT_W / 2 - Math.sin(activeState.elapsedMs * 0.0014) * 14;
      }

      // 1. Ocean Gradient Background
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, RAFT_H);
      oceanGrad.addColorStop(0, '#0369A1');
      oceanGrad.addColorStop(0.5, '#0284C7');
      oceanGrad.addColorStop(1, '#0EA5E9');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, RAFT_W, RAFT_H);

      // Stylized animated wave bands
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.2)';
      ctx.lineWidth = 2.5;
      for (let row = 0; row < 6; row++) {
        const wy = 78 + row * 56;
        ctx.beginPath();
        for (let x = 0; x <= RAFT_W; x += 24) {
          const yOff = Math.sin(x * 0.035 + timeSec * 1.9 + row * 1.1) * 5;
          if (x === 0) ctx.moveTo(x, wy + yOff);
          else ctx.lineTo(x, wy + yOff);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 2. Random Sea Bubbles ("Köpürmələr")
      for (const b of activeState.bubbles) {
        const bx = flipped ? RAFT_W - b.x : b.x;
        const by = flipped ? RAFT_H - b.y : b.y;
        const pulse = 1 + Math.sin(timeSec * 5.2 + b.id) * 0.09;
        const fadeOut =
          b.lifeMs - b.ageMs < 700
            ? Math.max(0.25, (b.lifeMs - b.ageMs) / 700)
            : 1;
        const r = b.radius * pulse;

        ctx.save();
        ctx.globalAlpha = fadeOut;

        // Outer fizz ring
        const ringColor =
          b.tier === 'gold'
            ? '#FFD22E'
            : b.tier === 'mint'
            ? '#34D366'
            : '#8CF0FF';
        const rippleR = r + ((timeSec * 16 + b.id * 4) % 10);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = fadeOut * 0.55;
        ctx.beginPath();
        ctx.arc(bx, by, rippleR, 0, Math.PI * 2);
        ctx.stroke();

        // Main bubble sphere
        ctx.globalAlpha = fadeOut;
        ctx.fillStyle =
          b.tier === 'gold'
            ? 'rgba(255, 210, 46, 0.36)'
            : b.tier === 'mint'
            ? 'rgba(52, 211, 102, 0.34)'
            : 'rgba(224, 242, 254, 0.34)';
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Secondary mini fizz bubbles rising inside
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.arc(
          bx - r * 0.32,
          by - r * 0.28 + Math.sin(timeSec * 4 + b.id) * 2,
          3.4,
          0,
          Math.PI * 2
        );
        ctx.arc(bx + r * 0.3, by + r * 0.24, 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Specular gloss dot
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - r * 0.38, by - r * 0.38, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // 3. Expanding Splash Ripples
      const nextRipples: RippleWave[] = [];
      for (const rp of ripplesRef.current) {
        rp.life += dtSec;
        if (rp.life >= rp.maxLife) continue;
        const p = rp.life / rp.maxLife;
        const rx = flipped ? RAFT_W - rp.x : rp.x;
        const ry = flipped ? RAFT_H - rp.y : rp.y;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(rx, ry, rp.r + (rp.maxR - rp.r) * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        nextRipples.push(rp);
      }
      ripplesRef.current = nextRipples;

      // 4. Draw Top (Enemy) and Bottom (Mine) Wooden Rafts & Rods
      const topSide: 1 | 2 = flipped ? 1 : 2;
      const bottomSide: 1 | 2 = flipped ? 2 : 1;
      const topPlayer = topSide === 1 ? activeState.p1 : activeState.p2;
      const bottomPlayer = bottomSide === 1 ? activeState.p1 : activeState.p2;

      drawRaft(
        topSide,
        topPlayer.x,
        topSide === 1 ? RAFT_P1_Y : RAFT_P2_Y,
        topPlayer.hp,
        topPlayer.shield,
        topPlayer.hitFlashMs,
        topPlayer.cast,
        timeSec,
        false
      );

      drawRaft(
        bottomSide,
        bottomPlayer.x,
        bottomSide === 1 ? RAFT_P1_Y : RAFT_P2_Y,
        bottomPlayer.hp,
        bottomPlayer.shield,
        bottomPlayer.hitFlashMs,
        bottomPlayer.cast,
        timeSec,
        true
      );

      // 5. Draw Flying Projectiles across the Ocean
      for (const pr of activeState.projectiles) {
        const px = flipped ? RAFT_W - pr.x : pr.x;
        const py = flipped ? RAFT_H - pr.y : pr.y;
        const sx = flipped ? RAFT_W - pr.startX : pr.startX;
        const sy = flipped ? RAFT_H - pr.startY : pr.startY;
        const tx = flipped ? RAFT_W - pr.targetX : pr.targetX;
        const ty = flipped ? RAFT_H - pr.targetY : pr.targetY;
        const angle = Math.atan2(ty - sy, tx - sx) + Math.PI / 2;

        // Arc loft scale for bomb
        const arcScale =
          pr.item === 'bomb'
            ? 1 + Math.sin(pr.progress * Math.PI) * 0.45
            : 1.05;

        // Rocket smoke trail
        if (pr.item === 'rocket' && Math.random() < 0.7) {
          particlesRef.current.push({
            x: pr.x,
            y: pr.y,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            life: 0,
            maxLife: 0.28,
            size: 4,
            color: '#FFD22E',
          });
        }

        drawCanvasItemIcon(
          ctx,
          pr.item,
          px,
          py,
          arcScale,
          pr.item === 'bomb' ? timeSec * 9 : angle
        );
      }

      // 6. Water & Impact Particles
      const nextParticles: WaterParticle[] = [];
      for (const pt of particlesRef.current) {
        pt.life += dtSec;
        if (pt.life >= pt.maxLife) continue;
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        const px = flipped ? RAFT_W - pt.x : pt.x;
        const py = flipped ? RAFT_H - pt.y : pt.y;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = '#131C33';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, pt.size, 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline) ctx.stroke();
        ctx.restore();
        nextParticles.push(pt);
      }
      particlesRef.current = nextParticles;

      // 7. Floating Damage / Catch Badges
      const nextBadges: FloatingBadge[] = [];
      for (const bg of badgesRef.current) {
        bg.life += dtSec;
        if (bg.life >= bg.maxLife) continue;
        bg.y += bg.vy * dtSec;
        const bx = flipped ? RAFT_W - bg.x : bg.x;
        const by = flipped ? RAFT_H - bg.y : bg.y;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - bg.life / bg.maxLife) * 1.4);
        ctx.font = '900 15px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#131C33';
        ctx.strokeText(bg.text, bx, by);
        ctx.fillStyle = bg.color;
        ctx.fillText(bg.text, bx, by);
        ctx.restore();
        nextBadges.push(bg);
      }
      badgesRef.current = nextBadges;

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOnline, flipped, processEventsFromState, syncHudFromState]);

  const handleSeaPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (hud.phase !== 'PLAYING' || isSpectator) return;

    const rect = canvas.getBoundingClientRect();
    const screenX = ((e.clientX - rect.left) / rect.width) * RAFT_W;
    const screenY = ((e.clientY - rect.top) / rect.height) * RAFT_H;
    const worldX = flipped ? RAFT_W - screenX : screenX;
    const worldY = flipped ? RAFT_H - screenY : screenY;

    if (isOnline) {
      onSendRaftCast?.(worldX, worldY);
      soundFX.playPickup();
    } else {
      const ok = castRaftLine(offlineStateRef.current, 1, worldX, worldY);
      if (ok) {
        soundFX.playPickup();
        haptics.playPlace();
      }
    }
  };

  const handleTapInventorySlot = (slotIdx: number) => {
    if (hud.phase !== 'PLAYING' || isSpectator) return;
    const item = hud.myInventory[slotIdx];
    if (!item) return;

    if (isOnline) {
      onSendRaftUse?.(slotIdx);
      soundFX.playPlace();
      haptics.playPlace();
    } else {
      const ok = useRaftInventorySlot(offlineStateRef.current, 1, slotIdx);
      if (ok) {
        soundFX.playPlace();
        haptics.playPlace();
        syncHudFromState(offlineStateRef.current);
      }
    }
  };

  const iWon = hud.winner !== null && hud.winner === viewSide;
  const winnerName =
    hud.winner === 1
      ? isOnline
        ? p1Player?.name ?? 'P1'
        : 'P1'
      : isOnline
      ? p2Player?.name ?? 'P2'
      : 'Bot';

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 pt-[max(2.25rem,calc(env(safe-area-inset-top)+0.75rem))] pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] sm:py-6 select-none overflow-x-hidden">
      <div className="w-full max-w-[440px] flex flex-col gap-2.5">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1
              style={{ textShadow: '0 2px 0 #131C33' }}
              className="font-display text-lg sm:text-xl font-extrabold text-white truncate"
            >
              {t.raftTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={t.soundTitle}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {(!isOnline || myPlayer?.isHost) && (
              <button
                type="button"
                onClick={() => setConfirmRestartOpen(true)}
                aria-label={t.restart}
                className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            {isOnline && onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label={t.leaveRoom}
                className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FF5A4E] hover:bg-[#FF7368] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-white transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Offline Bot Difficulty Selector */}
        {!isOnline && (
          <div className="grid grid-cols-3 gap-1.5 bg-[#FFFDF5] p-1 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33]">
            {(['easy', 'medium', 'hard'] as RaftBotDifficulty[]).map((diff) => {
              const label =
                diff === 'easy'
                  ? t.chessDiffEasy
                  : diff === 'medium'
                  ? t.chessDiffMedium
                  : t.chessDiffHard;
              const active = difficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => handleDifficultyChange(diff)}
                  className={`min-h-[38px] px-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#FFD22E] text-[#131C33] border-2 border-[#131C33]'
                      : 'text-slate-700 hover:text-[#131C33]'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Enemy HP & Shield Bar */}
        <div className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl px-3.5 py-2 shadow-[0_3px_0_#131C33] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-3 h-3 rounded-full bg-[#FF5A4E] border-2 border-[#131C33] shrink-0" />
            <span className="text-xs font-extrabold text-[#131C33] truncate">
              {enemyName}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {hud.enemyShield > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0284C7] tabular-nums">
                <Shield className="w-3.5 h-3.5 fill-[#38BDF8] text-[#131C33]" />
                {hud.enemyShield}
              </span>
            )}
            <div className="w-28 sm:w-36 h-3.5 rounded-full bg-slate-200 border-2 border-[#131C33] overflow-hidden">
              <div
                className="h-full bg-[#FF5A4E] transition-all duration-200"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.enemyHp / RAFT_MAX_HP) * 100))}%`,
                }}
              />
            </div>
            <span className="text-xs font-extrabold text-[#131C33] tabular-nums min-w-[34px] text-right">
              {hud.enemyHp}
            </span>
          </div>
        </div>

        {/* Ocean Arena Canvas (Enemy raft top, Sea bubbles middle, Your raft & rod bottom) */}
        <div className="relative w-full rounded-2xl border-[3px] border-[#131C33] shadow-[0_5px_0_#131C33] overflow-hidden bg-[#0284C7]">
          <canvas
            ref={canvasRef}
            width={RAFT_W}
            height={RAFT_H}
            data-no-bg-drag="true"
            onPointerDown={handleSeaPointerDown}
            className="w-full h-auto block touch-none cursor-crosshair"
            style={{ aspectRatio: `${RAFT_W} / ${RAFT_H}` }}
          />

          {/* Waiting for Rival Overlay */}
          {hud.phase === 'WAITING' && isOnline && (
            <div className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="bg-[#FFFDF5] border-2 border-[#131C33] rounded-2xl px-5 py-4 text-center shadow-[0_5px_0_#131C33] space-y-1.5 max-w-[260px]">
                <Users className="w-6 h-6 text-[#2563EB] mx-auto" />
                <div className="font-display text-base font-extrabold text-[#131C33]">
                  {t.waitingFriend}
                </div>
                <div className="text-xs font-semibold text-slate-700">
                  {t.roomCode}: {onlineRoom?.id}
                </div>
              </div>
            </div>
          )}

          {/* Match Finished Overlay */}
          {hud.phase === 'FINISHED' && (
            <div className="absolute inset-0 bg-[#0F172A]/65 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="bg-[#FFFDF5] border-[3px] border-[#131C33] rounded-2xl p-5 text-center shadow-[0_6px_0_#131C33] space-y-3 w-full max-w-[280px]">
                <div className="w-12 h-12 rounded-2xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mx-auto shadow-[0_3px_0_#131C33]">
                  <Crown className="w-6 h-6 text-[#131C33]" />
                </div>
                <div className="font-display text-xl font-extrabold text-[#131C33]">
                  {iWon ? t.youWon : t.youLost}
                </div>
                <div className="text-xs font-bold text-slate-700">
                  {winnerName}
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  {(!isOnline || myPlayer?.isHost) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOnline) onRestartRoom?.();
                        else handleRestartOffline();
                      }}
                      className="w-full min-h-[46px] px-4 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] font-display text-sm font-extrabold text-[#131C33] cursor-pointer"
                    >
                      {isOnline ? t.restartForAll : t.playAgain}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={isOnline ? onLeaveRoom : onBack}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-extrabold text-[#131C33] cursor-pointer"
                  >
                    {isOnline ? t.leaveRoom : t.back}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Inventory Dock ("Envanter") right behind your wooden raft & fishing rod */}
        <div
          data-no-bg-drag="true"
          className="bg-[#FFFDF5] border-[3px] border-[#131C33] rounded-2xl p-2.5 shadow-[0_4px_0_#131C33] space-y-2"
        >
          {/* Your HP + Shield + Inventory Title */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <Heart className="w-4 h-4 fill-[#34D366] text-[#131C33] shrink-0" />
              <span className="text-xs font-extrabold text-[#131C33] truncate">
                {myName} · {t.raftInventoryLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hud.myShield > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0284C7] tabular-nums">
                  <Shield className="w-3.5 h-3.5 fill-[#38BDF8] text-[#131C33]" />
                  {hud.myShield}/{RAFT_MAX_SHIELD}
                </span>
              )}
              <div className="w-24 sm:w-28 h-3.5 rounded-full bg-slate-200 border-2 border-[#131C33] overflow-hidden">
                <div
                  className="h-full bg-[#34D366] transition-all duration-200"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.myHp / RAFT_MAX_HP) * 100))}%`,
                  }}
                />
              </div>
              <span className="text-xs font-extrabold text-[#131C33] tabular-nums min-w-[30px] text-right">
                {hud.myHp}
              </span>
            </div>
          </div>

          {/* 6 Tactile Inventory Weapon/Gear Slots */}
          <div className="grid grid-cols-6 gap-1.5">
            {hud.myInventory.map((item, idx) => {
              if (!item) {
                return (
                  <div
                    key={idx}
                    className="h-14 sm:h-16 rounded-xl bg-slate-100/90 border-2 border-dashed border-[#131C33]/30 flex items-center justify-center"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#131C33]/15" />
                  </div>
                );
              }
              const spec = RAFT_ITEMS[item];
              const isHeal = spec.heal > 0 || spec.shield > 0;
              return (
                <button
                  key={`${idx}-${item}`}
                  type="button"
                  onClick={() => handleTapInventorySlot(idx)}
                  aria-label={getItemLabel(item, t)}
                  className={`h-14 sm:h-16 rounded-xl border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                    isHeal
                      ? 'bg-[#DCFCE7] hover:bg-[#BBF7D0]'
                      : 'bg-[#FEF3C7] hover:bg-[#FDE68A]'
                  }`}
                >
                  <RaftItemSvg item={item} className="w-6 h-6 sm:w-7 sm:h-7" />
                  <span
                    className={`text-[10px] font-extrabold leading-none tabular-nums ${
                      spec.damage > 0
                        ? 'text-[#DC2626]'
                        : spec.heal > 0
                        ? 'text-[#15803D]'
                        : 'text-[#0284C7]'
                    }`}
                  >
                    {getItemBadgeText(item)}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] font-semibold text-slate-700 text-center leading-tight">
            {isSpectator ? t.spectatorQueueBadge : t.raftTapSeaHint}
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRestartOpen}
        title={t.restartConfirmTitle}
        description={t.restartConfirmDesc}
        confirmLabel={t.confirmYes}
        cancelLabel={t.cancel}
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={() => {
          setConfirmRestartOpen(false);
          if (isOnline) onRestartRoom?.();
          else handleRestartOffline();
        }}
      />
    </div>
  );
}
