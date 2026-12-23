import {
  ArrowLeft,
  Bot,
  Crown,
  Flame,
  LogOut,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../game/i18n';
import {
  EMPTY_ROCKET_INPUT,
  RL_BALL_RADIUS,
  RL_CAR_RADIUS,
  RL_CORNER_R,
  RL_GOAL_DEPTH,
  RL_GOAL_HALF_W,
  RL_PITCH_H,
  RL_PITCH_W,
  RL_WALL,
  type RocketBotDifficulty,
  type RocketCar,
  type RocketCompactFrame,
  type RocketInput,
  type RocketMatchState,
  applyRocketFrameToMatch,
  computeRocketBotInput,
  createRocketMatchState,
  stepRocketMatch,
} from '../game/rocketLeagueCore';
import { haptics, soundFX } from '../game/soundFx';
import type { RoomDetail } from '../game/useRoomClient';
import { ConfirmDialog } from './ConfirmDialog';

type RocketOfflineMode = 'BOT' | 'LOCAL_2P';

interface RocketLeagueGameProps {
  t: Translations;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onlineRoom?: RoomDetail | null;
  clientId?: string | null;
  onSendRocketInput?: (input: RocketInput) => void;
  subscribeRocketFrame?: (
    listener: (frame: RocketCompactFrame) => void
  ) => () => void;
  onLeaveRoom?: () => void;
  onRestartRoom?: () => void;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'rect';
  rot: number;
  vRot: number;
}

interface FxShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

interface JoystickPadProps {
  label: string;
  accentColor: string;
  onChange: (vec: { moveX: number; moveY: number }) => void;
}

function VirtualJoystick({
  label,
  accentColor,
  onChange,
}: JoystickPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const maxOffset = 28;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxOffset, dist);
    const nx = dist > 0.5 ? (dx / dist) * (clamped / maxOffset) : 0;
    const ny = dist > 0.5 ? (dy / dist) * (clamped / maxOffset) : 0;
    setKnob({ x: nx * maxOffset, y: ny * maxOffset, active: true });
    onChange({
      moveX: nx,
      moveY: ny,
    });
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange({ moveX: 0, moveY: 0 });
  };

  return (
    <div
      ref={padRef}
      data-no-bg-drag="true"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        activePointerRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerRef.current !== e.pointerId) return;
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerRef.current !== e.pointerId) return;
        resetStick();
      }}
      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFFDF5] border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
    >
      <div className="w-14 h-14 rounded-full border-2 border-dashed border-[#131C33]/25 pointer-events-none" />
      <div
        className="absolute w-11 h-11 rounded-full border-[3px] border-[#131C33] shadow-[0_3px_0_#131C33] pointer-events-none transition-transform duration-75"
        style={{
          backgroundColor: accentColor,
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0) scale(${
            knob.active ? 1.06 : 1
          })`,
        }}
      >
        <div className="w-3.5 h-3.5 rounded-full bg-white/75 mt-1.5 ml-1.5" />
      </div>
    </div>
  );
}

export function RocketLeagueGame({
  t,
  soundEnabled,
  onToggleSound,
  onBack,
  onlineRoom = null,
  clientId = null,
  onSendRocketInput,
  subscribeRocketFrame,
  onLeaveRoom,
  onRestartRoom,
}: RocketLeagueGameProps) {
  const isOnline = Boolean(onlineRoom && onlineRoom.rocketLeague);
  const rlOnline = onlineRoom?.rocketLeague ?? null;

  const [mode, setMode] = useState<RocketOfflineMode>('BOT');
  const [difficulty, setDifficulty] = useState<RocketBotDifficulty>('medium');
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  // HUD snapshot state synced cleanly at ~10fps or on discrete changes
  const [hud, setHud] = useState(() => ({
    score1: 0,
    score2: 0,
    boost1: 50,
    boost2: 50,
    timeLeftMs: 90_000,
    overtime: false,
    phase: 'PLAYING' as RocketMatchState['phase'],
    lastScorer: null as 1 | 2 | null,
  }));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offlineStateRef = useRef<RocketMatchState>(createRocketMatchState('PLAYING'));
  const displayStateRef = useRef<RocketMatchState>(createRocketMatchState('PLAYING'));
  const latestServerStateRef = useRef<RocketMatchState>(
    createRocketMatchState('WAITING')
  );
  const lastPacketAtRef = useRef<number>(performance.now());
  const hudSnapshotRef = useRef(hud);
  hudSnapshotRef.current = hud;

  const stick1Ref = useRef<{ moveX: number; moveY: number }>({ moveX: 0, moveY: 0 });
  const boost1Ref = useRef<boolean>(false);
  const stick2Ref = useRef<{ moveX: number; moveY: number }>({ moveX: 0, moveY: 0 });
  const boost2Ref = useRef<boolean>(false);
  const keysRef = useRef<Set<string>>(new Set());

  const particlesRef = useRef<FxParticle[]>([]);
  const shockwavesRef = useRef<FxShockwave[]>([]);
  const lastHitSeqRef = useRef<number>(0);
  const lastGoalSeqRef = useRef<number>(0);

  const myPlayer = useMemo(() => {
    if (!onlineRoom || !clientId) return null;
    return onlineRoom.players.find((p) => p.id === clientId) ?? null;
  }, [onlineRoom, clientId]);

  const mySide: 1 | 2 | null = useMemo(() => {
    if (!isOnline || !rlOnline || !clientId) return 1;
    if (rlOnline.p1Id === clientId) return 1;
    if (rlOnline.p2Id === clientId) return 2;
    return null;
  }, [isOnline, rlOnline, clientId]);
  const isSpectator = isOnline && mySide === null;

  const p1Player = useMemo(() => {
    if (!onlineRoom || !rlOnline) return null;
    return onlineRoom.players.find((p) => p.id === rlOnline.p1Id) ?? null;
  }, [onlineRoom, rlOnline]);

  const p2Player = useMemo(() => {
    if (!onlineRoom || !rlOnline) return null;
    return onlineRoom.players.find((p) => p.id === rlOnline.p2Id) ?? null;
  }, [onlineRoom, rlOnline]);

  const flippedPerspective = isOnline && mySide === 2;

  const spawnHitFx = useCallback((x: number, y: number, power: number) => {
    shockwavesRef.current.push({
      x,
      y,
      radius: 10,
      maxRadius: 34 + power * 20,
      life: 0.28,
      maxLife: 0.28,
      color: power > 0.9 ? '#FFD22E' : '#06D6FA',
    });
    const count = Math.min(14, Math.max(5, Math.round(6 * power)));
    const palette = ['#FFD22E', '#06D6FA', '#FFFDF5', '#FF5A4E'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 145 * power;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        size: 3.5 + Math.random() * 3.5,
        color: palette[i % palette.length],
        shape: 'circle',
        rot: 0,
        vRot: 0,
      });
    }
  }, []);

  const spawnGoalExplosion = useCallback((x: number, y: number, scorer: 1 | 2) => {
    const colors =
      scorer === 1
        ? ['#06D6FA', '#FFD22E', '#34D366', '#FFFDF5']
        : ['#FF5A4E', '#FFD22E', '#FF8E2B', '#FFFDF5'];

    shockwavesRef.current.push({
      x,
      y,
      radius: 14,
      maxRadius: 145,
      life: 0.65,
      maxLife: 0.65,
      color: scorer === 1 ? '#06D6FA' : '#FF5A4E',
    });

    for (let i = 0; i < 48; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 270;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.8 + Math.random() * 0.65,
        maxLife: 1.45,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        shape: i % 2 === 0 ? 'rect' : 'circle',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
      });
    }
  }, []);

  const restartOffline = useCallback(() => {
    const fresh = createRocketMatchState('PLAYING');
    offlineStateRef.current = fresh;
    displayStateRef.current = fresh;
    particlesRef.current = [];
    shockwavesRef.current = [];
    lastHitSeqRef.current = 0;
    lastGoalSeqRef.current = 0;
    setHud({
      score1: 0,
      score2: 0,
      boost1: fresh.p1.boost,
      boost2: fresh.p2.boost,
      timeLeftMs: fresh.timeLeftMs,
      overtime: false,
      phase: 'PLAYING',
      lastScorer: null,
    });
    soundFX.playPickup();
  }, []);

  const processOnlineEvents = useCallback(
    (match: RocketMatchState) => {
      if (match.lastHit && match.lastHit.seq !== lastHitSeqRef.current) {
        lastHitSeqRef.current = match.lastHit.seq;
        spawnHitFx(match.lastHit.x, match.lastHit.y, match.lastHit.power);
        soundFX.playPlace();
      }
      if (match.lastGoal && match.lastGoal.seq !== lastGoalSeqRef.current) {
        lastGoalSeqRef.current = match.lastGoal.seq;
        spawnGoalExplosion(
          match.lastGoal.x,
          match.lastGoal.y,
          match.lastGoal.scorer
        );
        soundFX.playClear(2, 2);
        haptics.playClear(2);
      }
    },
    [spawnGoalExplosion, spawnHitFx]
  );

  // Sync discrete room state changes (join, restart, game over)
  useEffect(() => {
    if (!isOnline || !rlOnline) return;
    const match = rlOnline.match;
    latestServerStateRef.current = {
      ...match,
      p1: { ...match.p1 },
      p2: { ...match.p2 },
      ball: { ...match.ball },
      pads: match.pads.map((p) => ({ ...p })),
    };
    lastPacketAtRef.current = performance.now();
    processOnlineEvents(match);
    setHud({
      score1: match.score1,
      score2: match.score2,
      boost1: match.p1.boost,
      boost2: match.p2.boost,
      timeLeftMs: match.timeLeftMs,
      overtime: match.overtime,
      phase: match.phase,
      lastScorer: match.lastScorer,
    });
  }, [isOnline, rlOnline, processOnlineEvents]);

  // High-frequency zero-rerender compact frame stream (~20Hz)
  useEffect(() => {
    if (!isOnline || !subscribeRocketFrame) return;
    return subscribeRocketFrame((frame) => {
      const target = latestServerStateRef.current;
      const prevPhase = target.phase;
      const prevScore1 = target.score1;
      const prevScore2 = target.score2;
      const prevOt = target.overtime;

      applyRocketFrameToMatch(target, frame);
      lastPacketAtRef.current = performance.now();
      processOnlineEvents(target);

      // Push instant React HUD update ONLY on discrete scoreboard/phase events
      if (
        prevPhase !== target.phase ||
        prevScore1 !== target.score1 ||
        prevScore2 !== target.score2 ||
        prevOt !== target.overtime
      ) {
        if (prevPhase !== 'FINISHED' && target.phase === 'FINISHED') {
          soundFX.playGameOver();
        }
        setHud({
          score1: target.score1,
          score2: target.score2,
          boost1: target.p1.boost,
          boost2: target.p2.boost,
          timeLeftMs: target.timeLeftMs,
          overtime: target.overtime,
          phase: target.phase,
          lastScorer: target.lastScorer,
        });
      }
    });
  }, [isOnline, processOnlineEvents, subscribeRocketFrame]);

  // Keyboard bindings (WASD / Arrow keys / Shift / Space)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          e.code
        )
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const blur = () => {
      keysRef.current.clear();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const readPlayerInputs = useCallback((): { i1: RocketInput; i2: RocketInput } => {
    const keys = keysRef.current;

    // P1 keyboard (WASD, plus Arrow keys when not in Local 2P)
    let kx1 = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    let ky1 = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
    let kb1 = keys.has('ShiftLeft') || keys.has('KeyE');

    if (isOnline || mode === 'BOT') {
      kx1 += (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      ky1 += (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
      kb1 = kb1 || keys.has('Space') || keys.has('ShiftRight');
    }

    const rawX1 = stick1Ref.current.moveX + kx1;
    const rawY1 = stick1Ref.current.moveY + ky1;
    const len1 = Math.hypot(rawX1, rawY1);
    let i1: RocketInput = {
      moveX: len1 > 1 ? rawX1 / len1 : rawX1,
      moveY: len1 > 1 ? rawY1 / len1 : rawY1,
      boost: boost1Ref.current || kb1,
    };

    if (flippedPerspective) {
      i1 = {
        moveX: -i1.moveX,
        moveY: -i1.moveY,
        boost: i1.boost,
      };
    }

    // P2 keyboard (Arrow keys + Enter / Space / ShiftRight) for Local 2P
    const kx2 = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const ky2 = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    const rawX2 = stick2Ref.current.moveX + kx2;
    const rawY2 = stick2Ref.current.moveY + ky2;
    const len2 = Math.hypot(rawX2, rawY2);
    const i2: RocketInput = {
      moveX: len2 > 1 ? rawX2 / len2 : rawX2,
      moveY: len2 > 1 ? rawY2 / len2 : rawY2,
      boost:
        boost2Ref.current ||
        keys.has('Enter') ||
        keys.has('Slash') ||
        keys.has('ShiftRight') ||
        (mode === 'LOCAL_2P' && keys.has('Space')),
    };

    return { i1, i2 };
  }, [flippedPerspective, isOnline, mode]);

  // Smart delta-only input sender (max ~20Hz, sends only on change or 350ms keepalive)
  useEffect(() => {
    if (!isOnline || !onSendRocketInput || isSpectator) return;
    let lastSentKey = '';
    let lastSentAt = 0;
    const id = window.setInterval(() => {
      if (latestServerStateRef.current.phase !== 'PLAYING') {
        if (lastSentKey !== '0,0,0') {
          lastSentKey = '0,0,0';
          lastSentAt = performance.now();
          onSendRocketInput(EMPTY_ROCKET_INPUT);
        }
        return;
      }
      const { i1 } = readPlayerInputs();
      const qx = Math.round(i1.moveX * 10) / 10;
      const qy = Math.round(i1.moveY * 10) / 10;
      const qb = i1.boost ? 1 : 0;
      const key = `${qx},${qy},${qb}`;
      const now = performance.now();
      const isMoving = Math.abs(qx) > 0.05 || Math.abs(qy) > 0.05 || qb === 1;
      if (key !== lastSentKey || (isMoving && now - lastSentAt >= 350)) {
        lastSentKey = key;
        lastSentAt = now;
        onSendRocketInput({ moveX: qx, moveY: qy, boost: i1.boost });
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [isOnline, isSpectator, onSendRocketInput, readPlayerInputs]);

  // Main 60fps simulation + Pop-Art Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const drawCar = (
      ctx: CanvasRenderingContext2D,
      car: RocketCar,
      bodyColor: string,
      highlightColor: string,
      shadowColor: string,
      timeSec: number
    ) => {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);

      // Ground drop shadow
      ctx.fillStyle = 'rgba(7, 11, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 3, RL_CAR_RADIUS + 4, RL_CAR_RADIUS * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boost Flame Exhaust
      if (car.isBoosting) {
        const flicker = 14 + Math.sin(timeSec * 45) * 4 + Math.random() * 5;
        ctx.fillStyle = '#FF5A4E';
        ctx.strokeStyle = '#131C33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, -6);
        ctx.lineTo(-16 - flicker * 1.25, 0);
        ctx.lineTo(-16, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFD22E';
        ctx.beginPath();
        ctx.moveTo(-16, -3.5);
        ctx.lineTo(-16 - flicker * 0.8, 0);
        ctx.lineTo(-16, 3.5);
        ctx.closePath();
        ctx.fill();
      }

      // 4 Chunky Cartoon Tires
      ctx.fillStyle = '#0B1120';
      const wheels = [
        [-13, -13],
        [6, -13],
        [-13, 8],
        [6, 8],
      ];
      for (const [wx, wy] of wheels) {
        ctx.beginPath();
        ctx.roundRect(wx, wy, 9, 5, 2);
        ctx.fill();
      }

      // Rocket Spoiler
      ctx.fillStyle = shadowColor;
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-19, -11, 6, 22, 2.5);
      ctx.fill();
      ctx.stroke();

      // Main Car Chassis
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-17, -11, 34, 22, 8);
      ctx.fill();
      ctx.stroke();

      // Racing Stripe + Glossy Bevel
      ctx.fillStyle = highlightColor;
      ctx.beginPath();
      ctx.roundRect(-12, -8, 22, 5, 2.5);
      ctx.fill();

      // Cockpit Windshield Visor
      ctx.fillStyle = '#131C33';
      ctx.beginPath();
      ctx.roundRect(1, -7.5, 10, 15, 4);
      ctx.fill();

      ctx.fillStyle = '#FFFDF5';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.roundRect(6, -5, 3, 6, 1.5);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    const drawArena = (
      ctx: CanvasRenderingContext2D,
      state: RocketMatchState,
      timeSec: number
    ) => {
      ctx.clearRect(0, 0, RL_PITCH_W, RL_PITCH_H);
      ctx.save();

      if (flippedPerspective) {
        ctx.translate(RL_PITCH_W / 2, RL_PITCH_H / 2);
        ctx.rotate(Math.PI);
        ctx.translate(-RL_PITCH_W / 2, -RL_PITCH_H / 2);
      }

      // Outer Ink-Navy Base
      ctx.fillStyle = '#131C33';
      ctx.fillRect(0, 0, RL_PITCH_W, RL_PITCH_H);

      // Pitch Surface Rounded Box
      const px = RL_WALL;
      const py = RL_GOAL_DEPTH;
      const pw = RL_PITCH_W - RL_WALL * 2;
      const ph = RL_PITCH_H - RL_GOAL_DEPTH * 2;

      ctx.fillStyle = '#182444';
      ctx.strokeStyle = '#2A4382';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, RL_CORNER_R - 8);
      ctx.fill();
      ctx.stroke();

      // Alternating Turf Stripes
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, RL_CORNER_R - 8);
      ctx.clip();
      const stripeCount = 8;
      const stripeH = ph / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(34, 85, 214, 0.14)';
          ctx.fillRect(px, py + i * stripeH, pw, stripeH);
        }
      }

      // Center Line & Circle
      ctx.strokeStyle = 'rgba(255, 253, 245, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, RL_PITCH_H / 2);
      ctx.lineTo(px + pw, RL_PITCH_H / 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(RL_PITCH_W / 2, RL_PITCH_H / 2, 52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 210, 46, 0.25)';
      ctx.beginPath();
      ctx.arc(RL_PITCH_W / 2, RL_PITCH_H / 2, 8, 0, Math.PI * 2);
      ctx.fill();

      // Penalty Boxes
      const boxW = RL_GOAL_HALF_W * 2 + 44;
      const boxX = RL_PITCH_W / 2 - boxW / 2;
      ctx.strokeStyle = 'rgba(255, 90, 78, 0.45)';
      ctx.strokeRect(boxX, py, boxW, 56);
      ctx.strokeStyle = 'rgba(6, 214, 250, 0.45)';
      ctx.strokeRect(boxX, py + ph - 56, boxW, 56);
      ctx.restore();

      // Top Goal (Coral P2/Bot defends, Cyan attacks)
      const gLeft = RL_PITCH_W / 2 - RL_GOAL_HALF_W;
      const gWidth = RL_GOAL_HALF_W * 2;
      ctx.fillStyle = 'rgba(255, 90, 78, 0.24)';
      ctx.strokeStyle = '#FF5A4E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(gLeft, 3, gWidth, RL_GOAL_DEPTH - 2, [10, 10, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Bottom Goal (Cyan P1 defends, Coral attacks)
      ctx.fillStyle = 'rgba(6, 214, 250, 0.24)';
      ctx.strokeStyle = '#06D6FA';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(
        gLeft,
        RL_PITCH_H - RL_GOAL_DEPTH - 1,
        gWidth,
        RL_GOAL_DEPTH - 2,
        [0, 0, 10, 10]
      );
      ctx.fill();
      ctx.stroke();

      // Goal Posts
      const posts = [
        { x: gLeft, y: RL_GOAL_DEPTH, c: '#FF5A4E' },
        { x: gLeft + gWidth, y: RL_GOAL_DEPTH, c: '#FF5A4E' },
        { x: gLeft, y: RL_PITCH_H - RL_GOAL_DEPTH, c: '#06D6FA' },
        { x: gLeft + gWidth, y: RL_PITCH_H - RL_GOAL_DEPTH, c: '#06D6FA' },
      ];
      for (const p of posts) {
        ctx.fillStyle = p.c;
        ctx.strokeStyle = '#0B1120';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Boost Pads
      for (const pad of state.pads) {
        const radius = pad.big ? 10 : 7;
        if (pad.cooldownMs === 0) {
          const pulse = 1 + Math.sin(timeSec * 5 + pad.id) * 0.14;
          ctx.fillStyle = 'rgba(255, 210, 46, 0.28)';
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, radius * 1.55 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFD22E';
          ctx.strokeStyle = '#0B1120';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, radius * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(pad.x - 1.5, pad.y - 1.5, radius * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#131C33';
          ctx.strokeStyle = 'rgba(255, 210, 46, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, radius * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Shockwaves
      for (const sw of shockwavesRef.current) {
        const alpha = Math.max(0, sw.life / sw.maxLife);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 3.5 * alpha + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Boost exhaust & hit particles
      for (const pt of particlesRef.current) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = 'rgba(11, 17, 32, 0.6)';
        ctx.lineWidth = 1;
        if (pt.shape === 'rect') {
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.7);
          ctx.strokeRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Cars
      drawCar(ctx, state.p2, '#FF5A4E', '#FF9A92', '#C92C20', timeSec);
      drawCar(ctx, state.p1, '#06D6FA', '#8CF0FF', '#0284C7', timeSec);

      // Ball (Pop-Art Arcade Sphere)
      ctx.save();
      ctx.translate(state.ball.x, state.ball.y);
      // Shadow
      ctx.fillStyle = 'rgba(7, 11, 22, 0.42)';
      ctx.beginPath();
      ctx.ellipse(2, 5, RL_BALL_RADIUS, RL_BALL_RADIUS * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(state.ball.angle);
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, RL_BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating Hexagon / Stripes
      ctx.fillStyle = '#131C33';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const rx = Math.cos(a) * 6.5;
        const ry = Math.sin(a) * 6.5;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#131C33';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
        ctx.lineTo(Math.cos(a) * (RL_BALL_RADIUS - 1), Math.sin(a) * (RL_BALL_RADIUS - 1));
        ctx.stroke();
      }

      // Glossy top arc highlight
      ctx.rotate(-state.ball.angle);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-5, -6, 5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now / 1000;

      let activeRenderState: RocketMatchState;

      if (isOnline) {
        const target = latestServerStateRef.current;
        const disp = displayStateRef.current;
        // Dead-reckoning horizon up to 220ms past last received server frame so weak Wi-Fi never freezes motion
        const packetAgeSec = Math.min(
          0.22,
          Math.max(0, (now - lastPacketAtRef.current) / 1000)
        );
        const predP1X = Math.max(
          RL_WALL + RL_CAR_RADIUS,
          Math.min(
            RL_PITCH_W - RL_WALL - RL_CAR_RADIUS,
            target.p1.x + target.p1.vx * packetAgeSec
          )
        );
        const predP1Y = Math.max(
          RL_CAR_RADIUS + 4,
          Math.min(
            RL_PITCH_H - RL_CAR_RADIUS - 4,
            target.p1.y + target.p1.vy * packetAgeSec
          )
        );
        const predP2X = Math.max(
          RL_WALL + RL_CAR_RADIUS,
          Math.min(
            RL_PITCH_W - RL_WALL - RL_CAR_RADIUS,
            target.p2.x + target.p2.vx * packetAgeSec
          )
        );
        const predP2Y = Math.max(
          RL_CAR_RADIUS + 4,
          Math.min(
            RL_PITCH_H - RL_CAR_RADIUS - 4,
            target.p2.y + target.p2.vy * packetAgeSec
          )
        );
        const predBallX = Math.max(
          RL_WALL + RL_BALL_RADIUS,
          Math.min(
            RL_PITCH_W - RL_WALL - RL_BALL_RADIUS,
            target.ball.x + target.ball.vx * packetAgeSec
          )
        );
        const predBallY = Math.max(
          RL_BALL_RADIUS + 4,
          Math.min(
            RL_PITCH_H - RL_BALL_RADIUS - 4,
            target.ball.y + target.ball.vy * packetAgeSec
          )
        );

        const factor = 1 - Math.exp(-18 * dt);
        disp.phase = target.phase;
        disp.score1 = target.score1;
        disp.score2 = target.score2;
        disp.timeLeftMs = target.timeLeftMs;
        disp.overtime = target.overtime;
        disp.lastScorer = target.lastScorer;
        disp.pads = target.pads;

        const jumpDist = Math.hypot(
          predBallX - disp.ball.x,
          predBallY - disp.ball.y
        );
        if (jumpDist > 125) {
          disp.p1 = { ...target.p1, x: predP1X, y: predP1Y };
          disp.p2 = { ...target.p2, x: predP2X, y: predP2Y };
          disp.ball = { ...target.ball, x: predBallX, y: predBallY };
        } else {
          disp.p1.x = lerp(disp.p1.x, predP1X, factor);
          disp.p1.y = lerp(disp.p1.y, predP1Y, factor);
          disp.p1.angle = lerpAngle(disp.p1.angle, target.p1.angle, factor);
          disp.p1.boost = target.p1.boost;
          disp.p1.isBoosting = target.p1.isBoosting;

          disp.p2.x = lerp(disp.p2.x, predP2X, factor);
          disp.p2.y = lerp(disp.p2.y, predP2Y, factor);
          disp.p2.angle = lerpAngle(disp.p2.angle, target.p2.angle, factor);
          disp.p2.boost = target.p2.boost;
          disp.p2.isBoosting = target.p2.isBoosting;

          disp.ball.x = lerp(disp.ball.x, predBallX, factor);
          disp.ball.y = lerp(disp.ball.y, predBallY, factor);
          disp.ball.angle = target.ball.angle + target.ball.spin * packetAgeSec;
        }

        // Throttled HUD sync (~10Hz) for boost bars & match clock without per-frame React overhead
        hudTimer += dt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          const curHud = hudSnapshotRef.current;
          const nextClockSec = Math.ceil(target.timeLeftMs / 1000);
          const curClockSec = Math.ceil(curHud.timeLeftMs / 1000);
          if (
            Math.abs(curHud.boost1 - target.p1.boost) >= 1 ||
            Math.abs(curHud.boost2 - target.p2.boost) >= 1 ||
            nextClockSec !== curClockSec ||
            curHud.phase !== target.phase
          ) {
            setHud({
              score1: target.score1,
              score2: target.score2,
              boost1: target.p1.boost,
              boost2: target.p2.boost,
              timeLeftMs: target.timeLeftMs,
              overtime: target.overtime,
              phase: target.phase,
              lastScorer: target.lastScorer,
            });
          }
        }
        activeRenderState = disp;
      } else {
        const st = offlineStateRef.current;
        const { i1, i2 } = readPlayerInputs();
        const resolvedI2 =
          mode === 'BOT' ? computeRocketBotInput(st, difficulty) : i2;

        const prevPhase = st.phase;
        stepRocketMatch(st, i1, resolvedI2, dt);

        if (st.lastHit && st.lastHit.seq !== lastHitSeqRef.current) {
          lastHitSeqRef.current = st.lastHit.seq;
          spawnHitFx(st.lastHit.x, st.lastHit.y, st.lastHit.power);
          soundFX.playPlace();
        }
        if (st.lastGoal && st.lastGoal.seq !== lastGoalSeqRef.current) {
          lastGoalSeqRef.current = st.lastGoal.seq;
          spawnGoalExplosion(st.lastGoal.x, st.lastGoal.y, st.lastGoal.scorer);
          soundFX.playClear(2, 2);
          haptics.playClear(2);
        }
        if (prevPhase !== 'FINISHED' && st.phase === 'FINISHED') {
          soundFX.playGameOver();
        }

        hudTimer += dt;
        if (hudTimer >= 0.065 || prevPhase !== st.phase) {
          hudTimer = 0;
          setHud({
            score1: st.score1,
            score2: st.score2,
            boost1: st.p1.boost,
            boost2: st.p2.boost,
            timeLeftMs: st.timeLeftMs,
            overtime: st.overtime,
            phase: st.phase,
            lastScorer: st.lastScorer,
          });
        }
        activeRenderState = st;
      }

      // Boost exhaust sparkle trail
      for (const car of [activeRenderState.p1, activeRenderState.p2]) {
        if (car.isBoosting && Math.random() < 0.75) {
          const backX = car.x - Math.cos(car.angle) * 18;
          const backY = car.y - Math.sin(car.angle) * 18;
          particlesRef.current.push({
            x: backX + (Math.random() - 0.5) * 6,
            y: backY + (Math.random() - 0.5) * 6,
            vx: -Math.cos(car.angle) * 65 + (Math.random() - 0.5) * 35,
            vy: -Math.sin(car.angle) * 65 + (Math.random() - 0.5) * 35,
            life: 0.25,
            maxLife: 0.25,
            size: 4 + Math.random() * 3,
            color: Math.random() < 0.5 ? '#FFD22E' : '#FF5A4E',
            shape: 'circle',
            rot: 0,
            vRot: 0,
          });
        }
      }

      // Update particles & shockwaves
      particlesRef.current = particlesRef.current.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-3 * dt);
        p.vy *= Math.exp(-3 * dt);
        p.rot += p.vRot * dt;
        return true;
      });

      shockwavesRef.current = shockwavesRef.current.filter((sw) => {
        sw.life -= dt;
        if (sw.life <= 0) return false;
        const progress = 1 - sw.life / sw.maxLife;
        sw.radius = lerp(10, sw.maxRadius, progress);
        return true;
      });

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawArena(ctx, activeRenderState, timeSec);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    difficulty,
    flippedPerspective,
    isOnline,
    mode,
    readPlayerInputs,
    spawnGoalExplosion,
    spawnHitFx,
  ]);

  const myScore = flippedPerspective ? hud.score2 : hud.score1;
  const oppScore = flippedPerspective ? hud.score1 : hud.score2;
  const myBoost = flippedPerspective ? hud.boost2 : hud.boost1;
  const oppBoost = flippedPerspective ? hud.boost1 : hud.boost2;

  const bottomLabel = isOnline
    ? (flippedPerspective ? p2Player?.name : p1Player?.name) ?? 'Blue'
    : 'Blue';
  const topLabel = isOnline
    ? (flippedPerspective ? p1Player?.name : p2Player?.name) ?? 'Coral'
    : mode === 'BOT'
    ? 'Bot'
    : 'Coral';

  const resultHeadline = useMemo(() => {
    if (hud.phase !== 'FINISHED') return '';
    if (isOnline) {
      if (myScore > oppScore) return t.youWon;
      if (myScore < oppScore) return t.youLost;
      return t.chessDraw;
    }
    if (hud.score1 > hud.score2) return t.rocketBlueWins;
    if (hud.score2 > hud.score1) return t.rocketCoralWins;
    return t.chessDraw;
  }, [hud.phase, hud.score1, hud.score2, isOnline, myScore, oppScore, t]);

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-3 sm:px-5 pt-[max(2.2rem,calc(env(safe-area-inset-top)+0.75rem))] pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] sm:py-5 select-none">
      <div className="w-full max-w-[440px] flex-1 flex flex-col justify-between gap-2.5">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_0_#131C33] truncate">
                {isOnline ? onlineRoom!.name : t.rocketTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? t.soundToggleMute : t.soundToggleUnmute}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-700" />
              )}
            </button>
            {(!isOnline || myPlayer?.isHost) && (
              <button
                type="button"
                onClick={() => {
                  if (hud.phase === 'FINISHED') {
                    if (isOnline) onRestartRoom?.();
                    else restartOffline();
                  } else {
                    setConfirmRestartOpen(true);
                  }
                }}
                aria-label={t.restart}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            {isOnline && onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label={t.leaveRoom}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#FFFDF5] hover:bg-rose-100 border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Offline Mode & Bot Difficulty Switcher */}
        {!isOnline && (
          <section className="flex items-center justify-between gap-2 shrink-0">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-1 flex-1">
              <button
                type="button"
                onClick={() => {
                  setMode('BOT');
                  restartOffline();
                }}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'BOT'
                    ? 'bg-[#FFD22E] text-[#131C33] border border-[#131C33]'
                    : 'text-slate-700 hover:text-[#131C33]'
                }`}
              >
                <Bot className="w-3.5 h-3.5 shrink-0" />
                <span>{t.chessVsBot}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('LOCAL_2P');
                  restartOffline();
                }}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'LOCAL_2P'
                    ? 'bg-[#06D6FA] text-[#131C33] border border-[#131C33]'
                    : 'text-slate-700 hover:text-[#131C33]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{t.chessLocal2P}</span>
              </button>
            </div>

            {mode === 'BOT' && (
              <div className="grid grid-cols-3 p-1 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] gap-0.5 shrink-0">
                {(['easy', 'medium', 'hard'] as RocketBotDifficulty[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setDifficulty(lvl);
                      soundFX.playPickup();
                    }}
                    className={`min-h-[36px] px-2 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-[#131C33] text-[#FFD22E]'
                        : 'text-slate-700 hover:text-[#131C33]'
                    }`}
                  >
                    {lvl === 'easy'
                      ? t.chessDiffEasy
                      : lvl === 'medium'
                      ? t.chessDiffMedium
                      : t.chessDiffHard}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Pop-Art Scoreboard & Boost Bar */}
        <section className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_4px_0_#131C33] rounded-2xl px-3 py-2 shrink-0">
          {/* Bottom Player (Cyan or My Side) */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#131C33] truncate">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#131C33] shrink-0"
                  style={{
                    backgroundColor: flippedPerspective ? '#FF5A4E' : '#06D6FA',
                  }}
                />
                <span className="truncate">{bottomLabel}</span>
              </span>
              <span className="font-display text-xl font-black text-[#131C33] tabular-nums">
                {myScore}
              </span>
            </div>
            <div className="mt-1 h-2 w-full rounded-full bg-slate-200 border border-[#131C33] overflow-hidden">
              <div
                className="h-full bg-[#FFD22E] transition-[width] duration-75"
                style={{ width: `${Math.round(myBoost)}%` }}
              />
            </div>
          </div>

          {/* Match Clock / Overtime Badge */}
          <div
            className={`px-3 py-1.5 rounded-xl border-2 border-[#131C33] font-mono-code text-sm font-black tabular-nums ${
              hud.overtime
                ? 'bg-[#FFD22E] text-[#131C33] animate-pulse'
                : hud.timeLeftMs <= 10_000
                ? 'bg-[#FF5A4E] text-white'
                : 'bg-[#131C33] text-white'
            }`}
          >
            {hud.overtime ? 'OT!' : formatClock(hud.timeLeftMs)}
          </div>

          {/* Top Player / Bot */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-display text-xl font-black text-[#131C33] tabular-nums">
                {oppScore}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#131C33] truncate">
                <span className="truncate">{topLabel}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#131C33] shrink-0"
                  style={{
                    backgroundColor: flippedPerspective ? '#06D6FA' : '#FF5A4E',
                  }}
                />
              </span>
            </div>
            <div className="mt-1 h-2 w-full rounded-full bg-slate-200 border border-[#131C33] overflow-hidden">
              <div
                className="h-full bg-[#FF8E2B] ml-auto transition-[width] duration-75"
                style={{ width: `${Math.round(oppBoost)}%` }}
              />
            </div>
          </div>
        </section>

        {/* Local 2P Top Inverted Touch Bar */}
        {!isOnline && mode === 'LOCAL_2P' && (
          <div
            data-no-bg-drag="true"
            className="flex items-center justify-between gap-3 px-2 shrink-0"
          >
            <button
              type="button"
              data-no-bg-drag="true"
              onPointerDown={(e) => {
                e.preventDefault();
                boost2Ref.current = true;
              }}
              onPointerUp={() => {
                boost2Ref.current = false;
              }}
              onPointerLeave={() => {
                boost2Ref.current = false;
              }}
              onPointerCancel={() => {
                boost2Ref.current = false;
              }}
              className="min-h-[48px] px-4 rounded-2xl bg-[#FF5A4E] active:bg-[#FF8E2B] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none font-display text-xs font-black text-white inline-flex items-center gap-1.5 touch-none cursor-pointer rotate-180"
            >
              <Flame className="w-4 h-4" />
              <span>{t.rocketBoostBtn}</span>
            </button>

            <div className="text-[11px] font-bold text-blue-100 text-center">
              P2 · ↑↓←→ + Enter
            </div>

            <VirtualJoystick
              label="Player 2 steering"
              accentColor="#FF5A4E"
              onChange={(vec) => {
                stick2Ref.current = vec;
              }}
            />
          </div>
        )}

        {/* Stadium Pitch Canvas */}
        <section className="relative flex-1 min-h-0 flex items-center justify-center">
          <div
            data-no-bg-drag="true"
            className="relative aspect-[360/520] h-full max-h-[min(54dvh,470px)] w-auto max-w-full rounded-2xl border-[3px] border-[#0B1120] overflow-hidden bg-[#131C33]"
            style={{
              boxShadow: '0 0 28px rgba(6, 214, 250, 0.35), 0 6px 0 #0B1120',
            }}
          >
            <canvas
              ref={canvasRef}
              width={RL_PITCH_W}
              height={RL_PITCH_H}
              className="w-full h-full block touch-none"
            />

            {/* Online Waiting Overlay */}
            {isOnline && hud.phase === 'WAITING' && (
              <div className="absolute inset-0 z-20 bg-[#0B1120]/82 flex items-center justify-center p-5 text-center">
                <div className="w-full max-w-[270px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_6px_0_#131C33] space-y-2">
                  <div className="font-display text-lg font-extrabold text-[#131C33]">
                    {t.waitingFriend}
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    {onlineRoom?.name} · {t.roomCode}: {onlineRoom?.id}
                  </p>
                </div>
              </div>
            )}

            {/* GOAL! Celebration Banner */}
            {hud.phase === 'GOAL' && (
              <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
                <div className="px-6 py-3 rounded-2xl bg-[#FFD22E] border-[3px] border-[#131C33] shadow-[0_6px_0_#131C33] animate-piece-pop text-center">
                  <div className="font-display text-3xl sm:text-4xl font-black text-[#131C33] tracking-tight">
                    {t.rocketGoalBanner}
                  </div>
                </div>
              </div>
            )}

            {/* Match Finished Modal */}
            {hud.phase === 'FINISHED' && (
              <div className="absolute inset-0 z-30 bg-[#0B1120]/84 flex items-center justify-center p-5 text-center animate-modal-enter">
                <div className="w-full max-w-[280px] rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#FFD22E] border-2 border-[#131C33] flex items-center justify-center mx-auto shadow-[0_2px_0_#131C33]">
                    <Crown className="w-6 h-6 text-[#131C33]" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-black text-[#131C33]">
                      {resultHeadline}
                    </h2>
                    <p className="text-sm font-extrabold text-slate-700 mt-1 tabular-nums">
                      {myScore} – {oppScore}
                    </p>
                  </div>

                  {!isOnline || myPlayer?.isHost ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOnline) onRestartRoom?.();
                        else restartOffline();
                      }}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] border-2 border-[#131C33] font-display text-sm font-extrabold text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      {isOnline ? t.restartForAll : t.playAgain}
                    </button>
                  ) : (
                    <p className="text-xs font-bold text-slate-700">
                      {t.waitingForHost}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Bottom Touch Controls (Joystick + Boost) or 3rd Player Spectator Banner */}
        {isSpectator ? (
          <section className="px-4 py-3 rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-center text-xs font-extrabold text-[#131C33] shrink-0">
            {t.spectatorQueueBadge}
          </section>
        ) : (
          <section
            data-no-bg-drag="true"
            className="flex items-center justify-between gap-3 px-2 shrink-0"
          >
            <VirtualJoystick
              label={t.rocketTitle}
              accentColor={flippedPerspective ? '#FF5A4E' : '#06D6FA'}
              onChange={(vec) => {
                stick1Ref.current = vec;
              }}
            />

            <div className="text-center text-[11px] font-bold text-blue-100 leading-snug hidden sm:block">
              {t.rocketControlsHint}
            </div>

            <button
              type="button"
              data-no-bg-drag="true"
              onPointerDown={(e) => {
                e.preventDefault();
                boost1Ref.current = true;
              }}
              onPointerUp={() => {
                boost1Ref.current = false;
              }}
              onPointerLeave={() => {
                boost1Ref.current = false;
              }}
              onPointerCancel={() => {
                boost1Ref.current = false;
              }}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFD22E] active:bg-[#FF8E2B] border-[3px] border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none flex flex-col items-center justify-center gap-1 text-[#131C33] touch-none select-none cursor-pointer transition-colors"
            >
              <Zap className="w-7 h-7 fill-current" />
              <span className="font-display text-xs font-black tracking-wide uppercase">
                {t.rocketBoostBtn}
              </span>
            </button>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmRestartOpen}
        title={t.restartConfirmTitle}
        description={t.restartConfirmDesc}
        confirmLabel={t.confirmYes}
        cancelLabel={t.confirmNo}
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={() => {
          setConfirmRestartOpen(false);
          if (isOnline) onRestartRoom?.();
          else restartOffline();
        }}
      />
    </div>
  );
}
