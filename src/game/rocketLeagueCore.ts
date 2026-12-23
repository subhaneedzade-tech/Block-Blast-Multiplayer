// Shared pure 2D top-down arcade Rocket League physics & AI simulation
// Runs identically offline (solo vs Bot / local 2P) and server-side in multiplayer rooms.

export const RL_PITCH_W = 360;
export const RL_PITCH_H = 520;
export const RL_WALL = 14;
export const RL_GOAL_DEPTH = 26;
export const RL_GOAL_HALF_W = 64; // goal opening = 128px centered at x=180 (116..244)
export const RL_CORNER_R = 46;

export const RL_CAR_RADIUS = 17;
export const RL_BALL_RADIUS = 18;
export const RL_MATCH_DURATION_MS = 90_000;
export const RL_GOAL_CELEBRATION_MS = 1_800;

export interface RocketCar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  boost: number; // 0..100
  isBoosting: boolean;
}

export interface RocketBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
}

export interface RocketBoostPad {
  id: number;
  x: number;
  y: number;
  amount: number;
  big: boolean;
  cooldownMs: number; // 0 = available
}

export interface RocketInput {
  moveX: number; // -1..1 desired horizontal direction
  moveY: number; // -1..1 desired vertical direction
  boost: boolean;
}

export interface RocketGoalEvent {
  scorer: 1 | 2;
  x: number;
  y: number;
  seq: number;
}

export interface RocketHitEvent {
  x: number;
  y: number;
  power: number;
  seq: number;
}

export interface RocketMatchState {
  phase: 'WAITING' | 'PLAYING' | 'GOAL' | 'FINISHED';
  p1: RocketCar;
  p2: RocketCar;
  ball: RocketBall;
  pads: RocketBoostPad[];
  score1: number; // Cyan / Bottom team (Player 1)
  score2: number; // Coral / Top team (Bot or Player 2)
  timeLeftMs: number;
  overtime: boolean;
  goalPauseMs: number;
  lastScorer: 1 | 2 | null;
  lastGoal: RocketGoalEvent | null;
  lastHit: RocketHitEvent | null;
}

export type RocketBotDifficulty = 'easy' | 'medium' | 'hard';

