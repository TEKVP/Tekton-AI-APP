import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Edit3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { AuditLogEntry, TektonLead, TektonLeadStatus } from '../types';
import {
  formatInr,
  sanitizeWhatsAppPhone,
  STATUS_BAR_COLORS,
  STATUS_STYLE_MAP,
  TEKTON_STATUSES,
  todayIsoDate,
} from '../utils/tekton';

interface TektonLeadDetailViewProps {
  lead: TektonLead;
  audits: AuditLogEntry[];
  busy: boolean;
  onBack: () => void;
  onEdit: () => void;
  onRequestStatusChange: (nextStatus: TektonLeadStatus) => void;
  onRequestAddNote: (noteText: string) => void;
  onRequestDelete: () => void;
}

export function TektonLeadDetailView({
  lead,
  audits,
  busy,
  onBack,
  onEdit,
  onRequestStatusChange,
  onRequestAddNote,
  onRequestDelete,
}: TektonLeadDetailViewProps) {
  const [noteText, setNoteText] = useState('');

  const leadAudits = useMemo(
    () => audits.filter((a) => a.leadId === lead.id),
    [audits, lead.id]
  );

  const today = todayIsoDate();
  const isOverdue =
    lead.status !== 'Won' &&
    lead.status !== 'Lost' &&
    Boolean(lead.nextFollowUp) &&
    lead.nextFollowUp < today;

  const currentIdx = TEKTON_STATUSES.indexOf(lead.status);
  const waPhone = sanitizeWhatsAppPhone(lead.phone);
  const waText = encodeURIComponent(
    `Hello ${lead.customerName}, thank you for contacting Tekton Elevators (${lead.id}) regarding your ${lead.liftType} requirement${lead.city ? ` in ${lead.city}` : ''}. Our team is ready to assist you.`
  );

  const handleNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = noteText.trim();
    if (!cleaned) return;
    onRequestAddNote(cleaned);
    setNoteText('');
  };

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Leads
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50"
          >
            <Edit3 className="h-4 w-4" />
            Edit Lead
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-sm font-medium text-rose-700 whitespace-nowrap hover:bg-rose-50 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Header card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">
                {lead.id}
              </span>
              <span>•</span>
              <span>{lead.source}</span>
              <span>•</span>
              <span>Priority: {lead.priority}</span>
            </div>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
              {lead.customerName}
            </h2>
            {lead.companyOrProject && (
              <p className="mt-0.5 text-sm text-slate-600">
                {lead.companyOrProject}
              </p>
            )}
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-slate-500">
              Estimated Project Value
            </p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums text-slate-900">
              {formatInr(lead.estimatedValueInr)}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${STATUS_STYLE_MAP[lead.status]}`}
            >
              Status: {lead.status}
            </p>
          </div>
        </div>

        {/* One-click contact links */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          {lead.phone && (
            <>
              <a
                href={`tel:${lead.phone.replace(/\s+/g, '')}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B1120] px-3.5 text-sm font-medium text-white whitespace-nowrap hover:bg-[#1E293B]"
              >
                <Phone className="h-3.5 w-3.5" />
                Call {lead.phone}
              </a>
              <a
                href={`https://wa.me/${waPhone}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-sm font-medium text-emerald-800 whitespace-nowrap hover:bg-emerald-100"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Follow-up
              </a>
            </>
          )}
          {lead.email && (
            <a
              href={`mailto:${lead.email}?subject=${encodeURIComponent(
                `Tekton Elevators — ${lead.liftType} Inquiry (${lead.id})`
              )}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </a>
          )}
        </div>
      </div>

      {/* Status stepper */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Update Lead Status
            </h3>
            <p className="text-xs text-slate-500">
              Every status change asks for confirmation and records an entry in
              the AuditLog tab.
            </p>
          </div>
          {isOverdue && (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
              <Calendar className="h-3.5 w-3.5" />
              Follow-up overdue ({lead.nextFollowUp})
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {TEKTON_STATUSES.map((status, idx) => {
            const isActive = status === lead.status;
            const isPast =
              lead.status !== 'Lost' && status !== 'Lost' && idx < currentIdx;
            return (
              <button
                key={status}
                type="button"
                disabled={busy || isActive}
                onClick={() => onRequestStatusChange(status)}
                style={
                  isActive
                    ? {
                        borderColor: STATUS_BAR_COLORS[status],
                        backgroundColor: `${STATUS_BAR_COLORS[status]}12`,
                        color: STATUS_BAR_COLORS[status],
                      }
                    : undefined
                }
                className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition whitespace-nowrap ${
                  isActive
                    ? 'cursor-default border-2 font-semibold'
                    : isPast
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">{status}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main grid: Specs + Notes / Audit Log */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Lift & Site Specifications */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Elevator &amp; Site Specifications
            </h3>
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <DetailItem label="Lift Type" value={lead.liftType} />
              <DetailItem label="Floors / Stops" value={lead.floors} />
              <DetailItem label="Capacity" value={lead.capacity} />
              <DetailItem
                label="Shaft Dimensions"
                value={lead.shaftDimensions || 'Not specified'}
              />
              <DetailItem label="Door Type" value={lead.doorType} />
              <DetailItem
                label="City / Site Location"
                value={lead.city || 'Not specified'}
                icon={<MapPin className="h-3.5 w-3.5 text-slate-400" />}
              />
              <DetailItem
                label="Assigned To"
                value={lead.assignedTo || 'Unassigned'}
                icon={<User className="h-3.5 w-3.5 text-slate-400" />}
              />
              <DetailItem
                label="Next Follow-up"
                value={lead.nextFollowUp || 'Not scheduled'}
                icon={<Calendar className="h-3.5 w-3.5 text-slate-400" />}
              />
              <DetailItem
                label="Email"
                value={lead.email || 'Not provided'}
              />
              <DetailItem
                label="Last Updated (IST)"
                value={lead.updatedAt || lead.createdAt}
                icon={<Clock className="h-3.5 w-3.5 text-slate-400" />}
              />
            </dl>
          </div>

          {/* Notes + Add Note */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Notes &amp; Site Remarks
            </h3>
            <div className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-sm whitespace-pre-line text-slate-700">
              {lead.notes || 'No notes recorded yet for this lead.'}
            </div>

            <form onSubmit={handleNoteSubmit} className="mt-4 space-y-2.5">
              <label
                htmlFor="lead-note-input"
                className="block text-xs font-medium text-slate-600"
              >
                Add follow-up note (appended to lead notes &amp; AuditLog)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="lead-note-input"
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="e.g. Site engineer visit confirmed for Friday 11 AM"
                  className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#A37820] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/20"
                />
                <button
                  type="submit"
                  disabled={busy || !noteText.trim()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0B1120] px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-[#1E293B] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Recorded History */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Lead Audit History
            </h3>
            <span className="text-xs tabular-nums text-slate-500">
              {leadAudits.length} recorded
            </span>
          </div>

          {leadAudits.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No audit log rows matched {lead.id} yet.
            </p>
          ) : (
            <ol className="mt-4 space-y-3.5">
              {leadAudits.map((entry) => (
                <li
                  key={entry.id}
                  className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {entry.action}
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-500">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {entry.summary}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    By {entry.changedBy || 'Team'} • {entry.source}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900">
        {icon}
        <span>{value}</span>
      </dd>
    </div>
  );
}
