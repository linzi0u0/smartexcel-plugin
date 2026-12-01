/**
 * Account auth, free-export gating, code redemption, and in-extension XorPay QR
 * payment (background only).
 *
 * Every export requires a signed-in smarterexcel.com account:
 * - Free accounts get 5 free exports (counted server-side per account).
 * - Paid (¥9.9 one-time / activation code / admin grant) and pro/max members
 *   get permanent unlimited exports on every device.
 * - Offline: cached paid/member accounts keep working; free accounts cannot
 *   export offline.
 * - 0.2.x paid/activated devices transfer their activation to the first
 *   account that signs in from that device.
 */

export const SMARTEXCEL_URL =
  import.meta.env.WXT_SMARTEXCEL_URL ||
  (import.meta.env.DEV ? 'http://localhost:42100' : 'https://smarterexcel.com');

const SIGN_IN_URL = `${SMARTEXCEL_URL}/api/plugin/auth/sign-in`;
const SIGN_UP_URL = `${SMARTEXCEL_URL}/api/plugin/auth/sign-up`;
const SIGN_OUT_URL = `${SMARTEXCEL_URL}/api/plugin/auth/sign-out`;
const ACCOUNT_STATUS_URL = `${SMARTEXCEL_URL}/api/plugin/account/status`;
const CONSUME_EXPORT_URL = `${SMARTEXCEL_URL}/api/plugin/account/consume-export`;
const REDEEM_CODE_URL = `${SMARTEXCEL_URL}/api/plugin/account/redeem-code`;
const PAYMENT_QR_URL = `${SMARTEXCEL_URL}/api/plugin/payment/xorpay/create`;
const PAYMENT_WAIT_URL = `${SMARTEXCEL_URL}/api/plugin/payment/wait`;

/** The server holds a wait ~25 s; give up on a request after this long. */
const PAYMENT_WAIT_TIMEOUT_MS = 40 * 1000;
/** Re-check a licensed account at most once a day; free accounts every minute. */
const UNLIMITED_RECHECK_MS = 24 * 60 * 60 * 1000;
const FREE_RECHECK_MS = 60 * 1000;

export const FREE_EXPORT_LIMIT = 5;

const KEY_DEVICE_ID = 'se_device_id';
const KEY_AUTH_TOKEN = 'se_auth_token';
const KEY_USER_EMAIL = 'se_user_email';
const KEY_USER_NAME = 'se_user_name';
const KEY_LICENSED = 'se_licensed';
const KEY_MEMBER = 'se_member';
const KEY_PLAN = 'se_plan';
const KEY_FREE_REMAINING = 'se_free_remaining';
const KEY_FREE_LIMIT = 'se_free_limit';
const KEY_LICENSED_AT = 'se_licensed_at';
const KEY_LICENSE_SOURCE = 'se_license_source';
const KEY_CHECKED_AT = 'se_status_checked_at';

export const ACCOUNT_STORAGE_KEYS = [
  KEY_AUTH_TOKEN,
  KEY_USER_EMAIL,
  KEY_USER_NAME,
  KEY_LICENSED,
  KEY_MEMBER,
  KEY_PLAN,
  KEY_FREE_REMAINING,
  KEY_FREE_LIMIT,
  KEY_LICENSED_AT,
  KEY_LICENSE_SOURCE,
] as const;

export type AuthError =
  | 'invalid_request'
  | 'invalid_email'
  | 'weak_password'
  | 'invalid_credentials'
  | 'user_already_exists'
  | 'email_not_verified'
  | 'account_banned'
  | 'rate_limited'
  | 'network_error'
  | 'server_error';

export type ActivationError =
  | 'invalid_code'
  | 'code_revoked'
  | 'code_used_by_other_device'
  | 'bad_request'
  | 'unauthorized'
  | 'rate_limited'
  | 'network_error'
  | 'server_error';

