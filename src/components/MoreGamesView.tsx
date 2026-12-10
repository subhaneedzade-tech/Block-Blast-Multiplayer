import { ArrowLeft, ChevronRight, Crown, Grid2X2, Layers, Palette } from 'lucide-react';
import type { Translations } from '../game/i18n';

interface MoreGamesViewProps {
  t: Translations;
  memoryLevel: number;
  onSelectChess: () => void;
  onSelectMemory: () => void;
  onSelectColorMatch: () => void;
  onSelect2048: () => void;
  onBack: () => void;
}

const GAME_ART = {
  chess: '/src/assets/images/more_games_chess_1796890155951.jpg',
  memory: '/src/assets/images/more_games_memory_1796890155429.jpg',
  colorMatch: '/src/assets/images/more_games_color_match_1796890155856.jpg',
  merge2048: '/src/assets/images/more_games_2048_1796890157497.jpg',
};

export function MoreGamesView({
  t,
  memoryLevel,
  onSelectChess,
  onSelectMemory,
  onSelectColorMatch,
  onSelect2048,
  onBack,
}: MoreGamesViewProps) {
  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] sm:py-8">
      <div className="w-full max-w-[480px] flex flex-col gap-5">
        {/* Header */}
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backToMenu}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#161F33]/95 hover:bg-[#1E2942] border border-slate-700/70 inline-flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-white truncate">
              {t.moreGames}
            </h1>
            <p className="text-xs text-slate-400 truncate">{t.moreGamesSubtitle}</p>
          </div>
        </header>

        {/* Games List */}
        <div className="grid grid-cols-1 gap-3.5">
          {/* 2048 Merge Card */}
          <button
            type="button"
            onClick={onSelect2048}
            className="group w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-amber-400 via-orange-500 to-sky-500 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Grid2X2 className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.merge2048}
                  alt={t.game2048Title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.game2048Title}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.game2048Desc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-amber-300 mt-2 tabular-nums">
                  <span>4×4</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">2048+</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* Chess Card */}
          <button
            type="button"
            onClick={onSelectChess}
            className="group w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-slate-200 to-amber-500 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Crown className="w-7 h-7 text-slate-950" />
                <img
                  src={GAME_ART.chess}
                  alt={t.chessTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.chessTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.chessDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-sky-400 mt-2">
                  <span>{t.chessVsBot}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span>{t.chessLocal2P}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* Memory Cards Game Card */}
          <button
            type="button"
            onClick={onSelectMemory}
            className="group w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-500 to-sky-600 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Layers className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.memory}
                  alt={t.memoryTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.memoryTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.memoryDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-400 mt-2 tabular-nums">
                  <span>
                    {t.memoryLevelLabel} {memoryLevel}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">{t.memoryDifficultyHarder}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* Color Match Game Card */}
          <button
            type="button"
            onClick={onSelectColorMatch}
            className="group w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div
                className="relative w-16 h-16 rounded-2xl overflow-hidden border border-white/20 text-white flex items-center justify-center shrink-0 shadow-lg"
                style={{
                  background:
                    'linear-gradient(135deg, #F43F5E 0%, #F59E0B 48%, #38BDF8 100%)',
                }}
              >
                <Palette className="w-7 h-7 drop-shadow" />
                <img
                  src={GAME_ART.colorMatch}
                  alt={t.colorMatchTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.colorMatchTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.colorMatchDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-rose-300 mt-2 tabular-nums">
                  <span>{t.colorMatchTargetRange}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">3s</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
