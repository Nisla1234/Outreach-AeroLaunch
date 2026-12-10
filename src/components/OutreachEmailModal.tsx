import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Mail, ShieldBan, X } from 'lucide-react';
import type { OutreachRecord, School, TeamMember } from '../types/domain';
import {
  addDaysIso,
  buildMailtoHref,
  canEmailSchool,
  getRecentOutreachWarning,
  todayIsoDate,
} from '../utils/outreachRules';

export interface LogOutreachInput {
  schoolId: string;
  owner: string;
  ownerEmail: string;
  dateSent: string;
  sentTo: string;
  subject: string;
  followUpDate: string;
  nextAction: string;
}

interface OutreachEmailModalProps {
  school: School;
  outreachList: OutreachRecord[];
  members: TeamMember[];
  currentMember: TeamMember;
  onClose: () => void;
  onConfirmSent: (input: LogOutreachInput) => Promise<void>;
}

export function OutreachEmailModal({
  school,
  outreachList,
  members,
  currentMember,
  onClose,
  onConfirmSent,
}: OutreachEmailModalProps) {
  const eligibility = canEmailSchool(school);
  const today = todayIsoDate();
  const recentWarning = getRecentOutreachWarning(school.id, outreachList, today);

  const defaultRecipient =
    school.admissionsEmail ||
    (school.partnershipContact.includes('@') ? school.partnershipContact : '');

  const [step, setStep] = useState<'compose' | 'confirm'>('compose');
  const [sentTo, setSentTo] = useState(defaultRecipient);
  const [subject, setSubject] = useState(`Part-147 Training Partnership — ${school.name}`);
  const [body, setBody] = useState(
    `Hello ${school.name} team,\n\nWe are reaching out from Aero Launch regarding basic Part-147 aircraft maintenance training partnerships.\n\nBest regards,\n${currentMember.displayName}`
  );
  const [dateSent, setDateSent] = useState(today);
  const [followUpDate, setFollowUpDate] = useState(addDaysIso(today, 7));
  const [ownerUsername, setOwnerUsername] = useState(school.ownerEmail || currentMember.username);
  const [nextAction, setNextAction] = useState('Follow up if no reply');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenMailApp = () => {
    setError(null);
    if (!eligibility.allowed) {
      setError(eligibility.reason);
      return;
    }
    if (!sentTo.trim()) {
      setError('Recipient email (Sent To) is required.');
      return;
    }
    if (!subject.trim()) {
      setError('Email subject is required.');
      return;
    }

    const href = buildMailtoHref({ to: sentTo, subject, body });
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setStep('confirm');
  };

  const handleConfirmYes = async () => {
    setError(null);
    setSaving(true);
    try {
      const ownerMember = members.find((m) => m.username === ownerUsername);
      await onConfirmSent({
        schoolId: school.id,
        owner: ownerMember?.displayName || school.owner || currentMember.displayName,
        ownerEmail: ownerMember?.username || currentMember.username,
        dateSent,
        sentTo: sentTo.trim(),
        subject: subject.trim(),
        followUpDate,
        nextAction: nextAction.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log outreach.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="email-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Email {school.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!eligibility.allowed ? (
            <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-4 flex items-start gap-3">
              <ShieldBan className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-red-800 dark:text-red-200">
                <p className="font-semibold">Outreach Email Blocked</p>
                <p>{eligibility.reason}</p>
              </div>
            </div>
          ) : (
            <>
              {recentWarning.warned && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-4 flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm text-amber-900 dark:text-amber-200">
                    <p className="font-semibold">Recent Outreach Warning (Last 14 Days)</p>
                    <p>{recentWarning.message}</p>
                  </div>
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300">
                  {error}
                </div>
              )}

              {step === 'compose' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sent To *</span>
                      <input
                        type="email"
                        value={sentTo}
                        onChange={(e) => setSentTo(e.target.value)}
                        placeholder="admissions@school.edu"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Owner</span>
                      <select
                        value={ownerUsername}
                        onChange={(e) => setOwnerUsername(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        {members
                          .filter((m) => m.active)
                          .map((m) => (
                            <option key={m.id} value={m.username}>
                              {m.displayName}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subject *</span>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Draft Message (opens in mail app)</span>
                    <textarea
                      rows={4}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Date Sent</span>
                      <input
                        type="date"
                        value={dateSent}
                        onChange={(e) => {
                          const nextDate = e.target.value;
                          setDateSent(nextDate);
                          if (nextDate) {
                            setFollowUpDate(addDaysIso(nextDate, 7));
                          }
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Follow-Up Date (Default +7 days)
                      </span>
                      <input
                        type="date"
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Next Action</span>
                    <input
                      type="text"
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenMailApp}
                      className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg cursor-pointer"
                    >
                      <Mail className="w-4 h-4 text-[#F9A638]" />
                      Open Draft in Mail App
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Did you send it?
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      We only log outreach in the shared tracker when you confirm the email was sent to{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">{sentTo}</span>.
                    </p>
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 font-mono-tabular">
                      <div>Sent by: {currentMember.displayName}</div>
                      <div>Subject: {subject}</div>
                      <div>Follow-up date: {followUpDate}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('compose')}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Back to Draft
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      No, Do Not Log
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleConfirmYes}
                      className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {saving ? 'Logging...' : 'Yes, Log Outreach'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