export type AccountState = {
  deviceId: string;
  loggedIn: boolean;
  email: string;
  name: string;
  licensed: boolean;
  member: boolean;
  plan: string;
  unlimited: boolean;
  freeRemaining: number;
  freeLimit: number;
  licensedAt: string;
  licenseSource: string;
};

export type AuthResult =
  | { ok: true; state: AccountState; transferredFromDevice: boolean }
  | { ok: false; error: AuthError };

export type ActivateResult =
  | { ok: true; state: AccountState; alreadyActivated: boolean }
  | { ok: false; error: ActivationError };

export type ConsumeExportResult = {
  allowed: boolean;
  reason?: 'not_logged_in' | 'free_limit_reached' | 'network_error';
  unlimited?: boolean;
  freeRemaining?: number;
  offline?: boolean;
};

const CONTRACT_AUTH_ERRORS = new Set<AuthError>([
  'invalid_request',
  'invalid_email',
  'weak_password',
  'invalid_credentials',
  'user_already_exists',
  'email_not_verified',
  'account_banned',
  'rate_limited',
]);

const CONTRACT_ACTIVATION_ERRORS = new Set<ActivationError>([
  'invalid_code',
  'code_revoked',
  'code_used_by_other_device',
  'bad_request',
  'unauthorized',
]);

let deviceIdPromise: Promise<string> | null = null;
let statusCheck: Promise<void> | null = null;

/**
 * The device ID: created once, kept in storage.local and mirrored to
 * storage.sync so a reinstall on the same browser profile keeps it.
 * Used for 0.2.x → 0.3.0 device activation transfer and order metadata.
 */
export function getDeviceId(): Promise<string> {
  deviceIdPromise ??= loadOrCreateDeviceId().catch((error) => {
    deviceIdPromise = null;
    throw error;
  });
  return deviceIdPromise;
}

async function readSyncDeviceId(): Promise<string> {
  try {
    const synced = await browser.storage.sync.get(KEY_DEVICE_ID);
    return typeof synced[KEY_DEVICE_ID] === 'string' ? synced[KEY_DEVICE_ID] : '';
  } catch {
    return '';
  }
}

async function writeSyncDeviceId(deviceId: string) {
  try {
    await browser.storage.sync.set({ [KEY_DEVICE_ID]: deviceId });
  } catch (error) {
    console.warn('mirror device id to storage.sync failed:', error);
  }
}

async function loadOrCreateDeviceId(): Promise<string> {
  const local = await browser.storage.local.get(KEY_DEVICE_ID);
  const localId = typeof local[KEY_DEVICE_ID] === 'string' ? local[KEY_DEVICE_ID] : '';
  if (localId) {
    if (!(await readSyncDeviceId())) {
      await writeSyncDeviceId(localId);
    }
    return localId;
  }

  const deviceId = (await readSyncDeviceId()) || crypto.randomUUID();
  await browser.storage.local.set({ [KEY_DEVICE_ID]: deviceId });
  await writeSyncDeviceId(deviceId);
  return deviceId;
}

async function getAuthToken(): Promise<string> {
  const stored = await browser.storage.local.get(KEY_AUTH_TOKEN);
  return typeof stored[KEY_AUTH_TOKEN] === 'string' ? stored[KEY_AUTH_TOKEN] : '';
}

