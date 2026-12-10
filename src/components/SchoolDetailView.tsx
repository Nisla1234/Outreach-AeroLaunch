import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  History,
  Mail,
  MessageSquarePlus,
  ShieldBan,
  Trash2,
} from 'lucide-react';
import type {
  AuditLog,
  OutreachRecord,
  School,
  SchoolNote,
  TeamMember,
} from '../types/domain';
import {
  canEmailSchool,
  getRecentOutreachWarning,
  sanitizeHttpUrl,
} from '../utils/outreachRules';
import {
  CivilianCheckBadge,
  PriorityBadge,
  ReplyStatusBadge,
  VerificationBadge,
} from './StatusBadge';

interface SchoolDetailViewProps {
  school: School;
  outreach: OutreachRecord[];
  notes: SchoolNote[];
  auditLogs: AuditLog[];
  currentMember: TeamMember;
  onBack: () => void;
  onEditSchool: () => void;
  onDeleteSchool: () => Promise<void>;
  onMarkChecked: () => Promise<void>;
  onOpenEmailModal: () => void;
  onEditOutreach: (record: OutreachRecord) => void;
  onDeleteOutreach: (record: OutreachRecord) => Promise<void>;
  onAddNote: (content: string) => Promise<void>;
  onDeleteNote: (note: SchoolNote) => Promise<void>;
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const dt = new Date(ts);
    return Number.isNaN(dt.getTime()) ? ts : dt.toLocaleString();
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return String(ts);
}

