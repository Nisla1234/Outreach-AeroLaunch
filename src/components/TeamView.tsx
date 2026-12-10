import { useState, type FormEvent } from 'react';
import { History, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  DEFAULT_ADMIN_USERNAME,
  type AuditLog,
  type MemberRole,
  type TeamMember,
} from '../types/domain';
import { RoleBadge } from './StatusBadge';

interface TeamViewProps {
  members: TeamMember[];
  auditLogs: AuditLog[];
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
  auditLogs,
  currentMember,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
}: TeamViewProps) {
  const isAdmin = currentMember.role === 'Admin';
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<MemberRole>('Member');
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Team & Audit History
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Team members with access to the shared Aero Launch workspace and Assigned To dropdowns.
        </p>
      </div>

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

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((m) => {
            const isPrimaryAdmin =
              m.username.toLowerCase() === DEFAULT_ADMIN_USERNAME.toLowerCase() ||
              m.id === currentMember.id;
            return (
              <div
                key={m.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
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
                    {m.email ? m.email : `@${m.username}`}
                  </div>
                </div>

                {isAdmin && !isPrimaryAdmin && (
                  <div className="flex items-center gap-2">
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
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
