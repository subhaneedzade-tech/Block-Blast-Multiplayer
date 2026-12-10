import { useCallback, useRef } from 'react';
import { type RgbColor, hslToRgb, rgbToHex } from '../game/colorMatchCore';

interface ColorPalettePickerProps {
  hue: number;
  sat: number;
  light: number;
  disabled?: boolean;
  onChange: (next: { hue: number; sat: number; light: number; rgb: RgbColor }) => void;
}

const QUICK_SWATCHES: { hue: number; sat: number; light: number }[] = [
  { hue: 0, sat: 0, light: 100 }, // Pure White
  { hue: 0, sat: 0, light: 72 }, // Silver Gray
  { hue: 0, sat: 88, light: 54 }, // Red
  { hue: 28, sat: 94, light: 54 }, // Orange
  { hue: 50, sat: 95, light: 54 }, // Yellow
  { hue: 142, sat: 76, light: 46 }, // Green
  { hue: 192, sat: 92, light: 50 }, // Cyan
  { hue: 224, sat: 90, light: 56 }, // Blue
  { hue: 274, sat: 84, light: 58 }, // Violet
  { hue: 332, sat: 88, light: 58 }, // Pink
  { hue: 0, sat: 0, light: 26 }, // Charcoal
  { hue: 0, sat: 0, light: 0 }, // Pure Black
];

export function ColorPalettePicker({
  hue,
  sat,
  light,
  disabled = false,
  onChange,
}: ColorPalettePickerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const emitFromCoords = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el || disabled) return;
      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const nextHue = Math.round(nx * 360);
      // Top = White (100% lightness), Middle = Vivid Hue (50%), Bottom = Black (0%)
      const nextLight = Math.round((1 - ny) * 100);
      const nextRgb = hslToRgb(nextHue, sat, nextLight);

      onChange({
        hue: nextHue,
        sat,
        light: nextLight,
        rgb: nextRgb,
      });
    },
    [disabled, onChange, sat]
  );

  const currentRgb = hslToRgb(hue, sat, light);
  const currentHex = rgbToHex(currentRgb);

  const cursorXPercent = Math.max(0, Math.min(100, (hue / 360) * 100));
  const cursorYPercent = Math.max(0, Math.min(100, 100 - light));

  // Saturation gradient preview at current hue & lightness
  const satLowHex = rgbToHex(hslToRgb(hue, 0, Math.min(85, Math.max(20, light))));
  const satHighHex = rgbToHex(hslToRgb(hue, 100, 50));

  return (
    <div className={`space-y-3 select-none ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
      {/* 1. Full Spectrum White -> All Colors -> Black 2D Pad */}
      <div
        ref={padRef}
        data-no-bg-drag="true"
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          emitFromCoords(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          emitFromCoords(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (draggingRef.current) {
            draggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border-2 border-[#131C33] shadow-inner touch-none cursor-crosshair"
        style={{
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        {/* Saturation wash overlay when saturation < 100% */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: '#808080',
            opacity: (100 - sat) / 100,
          }}
        />

        {/* Vertical Lightness overlay: Top = Pure White, Middle = Transparent, Bottom = Pure Black */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to bottom, #ffffff 0%, rgba(255,255,255,0) 50%, rgba(0,0,0,0) 50%, #000000 100%)',
          }}
        />

        {/* Selection Crosshair */}
        <div
          className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.85),0_4px_10px_rgba(0,0,0,0.45)] pointer-events-none"
          style={{
            left: `${cursorXPercent}%`,
            top: `${cursorYPercent}%`,
            backgroundColor: currentHex,
          }}
        />
      </div>

      {/* 2. Saturation / Tone Slider (Grayscale White-Black <-> Full Color) */}
      <div className="flex items-center gap-3 px-1">
        <div
          className="w-7 h-7 rounded-lg border-2 border-[#131C33] shrink-0 shadow-xs"
          style={{ backgroundColor: currentHex }}
        />
        <div className="flex-1 flex items-center">
          <input
            type="range"
            min={0}
            max={100}
            value={sat}
            disabled={disabled}
            aria-label="Color saturation"
            onChange={(e) => {
              const nextSat = Number(e.target.value);
              onChange({
                hue,
                sat: nextSat,
                light,
                rgb: hslToRgb(hue, nextSat, light),
              });
            }}
            className="w-full h-3 rounded-full appearance-none cursor-pointer accent-[#131C33] border-2 border-[#131C33]"
            style={{
              background: `linear-gradient(to right, ${satLowHex}, ${satHighHex})`,
            }}
          />
        </div>
        <span className="font-mono-code text-[11px] font-bold text-[#131C33] tabular-nums w-16 text-right shrink-0">
          {currentHex}
        </span>
      </div>

      {/* 3. Quick Anchor Swatches (White -> Rainbow -> Black) */}
      <div className="grid grid-cols-12 gap-1.5">
        {QUICK_SWATCHES.map((sw, idx) => {
          const hex = rgbToHex(hslToRgb(sw.hue, sw.sat, sw.light));
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              aria-label={`Color ${hex}`}
              onClick={() =>
                onChange({
                  hue: sw.hue,
                  sat: sw.sat,
                  light: sw.light,
                  rgb: hslToRgb(sw.hue, sw.sat, sw.light),
                })
              }
              className="aspect-square w-full rounded-md border-2 border-[#131C33] hover:scale-110 active:scale-95 transition-transform cursor-pointer"
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}
