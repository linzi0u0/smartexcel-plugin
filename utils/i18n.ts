import type { ActivationError, AuthError } from './activation';

export type Lang = 'zh' | 'en';

export const SUPPORTED_LANGS: Lang[] = ['zh', 'en'];

export const LANG_LABELS: Record<Lang, string> = {
  zh: '中文',
  en: 'English',
};

// Source-of-truth dict (zh). All keys must appear in en too.
const zh = {
  // Popup header
  appSubtitle: '网页表格智能导出',
  settings: '设置',
  back: '返回',

  // Auth
  loginTitle: '登录 SmartExcel',
  signUpTitle: '注册 SmartExcel 账号',
  loginIntro: '登录后每个账号可免费导出 5 次，付费 ¥9.9 永久无限导出。',
  signUpIntro: '注册即享 5 次免费导出，升级永久版后所有设备通用。',
  tabSignIn: '登录',
  tabSignUp: '注册',
  emailPlaceholder: '邮箱地址',
  passwordPlaceholder: '密码（至少 8 位）',
  passwordSignInPlaceholder: '密码',
  signInButton: '登录',
  signingIn: '正在登录…',
  signUpButton: '注册并登录',
  signingUp: '正在注册…',
  googleSignIn: '前往 smarterexcel.com 使用 Google 登录',
  signOut: '退出登录',
  signingOut: '正在退出…',
  notSignedIn: '未登录',
  deviceTransferredNotice: '已将本设备之前的永久激活自动迁移到当前账号。',
  authErrInvalidRequest: '请输入邮箱和密码',
  authErrInvalidEmail: '请输入有效的邮箱地址',
  authErrWeakPassword: '密码长度至少需要 8 位',
  authErrInvalidCredentials: '邮箱或密码错误，请重试',
  authErrUserExists: '该邮箱已注册，请直接登录',
  authErrEmailNotVerified: '该账号邮箱尚未验证，请先前往 smarterexcel.com 完成验证',
  authErrAccountBanned: '该账号已被停用，请联系客服',
  authErrRateLimited: '尝试次数过多，请稍后再试',
  authErrNetwork: '无法连接服务器，请检查网络后重试',
  authErrServer: '登录服务暂时不可用，请稍后再试',

  // Account & Quota status
  accountSection: '账号与授权',
  accountEmailLabel: '当前账号',
  planPermanent: '永久版',
  planMember: '{plan} 会员',
  planFree: '免费版',
  permanentSummary: '永久版 · 无限导出',
  memberSummary: '{plan} 会员 · 无限导出',
  freeExportsLeft: '剩余免费导出 {n} / {limit} 次',
  freeExportsUsedUp: '免费导出次数已用完（0 / {limit}）',
  upgradeButton: '升级 ¥9.9',
  upgradeTitle: '升级永久版',
  upgradeIntro: '当前账号的 5 次免费导出已用完。一次付费 ¥9.9，当前账号在所有设备永久无限导出。',
  exportBlockedLoginHint: '请先在上方登录账号后再导出。',
  exportBlockedUpgradeHint: '免费导出次数已用完，请扫码升级永久版或输入激活码。',
  exportOfflineFreeHint: '当前处于离线状态，免费账号需要联网后才能导出。',

  // Activation & Payment
  statusActivated: '永久版',
  statusNotActivated: '免费版',
  activationTitle: '输入激活码',
  activationIntro: '输入激活码，即可为当前账号解锁永久无限导出。',
  activationRequired: '导出前请先登录或升级',
  activationCodePlaceholder: '输入激活码',
  activateButton: '激活',
  activating: '正在激活…',
  activationSuccess: '当前账号已升级永久版，可以无限导出了',
  alreadyActivated: '当前账号已是永久版，该激活码未被使用。',
  buyActivation: '扫码购买 ¥9.9',
  noCodeYet: '还没有激活码？',
  haveCode: '已有激活码？',
  enterCode: '输入激活码',
  payTitle: '扫码支付 ¥9.9',
  payOneTime: '一次付费，当前账号永久无限使用',
  payWechat: '微信支付',
  payAlipay: '支付宝',
  payScanWechat: '请用微信扫一扫',
  payScanAlipay: '请用支付宝扫一扫',
  payLoading: '正在生成二维码…',
  payWaiting: '支付完成后自动为当前账号开通永久版',
  payPaid: '支付成功，正在开通永久版…',
  payRetry: '重试',
  payQrAlt: '付款二维码',
  payErrUnauthorized: '登录状态已失效，请重新登录',
  payErrNetwork: '无法连接支付服务器，请检查网络后重试',
  payErrServer: '暂时无法创建订单，请稍后重试',
  payErrRateLimited: '操作太频繁，请稍后再试',
  payErrExpired: '二维码已过期，点击重试获取新二维码',
  deviceIdLabel: '设备 ID',
  copy: '复制',
  copied: '已复制',
  close: '关闭',
  activationErrInvalidCode: '激活码无效，请检查后重试',
  activationErrCodeRevoked: '该激活码已被停用，请联系客服',
  activationErrCodeUsedByOtherDevice: '该激活码已被使用，每个激活码仅可使用一次',
  activationErrBadRequest: '请输入完整的激活码',
  activationErrUnauthorized: '请先登录账号后再使用激活码',
  activationErrRateLimited: '尝试次数过多，请稍后再试',
  activationErrNetwork: '无法连接激活服务器，请检查网络后重试',
  activationErrServer: '激活服务暂时不可用，请稍后再试',

  // No tables state
  noTablesFound: '当前页面未检测到表格',
  hoverHint: '鼠标悬停在表格上即可显示导出按钮',

  // Tables list
  tablesDetected: '检测到 {n} 个表格',
  selectedTables: '已选择 {n} 个',
  selectAll: '全选',
  deselectAll: '取消全选',
  exportAll: '全部导出',
  exportSelected: '导出选中',
  confirmExportAll: '当前识别到 {count} 个表格，本次将全部导出，确定继续吗？',

  // Table card
  selectTable: '选择表格：{title}',
  exportExcel: '导出 Excel',
  csvLabel: 'CSV',

  // Footer
  openWebsite: '打开 SmartExcel 网站 →',

  // Settings panel
  language: '语言',
  languageRegionHint: '默认根据浏览器地区自动显示语言，也可以在这里手动切换。',
  pageDisplay: '页面显示',
  showTableIcon: '在网页上显示表格图标',
  showTableIconHint: '关闭后不再显示悬停导出按钮，右键菜单和弹窗导出仍可使用。',

  // TableOverlay — button / menu labels
  exportTableTitle: 'SmartExcel - 导出表格',
  rowsCols: '{r} 行 × {c} 列',
  hasRowNumbers: '🔢 检测到序号列',
  addRowNumbers: '🔢 添加序号列',
  exportAsExcel: '导出为 Excel',
  exportAsCsv: '导出为 CSV',
  copyToClipboard: '复制到剪贴板',
  sendToSmartExcel: '发送到 SmartExcel',
  aiProcess: 'AI 处理',

  // TableOverlay — toast messages
  exportedAs: '已导出为 {fmt}',
  exportingPleaseWait: '请稍等，正在导出…',
  exportFailed: '导出失败，请重试',
  copiedToClipboard: '已复制到剪贴板',
  copyFailed: '复制失败，请重试',
} as const;

