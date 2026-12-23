import {
  AuditLogEntry,
  DoorType,
  LiftType,
  TektonLead,
  TektonLeadSource,
  TektonLeadStatus,
  TektonPriority,
} from '../types';

export const DEFAULT_SPREADSHEET_ID = '1Y6YWJZLXA-TObkTglN20Zh6THRyWV51fpKH-1waasN0';

export const TEKTON_SOURCES: TektonLeadSource[] = [
  'Walk-in',
  'Incoming Call',
  'Instagram',
  'Google Website',
  'Designer Page',
  'AI Chatbot',
];

export const TEKTON_STATUSES: TektonLeadStatus[] = [
  'New',
  'Contacted',
  'Site Visit Scheduled',
  'Proposal / Quote',
  'Negotiation',
  'Won',
  'Lost',
];

export const TEKTON_PRIORITIES: TektonPriority[] = ['High', 'Medium', 'Low'];

export const LIFT_TYPES: LiftType[] = [
  'Home Lift',
  'Passenger Elevator',
  'Hospital / Stretcher Lift',
  'Goods / Freight Lift',
  'Glass Panoramic Lift',
  'Dumbwaiter',
  'Escalator',
  'Modernization / AMC',
];

export const FLOOR_OPTIONS = [
  'G+1 (2 Stops)',
  'G+2 (3 Stops)',
  'G+3 (4 Stops)',
  'G+4 (5 Stops)',
  'G+5 (6 Stops)',
  'G+6 to G+10',
  'G+11+',
  'TBD',
];

export const CAPACITY_OPTIONS = [
  '4 Passengers (272 kg)',
  '6 Passengers (408 kg)',
  '8 Passengers (544 kg)',
  '10 Passengers (680 kg)',
  '13 Passengers (884 kg)',
  '15+ / Stretcher Lift',
  'Freight (1000–3000 kg)',
  'TBD',
];

export const DOOR_TYPES: DoorType[] = [
  'Auto Center Opening',
  'Auto Telescopic',
  'Manual Swing',
  'Panoramic Glass',
  'Not Decided',
];

export const STATUS_STYLE_MAP: Record<TektonLeadStatus, string> = {
  New: 'text-slate-700',
  Contacted: 'text-sky-800',
  'Site Visit Scheduled': 'text-indigo-800',
  'Proposal / Quote': 'text-amber-800',
  Negotiation: 'text-orange-800',
  Won: 'text-emerald-800',
  Lost: 'text-rose-800',
};

export const STATUS_BAR_COLORS: Record<TektonLeadStatus, string> = {
  New: '#475569',
  Contacted: '#0369A1',
  'Site Visit Scheduled': '#4338CA',
  'Proposal / Quote': '#A37820',
  Negotiation: '#C2410C',
  Won: '#15803D',
  Lost: '#BE123C',
};

export const LEADS_SHEET_HEADERS = [
  'Lead ID',
  'Created At (IST)',
  'Updated At (IST)',
  'Customer Name',
  'Company / Project',
  'Phone',
  'Email',
  'City / Site Location',
  'Source',
  'Status',
  'Priority',
  'Lift Type',
  'Floors / Stops',
  'Capacity',
  'Shaft Dimensions',
  'Door Type',
  'Est. Value (INR)',
  'Assigned To',
  'Next Follow-up',
  'Notes',
  'Last Action',
];

export const AUDIT_SHEET_HEADERS = [
  'Timestamp (IST)',
  'Lead ID',
  'Customer / Project',
  'Action',
  'Summary',
  'Changed By',
  'Source',
];

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatInrCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 10000000) {
    return `₹${(safe / 10000000).toFixed(2)} Cr`;
  }
  if (Math.abs(safe) >= 100000) {
    return `₹${(safe / 100000).toFixed(2)} L`;
  }
  return formatInr(safe);
}

