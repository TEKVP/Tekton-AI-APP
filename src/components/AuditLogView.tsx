import { ExternalLink, History, RefreshCw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AuditLogEntry, SheetConnection } from '../types';

interface AuditLogViewProps {
  audits: AuditLogEntry[];
  sheetConnection: SheetConnection | null;
  loading: boolean;
  onSync: () => void;
  onOpenLeadId: (leadId: string) => void;
}

const ACTION_FILTERS = [
  'All',
  'Created',
  'Status Changed',
  'Updated',
  'Note Added',
  'AI Intake',
  'Deleted',
];

export function AuditLogView({
  audits,
  sheetConnection,
  loading,
  onSync,
  onOpenLeadId,
}: AuditLogViewProps) {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audits.filter((entry) => {
      if (actionFilter !== 'All' && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        entry.leadId.toLowerCase().includes(q) ||
        entry.customerLabel.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.changedBy.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q)
      );
    });
  }, [audits, query, actionFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Audit Log ({audits.length} recorded changes)
          </h2>
          <p className="text-xs text-slate-500">
            Every creation, edit, status change, note, and deletion written to
            the <span className="font-medium">{sheetConnection?.auditTabName || 'AuditLog'}</span>{' '}
            tab in Google Sheets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {sheetConnection?.spreadsheetUrl && (
            <a
              href={sheetConnection.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Sheet
            </a>
          )}
          <button
            type="button"
            onClick={onSync}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B1120] px-3.5 text-sm font-medium text-white whitespace-nowrap hover:bg-[#1E293B] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Lead ID, customer, summary, user, or source..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#A37820] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/20"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by audit action"
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#A37820] focus:outline-none"
        >
          {ACTION_FILTERS.map((action) => (
            <option key={action} value={action}>
              {action === 'All' ? 'All Actions' : action}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <History className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No audit log entries match your filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Changes made inside the app or via Apps Script webhook appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">Timestamp (IST)</th>
                  <th className="px-4 py-3 whitespace-nowrap">Lead ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Customer / Project</th>
                  <th className="px-4 py-3 whitespace-nowrap">Action</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3 whitespace-nowrap">Changed By</th>
                  <th className="px-4 py-3 whitespace-nowrap">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {entry.action !== 'Deleted' && entry.leadId ? (
                        <button
                          type="button"
                          onClick={() => onOpenLeadId(entry.leadId)}
                          className="font-mono text-xs font-semibold text-[#A37820] hover:underline"
                        >
                          {entry.leadId}
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-slate-500">
                          {entry.leadId || '—'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {entry.customerLabel || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          entry.action === 'Deleted'
                            ? 'text-rose-700'
                            : entry.action === 'Created' || entry.action === 'AI Intake'
                            ? 'text-emerald-700'
                            : entry.action === 'Status Changed'
                            ? 'text-[#A37820]'
                            : 'text-slate-700'
                        }`}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="max-w-sm px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {entry.summary}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {entry.changedBy || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {entry.source || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