export interface RocketCompactFrame {
  seq: number;
  ph: RocketMatchState['phase'];
  tMs: number;
  ot: boolean;
  s1: number;
  s2: number;
  ls: 1 | 2 | null;
  // [x, y, vx, vy, angle, boost, isBoosting(0|1)]
  p1: [number, number, number, number, number, number, number];
  p2: [number, number, number, number, number, number, number];
  // [x, y, vx, vy, angle, spin]
  bl: [number, number, number, number, number, number];
  pc: number[];
  // [x, y, power, seq]
  hit?: [number, number, number, number];
  // [scorer, x, y, seq]
  goal?: [1 | 2, number, number, number];
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

function r3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function encodeRocketFrame(
  match: RocketMatchState,
  seq: number
): RocketCompactFrame {
  const frame: RocketCompactFrame = {
    seq,
    ph: match.phase,
    tMs: Math.round(match.timeLeftMs),
    ot: match.overtime,
    s1: match.score1,
    s2: match.score2,
    ls: match.lastScorer,
    p1: [
      r1(match.p1.x),
      r1(match.p1.y),
      r1(match.p1.vx),
      r1(match.p1.vy),
      r3(match.p1.angle),
      Math.round(match.p1.boost),
      match.p1.isBoosting ? 1 : 0,
    ],
    p2: [
      r1(match.p2.x),
      r1(match.p2.y),
      r1(match.p2.vx),
      r1(match.p2.vy),
      r3(match.p2.angle),
      Math.round(match.p2.boost),
      match.p2.isBoosting ? 1 : 0,
    ],
    bl: [
      r1(match.ball.x),
      r1(match.ball.y),
      r1(match.ball.vx),
      r1(match.ball.vy),
      r3(match.ball.angle),
      r1(match.ball.spin),
    ],
    pc: match.pads.map((p) => Math.round(p.cooldownMs)),
  };
  if (match.lastHit) {
    frame.hit = [
      r1(match.lastHit.x),
      r1(match.lastHit.y),
      r1(match.lastHit.power),
      match.lastHit.seq,
    ];
  }
  if (match.lastGoal) {
    frame.goal = [
      match.lastGoal.scorer,
      r1(match.lastGoal.x),
      r1(match.lastGoal.y),
      match.lastGoal.seq,
    ];
  }
  return frame;
}

export function applyRocketFrameToMatch(
  target: RocketMatchState,
  frame: RocketCompactFrame
): void {
  target.phase = frame.ph;
  target.timeLeftMs = frame.tMs;
  target.overtime = frame.ot;
  target.score1 = frame.s1;
  target.score2 = frame.s2;
  target.lastScorer = frame.ls;

  const [p1x, p1y, p1vx, p1vy, p1a, p1b, p1bst] = frame.p1;
  target.p1.x = p1x;
  target.p1.y = p1y;
  target.p1.vx = p1vx;
  target.p1.vy = p1vy;
  target.p1.angle = p1a;
  target.p1.boost = p1b;
  target.p1.isBoosting = p1bst === 1;

  const [p2x, p2y, p2vx, p2vy, p2a, p2b, p2bst] = frame.p2;
  target.p2.x = p2x;
  target.p2.y = p2y;
  target.p2.vx = p2vx;
  target.p2.vy = p2vy;
  target.p2.angle = p2a;
  target.p2.boost = p2b;
  target.p2.isBoosting = p2bst === 1;

  const [bx, by, bvx, bvy, ba, bspin] = frame.bl;
  target.ball.x = bx;
  target.ball.y = by;
  target.ball.vx = bvx;
  target.ball.vy = bvy;
  target.ball.angle = ba;
  target.ball.spin = bspin;

  for (let i = 0; i < target.pads.length && i < frame.pc.length; i++) {
    target.pads[i].cooldownMs = frame.pc[i];
  }

  if (frame.hit) {
    target.lastHit = {
      x: frame.hit[0],
      y: frame.hit[1],
      power: frame.hit[2],
      seq: frame.hit[3],
    };
  }
  if (frame.goal) {
    target.lastGoal = {
      scorer: frame.goal[0],
      x: frame.goal[1],
      y: frame.goal[2],
      seq: frame.goal[3],
    };
  }
}

const DEFAULT_PADS: Omit<RocketBoostPad, 'cooldownMs'>[] = [
  { id: 0, x: 56, y: 150, amount: 35, big: false },
  { id: 1, x: 304, y: 150, amount: 35, big: false },
  { id: 2, x: 56, y: 370, amount: 35, big: false },
  { id: 3, x: 304, y: 370, amount: 35, big: false },
  { id: 4, x: 42, y: 260, amount: 65, big: true },
  { id: 5, x: 318, y: 260, amount: 65, big: true },
];

export const EMPTY_ROCKET_INPUT: RocketInput = {
  moveX: 0,
  moveY: 0,
  boost: false,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createInitialRocketCarsAndBall(): {
  p1: RocketCar;
  p2: RocketCar;
  ball: RocketBall;
} {
  return {
    p1: {
      x: RL_PITCH_W / 2,
      y: RL_PITCH_H - RL_GOAL_DEPTH - 86,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      boost: 50,
      isBoosting: false,
    },
    p2: {
      x: RL_PITCH_W / 2,
      y: RL_GOAL_DEPTH + 86,
      vx: 0,
      vy: 0,
      angle: Math.PI / 2,
      boost: 50,
      isBoosting: false,
    },
    ball: {
      x: RL_PITCH_W / 2,
      y: RL_PITCH_H / 2,
      vx: 0,
      vy: 0,
      spin: 0,
      angle: 0,
    },
  };
}

export function createRocketMatchState(
  initialPhase: 'WAITING' | 'PLAYING' = 'PLAYING'
): RocketMatchState {
  const { p1, p2, ball } = createInitialRocketCarsAndBall();
  return {
    phase: initialPhase,
    p1,
    p2,
    ball,
    pads: DEFAULT_PADS.map((p) => ({ ...p, cooldownMs: 0 })),
    score1: 0,
    score2: 0,
    timeLeftMs: RL_MATCH_DURATION_MS,
    overtime: false,
    goalPauseMs: 0,
    lastScorer: null,
    lastGoal: null,
    lastHit: null,
  };
}

export function resetPositionsForKickoff(state: RocketMatchState): void {
  const { p1, p2, ball } = createInitialRocketCarsAndBall();
  state.p1 = p1;
  state.p2 = p2;
  state.ball = ball;
}

export function sanitizeRocketInput(raw: unknown): RocketInput {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_ROCKET_INPUT };
  const obj = raw as Record<string, unknown>;
  const mx =
    typeof obj.moveX === 'number' && Number.isFinite(obj.moveX)
      ? clamp(obj.moveX, -1, 1)
      : 0;
  const my =
    typeof obj.moveY === 'number' && Number.isFinite(obj.moveY)
      ? clamp(obj.moveY, -1, 1)
      : 0;
  const len = Math.hypot(mx, my);
  return {
    moveX: len > 1 ? mx / len : mx,
    moveY: len > 1 ? my / len : my,
    boost: Boolean(obj.boost),
  };
}

export function computeRocketBotInput(
  state: RocketMatchState,
  difficulty: RocketBotDifficulty = 'medium'
): RocketInput {
  const bot = state.p2;
  const ball = state.ball;

  // Bot defends TOP goal (y = RL_GOAL_DEPTH) and attacks BOTTOM goal (y = RL_PITCH_H - RL_GOAL_DEPTH)
  const targetGoalX = RL_PITCH_W / 2;
  const targetGoalY = RL_PITCH_H - RL_GOAL_DEPTH;

  // Predict ball briefly
  const lookAhead = difficulty === 'hard' ? 0.24 : difficulty === 'medium' ? 0.14 : 0.04;
  const predBallX = clamp(ball.x + ball.vx * lookAhead, 28, RL_PITCH_W - 28);
  const predBallY = clamp(ball.y + ball.vy * lookAhead, 36, RL_PITCH_H - 36);

  // Vector from predicted ball to bottom goal
  const gdx = targetGoalX - predBallX;
  const gdy = targetGoalY - predBallY;
  const glen = Math.max(1, Math.hypot(gdx, gdy));
  const dirX = gdx / glen;
  const dirY = gdy / glen;

  // Approach point slightly behind ball so bot hits it toward P1's bottom goal
  const offsetBehind = difficulty === 'hard' ? 30 : 36;
  let aimX = predBallX - dirX * offsetBehind;
  let aimY = predBallY - dirY * offsetBehind;

  // If bot is above the ball and aligned within cone, strike directly through the ball!
  const distToBall = Math.hypot(predBallX - bot.x, predBallY - bot.y);
  if (bot.y < predBallY - 8 && Math.abs(bot.x - predBallX) < 55) {
    aimX = predBallX;
    aimY = predBallY + 12;
  } else if (bot.y > predBallY + 18) {
    // Behind ball (below it): swing out sideways so bot doesn't own-goal into top net!
    const dodgeSide = bot.x < predBallX ? -46 : 46;
    aimX = clamp(predBallX + dodgeSide, 34, RL_PITCH_W - 34);
    aimY = Math.max(RL_GOAL_DEPTH + 28, predBallY - 46);
  }

  // Emergency defend if ball is dangerously close to bot's top goal
  if (ball.y < RL_GOAL_DEPTH + 90 && ball.vy < -30) {
    aimX = clamp(predBallX, RL_PITCH_W / 2 - RL_GOAL_HALF_W + 10, RL_PITCH_W / 2 + RL_GOAL_HALF_W - 10);
    aimY = Math.max(RL_GOAL_DEPTH + 20, predBallY - 14);
  }

  const dx = aimX - bot.x;
  const dy = aimY - bot.y;
  const dlen = Math.max(1, Math.hypot(dx, dy));
  const speedScale = difficulty === 'easy' ? 0.72 : difficulty === 'medium' ? 0.88 : 1.0;

  const alignedAttack =
    bot.y < predBallY &&
    distToBall < 140 &&
    Math.abs(bot.x - predBallX) < 60;
  const shouldBoost =
    bot.boost > 18 &&
    ((difficulty !== 'easy' && alignedAttack) ||
      (difficulty === 'hard' && distToBall > 170));

  return {
    moveX: (dx / dlen) * speedScale,
    moveY: (dy / dlen) * speedScale,
    boost: shouldBoost,
  };
}

function stepCar(car: RocketCar, input: RocketInput, dt: number) {
  const mag = clamp(Math.hypot(input.moveX, input.moveY), 0, 1);
  const canBoost = input.boost && car.boost > 1.5;
  car.isBoosting = canBoost;

  if (canBoost) {
    car.boost = Math.max(0, car.boost - 34 * dt);
  } else {
    // Slow passive trickle regen so action never stalls
    car.boost = Math.min(100, car.boost + 4.5 * dt);
  }

  if (mag > 0.08) {
    const desiredAngle = Math.atan2(input.moveY, input.moveX);
    const diff = normalizeAngle(desiredAngle - car.angle);
    const turnRate = 9.5; // rad/s responsive steering
    const maxTurn = turnRate * dt;
    if (Math.abs(diff) <= maxTurn) {
      car.angle = desiredAngle;
    } else {
      car.angle = normalizeAngle(car.angle + Math.sign(diff) * maxTurn);
    }

    const baseAccel = 660 * mag;
    const boostAccel = canBoost ? 520 : 0;
    const totalAccel = baseAccel + boostAccel;
    // Push in facing angle (plus slight assist along desired input when sharp turning)
    const alignDot = Math.max(0.25, Math.cos(diff));
    car.vx += Math.cos(car.angle) * totalAccel * alignDot * dt;
    car.vy += Math.sin(car.angle) * totalAccel * alignDot * dt;
  } else if (canBoost) {
    car.vx += Math.cos(car.angle) * 560 * dt;
    car.vy += Math.sin(car.angle) * 560 * dt;
  }

  // Lateral grip + linear drag
  const drag = Math.exp(-3.1 * dt);
  car.vx *= drag;
  car.vy *= drag;

  const maxSpeed = canBoost ? 390 : 255;
  const speed = Math.hypot(car.vx, car.vy);
  if (speed > maxSpeed) {
    const scale = maxSpeed / speed;
    car.vx *= scale;
    car.vy *= scale;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Keep cars bounded inside outer arena including shallow entry into goal mouths
  const minX = RL_WALL + RL_CAR_RADIUS;
  const maxX = RL_PITCH_W - RL_WALL - RL_CAR_RADIUS;
  const inGoalMouthX =
    Math.abs(car.x - RL_PITCH_W / 2) < RL_GOAL_HALF_W - RL_CAR_RADIUS * 0.4;
  const minY = inGoalMouthX ? RL_CAR_RADIUS + 4 : RL_GOAL_DEPTH + RL_CAR_RADIUS;
  const maxY = inGoalMouthX
    ? RL_PITCH_H - RL_CAR_RADIUS - 4
    : RL_PITCH_H - RL_GOAL_DEPTH - RL_CAR_RADIUS;

  if (car.x < minX) {
    car.x = minX;
    if (car.vx < 0) car.vx *= -0.4;
  } else if (car.x > maxX) {
    car.x = maxX;
    if (car.vx > 0) car.vx *= -0.4;
  }

  if (car.y < minY) {
    car.y = minY;
    if (car.vy < 0) car.vy *= -0.4;
  } else if (car.y > maxY) {
    car.y = maxY;
    if (car.vy > 0) car.vy *= -0.4;
  }
}

function collideCars(c1: RocketCar, c2: RocketCar) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const dist = Math.hypot(dx, dy);
  const minDist = RL_CAR_RADIUS * 2;
  if (dist >= minDist || dist < 0.001) return;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  c1.x -= nx * overlap * 0.5;
  c1.y -= ny * overlap * 0.5;
  c2.x += nx * overlap * 0.5;
  c2.y += ny * overlap * 0.5;

  const rvx = c2.vx - c1.vx;
  const rvy = c2.vy - c1.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  const restitution = 0.72;
  const impulse = -(1 + restitution) * velAlongNormal * 0.5;
  c1.vx -= impulse * nx;
  c1.vy -= impulse * ny;
  c2.vx += impulse * nx;
  c2.vy += impulse * ny;
}

function collideCarAndBall(
  car: RocketCar,
  ball: RocketBall
): number {
  const dx = ball.x - car.x;
  const dy = ball.y - car.y;
  const dist = Math.hypot(dx, dy);
  const minDist = RL_CAR_RADIUS + RL_BALL_RADIUS;
  if (dist >= minDist || dist < 0.001) return 0;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  ball.x += nx * overlap * 0.82;
  ball.y += ny * overlap * 0.82;
  car.x -= nx * overlap * 0.18;
  car.y -= ny * overlap * 0.18;

  const rvx = ball.vx - car.vx;
  const rvy = ball.vy - car.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return 0;

  const boostMult = car.isBoosting ? 1.38 : 1.12;
  const restitution = 0.85;
  const impulse = -(1 + restitution) * velAlongNormal * boostMult;

  ball.vx += nx * impulse + car.vx * 0.34;
  ball.vy += ny * impulse + car.vy * 0.34;

  // Tangential spin
  const tx = -ny;
  const ty = nx;
  const tang = rvx * tx + rvy * ty;
  ball.spin = clamp(tang * 0.035, -10, 10);

  // Car feels light knockback
  car.vx -= nx * impulse * 0.16;
  car.vy -= ny * impulse * 0.16;

  // Clamp peak ball velocity
  const bSpeed = Math.hypot(ball.vx, ball.vy);
  const maxBallSpeed = 620;
  if (bSpeed > maxBallSpeed) {
    const s = maxBallSpeed / bSpeed;
    ball.vx *= s;
    ball.vy *= s;
  }

  return Math.abs(impulse);
}

function collideBallWithArena(ball: RocketBall): 1 | 2 | null {
  const leftWall = RL_WALL + RL_BALL_RADIUS;
  const rightWall = RL_PITCH_W - RL_WALL - RL_BALL_RADIUS;
  const topWall = RL_GOAL_DEPTH + RL_BALL_RADIUS;
  const bottomWall = RL_PITCH_H - RL_GOAL_DEPTH - RL_BALL_RADIUS;

  const goalLeft = RL_PITCH_W / 2 - RL_GOAL_HALF_W + RL_BALL_RADIUS * 0.35;
  const goalRight = RL_PITCH_W / 2 + RL_GOAL_HALF_W - RL_BALL_RADIUS * 0.35;
  const insideGoalX = ball.x > goalLeft && ball.x < goalRight;

  // Check goals FIRST when crossing deeply into goal pocket
  if (insideGoalX && ball.y < RL_GOAL_DEPTH - RL_BALL_RADIUS * 0.25) {
    return 1; // Player 1 (Blue/Bottom) scored into Top goal!
  }
  if (insideGoalX && ball.y > RL_PITCH_H - RL_GOAL_DEPTH + RL_BALL_RADIUS * 0.25) {
    return 2; // Player 2 / Bot scored into Bottom goal!
  }

  // Side walls
  if (ball.x < leftWall) {
    ball.x = leftWall;
    ball.vx = Math.abs(ball.vx) * 0.84;
  } else if (ball.x > rightWall) {
    ball.x = rightWall;
    ball.vx = -Math.abs(ball.vx) * 0.84;
  }

  // Top & Bottom end walls (outside goal opening)
  if (!insideGoalX) {
    if (ball.y < topWall) {
      ball.y = topWall;
      ball.vy = Math.abs(ball.vy) * 0.84;
    } else if (ball.y > bottomWall) {
      ball.y = bottomWall;
      ball.vy = -Math.abs(ball.vy) * 0.84;
    }
  }

  // Goalpost circle collisions for crisp realistic rebounds
  const postRadius = 7;
  const posts = [
    { x: RL_PITCH_W / 2 - RL_GOAL_HALF_W, y: RL_GOAL_DEPTH },
    { x: RL_PITCH_W / 2 + RL_GOAL_HALF_W, y: RL_GOAL_DEPTH },
    { x: RL_PITCH_W / 2 - RL_GOAL_HALF_W, y: RL_PITCH_H - RL_GOAL_DEPTH },
    { x: RL_PITCH_W / 2 + RL_GOAL_HALF_W, y: RL_PITCH_H - RL_GOAL_DEPTH },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const minD = RL_BALL_RADIUS + postRadius;
    if (dist < minD && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * minD;
      ball.y = post.y + ny * minD;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.85 * vn * nx;
        ball.vy -= 1.85 * vn * ny;
      }
    }
  }