export function formatIstTimestamp(input?: string | Date): string {
  const date = input ? new Date(input) : new Date();
  if (Number.isNaN(date.getTime())) return String(input || '');
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function generateTektonLeadId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TK-${yy}${mm}${dd}-${rand}`;
}

export function leadToSheetRow(lead: TektonLead): string[] {
  return [
    lead.id,
    lead.createdAt,
    lead.updatedAt,
    lead.customerName,
    lead.companyOrProject,
    lead.phone,
    lead.email,
    lead.city,
    lead.source,
    lead.status,
    lead.priority,
    lead.liftType,
    lead.floors,
    lead.capacity,
    lead.shaftDimensions,
    lead.doorType,
    String(Math.max(0, Math.round(lead.estimatedValueInr || 0))),
    lead.assignedTo,
    lead.nextFollowUp,
    lead.notes,
    lead.lastAction,
  ];
}

function normalizeSource(raw: string): TektonLeadSource {
  const lower = (raw || '').trim().toLowerCase();
  if (lower.includes('walk')) return 'Walk-in';
  if (lower.includes('call') || lower.includes('incoming') || lower.includes('phone')) {
    return 'Incoming Call';
  }
  if (lower.includes('insta')) return 'Instagram';
  if (lower.includes('design')) return 'Designer Page';
  if (lower.includes('chat') || lower.includes('bot') || lower.includes('ai')) return 'AI Chatbot';
  return 'Google Website';
}

function normalizeStatus(raw: string): TektonLeadStatus {
  const lower = (raw || '').trim().toLowerCase();
  if (lower.includes('contact')) return 'Contacted';
  if (lower.includes('visit') || lower.includes('site')) return 'Site Visit Scheduled';
  if (lower.includes('quote') || lower.includes('proposal')) return 'Proposal / Quote';
  if (lower.includes('nego')) return 'Negotiation';
  if (lower.includes('won') || lower.includes('closed won') || lower.includes('order')) return 'Won';
  if (lower.includes('lost') || lower.includes('drop')) return 'Lost';
  return 'New';
}

function normalizePriority(raw: string): TektonPriority {
  const lower = (raw || '').trim().toLowerCase();
  if (lower === 'high') return 'High';
  if (lower === 'low') return 'Low';
  return 'Medium';
}

export function sheetRowToLead(row: string[], rowNumber: number): TektonLead | null {
  const id = (row[0] || '').trim();
  const customerName = (row[3] || '').trim();
  const companyOrProject = (row[4] || '').trim();
  const phone = (row[5] || '').trim();
  if (!id && !customerName && !companyOrProject && !phone) {
    return null;
  }
  const numericVal = Number(String(row[16] || '0').replace(/[^0-9.-]/g, ''));
  return {
    id: id || `TK-ROW-${rowNumber}`,
    rowNumber,
    createdAt: row[1] || formatIstTimestamp(),
    updatedAt: row[2] || row[1] || formatIstTimestamp(),
    customerName: customerName || 'Unnamed Inquiry',
    companyOrProject,
    phone,
    email: (row[6] || '').trim(),
    city: (row[7] || '').trim(),
    source: normalizeSource(row[8] || ''),
    status: normalizeStatus(row[9] || ''),
    priority: normalizePriority(row[10] || ''),
    liftType: ((row[11] || 'Home Lift').trim() as LiftType) || 'Home Lift',
    floors: (row[12] || 'TBD').trim(),
    capacity: (row[13] || 'TBD').trim(),
    shaftDimensions: (row[14] || '').trim(),
    doorType: ((row[15] || 'Not Decided').trim() as DoorType) || 'Not Decided',
    estimatedValueInr: Number.isFinite(numericVal) ? Math.max(0, numericVal) : 0,
    assignedTo: (row[17] || '').trim(),
    nextFollowUp: (row[18] || '').trim(),
    notes: (row[19] || '').trim(),
    lastAction: (row[20] || '').trim(),
  };
}

export function auditToSheetRow(entry: AuditLogEntry): string[] {
  return [
    entry.timestamp,
    entry.leadId,
    entry.customerLabel,
    entry.action,
    entry.summary,
    entry.changedBy,
    entry.source,
  ];
}

export function sheetRowToAudit(row: string[], index: number): AuditLogEntry | null {
  if (!row || row.every((c) => !String(c || '').trim())) return null;
  return {
    id: `aud-${index}-${row[1] || 'x'}`,
    timestamp: row[0] || '',
    leadId: row[1] || '',
    customerLabel: row[2] || '',
    action: (row[3] as AuditLogEntry['action']) || 'Updated',
    summary: row[4] || '',
    changedBy: row[5] || '',
    source: row[6] || '',
  };
}

export function diffLeadChanges(prev: TektonLead, next: TektonLead): string[] {
  const changes: string[] = [];
  const pairs: Array<[keyof TektonLead, string]> = [
    ['customerName', 'Customer'],
    ['companyOrProject', 'Project'],
    ['phone', 'Phone'],
    ['email', 'Email'],
    ['city', 'City'],
    ['source', 'Source'],
    ['status', 'Status'],
    ['priority', 'Priority'],
    ['liftType', 'Lift Type'],
    ['floors', 'Floors'],
    ['capacity', 'Capacity'],
    ['shaftDimensions', 'Shaft Size'],
    ['doorType', 'Door Type'],
    ['assignedTo', 'Assigned To'],
    ['nextFollowUp', 'Follow-up'],
    ['notes', 'Notes'],
  ];
  for (const [key, label] of pairs) {
    if (String(prev[key] || '') !== String(next[key] || '')) {
      if (key === 'notes') {
        changes.push('Notes updated');
      } else {
        changes.push(`${label}: ${prev[key] || '—'} → ${next[key] || '—'}`);
      }
    }
  }
  if (prev.estimatedValueInr !== next.estimatedValueInr) {
    changes.push(
      `Est. Value: ${formatInr(prev.estimatedValueInr)} → ${formatInr(next.estimatedValueInr)}`
    );
  }
  return changes;
}

export function validateTektonLead(input: {
  customerName: string;
  phone: string;
  email: string;
  estimatedValueInr: number;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.customerName.trim()) {
    errors.customerName = 'Customer name is required.';
  }
  if (!input.phone.trim()) {
    errors.phone = 'Phone / WhatsApp number is required for follow-up.';
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!Number.isFinite(input.estimatedValueInr) || input.estimatedValueInr < 0) {
    errors.estimatedValueInr = 'Estimated value cannot be negative.';
  }
  return errors;
}

export interface TektonStats {
  totalLeads: number;
  newLeads: number;
  activeCount: number;
  activePipelineInr: number;
  wonCount: number;
  wonValueInr: number;
  overdueFollowUps: number;
  bySource: Array<{ source: TektonLeadSource; count: number; valueInr: number }>;
  byStatus: Array<{ status: TektonLeadStatus; count: number; valueInr: number; color: string }>;
}

export function computeTektonStats(leads: TektonLead[]): TektonStats {
  const today = todayIsoDate();
  const activeLeads = leads.filter((l) => l.status !== 'Won' && l.status !== 'Lost');
  const wonLeads = leads.filter((l) => l.status === 'Won');
  const newLeads = leads.filter((l) => l.status === 'New');
  const overdueFollowUps = activeLeads.filter(
    (l) => l.nextFollowUp && l.nextFollowUp < today
  ).length;

  const bySource = TEKTON_SOURCES.map((source) => {
    const group = leads.filter((l) => l.source === source);
    return {
      source,
      count: group.length,
      valueInr: group.reduce((s, l) => s + (l.estimatedValueInr || 0), 0),
    };
  });

  const byStatus = TEKTON_STATUSES.map((status) => {
    const group = leads.filter((l) => l.status === status);
    return {
      status,
      count: group.length,
      valueInr: group.reduce((s, l) => s + (l.estimatedValueInr || 0), 0),
      color: STATUS_BAR_COLORS[status],
    };
  });

  return {
    totalLeads: leads.length,
    newLeads: newLeads.length,
    activeCount: activeLeads.length,
    activePipelineInr: activeLeads.reduce((s, l) => s + (l.estimatedValueInr || 0), 0),
    wonCount: wonLeads.length,
    wonValueInr: wonLeads.reduce((s, l) => s + (l.estimatedValueInr || 0), 0),
    overdueFollowUps,
    bySource,
    byStatus,
  };
}

export function sanitizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildAppsScriptSnippet(spreadsheetId?: string): string {
  const effectiveId =
    spreadsheetId &&
    spreadsheetId.trim() &&
    spreadsheetId.trim() !== 'YOUR_SPREADSHEET_ID' &&
    !spreadsheetId.trim().startsWith('PASTE_')
      ? spreadsheetId.trim()
      : DEFAULT_SPREADSHEET_ID;
  return `// Tekton Elevators CRM — Complete Two-Way Google Sheets Bridge
// Paste in Google Sheets -> Extensions -> Apps Script -> Deploy -> New Deployment -> Web App
// Execute as: Me  |  Who has access: Anyone
var SPREADSHEET_ID = "${effectiveId}";
var BRIDGE_KEY = ""; // Optional: set a secret key here and enter the same key in CRM Settings

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheets() {
  var ss = SPREADSHEET_ID && SPREADSHEET_ID.indexOf("PASTE_") === -1
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  var leads = ss.getSheetByName("Leads") || ss.insertSheet("Leads");
  var audit = ss.getSheetByName("AuditLog") || ss.insertSheet("AuditLog");
  if (leads.getLastRow() === 0) {
    leads.appendRow(${JSON.stringify(LEADS_SHEET_HEADERS)});
  }
  if (audit.getLastRow() === 0) {
    audit.appendRow(${JSON.stringify(AUDIT_SHEET_HEADERS)});
  }
  return { leads: leads, audit: audit };
}

function checkKey(k) {
  return !BRIDGE_KEY || String(k || "") === String(BRIDGE_KEY);
}

function rowToObj(r, rowNumber) {
  return {
    id: String(r[0] || ""), rowNumber: rowNumber,
    createdAt: String(r[1] || ""), updatedAt: String(r[2] || ""),
    customerName: String(r[3] || ""), companyOrProject: String(r[4] || ""),
    phone: String(r[5] || ""), email: String(r[6] || ""), city: String(r[7] || ""),
    source: String(r[8] || "Google Website"), status: String(r[9] || "New"),
    priority: String(r[10] || "Medium"), liftType: String(r[11] || "Home Lift"),
    floors: String(r[12] || "TBD"), capacity: String(r[13] || "TBD"),
    shaftDimensions: String(r[14] || ""), doorType: String(r[15] || "Not Decided"),
    estimatedValueInr: Number(r[16] || 0), assignedTo: String(r[17] || ""),
    nextFollowUp: String(r[18] || ""), notes: String(r[19] || ""), lastAction: String(r[20] || "")
  };
}

function leadToRow(l) {
  return [
    l.id || "", l.createdAt || "", l.updatedAt || "",
    l.customerName || "", l.companyOrProject || "", l.phone || "",
    l.email || "", l.city || "", l.source || "Google Website",
    l.status || "New", l.priority || "Medium", l.liftType || "Home Lift",
    l.floors || "TBD", l.capacity || "TBD", l.shaftDimensions || "",
    l.doorType || "Not Decided", String(Math.max(0, Math.round(Number(l.estimatedValueInr || 0)))),
    l.assignedTo || "", l.nextFollowUp || "", l.notes || "", l.lastAction || ""
  ];
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!checkKey(p.key)) return jsonOut({ ok: false, error: "Unauthorized" });
  var s = getSheets();
  var lData = s.leads.getLastRow() > 1 ? s.leads.getRange(2, 1, s.leads.getLastRow() - 1, 21).getDisplayValues() : [];
  var aData = s.audit.getLastRow() > 1 ? s.audit.getRange(2, 1, s.audit.getLastRow() - 1, 7).getDisplayValues() : [];
  var leads = [];
  for (var i = 0; i < lData.length; i++) {
    if (lData[i].join("").trim()) leads.push(rowToObj(lData[i], i + 2));
  }
  var audits = [];
  for (var j = 0; j < aData.length; j++) {
    if (aData[j].join("").trim()) {
      audits.push({
        id: "aud-" + (j + 2), timestamp: aData[j][0], leadId: aData[j][1],
        customerLabel: aData[j][2], action: aData[j][3], summary: aData[j][4],
        changedBy: aData[j][5], source: aData[j][6]
      });
    }
  }
  return jsonOut({ ok: true, leads: leads.reverse(), audits: audits.reverse() });
}

