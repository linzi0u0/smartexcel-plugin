import { useCallback, useState } from 'react';
import { safeSendRuntimeMessage } from './extension-runtime';
import { activationErrorText, authErrorText, type Lang } from './i18n';
import type { AccountState, ActivateResult, AuthResult } from './activation';

/**
 * Activation-code form state shared by the popup and the in-page prompt.
 * Redeems the code to the signed-in account via the background worker.
 */
export function useActivationForm(
  lang: Lang,
  onActivated?: (state: AccountState, alreadyActivated: boolean) => void,
) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = useCallback(async () => {
    if (busy) return;
    if (!code.trim()) {
      setError(activationErrorText('bad_request', lang));
      return;
    }
    setBusy(true);
    setError('');
    const result = await safeSendRuntimeMessage<ActivateResult>({
      type: 'ACTIVATE',
      payload: { code },
    });
    setBusy(false);
    if (result?.ok) {
      setCode('');
      onActivated?.(result.state, result.alreadyActivated === true);
      return;
    }
    setError(activationErrorText(result ? result.error : 'network_error', lang));
  }, [busy, code, lang, onActivated]);

  const updateCode = useCallback((value: string) => {
    setCode(value);
    setError('');
  }, []);

  return { code, setCode: updateCode, busy, error, submit };
}

/**
 * Email + password Sign in / Sign up form state shared by popup and in-page prompt.
 */
export function useAuthForm(
  lang: Lang,
  onSuccess?: (state: AccountState, transferredFromDevice: boolean) => void,
) {
  const [mode, setModeState] = useState<'signin' | 'signup'>('signin');
  const [email, setEmailState] = useState('');
  const [password, setPasswordState] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const setMode = useCallback((next: 'signin' | 'signup') => {
    setModeState(next);
    setError('');
  }, []);

  const setEmail = useCallback((value: string) => {
    setEmailState(value);
    setError('');
  }, []);

  const setPassword = useCallback((value: string) => {
    setPasswordState(value);
    setError('');
  }, []);

  const submit = useCallback(async () => {
    if (busy) return;
    const trimmed = email.trim();
    if (!trimmed || !password) {
      setError(authErrorText('invalid_request', lang));
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError(authErrorText('weak_password', lang));
      return;
    }
    setBusy(true);
    setError('');
    const result = await safeSendRuntimeMessage<AuthResult>({
      type: mode === 'signup' ? 'SIGN_UP' : 'SIGN_IN',
      payload: { email: trimmed, password },
    });
    setBusy(false);
    if (result?.ok) {
      setPasswordState('');
      onSuccess?.(result.state, result.transferredFromDevice === true);
      return;
    }
    setError(authErrorText(result ? result.error : 'network_error', lang));
  }, [busy, email, lang, mode, onSuccess, password]);

  const openGoogleLogin = useCallback(() => {
    void safeSendRuntimeMessage({ type: 'OPEN_GOOGLE_LOGIN', payload: { lang } });
  }, [lang]);

  return {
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
  };
}
