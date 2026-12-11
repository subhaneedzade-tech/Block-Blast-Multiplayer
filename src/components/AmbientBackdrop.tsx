import { memo, useEffect, useRef } from 'react';
import { getBlockColorStyle, type ThemeStage } from '../game/themes';

interface AmbientBackdropProps {
  stage: ThemeStage;
  intense?: boolean;
}

type BlockPieceKind =
  | 'single'
  | 'bar2'
  | 'bar3'
  | 'square2'
  | 'l3'
  | 'l4'
  | 't4'
  | 'z4';

interface ClusterCell {
  r: number;
  c: number;
  colorId: number;
}

interface BgBlockCluster {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  swimDir: 1 | -1;
  baseSpeed: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  baseRotRad: number;
  angle: number;
  angVel: number;
  scale: number;
  opacity: number;
  baseOpacity: number;
  cells: ClusterCell[];
  cxCell: number;
  cyCell: number;
  hitRadius: number;
  noMergeUntil: number;
}

interface BgShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  angVel: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface BgRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

const PIECE_CELLS: Record<BlockPieceKind, [number, number][]> = {
  single: [[0, 0]],
  bar2: [[0, 0], [0, 1]],
  bar3: [[0, 0], [0, 1], [0, 2]],
  square2: [[0, 0], [0, 1], [1, 0], [1, 1]],
  l3: [[0, 0], [1, 0], [1, 1]],
  l4: [[0, 0], [1, 0], [2, 0], [2, 1]],
  t4: [[0, 0], [0, 1], [0, 2], [1, 1]],
  z4: [[0, 0], [0, 1], [1, 1], [1, 2]],
};

interface InitialPieceSpec {
  kind: BlockPieceKind;
  colorId: number;
  xPct: number;
  yPct: number;
  speed: number;
  dir: 1 | -1;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  rotDeg: number;
  opacity: number;
}

const INITIAL_PIECES: InitialPieceSpec[] = [
  { kind: 'l3', colorId: 5, xPct: 0.1, yPct: 0.11, speed: 17, dir: 1, waveAmp: 11, waveFreq: 0.72, phase: 0.2, rotDeg: -12, opacity: 0.36 },
  { kind: 't4', colorId: 3, xPct: 0.88, yPct: 0.12, speed: 15, dir: -1, waveAmp: 12, waveFreq: 0.65, phase: 1.4, rotDeg: 10, opacity: 0.34 },
  { kind: 'bar2', colorId: 1, xPct: 0.48, yPct: 0.08, speed: 20, dir: 1, waveAmp: 9, waveFreq: 0.88, phase: 2.3, rotDeg: -6, opacity: 0.32 },
  { kind: 'square2', colorId: 4, xPct: 0.16, yPct: 0.28, speed: 15, dir: -1, waveAmp: 12, waveFreq: 0.68, phase: 3.1, rotDeg: 14, opacity: 0.34 },
  { kind: 'z4', colorId: 6, xPct: 0.84, yPct: 0.29, speed: 18, dir: 1, waveAmp: 10, waveFreq: 0.78, phase: 0.9, rotDeg: -9, opacity: 0.33 },
  { kind: 'single', colorId: 3, xPct: 0.09, yPct: 0.47, speed: 14, dir: 1, waveAmp: 13, waveFreq: 0.6, phase: 4.0, rotDeg: 11, opacity: 0.36 },
  { kind: 'bar3', colorId: 5, xPct: 0.9, yPct: 0.48, speed: 19, dir: -1, waveAmp: 11, waveFreq: 0.82, phase: 2.8, rotDeg: -10, opacity: 0.34 },
  { kind: 'l4', colorId: 2, xPct: 0.13, yPct: 0.66, speed: 16, dir: -1, waveAmp: 12, waveFreq: 0.72, phase: 1.1, rotDeg: 15, opacity: 0.33 },
  { kind: 'bar2', colorId: 4, xPct: 0.86, yPct: 0.67, speed: 16, dir: 1, waveAmp: 10, waveFreq: 0.8, phase: 3.7, rotDeg: -14, opacity: 0.35 },
  { kind: 'l3', colorId: 6, xPct: 0.2, yPct: 0.86, speed: 18, dir: 1, waveAmp: 10, waveFreq: 0.74, phase: 5.0, rotDeg: 12, opacity: 0.34 },
  { kind: 'square2', colorId: 1, xPct: 0.82, yPct: 0.87, speed: 15, dir: -1, waveAmp: 10, waveFreq: 0.78, phase: 2.0, rotDeg: -14, opacity: 0.34 },
  { kind: 'single', colorId: 2, xPct: 0.56, yPct: 0.33, speed: 13, dir: -1, waveAmp: 11, waveFreq: 0.66, phase: 3.4, rotDeg: -8, opacity: 0.33 },
];