function doPost(e) {
  var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  if (!checkKey(body.key)) return jsonOut({ ok: false, error: "Unauthorized" });
  var s = getSheets();
  var now = Utilities.formatDate(new Date(), "Asia/Kolkata", "dd MMM yyyy, hh:mm a");
  var action = body.action || "create";

  if (action === "create") {
    var l = body.lead || body;
    var id = l.id || ("TK-" + Utilities.formatDate(new Date(), "Asia/Kolkata", "yyMMdd") + "-" + Math.floor(1000 + Math.random() * 9000));
    l.id = id; l.createdAt = l.createdAt || now; l.updatedAt = l.updatedAt || now;
    s.leads.appendRow(leadToRow(l));
    var a = body.audit || { timestamp: now, leadId: id, customerLabel: l.companyOrProject || l.customerName || id, action: "Created", summary: "Captured via " + (l.source || "Website"), changedBy: l.source || "CRM", source: l.source || "Website" };
    s.audit.appendRow([a.timestamp || now, a.leadId || id, a.customerLabel || "", a.action || "Created", a.summary || "", a.changedBy || "", a.source || ""]);
    return jsonOut({ ok: true, leadId: id, rowNumber: s.leads.getLastRow() });
  }

  if (action === "update" && body.lead) {
    var targetId = String(body.lead.id || "");
    var rows = s.leads.getLastRow() > 1 ? s.leads.getRange(2, 1, s.leads.getLastRow() - 1, 1).getDisplayValues() : [];
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === targetId) {
        s.leads.getRange(i + 2, 1, 1, 21).setValues([leadToRow(body.lead)]);
        if (body.audit) s.audit.appendRow([body.audit.timestamp || now, body.audit.leadId || targetId, body.audit.customerLabel || "", body.audit.action || "Updated", body.audit.summary || "", body.audit.changedBy || "", body.audit.source || ""]);
        return jsonOut({ ok: true, updatedRow: i + 2 });
      }
    }
    return jsonOut({ ok: false, error: "Lead ID not found in sheet: " + targetId });
  }

  if (action === "delete" && body.leadId) {
    var delId = String(body.leadId);
    var dRows = s.leads.getLastRow() > 1 ? s.leads.getRange(2, 1, s.leads.getLastRow() - 1, 1).getDisplayValues() : [];
    for (var k = 0; k < dRows.length; k++) {
      if (String(dRows[k][0]) === delId) {
        s.leads.deleteRow(k + 2);
        if (body.audit) s.audit.appendRow([body.audit.timestamp || now, body.audit.leadId || delId, body.audit.customerLabel || "", "Deleted", body.audit.summary || "", body.audit.changedBy || "", body.audit.source || ""]);
        return jsonOut({ ok: true, deletedRow: k + 2 });
      }
    }
    return jsonOut({ ok: false, error: "Lead ID not found: " + delId });
  }

  if (action === "audit" && body.audit) {
    s.audit.appendRow([body.audit.timestamp || now, body.audit.leadId || "", body.audit.customerLabel || "", body.audit.action || "Updated", body.audit.summary || "", body.audit.changedBy || "", body.audit.source || ""]);
    return jsonOut({ ok: true });
  }

  return jsonOut({ ok: false, error: "Unsupported action" });
}`;
}

export function tektonLeadsToCsv(leads: TektonLead[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    LEADS_SHEET_HEADERS.map(esc).join(','),
    ...leads.map((l) => leadToSheetRow(l).map(esc).join(',')),
  ].join('\n');
}
