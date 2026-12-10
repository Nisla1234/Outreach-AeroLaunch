import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  History,
  Mail,
  MailCheck,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_USERNAME,
  type AssignmentEmailLog,
  type AuditLog,
  type MemberRole,
  type School,
  type TeamMember,
} from '../types/domain';
import { RoleBadge } from './StatusBadge';

interface TeamViewProps {
  members: TeamMember[];
  schools: School[];
  auditLogs: AuditLog[];
  assignmentEmailLogs: AssignmentEmailLog[];
  currentMember: TeamMember;
  onAddMember: (input: {
    displayName: string;
    email: string;
    role: MemberRole;
    password?: string;
  }) => Promise<void>;
  onUpdateMember: (
    member: TeamMember,
    updates: { displayName: string; email?: string; role: MemberRole; active: boolean; password?: string }
  ) => Promise<void>;
  onRemoveMember: (usernameId: string) => Promise<void>;
  onSendTestEmail: () => Promise<AssignmentEmailLog>;
  onResendAssignmentEmail: (schoolId: string) => Promise<AssignmentEmailLog>;
  onOpenSchool: (schoolId: string) => void;
}

function formatTs(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const dt = new Date(ts);
    return Number.isNaN(dt.getTime()) ? ts : dt.toLocaleString();
  }
  return String(ts);
}

