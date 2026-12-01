import { useState, useEffect, useCallback, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  findClosestTableElement,
  getLogicalTable,
  getLogicalTableBounds,
  parseTable,
  type ParsedTable,
} from '@/utils/table-parser';
import {
  isExtensionContextValid,
  safeAddStorageChangedListener,
  safeSendRuntimeMessage,
} from '@/utils/extension-runtime';
import { exportToExcel } from '@/utils/excel-export';
import { SHOW_TABLE_ICON_KEY, useExtensionStore } from '@/utils/store';
import { t, type Lang } from '@/utils/i18n';
import type { ExportAccessResult, PromptMode } from '@/utils/messaging';
import { theme } from '@/utils/theme';
import { useActivationForm } from '@/utils/use-activation';
import { AuthForm } from '@/components/AuthForm';
import { PaymentQrPanel } from '@/components/PaymentQrPanel';
import type { AccountState } from '@/utils/activation';
import { ChevronRight, FileSpreadsheet, KeyRound, Table2, X } from 'lucide-react';

/** Window event the content script fires to open the login / upgrade prompt. */
export const ACTIVATION_PROMPT_EVENT = 'smartexcel:activation-prompt';

async function requestExportAccess(): Promise<ExportAccessResult> {
  const result = await safeSendRuntimeMessage<ExportAccessResult>({
    type: 'CHECK_EXPORT_ACCESS',
  });
  return result ?? { allowed: false, reason: 'network_error' };
}

interface FloatingButton {
  visible: boolean;
  x: number;
  y: number;
  table: ParsedTable | null;
}

type PendingExport = { table: ParsedTable; format: 'xlsx' | 'csv' };

const FAB_SIZE = 36;
const FAB_MARGIN = 12;
const HEADER_OFFSET = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getVisibleFabX(bounds: { left: number; right: number }) {
  const viewportLeft = 0;
  const viewportRight = window.innerWidth;
  const visibleLeft = Math.max(bounds.left, viewportLeft);
  const visibleRight = Math.min(bounds.right, viewportRight);

  const anchorRight = visibleRight > visibleLeft ? visibleRight : viewportRight;
  const minX = FAB_MARGIN;
  const maxX = Math.max(FAB_MARGIN, window.innerWidth - FAB_SIZE - FAB_MARGIN);

  return clamp(anchorRight - FAB_SIZE - FAB_MARGIN, minX, maxX);
}

