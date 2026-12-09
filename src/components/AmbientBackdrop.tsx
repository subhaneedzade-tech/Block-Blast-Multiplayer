import { memo } from 'react';
import type { ThemeStage } from '../game/themes';

interface AmbientBackdropProps {
  stage: ThemeStage;
  intense?: boolean;
}

export const AmbientBackdrop = memo(function AmbientBackdrop({
  stage,
  intense = false,
}: AmbientBackdropProps) {
  const glowPrimary = stage.glow.replace(/0\.\d+\)/, intense ? '0.20)' : '0.15)');
  const glowSecondary = stage.glow.replace(/0\.\d+\)/, intense ? '0.12)' : '0.09)');

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0"
      style={{ transform: 'translateZ(0)', contain: 'strict' }}
    >
      {/* 1. Lightweight Grid Matrix (no CSS mask/blur overhead on mobile WebView) */}
      <div
        className="absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      />

      {/* 2. Zero-Blur Radial Atmospheric Glows (pure gradient fade = 0 GPU blur lag) */}
      <div
        className="absolute -top-36 left-1/2 -translate-x-1/2 w-[540px] h-[420px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${glowPrimary} 0%, transparent 66%)`,
        }}
      />
      <div
        className="absolute -bottom-36 -right-28 w-[440px] h-[440px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${glowSecondary} 0%, transparent 68%)`,
        }}
      />
      <div
        className="absolute top-1/3 -left-32 w-[340px] h-[340px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${glowSecondary} 0%, transparent 70%)`,
        }}
      />

      {/* 3. Static Geometric Block Silhouettes */}
      <div className="absolute top-[7%] left-[4%] sm:left-[8%] w-24 h-24 opacity-[0.075]">
        <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-full h-full rotate-[-14deg]">
          <div className="rounded-md border border-white/60 bg-white/25 col-span-2" />
          <div />
          <div className="rounded-md border border-white/60 bg-white/25" />
          <div className="rounded-md border border-white/60 bg-white/25" />
          <div />
        </div>
      </div>

      <div className="absolute top-[43%] left-[3%] sm:left-[6%] w-10 h-28 opacity-[0.065]">
        <div className="grid grid-cols-1 grid-rows-3 gap-1.5 w-full h-full rotate-[9deg]">
          <div
            className="rounded-md border border-white/55"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div
            className="rounded-md border border-white/55"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div
            className="rounded-md border border-white/55"
            style={{ backgroundColor: stage.accentColor }}
          />
        </div>
      </div>

      <div className="absolute top-[14%] right-[4%] sm:right-[9%] w-20 h-20 opacity-[0.07]">
        <div className="grid grid-cols-2 grid-rows-2 gap-1.5 w-full h-full rotate-[18deg]">
          <div
            className="rounded-md border border-white/60"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div
            className="rounded-md border border-white/60"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div
            className="rounded-md border border-white/60"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div />
        </div>
      </div>

      <div className="absolute top-[48%] right-[3%] sm:right-[7%] w-16 h-16 opacity-[0.065]">
        <div className="grid grid-cols-2 grid-rows-2 gap-1.5 w-full h-full rotate-[-11deg]">
          <div className="rounded-md border border-white/55 bg-white/20" />
          <div className="rounded-md border border-white/55 bg-white/20" />
          <div className="rounded-md border border-white/55 bg-white/20" />
          <div className="rounded-md border border-white/55 bg-white/20" />
        </div>
      </div>

      <div className="absolute bottom-[11%] left-[5%] sm:left-[11%] w-24 h-16 opacity-[0.065]">
        <div className="grid grid-cols-3 grid-rows-2 gap-1.5 w-full h-full rotate-[12deg]">
          <div />
          <div className="rounded-md border border-white/50 bg-white/20 col-span-2" />
          <div className="rounded-md border border-white/50 bg-white/20 col-span-2" />
          <div />
        </div>
      </div>

      <div className="absolute bottom-[8%] right-[4%] sm:right-[10%] w-28 h-28 opacity-[0.075]">
        <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-full h-full rotate-[-18deg]">
          <div />
          <div
            className="rounded-md border border-white/60"
            style={{ backgroundColor: stage.accentColor }}
          />
          <div />
          <div
            className="rounded-md border border-white/60 col-span-3"
            style={{ backgroundColor: stage.accentColor }}
          />
        </div>
      </div>

      {/* 4. Outer Edge Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 50%, rgba(4, 7, 15, 0.52) 100%)',
        }}
      />
    </div>
  );
});
