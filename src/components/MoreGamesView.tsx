import { ArrowLeft, ChevronRight, Crown, Layers, Palette } from 'lucide-react';
import type { Translations } from '../game/i18n';

interface MoreGamesViewProps {
  t: Translations;
  memoryLevel: number;
  onSelectChess: () => void;
  onSelectMemory: () => void;
  onSelectColorMatch: () => void;
  onBack: () => void;
}

export function MoreGamesView({
  t,
  memoryLevel,
  onSelectChess,
  onSelectMemory,
  onSelectColorMatch,
  onBack,
}: MoreGamesViewProps) {
  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-4 py-5 sm:py-8">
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
          {/* Chess Card */}
          <button
            type="button"
            onClick={onSelectChess}
            className="group w-full p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-4 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
                <Crown className="w-7 h-7" />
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
            className="group w-full p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-4 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                <Layers className="w-7 h-7" />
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
            className="group w-full p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-4 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div
                className="w-14 h-14 rounded-2xl border border-white/25 text-white flex items-center justify-center shrink-0 shadow-md"
                style={{
                  background:
                    'linear-gradient(135deg, #F43F5E 0%, #F59E0B 48%, #38BDF8 100%)',
                }}
              >
                <Palette className="w-7 h-7 drop-shadow" />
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
