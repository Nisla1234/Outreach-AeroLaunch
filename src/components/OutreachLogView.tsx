import { useMemo, useState } from 'react';
import { Download, MailPlus, Search, Trash2 } from 'lucide-react';
import type { OutreachRecord, TeamMember } from '../types/domain';
import { todayIsoDate } from '../utils/outreachRules';
import { ReplyStatusBadge, SentBeforeCheckBadge } from './StatusBadge';

interface OutreachLogViewProps {
  outreach: OutreachRecord[];
  currentMember: TeamMember;
  loading: boolean;
  onOpenSchool: (schoolId: string) => void;
  onOpenLogSentEmail: () => void;
  onEditOutreach: (record: OutreachRecord) => void;
  onDeleteOutreach: (record: OutreachRecord) => Promise<void>;
  onExportCsv: (records: OutreachRecord[]) => void;
  onExportExcel: (records: OutreachRecord[]) => void;
}

export function OutreachLogView({
  outreach,
  currentMember,
  loading,
  onOpenSchool,
  onOpenLogSentEmail,
  onEditOutreach,
  onDeleteOutreach,
  onExportCsv,
  onExportExcel,
}: OutreachLogViewProps) {
  const [search, setSearch] = useState('');
  const [replyFilter, setReplyFilter] = useState<'ALL' | 'Yes' | 'No'>('ALL');
  const [senderFilter, setSenderFilter] = useState('ALL');

  const today = todayIsoDate();
  const isAdmin = currentMember.role === 'Admin';

  const senders = useMemo(() => {
    const set = new Set(outreach.map((r) => r.sentBy).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [outreach]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return outreach.filter((r) => {
      if (q) {
        const hay = `${r.schoolName} ${r.schoolCountry} ${r.sentTo} ${r.subject} ${r.sentBy} ${r.owner}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (replyFilter !== 'ALL' && r.replyReceived !== replyFilter) return false;
      if (senderFilter !== 'ALL' && r.sentBy !== senderFilter) return false;
      return true;
    });
  }, [outreach, search, replyFilter, senderFilter]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        <div className="h-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Outreach Log
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-mono-tabular">
            {filtered.length} of {outreach.length} logged emails
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenLogSentEmail}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg cursor-pointer"
          >
            <MailPlus className="w-3.5 h-3.5 text-[#F9A638]" />
            Log a sent email
          </button>
          <button
            type="button"
            onClick={() => onExportCsv(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onExportExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search outreach log"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school, recipient, subject..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Filter by reply received"
          value={replyFilter}
          onChange={(e) => setReplyFilter(e.target.value as 'ALL' | 'Yes' | 'No')}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Reply States</option>
          <option value="Yes">Replied (Yes)</option>
          <option value="No">Awaiting Reply (No)</option>
        </select>

        <select
          aria-label="Filter by sender"
          value={senderFilter}
          onChange={(e) => setSenderFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Senders</option>
          {senders.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No outreach records found
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Emails logged via a School page after confirming &ldquo;Did you send it?&rdquo; will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-3 px-4">Date Sent</th>
                    <th className="py-3 px-4">School</th>
                    <th className="py-3 px-4">Sent To / Subject</th>
                    <th className="py-3 px-4">Sent By / Owner</th>
                    <th className="py-3 px-4">Follow-Up</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Meeting / Next Action</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filtered.map((rec) => {
                    const overdue = rec.replyReceived === 'No' && rec.followUpDate < today;
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {rec.dateSent}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onOpenSchool(rec.schoolId)}
                            className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                          >
                            {rec.schoolName}
                          </button>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{rec.schoolCountry}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {rec.subject}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {rec.sentTo}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                          <div>Sent: {rec.sentBy}</div>
                          <div className="text-slate-500 dark:text-slate-400">Owner: {rec.owner}</div>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {rec.followUpDate}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdue} />
                            {rec.sentBeforeCivilianCheck && (
                              <SentBeforeCheckBadge reason={rec.civilianOverrideReason} />
                            )}
                          </div>
                          {rec.replyDate && (
                            <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
                              {rec.replyDate}
                            </div>
                          )}
                          {rec.sentBeforeCivilianCheck && rec.civilianOverrideReason && (
                            <div className="text-[11px] text-orange-700 dark:text-orange-300 mt-0.5 max-w-[200px]">
                              Reason: {rec.civilianOverrideReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 max-w-xs">
                          {rec.meetingDate && (
                            <div className="font-semibold text-[#6A428C] dark:text-[#F9A638] font-mono-tabular">
                              Meeting: {rec.meetingDate}
                            </div>
                          )}
                          <div className="truncate">{rec.nextAction || '—'}</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onEditOutreach(rec)}
                              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Update
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => onDeleteOutreach(rec)}
                                aria-label={`Delete outreach to ${rec.schoolName}`}
                                className="p-1.5 rounded-md text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((rec) => {
              const overdue = rec.replyReceived === 'No' && rec.followUpDate < today;
              return (
                <div
                  key={rec.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenSchool(rec.schoolId)}
                        className="text-left font-bold text-sm text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                      >
                        {rec.schoolName}
                      </button>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {rec.sentTo} · {rec.dateSent}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdue} />
                      {rec.sentBeforeCivilianCheck && (
                        <SentBeforeCheckBadge reason={rec.civilianOverrideReason} />
                      )}
                    </div>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {rec.subject}
                  </div>
                  {rec.sentBeforeCivilianCheck && rec.civilianOverrideReason && (
                    <div className="text-xs text-orange-700 dark:text-orange-300">
                      Override reason: {rec.civilianOverrideReason}
                    </div>
                  )}
                  <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between font-mono-tabular">
                    <span>Sent by {rec.sentBy}</span>
                    <span>Follow-up {rec.followUpDate}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onEditOutreach(rec)}
                      className="flex-1 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      Update
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteOutreach(rec)}
                        className="px-3 py-2 text-xs font-medium rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
