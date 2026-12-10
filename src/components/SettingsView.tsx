import { ArrowLeft, Globe, Volume2, VolumeX } from 'lucide-react';
import { BlockTile } from './BlockTile';
import { LANGUAGES, type Translations } from '../game/i18n';
import {
  type GameSettings,
  MATERIAL_THEMES,
  THEME_STAGES,
} from '../game/themes';

interface SettingsViewProps {
  t: Translations;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onBack: () => void;
}

export function SettingsView({
  t,
  settings,
  onUpdateSettings,
  onBack,
}: SettingsViewProps) {
  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] sm:py-8">
      <div className="w-full max-w-[460px] flex flex-col gap-4">
        {/* Top Bar */}
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backToMenu}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#161F33] hover:bg-[#1E2942] border border-slate-700/70 inline-flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-2xl font-bold text-white">
            {t.settings}
          </h1>
        </header>

        {/* Language Selector */}
        <section className="bg-[#161F33] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {t.languageTitle}
              </h2>
              <p className="text-xs text-slate-400">{t.languageDesc}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LANGUAGES.map((lang) => {
              const active = settings.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, language: lang.code })
                  }
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-100 text-slate-950 border-white'
                      : 'bg-[#0E1525] text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {lang.native}
                </button>
              );
            })}
          </div>
        </section>

        {/* Block Material Themes */}
        <section className="bg-[#161F33] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              {t.blockThemeTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t.blockThemeDesc}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {MATERIAL_THEMES.map((theme) => {
              const active = settings.materialTheme === theme.id;
              const copy = t.themes[theme.id];
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, materialTheme: theme.id })
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 ${
                    active
                      ? 'bg-slate-800/90 border-white/80'
                      : 'bg-[#0E1525] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 h-8">
                    <div className="w-7 h-7">
                      <BlockTile
                        stage={THEME_STAGES[0]}
                        material={theme.id}
                      />
                    </div>
                    <div className="w-7 h-7">
                      <BlockTile
                        stage={THEME_STAGES[1]}
                        material={theme.id}
                      />
                    </div>
                    <div className="w-7 h-7">
                      <BlockTile
                        stage={THEME_STAGES[2]}
                        material={theme.id}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold text-white">
                      {copy.name}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">
                      {copy.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Color Shift on Clear */}
        <section className="bg-[#161F33] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {t.colorShiftTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{t.colorShiftDesc}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.shiftColorsOnClear}
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  shiftColorsOnClear: !settings.shiftColorsOnClear,
                })
              }
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                settings.shiftColorsOnClear ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.shiftColorsOnClear
                    ? 'translate-x-6'
                    : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {THEME_STAGES.map((stage, idx) => (
              <div
                key={stage.id}
                className="flex-1 flex flex-col items-center gap-1"
              >
                <div
                  className="w-full h-5 rounded-md border border-white/15"
                  style={{ backgroundColor: stage.blockBg }}
                  title={t.stages[idx] ?? stage.name}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Sound & Player Name */}
        <section className="bg-[#161F33] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-slate-200" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-500" />
              )}
              <div>
                <div className="font-display text-sm font-bold text-white">
                  {t.soundTitle}
                </div>
                <div className="text-xs text-slate-400">{t.soundDesc}</div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  soundEnabled: !settings.soundEnabled,
                })
              }
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                settings.soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <label
              htmlFor="settings-player-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              {t.playerNameLabel}
            </label>
            <input
              id="settings-player-name"
              type="text"
              maxLength={20}
              value={settings.playerName}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  playerName: e.target.value,
                })
              }
              placeholder={t.playerNamePlaceholder}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0E1525] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/70"
            />
          </div>
        </section>

        <footer className="pt-2 pb-1 text-center text-xs font-medium text-slate-500 tracking-wide">
          Created by Subhan
        </footer>
      </div>
    </div>
  );
}
