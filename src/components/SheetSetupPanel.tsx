import React, { useState } from 'react';
import { FileSpreadsheet, Link2, Plus } from 'lucide-react';
import { extractSpreadsheetId } from '../utils/tekton';

interface SheetSetupPanelProps {
  onCreateNew: (title: string) => Promise<void>;
  onConnectExisting: (spreadsheetId: string) => Promise<void>;
  isBusy: boolean;
  error: string | null;
}

export default function SheetSetupPanel({
  onCreateNew,
  onConnectExisting,
  isBusy,
  error,
}: SheetSetupPanelProps) {
  const [newTitle, setNewTitle] = useState('Tekton Elevators — Leads & Audit Log');
  const [sheetInput, setSheetInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    await onCreateNew(newTitle.trim() || 'Tekton Elevators — Leads & Audit Log');
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setLocalError('Paste a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }
    setLocalError(null);
    await onConnectExisting(id);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#0B1120] text-[#C89B3C]">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Connect Your Tekton Elevators Google Sheet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Every lead created here (Walk-in, Incoming Call, Instagram, Google Website, Designer
              Page, or AI Chatbot) and every status update is stored directly in your spreadsheet
              with an automatic <span className="font-mono text-xs font-medium">AuditLog</span> tab.
            </p>
          </div>
        </div>
      </div>

      {(error || localError) && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          {localError || error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <form
          onSubmit={handleCreate}
          className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
        >
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Option 1: Create a New Sheet
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Automatically creates a ready-to-use Google Sheet with formatted{' '}
              <span className="font-mono font-medium">Leads</span> (21 INR lift columns) and{' '}
              <span className="font-mono font-medium">AuditLog</span> tabs.
            </p>
            <div className="pt-2">
              <label htmlFor="new-sheet-title" className="mb-1 block text-xs font-medium text-slate-700">
                Spreadsheet Title
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isBusy}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1120] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#131C2E] disabled:opacity-60"
          >
            <Plus className="h-4 w-4 text-[#C89B3C]" />
            {isBusy ? 'Setting up sheet...' : 'Create Tekton Leads Sheet'}
          </button>
        </form>

        <form
          onSubmit={handleConnect}
          className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
        >
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Option 2: Connect Existing Sheet
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Already collecting website or Designer Page leads in a Google Sheet? Paste the sheet
              link or ID below. Missing <span className="font-mono font-medium">AuditLog</span> tab
              will be added cleanly without erasing existing rows.
            </p>
            <div className="pt-2">
              <label htmlFor="existing-sheet-url" className="mb-1 block text-xs font-medium text-slate-700">
                Google Sheet URL or Spreadsheet ID
              </label>
              <input
                id="existing-sheet-url"
                type="text"
                value={sheetInput}
                onChange={(e) => {
                  setSheetInput(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isBusy}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <Link2 className="h-4 w-4 text-amber-700" />
            {isBusy ? 'Connecting...' : 'Connect Existing Sheet'}
          </button>
        </form>
      </div>
    </div>
  );
}
