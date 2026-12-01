import type { CSSProperties, RefObject } from 'react';
import { t, type Lang } from '@/utils/i18n';
import { theme } from '@/utils/theme';
import { useAuthForm } from '@/utils/use-activation';
import type { AccountState } from '@/utils/activation';

/**
 * Email + password Sign in / Sign up form shared by the popup and the in-page
 * Shadow DOM prompt. Inline styles keep it consistent in both contexts.
 */
export function AuthForm({
  lang,
  emailInputRef,
  notice,
  onSuccess,
}: {
  lang: Lang;
  emailInputRef?: RefObject<HTMLInputElement | null>;
  notice?: string;
  onSuccess: (state: AccountState, transferredFromDevice: boolean) => void;
}) {
  const {
    mode,
    setMode,
    email,
    setEmail,
    password,
    setPassword,
    busy,
    error,
    submit,
    openGoogleLogin,
  } = useAuthForm(lang, onSuccess);

  const tabStyle = (active: boolean): CSSProperties => ({
    flex: 1,
    height: '30px',
    border: 'none',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 500,
    fontFamily: theme.fontSans,
    cursor: 'pointer',
    background: active ? theme.surface : 'transparent',
    color: active ? theme.ink : theme.muted,
    boxShadow: active ? '0 1px 2px rgba(31,30,27,0.08)' : 'none',
  });

  const inputStyle = (hasError: boolean): CSSProperties => ({
    width: '100%',
    height: '36px',
    boxSizing: 'border-box',
    borderRadius: '10px',
    border: `1px solid ${hasError ? theme.danger : theme.lineStrong}`,
    background: theme.paper,
    padding: '0 12px',
    fontSize: '13px',
    color: theme.ink,
    fontFamily: theme.fontSans,
    outline: 'none',
  });

  const message = error || notice;

  return (
    <div style={{ fontFamily: theme.fontSans, color: theme.text }} data-testid="auth-form">
      <div
        style={{
          fontFamily: theme.fontSerif,
          fontSize: '16px',
          fontWeight: 500,
          color: theme.ink,
          lineHeight: 1.3,
        }}
      >
        {mode === 'signup' ? t('signUpTitle', lang) : t('loginTitle', lang)}
      </div>
      <p style={{ margin: '4px 0 12px', fontSize: '12px', lineHeight: 1.5, color: theme.muted }}>
        {mode === 'signup' ? t('signUpIntro', lang) : t('loginIntro', lang)}
      </p>

      <div
        role="tablist"
        style={{
          display: 'flex',
          gap: '4px',
          padding: '3px',
          marginBottom: '12px',
          borderRadius: '10px',
          background: theme.subtle,
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => setMode('signin')}
          style={tabStyle(mode === 'signin')}
        >
          {t('tabSignIn', lang)}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => setMode('signup')}
          style={tabStyle(mode === 'signup')}
        >
          {t('tabSignUp', lang)}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
      >
        <input
          ref={emailInputRef}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('emailPlaceholder', lang)}
          autoComplete="email"
          style={inputStyle(Boolean(error))}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={
            mode === 'signup' ? t('passwordPlaceholder', lang) : t('passwordSignInPlaceholder', lang)
          }
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          style={inputStyle(Boolean(error))}
        />
        <button
          type="submit"
          disabled={busy}
          style={{
            height: '36px',
            borderRadius: '10px',
            border: 'none',
            background: busy ? theme.faint : theme.accent,
            color: '#fff',
            fontSize: '13px',
            fontWeight: 500,
            fontFamily: theme.fontSans,
            cursor: busy ? 'default' : 'pointer',
            marginTop: '2px',
          }}
        >
          {busy
            ? mode === 'signup'
              ? t('signingUp', lang)
              : t('signingIn', lang)
            : mode === 'signup'
              ? t('signUpButton', lang)
              : t('signInButton', lang)}
        </button>
      </form>

      {message && (
        <p
          role="alert"
          style={{
            margin: '8px 0 0',
            fontSize: '12px',
            lineHeight: 1.5,
            color: error ? theme.danger : theme.accent,
          }}
        >
          {message}
        </p>
      )}

      <div
        style={{
          marginTop: '12px',
          paddingTop: '10px',
          borderTop: `1px solid ${theme.line}`,
          textAlign: 'center',
        }}
      >
        <button
          type="button"
          onClick={openGoogleLogin}
          style={{
            border: 'none',
            background: 'transparent',
            color: theme.muted,
            fontSize: '11px',
            fontFamily: theme.fontSans,
            cursor: 'pointer',
            textDecoration: 'underline',
            padding: 0,
          }}
        >
          {t('googleSignIn', lang)}
        </button>
      </div>
    </div>
  );
}
