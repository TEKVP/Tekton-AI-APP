import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTektonStats,
  diffLeadChanges,
  extractSpreadsheetId,
  formatInr,
  formatInrCompact,
  leadToSheetRow,
  sanitizeWhatsAppPhone,
  sheetRowToLead,
  validateTektonLead,
} from './tekton';
import { TektonLead } from '../types';

const sampleLead: TektonLead = {
  id: 'TK-261220-1042',
  createdAt: '20 Dec 2026, 10:00 am',
  updatedAt: '20 Dec 2026, 10:00 am',
  customerName: 'Karthik Raj',
  companyOrProject: 'Villa Orchid',
  phone: '+91 98400 12345',
  email: 'karthik@example.com',
  city: 'Chennai',
  source: 'Designer Page',
  status: 'New',
  priority: 'High',
  liftType: 'Home Lift',
  floors: 'G+2 (3 Stops)',
  capacity: '4 Passengers (272 kg)',
  shaftDimensions: '1500 x 1500 mm',
  doorType: 'Auto Center Opening',
  estimatedValueInr: 1250000,
  assignedTo: 'Arun',
  nextFollowUp: '2026-12-22',
  notes: 'Auto-mapped via Tekton Designer',
  lastAction: 'Created via Designer Page',
};

test('formatInr and formatInrCompact use Indian numbering system', () => {
  assert.equal(formatInr(1250000), '₹12,50,000');
  assert.equal(formatInrCompact(1250000), '₹12.50 L');
  assert.equal(formatInrCompact(15000000), '₹1.50 Cr');
});

test('extractSpreadsheetId parses full URL and raw ID', () => {
  assert.equal(
    extractSpreadsheetId(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('short'), null);
});

test('leadToSheetRow and sheetRowToLead round-trip cleanly', () => {
  const row = leadToSheetRow(sampleLead);
  assert.equal(row.length, 21);
  const parsed = sheetRowToLead(row, 2);
  assert.ok(parsed);
  assert.equal(parsed.id, sampleLead.id);
  assert.equal(parsed.source, 'Designer Page');
  assert.equal(parsed.estimatedValueInr, 1250000);
  assert.equal(parsed.shaftDimensions, '1500 x 1500 mm');
  assert.equal(parsed.rowNumber, 2);
});

test('diffLeadChanges detects exact modified fields', () => {
  const updated: TektonLead = {
    ...sampleLead,
    status: 'Site Visit Scheduled',
    estimatedValueInr: 1400000,
  };
  const changes = diffLeadChanges(sampleLead, updated);
  assert.equal(changes.length, 2);
  assert.ok(changes.some((c) => c.includes('Status: New → Site Visit Scheduled')));
  assert.ok(changes.some((c) => c.includes('₹12,50,000 → ₹14,00,000')));
});

test('validateTektonLead checks required fields and email format', () => {
  const errs = validateTektonLead({
    customerName: '',
    phone: '',
    email: 'invalid',
    estimatedValueInr: -100,
  });
  assert.ok(errs.customerName);
  assert.ok(errs.phone);
  assert.ok(errs.email);
  assert.ok(errs.estimatedValueInr);
});

test('computeTektonStats aggregates INR pipeline and source counts', () => {
  const stats = computeTektonStats([
    sampleLead,
    { ...sampleLead, id: 'TK-2', status: 'Won', source: 'AI Chatbot', estimatedValueInr: 900000 },
  ]);
  assert.equal(stats.totalLeads, 2);
  assert.equal(stats.newLeads, 1);
  assert.equal(stats.activePipelineInr, 1250000);
  assert.equal(stats.wonValueInr, 900000);
  assert.equal(stats.bySource.find((s) => s.source === 'Designer Page')?.count, 1);
  assert.equal(stats.bySource.find((s) => s.source === 'AI Chatbot')?.count, 1);
});

test('sanitizeWhatsAppPhone prefixes Indian country code for 10-digit numbers', () => {
  assert.equal(sanitizeWhatsAppPhone('98400 12345'), '919840012345');
  assert.equal(sanitizeWhatsAppPhone('+91 89254 48131'), '918925448131');
});
