import { AuditLogEntry, SheetConnection, TektonLead } from '../types';
import {
  AUDIT_SHEET_HEADERS,
  auditToSheetRow,
  LEADS_SHEET_HEADERS,
  leadToSheetRow,
  sheetRowToAudit,
  sheetRowToLead,
} from '../utils/tekton';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let errMsg = `Google Sheets request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) errMsg = data.error.message;
    } catch {
      // ignore parse error
    }
    throw new SheetsApiError(errMsg, res.status);
  }
  return res.json() as Promise<T>;
}

interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{ properties: { sheetId: number; title: string } }>;
}

function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

export async function createTektonSpreadsheet(
  accessToken: string,
  title = 'Tekton Elevators — Leads & Audit Log'
): Promise<SheetConnection> {
  const body = {
    properties: { title },
    sheets: [
      {
        properties: {
          title: 'Leads',
          index: 0,
          gridProperties: { frozenRowCount: 1, columnCount: LEADS_SHEET_HEADERS.length },
        },
      },
      {
        properties: {
          title: 'AuditLog',
          index: 1,
          gridProperties: { frozenRowCount: 1, columnCount: AUDIT_SHEET_HEADERS.length },
        },
      },
    ],
  };

  const created = await sheetsFetch<SpreadsheetMetadata>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const spreadsheetId = created.spreadsheetId;
  const leadsSheetId = created.sheets[0].properties.sheetId;
  const auditSheetId = created.sheets[1].properties.sheetId;

  // Write headers into both tabs
  await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'Leads'!A1:U1`, values: [LEADS_SHEET_HEADERS] },
          { range: `'AuditLog'!A1:G1`, values: [AUDIT_SHEET_HEADERS] },
        ],
      }),
    }
  );

  // Format header rows in Tekton Obsidian (#0B1120) with bold white text
  const headerFormatRequest = (sheetId: number, colCount: number) => ({
    repeatCell: {
      range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: colCount },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.043, green: 0.067, blue: 0.125 },
          textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat)',
    },
  });

  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        headerFormatRequest(leadsSheetId, LEADS_SHEET_HEADERS.length),
        headerFormatRequest(auditSheetId, AUDIT_SHEET_HEADERS.length),
      ],
    }),
  });

  return {
    spreadsheetId,
    spreadsheetTitle: created.properties.title,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    leadsTabName: 'Leads',
    auditTabName: 'AuditLog',
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function connectAndEnsureSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetConnection> {
  const meta = await sheetsFetch<SpreadsheetMetadata>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  const existingTabs = meta.sheets.map((s) => s.properties.title);
  const requests: unknown[] = [];

  let leadsTabName = existingTabs.find((t) => t.toLowerCase() === 'leads') || existingTabs[0] || 'Leads';
  let auditTabName = existingTabs.find((t) => t.toLowerCase() === 'auditlog') || '';

  if (!existingTabs.length) {
    requests.push({ addSheet: { properties: { title: 'Leads', gridProperties: { frozenRowCount: 1 } } } });
    leadsTabName = 'Leads';
  }
  if (!auditTabName) {
    requests.push({ addSheet: { properties: { title: 'AuditLog', gridProperties: { frozenRowCount: 1 } } } });
    auditTabName = 'AuditLog';
  }

  if (requests.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests }),
    });
  }

  // Check if headers exist in Leads & AuditLog; populate only if row 1 is empty
  const batchCheck = await sheetsFetch<{
    valueRanges: Array<{ values?: string[][] }>;
  }>(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?ranges=${encodeURIComponent(
      `${quoteSheetName(leadsTabName)}!A1:U1`
    )}&ranges=${encodeURIComponent(`${quoteSheetName(auditTabName)}!A1:G1`)}`,
    accessToken
  );

  const updates: Array<{ range: string; values: string[][] }> = [];
  if (!batchCheck.valueRanges[0]?.values?.length) {
    updates.push({ range: `${quoteSheetName(leadsTabName)}!A1:U1`, values: [LEADS_SHEET_HEADERS] });
  }
  if (!batchCheck.valueRanges[1]?.values?.length) {
    updates.push({ range: `${quoteSheetName(auditTabName)}!A1:G1`, values: [AUDIT_SHEET_HEADERS] });
  }
  if (updates.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: updates }),
    });
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.properties.title,
    spreadsheetUrl:
      meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
    leadsTabName,
    auditTabName,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function fetchSheetData(
  accessToken: string,
  conn: SheetConnection
): Promise<{ leads: TektonLead[]; audits: AuditLogEntry[] }> {
  const leadsRange = `${quoteSheetName(conn.leadsTabName)}!A2:U`;
  const auditRange = `${quoteSheetName(conn.auditTabName)}!A2:G`;
  const res = await sheetsFetch<{
    valueRanges: Array<{ values?: string[][] }>;
  }>(
    `${SHEETS_API_BASE}/${conn.spreadsheetId}/values:batchGet?ranges=${encodeURIComponent(
      leadsRange
    )}&ranges=${encodeURIComponent(auditRange)}`,
    accessToken
  );

  const leadRows = res.valueRanges[0]?.values || [];
  const auditRows = res.valueRanges[1]?.values || [];

  const leads: TektonLead[] = [];
  leadRows.forEach((row, idx) => {
    const parsed = sheetRowToLead(row, idx + 2);
    if (parsed) leads.push(parsed);
  });

  const audits: AuditLogEntry[] = [];
  auditRows.forEach((row, idx) => {
    const parsed = sheetRowToAudit(row, idx + 2);
    if (parsed) audits.push(parsed);
  });

  // Return newest leads and audit entries first
  return {
    leads: leads.reverse(),
    audits: audits.reverse(),
  };
}

export async function appendLeadAndAudit(
  accessToken: string,
  conn: SheetConnection,
  lead: TektonLead,
  audit: AuditLogEntry
): Promise<number | undefined> {
  const res = await sheetsFetch<{
    updates?: { updatedRange?: string };
  }>(
    `${SHEETS_API_BASE}/${conn.spreadsheetId}/values/${encodeURIComponent(
      `${quoteSheetName(conn.leadsTabName)}!A:U`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: [leadToSheetRow(lead)] }),
    }
  );

  await appendAuditEntry(accessToken, conn, audit);

  const updatedRange = res.updates?.updatedRange || '';
  const match = updatedRange.match(/!A(\d+):/);
  return match ? Number(match[1]) : undefined;
}