export type TranslationKey = keyof typeof zh;

// en must satisfy the same keys
const en: Record<TranslationKey, string> = {
  appSubtitle: 'Smart Table Exporter',
  settings: 'Settings',
  back: 'Back',

  loginTitle: 'Sign in to SmartExcel',
  signUpTitle: 'Create a SmartExcel account',
  loginIntro: 'Every account gets 5 free exports. Pay ¥9.9 once for permanent unlimited exports.',
  signUpIntro: 'Start with 5 free exports. Upgrade once to unlock your account on every device.',
  tabSignIn: 'Sign in',
  tabSignUp: 'Sign up',
  emailPlaceholder: 'Email address',
  passwordPlaceholder: 'Password (min. 8 characters)',
  passwordSignInPlaceholder: 'Password',
  signInButton: 'Sign in',
  signingIn: 'Signing in…',
  signUpButton: 'Create account',
  signingUp: 'Creating…',
  googleSignIn: 'Open smarterexcel.com to sign in with Google',
  signOut: 'Sign out',
  signingOut: 'Signing out…',
  notSignedIn: 'Not signed in',
  deviceTransferredNotice: 'Your previous permanent activation on this device was transferred to this account.',
  authErrInvalidRequest: 'Please enter your email and password.',
  authErrInvalidEmail: 'Please enter a valid email address.',
  authErrWeakPassword: 'Password must be at least 8 characters.',
  authErrInvalidCredentials: 'Incorrect email or password. Please try again.',
  authErrUserExists: 'An account with this email already exists. Sign in instead.',
  authErrEmailNotVerified: 'Please verify your email on smarterexcel.com before signing in.',
  authErrAccountBanned: 'This account has been suspended. Please contact support.',
  authErrRateLimited: 'Too many attempts. Please wait a moment and try again.',
  authErrNetwork: 'Could not reach the server. Check your connection and try again.',
  authErrServer: 'Sign-in service is temporarily unavailable. Please try again later.',

  accountSection: 'Account & License',
  accountEmailLabel: 'Account',
  planPermanent: 'Permanent',
  planMember: '{plan} member',
  planFree: 'Free',
  permanentSummary: 'Permanent · Unlimited exports',
  memberSummary: '{plan} member · Unlimited exports',
  freeExportsLeft: '{n} / {limit} free exports left',
  freeExportsUsedUp: 'Free exports used up (0 / {limit})',
  upgradeButton: 'Upgrade ¥9.9',
  upgradeTitle: 'Upgrade to Permanent',
  upgradeIntro: 'You have used all 5 free exports on this account. Pay ¥9.9 once for unlimited exports on any device.',
  exportBlockedLoginHint: 'Please sign in above before exporting.',
  exportBlockedUpgradeHint: 'Free exports used up. Scan to pay ¥9.9 or enter an activation code.',
  exportOfflineFreeHint: 'Offline: free accounts need an internet connection to export.',

  statusActivated: 'Permanent',
  statusNotActivated: 'Free',
  activationTitle: 'Enter activation code',
  activationIntro: 'Redeem an activation code to unlock permanent unlimited exports for this account.',
  activationRequired: 'Sign in or upgrade to export',
  activationCodePlaceholder: 'Enter activation code',
  activateButton: 'Redeem',
  activating: 'Redeeming…',
  activationSuccess: 'Permanent license unlocked for this account.',
  alreadyActivated: 'This account already has a permanent license. The code was not used.',
  buyActivation: 'Pay ¥9.9 (QR)',
  noCodeYet: "Don't have a code?",
  haveCode: 'Already have a code?',
  enterCode: 'Enter code',
  payTitle: 'Scan to pay ¥9.9',
  payOneTime: 'One-time payment, permanent for this account',
  payWechat: 'WeChat Pay',
  payAlipay: 'Alipay',
  payScanWechat: 'Scan with WeChat',
  payScanAlipay: 'Scan with Alipay',
  payLoading: 'Creating QR code…',
  payWaiting: 'Your account unlocks as soon as you pay',
  payPaid: 'Paid. Unlocking your account…',
  payRetry: 'Try again',
  payQrAlt: 'Payment QR code',
  payErrUnauthorized: 'Your session expired. Please sign in again.',
  payErrNetwork: "Can't reach the payment server. Check your connection and try again.",
  payErrServer: "Couldn't create the order. Please try again in a moment.",
  payErrRateLimited: 'Too many attempts. Please wait a moment and try again.',
  payErrExpired: 'This QR code has expired. Try again for a new one.',
  deviceIdLabel: 'Device ID',
  copy: 'Copy',
  copied: 'Copied',
  close: 'Close',
  activationErrInvalidCode: 'This activation code is not valid. Check it and try again.',
  activationErrCodeRevoked: 'This activation code has been revoked. Please contact support.',
  activationErrCodeUsedByOtherDevice: 'This code has already been used.',
  activationErrBadRequest: 'Please enter a complete activation code.',
  activationErrUnauthorized: 'Please sign in before redeeming a code.',
  activationErrRateLimited: 'Too many attempts. Please wait a moment and try again.',
  activationErrNetwork: 'Could not reach the activation server. Check your connection and try again.',
  activationErrServer: 'The activation service is unavailable. Please try again later.',

  noTablesFound: 'No tables found on this page',
  hoverHint: 'Hover over a table to show the export button',

  tablesDetected: '{n} table(s) detected',
  selectedTables: '{n} selected',
  selectAll: 'Select all',
  deselectAll: 'Deselect all',
  exportAll: 'Export All',
  exportSelected: 'Export selected',
  confirmExportAll: '{count} tables detected. Export all of them now?',

  selectTable: 'Select table: {title}',
  exportExcel: 'Export Excel',
  csvLabel: 'CSV',

  openWebsite: 'Open SmartExcel website →',

  language: 'Language',
  languageRegionHint: 'The panel follows your browser region by default. You can override it here.',
  pageDisplay: 'On pages',
  showTableIcon: 'Show table icon on pages',
  showTableIconHint: 'When off, the hover export button is hidden. The right-click menu and popup export still work.',

  exportTableTitle: 'SmartExcel - Export Table',
  rowsCols: '{r} rows × {c} cols',
  hasRowNumbers: '🔢 Row numbers detected',
  addRowNumbers: '🔢 Add row numbers',
  exportAsExcel: 'Export as Excel',
  exportAsCsv: 'Export as CSV',
  copyToClipboard: 'Copy to Clipboard',
  sendToSmartExcel: 'Send to SmartExcel',
  aiProcess: 'AI Processing',

  exportedAs: 'Exported as {fmt}',
  exportingPleaseWait: 'Please wait, exporting...',
  exportFailed: 'Export failed, please retry',
  copiedToClipboard: 'Copied to clipboard',
  copyFailed: 'Copy failed, please retry',
};