  // Curved corner deflection so ball rolls smoothly along corners
  const cLeft = RL_WALL + RL_CORNER_R;
  const cRight = RL_PITCH_W - RL_WALL - RL_CORNER_R;
  const cTop = RL_GOAL_DEPTH + RL_CORNER_R;
  const cBottom = RL_PITCH_H - RL_GOAL_DEPTH - RL_CORNER_R;
  const cornerChecks = [
    { cond: ball.x < cLeft && ball.y < cTop, cx: cLeft, cy: cTop },
    { cond: ball.x > cRight && ball.y < cTop, cx: cRight, cy: cTop },
    { cond: ball.x < cLeft && ball.y > cBottom, cx: cLeft, cy: cBottom },
    { cond: ball.x > cRight && ball.y > cBottom, cx: cRight, cy: cBottom },
  ];
  const maxCornerDist = RL_CORNER_R - RL_BALL_RADIUS;
  for (const cc of cornerChecks) {
    if (!cc.cond) continue;
    const dx = ball.x - cc.cx;
    const dy = ball.y - cc.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxCornerDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = cc.cx + nx * maxCornerDist;
      ball.y = cc.cy + ny * maxCornerDist;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn > 0) {
        ball.vx -= 1.82 * vn * nx;
        ball.vy -= 1.82 * vn * ny;
      }
    }
  }

  return null;
}

