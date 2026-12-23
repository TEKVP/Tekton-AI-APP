import { AuditLogEntry, BridgeConfig, TektonLead } from '../types';

// In-memory Bearer token cache only (never stored in localStorage or sessionStorage).
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export class CrmApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // ignore invalid json
  }

  if (!res.ok) {
    throw new CrmApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export interface AuthStatus {
  configured: boolean;
  needsSetup: boolean;
  envOverride: boolean;
}

export interface AuthResult {
  token: string;
  expiresAt: string;
  username: string;
  envOverride?: boolean;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  return apiRequest<AuthStatus>('/api/auth/status');
}

export async function setupAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setSessionToken(result.token);
  return result;
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setSessionToken(result.token);
  return result;
}

export async function changeAdminCredentials(
  currentPassword: string,
  newUsername: string,
  newPassword: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/change-credentials', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newUsername, newPassword }),
  });
  setSessionToken(result.token);
  return result;
}

export async function logoutSession(): Promise<void> {
  try {
    if (sessionToken) {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    }
  } catch {
    // ignore logout errors
  } finally {
    setSessionToken(null);
  }
}

// --- Two-Way Google Sheets Apps Script Bridge API ---

const ALLOWED_BRIDGE_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

// Optional BRIDGE_KEY kept strictly in memory on static/mobile deployments (never localStorage).
let directBridgeSecret = '';

export function setDirectBridgeSecret(secret: string): void {
  directBridgeSecret = secret.trim();
}

export function getDirectBridgeSecret(): string {
  return directBridgeSecret;
}

export function validateBridgeUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_BRIDGE_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (!parsed.pathname.includes('/exec')) return null;
    return parsed;
  } catch {
    return null;
  }
}

function diagnoseBridgeHtmlResponse(text: string, method: 'GET' | 'POST'): string {
  const plain = text
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (method === 'GET' && /doGet/i.test(plain)) {
    return 'Your deployed Apps Script is missing the doGet function (old script or previous deployment). Paste the latest Two-Way Script from Settings into Extensions → Apps Script, then click Deploy → Manage deployments → Edit → New version → Deploy.';
  }
  if (method === 'POST' && /doPost/i.test(plain)) {
    return 'Your deployed Apps Script is missing the doPost function. Paste the latest Two-Way Script from Settings into Extensions → Apps Script, then click Deploy → Manage deployments → Edit → New version → Deploy.';
  }
  if (/accounts\.google\.com|ServiceLogin|you need access|request access|sign in/i.test(plain)) {
    return 'Apps Script denied access or asked for sign-in. Set "Who has access" to "Anyone" and deploy a new version of the Web App.';
  }
  if (/SpreadsheetApp|openById|getSheetByName|permission|Exception:/i.test(plain)) {
    return `Apps Script runtime error: ${plain.slice(0, 180)}`;
  }
  return 'Bridge did not return JSON. Confirm you pasted the latest Two-Way Script (with doGet & doPost) and deployed a New version as Web App with access "Anyone".';
}

export async function fetchBridgeConfig(): Promise<BridgeConfig> {
  return apiRequest<BridgeConfig>('/api/bridge/config');
}

export async function saveBridgeConfig(
  webAppUrl: string,
  sharedSecret: string
): Promise<BridgeConfig> {
  return apiRequest<BridgeConfig>('/api/bridge/config', {
    method: 'POST',
    body: JSON.stringify({ webAppUrl, sharedSecret }),
  });
}

export async function disconnectBridge(): Promise<void> {
  await apiRequest('/api/bridge/config', { method: 'DELETE' });
}

export async function syncViaBridge(directUrl?: string): Promise<{
  leads: TektonLead[];
  audits: AuditLogEntry[];
}> {
  if (sessionToken) {
    const data = await apiRequest<{
      ok?: boolean;
      error?: string;
      leads?: TektonLead[];
      audits?: AuditLogEntry[];
    }>('/api/bridge/sync', { method: 'POST' });

    if (data.ok === false) {
      throw new CrmApiError(data.error || 'Sheet bridge returned an error.', 502);
    }
    return {
      leads: Array.isArray(data.leads) ? data.leads : [],
      audits: Array.isArray(data.audits) ? data.audits : [],
    };
  }

  // Static host / GitHub Pages / Capacitor APK direct two-way call to Google Apps Script.
  const parsed = validateBridgeUrl(directUrl || '');
  if (!parsed) {
    throw new CrmApiError(
      'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
      400
    );
  }
  parsed.searchParams.set('action', 'list');
  if (directBridgeSecret) {
    parsed.searchParams.set('key', directBridgeSecret);
  }

  const res = await fetch(parsed.toString(), { method: 'GET' });
  const text = await res.text();
  if (!res.ok) {
    throw new CrmApiError(`Google Sheet bridge returned HTTP ${res.status}.`, res.status);
  }
  let data: { ok?: boolean; error?: string; leads?: TektonLead[]; audits?: AuditLogEntry[] };
  try {
    data = JSON.parse(text) as {
      ok?: boolean;
      error?: string;
      leads?: TektonLead[];
      audits?: AuditLogEntry[];
    };
  } catch {
    throw new CrmApiError(diagnoseBridgeHtmlResponse(text, 'GET'), 502);
  }
  if (data.ok === false) {
    throw new CrmApiError(data.error || 'Sheet bridge returned an error.', 502);
  }
  return {
    leads: Array.isArray(data.leads) ? data.leads : [],
    audits: Array.isArray(data.audits) ? data.audits : [],
  };
}

export async function mutateViaBridge(
  payload: {
    action: 'create' | 'update' | 'delete' | 'audit';
    lead?: TektonLead;
    audit?: AuditLogEntry;
    leadId?: string;
  },
  directUrl?: string
): Promise<{ ok?: boolean; leadId?: string; rowNumber?: number; error?: string }> {
  if (sessionToken) {
    const data = await apiRequest<{
      ok?: boolean;
      leadId?: string;
      rowNumber?: number;
      error?: string;
    }>('/api/bridge/mutate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.ok === false) {
      throw new CrmApiError(data.error || 'Failed to update Google Sheet via bridge.', 502);
    }
    return data;
  }

  const parsed = validateBridgeUrl(directUrl || '');
  if (!parsed) {
    throw new CrmApiError(
      'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
      400
    );
  }

  // Use text/plain to avoid CORS preflight OPTIONS errors against Google Apps Script Web Apps.
  const res = await fetch(parsed.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      ...payload,
      key: directBridgeSecret || '',
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new CrmApiError(`Google Sheet bridge returned HTTP ${res.status}.`, res.status);
  }
  let data: { ok?: boolean; leadId?: string; rowNumber?: number; error?: string };
  try {
    data = JSON.parse(text) as {
      ok?: boolean;
      leadId?: string;
      rowNumber?: number;
      error?: string;
    };
  } catch {
    throw new CrmApiError(diagnoseBridgeHtmlResponse(text, 'POST'), 502);
  }
  if (data.ok === false) {
    throw new CrmApiError(data.error || 'Failed to update Google Sheet via bridge.', 502);
  }
  return data;
}
