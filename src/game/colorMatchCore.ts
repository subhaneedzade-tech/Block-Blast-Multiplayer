export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export const COLOR_PASS_THRESHOLD = 65;

export function generateRandomTargetThreshold(
  rng: () => number = Math.random
): number {
  const steps = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85];
  return steps[Math.floor(rng() * steps.length)];
}

export function clampByte(val: number): number {
  return Math.max(0, Math.min(255, Math.round(val)));
}

export function sanitizeRgbColor(raw: unknown): RgbColor | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.r !== 'number' ||
    typeof obj.g !== 'number' ||
    typeof obj.b !== 'number'
  ) {
    return null;
  }
  if (
    !Number.isFinite(obj.r) ||
    !Number.isFinite(obj.g) ||
    !Number.isFinite(obj.b)
  ) {
    return null;
  }
  return {
    r: clampByte(obj.r),
    g: clampByte(obj.g),
    b: clampByte(obj.b),
  };
}

/**
 * h: 0..360, s: 0..100, l: 0..100
 */
export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hue < 60) {
    rp = c;
    gp = x;
  } else if (hue < 120) {
    rp = x;
    gp = c;
  } else if (hue < 180) {
    gp = c;
    bp = x;
  } else if (hue < 240) {
    gp = x;
    bp = c;
  } else if (hue < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

export function rgbToHsl(rgb: RgbColor): { h: number; s: number; l: number } {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) {
    h = ((g - b) / d) % 6;
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h = Math.round(h * 60);
  if (h < 0) h += 360;

  return {
    h,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const hex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${hex(rgb.r)}${hex(rgb.g)}${hex(rgb.b)}`.toUpperCase();
}

export function generateRandomTargetColor(rng: () => number = Math.random): RgbColor {
  const roll = rng();
  // Occasionally produce crisp near-white, pastel, dark, or neutral shades alongside vibrant colors
  if (roll < 0.08) {
    // Near-white to light pastel
    const h = Math.floor(rng() * 360);
    const s = Math.floor(rng() * 35);
    const l = 84 + Math.floor(rng() * 14);
    return hslToRgb(h, s, l);
  }
  if (roll < 0.16) {
    // Deep charcoal / near-black / rich dark tone
    const h = Math.floor(rng() * 360);
    const s = Math.floor(rng() * 45);
    const l = 8 + Math.floor(rng() * 16);
    return hslToRgb(h, s, l);
  }
  const h = Math.floor(rng() * 360);
  const s = 38 + Math.floor(rng() * 62);
  const l = 24 + Math.floor(rng() * 54);
  return hslToRgb(h, s, l);
}

/**
 * Computes perceptual color similarity on a 0..100 scale using redmean-weighted RGB distance.
 */
export function computeColorSimilarity(target: RgbColor, guess: RgbColor): number {
  const rMean = (target.r + guess.r) / 2;
  const dr = target.r - guess.r;
  const dg = target.g - guess.g;
  const db = target.b - guess.b;

  const dist = Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );

  const normalized = Math.min(1, dist / 765);
  return Math.max(0, Math.min(100, Math.round(Math.pow(1 - normalized, 1.35) * 100)));
}
