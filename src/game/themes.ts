export type BlockMaterialTheme = 'ceramic' | 'glass' | 'minimal' | 'arcade';

export interface BlockColorStyle {
  id: string;
  blockBg: string;
  topBevel: string;
  bottomBevel: string;
  glow: string;
}

// Pop-Art Arkada 6-color palette (vibrant cel-shaded 3D blocks from Design #4)
export const BLOCK_COLOR_PALETTE: BlockColorStyle[] = [
  {
    id: 'coral',
    blockBg: '#FF5A4E',
    topBevel: '#FF9A92',
    bottomBevel: '#D62E22',
    glow: 'rgba(255, 90, 78, 0.5)',
  },
  {
    id: 'tangerine',
    blockBg: '#FF8E2B',
    topBevel: '#FFC285',
    bottomBevel: '#D96408',
    glow: 'rgba(255, 142, 43, 0.5)',
  },
  {
    id: 'sunny',
    blockBg: '#FFD22E',
    topBevel: '#FFF099',
    bottomBevel: '#D9A300',
    glow: 'rgba(255, 210, 46, 0.5)',
  },
  {
    id: 'mint',
    blockBg: '#34D366',
    topBevel: '#8CEFA9',
    bottomBevel: '#159E42',
    glow: 'rgba(52, 211, 102, 0.5)',
  },
  {
    id: 'cyan',
    blockBg: '#06D6FA',
    topBevel: '#8CF0FF',
    bottomBevel: '#0299BD',
    glow: 'rgba(6, 214, 250, 0.55)',
  },
  {
    id: 'violet',
    blockBg: '#A855F7',
    topBevel: '#D8B4FE',
    bottomBevel: '#7928CA',
    glow: 'rgba(168, 85, 247, 0.5)',
  },
];

export function getBlockColorStyle(
  colorId: number,
  stageShift = 0
): BlockColorStyle {
  const safeId = Number.isFinite(colorId) && colorId > 0 ? Math.floor(colorId) : 1;
  const idx =
    (((safeId - 1 + stageShift) % BLOCK_COLOR_PALETTE.length) +
      BLOCK_COLOR_PALETTE.length) %
    BLOCK_COLOR_PALETTE.length;
  return BLOCK_COLOR_PALETTE[idx];
}

export interface ThemeStage {
  id: string;
  name: string;
  blockBg: string;
  topBevel: string;
  bottomBevel: string;
  glow: string;
  textOnBlock: string;
  appBg: string;
  boardBg: string;
  cellEmptyBg: string;
  accentColor: string;
}

// Pop-Art Arkada Studio Backdrop + Deep Ink-Navy (#131C33) Board
export const THEME_STAGES: ThemeStage[] = [
  {
    id: 'cyan',
    name: 'Kobalt',
    blockBg: '#06D6FA',
    topBevel: '#8CF0FF',
    bottomBevel: '#0299BD',
    glow: 'rgba(6, 214, 250, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#2255D6',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#06D6FA',
  },
  {
    id: 'mint',
    name: 'Zümrüd',
    blockBg: '#34D366',
    topBevel: '#8CEFA9',
    bottomBevel: '#159E42',
    glow: 'rgba(52, 211, 102, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#1F58D6',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#34D366',
  },
  {
    id: 'sunny',
    name: 'Günəş',
    blockBg: '#FFD22E',
    topBevel: '#FFF099',
    bottomBevel: '#D9A300',
    glow: 'rgba(255, 210, 46, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#255CE0',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#FFD22E',
  },
  {
    id: 'coral',
    name: 'Mərcan',
    blockBg: '#FF5A4E',
    topBevel: '#FF9A92',
    bottomBevel: '#D62E22',
    glow: 'rgba(255, 90, 78, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#2252CE',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#FF5A4E',
  },
  {
    id: 'violet',
    name: 'Bənövşəyi',
    blockBg: '#A855F7',
    topBevel: '#D8B4FE',
    bottomBevel: '#7928CA',
    glow: 'rgba(168, 85, 247, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#2653D8',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#A855F7',
  },
  {
    id: 'tangerine',
    name: 'Narıncı',
    blockBg: '#FF8E2B',
    topBevel: '#FFC285',
    bottomBevel: '#D96408',
    glow: 'rgba(255, 142, 43, 0.5)',
    textOnBlock: '#131C33',
    appBg: '#2154D4',
    boardBg: '#131C33',
    cellEmptyBg: '#1B2747',
    accentColor: '#FF8E2B',
  },
];

