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

interface FloatingPieceSpec {
  id: number;
  kind: BlockPieceKind;
  colorId: number;
  initXPct: number;
  initYPct: number;
  cellPx: number;
  baseSpeed: number;
  dir: 1 | -1;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  baseRot: number;
  opacity: number;
}

const PIECE_CELLS: Record<BlockPieceKind, { cols: number; rows: number; cells: [number, number][] }> = {
  single: { cols: 1, rows: 1, cells: [[0, 0]] },
  bar2: { cols: 2, rows: 1, cells: [[0, 0], [0, 1]] },
  bar3: { cols: 3, rows: 1, cells: [[0, 0], [0, 1], [0, 2]] },
  square2: { cols: 2, rows: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  l3: { cols: 2, rows: 2, cells: [[0, 0], [1, 0], [1, 1]] },
  l4: { cols: 2, rows: 3, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  t4: { cols: 3, rows: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  z4: { cols: 3, rows: 2, cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
};

const FLOATING_PIECES: FloatingPieceSpec[] = [
  { id: 0, kind: 'l3', colorId: 5, initXPct: 0.1, initYPct: 0.1, cellPx: 22, baseSpeed: 18, dir: 1, waveAmp: 12, waveFreq: 0.75, phase: 0.2, baseRot: -12, opacity: 0.34 },
  { id: 1, kind: 't4', colorId: 3, initXPct: 0.88, initYPct: 0.11, cellPx: 19, baseSpeed: 15, dir: -1, waveAmp: 13, waveFreq: 0.65, phase: 1.4, baseRot: 10, opacity: 0.32 },
  { id: 2, kind: 'bar2', colorId: 1, initXPct: 0.46, initYPct: 0.09, cellPx: 20, baseSpeed: 21, dir: 1, waveAmp: 10, waveFreq: 0.9, phase: 2.3, baseRot: -6, opacity: 0.3 },
  { id: 3, kind: 'square2', colorId: 4, initXPct: 0.16, initYPct: 0.27, cellPx: 20, baseSpeed: 16, dir: -1, waveAmp: 13, waveFreq: 0.7, phase: 3.1, baseRot: 14, opacity: 0.32 },
  { id: 4, kind: 'z4', colorId: 6, initXPct: 0.84, initYPct: 0.27, cellPx: 18, baseSpeed: 19, dir: 1, waveAmp: 11, waveFreq: 0.8, phase: 0.9, baseRot: -9, opacity: 0.3 },
  { id: 5, kind: 'single', colorId: 3, initXPct: 0.08, initYPct: 0.43, cellPx: 26, baseSpeed: 14, dir: 1, waveAmp: 15, waveFreq: 0.6, phase: 4.0, baseRot: 11, opacity: 0.34 },
  { id: 6, kind: 'bar3', colorId: 5, initXPct: 0.9, initYPct: 0.45, cellPx: 19, baseSpeed: 20, dir: -1, waveAmp: 12, waveFreq: 0.85, phase: 2.8, baseRot: -10, opacity: 0.32 },
  { id: 7, kind: 'l4', colorId: 2, initXPct: 0.12, initYPct: 0.6, cellPx: 18, baseSpeed: 17, dir: -1, waveAmp: 13, waveFreq: 0.72, phase: 1.1, baseRot: 15, opacity: 0.31 },
  { id: 8, kind: 'bar2', colorId: 4, initXPct: 0.87, initYPct: 0.62, cellPx: 21, baseSpeed: 16, dir: 1, waveAmp: 10, waveFreq: 0.82, phase: 3.7, baseRot: -14, opacity: 0.33 },
  { id: 9, kind: 't4', colorId: 1, initXPct: 0.13, initYPct: 0.77, cellPx: 19, baseSpeed: 20, dir: 1, waveAmp: 14, waveFreq: 0.68, phase: 5.0, baseRot: 12, opacity: 0.32 },
  { id: 10, kind: 'l3', colorId: 6, initXPct: 0.86, initYPct: 0.78, cellPx: 21, baseSpeed: 15, dir: -1, waveAmp: 11, waveFreq: 0.78, phase: 2.0, baseRot: -14, opacity: 0.32 },
  { id: 11, kind: 'square2', colorId: 5, initXPct: 0.33, initYPct: 0.88, cellPx: 19, baseSpeed: 18, dir: -1, waveAmp: 9, waveFreq: 0.88, phase: 4.4, baseRot: 8, opacity: 0.32 },
  { id: 12, kind: 'z4', colorId: 3, initXPct: 0.68, initYPct: 0.89, cellPx: 18, baseSpeed: 17, dir: 1, waveAmp: 10, waveFreq: 0.74, phase: 0.6, baseRot: 16, opacity: 0.3 },
  { id: 13, kind: 'single', colorId: 2, initXPct: 0.62, initYPct: 0.34, cellPx: 24, baseSpeed: 13, dir: -1, waveAmp: 12, waveFreq: 0.66, phase: 3.4, baseRot: -8, opacity: 0.31 },
];

interface BodyState {
  x: number;
  y: number;
  swimDir: 1 | -1;
  boostVx: number;
  boostVy: number;
  scale: number;
  activeOpacity: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function FloatingBlockPieceSvg({
  kind,
  colorId,
  cellPx,
}: {
  kind: BlockPieceKind;
  colorId: number;
  cellPx: number;
}) {
  const shape = PIECE_CELLS[kind];
  const style = getBlockColorStyle(colorId);
  const gap = 3;
  const pad = 3;
  const width = pad * 2 + shape.cols * cellPx + (shape.cols - 1) * gap;
  const height = pad * 2 + shape.rows * cellPx + (shape.rows - 1) * gap;
  const radius = Math.max(4, Math.round(cellPx * 0.26));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      fill="none"
    >
      {shape.cells.map(([r, c], i) => {
        const x = pad + c * (cellPx + gap);
        const y = pad + r * (cellPx + gap);
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={cellPx}
              height={cellPx}
              rx={radius}
              fill={style.blockBg}
              stroke="#131C33"
              strokeWidth="2"
            />
            <path
              d={`M ${x + 4} ${y + 3.5} H ${x + cellPx - 4}`}
              stroke={style.topBevel}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={`M ${x + 4} ${y + cellPx - 3} H ${x + cellPx - 4}`}
              stroke={style.bottomBevel}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle
              cx={x + 5}
              cy={y + 6}
              r="1.4"
              fill="#FFFFFF"
              fillOpacity="0.85"
            />
          </g>
        );
      })}
    </svg>
  );
}

export const AmbientBackdrop = memo(function AmbientBackdrop({
  stage,
  intense = false,
}: AmbientBackdropProps) {
  const glowAlpha = intense ? '0.26' : '0.20';
  const elRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bodiesRef = useRef<BodyState[]>([]);
  const dragRef = useRef<{
    index: number;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
    lastAt: number;
    vx: number;
    vy: number;
  } | null>(null);
  const lastCursorRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const getViewport = () => ({
      w: Math.max(320, window.innerWidth),
      h: Math.max(480, window.innerHeight),
    });

    const vp0 = getViewport();
    bodiesRef.current = FLOATING_PIECES.map((p) => ({
      x: p.initXPct * vp0.w,
      y: p.initYPct * vp0.h,
      swimDir: p.dir,
      boostVx: 0,
      boostVy: 0,
      scale: 1,
      activeOpacity: p.opacity,
    }));

    const handleResize = () => {
      const vp = getViewport();
      for (const b of bodiesRef.current) {
        b.x = clamp(b.x, 30, vp.w - 30);
        b.y = clamp(b.y, 30, vp.h - 30);
      }
    };

    const isInteractiveUiTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest(
          'button, a, input, select, textarea, label, [role="button"], [role="switch"], [role="dialog"], [data-no-bg-drag="true"]'
        )
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (dragRef.current) return;
      if (isInteractiveUiTarget(e.target)) return;

      const bodies = bodiesRef.current;
      let bestIdx = -1;
      let bestDist = Infinity;

      for (let i = 0; i < FLOATING_PIECES.length; i++) {
        const body = bodies[i];
        const spec = FLOATING_PIECES[i];
        if (!body) continue;
        const shape = PIECE_CELLS[spec.kind];
        const span = Math.max(shape.cols, shape.rows) * spec.cellPx;
        const dist = Math.hypot(e.clientX - body.x, e.clientY - body.y);
        const hitRadius = Math.max(50, span * 0.85);
        if (dist <= hitRadius && dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        const picked = bodies[bestIdx];
        picked.boostVx = 0;
        picked.boostVy = 0;
        dragRef.current = {
          index: bestIdx,
          pointerId: e.pointerId,
          offsetX: e.clientX - picked.x,
          offsetY: e.clientY - picked.y,
          lastX: e.clientX,
          lastY: e.clientY,
          lastAt: performance.now(),
          vx: 0,
          vy: 0,
        };
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const drag = dragRef.current;

      if (drag && e.pointerId === drag.pointerId) {
        const vp = getViewport();
        const body = bodiesRef.current[drag.index];
        if (!body) return;

        const dt = Math.max(0.004, (now - drag.lastAt) / 1000);
        const instVx = (e.clientX - drag.lastX) / dt;
        const instVy = (e.clientY - drag.lastY) / dt;

        drag.vx = drag.vx * 0.45 + clamp(instVx, -540, 540) * 0.55;
        drag.vy = drag.vy * 0.45 + clamp(instVy, -540, 540) * 0.55;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastAt = now;

        body.x = clamp(e.clientX - drag.offsetX, 26, vp.w - 26);
        body.y = clamp(e.clientY - drag.offsetY, 26, vp.h - 26);
        return;
      }

      if (isInteractiveUiTarget(e.target)) {
        lastCursorRef.current = null;
        return;
      }

      const prev = lastCursorRef.current;
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
      if (!prev) return;

      const moveDx = e.clientX - prev.x;
      const moveDy = e.clientY - prev.y;
      if (Math.hypot(moveDx, moveDy) < 2) return;

      const bodies = bodiesRef.current;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const dist = Math.hypot(b.x - e.clientX, b.y - e.clientY);
        if (dist < 78) {
          const strength = ((78 - dist) / 78) * 2.2;
          b.boostVx = clamp(b.boostVx + moveDx * strength, -260, 260);
          b.boostVy = clamp(b.boostVy + moveDy * strength, -260, 260);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const body = bodiesRef.current[drag.index];
      if (body) {
        body.boostVx = clamp(drag.vx * 0.72, -460, 460);
        body.boostVy = clamp(drag.vy * 0.72, -460, 460);
        if (Math.abs(drag.vx) > 28) {
          body.swimDir = drag.vx > 0 ? 1 : -1;
        }
      }
      dragRef.current = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (dragRef.current) {
        e.preventDefault();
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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now / 1000;
      const vp = getViewport();
      const dragIndex = dragRef.current?.index ?? -1;

      for (let i = 0; i < FLOATING_PIECES.length; i++) {
        const p = FLOATING_PIECES[i];
        const b = bodiesRef.current[i];
        const el = elRefs.current[i];
        if (!b || !el) continue;

        const isGrabbed = i === dragIndex;

        if (!isGrabbed) {
          const damping = Math.exp(-2.1 * dt);
          b.boostVx *= damping;
          b.boostVy *= damping;

          b.x += (b.swimDir * p.baseSpeed + b.boostVx) * dt;
          b.y += b.boostVy * dt;

          const margin = 28;
          if (b.x <= margin) {
            b.x = margin;
            b.swimDir = 1;
            b.boostVx = Math.abs(b.boostVx) * 0.65;
          } else if (b.x >= vp.w - margin) {
            b.x = vp.w - margin;
            b.swimDir = -1;
            b.boostVx = -Math.abs(b.boostVx) * 0.65;
          }

          if (b.y <= margin) {
            b.y = margin;
            b.boostVy = Math.abs(b.boostVy) * 0.65;
          } else if (b.y >= vp.h - margin) {
            b.y = vp.h - margin;
            b.boostVy = -Math.abs(b.boostVy) * 0.65;
          }
        }

        const targetScale = isGrabbed ? 1.24 : 1;
        const targetOpacity = isGrabbed ? Math.min(0.72, p.opacity * 2.1) : p.opacity;
        b.scale += (targetScale - b.scale) * Math.min(1, dt * 14);
        b.activeOpacity += (targetOpacity - b.activeOpacity) * Math.min(1, dt * 14);

        const bobY = isGrabbed
          ? 0
          : Math.sin(t * p.waveFreq + p.phase) * p.waveAmp;
        const swayRot =
          p.baseRot +
          Math.sin(t * (p.waveFreq * 0.7) + p.phase) * 9 +
          clamp(b.boostVx * 0.05, -18, 18);

        el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${(b.y + bobY).toFixed(1)}px, 0) translate(-50%, -50%) rotate(${swayRot.toFixed(1)}deg) scale(${b.scale.toFixed(3)})`;
        el.style.opacity = b.activeOpacity.toFixed(3);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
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

      {/* 3. Underwater Swimming & Draggable Block Blast Pieces */}
      {FLOATING_PIECES.map((piece, idx) => (
        <div
          key={piece.id}
          ref={(el) => {
            elRefs.current[idx] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            opacity: piece.opacity,
          }}
        >
          <FloatingBlockPieceSvg
            kind={piece.kind}
            colorId={piece.colorId}
            cellPx={piece.cellPx}
          />
        </div>
      ))}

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
