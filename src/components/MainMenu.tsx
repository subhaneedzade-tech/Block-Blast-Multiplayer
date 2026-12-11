import { Gamepad2, Play, Settings, Trophy, Users } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Translations } from '../game/i18n';
import type { BlockMaterialTheme } from '../game/themes';

interface MainMenuProps {
  t: Translations;
  bestScore: number;
  savedSoloScore: number | null;
  materialTheme: BlockMaterialTheme;
  activeRoomsCount: number;
  onStartSinglePlayer: () => void;
  onOpenMultiplayer: () => void;
  onOpenMoreGames: () => void;
  onOpenSettings: () => void;
}

type MenuItemId =
  | 'settings'
  | 'emblem'
  | 'title'
  | 'bestScore'
  | 'btnSolo'
  | 'btnMulti'
  | 'btnMore'
  | 'hint';

const MENU_ITEM_IDS: MenuItemId[] = [
  'settings',
  'emblem',
  'title',
  'bestScore',
  'btnSolo',
  'btnMulti',
  'btnMore',
  'hint',
];

interface MenuFloatBody {
  detached: boolean;
  homeX: number;
  homeY: number;
  hw: number;
  hh: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  swimDir: 1 | -1;
  baseSpeed: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function FrontFacingProfileSvg() {
  return (
    <svg viewBox="0 0 128 128" className="w-full h-full" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="menuProfileBg" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="45%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#17389A" />
        </radialGradient>
      </defs>

      {/* Vivid Cobalt-Azure Burst Backdrop */}
      <rect width="128" height="128" fill="url(#menuProfileBg)" />

      {/* Subtle Pop Sunburst Rays */}
      <g fill="#FFFFFF" fillOpacity="0.09">
        <polygon points="64,64 26,-8 48,-8" />
        <polygon points="64,64 80,-8 102,-8" />
        <polygon points="64,64 136,24 136,48" />
        <polygon points="64,64 136,80 136,104" />
        <polygon points="64,64 80,136 102,136" />
        <polygon points="64,64 26,136 48,136" />
        <polygon points="64,64 -8,80 -8,104" />
        <polygon points="64,64 -8,24 -8,48" />
      </g>

      {/* Crisp Studio Blueprint Grid */}
      <path
        d="M32 0 V128 M64 0 V128 M96 0 V128 M0 32 H128 M0 64 H128 M0 96 H128"
        stroke="#FFFFFF"
        strokeOpacity="0.11"
        strokeWidth="1.2"
      />

      {/* Soft Inner Halo Behind Cluster */}
      <circle cx="64" cy="64" r="46" fill="#93C5FD" fillOpacity="0.24" />

      {/* Dark Ink Tray Backing Frame (Front-Facing) */}
      <rect x="19" y="20" width="90" height="92" rx="17" fill="#131C33" />
      <rect
        x="22"
        y="22"
        width="84"
        height="84"
        rx="14"
        fill="#1E3163"
        stroke="#60A5FA"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />

      {/* PIECE 1: Coral Red L-Triomino (top-left 3 cells) */}
      <path
        d="M29 29 H73 C76 29 78 31 78 34 V52 C78 55 76 57 73 57 H51 V78 C51 81 49 83 46 83 H29 C26 83 24 81 24 78 V34 C24 31 26 29 29 29 Z"
        fill="#B91C1C"
        stroke="#131C33"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M29 25 H73 C76 25 78 27 78 30 V48 C78 51 76 53 73 53 H51 V74 C51 77 49 79 46 79 H29 C26 79 24 77 24 74 V30 C24 27 26 25 29 25 Z"
        fill="#FF5A4E"
        stroke="#131C33"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M29 29.5 H73" stroke="#FFB4AE" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M51 27 V52 M26 52 H50" stroke="#131C33" strokeOpacity="0.28" strokeWidth="2" />
      <circle cx="30" cy="34" r="2.3" fill="#FFFDF5" />

      {/* PIECE 2: Electric Cyan Vertical Twin */}
      <rect x="80" y="29" width="24" height="54" rx="6" fill="#0369A1" stroke="#131C33" strokeWidth="2.8" />
      <rect x="80" y="25" width="24" height="54" rx="6" fill="#06D6FA" stroke="#131C33" strokeWidth="2.8" />
      <path d="M84.5 29.5 H99.5" stroke="#B8F6FF" strokeWidth="3" strokeLinecap="round" />
      <path d="M82 52 H102" stroke="#131C33" strokeOpacity="0.28" strokeWidth="2" />
      <circle cx="85.5" cy="34" r="2.1" fill="#FFFDF5" />

      {/* PIECE 3: Sunny Gold Core Square */}
      <rect x="53" y="57" width="25" height="26" rx="6" fill="#B45309" stroke="#131C33" strokeWidth="2.8" />
      <rect x="53" y="53" width="25" height="26" rx="6" fill="#FFD22E" stroke="#131C33" strokeWidth="2.8" />
      <path d="M57.5 57.5 H73.5" stroke="#FFF6B3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="58.5" cy="62" r="2.1" fill="#FFFDF5" />

      {/* PIECE 4: Emerald Mint Horizontal Twin */}
      <rect x="24" y="85" width="54" height="22" rx="6" fill="#15803D" stroke="#131C33" strokeWidth="2.8" />
      <rect x="24" y="81" width="54" height="22" rx="6" fill="#34D366" stroke="#131C33" strokeWidth="2.8" />
      <path d="M29 85.5 H73" stroke="#B4F8C8" strokeWidth="3" strokeLinecap="round" />
      <path d="M51 82.5 V101.5" stroke="#131C33" strokeOpacity="0.28" strokeWidth="2" />
      <circle cx="30" cy="89.5" r="2.1" fill="#FFFDF5" />

      {/* PIECE 5: Violet Pop Jewel Cube */}
      <rect x="80" y="85" width="24" height="22" rx="6" fill="#6D28D9" stroke="#131C33" strokeWidth="2.8" />
      <rect x="80" y="81" width="24" height="22" rx="6" fill="#A855F7" stroke="#131C33" strokeWidth="2.8" />
      <path d="M84.5 85.5 H99.5" stroke="#E9D5FF" strokeWidth="3" strokeLinecap="round" />
      <circle cx="85.5" cy="89.5" r="2.1" fill="#FFFDF5" />

      {/* Pop-Art Sparkle Stars */}
      <path
        d="M106 10 L108.4 17.6 L116 20 L108.4 22.4 L106 30 L103.6 22.4 L96 20 L103.6 17.6 Z"
        fill="#FFFDF5"
        stroke="#131C33"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M18 96 L19.6 101.4 L25 103 L19.6 104.6 L18 110 L16.4 104.6 L11 103 L16.4 101.4 Z"
        fill="#FFD22E"
        stroke="#131C33"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MainMenu({
  t,
  bestScore,
  savedSoloScore,
  activeRoomsCount,
  onStartSinglePlayer,
  onOpenMultiplayer,
  onOpenMoreGames,
  onOpenSettings,
}: MainMenuProps) {
  const elRefs = useRef<Partial<Record<MenuItemId, HTMLElement | null>>>({});
  const bodiesRef = useRef<Partial<Record<MenuItemId, MenuFloatBody>>>({});
  const dragRef = useRef<{
    id: MenuItemId;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastAt: number;
    moved: boolean;
    vx: number;
    vy: number;
  } | null>(null);
  const suppressClickIdRef = useRef<MenuItemId | null>(null);

  useEffect(() => {
    MENU_ITEM_IDS.forEach((id, idx) => {
      bodiesRef.current[id] = {
        detached: false,
        homeX: 0,
        homeY: 0,
        hw: 48,
        hh: 24,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        swimDir: idx % 2 === 0 ? 1 : -1,
        baseSpeed: 16 + (idx % 4) * 3,
        waveAmp: 9 + (idx % 3) * 2,
        waveFreq: 0.72 + (idx % 4) * 0.1,
        phase: idx * 0.9,
      };
    });

    let rafId = 0;
    let lastTime = performance.now();
    let tickFn: ((now: number) => void) | null = null;

    const ensureLoop = () => {
      if (rafId || !tickFn) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tickFn);
    };

    const detachBody = (id: MenuItemId, impulseVx = 0, impulseVy = 0) => {
      const body = bodiesRef.current[id];
      const el = elRefs.current[id];
      if (!body || !el || body.detached) return;
      const rect = el.getBoundingClientRect();
      body.homeX = rect.left + rect.width / 2;
      body.homeY = rect.top + rect.height / 2;
      body.hw = Math.max(22, rect.width / 2);
      body.hh = Math.max(18, rect.height / 2);
      body.x = body.homeX;
      body.y = body.homeY;
      body.vx = impulseVx;
      body.vy = impulseVy;
      if (Math.abs(impulseVx) > 15) {
        body.swimDir = impulseVx > 0 ? 1 : -1;
      }
      body.detached = true;
      el.style.position = 'relative';
      el.style.zIndex = '30';
      ensureLoop();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const body = bodiesRef.current[drag.id];
      if (!body) return;

      const distMoved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && distMoved < 8) return;

      if (!drag.moved) {
        drag.moved = true;
        suppressClickIdRef.current = drag.id;
        detachBody(drag.id);
      }

      const now = performance.now();
      const dt = Math.max(0.004, (now - drag.lastAt) / 1000);
      const dxStep = e.clientX - drag.lastX;
      const dyStep = e.clientY - drag.lastY;

      drag.vx = drag.vx * 0.45 + clamp(dxStep / dt, -680, 680) * 0.55;
      drag.vy = drag.vy * 0.45 + clamp(dyStep / dt, -680, 680) * 0.55;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastAt = now;

      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(480, window.innerHeight);
      const padX = Math.min(body.hw, vw * 0.35);
      const padY = Math.min(body.hh, vh * 0.35);

      body.x = clamp(body.x + dxStep, padX + 8, vw - padX - 8);
      body.y = clamp(body.y + dyStep, padY + 8, vh - padY - 8);

      // Knock into any still-resting menu items along the drag path to scatter them
      for (const otherId of MENU_ITEM_IDS) {
        if (otherId === drag.id) continue;
        const other = bodiesRef.current[otherId];
        const otherEl = elRefs.current[otherId];
        if (!other || !otherEl || other.detached) continue;
        const r = otherEl.getBoundingClientRect();
        const ocx = r.left + r.width / 2;
        const ocy = r.top + r.height / 2;
        const ohw = r.width / 2;
        const ohh = r.height / 2;
        if (
          Math.abs(body.x - ocx) < body.hw + ohw - 10 &&
          Math.abs(body.y - ocy) < body.hh + ohh - 6
        ) {
          const pushX = ocx - body.x || (other.swimDir * 80);
          const pushY = ocy - body.y || -40;
          const len = Math.max(1, Math.hypot(pushX, pushY));
          detachBody(
            otherId,
            clamp((pushX / len) * 190 + drag.vx * 0.35, -380, 380),
            clamp((pushY / len) * 170 + drag.vy * 0.35, -340, 340)
          );
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const body = bodiesRef.current[drag.id];
      if (drag.moved && body) {
        body.vx = clamp(drag.vx * 0.78, -560, 560);
        body.vy = clamp(drag.vy * 0.78, -560, 560);
        if (Math.abs(drag.vx) > 20) {
          body.swimDir = drag.vx > 0 ? 1 : -1;
        }
      }
      dragRef.current = null;
      window.setTimeout(() => {
        if (suppressClickIdRef.current === drag.id) {
          suppressClickIdRef.current = null;
        }
      }, 60);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (dragRef.current?.moved) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    const tick = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now / 1000;
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(480, window.innerHeight);
      const grabbedId = dragRef.current?.moved ? dragRef.current.id : null;
      let anyDetached = false;

      for (const id of MENU_ITEM_IDS) {
        const b = bodiesRef.current[id];
        const el = elRefs.current[id];
        if (!b || !el || !b.detached) continue;
        anyDetached = true;

        const isGrabbed = id === grabbedId;

        if (!isGrabbed) {
          const damping = Math.exp(-1.9 * dt);
          b.vx *= damping;
          b.vy *= damping;

          b.x += (b.swimDir * b.baseSpeed + b.vx) * dt;
          b.y += b.vy * dt;

          const padX = Math.min(b.hw, vw * 0.35);
          const padY = Math.min(b.hh, vh * 0.35);

          if (b.x <= padX + 8) {
            b.x = padX + 8;
            b.swimDir = 1;
            b.vx = Math.abs(b.vx) * 0.65;
          } else if (b.x >= vw - padX - 8) {
            b.x = vw - padX - 8;
            b.swimDir = -1;
            b.vx = -Math.abs(b.vx) * 0.65;
          }

          if (b.y <= padY + 8) {
            b.y = padY + 8;
            b.vy = Math.abs(b.vy) * 0.65;
          } else if (b.y >= vh - padY - 8) {
            b.y = vh - padY - 8;
            b.vy = -Math.abs(b.vy) * 0.65;
          }

          const speed = Math.hypot(b.vx, b.vy);
          if (speed > 130) {
            for (const otherId of MENU_ITEM_IDS) {
              if (otherId === id) continue;
              const other = bodiesRef.current[otherId];
              const otherEl = elRefs.current[otherId];
              if (!other || !otherEl || other.detached) continue;
              const r = otherEl.getBoundingClientRect();
              const ocx = r.left + r.width / 2;
              const ocy = r.top + r.height / 2;
              if (
                Math.abs(b.x - ocx) < b.hw + r.width / 2 - 12 &&
                Math.abs(b.y - ocy) < b.hh + r.height / 2 - 8
              ) {
                const pushX = ocx - b.x || other.swimDir * 70;
                const pushY = ocy - b.y || -40;
                const len = Math.max(1, Math.hypot(pushX, pushY));
                detachBody(
                  otherId,
                  clamp((pushX / len) * 160 + b.vx * 0.45, -360, 360),
                  clamp((pushY / len) * 150 + b.vy * 0.45, -340, 340)
                );
              }
            }
          }
        }

        const bobY = isGrabbed ? 0 : Math.sin(tSec * b.waveFreq + b.phase) * b.waveAmp;
        const rot = isGrabbed
          ? clamp(b.vx * 0.03, -8, 8)
          : Math.sin(tSec * (b.waveFreq * 0.7) + b.phase) * 5 +
            clamp(b.vx * 0.025, -10, 10);
        const dx = b.x - b.homeX;
        const dy = b.y + bobY - b.homeY;
        const scale = isGrabbed ? 1.05 : 1;

        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})`;
      }

      if (anyDetached) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tickFn = tick;

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  const beginDragCandidate = (id: MenuItemId, e: React.PointerEvent) => {
    dragRef.current = {
      id,
      pointerId: e.pointerId,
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

  const guardActionClick = (id: MenuItemId, action: () => void) => {
    if (suppressClickIdRef.current === id) {
      suppressClickIdRef.current = null;
      return;
    }
    action();
  };

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center justify-center px-5 pt-[max(3.5rem,calc(env(safe-area-inset-top)+2rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] sm:py-8 select-none overflow-hidden">
      {/* Top-Right Settings Gear Button */}
      <button
        ref={(el) => {
          elRefs.current.settings = el;
        }}
        data-no-bg-drag="true"
        type="button"
        onPointerDown={(e) => beginDragCandidate('settings', e)}
        onClick={() => guardActionClick('settings', onOpenSettings)}
        aria-label={t.settings}
        className="absolute top-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] right-5 sm:top-6 sm:right-6 z-20 min-w-[44px] min-h-[44px] rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] flex items-center justify-center text-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none transition-colors cursor-pointer touch-none"
      >
        <Settings className="w-5 h-5" />
      </button>

      {/* Main centered menu stack */}
      <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center text-center">
        {/* Straight Front-Facing Interlocking Pop-Art Block Blast Profile */}
        <div
          ref={(el) => {
            elRefs.current.emblem = el;
          }}
          data-no-bg-drag="true"
          onPointerDown={(e) => beginDragCandidate('emblem', e)}
          className="mb-4 w-[96px] h-[96px] sm:w-[104px] sm:h-[104px] rounded-[26px] overflow-hidden border-[3px] border-[#131C33] shadow-[0_6px_0_#0B1120] shrink-0 cursor-grab active:cursor-grabbing touch-none"
        >
          <FrontFacingProfileSvg />
        </div>

        <h1
          ref={(el) => {
            elRefs.current.title = el;
          }}
          data-no-bg-drag="true"
          onPointerDown={(e) => beginDragCandidate('title', e)}
          style={{ textShadow: '0 3px 0 #131C33' }}
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white flex items-baseline justify-center gap-2 flex-wrap cursor-grab active:cursor-grabbing touch-none"
        >
          <span>{t.appTitle}</span>
          <span
            style={{ textShadow: '0 2px 0 #131C33' }}
            className="text-[0.46em] font-extrabold tracking-normal text-[#FFD22E]"
          >
            Multiplayer
          </span>
        </h1>

        <div
          ref={(el) => {
            elRefs.current.bestScore = el;
          }}
          data-no-bg-drag="true"
          onPointerDown={(e) => beginDragCandidate('bestScore', e)}
          className="mt-3 inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs sm:text-sm text-[#131C33] cursor-grab active:cursor-grabbing touch-none"
        >
          <Trophy className="w-4 h-4 text-[#EAB308] shrink-0" />
          <span className="font-semibold text-slate-700">{t.bestScore}:</span>
          <span className="font-display font-extrabold text-[#131C33] tabular-nums">
            {bestScore}
          </span>
        </div>

        {/* Pop-Arcade Menu Buttons */}
        <nav
          aria-label={t.backToMenu}
          className="mt-6 w-full max-w-[254px] sm:max-w-[276px] flex flex-col gap-3"
        >
          <button
            ref={(el) => {
              elRefs.current.btnSolo = el;
            }}
            data-no-bg-drag="true"
            type="button"
            onPointerDown={(e) => beginDragCandidate('btnSolo', e)}
            onClick={() => guardActionClick('btnSolo', onStartSinglePlayer)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-[#131C33] font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_0_#131C33] transition-colors cursor-pointer whitespace-nowrap touch-none"
          >
            <Play className="w-4 h-4 fill-current text-[#131C33] shrink-0" />
            <span>
              {savedSoloScore !== null && savedSoloScore > 0
                ? `${t.continueGame} · ${savedSoloScore}`
                : t.singlePlayer}
            </span>
          </button>

          <button
            ref={(el) => {
              elRefs.current.btnMulti = el;
            }}
            data-no-bg-drag="true"
            type="button"
            onPointerDown={(e) => beginDragCandidate('btnMulti', e)}
            onClick={() => guardActionClick('btnMulti', onOpenMultiplayer)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-[#131C33] font-display text-sm font-bold flex items-center justify-center gap-2 shadow-[0_4px_0_#131C33] transition-colors cursor-pointer whitespace-nowrap touch-none"
          >
            <Users className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span>
              {t.multiplayer}
              {activeRoomsCount > 0 ? ` (${activeRoomsCount})` : ''}
            </span>
          </button>

          <button
            ref={(el) => {
              elRefs.current.btnMore = el;
            }}
            data-no-bg-drag="true"
            type="button"
            onPointerDown={(e) => beginDragCandidate('btnMore', e)}
            onClick={() => guardActionClick('btnMore', onOpenMoreGames)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFFDF5] hover:bg-white active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-[#131C33] font-display text-sm font-bold flex items-center justify-center gap-2 shadow-[0_4px_0_#131C33] transition-colors cursor-pointer whitespace-nowrap touch-none"
          >
            <Gamepad2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>{t.moreGames}</span>
          </button>
        </nav>

        <p
          ref={(el) => {
            elRefs.current.hint = el;
          }}
          data-no-bg-drag="true"
          onPointerDown={(e) => beginDragCandidate('hint', e)}
          style={{ textShadow: '0 1px 0 rgba(19,28,51,0.55)' }}
          className="mt-6 text-[11px] font-medium text-blue-100/90 cursor-grab active:cursor-grabbing touch-none"
        >
          {t.menuHint}
        </p>
      </div>
    </div>
  );
}