export function TeamView({
  members,
  schools,
  auditLogs,
  assignmentEmailLogs,
  currentMember,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onSendTestEmail,
  onResendAssignmentEmail,
  onOpenSchool,
}: TeamViewProps) {
  const isAdmin = currentMember.role === 'Admin';
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<MemberRole>('Member');
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<AssignmentEmailLog | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Name is required.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password && password.length < 4) {
      setError('Password must be at least 4 characters if set.');
      return;
    }
    if (
      members.some(
        (m) =>
          (m.email && m.email.toLowerCase() === cleanEmail) ||
          m.username.toLowerCase() === cleanEmail
      )
    ) {
      setError('This email is already in the team list.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddMember({
        displayName: cleanName,
        email: cleanEmail,
        role,
        password: password || undefined,
      });
      setDisplayName('');
      setEmail('');
      setPassword('');
      setRole('Member');
      setSavedMsg(`Saved — ${cleanName} added to team and Assigned To dropdowns.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (m: TeamMember) => {
    setEditingMemberId(m.id);
    setEditName(m.displayName);
    setEditEmail(m.email || '');
    setEditError(null);
  };

  const handleSaveEdit = async (target: TeamMember) => {
    setEditError(null);
    const cleanName = editName.trim();
    const cleanEmail = editEmail.trim().toLowerCase();
    if (!cleanName) {
      setEditError('Name is required.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEditError('Please enter a valid email address.');
      return;
    }
    setSavingEdit(true);
    try {
      await onUpdateMember(target, {
        displayName: cleanName,
        email: cleanEmail,
        role: target.role,
        active: target.active,
      });
      setEditingMemberId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update member.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSendTest = async () => {
    setTestingEmail(true);
    setTestResult(null);
    try {
      const log = await onSendTestEmail();
      setTestResult(log);
    } catch (err) {
      setTestResult({
        id: 'test-err',
        type: 'test',
        schoolId: '',
        schoolName: 'Test Email',
        date: '',
        time: '',
        sentAt: new Date().toISOString(),
        recipientName: currentMember.displayName,
        recipientEmail: currentMember.email,
        recipientUsername: currentMember.username,
        senderName: currentMember.displayName,
        senderUsername: currentMember.username,
        subject: 'Test email',
        status: 'failed',
        error: err instanceof Error ? err.message : 'Failed to send test email.',
      });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleResendLog = async (log: AssignmentEmailLog) => {
    if (!log.schoolId) return;
    setResendingId(log.id);
    try {
      await onResendAssignmentEmail(log.schoolId);
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Team & Assignment Emails
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Team members, email notification settings, assignment email log, and change history.
        </p>
      </div>

      {/* Automatic Assignment Email Test Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Assignment Email Notifications
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Automatic notifications are sent via Gmail SMTP when a school is assigned to a team member. Your Team email:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {currentMember.email || 'Not set (add your email below)'}
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={testingEmail}
            onClick={handleSendTest}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#F9A638]" />
            {testingEmail ? 'Sending test email...' : 'Send test email to me'}
          </button>
        </div>

        {testResult && (
          <div
            role={testResult.status === 'failed' ? 'alert' : 'status'}
            className={`rounded-lg border px-4 py-3 text-sm flex items-start gap-2.5 ${
              testResult.status === 'sent'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200'
            }`}
          >
            {testResult.status === 'sent' ? (
              <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
            )}
            <span>
              {testResult.status === 'sent'
                ? `Test email sent to ${testResult.recipientEmail}.`
                : `Test email failed: ${testResult.error || 'Unknown error'}`}
            </span>
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Add Team Member
              </h2>
            </div>
            {savedMsg && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {savedMsg}
              </span>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Name *</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Alice Smith"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Email *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@aerolaunch.net"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Member">Member (Add & Update)</option>
                <option value="Admin">Admin (Manage Team & Delete)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sign-In Password (optional)
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Optional (min 4 chars)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Add Member'}
            </button>
          </form>
        </section>
      )}

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Approved Members ({members.length})
            </h2>
          </div>
        </div>

        {editError && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-2.5 text-xs text-red-800 dark:text-red-300"
          >
            {editError}
          </div>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((m) => {
            const isPrimaryAdmin =
              m.username.toLowerCase() === DEFAULT_ADMIN_USERNAME.toLowerCase() ||
              m.id === currentMember.id;
            const isEditingThis = editingMemberId === m.id;
            return (
              <div
                key={m.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
                {isEditingThis ? (
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Edit name for ${m.username}`}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Display name"
                      className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="email"
                      aria-label={`Edit email for ${m.username}`}
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="member@company.com"
                      className="w-56 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => handleSaveEdit(m)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-md cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingEdit ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMemberId(null)}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {m.displayName}
                      </span>
                      <RoleBadge role={m.role} />
                      {m.id === currentMember.id && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          (You)
                        </span>
                      )}
                      {!m.active && (
                        <span className="inline-flex items-center rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                          Suspended
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {m.email ? m.email : `@${m.username} · No email set`}
                    </div>
                  </div>
                )}

                {isAdmin && !isEditingThis && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(m)}
                      aria-label={`Edit ${m.username}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {m.email ? 'Edit' : 'Add email'}
                    </button>

                    {!isPrimaryAdmin && (
                      <>
                        <select
                          aria-label={`Role for ${m.username}`}
                          value={m.role}
                          onChange={(e) =>
                            onUpdateMember(m, {
                              displayName: m.displayName,
                              role: e.target.value as MemberRole,
                              active: m.active,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="Member">Member</option>
                          <option value="Admin">Admin</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(m, {
                              displayName: m.displayName,
                              role: m.role,
                              active: !m.active,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {m.active ? 'Suspend' : 'Reactivate'}
                        </button>

                        <button
                          type="button"
                          onClick={() => onRemoveMember(m.id)}
                          aria-label={`Remove ${m.username}`}
                          className="p-1.5 rounded-md text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Assignment Email Log */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MailCheck className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Assignment Email Log ({assignmentEmailLogs.length})
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Internal notifications (excluded from Outreach Reports)
          </span>
        </div>

        {assignmentEmailLogs.length === 0 ? (
          <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
            No assignment or test emails recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-2.5 px-4">Date & Time</th>
                  <th className="py-2.5 px-4">School / Type</th>
                  <th className="py-2.5 px-4">Recipient</th>
                  <th className="py-2.5 px-4">Sender</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {assignmentEmailLogs.map((log) => {
                  const linkedSchool = log.schoolId
                    ? schools.find((s) => s.id === log.schoolId)
                    : undefined;
                  const canResend = Boolean(
                    log.type === 'assignment' &&
                      linkedSchool &&
                      (linkedSchool.ownerEmail || linkedSchool.owner)
                  );
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono-tabular text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">
                        <div>{log.date}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {log.time} UTC
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {linkedSchool ? (
                          <button
                            type="button"
                            onClick={() => onOpenSchool(linkedSchool.id)}
                            className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                          >
                            {log.schoolName}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-900 dark:text-white">
                            {log.schoolName || 'Test Email'}
                          </span>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                          {log.subject}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {log.recipientName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {log.recipientEmail || 'No email set'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {log.senderName}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {log.status === 'sent' ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <Check className="w-3 h-3" />
                            Sent
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                              Failed
                            </span>
                            {log.error && (
                              <div className="text-[11px] text-red-700 dark:text-red-300 max-w-xs">
                                {log.error}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {log.status === 'failed' && canResend && (
                          <button
                            type="button"
                            disabled={resendingId === log.id}
                            onClick={() => handleResendLog(log)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {resendingId === log.id ? 'Sending...' : 'Resend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Recent Team Change History ({auditLogs.length})
          </h2>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No changes recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-3 first:pt-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {log.actorName} (@{log.actorEmail})
                  </span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    {formatTs(log.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{log.summary}</p>
                {log.changes.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {log.changes.join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
