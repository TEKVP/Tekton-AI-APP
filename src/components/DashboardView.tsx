import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  History,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AuditLogEntry, TektonLead } from '../types';
import {
  computeTektonStats,
  formatInr,
  formatInrCompact,
  formatIstTimestamp,
  STATUS_STYLE_MAP,
  todayIsoDate,
} from '../utils/tekton';

interface DashboardViewProps {
  leads: TektonLead[];
  audits: AuditLogEntry[];
  syncMode: 'none' | 'bridge' | 'oauth';
  sheetTitle?: string;
  sheetUrl?: string;
  lastSyncedAt?: string;
  syncing: boolean;
  onSync: () => void;
  onOpenSettings: () => void;
  onNewLead: () => void;
  onViewAllLeads: () => void;
  onViewAudit: () => void;
  onOpenLead: (lead: TektonLead) => void;
}

const SOURCE_BAR_COLORS = [
  '#082447',
  '#0E4A8A',
  '#9C671D',
  '#C88A36',
  '#334155',
  '#0F766E',
];

export function DashboardView({
  leads,
  audits,
  syncMode,
  sheetTitle,
  sheetUrl,
  lastSyncedAt,
  syncing,
  onSync,
  onOpenSettings,
  onNewLead,
  onViewAllLeads,
  onViewAudit,
  onOpenLead,
}: DashboardViewProps) {
  const stats = useMemo(() => computeTektonStats(leads), [leads]);
  const conversionRate =
    stats.totalLeads > 0 ? Math.round((stats.wonCount / stats.totalLeads) * 100) : 0;

  const today = todayIsoDate();
  const urgentFollowUps = useMemo(
    () =>
      leads
        .filter((l) => l.status !== 'Won' && l.status !== 'Lost' && Boolean(l.nextFollowUp))
        .sort((a, b) => a.nextFollowUp.localeCompare(b.nextFollowUp))
        .slice(0, 5),
    [leads]
  );

  const stageData = useMemo(
    () =>
      stats.byStatus.map((s) => ({
        stage: s.status.replace('Site Visit Scheduled', 'Site Visit').replace('Proposal / Quote', 'Proposal'),
        fullStage: s.status,
        count: s.count,
        valueInr: s.valueInr,
        color: s.color,
      })),
    [stats.byStatus]
  );

  const sourceData = useMemo(
    () =>
      stats.bySource.map((s, idx) => ({
        source: s.source.replace('Incoming Call', 'Call').replace('Google Website', 'Website'),
        fullSource: s.source,
        count: s.count,
        valueInr: s.valueInr,
        color: SOURCE_BAR_COLORS[idx % SOURCE_BAR_COLORS.length],
      })),
    [stats.bySource]
  );

  return (
    <div className="space-y-5">
      {/* Two-Way Sync Status Strip */}
      {syncMode === 'none' ? (
        <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-amber-200 bg-[#FBF4E6] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Connect Google Sheets for Two-Way Live Sync
              </h2>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-slate-700">
                Link your spreadsheet using either the <strong>Apps Script Bridge</strong> (recommended —
                works inside web &amp; APK with no Google popup) or <strong>Direct Google OAuth</strong>.
                Edits made in either the app or the Sheet stay synchronized.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#0D3260]"
          >
            Connect Google Sheet
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong className="font-semibold text-slate-900">
                {sheetTitle || 'Google Sheets Two-Way Sync'}
              </strong>{' '}
              ({syncMode === 'bridge' ? 'Apps Script Bridge' : 'Google OAuth Direct'})
              {lastSyncedAt && (
                <span className="ml-1.5 text-slate-500">
                  • Synced {formatIstTimestamp(lastSyncedAt)}
                </span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sheetUrl && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Sheet
              </a>
            )}
            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync Both Ways
            </button>
            <button
              type="button"
              onClick={onNewLead}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#082447] px-3 text-xs font-medium text-white whitespace-nowrap hover:bg-[#0D3260]"
            >
              <Plus className="h-3.5 w-3.5 text-[#E6B15C]" />
              New Lead
            </button>
          </div>
        </section>
      )}

      {/* Executive KPI Strip */}
      <section
        aria-label="Executive KPI summary"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
          <p className="text-xs font-medium text-slate-500">Active Pipeline (INR)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#082447]">
            {formatInrCompact(stats.activePipelineInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.activeCount} open lift opportunities
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-l sm:border-slate-200 lg:border-b-0 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Total Leads</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.totalLeads}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.newLeads} new awaiting first call
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Won Orders (INR)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {formatInrCompact(stats.wonValueInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.wonCount} closed • {conversionRate}% win rate
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Overdue Follow-ups</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              stats.overdueFollowUps > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {stats.overdueFollowUps}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.overdueFollowUps > 0
              ? 'Requires immediate callback'
              : 'All follow-ups on schedule'}
          </p>
        </div>
      </section>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Pipeline by Stage */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pipeline by Stage
              </h3>
              <p className="text-xs text-slate-500">Lead count across each CRM stage</p>
            </div>
            <button
              type="button"
              onClick={onViewAllLeads}
              className="text-xs font-semibold text-[#9C671D] hover:underline whitespace-nowrap"
            >
              View Leads →
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, item: { payload?: { valueInr?: number } }) => [
                    `${String(value ?? 0)} leads (${formatInr(item.payload?.valueInr || 0)})`,
                    'Stage',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {stageData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Leads by Intake Channel */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Leads by Channel
              </h3>
              <p className="text-xs text-slate-500">All 6 Tekton intake sources</p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {stats.totalLeads} total
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="source"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, item: { payload?: { valueInr?: number } }) => [
                    `${String(value ?? 0)} leads (${formatInr(item.payload?.valueInr || 0)})`,
                    'Channel',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {sourceData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Operational Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Follow-up Queue */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#9C671D]" />
              <h3 className="text-sm font-semibold text-slate-900">
                Upcoming &amp; Overdue Follow-ups
              </h3>
            </div>
            <button
              type="button"
              onClick={onViewAllLeads}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              All leads
            </button>
          </div>

          {urgentFollowUps.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No scheduled follow-ups yet. Add leads or sync your Google Sheet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {urgentFollowUps.map((lead) => {
                const isOverdue = lead.nextFollowUp < today;
                return (
                  <li key={lead.id}>
                    <button
                      type="button"
                      onClick={() => onOpenLead(lead)}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {lead.customerName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {lead.liftType} • {lead.source} •{' '}
                          <span className={STATUS_STYLE_MAP[lead.status]}>{lead.status}</span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isOverdue ? 'text-rose-700' : 'text-slate-600'
                        }`}
                      >
                        {lead.nextFollowUp}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Two-Way Activity */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#082447]" />
              <h3 className="text-sm font-semibold text-slate-900">
                Recent Audit Activity
              </h3>
            </div>
            <button
              type="button"
              onClick={onViewAudit}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Full Audit Log
            </button>
          </div>

          {audits.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Changes made inside the CRM or synced from Google Sheets appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {audits.slice(0, 5).map((entry) => (
                <li key={entry.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {entry.action} — {entry.customerLabel || entry.leadId}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-500">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{entry.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