export async function updateLeadAndAudit(
  accessToken: string,
  conn: SheetConnection,
  lead: TektonLead,
  audit: AuditLogEntry
): Promise<void> {
  if (!lead.rowNumber || lead.rowNumber < 2) {
    // Look up row number by Lead ID if missing
    const fresh = await fetchSheetData(accessToken, conn);
    const found = fresh.leads.find((l) => l.id === lead.id);
    if (!found?.rowNumber) {
      throw new SheetsApiError(`Could not find row for lead ${lead.id} in Google Sheet.`, 404);
    }
    lead = { ...lead, rowNumber: found.rowNumber };
  }

  const range = `${quoteSheetName(conn.leadsTabName)}!A${lead.rowNumber}:U${lead.rowNumber}`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${conn.spreadsheetId}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [leadToSheetRow(lead)] }),
    }
  );

  await appendAuditEntry(accessToken, conn, audit);
}

export async function deleteLeadRowAndAudit(
  accessToken: string,
  conn: SheetConnection,
  lead: TektonLead,
  audit: AuditLogEntry
): Promise<void> {
  const meta = await sheetsFetch<SpreadsheetMetadata>(
    `${SHEETS_API_BASE}/${conn.spreadsheetId}?fields=sheets.properties(sheetId,title)`,
    accessToken
  );
  const sheetObj = meta.sheets.find((s) => s.properties.title === conn.leadsTabName);
  if (!sheetObj) {
    throw new SheetsApiError(`Tab "${conn.leadsTabName}" not found.`, 404);
  }

  let rowNumber = lead.rowNumber;
  if (!rowNumber || rowNumber < 2) {
    const fresh = await fetchSheetData(accessToken, conn);
    rowNumber = fresh.leads.find((l) => l.id === lead.id)?.rowNumber;
  }
  if (!rowNumber || rowNumber < 2) {
    throw new SheetsApiError(`Lead row ${lead.id} not found in Google Sheet.`, 404);
  }

  await sheetsFetch(`${SHEETS_API_BASE}/${conn.spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: sheetObj.properties.sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });

  await appendAuditEntry(accessToken, conn, audit);
}

export async function appendAuditEntry(
  accessToken: string,
  conn: SheetConnection,
  audit: AuditLogEntry
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${conn.spreadsheetId}/values/${encodeURIComponent(
      `${quoteSheetName(conn.auditTabName)}!A:G`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: [auditToSheetRow(audit)] }),
    }
  );
}