export function stepRocketMatch(
  state: RocketMatchState,
  input1: RocketInput,
  input2: RocketInput,
  dtSec: number
): void {
  const dt = Math.min(0.05, Math.max(0.001, dtSec));
  const dtMs = dt * 1000;

  if (state.phase === 'WAITING' || state.phase === 'FINISHED') {
    return;
  }

  // Goal celebration pause countdown
  if (state.phase === 'GOAL') {
    state.goalPauseMs = Math.max(0, state.goalPauseMs - dtMs);
    // Keep ball drifting slowly inside net during celebration
    state.ball.x += state.ball.vx * dt * 0.25;
    state.ball.y = clamp(
      state.ball.y + state.ball.vy * dt * 0.25,
      8,
      RL_PITCH_H - 8
    );
    if (state.goalPauseMs <= 0) {
      if (state.overtime) {
        // Golden goal decides overtime immediately!
        state.phase = 'FINISHED';
        return;
      }
      resetPositionsForKickoff(state);
      state.phase = 'PLAYING';
    }
    return;
  }

  // Match timer countdown
  if (!state.overtime) {
    state.timeLeftMs = Math.max(0, state.timeLeftMs - dtMs);
    if (state.timeLeftMs <= 0) {
      if (state.score1 !== state.score2) {
        state.phase = 'FINISHED';
        return;
      }
      state.overtime = true;
    }
  }

  // Cooldown boost pads & pickups
  for (const pad of state.pads) {
    if (pad.cooldownMs > 0) {
      pad.cooldownMs = Math.max(0, pad.cooldownMs - dtMs);
    }
    if (pad.cooldownMs === 0) {
      const pickRadius = pad.big ? 24 : 20;
      if (
        Math.hypot(state.p1.x - pad.x, state.p1.y - pad.y) < pickRadius &&
        state.p1.boost < 99
      ) {
        state.p1.boost = Math.min(100, state.p1.boost + pad.amount);
        pad.cooldownMs = pad.big ? 6000 : 4000;
      } else if (
        Math.hypot(state.p2.x - pad.x, state.p2.y - pad.y) < pickRadius &&
        state.p2.boost < 99
      ) {
        state.p2.boost = Math.min(100, state.p2.boost + pad.amount);
        pad.cooldownMs = pad.big ? 6000 : 4000;
      }
    }
  }

  // Step cars
  stepCar(state.p1, input1, dt);
  stepCar(state.p2, input2, dt);
  collideCars(state.p1, state.p2);

  // Step ball
  const ballDrag = Math.exp(-0.55 * dt);
  state.ball.vx *= ballDrag;
  state.ball.vy *= ballDrag;
  state.ball.spin *= Math.exp(-1.5 * dt);
  state.ball.x += state.ball.vx * dt;
  state.ball.y += state.ball.vy * dt;
  state.ball.angle +=
    (state.ball.spin + (state.ball.vx - state.ball.vy) * 0.015) * dt;

  // Ball-car collisions
  const hit1 = collideCarAndBall(state.p1, state.ball);
  const hit2 = collideCarAndBall(state.p2, state.ball);
  const maxHit = Math.max(hit1, hit2);
  if (maxHit > 55) {
    state.lastHit = {
      x: state.ball.x,
      y: state.ball.y,
      power: clamp(maxHit / 350, 0.3, 1.5),
      seq: (state.lastHit?.seq ?? 0) + 1,
    };
  }

  // Check goal or wall rebounds
  const scorer = collideBallWithArena(state.ball);
  if (scorer) {
    if (scorer === 1) state.score1 += 1;
    else state.score2 += 1;
    state.lastScorer = scorer;
    state.lastGoal = {
      scorer,
      x: state.ball.x,
      y: state.ball.y,
      seq: (state.lastGoal?.seq ?? 0) + 1,
    };
    state.phase = 'GOAL';
    state.goalPauseMs = RL_GOAL_CELEBRATION_MS;
  }
}