export default function TableOverlay() {
  const showTableIcon = useExtensionStore((s) => s.showTableIcon);
  const lang = useExtensionStore((s) => s.lang);
  const [contextValid, setContextValid] = useState(() => isExtensionContextValid());
  const [fab, setFab] = useState<FloatingButton>({
    visible: false,
    x: 0,
    y: 0,
    table: null,
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [promptMode, setPromptMode] = useState<PromptMode | null>(null);
  const pendingExport = useRef<PendingExport | null>(null);
  const promptModeRef = useRef<PromptMode | null>(null);
  promptModeRef.current = promptMode;
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fabRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => {
    if (!isExtensionContextValid()) {
      setContextValid(false);
      return;
    }

    const handler = (changes: Record<string, { newValue?: unknown }>) => {
      if (changes.se_lang?.newValue) {
        useExtensionStore.setState({ lang: changes.se_lang.newValue as Lang });
      }
      if (changes[SHOW_TABLE_ICON_KEY]) {
        useExtensionStore.setState({
          showTableIcon: changes[SHOW_TABLE_ICON_KEY].newValue !== false,
        });
      }
    };
    return safeAddStorageChangedListener(handler);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const valid = isExtensionContextValid();
      setContextValid(valid);
      if (!valid) {
        setMenuOpen(false);
        setPromptMode(null);
        setFab((prev) => ({ ...prev, visible: false }));
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const openPrompt = (event: Event) => {
      pendingExport.current = null;
      const detail = (event as CustomEvent<{ mode?: PromptMode }>).detail;
      setPromptMode(detail?.mode === 'upgrade' ? 'upgrade' : 'login');
    };
    window.addEventListener(ACTIVATION_PROMPT_EVENT, openPrompt);
    return () => window.removeEventListener(ACTIVATION_PROMPT_EVENT, openPrompt);
  }, []);

  useEffect(() => {
    if (!showTableIcon) {
      setMenuOpen(false);
      setFab((prev) => ({ ...prev, visible: false }));
    }
  }, [showTableIcon]);

  useEffect(() => {
    if (!showTableIcon || !contextValid) return;

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const hoveredTable = findClosestTableElement(target);
      if (!hoveredTable) return;

      const table = getLogicalTable(hoveredTable);

      clearTimeout(hideTimer.current);

      const rect = getLogicalTableBounds(table);
      const parsed = parseTable(table);
      if (parsed.rowCount === 0 && parsed.headers.length === 0) return;

      const minY = FAB_MARGIN;
      const maxY = Math.max(FAB_MARGIN, window.innerHeight - FAB_SIZE - FAB_MARGIN);

      setFab({
        visible: true,
        x: getVisibleFabX(rect),
        y: clamp(rect.top + HEADER_OFFSET, minY, maxY),
        table: parsed,
      });
    };

    const handleMouseOut = (e: MouseEvent) => {
      const related = e.relatedTarget as HTMLElement | null;
      if (findClosestTableElement(related)) return;
      if (fabRef.current?.contains(related as Node)) return;

      hideTimer.current = setTimeout(() => {
        if (!menuOpen) {
          setFab((prev) => ({ ...prev, visible: false }));
          setMenuOpen(false);
        }
      }, 400);
    };

    const handleScroll = () => {
      if (fab.visible && !menuOpen) {
        setFab((prev) => ({ ...prev, visible: false }));
      }
    };

    document.addEventListener('mouseover', handleMouseOver, true);
    document.addEventListener('mouseout', handleMouseOut, true);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mouseover', handleMouseOver, true);
      document.removeEventListener('mouseout', handleMouseOut, true);
      window.removeEventListener('scroll', handleScroll, true);
      clearTimeout(hideTimer.current);
    };
  }, [menuOpen, showTableIcon, contextValid, fab.visible]);

  const runExport = useCallback(
    ({ table, format }: PendingExport) => {
      try {
        exportToExcel(table, { format, withIndex: false });
        showToast(t('exportedAs', lang, { fmt: format.toUpperCase() }));
      } catch {
        showToast(t('exportFailed', lang));
      }
    },
    [lang, showToast],
  );

  const attemptPendingExport = useCallback(async () => {
    const pending = pendingExport.current;
    if (!pending) return;
    const access = await requestExportAccess();
    if (access.allowed) {
      pendingExport.current = null;
      promptModeRef.current = null;
      setPromptMode(null);
      runExport(pending);
      return;
    }
    if (access.reason === 'free_limit_reached') {
      setPromptMode('upgrade');
    } else if (access.reason === 'network_error') {
      pendingExport.current = null;
      setPromptMode(null);
      showToast(t('exportOfflineFreeHint', lang));
    }
  }, [lang, runExport, showToast]);

  const handleExport = useCallback(
    async (format: 'xlsx' | 'csv') => {
      if (!fab.table || !isExtensionContextValid()) {
        setContextValid(false);
        setMenuOpen(false);
        setFab((prev) => ({ ...prev, visible: false }));
        return;
      }
      setMenuOpen(false);

      const request = { table: fab.table, format };
      const result = await requestExportAccess();
      if (!result.allowed) {
        if (result.reason === 'network_error') {
          showToast(t('exportOfflineFreeHint', lang));
          return;
        }
        pendingExport.current = request;
        setPromptMode(result.reason === 'free_limit_reached' ? 'upgrade' : 'login');
        return;
      }
      runExport(request);
    },
    [fab.table, lang, runExport, showToast],
  );

  const handleAuthSuccess = useCallback(
    (state: AccountState, transferredFromDevice: boolean) => {
      if (transferredFromDevice) {
        showToast(t('deviceTransferredNotice', lang));
      }
      if (!state.unlimited && state.freeRemaining <= 0) {
        setPromptMode('upgrade');
        return;
      }
      if (pendingExport.current) {
        void attemptPendingExport();
      } else {
        setPromptMode(null);
      }
    },
    [attemptPendingExport, lang, showToast],
  );

  const handleActivated = useCallback(
    (alreadyActivated = false) => {
      if (!promptModeRef.current) return;
      promptModeRef.current = null;
      setPromptMode(null);
      const pending = pendingExport.current;
      pendingExport.current = null;
      if (pending) {
        runExport(pending);
      } else {
        showToast(t(alreadyActivated ? 'alreadyActivated' : 'activationSuccess', lang));
      }
    },
    [lang, runExport, showToast],
  );

  // Follow payment unlock or external Google login while prompt is open.
  useEffect(() => {
    if (!isExtensionContextValid()) return;
    const handler = (changes: Record<string, { newValue?: unknown; oldValue?: unknown }>) => {
      if (
        changes.se_licensed?.newValue === true &&
        changes.se_licensed.oldValue !== true &&
        promptModeRef.current === 'upgrade'
      ) {
        setTimeout(() => handleActivated(), 600);
      } else if (
        changes.se_auth_token?.newValue &&
        !changes.se_auth_token.oldValue &&
        promptModeRef.current === 'login'
      ) {
        if (pendingExport.current) {
          setTimeout(() => void attemptPendingExport(), 400);
        } else {
          setPromptMode(null);
        }
      }
    };
    return safeAddStorageChangedListener(handler);
  }, [attemptPendingExport, handleActivated]);

  if (!contextValid) return null;

  const fabShown = fab.visible && showTableIcon;

  return (
    <>
      {fabShown && (
        <div
          ref={fabRef}
          style={{
            position: 'fixed',
            left: `${fab.x}px`,
            top: `${fab.y}px`,
            zIndex: 2147483647,
            pointerEvents: 'auto',
          }}
          onMouseEnter={() => clearTimeout(hideTimer.current)}
          onMouseLeave={() => {
            if (!menuOpen) {
              hideTimer.current = setTimeout(() => {
                setFab((prev) => ({ ...prev, visible: false }));
              }, 400);
            }
          }}
        >
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              width: `${FAB_SIZE}px`,
              height: `${FAB_SIZE}px`,
              borderRadius: '10px',
              background: theme.accent,
              border: `1px solid ${theme.accentHover}`,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: theme.shadow,
              transition: 'background-color 0.15s ease, transform 0.15s ease',
              pointerEvents: 'auto',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = theme.accentHover;
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = theme.accent;
              e.currentTarget.style.transform = 'none';
            }}
            title={t('exportTableTitle', lang)}
          >
            <FileSpreadsheet size={18} color="#fff" strokeWidth={2} />
          </button>

          {menuOpen && (
            <div
              style={{
                position: 'absolute',
                top: `${FAB_SIZE + 8}px`,
                right: '0',
                width: '236px',
                background: theme.paper,
                borderRadius: '14px',
                boxShadow: theme.shadowLift,
                border: `1px solid ${theme.line}`,
                overflow: 'hidden',
                animation: 'smartexcel-fadein 0.15s ease',
                pointerEvents: 'auto',
                fontFamily: theme.fontSans,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px 16px',
                  borderBottom: `1px solid ${theme.line}`,
                  fontSize: '12px',
                  color: theme.muted,
                }}
              >
                <Table2 size={14} color={theme.faint} />
                <span>
                  {fab.table ? t('rowsCols', lang, { r: fab.table.rowCount, c: fab.table.colCount }) : ''}
                </span>
              </div>

              <div style={{ padding: '6px' }}>
                <MenuItem
                  icon={<FileSpreadsheet size={15} />}
                  label={t('exportAsExcel', lang)}
                  sublabel=".xlsx"
                  primary
                  onClick={() => handleExport('xlsx')}
                />
                <MenuItem
                  icon={<Table2 size={15} />}
                  label={t('exportAsCsv', lang)}
                  sublabel=".csv"
                  onClick={() => handleExport('csv')}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {promptMode && (
        <BlockedExportPrompt
          lang={lang}
          mode={promptMode}
          onClose={() => {
            pendingExport.current = null;
            setPromptMode(null);
          }}
          onAuthSuccess={handleAuthSuccess}
          onActivated={(_state, alreadyActivated) => handleActivated(alreadyActivated)}
        />
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: theme.ink,
            color: theme.paper,
            padding: '10px 18px',
            borderRadius: '12px',
            fontSize: '13px',
            lineHeight: 1.4,
            boxShadow: theme.shadowLift,
            zIndex: 2147483647,
            animation: 'smartexcel-fadein 0.2s ease',
            pointerEvents: 'auto',
            fontFamily: theme.fontSans,
            whiteSpace: 'nowrap',
          }}
        >
          {toast}
        </div>
      )}

      <style>{`
        @keyframes smartexcel-fadein {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}

function MenuItem({
  icon,
  label,
  sublabel,
  primary,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  sublabel?: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '9px 10px',
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: '10px',
        cursor: 'pointer',
        fontSize: '13px',
        color: theme.ink,
        transition: 'background-color 0.12s',
        textAlign: 'left',
        fontFamily: theme.fontSans,
        pointerEvents: 'auto',
      }}
      onMouseOver={(e) => {
        e.currentTarget.style.backgroundColor = theme.subtle;
      }}
      onMouseOut={(e) => {
        e.currentTarget.style.backgroundColor = 'transparent';
      }}
    >
      <span
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '8px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: primary ? theme.accentSoft : theme.subtle,
          color: primary ? theme.accent : theme.muted,
          flexShrink: 0,
        }}
      >
        {icon}
      </span>
      <span style={{ flex: 1, fontWeight: 500 }}>{label}</span>
      {sublabel && <span style={{ fontSize: '11px', color: theme.faint }}>{sublabel}</span>}
      <ChevronRight size={13} color={theme.faint} />
    </button>
  );
}

/** In-page floating dialog shown when an export is blocked (not logged in, or 0 free left). */
function BlockedExportPrompt({
  lang,
  mode,
  onClose,
  onAuthSuccess,
  onActivated,
}: {
  lang: Lang;
  mode: PromptMode;
  onClose: () => void;
  onAuthSuccess: (state: AccountState, transferredFromDevice: boolean) => void;
  onActivated: (state: AccountState, alreadyActivated: boolean) => void;
}) {
  const { code, setCode, busy, error, submit } = useActivationForm(lang, onActivated);
  const inputRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [upgradeView, setUpgradeView] = useState<'qr' | 'code'>('qr');

  useEffect(() => {
    if (mode === 'login') emailRef.current?.focus();
    else if (upgradeView === 'code') inputRef.current?.focus();
  }, [mode, upgradeView]);

  const buttonBase: CSSProperties = {
    height: '38px',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: 500,
    fontFamily: theme.fontSans,
    cursor: 'pointer',
    padding: '0 16px',
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={mode === 'login' ? t('loginTitle', lang) : t('upgradeTitle', lang)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
      style={{
        position: 'fixed',
        right: '24px',
        bottom: '24px',
        width: '348px',
        boxSizing: 'border-box',
        padding: '22px 22px 20px',
        background: theme.paper,
        border: `1px solid ${theme.line}`,
        borderRadius: '18px',
        boxShadow: theme.shadowLift,
        zIndex: 2147483647,
        pointerEvents: 'auto',
        fontFamily: theme.fontSans,
        color: theme.text,
        animation: 'smartexcel-fadein 0.18s ease',
      }}
    >
      <button
        onClick={onClose}
        title={t('close', lang)}
        aria-label={t('close', lang)}
        style={{
          position: 'absolute',
          top: '14px',
          right: '14px',
          width: '28px',
          height: '28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'none',
          borderRadius: '8px',
          background: 'transparent',
          color: theme.muted,
          cursor: 'pointer',
        }}
      >
        <X size={15} />
      </button>

      {mode === 'login' ? (
        <AuthForm lang={lang} emailInputRef={emailRef} onSuccess={onAuthSuccess} />
      ) : upgradeView === 'qr' ? (
        <div>
          <div
            style={{
              marginBottom: '10px',
              padding: '6px 10px',
              borderRadius: '8px',
              background: theme.accentSoft,
              color: theme.accent,
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            {t('freeExportsUsedUp', lang, { limit: 5 })}
          </div>
          <PaymentQrPanel lang={lang} onHaveCode={() => setUpgradeView('code')} />
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                background: theme.accentSoft,
                color: theme.accent,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <KeyRound size={14} />
            </span>
            <span style={{ fontFamily: theme.fontSerif, fontSize: '16px', fontWeight: 500, color: theme.ink }}>
              {t('activationTitle', lang)}
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: '12px', lineHeight: 1.5, color: theme.muted }}>
            {t('activationIntro', lang)}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            style={{ display: 'flex', gap: '8px' }}
          >
            <input
              ref={inputRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t('activationCodePlaceholder', lang)}
              spellCheck={false}
              autoComplete="off"
              style={{
                flex: 1,
                minWidth: 0,
                height: '38px',
                boxSizing: 'border-box',
                borderRadius: '10px',
                border: `1px solid ${error ? theme.danger : theme.lineStrong}`,
                background: theme.surface,
                padding: '0 12px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '13px',
                color: theme.ink,
                textTransform: 'uppercase',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={busy}
              style={{
                ...buttonBase,
                border: 'none',
                background: busy ? theme.faint : theme.accent,
                color: '#fff',
                flexShrink: 0,
              }}
            >
              {busy ? t('activating', lang) : t('activateButton', lang)}
            </button>
          </form>

          {error && (
            <p role="alert" style={{ margin: '8px 0 0', fontSize: '12px', color: theme.danger }}>
              {error}
            </p>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginTop: '14px',
              paddingTop: '12px',
              borderTop: `1px solid ${theme.line}`,
            }}
          >
            <span style={{ fontSize: '12px', color: theme.muted }}>{t('noCodeYet', lang)}</span>
            <button
              type="button"
              onClick={() => setUpgradeView('qr')}
              style={{
                ...buttonBase,
                height: '32px',
                padding: '0 12px',
                fontSize: '12px',
                border: `1px solid ${theme.lineStrong}`,
                background: theme.surface,
                color: theme.ink,
              }}
            >
              {t('buyActivation', lang)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
