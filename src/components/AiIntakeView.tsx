import {
  Bot,
  Check,
  Code2,
  Copy,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { DoorType, LiftType, SheetConnection, TektonLead } from '../types';
import {
  buildAppsScriptSnippet,
  CAPACITY_OPTIONS,
  DEFAULT_SPREADSHEET_ID,
  DOOR_TYPES,
  FLOOR_OPTIONS,
  formatInr,
  formatIstTimestamp,
  generateTektonLeadId,
  LIFT_TYPES,
} from '../utils/tekton';

interface AiIntakeViewProps {
  sheetConnection: SheetConnection | null;
  userEmail: string;
  busy: boolean;
  onSaveAiLead: (lead: TektonLead) => Promise<void>;
}

interface ChatStep {
  key: keyof DraftState;
  prompt: string;
  placeholder: string;
  options?: string[];
  required?: boolean;
  inputType?: 'text' | 'tel' | 'email' | 'number';
}

interface DraftState {
  customerName: string;
  phone: string;
  email: string;
  city: string;
  companyOrProject: string;
  liftType: string;
  floors: string;
  capacity: string;
  shaftDimensions: string;
  doorType: string;
  estimatedValueInr: string;
  notes: string;
}

const INITIAL_DRAFT: DraftState = {
  customerName: '',
  phone: '',
  email: '',
  city: '',
  companyOrProject: '',
  liftType: 'Home Lift',
  floors: 'G+2 (3 Stops)',
  capacity: '4 Passengers (272 kg)',
  shaftDimensions: '',
  doorType: 'Auto Center Opening',
  estimatedValueInr: '',
  notes: '',
};

const CHAT_STEPS: ChatStep[] = [
  {
    key: 'customerName',
    prompt:
      'Welcome to Tekton Elevators AI Lead Assistant. What is the customer or architect name?',
    placeholder: 'e.g. Karthik Sundaram',
    required: true,
  },
  {
    key: 'phone',
    prompt: 'Great. What is the best phone or WhatsApp number for follow-up?',
    placeholder: 'e.g. +91 98400 12345',
    required: true,
    inputType: 'tel',
  },
  {
    key: 'city',
    prompt: 'Which city or site location is this elevator project in?',
    placeholder: 'e.g. Anna Nagar, Chennai',
  },
  {
    key: 'liftType',
    prompt: 'Which type of elevator or lift are they looking for?',
    placeholder: 'Choose or type lift type',
    options: LIFT_TYPES,
  },
  {
    key: 'floors',
    prompt: 'How many floors / stops does the building have?',
    placeholder: 'Choose or type stops',
    options: FLOOR_OPTIONS,
  },
  {
    key: 'capacity',
    prompt: 'What passenger or load capacity is needed?',
    placeholder: 'Choose capacity',
    options: CAPACITY_OPTIONS,
  },
  {
    key: 'shaftDimensions',
    prompt:
      'Any shaft dimensions from the Tekton Designer page? (Type "Skip" if pending site visit)',
    placeholder: 'e.g. 1500mm x 1500mm',
  },
  {
    key: 'doorType',
    prompt: 'Preferred door finish / opening type?',
    placeholder: 'Choose door type',
    options: DOOR_TYPES,
  },
  {
    key: 'estimatedValueInr',
    prompt:
      'Estimated budget in INR (₹)? Enter numbers only, or type 0 if TBD.',
    placeholder: 'e.g. 1250000',
    inputType: 'number',
  },
  {
    key: 'notes',
    prompt:
      'Any extra details (email, project name, timeline, pit depth)? Enter below to review and save to Google Sheets.',
    placeholder: 'e.g. Villa handover in 4 months',
  },
];

interface ChatBubble {
  sender: 'bot' | 'user';
  text: string;
}

export function AiIntakeView({
  sheetConnection,
  userEmail,
  busy,
  onSaveAiLead,
}: AiIntakeViewProps) {
  const [activeTab, setActiveTab] = useState<'chatbot' | 'channels'>('chatbot');
  const [stepIdx, setStepIdx] = useState(0);
  const [draft, setDraft] = useState<DraftState>(INITIAL_DRAFT);
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatBubble[]>([
    { sender: 'bot', text: CHAT_STEPS[0].prompt },
  ]);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const spreadsheetId = sheetConnection?.spreadsheetId || DEFAULT_SPREADSHEET_ID;
  const scriptText = useMemo(
    () => buildAppsScriptSnippet(spreadsheetId),
    [spreadsheetId]
  );

  const samplePayload = useMemo(
    () =>
      JSON.stringify(
        {
          customerName: 'Ar. Meena Krishnan',
          companyOrProject: 'Villa Aurelia',
          phone: '+91 98401 22334',
          email: 'meena@example.com',
          city: 'ECR, Chennai',
          source: 'Designer Page',
          priority: 'High',
          liftType: 'Glass Panoramic Lift',
          floors: 'G+3 (4 Stops)',
          capacity: '6 Passengers (408 kg)',
          shaftDimensions: '1600mm x 1700mm',
          doorType: 'Panoramic Glass',
          estimatedValueInr: 1850000,
          notes: 'Submitted from www.tektonelevators.com designer configurator',
        },
        null,
        2
      ),
    []
  );

  const isComplete = stepIdx >= CHAT_STEPS.length;
  const currentStep = CHAT_STEPS[stepIdx];

  const handleAdvance = (raw: string) => {
    if (!currentStep) return;
    const trimmed = raw.trim();
    if (currentStep.required && !trimmed) {
      setError('Please enter a value to continue.');
      return;
    }
    setError('');

    const normalized =
      currentStep.key === 'shaftDimensions' && trimmed.toLowerCase() === 'skip'
        ? ''
        : trimmed;

    const nextDraft = { ...draft, [currentStep.key]: normalized };
    setDraft(nextDraft);
    setInputValue('');

    const nextIdx = stepIdx + 1;
    const nextMessages: ChatBubble[] = [
      ...messages,
      { sender: 'user', text: trimmed || 'Skipped' },
    ];
    if (nextIdx < CHAT_STEPS.length) {
      nextMessages.push({ sender: 'bot', text: CHAT_STEPS[nextIdx].prompt });
    } else {
      nextMessages.push({
        sender: 'bot',
        text: `All set! Review the summary for ${nextDraft.customerName} on the right and click "Save AI Chatbot Lead to Sheet".`,
      });
    }
    setMessages(nextMessages);
    setStepIdx(nextIdx);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleAdvance(inputValue);
  };

  const handleReset = () => {
    setDraft(INITIAL_DRAFT);
    setStepIdx(0);
    setInputValue('');
    setError('');
    setMessages([{ sender: 'bot', text: CHAT_STEPS[0].prompt }]);
  };

  const handleSave = async () => {
    const now = formatIstTimestamp();
    const numericVal = Math.max(
      0,
      Math.round(Number(String(draft.estimatedValueInr).replace(/[^0-9.]/g, '')) || 0)
    );
    const lead: TektonLead = {
      id: generateTektonLeadId(),
      createdAt: now,
      updatedAt: now,
      customerName: draft.customerName.trim(),
      companyOrProject: draft.companyOrProject.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      city: draft.city.trim(),
      source: 'AI Chatbot',
      status: 'New',
      priority: 'Medium',
      liftType: (draft.liftType as LiftType) || 'Home Lift',
      floors: draft.floors || 'TBD',
      capacity: draft.capacity || 'TBD',
      shaftDimensions: draft.shaftDimensions.trim(),
      doorType: (draft.doorType as DoorType) || 'Not Decided',
      estimatedValueInr: numericVal,
      assignedTo: userEmail.split('@')[0] || '',
      nextFollowUp: '',
      notes: draft.notes.trim(),
      lastAction: 'Captured via AI Chatbot intake',
    };
    await onSaveAiLead(lead);
    handleReset();
  };

  const copyText = async (text: string, which: 'script' | 'payload') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'script') {
        setCopiedScript(true);
        setTimeout(() => setCopiedScript(false), 1800);
      } else {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 1800);
      }
    } catch {
      // clipboard fallback not needed
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('chatbot')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition ${
              activeTab === 'chatbot'
                ? 'bg-[#0B1120] text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Bot className="h-4 w-4" />
            AI Chatbot Intake
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('channels')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition ${
              activeTab === 'channels'
                ? 'bg-[#0B1120] text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Code2 className="h-4 w-4" />
            Designer &amp; Channel Webhooks
          </button>
        </div>
      </div>

      {activeTab === 'chatbot' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          {/* Conversation column */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-3">
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#0B1120] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C89B3C]/20 text-[#E6C574]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">
                    Tekton AI Lead Assistant
                  </h2>
                  <p className="text-xs text-slate-300">
                    Saves directly to Google Sheets as source: AI Chatbot
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>

            <div className="max-h-[380px] min-h-[280px] flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#0B1120] text-white'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>

            {!isComplete && currentStep && (
              <div className="border-t border-slate-100 bg-slate-50/70 p-4">
                {currentStep.options && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {currentStep.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAdvance(opt)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#A37820] hover:bg-[#F8F3E6]"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="flex gap-2">
                  <input
                    type={currentStep.inputType || 'text'}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={currentStep.placeholder}
                    className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#A37820] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/20"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0B1120] px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-[#1E293B]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Next
                  </button>
                </form>
                {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
              </div>
            )}
          </div>

          {/* Live Captured Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Captured Lead Preview
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Step {Math.min(stepIdx + 1, CHAT_STEPS.length)} of{' '}
              {CHAT_STEPS.length} • Source: AI Chatbot
            </p>

            <dl className="mt-4 space-y-2.5 text-sm">
              <SummaryRow label="Customer" value={draft.customerName} />
              <SummaryRow label="Phone" value={draft.phone} />
              <SummaryRow label="City" value={draft.city} />
              <SummaryRow label="Lift Type" value={draft.liftType} />
              <SummaryRow label="Floors" value={draft.floors} />
              <SummaryRow label="Capacity" value={draft.capacity} />
              <SummaryRow label="Shaft Size" value={draft.shaftDimensions} />
              <SummaryRow label="Door Type" value={draft.doorType} />
              <SummaryRow
                label="Budget (INR)"
                value={
                  draft.estimatedValueInr
                    ? formatInr(Number(draft.estimatedValueInr) || 0)
                    : ''
                }
              />
              <SummaryRow label="Notes" value={draft.notes} />
            </dl>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={
                  busy || !draft.customerName.trim() || !draft.phone.trim()
                }
                onClick={handleSave}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-4 text-sm font-semibold text-[#0B1120] hover:bg-[#B88B2E] disabled:opacity-50"
              >
                {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
                Save AI Chatbot Lead to Sheet
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500">
                Creates a row in Leads, writes an AuditLog entry, and notifies
                your team.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Connect Tekton Designer Page, Website, Instagram &amp; External
              Chatbots
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Paste this free Google Apps Script inside your linked Google Sheet
              (Extensions → Apps Script → Deploy as Web App) to auto-append
              every inquiry from{' '}
              <span className="font-medium text-slate-900">
                www.tektonelevators.com
              </span>
              , Instagram lead forms, or external chatbots into the same{' '}
              <span className="font-medium text-slate-900">Leads</span> and{' '}
              <span className="font-medium text-slate-900">AuditLog</span> tabs
              with instant email alerts.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Spreadsheet ID:{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                  {spreadsheetId}
                </code>
              </span>
              <button
                type="button"
                onClick={() => copyText(scriptText, 'script')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedScript ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Script
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Apps Script
                  </>
                )}
              </button>
            </div>

            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-[#0B1120] p-4 font-mono text-xs leading-relaxed text-slate-200">
              {scriptText}
            </pre>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Sample JSON Payload (Designer Page / Webhook)
                </h3>
                <p className="text-xs text-slate-500">
                  Supported sources: Walk-in, Incoming Call, Instagram, Google
                  Website, Designer Page, AI Chatbot
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(samplePayload, 'payload')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedPayload ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied JSON
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
              {samplePayload}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-b-0">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="max-w-[65%] break-words text-right text-xs font-medium text-slate-900">
        {value || <span className="text-slate-400">—</span>}
      </dd>
    </div>
  );
}