export async function getAccountState(): Promise<AccountState> {
  const deviceId = await getDeviceId();
  const stored = await browser.storage.local.get([...ACCOUNT_STORAGE_KEYS]);
  const token = typeof stored[KEY_AUTH_TOKEN] === 'string' ? stored[KEY_AUTH_TOKEN] : '';
  const loggedIn = Boolean(token);
  const licensed = loggedIn && stored[KEY_LICENSED] === true;
  const member = loggedIn && stored[KEY_MEMBER] === true;
  const freeLimit = Number(stored[KEY_FREE_LIMIT] ?? FREE_EXPORT_LIMIT) || FREE_EXPORT_LIMIT;
  const freeRemaining = loggedIn
    ? Math.max(0, Number(stored[KEY_FREE_REMAINING] ?? freeLimit))
    : 0;
  return {
    deviceId,
    loggedIn,
    email: loggedIn ? String(stored[KEY_USER_EMAIL] ?? '') : '',
    name: loggedIn ? String(stored[KEY_USER_NAME] ?? '') : '',
    licensed,
    member,
    plan: loggedIn ? String(stored[KEY_PLAN] ?? 'free') : 'free',
    unlimited: licensed || member,
    freeRemaining,
    freeLimit,
    licensedAt: loggedIn ? String(stored[KEY_LICENSED_AT] ?? '') : '',
    licenseSource: loggedIn ? String(stored[KEY_LICENSE_SOURCE] ?? '') : '',
  };
}

async function saveAuthAndAccess(input: {
  token?: string;
  user?: { email?: string | null; name?: string | null };
  access: {
    licensed?: boolean;
    member?: boolean;
    plan?: string;
    freeRemaining?: number;
    freeLimit?: number;
    licensedAt?: string | null;
    licenseSource?: string | null;
  };
}) {
  const update: Record<string, unknown> = {
    [KEY_LICENSED]: Boolean(input.access.licensed),
    [KEY_MEMBER]: Boolean(input.access.member),
    [KEY_PLAN]: String(input.access.plan ?? 'free'),
    [KEY_FREE_REMAINING]: Math.max(0, Number(input.access.freeRemaining ?? 0)),
    [KEY_FREE_LIMIT]: Number(input.access.freeLimit ?? FREE_EXPORT_LIMIT) || FREE_EXPORT_LIMIT,
    [KEY_LICENSED_AT]: input.access.licensedAt ? String(input.access.licensedAt) : '',
    [KEY_LICENSE_SOURCE]: input.access.licenseSource ? String(input.access.licenseSource) : '',
    [KEY_CHECKED_AT]: Date.now(),
  };
  if (input.token !== undefined) {
    update[KEY_AUTH_TOKEN] = input.token;
  }
  if (input.user) {
    update[KEY_USER_EMAIL] = String(input.user.email ?? '');
    update[KEY_USER_NAME] = String(input.user.name ?? '');
  }
  await browser.storage.local.set(update);
}

export async function clearAuthState() {
  await browser.storage.local.remove([...ACCOUNT_STORAGE_KEYS, KEY_CHECKED_AT]);
}

function detectBrowserName(): string {
  if (import.meta.env.BROWSER) {
    return import.meta.env.BROWSER;
  }
  return /Edg\//.test(navigator.userAgent) ? 'edge' : 'chrome';
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, '');
}

async function postJson(
  url: string,
  body: unknown,
  options?: { token?: string; signal?: AbortSignal },
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: options?.signal,
  });
  let data: any = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON body; handled by status code.
  }
  return {
    status: response.status,
    ok: response.ok,
    data,
    retryAfter: Number(response.headers.get('Retry-After')) || 0,
  };
}

