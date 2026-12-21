import React, { useEffect, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import {
  DoorType,
  LiftType,
  TektonLead,
  TektonLeadSource,
  TektonLeadStatus,
  TektonPriority,
} from '../types';
import {
  CAPACITY_OPTIONS,
  DOOR_TYPES,
  FLOOR_OPTIONS,
  formatInr,
  LIFT_TYPES,
  TEKTON_PRIORITIES,
  TEKTON_SOURCES,
  TEKTON_STATUSES,
  todayIsoDate,
  validateTektonLead,
} from '../utils/tekton';

interface TektonLeadFormProps {
  initialLead?: TektonLead | null;
  defaultSource?: TektonLeadSource;
  isSaving: boolean;
  onCancel?: () => void;
  onSubmit: (
    data: Omit<TektonLead, 'id' | 'rowNumber' | 'createdAt' | 'updatedAt' | 'lastAction'>,
    existingLead?: TektonLead
  ) => Promise<void>;
}

export default function TektonLeadForm({
  initialLead,
  defaultSource = 'Walk-in',
  isSaving,
  onCancel,
  onSubmit,
}: TektonLeadFormProps) {
  const [customerName, setCustomerName] = useState('');
  const [companyOrProject, setCompanyOrProject] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Chennai');
  const [source, setSource] = useState<TektonLeadSource>(defaultSource);
  const [status, setStatus] = useState<TektonLeadStatus>('New');
  const [priority, setPriority] = useState<TektonPriority>('Medium');
  const [liftType, setLiftType] = useState<LiftType>('Home Lift');
  const [floors, setFloors] = useState('G+2 (3 Stops)');
  const [capacity, setCapacity] = useState('6 Passengers (408 kg)');
  const [shaftDimensions, setShaftDimensions] = useState('');
  const [doorType, setDoorType] = useState<DoorType>('Auto Center Opening');
  const [estimatedValueInr, setEstimatedValueInr] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialLead) {
      setCustomerName(initialLead.customerName);
      setCompanyOrProject(initialLead.companyOrProject);
      setPhone(initialLead.phone);
      setEmail(initialLead.email);
      setCity(initialLead.city);
      setSource(initialLead.source);
      setStatus(initialLead.status);
      setPriority(initialLead.priority);
      setLiftType(initialLead.liftType);
      setFloors(initialLead.floors);
      setCapacity(initialLead.capacity);
      setShaftDimensions(initialLead.shaftDimensions);
      setDoorType(initialLead.doorType);
      setEstimatedValueInr(
        initialLead.estimatedValueInr > 0 ? String(initialLead.estimatedValueInr) : ''
      );
      setAssignedTo(initialLead.assignedTo);
      setNextFollowUp(initialLead.nextFollowUp);
      setNotes(initialLead.notes);
    } else {
      setSource(defaultSource);
    }
    setErrors({});
  }, [initialLead, defaultSource]);

  const numericValue = estimatedValueInr.trim() === '' ? 0 : Number(estimatedValueInr);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateTektonLead({
      customerName,
      phone,
      email,
      estimatedValueInr: numericValue,
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    await onSubmit(
      {
        customerName: customerName.trim(),
        companyOrProject: companyOrProject.trim(),
        phone: phone.trim(),
        email: email.trim(),
        city: city.trim(),
        source,
        status,
        priority,
        liftType,
        floors,
        capacity,
        shaftDimensions: shaftDimensions.trim(),
        doorType,
        estimatedValueInr: numericValue,
        assignedTo: assignedTo.trim(),
        nextFollowUp,
        notes: notes.trim(),
      },
      initialLead || undefined
    );

    if (!initialLead) {
      setCustomerName('');
      setCompanyOrProject('');
      setPhone('');
      setEmail('');
      setShaftDimensions('');
      setEstimatedValueInr('');
      setNotes('');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-4xl space-y-6 rounded-lg border border-slate-200 bg-white p-6"
      noValidate
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {initialLead ? `Edit Lead · ${initialLead.id}` : 'Create New Tekton Lead'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {initialLead
              ? 'Changes update the Google Sheet row and record an entry in AuditLog.'
              : 'Saves instantly to your Google Sheet Leads tab and logs creation in AuditLog.'}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        )}
      </div>

      {/* Quick Source Selector */}
      <div>
        <span className="mb-2 block text-xs font-semibold text-slate-700">
          Lead Source
        </span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lead source">
          {TEKTON_SOURCES.map((src) => {
            const active = source === src;
            return (
              <button
                key={src}
                type="button"
                aria-pressed={active}
                onClick={() => setSource(src)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0B1120] bg-[#0B1120] text-[#C89B3C]'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                {src}
              </button>
            );
          })}
        </div>
      </div>

      {/* Customer & Contact */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="tk-name" className="mb-1 block text-xs font-medium text-slate-700">
            Customer Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="tk-name"
            type="text"
            value={customerName}
            onChange={(e) => {
              setCustomerName(e.target.value);
              if (errors.customerName) setErrors((p) => ({ ...p, customerName: '' }));
            }}
            placeholder="e.g. Ramesh Kumar"
            className={`w-full rounded-md border px-3 py-2 text-sm focus:border-amber-700 focus:outline-none ${
              errors.customerName ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.customerName && (
            <p className="mt-1 text-xs text-rose-700">{errors.customerName}</p>
          )}
        </div>

        <div>
          <label htmlFor="tk-phone" className="mb-1 block text-xs font-medium text-slate-700">
            Phone / WhatsApp <span className="text-rose-600">*</span>
          </label>
          <input
            id="tk-phone"
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
            }}
            placeholder="+91 98400 00000"
            className={`w-full rounded-md border px-3 py-2 font-mono text-sm focus:border-amber-700 focus:outline-none ${
              errors.phone ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.phone && <p className="mt-1 text-xs text-rose-700">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="tk-email" className="mb-1 block text-xs font-medium text-slate-700">
            Email
          </label>
          <input
            id="tk-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((p) => ({ ...p, email: '' }));
            }}
            placeholder="customer@email.com"
            className={`w-full rounded-md border px-3 py-2 text-sm focus:border-amber-700 focus:outline-none ${
              errors.email ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.email && <p className="mt-1 text-xs text-rose-700">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="tk-project" className="mb-1 block text-xs font-medium text-slate-700">
            Company / Villa / Project Name
          </label>
          <input
            id="tk-project"
            type="text"
            value={companyOrProject}
            onChange={(e) => setCompanyOrProject(e.target.value)}
            placeholder="e.g. Emerald Residency"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="tk-city" className="mb-1 block text-xs font-medium text-slate-700">
            City / Site Location
          </label>
          <input
            id="tk-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Chennai, Bengaluru, Coimbatore..."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="tk-assigned" className="mb-1 block text-xs font-medium text-slate-700">
            Assigned Sales Executive
          </label>
          <input
            id="tk-assigned"
            type="text"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            placeholder="e.g. Karthik / Sales Team"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Elevator Technical Specs */}
      <div className="border-t border-slate-200 pt-5">
        <h3 className="mb-3 text-xs font-semibold text-slate-700">
          Lift Requirements (Optional — matches Tekton Designer specs)
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="tk-lift" className="mb-1 block text-xs font-medium text-slate-700">
              Lift Type
            </label>
            <select
              id="tk-lift"
              value={liftType}
              onChange={(e) => setLiftType(e.target.value as LiftType)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
            >
              {LIFT_TYPES.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tk-floors" className="mb-1 block text-xs font-medium text-slate-700">
              Floors / Stops
            </label>
            <select
              id="tk-floors"
              value={floors}
              onChange={(e) => setFloors(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
            >
              {FLOOR_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tk-cap" className="mb-1 block text-xs font-medium text-slate-700">
              Capacity
            </label>
            <select
              id="tk-cap"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
            >
              {CAPACITY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tk-shaft" className="mb-1 block text-xs font-medium text-slate-700">
              Shaft Dimensions (W × D)
            </label>
            <input
              id="tk-shaft"
              type="text"
              value={shaftDimensions}
              onChange={(e) => setShaftDimensions(e.target.value)}
              placeholder="e.g. 1500 × 1500 mm"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tk-door" className="mb-1 block text-xs font-medium text-slate-700">
              Door Type
            </label>
            <select
              id="tk-door"
              value={doorType}
              onChange={(e) => setDoorType(e.target.value as DoorType)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
            >
              {DOOR_TYPES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tk-inr" className="mb-1 block text-xs font-medium text-slate-700">
              Estimated Value (₹ INR)
            </label>
            <input
              id="tk-inr"
              type="number"
              min="0"
              step="1000"
              value={estimatedValueInr}
              onChange={(e) => setEstimatedValueInr(e.target.value)}
              placeholder="e.g. 1250000"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-amber-700 focus:outline-none"
            />
            {numericValue > 0 && (
              <p className="mt-1 font-mono text-[11px] text-amber-800">
                {formatInr(numericValue)}
              </p>
            )}
            {errors.estimatedValueInr && (
              <p className="mt-1 text-xs text-rose-700">{errors.estimatedValueInr}</p>
            )}
          </div>
        </div>
      </div>

      {/* Status, Priority, Follow-up, Notes */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
        <div>
          <label htmlFor="tk-status" className="mb-1 block text-xs font-medium text-slate-700">
            Lead Status
          </label>
          <select
            id="tk-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as TektonLeadStatus)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          >
            {TEKTON_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tk-priority" className="mb-1 block text-xs font-medium text-slate-700">
            Priority
          </label>
          <select
            id="tk-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TektonPriority)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          >
            {TEKTON_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tk-followup" className="mb-1 block text-xs font-medium text-slate-700">
            Next Follow-up Date
          </label>
          <input
            id="tk-followup"
            type="date"
            value={nextFollowUp}
            onChange={(e) => setNextFollowUp(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="tk-notes" className="mb-1 block text-xs font-medium text-slate-700">
            Requirement Notes / Site Remarks
          </label>
          <textarea
            id="tk-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Construction stage, site visit timing, pit depth, designer reference, or customer remarks..."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-md bg-[#0B1120] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#131C2E] disabled:opacity-60"
        >
          <Save className="h-4 w-4 text-[#C89B3C]" />
          {isSaving
            ? 'Saving to Google Sheet...'
            : initialLead
            ? 'Save & Update Sheet'
            : 'Save Lead to Sheet'}
        </button>
      </div>
    </form>
  );
}