export function SchoolDetailView({
  school,
  outreach,
  notes,
  auditLogs,
  currentMember,
  onBack,
  onEditSchool,
  onDeleteSchool,
  onMarkChecked,
  onOpenEmailModal,
  onEditOutreach,
  onDeleteOutreach,
  onAddNote,
  onDeleteNote,
}: SchoolDetailViewProps) {
  const [noteInput, setNoteInput] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [confirmDeleteSchool, setConfirmDeleteSchool] = useState(false);

  const isAdmin = currentMember.role === 'Admin';
  const emailEligibility = canEmailSchool(school);
  const schoolOutreach = outreach
    .filter((o) => o.schoolId === school.id)
    .sort((a, b) => b.dateSent.localeCompare(a.dateSent));
  const recentWarning = getRecentOutreachWarning(school.id, outreach);

  const websiteUrl = sanitizeHttpUrl(school.websiteLink);
  const courseUrl = sanitizeHttpUrl(school.coursePageLink);
  const sourceUrl = sanitizeHttpUrl(school.sourceLink);
  const checkTargetUrl = websiteUrl || courseUrl || sourceUrl;

  const handleNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSubmittingNote(true);
    try {
      await onAddNote(noteInput);
      setNoteInput('');
    } finally {
      setSubmittingNote(false);
    }
  };

  const detailFields: Array<{ label: string; value: string; mono?: boolean; url?: string | null }> = [
    { label: 'Country', value: school.country },
    { label: 'Part-147 Approval Number', value: school.part147ApprovalNumber || 'Unconfirmed', mono: true },
    {
      label: 'Categories',
      value: `${school.categories.join(', ')}${school.categoriesNote ? ` (${school.categoriesNote})` : ''}`,
      mono: true,
    },
    { label: 'Basic Training Offered', value: school.basicTrainingOffered },
    { label: 'Duration', value: school.duration || 'Unconfirmed' },
    { label: 'Language', value: school.language || 'Unconfirmed' },
    { label: 'Fees', value: school.fees || 'Unconfirmed' },
    { label: 'International Students', value: school.internationalStudents },
    { label: 'Admissions Email', value: school.admissionsEmail || 'Unconfirmed' },
    { label: 'Partnership Contact', value: school.partnershipContact || 'Unconfirmed' },
    { label: 'Phone', value: school.phone || 'Unconfirmed', mono: true },
    { label: 'Owner', value: school.owner || 'Unassigned' },
    {
      label: 'Website Link',
      value: websiteUrl || 'Not recorded',
      url: websiteUrl,
    },
    {
      label: 'Course Page Link',
      value: courseUrl || 'Not recorded',
      url: courseUrl,
    },
    {
      label: 'Source Link',
      value: sourceUrl || 'Not recorded',
      url: sourceUrl,
    },
    {
      label: 'Last Checked',
      value: school.lastCheckedDate
        ? `${school.lastCheckedDate} by ${school.checkedBy || 'Team member'}`
        : 'Never checked',
      mono: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Schools
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {checkTargetUrl && (
            <a
              href={checkTargetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-4 h-4" />
              Check website
            </a>
          )}

          <button
            type="button"
            onClick={onMarkChecked}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Mark as checked
          </button>

          <button
            type="button"
            onClick={onEditSchool}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            Edit
          </button>

          <button
            type="button"
            disabled={!emailEligibility.allowed}
            onClick={onOpenEmailModal}
            title={emailEligibility.reason ?? 'Compose email draft'}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Mail className="w-4 h-4 text-[#F9A638]" />
            Email
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setConfirmDeleteSchool(true)}
              aria-label={`Delete ${school.name}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* School Header Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {school.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {school.country} · Updated by {school.updatedByName || school.updatedByEmail}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={school.priority} />
            <CivilianCheckBadge status={school.civilianCheck} />
            <VerificationBadge status={school.verificationStatus} />
          </div>
        </div>

        {!emailEligibility.allowed && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <ShieldBan className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{emailEligibility.reason}</span>
          </div>
        )}

        {emailEligibility.allowed && recentWarning.warned && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>{recentWarning.message}</span>
          </div>
        )}

        {confirmDeleteSchool && (
          <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-red-900 dark:text-red-200">
              Permanently delete {school.name}? This action is logged and cannot be undone.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSchool(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteSchool}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-700 hover:bg-red-800 text-white cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
          Institution Details
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {detailFields.map((field) => (
            <div key={field.label} className="space-y-0.5">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{field.label}</dt>
              <dd className={`text-sm text-slate-900 dark:text-slate-100 break-words ${field.mono ? 'font-mono-tabular' : ''}`}>
                {field.url ? (
                  <a
                    href={field.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#6A428C] dark:text-[#F9A638] hover:underline inline-flex items-center gap-1 break-all"
                  >
                    <span>{field.url}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  field.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Outreach Timeline */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Outreach Timeline ({schoolOutreach.length})
            </h2>
          </div>

          {schoolOutreach.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No outreach logged yet for this school.
            </p>
          ) : (
            <div className="space-y-4 divide-y divide-slate-200 dark:divide-slate-800">
              {schoolOutreach.map((rec) => (
                <div key={rec.id} className="pt-4 first:pt-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {rec.subject}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        Sent {rec.dateSent} by {rec.sentBy} to {rec.sentTo}
                      </div>
                    </div>
                    <ReplyStatusBadge replyReceived={rec.replyReceived} />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>
                      Owner: {rec.owner} · Follow-up: <span className="font-mono-tabular">{rec.followUpDate}</span>
                    </div>
                    {rec.replyReceived === 'Yes' && (
                      <div className="text-emerald-800 dark:text-emerald-300">
                        Reply ({rec.replyDate}): {rec.replySummary || 'No summary provided'}
                      </div>
                    )}
                    {rec.meetingDate && (
                      <div className="font-medium text-[#6A428C] dark:text-[#F9A638]">
                        Meeting scheduled: {rec.meetingDate}
                      </div>
                    )}
                    {rec.nextAction && <div>Next action: {rec.nextAction}</div>}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onEditOutreach(rec)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Update Reply / Meeting
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteOutreach(rec)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Shared Notes */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Team Notes ({notes.length})
          </h2>

          <form onSubmit={handleNoteSubmit} className="space-y-2">
            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Add verification findings, phone call notes, or contact details..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingNote || !noteInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-[#F9A638]" />
                {submittingNote ? 'Saving...' : 'Add Note'}
              </button>
            </div>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No notes yet.</p>
          ) : (
            <div className="space-y-3 divide-y divide-slate-200 dark:divide-slate-800">
              {notes.map((note) => (
                <div key={note.id} className="pt-3 first:pt-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{note.authorName}</span>
                    <div className="flex items-center gap-2">
                      <span>{formatTimestamp(note.createdAt)}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note)}
                          aria-label="Delete note"
                          className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                    {note.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Change History */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Change History ({auditLogs.length})
          </h2>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No recorded history yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {log.actorName} ({log.actorEmail})
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono-tabular">
                    {formatTimestamp(log.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{log.summary}</p>
                {log.changes.length > 0 && (
                  <ul className="text-xs text-slate-500 dark:text-slate-400 list-disc list-inside space-y-0.5">
                    {log.changes.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
