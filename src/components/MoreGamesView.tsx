import {
  ArrowLeft,
  Bomb,
  Calculator,
  ChevronRight,
  CircleDot,
  Crown,
  Disc,
  Grid2X2,
  Grid3X3,
  Layers,
  Palette,
} from 'lucide-react';
import type { Translations } from '../game/i18n';

interface MoreGamesViewProps {
  t: Translations;
  memoryLevel: number;
  onSelectChess: () => void;
  onSelectMemory: () => void;
  onSelectColorMatch: () => void;
  onSelect2048: () => void;
  onSelectTicTacToe: () => void;
  onSelectConnect4: () => void;
  onSelectCheckers: () => void;
  onSelectMinesweeper: () => void;
  onSelectMathBlitz: () => void;
  onBack: () => void;
}

const GAME_ART = {
  chess: '/src/assets/images/more_games_chess_1796890155951.jpg',
  memory: '/src/assets/images/more_games_memory_1796890155429.jpg',
  colorMatch: '/src/assets/images/more_games_color_match_1796890155856.jpg',
  merge2048: '/src/assets/images/more_games_2048_1796890157497.jpg',
  tictactoe: '/src/assets/images/more_games_tictactoe_1796891531548.jpg',
  connect4: '/src/assets/images/more_games_connect4_1796891529633.jpg',
  checkers: '/src/assets/images/more_games_checkers_1796891529684.jpg',
  minesweeper: '/src/assets/images/more_games_minesweeper_1796891530116.jpg',
  mathBlitz: '/src/assets/images/more_games_mathblitz_1796891531076.jpg',
};

export function MoreGamesView({
  t,
  memoryLevel,
  onSelectChess,
  onSelectMemory,
  onSelectColorMatch,
  onSelect2048,
  onSelectTicTacToe,
  onSelectConnect4,
  onSelectCheckers,
  onSelectMinesweeper,
  onSelectMathBlitz,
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

        {/* Games List (9 offline + online games) */}
        <div className="grid grid-cols-1 gap-3.5">
          {/* 1. 2048 Merge Card */}
          <button
            type="button"
            onClick={onSelect2048}
            style={{ animationDelay: '0ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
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
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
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

          {/* 2. Chess Card */}
          <button
            type="button"
            onClick={onSelectChess}
            style={{ animationDelay: '35ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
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
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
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

          {/* 3. Tic-Tac-Toe Card */}
          <button
            type="button"
            onClick={onSelectTicTacToe}
            style={{ animationDelay: '70ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-sky-500 to-rose-500 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Grid3X3 className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.tictactoe}
                  alt={t.tttTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.tttTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.tttDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-sky-300 mt-2">
                  <span>3×3</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">{t.chessVsBot}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* 4. Connect Four Card */}
          <button
            type="button"
            onClick={onSelectConnect4}
            style={{ animationDelay: '105ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-rose-500 to-amber-400 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <CircleDot className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.connect4}
                  alt={t.c4Title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.c4Title}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.c4Desc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-amber-300 mt-2 tabular-nums">
                  <span>7×6</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">{t.chessLocal2P}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* 5. Checkers Card */}
          <button
            type="button"
            onClick={onSelectCheckers}
            style={{ animationDelay: '140ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-amber-700 to-slate-900 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Disc className="w-7 h-7 text-amber-200" />
                <img
                  src={GAME_ART.checkers}
                  alt={t.checkersTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.checkersTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.checkersDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-amber-200 mt-2 tabular-nums">
                  <span>8×8</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">{t.chessVsBot}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* 6. Minesweeper Card */}
          <button
            type="button"
            onClick={onSelectMinesweeper}
            style={{ animationDelay: '175ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-600 to-rose-600 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Bomb className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.minesweeper}
                  alt={t.minesTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.minesTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.minesDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-300 mt-2 tabular-nums">
                  <span>8×8</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">10 {t.minesLeft}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* 7. Math Blitz Card */}
          <button
            type="button"
            onClick={onSelectMathBlitz}
            style={{ animationDelay: '210ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-500 to-cyan-500 border border-white/20 flex items-center justify-center shrink-0 shadow-lg">
                <Calculator className="w-7 h-7 text-white" />
                <img
                  src={GAME_ART.mathBlitz}
                  alt={t.mathTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold text-white leading-tight">
                  {t.mathTitle}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {t.mathDesc}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-medium text-cyan-300 mt-2 tabular-nums">
                  <span>45s</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-400">+ − ×</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>

          {/* 8. Memory Cards Game Card */}
          <button
            type="button"
            onClick={onSelectMemory}
            style={{ animationDelay: '245ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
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
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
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

          {/* 9. Color Match Game Card */}
          <button
            type="button"
            onClick={onSelectColorMatch}
            style={{ animationDelay: '280ms' }}
            className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#161F33]/95 hover:bg-[#1C2842] active:scale-[0.985] border border-slate-700/75 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-xl"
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
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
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