function mapAuthError(status: number, data: any): AuthError {
  if (status === 429) return 'rate_limited';
  const err = data?.error as AuthError | undefined;
  if (err && CONTRACT_AUTH_ERRORS.has(err)) return err;
  return status >= 500 ? 'server_error' : 'invalid_request';
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    return { ok: false, error: 'invalid_request' };
  }
  const deviceId = await getDeviceId();
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(SIGN_IN_URL, {
      email: trimmedEmail,
      password,
      deviceId,
      browser: detectBrowserName(),
      version: browser.runtime.getManifest().version,
    });
  } catch (error) {
    console.error('sign-in request failed:', error);
    return { ok: false, error: 'network_error' };
  }

  if (result.ok && result.data?.ok && typeof result.data.token === 'string') {
    await saveAuthAndAccess({
      token: result.data.token,
      user: result.data.user,
      access: result.data.access ?? {},
    });
    return {
      ok: true,
      state: await getAccountState(),
      transferredFromDevice: result.data.transferredFromDevice === true,
    };
  }
  return { ok: false, error: mapAuthError(result.status, result.data) };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name?: string,
): Promise<AuthResult> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) return { ok: false, error: 'invalid_email' };
  if (password.length < 8) return { ok: false, error: 'weak_password' };

  const deviceId = await getDeviceId();
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(SIGN_UP_URL, {
      email: trimmedEmail,
      password,
      name: name?.trim() || undefined,
      deviceId,
      browser: detectBrowserName(),
      version: browser.runtime.getManifest().version,
    });
  } catch (error) {
    console.error('sign-up request failed:', error);
    return { ok: false, error: 'network_error' };
  }

  if (result.ok && result.data?.ok && typeof result.data.token === 'string') {
    await saveAuthAndAccess({
      token: result.data.token,
      user: result.data.user,
      access: result.data.access ?? {},
    });
    return {
      ok: true,
      state: await getAccountState(),
      transferredFromDevice: result.data.transferredFromDevice === true,
    };
  }
  return { ok: false, error: mapAuthError(result.status, result.data) };
}

/**
 * Verifies a token obtained via the smarterexcel.com Google login bridge
 * against `/api/plugin/account/status` before saving it locally.
 */
export async function completeExternalLogin(token: string): Promise<AuthResult> {
  const clean = token.trim();
  if (!clean) return { ok: false, error: 'invalid_request' };
  const deviceId = await getDeviceId();
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(ACCOUNT_STATUS_URL, { deviceId }, { token: clean });
  } catch {
    return { ok: false, error: 'network_error' };
  }
  if (result.ok && result.data?.ok && result.data.loggedIn) {
    await saveAuthAndAccess({
      token: clean,
      user: result.data.user,
      access: result.data,
    });
    return {
      ok: true,
      state: await getAccountState(),
      transferredFromDevice: result.data.transferredFromDevice === true,
    };
  }
  return { ok: false, error: 'invalid_credentials' };
}

export async function signOutAccount(): Promise<AccountState> {
  const token = await getAuthToken();
  await clearAuthState();
  if (token) {
    try {
      await postJson(SIGN_OUT_URL, {}, { token });
    } catch {
      // Best-effort server revoke; local state is already cleared.
    }
  }
  return getAccountState();
}

/**
 * Ask the server for this account's current status. Network/5xx errors keep
 * the cached state; 401 clears the session.
 */
export async function checkStatusNow(): Promise<void> {
  const token = await getAuthToken();
  if (!token) return;
  const deviceId = await getDeviceId();
  try {
    const result = await postJson(
      ACCOUNT_STATUS_URL,
      {
        deviceId,
        browser: detectBrowserName(),
        version: browser.runtime.getManifest().version,
      },
      { token },
    );
    if (result.status === 401) {
      await clearAuthState();
      return;
    }
    if (!result.ok || !result.data?.ok) {
      return;
    }
    await saveAuthAndAccess({
      user: result.data.user,
      access: result.data,
    });
  } catch (error) {
    console.warn('account status check failed, keeping cached state:', error);
  }
}

export async function refreshStatusIfStale(): Promise<void> {
  if (statusCheck) return statusCheck;
  const token = await getAuthToken();
  if (!token) return;

  const stored = await browser.storage.local.get([KEY_LICENSED, KEY_MEMBER, KEY_CHECKED_AT]);
  const checkedAt = Number(stored[KEY_CHECKED_AT] ?? 0);
  const unlimited = stored[KEY_LICENSED] === true || stored[KEY_MEMBER] === true;
  const maxAge = unlimited ? UNLIMITED_RECHECK_MS : FREE_RECHECK_MS;
  if (Date.now() - checkedAt < maxAge) return;

  statusCheck = checkStatusNow().finally(() => {
    statusCheck = null;
  });
  return statusCheck;
}