const dict: Record<Lang, Record<TranslationKey, string>> = { zh, en };

const AUTH_ERROR_KEYS: Record<AuthError, TranslationKey> = {
  invalid_request: 'authErrInvalidRequest',
  invalid_email: 'authErrInvalidEmail',
  weak_password: 'authErrWeakPassword',
  invalid_credentials: 'authErrInvalidCredentials',
  user_already_exists: 'authErrUserExists',
  email_not_verified: 'authErrEmailNotVerified',
  account_banned: 'authErrAccountBanned',
  rate_limited: 'authErrRateLimited',
  network_error: 'authErrNetwork',
  server_error: 'authErrServer',
};

const ACTIVATION_ERROR_KEYS: Record<ActivationError, TranslationKey> = {
  invalid_code: 'activationErrInvalidCode',
  code_revoked: 'activationErrCodeRevoked',
  code_used_by_other_device: 'activationErrCodeUsedByOtherDevice',
  bad_request: 'activationErrBadRequest',
  unauthorized: 'activationErrUnauthorized',
  rate_limited: 'activationErrRateLimited',
  network_error: 'activationErrNetwork',
  server_error: 'activationErrServer',
};

export function authErrorText(error: AuthError, lang: Lang): string {
  return t(AUTH_ERROR_KEYS[error] ?? 'authErrServer', lang);
}

