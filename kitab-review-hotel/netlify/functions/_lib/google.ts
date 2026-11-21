// Akses Google Sheets API memakai Service Account (tanpa library tambahan).
import crypto from 'node:crypto';

const DEFAULT_SHEET_ID = '1HJAB0jsCtIoiOzo4onfSUp2o5Hei_X2zX6rlMtpzNQY';
export const spreadsheetId = () => process.env.SPREADSHEET_ID || DEFAULT_SHEET_ID;
const API = 'https://sheets.googleapis.com/v4/spreadsheets/';

function credentials(): { email: string; key: string } {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const text = rawJson.trim().startsWith('{') ? rawJson : Buffer.from(rawJson, 'base64').toString('utf8');
    const j = JSON.parse(text);
    return { email: j.client_email, key: j.private_key };
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '';
  const key = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n').replace(/^"|"$/g, '');
  if (!email || !key) throw new Error('Kredensial Service Account belum diisi di environment variable Netlify');
  return { email, key };
}

let cachedToken: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.token;
  const { email, key } = credentials();
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  if (!res.ok) throw new Error(`Gagal login Service Account (${res.status}): ${await res.text()}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  const res = await fetch(API + spreadsheetId() + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Sheets API ${res.status}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

/** Nama tab dalam notasi A1 (aman untuk spasi & tanda petik). */
export const a1 = (tab: string, range = '') => `'${tab.replace(/'/g, "''")}'${range ? '!' + range : ''}`;

export interface SheetMeta {
  title: string;
  sheetId: number;
}

export async function getSheetList(): Promise<SheetMeta[]> {
  const j = await call<{ sheets: { properties: SheetMeta }[] }>('?fields=sheets.properties(title,sheetId)');
  return j.sheets.map((s) => s.properties);
}

export interface Cell {
  formattedValue?: string;
  hyperlink?: string;
  userEnteredValue?: { formulaValue?: string; stringValue?: string; numberValue?: number; boolValue?: boolean };
  effectiveValue?: { stringValue?: string; numberValue?: number; boolValue?: boolean };
  textFormatRuns?: { format?: { link?: { uri?: string } } }[];
}
export interface GridSheet {
  title: string;
  rows: Cell[][];
}

/** Ambil isi beberapa tab sekaligus, lengkap dengan hyperlink (rumus HYPERLINK, link Ctrl+K, atau rich-text). */
export async function getGrid(tabs: string[]): Promise<GridSheet[]> {
  if (!tabs.length) return [];
  const params = new URLSearchParams();
  params.set('includeGridData', 'true');
  params.set(
    'fields',
    'sheets(properties(title),data(rowData(values(formattedValue,hyperlink,userEnteredValue,effectiveValue,textFormatRuns(format(link(uri)))))))',
  );
  for (const t of tabs) params.append('ranges', a1(t, 'A1:AZ2000'));
  const j = await call<{ sheets: { properties: { title: string }; data?: { rowData?: { values?: Cell[] }[] }[] }[] }>(
    '?' + params.toString(),
  );
  return j.sheets.map((s) => ({
    title: s.properties.title,
    rows: (s.data?.[0]?.rowData || []).map((r) => r.values || []),
  }));
}

export async function getValues(range: string): Promise<string[][]> {
  const j = await call<{ values?: string[][] }>(`/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`);
  return j.values || [];
}

export async function appendRow(tab: string, row: (string | number)[]): Promise<void> {
  await call(`/values/${encodeURIComponent(a1(tab, 'A1'))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: JSON.stringify({ values: [row] }),
  });
}

export async function updateRange(range: string, values: (string | number)[][]): Promise<void> {
  await call(`/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
}

/** Buat tab sistem (dengan header) jika belum ada. */
export async function ensureTab(tab: string, header: string[]): Promise<void> {
  const list = await getSheetList();
  if (list.some((s) => s.title.toLowerCase() === tab.toLowerCase())) return;
  await call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: tab } } }] }) });
  await updateRange(a1(tab, 'A1'), [header]);
}