/**
 * Server-side export gate. Every export calls this first:
 * - Not signed in → `not_logged_in`
 * - Online → asks `/api/plugin/account/consume-export` (server consumes 1 free
 *   export for non-paid accounts, 0 for paid/member accounts).
 * - Offline / 5xx → cached paid/member accounts still export; free accounts
 *   are refused with `network_error`.
 */
export async function consumeExportOnServer(): Promise<ConsumeExportResult> {
  const token = await getAuthToken();
  if (!token) {
    return { allowed: false, reason: 'not_logged_in' };
  }
  const cached = await getAccountState();

  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(CONSUME_EXPORT_URL, { amount: 1 }, { token });
  } catch {
    if (cached.unlimited) {
      return { allowed: true, unlimited: true, offline: true };
    }
    return { allowed: false, reason: 'network_error' };
  }

  if (result.status === 401) {
    await clearAuthState();
    return { allowed: false, reason: 'not_logged_in' };
  }

  if (!result.ok || !result.data?.ok) {
    if (cached.unlimited) {
      return { allowed: true, unlimited: true, offline: true };
    }
    return { allowed: false, reason: 'network_error' };
  }

  await saveAuthAndAccess({
    access: {
      licensed: result.data.licensed,
      member: result.data.member,
      plan: result.data.plan,
      freeRemaining: result.data.freeRemaining,
      freeLimit: result.data.freeLimit,
      licensedAt: cached.licensedAt || null,
      licenseSource: cached.licenseSource || null,
    },
  });

  if (result.data.allowed === true) {
    return {
      allowed: true,
      unlimited: Boolean(result.data.unlimited),
      freeRemaining: Number(result.data.freeRemaining ?? 0),
    };
  }
  return {
    allowed: false,
    reason: 'free_limit_reached',
    unlimited: false,
    freeRemaining: 0,
  };
}

export async function redeemActivationCode(rawCode: string): Promise<ActivateResult> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: 'bad_request' };
  const token = await getAuthToken();
  if (!token) return { ok: false, error: 'unauthorized' };

  const deviceId = await getDeviceId();
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(
      REDEEM_CODE_URL,
      {
        code,
        deviceId,
        browser: detectBrowserName(),
        version: browser.runtime.getManifest().version,
      },
      { token },
    );
  } catch (error) {
    console.error('redeem code request failed:', error);
    return { ok: false, error: 'network_error' };
  }

  if (result.status === 401) {
    await clearAuthState();
    return { ok: false, error: 'unauthorized' };
  }

  if (result.ok && result.data?.activated === true) {
    const alreadyActivated = result.data.alreadyActivated === true;
    await saveAuthAndAccess({
      access: result.data.access ?? {
        licensed: true,
        licensedAt: result.data.activatedAt ?? new Date().toISOString(),
        licenseSource: 'code',
      },
    });
    return { ok: true, state: await getAccountState(), alreadyActivated };
  }

  if (result.status === 429) return { ok: false, error: 'rate_limited' };
  const error = result.data?.error as ActivationError | undefined;
  if (error && CONTRACT_ACTIVATION_ERRORS.has(error)) {
    return { ok: false, error };
  }
  return { ok: false, error: result.status >= 500 ? 'server_error' : 'bad_request' };
}

/** XorPay QR channel: `native` = WeChat Pay, `alipay` = Alipay. */
export type PaymentPayType = 'native' | 'alipay';

export type PaymentQrOrder = {
  orderId: string;
  qrContent: string;
  amount: string;
  payType: PaymentPayType;
  expiresAt: string;
};

export type PaymentQrError = 'unauthorized' | 'rate_limited' | 'network_error' | 'server_error';

export type PaymentQrResult =
  | { ok: true; order: PaymentQrOrder }
  | { ok: false; error: PaymentQrError };

/**
 * "Buy": creates a XorPay QR order (¥9.9) bound to the signed-in account.
 */