export function activationErrorText(error: ActivationError, lang: Lang): string {
  return t(ACTIVATION_ERROR_KEYS[error] ?? 'activationErrServer', lang);
}

export function t(
  key: TranslationKey,
  lang: Lang,
  vars?: Record<string, string | number>,
): string {
  const str = dict[lang][key] ?? dict['en'][key] ?? key;
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

const CHINESE_REGION_CODES = new Set(['CN', 'HK', 'MO', 'SG', 'TW']);
const CHINESE_TIME_ZONES = new Set([
  'Asia/Shanghai',
  'Asia/Chongqing',
  'Asia/Harbin',
  'Asia/Hong_Kong',
  'Asia/Macau',
  'Asia/Taipei',
]);

function getLocaleCandidates(): string[] {
  const locales: string[] = [];

  try {
    if (typeof browser !== 'undefined') {
      locales.push(browser.i18n.getUILanguage());
    }
  } catch {
    // ignore
  }

  try {
    const nav = globalThis.navigator;
    if (nav.languages?.length) {
      locales.push(...nav.languages);
    }
    if (nav.language) {
      locales.push(nav.language);
    }
  } catch {
    // ignore
  }

  return locales.filter(Boolean);
}

function localeLooksChinese(locale: string): boolean {
  const normalized = locale.replace('_', '-');
  const parts = normalized.split('-');
  const language = parts[0]?.toLowerCase();
  const region = parts.find((part) => part.length === 2)?.toUpperCase();

  return language === 'zh' || Boolean(region && CHINESE_REGION_CODES.has(region));
}

function timeZoneLooksChinese(): boolean {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return CHINESE_TIME_ZONES.has(timeZone);
  } catch {
    return false;
  }
}

export function detectBrowserLang(): Lang {
  const locales = getLocaleCandidates();

  if (locales.some(localeLooksChinese)) {
    return 'zh';
  }

  if (timeZoneLooksChinese()) {
    return 'zh';
  }

  return 'en';
}
