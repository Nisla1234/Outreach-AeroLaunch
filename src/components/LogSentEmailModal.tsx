import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  MailPlus,
  ShieldAlert,
  ShieldBan,
  X,
} from 'lucide-react';
import type { OutreachRecord, School, TeamMember } from '../types/domain';
import {
  addDaysIso,
  canEmailSchool,
  getRecentOutreachWarning,
  todayIsoDate,
} from '../utils/outreachRules';

export interface LogSentEmailInput {
  schoolId: string;
  owner: string;
  ownerEmail: string;
  sentBy: string;
  sentByEmail: string;
  dateSent: string;
  sentTo: string;
  subject: string;
  followUpDate: string;
  nextAction: string;
  sentBeforeCivilianCheck?: boolean;
  civilianOverrideReason?: string;
}

interface LogSentEmailModalProps {
  schools: School[];
  initialSchool?: School | null;
  outreachList: OutreachRecord[];
  members: TeamMember[];
  currentMember: TeamMember;
  onOpenSchool: (schoolId: string) => void;
  onClose: () => void;
  onSave: (input: LogSentEmailInput) => Promise<void>;
}

function defaultSentToForSchool(school: School | null): string {
  if (!school) return '';
  if (school.admissionsEmail) return school.admissionsEmail;
  if (school.partnershipContact.includes('@')) return school.partnershipContact;
  return '';
}

export function LogSentEmailModal({
  schools,
  initialSchool,
  outreachList,
  members,
  currentMember,
  onOpenSchool,
  onClose,
  onSave,
}: LogSentEmailModalProps) {
  const activeMembers = members.filter((m) => m.active);
  const isAdmin = currentMember.role === 'Admin';

  const startingSchool = initialSchool ?? schools[0] ?? null;
  const [schoolId, setSchoolId] = useState(startingSchool?.id ?? '');
  const selectedSchool = schools.find((s) => s.id === schoolId) ?? null;

  const today = todayIsoDate();
  const [dateSent, setDateSent] = useState(today);
  const [followUpDate, setFollowUpDate] = useState(addDaysIso(today, 7));
  const [sentByUsername, setSentByUsername] = useState(currentMember.username);
  const [sentTo, setSentTo] = useState(defaultSentToForSchool(startingSchool));
  const [subject, setSubject] = useState(
    startingSchool ? `Part-147 Training Partnership — ${startingSchool.name}` : ''
  );
  const [nextAction, setNextAction] = useState(
    startingSchool?.nextAction || 'Follow up if no reply'
  );
  const [sentBeforeOverride, setSentBeforeOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSchool) return;
    setSentTo(defaultSentToForSchool(selectedSchool));
    setSubject(`Part-147 Training Partnership — ${selectedSchool.name}`);
    setNextAction(selectedSchool.nextAction || 'Follow up if no reply');
    setSentBeforeOverride(false);
    setOverrideReason('');
    setError(null);
  }, [selectedSchool?.id]);

  const eligibility = selectedSchool
    ? canEmailSchool(selectedSchool)
    : { allowed: false, reason: 'Select a school.' };
  const recentWarning = selectedSchool
    ? getRecentOutreachWarning(selectedSchool.id, outreachList, dateSent || today)
    : { warned: false, message: null };

  const adminOverrideValid =
    !eligibility.allowed && isAdmin && sentBeforeOverride && overrideReason.trim().length > 0;
  const canSubmit = Boolean(selectedSchool) && (eligibility.allowed || adminOverrideValid);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedSchool) {
      setError('Please select a school.');
      return;
    }
    if (!eligibility.allowed && !adminOverrideValid) {
      setError(eligibility.reason);
      return;
    }
    if (!sentTo.trim()) {
      setError('Sent to email address is required.');
      return;
    }
    if (!subject.trim()) {
      setError('Subject is required.');
      return;
    }
    if (!dateSent || !followUpDate) {
      setError('Date sent and follow-up date are required.');
      return;
    }

    const senderMember = members.find((m) => m.username === sentByUsername);
    const ownerMember = members.find((m) => m.username === selectedSchool.ownerEmail);

    setSaving(true);
    try {
      await onSave({
        schoolId: selectedSchool.id,
        owner:
          ownerMember?.displayName ||
          selectedSchool.owner ||
          senderMember?.displayName ||
          currentMember.displayName,
        ownerEmail:
          ownerMember?.username ||
          selectedSchool.ownerEmail ||
          senderMember?.username ||
          currentMember.username,
        sentBy: senderMember?.displayName || currentMember.displayName,
        sentByEmail: senderMember?.username || currentMember.username,
        dateSent,
        sentTo: sentTo.trim(),
        subject: subject.trim(),
        followUpDate,
        nextAction: nextAction.trim(),
        sentBeforeCivilianCheck: !eligibility.allowed && adminOverrideValid ? true : undefined,
        civilianOverrideReason:
          !eligibility.allowed && adminOverrideValid ? overrideReason.trim() : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log sent email.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-sent-email-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MailPlus className="w-5 h-5 text-[#6A428C] dark:text-[#F9A638]" />
            <h2 id="log-sent-email-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Log a Sent Email
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Record an email that was already sent outside this app so team follow-ups and reports stay up to date.
          </p>

          {!initialSchool && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">School *</span>
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.country}) — Civilian Check: {s.civilianCheck}
                  </option>
                ))}
              </select>
            </label>
          )}

          {selectedSchool && !eligibility.allowed && (
            <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3.5 space-y-3 text-xs sm:text-sm text-red-900 dark:text-red-200">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <ShieldBan className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
                  <div>
                    <div className="font-semibold">{eligibility.reason}</div>
                    <div className="text-xs text-red-800/80 dark:text-red-300/90 mt-0.5">
                      Current status: Civilian Check is <strong>{selectedSchool.civilianCheck}</strong>, Priority is <strong>{selectedSchool.priority}</strong>.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSchool(selectedSchool.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 text-[#6A428C] dark:text-[#F9A638] hover:bg-red-100/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Open school to update check
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {isAdmin && (
                <div className="pt-2.5 border-t border-red-200 dark:border-red-900 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-orange-900 dark:text-orange-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sentBeforeOverride}
                      onChange={(e) => setSentBeforeOverride(e.target.checked)}
                      className="rounded border-orange-400 text-[#6A428C] focus:ring-[#6A428C]"
                    />
                    <ShieldAlert className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                    <span>Admin override: Email was already sent before civilian check</span>
                  </label>
                  {sentBeforeOverride && (
                    <input
                      type="text"
                      required
                      aria-label="Reason for recording before civilian check"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Enter reason (required) — will be tagged 'Sent before civilian check'"
                      className="w-full px-3 py-1.5 text-xs rounded-md border border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {selectedSchool && eligibility.allowed && recentWarning.warned && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{recentWarning.message}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Date Sent *</span>
              <input
                type="date"
                required
                value={dateSent}
                onChange={(e) => {
                  const next = e.target.value;
                  setDateSent(next);
                  if (next) setFollowUpDate(addDaysIso(next, 7));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sent By *</span>
              <select
                value={sentByUsername}
                onChange={(e) => setSentByUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.username}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sent To *</span>
              <input
                type="email"
                required
                value={sentTo}
                onChange={(e) => setSentTo(e.target.value)}
                placeholder="admissions@school.edu"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Follow-Up Date *</span>
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subject *</span>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject line"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Next Action</span>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Call if no reply"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !canSubmit}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[#F9A638]" />
              {saving ? 'Saving...' : 'Save Sent Email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
