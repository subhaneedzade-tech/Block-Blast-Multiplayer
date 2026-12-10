import { Gamepad2, Play, Settings, Trophy, Users } from 'lucide-react';
import { BlockTile } from './BlockTile';
import type { Translations } from '../game/i18n';
import {
  type BlockMaterialTheme,
  THEME_STAGES,
} from '../game/themes';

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

export function MainMenu({
  t,
  bestScore,
  savedSoloScore,
  materialTheme,
  activeRoomsCount,
  onStartSinglePlayer,
  onOpenMultiplayer,
  onOpenMoreGames,
  onOpenSettings,
}: MainMenuProps) {
  const whiteStage = THEME_STAGES[0];
  const accentStage = THEME_STAGES[1];

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center justify-center px-5 pt-[max(3.5rem,calc(env(safe-area-inset-top)+2rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] sm:py-8 select-none">

      {/* Top-Right Settings Gear Button */}
      <button
        type="button"
        onClick={onOpenSettings}
        aria-label={t.settings}
        className="absolute top-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] right-5 sm:top-6 sm:right-6 z-20 min-w-[44px] min-h-[44px] rounded-xl bg-[#161F33]/90 hover:bg-[#1E2A45] border border-slate-700/70 flex items-center justify-center text-slate-200 hover:text-white shadow-lg transition-all active:scale-95 cursor-pointer"
      >
        <Settings className="w-5 h-5" />
      </button>

      {/* Main centered menu stack */}
      <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center text-center">
        {/* Tactile L-shape block emblem */}
        <div className="mb-4 grid grid-cols-3 grid-rows-2 gap-1.5 w-[76px] h-[52px] p-1.5 rounded-2xl bg-[#161F33]/90 border border-slate-700/60 shadow-xl">
          <div className="col-start-1 row-start-1">
            <BlockTile stage={whiteStage} material={materialTheme} />
          </div>
          <div className="col-start-2 row-start-1">
            <BlockTile stage={whiteStage} material={materialTheme} />
          </div>
          <div className="col-start-2 row-start-2">
            <BlockTile stage={whiteStage} material={materialTheme} />
          </div>
          <div className="col-start-3 row-start-2">
            <BlockTile stage={accentStage} material={materialTheme} />
          </div>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white flex items-baseline justify-center gap-2 flex-wrap">
          <span>{t.appTitle}</span>
          <span className="text-[0.46em] font-semibold tracking-normal text-sky-400">
            Multiplayer
          </span>
        </h1>

        <div className="mt-2 flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-400">
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>{t.bestScore}:</span>
          <span className="font-display font-bold text-slate-100 tabular-nums">
            {bestScore}
          </span>
        </div>

        {/* Compact Menu Buttons */}
        <nav
          aria-label={t.backToMenu}
          className="mt-6 w-full max-w-[250px] sm:max-w-[272px] flex flex-col gap-2.5"
        >
          <button
            type="button"
            onClick={onStartSinglePlayer}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-white active:scale-[0.985] text-slate-950 font-display text-sm font-bold flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(255,255,255,0.12)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>
              {savedSoloScore !== null && savedSoloScore > 0
                ? `${t.continueGame} · ${savedSoloScore}`
                : t.singlePlayer}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1D2841] active:scale-[0.985] border border-slate-700/70 text-slate-100 font-display text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              {t.multiplayer}
              {activeRoomsCount > 0 ? ` (${activeRoomsCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMoreGames}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161F33]/95 hover:bg-[#1D2841] active:scale-[0.985] border border-slate-700/70 text-slate-100 font-display text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{t.moreGames}</span>
          </button>
        </nav>

        <p className="mt-6 text-[11px] text-slate-400">{t.menuHint}</p>
      </div>
    </div>
  );
}
