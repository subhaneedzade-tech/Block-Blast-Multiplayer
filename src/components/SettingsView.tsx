import {
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  LogOut,
  RotateCcw,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { LANGUAGES, type Translations } from '../game/i18n';
import { haptics, isHapticsSupported, soundFX } from '../game/soundFx';
import type { GameSettings } from '../game/themes';

interface SettingsViewProps {
  open: boolean;
  t: Translations;
  settings: GameSettings;
  bestScore: number;
  canRestart: boolean;
  accountUsername?: string | null;
  onUpdateSettings: (next: GameSettings) => void;
  onRestartGame: () => void;
  onResetBestScore: () => void;
  onLogout?: () => void;
  onClose: () => void;
}

interface ToggleRowProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({
  id,
  icon,
  title,
  description,
  checked,
  onToggle,
}: ToggleRowProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full min-h-[58px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 active:translate-y-[1px] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:shadow-none flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-10 h-10 rounded-xl border-2 border-[#131C33] flex items-center justify-center shrink-0 transition-colors ${
            checked ? 'bg-[#8CEFA9] text-[#131C33]' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="font-display text-sm font-extrabold text-[#131C33] leading-tight">
            {title}
          </div>
          <div className="text-[11px] font-medium text-slate-700 leading-snug mt-0.5">
            {description}
          </div>
        </div>
      </div>

      <span
        aria-hidden="true"
        className={`relative w-12 h-7 rounded-full border-2 border-[#131C33] transition-colors shrink-0 ${
          checked ? 'bg-[#34D366]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`block w-4.5 h-4.5 rounded-full bg-white border border-[#131C33] shadow transition-transform mt-[2px] ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsView({
  open,
  t,
  settings,
  bestScore,
  canRestart,
  accountUsername = null,
  onUpdateSettings,
  onRestartGame,
  onResetBestScore,
  onLogout,
  onClose,
}: SettingsViewProps) {
  const [confirmingResetScore, setConfirmingResetScore] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const hapticsSupported = isHapticsSupported();

  const activeLanguage =
    LANGUAGES.find((lang) => lang.code === settings.language) ?? LANGUAGES[0];

  useEffect(() => {
    if (!open) {
      setConfirmingResetScore(false);
      setLanguageModalOpen(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (languageModalOpen) {
          setLanguageModalOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, languageModalOpen, onClose]);

  if (!open) return null;

  const handleToggleSound = () => {
    const nextEnabled = !settings.soundEnabled;
    onUpdateSettings({ ...settings, soundEnabled: nextEnabled });
    if (nextEnabled) {
      soundFX.setEnabled(true);
      soundFX.playPickup();
    }
  };

  const handleTogglePlacementGuide = () => {
    onUpdateSettings({
      ...settings,
      placementGuideEnabled: !settings.placementGuideEnabled,
    });
    soundFX.playPickup();
  };

  const handleToggleHaptics = () => {
    const nextEnabled = !settings.hapticsEnabled;
    onUpdateSettings({ ...settings, hapticsEnabled: nextEnabled });
    if (nextEnabled) {
      haptics.setEnabled(true);
      haptics.playPlace();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B1120]/82 flex items-center justify-center px-4 py-6 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-4 sm:p-5 shadow-[0_8px_0_#131C33] animate-modal-enter flex flex-col gap-3.5"
      >
        {/* Modal Header */}
        <header className="flex items-center justify-between gap-3">
          <h1
            id="settings-modal-title"
            className="font-display text-xl font-extrabold text-[#131C33]"
          >
            {t.settings}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Practical Gameplay Toggles & Language */}
        <div className="flex flex-col gap-2.5">
          <ToggleRow
            id="setting-sound-effects"
            icon={
              settings.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )
            }
            title={t.soundTitle}
            description={t.soundDesc}
            checked={settings.soundEnabled}
            onToggle={handleToggleSound}
          />

          <ToggleRow
            id="setting-placement-guide"
            icon={
              settings.placementGuideEnabled ? (
                <Eye className="w-5 h-5" />
              ) : (
                <EyeOff className="w-5 h-5" />
              )
            }
            title={t.placementGuideTitle}
            description={t.placementGuideDesc}
            checked={settings.placementGuideEnabled}
            onToggle={handleTogglePlacementGuide}
          />

          {hapticsSupported && (
            <ToggleRow
              id="setting-haptics"
              icon={<Smartphone className="w-5 h-5" />}
              title={t.hapticsTitle}
              description={t.hapticsDesc}
              checked={settings.hapticsEnabled}
              onToggle={handleToggleHaptics}
            />
          )}

          {/* Language Selector Button */}
          <button
            id="setting-language"
            type="button"
            onClick={() => {
              soundFX.playPickup();
              setLanguageModalOpen(true);
            }}
            className="w-full min-h-[58px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 active:translate-y-[1px] border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:shadow-none flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl border-2 border-[#131C33] bg-[#8CF0FF] text-[#131C33] flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold text-[#131C33] leading-tight">
                  Language
                </div>
                <div className="text-[11px] font-semibold text-slate-700 leading-snug mt-0.5 truncate">
                  {activeLanguage.native}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#131C33] shrink-0" />
          </button>
        </div>

        {/* Game Actions */}
        <div className="pt-1 flex flex-col gap-2.5 border-t-2 border-slate-200">
          {canRestart && (
            <button
              type="button"
              onClick={onRestartGame}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FFD22E] hover:bg-[#FFDF5E] active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] shadow-[0_4px_0_#131C33] font-display text-sm font-extrabold text-[#131C33] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{t.restartGameBtn}</span>
            </button>
          )}

          {!confirmingResetScore ? (
            <button
              type="button"
              disabled={bestScore === 0}
              onClick={() => setConfirmingResetScore(true)}
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-[#131C33] font-display text-sm font-extrabold flex items-center justify-center gap-2 transition-all ${
                bestScore === 0
                  ? 'bg-slate-100 text-slate-600 border-slate-400 cursor-not-allowed'
                  : 'bg-[#FFF5F5] hover:bg-[#FFE5E5] active:translate-y-[2px] active:shadow-none text-[#D62E22] shadow-[0_3px_0_#131C33] cursor-pointer'
              }`}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>
                {t.resetBestScoreBtn} ({bestScore})
              </span>
            </button>
          ) : (
            <div className="rounded-xl bg-[#FFF5F5] border-2 border-[#131C33] p-3 space-y-2.5 shadow-[0_3px_0_#131C33]">
              <div className="font-display text-sm font-extrabold text-[#131C33] text-center">
                {t.resetBestScoreConfirmTitle}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingResetScore(false)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-100 active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs font-extrabold text-[#131C33] transition-all cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetBestScore();
                    setConfirmingResetScore(false);
                    soundFX.playPickup();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FF5A4E] hover:bg-[#FF7368] active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_2px_0_#131C33] text-xs font-extrabold text-white transition-all cursor-pointer"
                >
                  {t.resetBestScoreConfirmYes}
                </button>
              </div>
            </div>
          )}

          {accountUsername && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:translate-y-[1px] active:shadow-none border-2 border-[#131C33] shadow-[0_3px_0_#131C33] font-display text-xs font-extrabold text-[#131C33] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>
                {t.authLogoutBtn} (@{accountUsername})
              </span>
            </button>
          )}
        </div>

        <footer className="pt-0.5 text-center text-[11px] font-bold text-slate-700 tracking-wide">
          Created by Subhan
        </footer>
      </div>

      {/* Language Selection Popup Window */}
      {languageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="language-modal-title"
          onClick={(e) => {
            e.stopPropagation();
            setLanguageModalOpen(false);
          }}
          className="fixed inset-0 z-[60] bg-[#0B1120]/80 flex items-center justify-center px-4 py-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] max-h-[85dvh] overflow-y-auto rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-4 sm:p-5 shadow-[0_8px_0_#131C33] animate-modal-enter flex flex-col gap-3.5"
          >
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#8CF0FF] border-2 border-[#131C33] text-[#131C33] flex items-center justify-center shrink-0">
                  <Globe className="w-4.5 h-4.5" />
                </div>
                <h2
                  id="language-modal-title"
                  className="font-display text-lg font-extrabold text-[#131C33]"
                >
                  Language
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLanguageModalOpen(false)}
                aria-label={t.closeLabel}
                className="min-w-[42px] min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="grid grid-cols-2 gap-2.5">
              {LANGUAGES.map((lang) => {
                const active = settings.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ ...settings, language: lang.code });
                      soundFX.playPickup();
                      setLanguageModalOpen(false);
                    }}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border-2 border-[#131C33] flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FFD22E] text-[#131C33] shadow-[0_3px_0_#131C33]'
                        : 'bg-white hover:bg-slate-50 text-[#131C33] shadow-[0_2px_0_#131C33] active:translate-y-[1px] active:shadow-none'
                    }`}
                  >
                    <span className="font-display text-xs sm:text-sm font-extrabold truncate">
                      {lang.native}
                    </span>
                    {active && <Check className="w-4 h-4 shrink-0 text-[#131C33]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
