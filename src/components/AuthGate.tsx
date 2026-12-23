import {
  Check,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogIn,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  AccountServiceError,
  type PlayerProfile,
  claimUsernameForCurrentUser,
  loginWithGoogle,
  loginWithUsernamePassword,
  logoutAccount,
  registerWithUsernamePassword,
} from '../game/accountService';
import { LANGUAGES, type LanguageCode, type Translations } from '../game/i18n';
import { soundFX } from '../game/soundFx';

interface AuthGateProps {
  t: Translations;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  needsUsernameOnly: boolean;
  localBestScore: number;
  onAuthenticated: (profile: PlayerProfile) => void;
}

export function AuthGate({
  t,
  language,
  onChangeLanguage,
  needsUsernameOnly,
  localBestScore,
  onAuthenticated,
}: AuthGateProps) {
  const [tab, setTab] = useState<'signup' | 'login'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);

  const mapErrorMessage = (err: unknown): string => {
    if (err instanceof AccountServiceError) {
      switch (err.code) {
        case 'INVALID_USERNAME':
          return t.authErrInvalidUsername;
        case 'PASSWORD_TOO_SHORT':
          return t.authErrPasswordShort;
        case 'USERNAME_TAKEN':
          return t.authErrUsernameTaken;
        case 'INVALID_CREDENTIALS':
          return t.authErrInvalidCredentials;
        case 'PASSWORD_PROVIDER_DISABLED':
          return t.authErrPasswordDisabled;
        case 'POPUP_CLOSED':
          return t.cancel;
        default:
          return err.message;
      }
    }
    return err instanceof Error ? err.message : 'Error';
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (tab === 'signup') {
        const profile = await registerWithUsernamePassword(
          username,
          password,
          localBestScore
        );
        soundFX.playClear(1, 1);
        onAuthenticated(profile);
      } else {
        const res = await loginWithUsernamePassword(username, password);
        soundFX.playPickup();
        if (res.profile) {
          onAuthenticated(res.profile);
        }
      }
    } catch (err) {
      soundFX.playInvalid();
      setErrorMsg(mapErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await loginWithGoogle();
      soundFX.playPickup();
      if (res.profile) {
        onAuthenticated(res.profile);
      }
    } catch (err) {
      soundFX.playInvalid();
      setErrorMsg(mapErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleClaimUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const profile = await claimUsernameForCurrentUser(
        username,
        localBestScore
      );
      soundFX.playClear(1, 1);
      onAuthenticated(profile);
    } catch (err) {
      soundFX.playInvalid();
      setErrorMsg(mapErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const activeLang =
    LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center justify-center px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] sm:py-8 select-none overflow-y-auto">
      {/* Compact top-right language switcher */}
      <div className="fixed top-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] right-4 z-30">
        <button
          type="button"
          onClick={() => setLangOpen((prev) => !prev)}
          className="min-h-[42px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] text-xs font-extrabold text-[#131C33] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Globe className="w-4 h-4 text-[#0284C7]" />
          <span>{activeLang.native}</span>
        </button>

        {langOpen && (
          <div className="absolute right-0 mt-2 w-44 rounded-2xl bg-[#FFFDF5] border-2 border-[#131C33] shadow-[0_6px_0_#131C33] p-1.5 grid grid-cols-1 gap-1 z-40">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  onChangeLanguage(lang.code);
                  setLangOpen(false);
                  soundFX.playPickup();
                }}
                className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                  lang.code === language
                    ? 'bg-[#FFD22E] text-[#131C33]'
                    : 'hover:bg-slate-100 text-[#131C33]'
                }`}
              >
                <span>{lang.native}</span>
                {lang.code === language && <Check className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-full max-w-[390px] flex flex-col items-center">
        {/* Pop-Art Title Header */}
        <div className="mb-4 text-center space-y-1.5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFD22E] border-[3px] border-[#131C33] shadow-[0_5px_0_#131C33] flex items-center justify-center">
            <Users className="w-8 h-8 text-[#131C33]" />
          </div>
          <h1
            style={{ textShadow: '0 3px 0 #131C33' }}
            className="font-display text-2xl sm:text-3xl font-extrabold text-white"
          >
            {needsUsernameOnly
              ? t.authPickUsernameTitle
              : tab === 'signup'
              ? t.authTitleCreate
              : t.authTitleLogin}
          </h1>
          <p className="text-xs font-semibold text-blue-100/95 max-w-[320px] mx-auto leading-relaxed">
            {needsUsernameOnly ? t.authPickUsernameDesc : t.authSubtitle}
          </p>
        </div>

        {/* Main Card */}
        <div className="w-full rounded-2xl bg-[#FFFDF5] border-[3px] border-[#131C33] p-5 shadow-[0_8px_0_#131C33] space-y-4">
          {needsUsernameOnly ? (
            <form onSubmit={handleClaimUsername} className="space-y-4">
              <div>
                <label
                  htmlFor="claim-username-input"
                  className="block text-xs font-extrabold text-[#131C33] mb-1.5"
                >
                  {t.authUsernameLabel}
                </label>
                <input
                  id="claim-username-input"
                  type="text"
                  maxLength={20}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder={t.authUsernamePlaceholder}
                  autoFocus
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-sm font-bold text-[#131C33] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <p className="text-[11px] font-medium text-slate-600 mt-1">
                  {t.authUsernameHint}
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border-2 border-[#131C33] text-xs font-bold text-rose-700 leading-snug">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[50px] px-4 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-sm font-extrabold text-[#131C33] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{t.authSaveUsernameBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => void logoutAccount()}
                className="w-full min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-[#131C33] text-xs font-bold text-[#131C33] cursor-pointer"
              >
                {t.authLogoutBtn}
              </button>
            </form>
          ) : (
            <>
              {/* Sign Up / Sign In Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-200 border-2 border-[#131C33]">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[42px] px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-[#FFD22E] text-[#131C33] border-2 border-[#131C33] shadow-[0_2px_0_#131C33]'
                      : 'text-slate-800 hover:text-[#131C33]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.authTabSignUp}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[42px] px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    tab === 'login'
                      ? 'bg-[#FFFDF5] text-[#131C33] border-2 border-[#131C33] shadow-[0_2px_0_#131C33]'
                      : 'text-slate-800 hover:text-[#131C33]'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.authTabSignIn}</span>
                </button>
              </div>

              <form onSubmit={handleSubmitCredentials} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-username-input"
                    className="block text-xs font-extrabold text-[#131C33] mb-1.5"
                  >
                    {t.authUsernameLabel}
                  </label>
                  <input
                    id="auth-username-input"
                    type="text"
                    autoComplete="username"
                    maxLength={20}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder={t.authUsernamePlaceholder}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-sm font-bold text-[#131C33] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  {tab === 'signup' && (
                    <p className="text-[11px] font-medium text-slate-600 mt-1">
                      {t.authUsernameHint}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password-input"
                    className="block text-xs font-extrabold text-[#131C33] mb-1.5"
                  >
                    {t.authPasswordLabel}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        tab === 'signup' ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder={t.authPasswordPlaceholder}
                      className="w-full min-h-[48px] pl-10 pr-12 py-2.5 rounded-xl bg-white border-2 border-[#131C33] text-sm font-bold text-[#131C33] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={t.authPasswordLabel}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border-2 border-[#131C33] text-xs font-bold text-rose-700 leading-snug">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] px-4 rounded-xl bg-[#34D366] hover:bg-[#4ADE80] disabled:opacity-50 border-2 border-[#131C33] shadow-[0_4px_0_#131C33] active:translate-y-[2px] active:shadow-none font-display text-sm font-extrabold text-[#131C33] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {tab === 'signup' ? (
                    <UserPlus className="w-4 h-4 shrink-0" />
                  ) : (
                    <LogIn className="w-4 h-4 shrink-0" />
                  )}
                  <span>{tab === 'signup' ? t.authCreateBtn : t.authLoginBtn}</span>
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                <div className="h-[2px] flex-1 bg-slate-200" />
                <span>{t.authOrDivider}</span>
                <div className="h-[2px] flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[46px] px-4 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none text-xs font-extrabold text-[#131C33] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
                  />
                </svg>
                <span>{t.authGoogleBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
