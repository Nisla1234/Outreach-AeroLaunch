import type {
  CivilianCheck,
  MemberRole,
  Priority,
  VerificationStatus,
} from '../types/domain';

export function PriorityBadge({ priority }: { priority: Priority }) {
  const styles: Record<Priority, string> = {
    HIGH: 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    MEDIUM: 'bg-purple-50 text-[#6A428C] border-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800',
    LOW: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    HOLD: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    'EXISTING PARTNER':
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function CivilianCheckBadge({ status }: { status: CivilianCheck }) {
  const styles: Record<CivilianCheck, string> = {
    Cleared: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    Pending: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    Excluded: 'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const styles: Record<VerificationStatus, string> = {
    Verified: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    'Needs Review': 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    Unconfirmed: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function ReplyStatusBadge({
  replyReceived,
  overdue,
}: {
  replyReceived: 'Yes' | 'No';
  overdue?: boolean;
}) {
  if (replyReceived === 'Yes') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap">
        Replied
      </span>
    );
  }
  if (overdue) {
    return (
      <span className="inline-flex items-center rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300 whitespace-nowrap">
        Overdue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 whitespace-nowrap">
      Awaiting reply
    </span>
  );
}

export function RoleBadge({ role }: { role: MemberRole }) {
  const style =
    role === 'Admin'
      ? 'bg-purple-50 text-[#6A428C] border-purple-300 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800'
      : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}>
      {role}
    </span>
  );
}

export function getCivilianSelectClass(status: CivilianCheck): string {
  switch (status) {
    case 'Cleared':
      return 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 font-semibold';
    case 'Excluded':
      return 'border-red-400 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200 font-semibold';
    case 'Pending':
    default:
      return 'border-orange-400 bg-orange-50 text-orange-900 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200 font-semibold';
  }
}

export function LastCheckedBadge({
  lastCheckedDate,
  checkedBy,
}: {
  lastCheckedDate: string;
  checkedBy?: string;
}) {
  if (!lastCheckedDate) {
    return (
      <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
        Never
      </span>
    );
  }
  return (
    <span
      title={checkedBy ? `Checked by ${checkedBy}` : undefined}
      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold font-mono-tabular text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap"
    >
      ✓ {lastCheckedDate}
    </span>
  );
}

export function SentBeforeCheckBadge({ reason }: { reason?: string }) {
  return (
    <span
      title={reason ? `Override reason: ${reason}` : undefined}
      className="inline-flex items-center rounded-md border border-orange-300 bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800 dark:border-orange-800 dark:bg-orange-950/60 dark:text-orange-300 whitespace-nowrap"
    >
      Sent before civilian check
    </span>
  );
}

