// Shared pure 2D Raft Fishing & Weapon Duel simulation
// Runs identically offline (vs Bot in More Games) and server-side in Multiplayer rooms.

export const RAFT_W = 360;
export const RAFT_H = 440;
export const RAFT_MAX_HP = 100;
export const RAFT_MAX_SHIELD = 40;
export const RAFT_INVENTORY_SIZE = 6;
export const RAFT_P1_Y = 386;
export const RAFT_P2_Y = 54;

export type RaftItemId =
  | 'rocket'
  | 'pistol'
  | 'bomb'
  | 'harpoon'
  | 'medkit'
  | 'shield';

export type RaftBubbleTier = 'normal' | 'gold' | 'mint';
export type RaftBotDifficulty = 'easy' | 'medium' | 'hard';

export interface RaftItemSpec {
  id: RaftItemId;
  damage: number;
  heal: number;
  shield: number;
  speed: number;
  color: string;
  accent: string;
}

export const RAFT_ITEMS: Record<RaftItemId, RaftItemSpec> = {
  rocket: {
    id: 'rocket',
    damage: 30,
    heal: 0,
    shield: 0,
    speed: 440,
    color: '#FF5A4E',
    accent: '#FFD22E',
  },
  bomb: {
    id: 'bomb',
    damage: 23,
    heal: 0,
    shield: 0,
    speed: 350,
    color: '#131C33',
    accent: '#FF8E2B',
  },
  harpoon: {
    id: 'harpoon',
    damage: 19,
    heal: 0,
    shield: 0,
    speed: 520,
    color: '#06D6FA',
    accent: '#8CF0FF',
  },
  pistol: {
    id: 'pistol',
    damage: 14,
    heal: 0,
    shield: 0,
    speed: 590,
    color: '#FFD22E',
    accent: '#FFF6B3',
  },
  medkit: {
    id: 'medkit',
    damage: 0,
    heal: 18,
    shield: 0,
    speed: 0,
    color: '#34D366',
    accent: '#FFFDF5',
  },
  shield: {
    id: 'shield',
    damage: 0,
    heal: 0,
    shield: 24,
    speed: 0,
    color: '#38BDF8',
    accent: '#E0F2FE',
  },
};

export interface SeaBubble {
  id: number;
  x: number;
  y: number;
  radius: number;
  tier: RaftBubbleTier;
  ageMs: number;
  lifeMs: number;
}

export interface RaftCastState {
  status: 'IDLE' | 'CASTING' | 'REELING';
  targetX: number;
  targetY: number;
  progress: number; // 0..1
  caughtItem: RaftItemId | null;
  missSplash: boolean;
}

export interface RaftProjectile {
  id: number;
  owner: 1 | 2;
  item: RaftItemId;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number; // 0..1
  durationMs: number;
}

export interface RaftPlayerState {
  x: number;
  hp: number;
  shield: number;
  inventory: (RaftItemId | null)[];
  cast: RaftCastState;
  hitFlashMs: number;
}

export interface RaftEventNotice {
  seq: number;
  kind: 'catch' | 'hit' | 'heal' | 'shield' | 'miss';
  side: 1 | 2;
  x: number;
  y: number;
  amount: number;
  item?: RaftItemId;
}

export interface RaftDuelState {
  phase: 'WAITING' | 'PLAYING' | 'FINISHED';
  winner: 1 | 2 | null;
  p1: RaftPlayerState;
  p2: RaftPlayerState;
  bubbles: SeaBubble[];
  projectiles: RaftProjectile[];
  nextBubbleInMs: number;
  nextEntityId: number;
  elapsedMs: number;
  lastEvent: RaftEventNotice | null;
}

