import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SheetConnection,
  TektonLead,
  TektonLeadSource,
  TektonLeadStatus,
} from '../types';
import {
  computeTektonStats,
  formatInr,
  formatInrCompact,
  STATUS_STYLE_MAP,
  TEKTON_SOURCES,
  TEKTON_STATUSES,
  tektonLeadsToCsv,
} from '../utils/tekton';
import { triggerFileDownload } from '../store/storage';

interface TektonLeadsViewProps {
  leads: TektonLead[];
  sheetConnection: SheetConnection | null;
  isLoading: boolean;
  onRefresh: () => void;
  onNewLead: () => void;
  onOpenLead: (lead: TektonLead) => void;
  onRequestStatusChange: (lead: TektonLead, nextStatus: TektonLeadStatus) => void;
  onRequestDeleteLead: (lead: TektonLead) => void;
}

export default function TektonLeadsView({
  leads,
  sheetConnection,
  isLoading,
  onRefresh,
  onNewLead,
  onOpenLead,
  onRequestStatusChange,
  onRequestDeleteLead,
}: TektonLeadsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TektonLeadStatus | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<TektonLeadSource | 'All'>('All');

  const stats = useMemo(() => computeTektonStats(leads), [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter !== 'All' && lead.status !== statusFilter) return false;
      if (sourceFilter !== 'All' && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.id.toLowerCase().includes(q) ||
        lead.customerName.toLowerCase().includes(q) ||
        lead.companyOrProject.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.liftType.toLowerCase().includes(q)
      );
    });
  }, [leads, search, statusFilter, sourceFilter]);

  const handleExportCsv = () => {
    triggerFileDownload(
      `tekton_leads_${new Date().toISOString().slice(0, 10)}.csv`,
      tektonLeadsToCsv(filtered),
      'text/csv;charset=utf-8;'
    );
  };

  return (
    <div className="space-y-5">
      {/* Compact INR KPI Strip */}
      <section
        aria-label="Tekton lead summary"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
          <p className="text-xs font-medium text-slate-500">Total Leads</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.totalLeads}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.overdueFollowUps > 0
              ? `${stats.overdueFollowUps} overdue follow-up`
              : 'Synced with Google Sheet'}
          </p>
        </div>
        <div className="p-5 sm:border-b sm:border-l sm:border-slate-200 lg:border-b-0 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">New / Awaiting Call</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-800">
            {stats.newLeads}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all 6 intake channels</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Pipeline (INR)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatInrCompact(stats.activePipelineInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.activeCount} open lift inquiries
          </p>
        </div>
        <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Won Orders (INR)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-800">
            {formatInrCompact(stats.wonValueInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{stats.wonCount} closed won</p>
        </div>
      </section>

      {/* Source Breakdown Strip */}
      {leads.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">Filter by Channel:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSourceFilter('All')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  sourceFilter === 'All'
                    ? 'bg-[#0B1120] text-[#C89B3C]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All ({leads.length})
              </button>
              {stats.bySource.map((item) => (
                <button
                  key={item.source}
                  type="button"
                  onClick={() => setSourceFilter(item.source)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    sourceFilter === item.source
                      ? 'bg-[#0B1120] text-[#C89B3C]'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {item.source} ({item.count})
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Search & Sheet Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, city, ID..."
              aria-label="Search Tekton leads"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm focus:border-amber-700 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TektonLeadStatus | 'All')}
            aria-label="Filter leads by status"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-amber-700 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            {TEKTON_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sheetConnection?.spreadsheetUrl && (
            <a
              href={sheetConnection.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-amber-700" />
              Open Sheet
            </a>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={onNewLead}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#131C2E] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-[#C89B3C]" />
            New Lead
          </button>
        </div>
      </div>

      {/* Leads Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {isLoading && leads.length === 0 ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h3 className="text-base font-semibold text-slate-900">
              No leads in this Google Sheet yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500">
              Create your first Tekton Elevators lead or test the AI Chatbot intake channel. Every
              inquiry is saved directly to the <span className="font-mono">Leads</span> tab and
              logged in <span className="font-mono">AuditLog</span>.
            </p>
            <button
              type="button"
              onClick={onNewLead}
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#0B1120] px-4 py-2 text-xs font-medium text-white hover:bg-[#131C2E]"
            >
              <Plus className="h-3.5 w-3.5 text-[#C89B3C]" />
              Create First Lead
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3">Lead / Project</th>
                  <th className="px-4 py-3">Phone &amp; City</th>
                  <th className="px-4 py-3">Lift Requirement</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Est. Value (INR)</th>
                  <th className="px-4 py-3">Follow-up</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-slate-500">
                      No leads match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filtered.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onOpenLead(lead)}
                          className="text-left font-semibold text-slate-900 hover:text-amber-800"
                        >
                          {lead.customerName}
                        </button>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {lead.companyOrProject || lead.id}
                          {lead.companyOrProject && (
                            <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                              {lead.id}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-mono text-slate-800">{lead.phone}</p>
                        <p className="mt-0.5 text-slate-500">{lead.city || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-slate-800">{lead.liftType}</p>
                        <p className="mt-0.5 text-slate-500">
                          {lead.floors}
                          {lead.shaftDimensions ? ` · ${lead.shaftDimensions}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {lead.source}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            onRequestStatusChange(lead, e.target.value as TektonLeadStatus)
                          }
                          aria-label={`Change status for ${lead.customerName}`}
                          className={`rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium focus:border-amber-700 focus:outline-none ${STATUS_STYLE_MAP[lead.status]}`}
                        >
                          {TEKTON_STATUSES.map((st) => (
                            <option key={st} value={st} className="text-slate-900">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {lead.estimatedValueInr > 0 ? formatInr(lead.estimatedValueInr) : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {lead.nextFollowUp || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenLead(lead)}
                            className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-700 hover:text-amber-800 whitespace-nowrap"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteLead(lead)}
                            aria-label={`Delete lead ${lead.customerName}`}
                            className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