export const MATERIAL_THEMES: {
  id: BlockMaterialTheme;
  name: string;
  description: string;
}[] = [
  {
    id: 'ceramic',
    name: 'Keramika',
    description: 'Həcmli kənarlı hamar daşlar',
  },
  {
    id: 'glass',
    name: 'Kristal Şüşə',
    description: 'Parlaq üst işıqlı şəffaf effekt',
  },
  {
    id: 'minimal',
    name: 'Minimalist',
    description: 'Zərif çərçivəli düz bloklar',
  },
  {
    id: 'arcade',
    name: 'Klassik Arkada',
    description: 'Kəskin künclü retro bloklar',
  },
];

import { type LanguageCode } from './i18n';

const SETTINGS_STORAGE_KEY = 'blok_blast_settings_v1';
const NAME_MIGRATED_KEY = 'blok_blast_name_migrated_v2';

export function generateDefaultPlayerName(): string {
  const num = Math.floor(100_000_000 + Math.random() * 900_000_000);
  return `player${num}`;
}

export interface GameSettings {
  materialTheme: BlockMaterialTheme;
  shiftColorsOnClear: boolean;
  soundEnabled: boolean;
  placementGuideEnabled: boolean;
  hapticsEnabled: boolean;
  playerName: string;
  language: LanguageCode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  materialTheme: 'ceramic',
  shiftColorsOnClear: true,
  soundEnabled: true,
  placementGuideEnabled: true,
  hapticsEnabled: true,
  playerName: 'player000000000',
  language: 'az',
};

export function loadSettings(): GameSettings {
  const fallbackName = generateDefaultPlayerName();
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      const initial: GameSettings = {
        ...DEFAULT_SETTINGS,
        playerName: fallbackName,
      };
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(initial));
      window.localStorage.setItem(NAME_MIGRATED_KEY, '1');
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validMaterials: BlockMaterialTheme[] = [
      'ceramic',
      'glass',
      'minimal',
      'arcade',
    ];
    const validLanguages: LanguageCode[] = [
      'az',
      'tr',
      'en',
      'ru',
      'es',
      'de',
      'hi',
      'zh',
    ];

    let resolvedName =
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 20)
        : fallbackName;

    // One-time migration off the old hardcoded 'Subhan' default so each player gets a unique ID
    const alreadyMigrated = window.localStorage.getItem(NAME_MIGRATED_KEY) === '1';
    if (!alreadyMigrated) {
      window.localStorage.setItem(NAME_MIGRATED_KEY, '1');
      if (resolvedName === 'Subhan') {
        resolvedName = fallbackName;
      }
    }

    const result: GameSettings = {
      materialTheme: validMaterials.includes(
        parsed.materialTheme as BlockMaterialTheme
      )
        ? (parsed.materialTheme as BlockMaterialTheme)
        : DEFAULT_SETTINGS.materialTheme,
      shiftColorsOnClear:
        typeof parsed.shiftColorsOnClear === 'boolean'
          ? parsed.shiftColorsOnClear
          : DEFAULT_SETTINGS.shiftColorsOnClear,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      placementGuideEnabled:
        typeof parsed.placementGuideEnabled === 'boolean'
          ? parsed.placementGuideEnabled
          : DEFAULT_SETTINGS.placementGuideEnabled,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_SETTINGS.hapticsEnabled,
      playerName: resolvedName,
      language: validLanguages.includes(parsed.language as LanguageCode)
        ? (parsed.language as LanguageCode)
        : DEFAULT_SETTINGS.language,
    };
    saveSettings(result);
    return result;
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      playerName: fallbackName,
    };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
