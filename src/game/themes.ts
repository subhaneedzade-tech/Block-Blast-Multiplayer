export type BlockMaterialTheme = 'ceramic' | 'glass' | 'minimal' | 'arcade';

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

// Stage 0 is always Pure White blocks on Deep Slate; each clear advances smoothly through curated stages
export const THEME_STAGES: ThemeStage[] = [
  {
    id: 'white',
    name: 'Saf Ağ',
    blockBg: '#F8FAFC',
    topBevel: '#FFFFFF',
    bottomBevel: '#CBD5E1',
    glow: 'rgba(248, 250, 252, 0.42)',
    textOnBlock: '#0F172A',
    appBg: '#0D1321',
    boardBg: '#161F33',
    cellEmptyBg: '#0E1525',
    accentColor: '#F8FAFC',
  },
  {
    id: 'sky',
    name: 'Göy Buz',
    blockBg: '#38BDF8',
    topBevel: '#BAE6FD',
    bottomBevel: '#0284C7',
    glow: 'rgba(56, 189, 248, 0.45)',
    textOnBlock: '#082F49',
    appBg: '#0A1628',
    boardBg: '#12223B',
    cellEmptyBg: '#0B1629',
    accentColor: '#38BDF8',
  },
  {
    id: 'emerald',
    name: 'Zümrüd',
    blockBg: '#10B981',
    topBevel: '#6EE7B7',
    bottomBevel: '#047857',
    glow: 'rgba(16, 185, 129, 0.45)',
    textOnBlock: '#022C22',
    appBg: '#091B18',
    boardBg: '#102A25',
    cellEmptyBg: '#0A1C18',
    accentColor: '#10B981',
  },
  {
    id: 'amber',
    name: 'Kəhrəba',
    blockBg: '#F59E0B',
    topBevel: '#FDE68A',
    bottomBevel: '#B45309',
    glow: 'rgba(245, 158, 11, 0.45)',
    textOnBlock: '#451A03',
    appBg: '#1A130B',
    boardBg: '#271D11',
    cellEmptyBg: '#171109',
    accentColor: '#F59E0B',
  },
  {
    id: 'coral',
    name: 'Mərcan',
    blockBg: '#F43F5E',
    topBevel: '#FDA4AF',
    bottomBevel: '#BE123C',
    glow: 'rgba(244, 63, 94, 0.45)',
    textOnBlock: '#4C0519',
    appBg: '#1C0E16',
    boardBg: '#2A1622',
    cellEmptyBg: '#180C13',
    accentColor: '#F43F5E',
  },
  {
    id: 'violet',
    name: 'Bənövşə',
    blockBg: '#8B5CF6',
    topBevel: '#DDD6FE',
    bottomBevel: '#5B21B6',
    glow: 'rgba(139, 92, 246, 0.45)',
    textOnBlock: '#2E1065',
    appBg: '#131026',
    boardBg: '#1D1938',
    cellEmptyBg: '#120E24',
    accentColor: '#8B5CF6',
  },
  {
    id: 'teal',
    name: 'Okean',
    blockBg: '#14B8A6',
    topBevel: '#99F6E4',
    bottomBevel: '#0F766E',
    glow: 'rgba(20, 184, 166, 0.45)',
    textOnBlock: '#042F2E',
    appBg: '#0A191E',
    boardBg: '#12262E',
    cellEmptyBg: '#0B1A20',
    accentColor: '#14B8A6',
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
  playerName: string;
  language: LanguageCode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  materialTheme: 'ceramic',
  shiftColorsOnClear: true,
  soundEnabled: true,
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
    const validLanguages: LanguageCode[] = ['az', 'tr', 'en', 'ru', 'de'];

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