export async function createPaymentQr(payType: PaymentPayType): Promise<PaymentQrResult> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: 'unauthorized' };
  const deviceId = await getDeviceId();
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(PAYMENT_QR_URL, { deviceId, payType }, { token });
  } catch (error) {
    console.error('payment QR request failed:', error);
    return { ok: false, error: 'network_error' };
  }
  if (result.status === 401) {
    await clearAuthState();
    return { ok: false, error: 'unauthorized' };
  }
  const data = result.data;
  if (
    result.ok &&
    typeof data?.orderId === 'string' &&
    typeof data.qrContent === 'string' &&
    data.qrContent &&
    typeof data.expiresAt === 'string'
  ) {
    return {
      ok: true,
      order: {
        orderId: data.orderId,
        qrContent: data.qrContent,
        amount: String(data.amount ?? ''),
        payType: data.payType === 'alipay' ? 'alipay' : 'native',
        expiresAt: data.expiresAt,
      },
    };
  }
  if (result.status === 429) return { ok: false, error: 'rate_limited' };
  return { ok: false, error: 'server_error' };
}

type PaymentWaitAnswer =
  | { status: 'activated' }
  | { status: 'pending' }
  | { status: 'expired' }
  | { status: 'error'; retryAfter: number };

async function waitForPaymentOnce(orderId: string, signal: AbortSignal): Promise<PaymentWaitAnswer> {
  const token = await getAuthToken();
  if (!token) return { status: 'expired' };
  const deviceId = await getDeviceId();
  const timeout = new AbortController();
  const abort = () => timeout.abort();
  signal.addEventListener('abort', abort);
  const timer = setTimeout(abort, PAYMENT_WAIT_TIMEOUT_MS);
  let result: Awaited<ReturnType<typeof postJson>>;
  try {
    result = await postJson(
      PAYMENT_WAIT_URL,
      { deviceId, orderId },
      { token, signal: timeout.signal },
    );
  } catch {
    return { status: 'error', retryAfter: 0 };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
  if (result.status === 401) {
    await clearAuthState();
    return { status: 'expired' };
  }
  if (result.ok && result.data?.activated === true) {
    await browser.storage.local.set({
      [KEY_LICENSED]: true,
      [KEY_LICENSED_AT]: String(result.data.activatedAt ?? new Date().toISOString()),
      [KEY_LICENSE_SOURCE]: 'xorpay',
      [KEY_CHECKED_AT]: Date.now(),
    });
    return { status: 'activated' };
  }
  if (result.ok && result.data?.activated === false) {
    return { status: result.data.expired === true ? 'expired' : 'pending' };
  }
  if (result.status === 404 && result.data?.error === 'order_not_found') {
    return { status: 'expired' };
  }
  return { status: 'error', retryAfter: result.status === 429 ? result.retryAfter : 0 };
}

const PAYMENT_WAIT_BACKOFF_MS = [2000, 5000, 10000];
const PAYMENT_WAIT_MIN_GAP_MS = 2000;

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, Math.max(0, ms));
    signal.addEventListener('abort', done);
  });
}

export async function waitForPayment(
  orderId: string,
  signal: AbortSignal,
): Promise<'paid' | 'expired' | 'stopped'> {
  let failures = 0;
  while (!signal.aborted) {
    const started = Date.now();
    const answer = await waitForPaymentOnce(orderId, signal);
    if (signal.aborted) break;
    if (answer.status === 'activated') return 'paid';
    if (answer.status === 'expired') return 'expired';
    if (answer.status === 'pending') {
      failures = 0;
      await sleep(PAYMENT_WAIT_MIN_GAP_MS - (Date.now() - started), signal);
      continue;
    }
    const backoff = PAYMENT_WAIT_BACKOFF_MS[Math.min(failures, PAYMENT_WAIT_BACKOFF_MS.length - 1)];
    failures += 1;
    await sleep(Math.min(Math.max(backoff, answer.retryAfter * 1000), 60 * 1000), signal);
  }
  return 'stopped';
}