export interface RaftCompactFrame {
  ph: RaftDuelState['phase'];
  w: 1 | 2 | null;
  // [hp, shield, inv_csv, cast_status(0|1|2), tx, ty, prog, caught_code]
  p1: [number, number, string, number, number, number, number, string];
  p2: [number, number, string, number, number, number, number, string];
  // [id, x, y, r, tier(0|1|2), age, life]
  bb: [number, number, number, number, number, number, number][];
  // [id, owner, item_code, sx, sy, tx, ty, prog]
  pr: [number, 1 | 2, string, number, number, number, number, number][];
  // [seq, kind(0..4), side, x, y, amount, item_code]
  ev?: [number, number, 1 | 2, number, number, number, string];
}

const ITEM_TO_CODE: Record<RaftItemId, string> = {
  rocket: 'r',
  pistol: 'p',
  bomb: 'b',
  harpoon: 'h',
  medkit: 'm',
  shield: 's',
};

const CODE_TO_ITEM: Record<string, RaftItemId> = {
  r: 'rocket',
  p: 'pistol',
  b: 'bomb',
  h: 'harpoon',
  m: 'medkit',
  s: 'shield',
};

const EVENT_KINDS: RaftEventNotice['kind'][] = [
  'catch',
  'hit',
  'heal',
  'shield',
  'miss',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function emptyInventory(): (RaftItemId | null)[] {
  return Array.from({ length: RAFT_INVENTORY_SIZE }, () => null);
}

function createPlayerState(): RaftPlayerState {
  return {
    x: RAFT_W / 2,
    hp: RAFT_MAX_HP,
    shield: 0,
    inventory: emptyInventory(),
    cast: {
      status: 'IDLE',
      targetX: RAFT_W / 2,
      targetY: RAFT_H / 2,
      progress: 0,
      caughtItem: null,
      missSplash: false,
    },
    hitFlashMs: 0,
  };
}

function randomBubbleDelayMs(): number {
  return 900 + Math.round(Math.random() * 1350);
}

function pickLootForTier(tier: RaftBubbleTier): RaftItemId {
  const r = Math.random();
  if (tier === 'gold') {
    if (r < 0.42) return 'rocket';
    if (r < 0.76) return 'bomb';
    return 'shield';
  }
  if (tier === 'mint') {
    if (r < 0.5) return 'medkit';
    if (r < 0.8) return 'shield';
    return 'harpoon';
  }
  // normal bubble
  if (r < 0.34) return 'pistol';
  if (r < 0.64) return 'harpoon';
  if (r < 0.85) return 'bomb';
  return 'medkit';
}

export function spawnRandomSeaBubble(state: RaftDuelState): SeaBubble {
  const r = Math.random();
  const tier: RaftBubbleTier = r < 0.23 ? 'gold' : r < 0.41 ? 'mint' : 'normal';
  const radius = tier === 'gold' ? 21 : tier === 'mint' ? 19 : 18;

  // Keep slight spacing from existing bubbles
  let bx = 42 + Math.random() * (RAFT_W - 84);
  let by = 114 + Math.random() * (RAFT_H - 228);
  for (let attempt = 0; attempt < 6; attempt++) {
    const cx = 42 + Math.random() * (RAFT_W - 84);
    const cy = 114 + Math.random() * (RAFT_H - 228);
    const tooClose = state.bubbles.some(
      (b) => Math.hypot(b.x - cx, b.y - cy) < 50
    );
    bx = cx;
    by = cy;
    if (!tooClose) break;
  }

  const bubble: SeaBubble = {
    id: state.nextBubbleInMs > -1 ? state.nextEntityId++ : state.nextEntityId++,
    x: Math.round(bx),
    y: Math.round(by),
    radius,
    tier,
    ageMs: 0,
    lifeMs: tier === 'gold' ? 4300 : 5600 + Math.round(Math.random() * 1400),
  };
  state.bubbles.push(bubble);
  return bubble;
}

export function createRaftDuelState(
  initialPhase: 'WAITING' | 'PLAYING' = 'PLAYING'
): RaftDuelState {
  const state: RaftDuelState = {
    phase: initialPhase,
    winner: null,
    p1: createPlayerState(),
    p2: createPlayerState(),
    bubbles: [],
    projectiles: [],
    nextBubbleInMs: 700,
    nextEntityId: 1,
    elapsedMs: 0,
    lastEvent: null,
  };

  if (initialPhase === 'PLAYING') {
    spawnRandomSeaBubble(state);
    spawnRandomSeaBubble(state);
  }
  return state;
}

function pushEvent(
  state: RaftDuelState,
  kind: RaftEventNotice['kind'],
  side: 1 | 2,
  x: number,
  y: number,
  amount: number,
  item?: RaftItemId
) {
  state.lastEvent = {
    seq: (state.lastEvent?.seq ?? 0) + 1,
    kind,
    side,
    x: Math.round(x),
    y: Math.round(y),
    amount,
    item,
  };
}

export function castRaftLine(
  state: RaftDuelState,
  side: 1 | 2,
  rawX: number,
  rawY: number
): boolean {
  if (state.phase !== 'PLAYING') return false;
  const player = side === 1 ? state.p1 : state.p2;
  if (player.cast.status !== 'IDLE') return false;

  const targetX = clamp(rawX, 24, RAFT_W - 24);
  const targetY = clamp(rawY, 96, RAFT_H - 96);

  // Snap gently onto nearby bubble if player tapped near its ripple
  let finalX = targetX;
  let finalY = targetY;
  let bestDist = 36;
  for (const b of state.bubbles) {
    const d = Math.hypot(b.x - targetX, b.y - targetY);
    if (d < bestDist) {
      bestDist = d;
      finalX = b.x;
      finalY = b.y;
    }
  }

  player.cast = {
    status: 'CASTING',
    targetX: finalX,
    targetY: finalY,
    progress: 0,
    caughtItem: null,
    missSplash: false,
  };
  return true;
}

function addItemToInventory(
  player: RaftPlayerState,
  item: RaftItemId
): boolean {
  const emptyIdx = player.inventory.findIndex((s) => s === null);
  if (emptyIdx >= 0) {
    player.inventory[emptyIdx] = item;
    return true;
  }
  // If inventory is full, shift older items left & keep latest weapon
  player.inventory.shift();
  player.inventory.push(item);
  return true;
}

export function useRaftInventorySlot(
  state: RaftDuelState,
  side: 1 | 2,
  slotIndex: number
): boolean {
  if (state.phase !== 'PLAYING') return false;
  if (slotIndex < 0 || slotIndex >= RAFT_INVENTORY_SIZE) return false;
  const player = side === 1 ? state.p1 : state.p2;
  const enemy = side === 1 ? state.p2 : state.p1;
  const item = player.inventory[slotIndex];
  if (!item) return false;

  player.inventory[slotIndex] = null;
  const spec = RAFT_ITEMS[item];
  const myY = side === 1 ? RAFT_P1_Y : RAFT_P2_Y;
  const enemyY = side === 1 ? RAFT_P2_Y : RAFT_P1_Y;

  if (spec.heal > 0) {
    const prevHp = player.hp;
    player.hp = Math.min(RAFT_MAX_HP, player.hp + spec.heal);
    pushEvent(
      state,
      'heal',
      side,
      player.x,
      myY,
      player.hp - prevHp,
      item
    );
    return true;
  }

  if (spec.shield > 0) {
    player.shield = Math.min(RAFT_MAX_SHIELD, player.shield + spec.shield);
    pushEvent(state, 'shield', side, player.x, myY, spec.shield, item);
    return true;
  }

  // Launch weapon projectile across the sea toward rival raft
  const dist = Math.hypot(enemy.x - player.x, enemyY - myY);
  const durationMs = Math.max(280, Math.round((dist / spec.speed) * 1000));
  state.projectiles.push({
    id: state.nextEntityId++,
    owner: side,
    item,
    x: player.x,
    y: myY + (side === 1 ? -18 : 18),
    startX: player.x,
    startY: myY + (side === 1 ? -18 : 18),
    targetX: enemy.x + (Math.random() - 0.5) * 26,
    targetY: enemyY,
    progress: 0,
    durationMs,
  });
  return true;
}

function resolveHookCatch(state: RaftDuelState, side: 1 | 2) {
  const player = side === 1 ? state.p1 : state.p2;
  const cx = player.cast.targetX;
  const cy = player.cast.targetY;

  let hitIdx = -1;
  let bestDist = 36;
  for (let i = 0; i < state.bubbles.length; i++) {
    const b = state.bubbles[i];
    const d = Math.hypot(b.x - cx, b.y - cy);
    if (d <= b.radius + 18 && d < bestDist) {
      bestDist = d;
      hitIdx = i;
    }
  }

  if (hitIdx >= 0) {
    const bubble = state.bubbles[hitIdx];
    state.bubbles.splice(hitIdx, 1);
    const item = pickLootForTier(bubble.tier);
    player.cast.caughtItem = item;
    player.cast.missSplash = false;
  } else {
    player.cast.caughtItem = null;
    player.cast.missSplash = true;
    pushEvent(state, 'miss', side, cx, cy, 0);
  }
  player.cast.status = 'REELING';
  player.cast.progress = 0;
}

function stepPlayerCast(
  state: RaftDuelState,
  side: 1 | 2,
  dtMs: number
) {
  const player = side === 1 ? state.p1 : state.p2;
  if (player.hitFlashMs > 0) {
    player.hitFlashMs = Math.max(0, player.hitFlashMs - dtMs);
  }
  if (player.cast.status === 'IDLE') return;

  if (player.cast.status === 'CASTING') {
    player.cast.progress = Math.min(1, player.cast.progress + dtMs / 185);
    if (player.cast.progress >= 1) {
      resolveHookCatch(state, side);
    }
    return;
  }

  if (player.cast.status === 'REELING') {
    player.cast.progress = Math.min(1, player.cast.progress + dtMs / 220);
    if (player.cast.progress >= 1) {
      const caught = player.cast.caughtItem;
      if (caught) {
        addItemToInventory(player, caught);
        pushEvent(
          state,
          'catch',
          side,
          player.cast.targetX,
          player.cast.targetY,
          1,
          caught
        );
      }
      player.cast = {
        status: 'IDLE',
        targetX: RAFT_W / 2,
        targetY: RAFT_H / 2,
        progress: 0,
        caughtItem: null,
        missSplash: false,
      };
    }
  }
}

export function stepRaftDuel(state: RaftDuelState, dtSec: number): void {
  if (state.phase !== 'PLAYING') return;
  const dt = clamp(dtSec, 0.001, 0.08);
  const dtMs = dt * 1000;
  state.elapsedMs += dtMs;

  // Age & expire bubbles
  state.bubbles = state.bubbles.filter((b) => {
    b.ageMs += dtMs;
    return b.ageMs < b.lifeMs;
  });

  // Random bubble spawns
  state.nextBubbleInMs -= dtMs;
  if (state.nextBubbleInMs <= 0) {
    if (state.bubbles.length < 5) {
      spawnRandomSeaBubble(state);
    }
    state.nextBubbleInMs = randomBubbleDelayMs();
  }

  // Step both players' fishing rods
  stepPlayerCast(state, 1, dtMs);
  stepPlayerCast(state, 2, dtMs);

  // Gentle raft bob horizontal sway
  state.p1.x = RAFT_W / 2 + Math.sin(state.elapsedMs * 0.0014) * 14;
  state.p2.x = RAFT_W / 2 - Math.sin(state.elapsedMs * 0.0014) * 14;

  // Step flying projectiles
  const surviving: RaftProjectile[] = [];
  for (const pr of state.projectiles) {
    pr.progress = Math.min(1, pr.progress + dtMs / pr.durationMs);
    pr.x = pr.startX + (pr.targetX - pr.startX) * pr.progress;
    pr.y = pr.startY + (pr.targetY - pr.startY) * pr.progress;

    if (pr.progress >= 1) {
      const targetSide: 1 | 2 = pr.owner === 1 ? 2 : 1;
      const target = targetSide === 1 ? state.p1 : state.p2;
      const rawDmg = RAFT_ITEMS[pr.item].damage;

      const blocked = Math.min(target.shield, rawDmg);
      target.shield = Math.max(0, target.shield - blocked);
      const hpLoss = Math.max(0, rawDmg - blocked);
      target.hp = Math.max(0, target.hp - hpLoss);
      target.hitFlashMs = 260;

      pushEvent(
        state,
        'hit',
        targetSide,
        pr.targetX,
        pr.targetY,
        rawDmg,
        pr.item
      );

      if (target.hp <= 0) {
        state.phase = 'FINISHED';
        state.winner = pr.owner;
      }
    } else {
      surviving.push(pr);
    }
  }
  state.projectiles = surviving;
}

// Bot AI brain for offline More Games play
export interface RaftBotBrain {
  castCooldownMs: number;
  useCooldownMs: number;
}

export function createRaftBotBrain(): RaftBotBrain {
  return {
    castCooldownMs: 1200,
    useCooldownMs: 1400,
  };
}

export function stepRaftBot(
  state: RaftDuelState,
  brain: RaftBotBrain,
  difficulty: RaftBotDifficulty,
  dtMs: number
): void {
  if (state.phase !== 'PLAYING') return;

  brain.castCooldownMs -= dtMs;
  brain.useCooldownMs -= dtMs;

  if (brain.castCooldownMs <= 0 && state.p2.cast.status === 'IDLE') {
    const emptySlots = state.p2.inventory.filter((s) => s === null).length;
    if (emptySlots > 0 && state.bubbles.length > 0) {
      // Pick highest value bubble
      const sorted = [...state.bubbles].sort((a, b) => {
        const rank = (t: RaftBubbleTier) =>
          t === 'gold' ? 3 : t === 'mint' ? 2 : 1;
        return rank(b.tier) - rank(a.tier);
      });
      const chosen =
        difficulty === 'easy'
          ? state.bubbles[Math.floor(Math.random() * state.bubbles.length)]
          : sorted[0];
      if (chosen) {
        const jitter = difficulty === 'easy' ? 22 : difficulty === 'medium' ? 10 : 3;
        castRaftLine(
          state,
          2,
          chosen.x + (Math.random() - 0.5) * jitter,
          chosen.y + (Math.random() - 0.5) * jitter
        );
      }
    }
    brain.castCooldownMs =
      difficulty === 'hard'
        ? 1050 + Math.random() * 550
        : difficulty === 'medium'
        ? 1450 + Math.random() * 750
        : 2050 + Math.random() * 1100;
  }

  if (brain.useCooldownMs <= 0) {
    // Check if bot needs heal first
    const medIdx = state.p2.inventory.findIndex((i) => i === 'medkit');
    const shieldIdx = state.p2.inventory.findIndex((i) => i === 'shield');
    if (state.p2.hp <= 75 && medIdx >= 0) {
      useRaftInventorySlot(state, 2, medIdx);
    } else if (state.p2.shield < 10 && shieldIdx >= 0) {
      useRaftInventorySlot(state, 2, shieldIdx);
    } else {
      const weaponIdx = state.p2.inventory.findIndex(
        (i) => i !== null && RAFT_ITEMS[i].damage > 0
      );
      if (weaponIdx >= 0) {
        useRaftInventorySlot(state, 2, weaponIdx);
      }
    }
    brain.useCooldownMs =
      difficulty === 'hard'
        ? 1100 + Math.random() * 700
        : difficulty === 'medium'
        ? 1550 + Math.random() * 900
        : 2150 + Math.random() * 1200;
  }
}

// Compact zero-bloat network frame encoding for weak school Wi-Fi
function encodePlayer(
  p: RaftPlayerState
): [number, number, string, number, number, number, number, string] {
  const inv = p.inventory.map((i) => (i ? ITEM_TO_CODE[i] : '.')).join('');
  const cs = p.cast.status === 'CASTING' ? 1 : p.cast.status === 'REELING' ? 2 : 0;
  const cc = p.cast.caughtItem ? ITEM_TO_CODE[p.cast.caughtItem] : '';
  return [
    p.hp,
    p.shield,
    inv,
    cs,
    Math.round(p.cast.targetX),
    Math.round(p.cast.targetY),
    Math.round(p.cast.progress * 100) / 100,
    cc,
  ];
}

function decodePlayer(
  target: RaftPlayerState,
  tuple: [number, number, string, number, number, number, number, string]
) {
  const [hp, shield, inv, cs, tx, ty, prog, cc] = tuple;
  if (hp < target.hp) {
    target.hitFlashMs = 240;
  }
  target.hp = hp;
  target.shield = shield;
  target.inventory = Array.from({ length: RAFT_INVENTORY_SIZE }, (_, idx) => {
    const ch = inv[idx];
    return ch && CODE_TO_ITEM[ch] ? CODE_TO_ITEM[ch] : null;
  });
  target.cast.status = cs === 1 ? 'CASTING' : cs === 2 ? 'REELING' : 'IDLE';
  target.cast.targetX = tx;
  target.cast.targetY = ty;
  target.cast.progress = prog;
  target.cast.caughtItem = cc && CODE_TO_ITEM[cc] ? CODE_TO_ITEM[cc] : null;
}

export function encodeRaftFrame(state: RaftDuelState): RaftCompactFrame {
  const frame: RaftCompactFrame = {
    ph: state.phase,
    w: state.winner,
    p1: encodePlayer(state.p1),
    p2: encodePlayer(state.p2),
    bb: state.bubbles.map((b) => [
      b.id,
      Math.round(b.x),
      Math.round(b.y),
      b.radius,
      b.tier === 'gold' ? 1 : b.tier === 'mint' ? 2 : 0,
      Math.round(b.ageMs),
      b.lifeMs,
    ]),
    pr: state.projectiles.map((pr) => [
      pr.id,
      pr.owner,
      ITEM_TO_CODE[pr.item],
      Math.round(pr.startX),
      Math.round(pr.startY),
      Math.round(pr.targetX),
      Math.round(pr.targetY),
      Math.round(pr.progress * 100) / 100,
    ]),
  };
  if (state.lastEvent) {
    const ev = state.lastEvent;
    frame.ev = [
      ev.seq,
      EVENT_KINDS.indexOf(ev.kind),
      ev.side,
      ev.x,
      ev.y,
      ev.amount,
      ev.item ? ITEM_TO_CODE[ev.item] : '',
    ];
  }
  return frame;
}

export function applyRaftFrame(
  target: RaftDuelState,
  frame: RaftCompactFrame
): void {
  target.phase = frame.ph;
  target.winner = frame.w;
  decodePlayer(target.p1, frame.p1);
  decodePlayer(target.p2, frame.p2);

  target.bubbles = frame.bb.map(([id, x, y, radius, tierCode, ageMs, lifeMs]) => ({
    id,
    x,
    y,
    radius,
    tier: tierCode === 1 ? 'gold' : tierCode === 2 ? 'mint' : 'normal',
    ageMs,
    lifeMs,
  }));

  target.projectiles = frame.pr.map(
    ([id, owner, itemCode, startX, startY, targetX, targetY, progress]) => ({
      id,
      owner,
      item: CODE_TO_ITEM[itemCode] ?? 'pistol',
      startX,
      startY,
      targetX,
      targetY,
      x: startX + (targetX - startX) * progress,
      y: startY + (targetY - startY) * progress,
      progress,
      durationMs: 400,
    })
  );

  if (frame.ev) {
    const [seq, kindIdx, side, x, y, amount, itemCode] = frame.ev;
    target.lastEvent = {
      seq,
      kind: EVENT_KINDS[kindIdx] ?? 'hit',
      side,
      x,
      y,
      amount,
      item: itemCode && CODE_TO_ITEM[itemCode] ? CODE_TO_ITEM[itemCode] : undefined,
    };
  }
}
