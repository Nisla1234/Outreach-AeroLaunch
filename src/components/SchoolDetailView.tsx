import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  History,
  Mail,
  MailCheck,
  MailPlus,
  MessageSquarePlus,
  RefreshCw,
  ShieldBan,
  Trash2,
} from 'lucide-react';
import type {
  AssignmentEmailLog,
  AuditLog,
  CivilianCheck,
  OutreachRecord,
  School,
  SchoolInput,
  SchoolNote,
  TeamMember,
} from '../types/domain';
import {
  canEmailSchool,
  getRecentOutreachWarning,
  sanitizeHttpUrl,
  todayIsoDate,
} from '../utils/outreachRules';
import {
  CivilianCheckBadge,
  getCivilianSelectClass,
  LastCheckedBadge,
  PriorityBadge,
  ReplyStatusBadge,
  SentBeforeCheckBadge,
  VerificationBadge,
} from './StatusBadge';

interface SchoolDetailViewProps {
  school: School;
  members: TeamMember[];
  outreach: OutreachRecord[];
  notes: SchoolNote[];
  auditLogs: AuditLog[];
  currentMember: TeamMember;
  canUndoCheck: boolean;
  latestAssignmentEmail?: AssignmentEmailLog | null;
  onResendAssignmentEmail?: () => Promise<AssignmentEmailLog>;
  onBack: () => void;
  onEditSchool: () => void;
  onDeleteSchool: () => Promise<void>;
  onPatchSchool: (updates: Partial<SchoolInput>) => Promise<School>;
  onMarkChecked: () => Promise<School>;
  onUndoCheck: () => Promise<School>;
  onOpenEmailModal: () => void;
  onOpenLogSentEmail: () => void;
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
  members,
  outreach,
  notes,
  auditLogs,
  currentMember,
  canUndoCheck,
  latestAssignmentEmail,
  onResendAssignmentEmail,
  onBack,
  onEditSchool,
  onDeleteSchool,
  onPatchSchool,
  onMarkChecked,
  onUndoCheck,
  onOpenEmailModal,
  onOpenLogSentEmail,
  onEditOutreach,
  onDeleteOutreach,
  onAddNote,
  onDeleteNote,
}: SchoolDetailViewProps) {
  const [noteInput, setNoteInput] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [confirmDeleteSchool, setConfirmDeleteSchool] = useState(false);

  const [nextActionDraft, setNextActionDraft] = useState(school.nextAction || '');
  const [civilianNoteDraft, setCivilianNoteDraft] = useState(school.civilianCheckNote || '');
  const [savingTask, setSavingTask] = useState(false);
  const [savedTask, setSavedTask] = useState(false);
  const [resendingMail, setResendingMail] = useState(false);
  const [savingCheck, setSavingCheck] = useState(false);
  const [savedCheck, setSavedCheck] = useState(false);
  const [savingCheckedSite, setSavingCheckedSite] = useState(false);
  const [savedCheckedSite, setSavedCheckedSite] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setNextActionDraft(school.nextAction || '');
    setCivilianNoteDraft(school.civilianCheckNote || '');
  }, [school.id, school.nextAction, school.civilianCheckNote]);

  const activeMembers = members.filter((m) => m.active);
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

  const triggerBadge = (setter: (val: boolean) => void) => {
    setter(true);
    window.setTimeout(() => setter(false), 2500);
  };

  const handleTaskPatch = async (updates: Partial<SchoolInput>) => {
    setActionError(null);
    setSavingTask(true);
    try {
      await onPatchSchool(updates);
      triggerBadge(setSavedTask);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save task changes.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleCivilianPatch = async (updates: Partial<SchoolInput>) => {
    setActionError(null);
    setSavingCheck(true);
    try {
      await onPatchSchool(updates);
      triggerBadge(setSavedCheck);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update civilian check.');
    } finally {
      setSavingCheck(false);
    }
  };

  const handleMarkCheckedClick = async () => {
    setActionError(null);
    setSavingCheckedSite(true);
    try {
      await onMarkChecked();
      triggerBadge(setSavedCheckedSite);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to mark website as checked.');
    } finally {
      setSavingCheckedSite(false);
    }
  };

  const handleUndoCheckClick = async () => {
    setActionError(null);
    setSavingCheckedSite(true);
    try {
      await onUndoCheck();
      triggerBadge(setSavedCheckedSite);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to undo check.');
    } finally {
      setSavingCheckedSite(false);
    }
  };

  const isCheckedToday = school.lastCheckedDate === todayIsoDate();

  const handleNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setActionError(null);
    setSubmittingNote(true);
    try {
      await onAddNote(noteInput);
      setNoteInput('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save note.');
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
    { label: 'Assigned to', value: school.owner || 'Unassigned' },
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

          {isCheckedToday ? (
            <div className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 text-white">
                <Check className="w-4 h-4" />
                Checked
              </span>
              {canUndoCheck && (
                <button
                  type="button"
                  disabled={savingCheckedSite}
                  onClick={handleUndoCheckClick}
                  className="px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 cursor-pointer"
                >
                  Undo
                </button>
              )}
              {savedCheckedSite && (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Saved
                </span>
              )}
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={savingCheckedSite}
                onClick={handleMarkCheckedClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {savingCheckedSite ? 'Saving...' : 'Mark as checked'}
              </button>
              {savedCheckedSite && (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Saved
                </span>
              )}
            </div>
          )}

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
            disabled={!emailEligibility.allowed && !isAdmin}
            onClick={onOpenLogSentEmail}
            title={
              emailEligibility.allowed
                ? 'Log an email already sent outside this app'
                : isAdmin
                ? 'Log a sent email (Admin override available if sent before civilian check)'
                : emailEligibility.reason ?? 'Blocked until civilian check is Cleared'
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <MailPlus className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
            Log a sent email
          </button>

          <div className="inline-flex flex-wrap items-center gap-2">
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
            {!emailEligibility.allowed && (
              <span
                data-testid="email-block-reason"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md px-2.5 py-1.5"
              >
                <ShieldBan className="w-3.5 h-3.5 shrink-0" />
                {emailEligibility.reason}
              </span>
            )}
          </div>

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

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-3.5 flex items-center justify-between gap-3 text-sm text-red-800 dark:text-red-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* School Header Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {school.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {school.country} · Updated by {school.updatedByName || school.updatedByEmail}
              {school.lastCheckedDate && (
                <> · Checked <span className="font-mono-tabular">{school.lastCheckedDate}</span> ({school.checkedBy || 'Team'})</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={school.priority} />
            <CivilianCheckBadge status={school.civilianCheck} />
            <VerificationBadge status={school.verificationStatus} />
            <LastCheckedBadge
              lastCheckedDate={school.lastCheckedDate}
              checkedBy={school.checkedBy}
            />
          </div>
        </div>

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

      {/* Inline Task & Civilian Check Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Assignment & Next Step
            </h2>
            {savedTask && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assigned to
              </span>
              <select
                aria-label="Assigned to"
                value={school.ownerEmail || ''}
                disabled={savingTask}
                onChange={(e) => {
                  const username = e.target.value;
                  const matched = members.find((m) => m.username === username);
                  handleTaskPatch({
                    owner: matched ? matched.displayName : '',
                    ownerEmail: matched ? matched.username : '',
                  });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.username}>
                    {m.displayName}
                  </option>
                ))}
                {school.owner &&
                  !activeMembers.some((m) => m.username === school.ownerEmail) && (
                    <option value={school.ownerEmail || school.owner}>
                      {school.owner}
                    </option>
                  )}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Due date
              </span>
              <input
                type="date"
                aria-label="Due date"
                value={school.dueDate || ''}
                disabled={savingTask}
                onChange={(e) => handleTaskPatch({ dueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Next action
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Next action"
                value={nextActionDraft}
                onChange={(e) => setNextActionDraft(e.target.value)}
                onBlur={(e) => {
                  if (e.target.value.trim() !== (school.nextAction || '')) {
                    handleTaskPatch({ nextAction: e.target.value.trim() });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleTaskPatch({ nextAction: nextActionDraft.trim() });
                  }
                }}
                placeholder="e.g. Confirm Part-147 approval and find admissions contact"
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={savingTask || nextActionDraft.trim() === (school.nextAction || '')}
                onClick={() => handleTaskPatch({ nextAction: nextActionDraft.trim() })}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Save
              </button>
            </div>
          </label>

          {latestAssignmentEmail && (school.ownerEmail || school.owner) && (
            <div
              className={`rounded-lg border px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                latestAssignmentEmail.status === 'sent'
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200'
              }`}
            >
              <div className="flex items-start gap-2">
                {latestAssignmentEmail.status === 'sent' ? (
                  <MailCheck className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-700 dark:text-red-400" />
                )}
                <span>
                  {latestAssignmentEmail.status === 'sent'
                    ? `Email sent to ${latestAssignmentEmail.recipientName} (${latestAssignmentEmail.recipientEmail})`
                    : `Email failed: ${latestAssignmentEmail.error || 'Delivery error'}`}
                </span>
              </div>
              {onResendAssignmentEmail && latestAssignmentEmail.status === 'failed' && (
                <button
                  type="button"
                  disabled={resendingMail}
                  onClick={async () => {
                    setResendingMail(true);
                    try {
                      await onResendAssignmentEmail();
                    } finally {
                      setResendingMail(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 hover:bg-red-100/60 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {resendingMail ? 'Resending...' : 'Resend'}
                </button>
              )}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Civilian Check (Civilian Orgs Only)
            </h2>
            {savedCheck && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </span>
              <select
                aria-label="Civilian check status"
                value={school.civilianCheck}
                disabled={savingCheck}
                onChange={(e) =>
                  handleCivilianPatch({
                    civilianCheck: e.target.value as CivilianCheck,
                    civilianCheckNote: civilianNoteDraft.trim(),
                  })
                }
                className={`w-full px-3 py-2 text-sm rounded-lg border transition-colors ${getCivilianSelectClass(
                  school.civilianCheck
                )}`}
              >
                <option value="Pending">Pending</option>
                <option value="Cleared">Cleared</option>
                <option value="Excluded">Excluded</option>
              </select>
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Civilian check note
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Civilian check note"
                  value={civilianNoteDraft}
                  onChange={(e) => setCivilianNoteDraft(e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value.trim() !== (school.civilianCheckNote || '')) {
                      handleCivilianPatch({ civilianCheckNote: e.target.value.trim() });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCivilianPatch({ civilianCheckNote: civilianNoteDraft.trim() });
                    }
                  }}
                  placeholder="Why Cleared or Excluded (e.g. civil commercial Part-147 MTO)"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={savingCheck || civilianNoteDraft.trim() === (school.civilianCheckNote || '')}
                  onClick={() => handleCivilianPatch({ civilianCheckNote: civilianNoteDraft.trim() })}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Military or military-linked organisations must be set to Excluded. Email outreach stays blocked until Civilian Check is Cleared.
          </p>
        </section>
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
                {field.label === 'Last Checked' ? (
                  <div className="pt-0.5 flex flex-wrap items-center gap-2">
                    <LastCheckedBadge
                      lastCheckedDate={school.lastCheckedDate}
                      checkedBy={school.checkedBy}
                    />
                    {school.lastCheckedDate && school.checkedBy && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                        by {school.checkedBy}
                      </span>
                    )}
                  </div>
                ) : field.url ? (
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Outreach Timeline ({schoolOutreach.length})
            </h2>
            <button
              type="button"
              disabled={!emailEligibility.allowed && !isAdmin}
              onClick={onOpenLogSentEmail}
              className="text-xs font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              + Log a sent email
            </button>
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
                    <div className="flex flex-col items-end gap-1">
                      <ReplyStatusBadge replyReceived={rec.replyReceived} />
                      {rec.sentBeforeCivilianCheck && (
                        <SentBeforeCheckBadge reason={rec.civilianOverrideReason} />
                      )}
                    </div>
                  </div>
                  {rec.sentBeforeCivilianCheck && rec.civilianOverrideReason && (
                    <div className="text-xs text-orange-700 dark:text-orange-300">
                      Override reason: {rec.civilianOverrideReason}
                    </div>
                  )}

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>
                      Assigned: {rec.owner} · Follow-up: <span className="font-mono-tabular">{rec.followUpDate}</span>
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
                    {log.actorName} (@{log.actorEmail})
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