const MAX_CLUSTER_CELLS = 9;
const CELL_GAP = 3;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function buildCellStamps(tilePx: number, dpr: number): Map<number, HTMLCanvasElement> {
  const stamps = new Map<number, HTMLCanvasElement>();
  const pad = 2;
  const logicalSize = tilePx + pad * 2;
  const radius = Math.max(4, Math.round(tilePx * 0.25));

  for (let colorId = 1; colorId <= 6; colorId++) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(logicalSize * dpr);
    c.height = Math.ceil(logicalSize * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) continue;

    ctx.scale(dpr, dpr);
    const style = getBlockColorStyle(colorId);

    drawRoundedRectPath(ctx, pad, pad, tilePx, tilePx, radius);
    ctx.fillStyle = style.blockBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#131C33';
    ctx.stroke();

    // Top highlight strip
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = style.topBevel;
    ctx.moveTo(pad + 4, pad + 3.4);
    ctx.lineTo(pad + tilePx - 4, pad + 3.4);
    ctx.stroke();

    // Bottom shadow strip
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = style.bottomBevel;
    ctx.moveTo(pad + 4, pad + tilePx - 3.2);
    ctx.lineTo(pad + tilePx - 4, pad + tilePx - 3.2);
    ctx.stroke();

    // Specular jewel glint
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 253, 245, 0.88)';
    ctx.arc(pad + 5.2, pad + 5.8, 1.4, 0, Math.PI * 2);
    ctx.fill();

    stamps.set(colorId, c);
  }
  return stamps;
}

function recomputeClusterBounds(cluster: BgBlockCluster, cellStep: number) {
  let sumR = 0;
  let sumC = 0;
  for (const cell of cluster.cells) {
    sumR += cell.r;
    sumC += cell.c;
  }
  cluster.cyCell = sumR / cluster.cells.length;
  cluster.cxCell = sumC / cluster.cells.length;

  let maxDist = cellStep * 0.55;
  for (const cell of cluster.cells) {
    const lx = (cell.c - cluster.cxCell) * cellStep;
    const ly = (cell.r - cluster.cyCell) * cellStep;
    const d = Math.hypot(lx, ly) + cellStep * 0.65;
    if (d > maxDist) maxDist = d;
  }
  cluster.hitRadius = maxDist;
}

function getClusterCellWorldPos(
  cluster: BgBlockCluster,
  cell: ClusterCell,
  cellStep: number,
  bobY = 0
): { wx: number; wy: number } {
  const lx = (cell.c - cluster.cxCell) * cellStep;
  const ly = (cell.r - cluster.cyCell) * cellStep;
  const cos = Math.cos(cluster.angle);
  const sin = Math.sin(cluster.angle);
  return {
    wx: cluster.x + lx * cos - ly * sin,
    wy: cluster.y + bobY + lx * sin + ly * cos,
  };
}

function findNearestFreeAdjacentSlot(
  occupied: Set<string>,
  startR: number,
  startC: number
): [number, number] | null {
  const startKey = `${startR},${startC}`;
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const isAdjacentToOccupied = (r: number, c: number) =>
    dirs.some(([dr, dc]) => occupied.has(`${r + dr},${c + dc}`));

  if (!occupied.has(startKey) && isAdjacentToOccupied(startR, startC)) {
    return [startR, startC];
  }

  const visited = new Set<string>([startKey]);
  const queue: [number, number][] = [[startR, startC]];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      const nKey = `${nr},${nc}`;
      if (visited.has(nKey)) continue;
      visited.add(nKey);
      if (!occupied.has(nKey) && isAdjacentToOccupied(nr, nc)) {
        return [nr, nc];
      }
      if (visited.size < 48) {
        queue.push([nr, nc]);
      }
    }
  }
  return null;
}

function isInteractiveUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="switch"], [role="dialog"], [data-no-bg-drag="true"]'
    )
  );
}

export const AmbientBackdrop = memo(function AmbientBackdrop({
  stage,
  intense = false,
}: AmbientBackdropProps) {
  const glowAlpha = intense ? '0.26' : '0.20';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = Math.max(320, window.innerWidth);
    let vh = Math.max(480, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let tilePx = vw < 430 ? 18 : 21;
    let cellStep = tilePx + CELL_GAP;
    let stamps = buildCellStamps(tilePx, dpr);

    const syncCanvasSize = () => {
      vw = Math.max(320, window.innerWidth);
      vh = Math.max(480, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextTile = vw < 430 ? 18 : 21;
      if (nextTile !== tilePx || stamps.size === 0) {
        tilePx = nextTile;
        cellStep = tilePx + CELL_GAP;
        stamps = buildCellStamps(tilePx, dpr);
        for (const cl of clusters) recomputeClusterBounds(cl, cellStep);
      } else {
        stamps = buildCellStamps(tilePx, dpr);
      }
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    };

    let nextClusterId = 1;
    const clusters: BgBlockCluster[] = INITIAL_PIECES.map((spec) => {
      const cells: ClusterCell[] = PIECE_CELLS[spec.kind].map(([r, c]) => ({
        r,
        c,
        colorId: spec.colorId,
      }));
      const cl: BgBlockCluster = {
        id: nextClusterId++,
        x: spec.xPct * vw,
        y: spec.yPct * vh,
        vx: 0,
        vy: 0,
        swimDir: spec.dir,
        baseSpeed: spec.speed,
        waveAmp: spec.waveAmp,
        waveFreq: spec.waveFreq,
        phase: spec.phase,
        baseRotRad: (spec.rotDeg * Math.PI) / 180,
        angle: (spec.rotDeg * Math.PI) / 180,
        angVel: 0,
        scale: 1,
        opacity: spec.opacity,
        baseOpacity: spec.opacity,
        cells,
        cxCell: 0,
        cyCell: 0,
        hitRadius: 28,
        noMergeUntil: 0,
      };
      recomputeClusterBounds(cl, cellStep);
      return cl;
    });

    syncCanvasSize();

    const shards: BgShard[] = [];
    const rings: BgRing[] = [];
    const pendingRespawns: number[] = [];

    let dragState: {
      clusterId: number;
      pointerId: number;
      offsetX: number;
      offsetY: number;
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      lastAt: number;
      moved: boolean;
      vx: number;
      vy: number;
    } | null = null;
    let lastCursor: { x: number; y: number } | null = null;

    const spawnBurstParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      maxRadius = 38
    ) => {
      rings.push({
        x,
        y,
        radius: 6,
        maxRadius,
        color,
        life: 0,
        maxLife: 0.34,
      });

      for (let i = 0; i < count; i++) {
        if (shards.length >= 64) shards.shift();
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 75 + Math.random() * 145;
        shards.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 16,
          rot: Math.random() * Math.PI * 2,
          angVel: (Math.random() - 0.5) * 14,
          size: 4 + Math.random() * 4.5,
          color,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
        });
      }
    };

    const spawnEdgeReplacement = () => {
      const kinds: BlockPieceKind[] = ['single', 'bar2', 'l3', 'single', 'bar2'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const colorId = 1 + Math.floor(Math.random() * 6);
      const fromLeft = Math.random() < 0.5;
      const cells: ClusterCell[] = PIECE_CELLS[kind].map(([r, c]) => ({
        r,
        c,
        colorId,
      }));
      const cl: BgBlockCluster = {
        id: nextClusterId++,
        x: fromLeft ? -18 : vw + 18,
        y: clamp(0.12 * vh + Math.random() * (vh * 0.76), 44, vh - 44),
        vx: fromLeft ? 56 : -56,
        vy: (Math.random() - 0.5) * 20,
        swimDir: fromLeft ? 1 : -1,
        baseSpeed: 15 + Math.random() * 5,
        waveAmp: 10 + Math.random() * 3,
        waveFreq: 0.65 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        baseRotRad: ((Math.random() - 0.5) * 26 * Math.PI) / 180,
        angle: 0,
        angVel: 0,
        scale: 0.85,
        opacity: 0.05,
        baseOpacity: 0.34,
        cells,
        cxCell: 0,
        cyCell: 0,
        hitRadius: 24,
        noMergeUntil: performance.now() + 450,
      };
      cl.angle = cl.baseRotRad;
      recomputeClusterBounds(cl, cellStep);
      clusters.push(cl);
    };

    const tryMergeClusters = (hostIdx: number, guestIdx: number, now: number): boolean => {
      const host = clusters[hostIdx];
      const guest = clusters[guestIdx];
      if (!host || !guest) return false;
      if (now < host.noMergeUntil || now < guest.noMergeUntil) return false;
      if (host.cells.length + guest.cells.length > MAX_CLUSTER_CELLS) return false;

      const centerDist = Math.hypot(host.x - guest.x, host.y - guest.y);
      if (centerDist > host.hitRadius + guest.hitRadius + cellStep * 0.45) {
        return false;
      }

      // Check actual per-cell contact distance
      let contactX = (host.x + guest.x) * 0.5;
      let contactY = (host.y + guest.y) * 0.5;
      let touched = false;
      const touchThreshold = cellStep * 1.04;

      outer: for (const ha of host.cells) {
        const pa = getClusterCellWorldPos(host, ha, cellStep);
        for (const gb of guest.cells) {
          const pb = getClusterCellWorldPos(guest, gb, cellStep);
          if (Math.hypot(pa.wx - pb.wx, pa.wy - pb.wy) <= touchThreshold) {
            contactX = (pa.wx + pb.wx) * 0.5;
            contactY = (pa.wy + pb.wy) * 0.5;
            touched = true;
            break outer;
          }
        }
      }

      if (!touched) return false;

      // Remember host's first cell world position so host doesn't jump after centroid shifts
      const anchorCell = host.cells[0];
      const anchorWorldBefore = getClusterCellWorldPos(host, anchorCell, cellStep);

      const occupied = new Set<string>(host.cells.map((c) => `${c.r},${c.c}`));
      const cosNeg = Math.cos(-host.angle);
      const sinNeg = Math.sin(-host.angle);

      const addedCells: ClusterCell[] = [];
      for (const gc of guest.cells) {
        const wp = getClusterCellWorldPos(guest, gc, cellStep);
        const dx = wp.wx - host.x;
        const dy = wp.wy - host.y;
        const localC = (dx * cosNeg - dy * sinNeg) / cellStep + host.cxCell;
        const localR = (dx * sinNeg + dy * cosNeg) / cellStep + host.cyCell;
        const targetR = Math.round(localR);
        const targetC = Math.round(localC);
        const freeSlot = findNearestFreeAdjacentSlot(occupied, targetR, targetC);
        if (freeSlot) {
          const [nr, nc] = freeSlot;
          occupied.add(`${nr},${nc}`);
          addedCells.push({ r: nr, c: nc, colorId: gc.colorId });
        }
      }

      if (addedCells.length === 0) return false;

      host.cells.push(...addedCells);
      // Normalize integer grid coordinates around 0 to keep math bounded
      let minR = Infinity;
      let minC = Infinity;
      for (const c of host.cells) {
        if (c.r < minR) minR = c.r;
        if (c.c < minC) minC = c.c;
      }
      for (const c of host.cells) {
        c.r -= minR;
        c.c -= minC;
      }

      recomputeClusterBounds(host, cellStep);

      // Re-align host (x, y) so anchor cell stays at the exact same world coordinates
      const anchorWorldAfter = getClusterCellWorldPos(host, anchorCell, cellStep);
      host.x += anchorWorldBefore.wx - anchorWorldAfter.wx;
      host.y += anchorWorldBefore.wy - anchorWorldAfter.wy;

      host.scale = 1.3;
      host.vx = clamp(host.vx * 0.65 + guest.vx * 0.35, -320, 320);
      host.vy = clamp(host.vy * 0.65 + guest.vy * 0.35, -320, 320);
      host.noMergeUntil = now + 220;

      const leadColor = getBlockColorStyle(addedCells[0].colorId).blockBg;
      spawnBurstParticles(contactX, contactY, leadColor, 7, 36);

      clusters.splice(guestIdx, 1);
      return true;
    };

    const shatterCluster = (clusterIdx: number, now: number) => {
      const target = clusters[clusterIdx];
      if (!target) return;

      if (target.cells.length > 1) {
        // Multi-cell cluster shatters back into individual 1x1 flying blocks!
        const splitPieces: BgBlockCluster[] = [];
        for (let i = 0; i < target.cells.length; i++) {
          const cell = target.cells[i];
          const pos = getClusterCellWorldPos(target, cell, cellStep);
          let outX = pos.wx - target.x;
          let outY = pos.wy - target.y;
          const outLen = Math.hypot(outX, outY);
          if (outLen > 0.5) {
            outX /= outLen;
            outY /= outLen;
          } else {
            const a = (Math.PI * 2 * i) / target.cells.length;
            outX = Math.cos(a);
            outY = Math.sin(a);
          }

          const burstSpeed = 125 + Math.random() * 85;
          const piece: BgBlockCluster = {
            id: nextClusterId++,
            x: clamp(pos.wx, 24, vw - 24),
            y: clamp(pos.wy, 24, vh - 24),
            vx: outX * burstSpeed + (Math.random() - 0.5) * 40,
            vy: outY * burstSpeed + (Math.random() - 0.5) * 40,
            swimDir: outX >= 0 ? 1 : -1,
            baseSpeed: 15 + Math.random() * 5,
            waveAmp: 9 + Math.random() * 4,
            waveFreq: 0.7 + Math.random() * 0.25,
            phase: Math.random() * Math.PI * 2,
            baseRotRad: ((Math.random() - 0.5) * 28 * Math.PI) / 180,
            angle: target.angle,
            angVel: (Math.random() - 0.5) * 5,
            scale: 1.22,
            opacity: 0.58,
            baseOpacity: 0.35,
            cells: [{ r: 0, c: 0, colorId: cell.colorId }],
            cxCell: 0,
            cyCell: 0,
            hitRadius: cellStep * 0.75,
            noMergeUntil: now + 520,
          };
          recomputeClusterBounds(piece, cellStep);
          splitPieces.push(piece);
        }

        const primaryColor = getBlockColorStyle(target.cells[0].colorId).blockBg;
        spawnBurstParticles(target.x, target.y, primaryColor, 9, 44);
        clusters.splice(clusterIdx, 1, ...splitPieces);
      } else {
        // Single 1x1 block shatters completely into tumbling shards & schedules edge respawn
        const color = getBlockColorStyle(target.cells[0]?.colorId ?? 3).blockBg;
        spawnBurstParticles(target.x, target.y, color, 11, 34);
        clusters.splice(clusterIdx, 1);
        pendingRespawns.push(now + 1700);
      }
    };

    const hitTestCluster = (x: number, y: number): number => {
      for (let i = clusters.length - 1; i >= 0; i--) {
        const cl = clusters[i];
        if (Math.hypot(x - cl.x, y - cl.y) > cl.hitRadius + 16) continue;
        for (const cell of cl.cells) {
          const wp = getClusterCellWorldPos(cl, cell, cellStep);
          if (Math.hypot(x - wp.wx, y - wp.wy) <= cellStep * 0.95) {
            return i;
          }
        }
      }
      return -1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (dragState) return;
      if (isInteractiveUiTarget(e.target)) return;

      const hitIdx = hitTestCluster(e.clientX, e.clientY);
      if (hitIdx === -1) return;

      const picked = clusters[hitIdx];
      picked.vx = 0;
      picked.vy = 0;
      // Bring grabbed cluster to top draw order
      if (hitIdx !== clusters.length - 1) {
        clusters.splice(hitIdx, 1);
        clusters.push(picked);
      }

      dragState = {
        clusterId: picked.id,
        pointerId: e.pointerId,
        offsetX: e.clientX - picked.x,
        offsetY: e.clientY - picked.y,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastAt: performance.now(),
        moved: false,
        vx: 0,
        vy: 0,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();

      if (dragState && e.pointerId === dragState.pointerId) {
        const idx = clusters.findIndex((c) => c.id === dragState!.clusterId);
        const body = idx !== -1 ? clusters[idx] : null;
        if (!body) return;

        if (
          !dragState.moved &&
          Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) >= 7
        ) {
          dragState.moved = true;
        }

        const dt = Math.max(0.004, (now - dragState.lastAt) / 1000);
        const instVx = (e.clientX - dragState.lastX) / dt;
        const instVy = (e.clientY - dragState.lastY) / dt;

        dragState.vx = dragState.vx * 0.45 + clamp(instVx, -560, 560) * 0.55;
        dragState.vy = dragState.vy * 0.45 + clamp(instVy, -560, 560) * 0.55;
        dragState.lastX = e.clientX;
        dragState.lastY = e.clientY;
        dragState.lastAt = now;

        body.x = clamp(e.clientX - dragState.offsetX, 24, vw - 24);
        body.y = clamp(e.clientY - dragState.offsetY, 24, vh - 24);
        return;
      }

      if (isInteractiveUiTarget(e.target)) {
        lastCursor = null;
        return;
      }

      const prev = lastCursor;
      lastCursor = { x: e.clientX, y: e.clientY };
      if (!prev) return;

      const moveDx = e.clientX - prev.x;
      const moveDy = e.clientY - prev.y;
      if (Math.hypot(moveDx, moveDy) < 2) return;

      for (const cl of clusters) {
        const dist = Math.hypot(cl.x - e.clientX, cl.y - e.clientY);
        if (dist < 72) {
          const strength = ((72 - dist) / 72) * 2.0;
          cl.vx = clamp(cl.vx + moveDx * strength, -260, 260);
          cl.vy = clamp(cl.vy + moveDy * strength, -260, 260);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;

      const idx = clusters.findIndex((c) => c.id === dragState!.clusterId);
      const totalMove = Math.hypot(
        e.clientX - dragState.startX,
        e.clientY - dragState.startY
      );

      if (idx !== -1) {
        if (!dragState.moved && totalMove < 7) {
          shatterCluster(idx, performance.now());
        } else {
          const body = clusters[idx];
          body.vx = clamp(dragState.vx * 0.72, -460, 460);
          body.vy = clamp(dragState.vy * 0.72, -460, 460);
          if (Math.abs(dragState.vx) > 25) {
            body.swimDir = dragState.vx > 0 ? 1 : -1;
          }
        }
      }
      dragState = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (dragState) {
        e.preventDefault();
      }
    };

    const handleResize = () => {
      syncCanvasSize();
      for (const cl of clusters) {
        cl.x = clamp(cl.x, 24, vw - 24);
        cl.y = clamp(cl.y, 24, vh - 24);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now / 1000;

      // Process scheduled respawns (keep screen lively after 1x1 shatters)
      while (pendingRespawns.length > 0 && pendingRespawns[0] <= now) {
        pendingRespawns.shift();
        if (clusters.length < 13) {
          spawnEdgeReplacement();
        }
      }

      const grabbedId = dragState ? dragState.clusterId : -1;

      // 1. Integrate motion
      for (const cl of clusters) {
        const isGrabbed = cl.id === grabbedId;

        if (!isGrabbed) {
          const damping = Math.exp(-2.1 * dt);
          cl.vx *= damping;
          cl.vy *= damping;

          cl.x += (cl.swimDir * cl.baseSpeed + cl.vx) * dt;
          cl.y += cl.vy * dt;

          const margin = 24;
          if (cl.x <= margin) {
            cl.x = margin;
            cl.swimDir = 1;
            cl.vx = Math.abs(cl.vx) * 0.65;
          } else if (cl.x >= vw - margin) {
            cl.x = vw - margin;
            cl.swimDir = -1;
            cl.vx = -Math.abs(cl.vx) * 0.65;
          }

          if (cl.y <= margin) {
            cl.y = margin;
            cl.vy = Math.abs(cl.vy) * 0.65;
          } else if (cl.y >= vh - margin) {
            cl.y = vh - margin;
            cl.vy = -Math.abs(cl.vy) * 0.65;
          }
        }

        const targetScale = isGrabbed ? 1.2 : 1;
        const targetOpacity = isGrabbed ? Math.min(0.78, cl.baseOpacity * 2.15) : cl.baseOpacity;
        cl.scale += (targetScale - cl.scale) * Math.min(1, dt * 13);
        cl.opacity += (targetOpacity - cl.opacity) * Math.min(1, dt * 12);

        cl.angVel *= Math.exp(-4.5 * dt);
        const targetAngle =
          cl.baseRotRad +
          Math.sin(tSec * (cl.waveFreq * 0.7) + cl.phase) * 0.14 +
          clamp(cl.vx * 0.0009, -0.3, 0.3);
        cl.angle += cl.angVel * dt + (targetAngle - cl.angle) * Math.min(1, dt * 6);
      }

      // 2. Check Touch-to-Merge collisions (especially dragged or moving pieces)
      if (dragState && dragState.moved) {
        const grabbedIdx = clusters.findIndex((c) => c.id === dragState!.clusterId);
        if (grabbedIdx !== -1) {
          for (let j = clusters.length - 1; j >= 0; j--) {
            if (j === grabbedIdx) continue;
            const currentGrabIdx = clusters.findIndex((c) => c.id === dragState!.clusterId);
            if (currentGrabIdx === -1 || j === currentGrabIdx) continue;
            if (tryMergeClusters(currentGrabIdx, j, now)) {
              break;
            }
          }
        }
      } else {
        // Flung fast blocks colliding also snap-merge!
        outerLoop: for (let i = 0; i < clusters.length; i++) {
          const a = clusters[i];
          if (Math.hypot(a.vx, a.vy) < 60) continue;
          for (let j = i + 1; j < clusters.length; j++) {
            if (tryMergeClusters(i, j, now)) {
              break outerLoop;
            }
          }
        }
      }

      // 3. Draw everything in ONE ultra-fast Canvas pass
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const stampDrawSize = tilePx + 4;
      const halfStamp = stampDrawSize / 2;

      for (const cl of clusters) {
        const isGrabbed = cl.id === grabbedId;
        const bobY = isGrabbed ? 0 : Math.sin(tSec * cl.waveFreq + cl.phase) * cl.waveAmp;

        ctx.save();
        ctx.globalAlpha = clamp(cl.opacity, 0.05, 0.9);
        ctx.translate(cl.x, cl.y + bobY);
        if (cl.angle !== 0) ctx.rotate(cl.angle);
        if (Math.abs(cl.scale - 1) > 0.003) ctx.scale(cl.scale, cl.scale);

        for (const cell of cl.cells) {
          const stamp = stamps.get(cell.colorId);
          if (!stamp) continue;
          const cx = (cell.c - cl.cxCell) * cellStep;
          const cy = (cell.r - cl.cyCell) * cellStep;
          ctx.drawImage(stamp, cx - halfStamp, cy - halfStamp, stampDrawSize, stampDrawSize);
        }
        ctx.restore();
      }

      // 4. Draw pop rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          rings.splice(i, 1);
          continue;
        }
        const p = r.life / r.maxLife;
        const rad = r.radius + (r.maxRadius - r.radius) * (1 - (1 - p) * (1 - p));
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.65;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Draw mini shatter shards
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        s.vy += 220 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.angVel * dt;

        const p = s.life / s.maxLife;
        const sz = s.size * (1 - p * 0.55);
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.78;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = '#131C33';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (!document.hidden && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0"
      style={{
        transform: 'translateZ(0)',
        contain: 'strict',
        background:
          'linear-gradient(165deg, #1E4FD0 0%, #2563EB 48%, #3B82F6 100%)',
      }}
    >
      {/* 1. Crisp Studio Pop-Art Grid */}
      <div
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.22) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.22) 1px, transparent 1px)
          `,
          backgroundSize: '46px 46px',
        }}
      />

      {/* 2. Soft Luminous Sky-Blue Center Studio Halo */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full"
        style={{
          background: `radial-gradient(circle, rgba(96, 165, 250, ${glowAlpha}) 0%, transparent 68%)`,
        }}
      />
      <div
        className="absolute -top-32 right-[-60px] w-[360px] h-[360px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${stage.glow.replace(/0\.\d+\)/, '0.16)')} 0%, transparent 70%)`,
        }}
      />

      {/* 3. Interactive Canvas: Swim, Drag, Collide-to-Merge & Tap-to-Shatter Blocks */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* 4. Subtle Cobalt Edge Depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 54%, rgba(19, 28, 51, 0.34) 100%)',
        }}
      />
    </div>
  );
});
