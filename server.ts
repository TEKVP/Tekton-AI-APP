import crypto from 'crypto';
import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const BRIDGE_FILE = path.join(DATA_DIR, 'bridge.json');

// Session signing secret: env var when configured, otherwise in-memory random 256-bit key.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Allowed Google Apps Script hosts for the two-way spreadsheet bridge proxy.
const ALLOWED_BRIDGE_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

interface StoredAuthRecord {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
}

interface StoredBridgeRecord {
  webAppUrl: string;
  sharedSecretHash?: string;
  sharedSecret?: string;
  updatedAt: string;
}

interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

// Simple in-memory rate limiter for auth endpoints.
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const revokedTokens = new Set<string>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 12;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvCredentials(): { username: string; password: string } | null {
  const envPass = (process.env.CRM_ADMIN_PASSWORD || '').trim();
  if (!envPass) return null;
  const envUser = (process.env.CRM_ADMIN_USERNAME || 'admin').trim() || 'admin';
  return { username: envUser, password: envPass };
}

function createSessionToken(username: string): { token: string; expiresAt: string } {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: username,
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(payload.exp).toISOString(),
  };
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!payload?.sub || !payload?.exp || !payload?.jti) return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokens.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.session = session;
  next();
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function clearRateLimit(key: string): void {
  loginAttempts.delete(key);
}

