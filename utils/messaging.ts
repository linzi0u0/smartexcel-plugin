export interface TableInfo {
  id: string;
  title: string;
  rowCount: number;
  colCount: number;
  headers: string[];
  preview: string[][];
}

export interface PreparedExportFile {
  fileName: string;
  mimeType: string;
  base64: string;
}

export type ExportAccessResult = {
  allowed: boolean;
  reason?: 'not_logged_in' | 'free_limit_reached' | 'network_error';
  unlimited?: boolean;
  freeRemaining?: number;
  offline?: boolean;
};

export type PromptMode = 'login' | 'upgrade';

/** Messages handled by the content script. */
export type TabMessage =
  | { type: 'GET_TABLES'; payload?: never }
  | { type: 'EXPORT_TABLE'; payload: { tableId: string; format: 'xlsx' | 'csv' } }
  | { type: 'EXPORT_ALL'; payload?: { tableIds?: string[] } }
  | { type: 'COPY_TABLE'; payload: { tableId: string } }
  | { type: 'PREPARE_CONTEXT_EXPORT'; payload: { tableId?: string | null; format: 'xlsx' | 'csv' } }
  | { type: 'SHOW_EXPORT_FEEDBACK'; payload: { format: 'xlsx' | 'csv' } }
  | { type: 'SHOW_EXPORT_PROGRESS'; payload?: { message?: string } }
  | { type: 'SHOW_TOAST'; payload: { message: string } }
  | { type: 'SHOW_ACTIVATION_PROMPT'; payload?: { mode?: PromptMode } };

/** Messages handled by the background worker, with their responses. */
export type RuntimeMessage =
  | { type: 'SET_CONTEXT_TABLE'; payload: { tableId: string | null; isHeaderContext: boolean } }
  | { type: 'SIGN_IN'; payload: { email: string; password: string } } // → AuthResult
  | { type: 'SIGN_UP'; payload: { email: string; password: string; name?: string } } // → AuthResult
  | { type: 'SIGN_OUT'; payload?: never } // → AccountState
  | { type: 'COMPLETE_EXTERNAL_LOGIN'; payload: { token: string } } // → AuthResult
  | { type: 'OPEN_GOOGLE_LOGIN'; payload?: { lang?: 'zh' | 'en' } } // → { ok: true }
  | { type: 'CREATE_PAYMENT_QR'; payload: { payType: 'native' | 'alipay' } } // → PaymentQrResult
  | { type: 'CHECK_EXPORT_ACCESS'; payload?: never } // → ExportAccessResult
  | { type: 'ACTIVATE'; payload: { code: string } } // → ActivateResult
  | { type: 'GET_STATE'; payload?: never }; // → AccountState | null

export const PAYMENT_WAIT_PORT = 'payment-wait';

export type PaymentWaitPortMessage =
  | { type: 'WATCH'; orderId: string }
  | { type: 'IDLE' }
  | { type: 'PING' };

export type PaymentWaitPortEvent = { type: 'PAID' | 'EXPIRED'; orderId: string };

/** Content-script results of EXPORT_TABLE / EXPORT_ALL / COPY_TABLE. */
export type ExportResult = { ok: boolean; reason?: string };