function validateBridgeUrl(raw: string): URL | null {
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

function diagnoseNonJsonBridgeResponse(text: string, method: 'GET' | 'POST'): string {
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

async function safeBridgeFetch(
  initialUrl: URL,
  options: RequestInit,
  maxRedirects = 4
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  let currentOptions: RequestInit = { ...options, redirect: 'manual' };

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const res = await fetch(currentUrl.toString(), currentOptions);
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Invalid redirect from Google Apps Script.');
      const nextUrl = new URL(location, currentUrl);
      if (nextUrl.hostname.toLowerCase() === 'accounts.google.com') {
        throw new Error(
          'Apps Script redirected to Google Sign-In. In Apps Script, set Web App "Who has access" to "Anyone" and deploy a new version.'
        );
      }
      if (
        nextUrl.protocol !== 'https:' ||
        !ALLOWED_BRIDGE_HOSTS.has(nextUrl.hostname.toLowerCase())
      ) {
        throw new Error('Blocked unexpected redirect destination.');
      }
      currentUrl = nextUrl;
      // Google Apps Script responds to POST with 302 -> GET on script.googleusercontent.com
      if (res.status === 302 || res.status === 303) {
        currentOptions = { method: 'GET', redirect: 'manual' };
      }
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects from Google Apps Script.');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Minimal security headers compatible with AI Studio iframe preview.
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Auth Status ---
  app.get('/api/auth/status', (_req, res) => {
    const envCreds = getEnvCredentials();
    const stored = readJsonFile<StoredAuthRecord>(AUTH_FILE);
    const configured = Boolean(envCreds || stored?.passwordHash);
    res.json({
      configured,
      needsSetup: !configured,
      envOverride: Boolean(envCreds),
    });
  });

  // --- First-run Admin Setup (only when no env password and no saved credential exist) ---
  app.post('/api/auth/setup', (req, res) => {
    if (getEnvCredentials() || readJsonFile<StoredAuthRecord>(AUTH_FILE)?.passwordHash) {
      res.status(409).json({
        error: 'Login credentials are already configured. Please sign in.',
      });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 64) {
      res.status(400).json({ error: 'Username must be between 3 and 64 characters.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const record: StoredAuthRecord = {
      username,
      passwordSalt: salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(AUTH_FILE, record);

    const { token, expiresAt } = createSessionToken(username);
    res.status(201).json({
      token,
      expiresAt,
      username,
      envOverride: false,
    });
  });

  // --- Sign In ---
  app.post('/api/auth/login', (req, res) => {
    const ipKey = req.ip || 'unknown';
    if (!checkRateLimit(ipKey)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }

    const envCreds = getEnvCredentials();
    if (envCreds) {
      const userOk = safeEqualText(username.toLowerCase(), envCreds.username.toLowerCase());
      const passOk = safeEqualText(password, envCreds.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      clearRateLimit(ipKey);
      const { token, expiresAt } = createSessionToken(envCreds.username);
      res.json({ token, expiresAt, username: envCreds.username, envOverride: true });
      return;
    }

    const stored = readJsonFile<StoredAuthRecord>(AUTH_FILE);
    if (!stored?.passwordHash || !stored?.passwordSalt) {
      res.status(409).json({
        error: 'No login credentials configured yet. Complete first-time setup.',
        needsSetup: true,
      });
      return;
    }

    const userOk = safeEqualText(username.toLowerCase(), stored.username.toLowerCase());
    const candidate = hashPassword(password, stored.passwordSalt);
    const passOk = safeEqualHex(candidate.hash, stored.passwordHash);

    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearRateLimit(ipKey);
    const { token, expiresAt } = createSessionToken(stored.username);
    res.json({ token, expiresAt, username: stored.username, envOverride: false });
  });

  // --- Verify Current Session ---
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      username: req.session?.sub || '',
      envOverride: Boolean(getEnvCredentials()),
      expiresAt: req.session ? new Date(req.session.exp).toISOString() : null,
    });
  });

  // --- Change Login Credentials ---
  app.post('/api/auth/change-credentials', requireAuth, (req: AuthenticatedRequest, res) => {
    if (getEnvCredentials()) {
      res.status(400).json({
        error:
          'Credentials are currently managed via CRM_ADMIN_USERNAME / CRM_ADMIN_PASSWORD secrets. Update them in Settings → Secrets.',
      });
      return;
    }

    const stored = readJsonFile<StoredAuthRecord>(AUTH_FILE);
    if (!stored?.passwordHash || !stored?.passwordSalt) {
      res.status(400).json({ error: 'Credential store not initialized.' });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newUsername =
      typeof req.body?.newUsername === 'string' ? req.body.newUsername.trim() : stored.username;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const check = hashPassword(currentPassword, stored.passwordSalt);
    if (!safeEqualHex(check.hash, stored.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    if (newUsername.length < 3 || newUsername.length > 64) {
      res.status(400).json({ error: 'New username must be between 3 and 64 characters.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    const updated: StoredAuthRecord = {
      username: newUsername,
      passwordSalt: salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(AUTH_FILE, updated);

    // Revoke previous session token and issue a fresh one.
    if (req.session?.jti) revokedTokens.add(req.session.jti);
    const { token, expiresAt } = createSessionToken(newUsername);
    res.json({
      ok: true,
      username: newUsername,
      token,
      expiresAt,
    });
  });

  // --- Sign Out ---
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.session?.jti) {
      revokedTokens.add(req.session.jti);
    }
    res.json({ ok: true });
  });

  // --- Two-Way Google Sheets Apps Script Bridge Configuration ---
  app.get('/api/bridge/config', requireAuth, (_req, res) => {
    const stored = readJsonFile<StoredBridgeRecord>(BRIDGE_FILE);
    if (!stored?.webAppUrl) {
      res.json({ configured: false, webAppUrl: '', hasSecret: false });
      return;
    }
    res.json({
      configured: true,
      webAppUrl: stored.webAppUrl,
      hasSecret: Boolean(stored.sharedSecret),
      updatedAt: stored.updatedAt,
    });
  });

  app.post('/api/bridge/config', requireAuth, (req, res) => {
    const webAppUrlRaw = typeof req.body?.webAppUrl === 'string' ? req.body.webAppUrl.trim() : '';
    const sharedSecret =
      typeof req.body?.sharedSecret === 'string' ? req.body.sharedSecret.trim() : '';

    const parsed = validateBridgeUrl(webAppUrlRaw);
    if (!parsed) {
      res.status(400).json({
        error:
          'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
      });
      return;
    }

    const existing = readJsonFile<StoredBridgeRecord>(BRIDGE_FILE);
    const record: StoredBridgeRecord = {
      webAppUrl: parsed.toString(),
      sharedSecret: sharedSecret || existing?.sharedSecret || '',
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(BRIDGE_FILE, record);

    res.json({
      ok: true,
      configured: true,
      webAppUrl: record.webAppUrl,
      hasSecret: Boolean(record.sharedSecret),
      updatedAt: record.updatedAt,
    });
  });

  app.delete('/api/bridge/config', requireAuth, (_req, res) => {
    try {
      if (fs.existsSync(BRIDGE_FILE)) fs.unlinkSync(BRIDGE_FILE);
    } catch {
      // ignore missing file
    }
    res.json({ ok: true, configured: false });
  });

  // --- Two-Way Bridge: Pull latest rows from Google Sheet ---
  app.post('/api/bridge/sync', requireAuth, async (_req, res) => {
    const stored = readJsonFile<StoredBridgeRecord>(BRIDGE_FILE);
    if (!stored?.webAppUrl) {
      res.status(404).json({ error: 'Google Apps Script bridge URL is not configured yet.' });
      return;
    }
    const parsed = validateBridgeUrl(stored.webAppUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Configured bridge URL is invalid.' });
      return;
    }

    try {
      if (stored.sharedSecret) {
        parsed.searchParams.set('key', stored.sharedSecret);
      }
      parsed.searchParams.set('action', 'list');
      const upstream = await safeBridgeFetch(parsed, { method: 'GET' });
      const text = await upstream.text();
      if (!upstream.ok) {
        res.status(502).json({ error: `Google Sheet bridge returned HTTP ${upstream.status}.` });
        return;
      }
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        res.status(502).json({
          error: diagnoseNonJsonBridgeResponse(text, 'GET'),
        });
        return;
      }
      res.json(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Google Sheet bridge.';
      res.status(502).json({ error: msg });
    }
  });

  // --- Two-Way Bridge: Push create / update / delete / audit to Google Sheet ---
  app.post('/api/bridge/mutate', requireAuth, async (req, res) => {
    const stored = readJsonFile<StoredBridgeRecord>(BRIDGE_FILE);
    if (!stored?.webAppUrl) {
      res.status(404).json({ error: 'Google Apps Script bridge URL is not configured yet.' });
      return;
    }
    const parsed = validateBridgeUrl(stored.webAppUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Configured bridge URL is invalid.' });
      return;
    }

    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    const allowedActions = new Set(['create', 'update', 'delete', 'audit']);
    if (!allowedActions.has(action)) {
      res.status(400).json({ error: 'Unsupported sync action.' });
      return;
    }

    try {
      const payload = {
        action,
        key: stored.sharedSecret || '',
        lead: req.body?.lead ?? null,
        audit: req.body?.audit ?? null,
        leadId: typeof req.body?.leadId === 'string' ? req.body.leadId : undefined,
      };
      const upstream = await safeBridgeFetch(parsed, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const text = await upstream.text();
      if (!upstream.ok) {
        res.status(502).json({ error: `Google Sheet bridge returned HTTP ${upstream.status}.` });
        return;
      }
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        res.status(502).json({
          error: diagnoseNonJsonBridgeResponse(text, 'POST'),
        });
        return;
      }
      res.json(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to write to Google Sheet bridge.';
      res.status(502).json({ error: msg });
    }
  });

  // --- Serve Vite in dev, static dist in production ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-vite-hmr-client-connect',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in preview middlewareMode */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tekton Elevators CRM server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
