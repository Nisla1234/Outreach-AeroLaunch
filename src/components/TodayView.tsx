import { CheckCircle2, ExternalLink, Mail, MessageSquare, Clock, AlertCircle, Globe } from 'lucide-react';
import type { OutreachRecord, School } from '../types/domain';
import { computeTodayBuckets, sanitizeHttpUrl, todayIsoDate } from '../utils/outreachRules';
import { CivilianCheckBadge, PriorityBadge, ReplyStatusBadge } from './StatusBadge';

interface TodayViewProps {
  schools: School[];
  outreach: OutreachRecord[];
  loading: boolean;
  onOpenSchool: (schoolId: string) => void;
  onEditOutreach: (record: OutreachRecord) => void;
  onMarkChecked: (school: School) => Promise<void>;
  onSeedStarter: () => Promise<void>;
  seeding: boolean;
}

export function TodayView({
  schools,
  outreach,
  loading,
  onOpenSchool,
  onEditOutreach,
  onMarkChecked,
  onSeedStarter,
  seeding,
}: TodayViewProps) {
  const today = todayIsoDate();
  const buckets = computeTodayBuckets(schools, outreach, today);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (schools.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center max-w-2xl mx-auto space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Welcome to Aero Launch Outreach Tracker
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Your shared team database is empty. Load the 30 starter aviation universities and Part-147 schools to begin verifying civilian checks and logging outreach.
        </p>
        <button
          type="button"
          disabled={seeding}
          onClick={onSeedStarter}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg cursor-pointer"
        >
          {seeding ? 'Loading Starter Schools...' : 'Load 30 Starter Schools'}
        </button>
      </div>
    );
  }

  const summaryItems = [
    { label: 'Overdue', count: buckets.overdue.length, tone: 'text-red-700 dark:text-red-400' },
    { label: 'Due Today', count: buckets.followUpsDue.length, tone: 'text-amber-700 dark:text-amber-400' },
    { label: 'New Replies', count: buckets.newReplies.length, tone: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Awaiting Reply', count: buckets.awaitingReply.length, tone: 'text-[#6A428C] dark:text-[#F9A638]' },
    { label: 'Unchecked >30d', count: buckets.staleWebsites.length, tone: 'text-slate-900 dark:text-white' },
  ];

  const renderOutreachSection = (
    title: string,
    description: string,
    items: OutreachRecord[],
    emptyText: string,
    overdueFlag: boolean
  ) => (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
        </div>
        <span className="font-mono-tabular text-sm font-semibold text-slate-700 dark:text-slate-200">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">{emptyText}</div>
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-2.5 px-4">School</th>
                  <th className="py-2.5 px-4">Subject / To</th>
                  <th className="py-2.5 px-4">Owner</th>
                  <th className="py-2.5 px-4">Follow-Up</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {items.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium">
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
                      <div className="truncate text-slate-900 dark:text-slate-100">{rec.subject}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        To {rec.sentTo} · Sent by {rec.sentBy}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{rec.owner}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {rec.followUpDate}
                    </td>
                    <td className="py-3 px-4">
                      <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdueFlag} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onEditOutreach(rec)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {items.map((rec) => (
              <div key={rec.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSchool(rec.schoolId)}
                    className="text-left font-semibold text-sm text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                  >
                    {rec.schoolName}
                  </button>
                  <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdueFlag} />
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {rec.subject} · To {rec.sentTo}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  <span>Owner: {rec.owner}</span>
                  <span>Follow-up: {rec.followUpDate}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onEditOutreach(rec)}
                  className="w-full py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Update Reply / Next Action
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Today
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Daily outreach queue and website review reminders for {today}.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {summaryItems.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`mt-1 text-2xl font-bold font-mono-tabular ${kpi.tone}`}>{kpi.count}</div>
          </div>
        ))}
      </div>

      <div className="space-y-6">
        {renderOutreachSection(
          'Overdue Follow-Ups',
          'Outreach emails with a follow-up date before today and no reply recorded.',
          buckets.overdue,
          'No overdue follow-ups.',
          true
        )}

        {renderOutreachSection(
          'Follow-Ups Due Today',
          'Outreach emails scheduled for follow-up today.',
          buckets.followUpsDue,
          'No follow-ups due today.',
          false
        )}

        {renderOutreachSection(
          'New Replies (Last 14 Days)',
          'Recent responses to review and schedule meetings.',
          buckets.newReplies,
          'No new replies in the last 14 days.',
          false
        )}

        {renderOutreachSection(
          'Awaiting Reply',
          'Active outreach emails waiting for a response before their follow-up date.',
          buckets.awaitingReply,
          'No active emails awaiting reply.',
          false
        )}

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Globe className="w-4 h-4 text-[#6A428C] dark:text-[#F9A638] mt-1 shrink-0" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  School Websites Not Checked in Last 30 Days
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Excluded military organisations are hidden from this check list.
                </p>
              </div>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-slate-700 dark:text-slate-200">
              {buckets.staleWebsites.length}
            </span>
          </div>

          {buckets.staleWebsites.length === 0 ? (
            <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
              All active schools have been checked within the last 30 days.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                      <th className="py-2.5 px-4">School</th>
                      <th className="py-2.5 px-4">Priority</th>
                      <th className="py-2.5 px-4">Civilian Check</th>
                      <th className="py-2.5 px-4">Last Checked</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {buckets.staleWebsites.map((school) => {
                      const targetUrl = sanitizeHttpUrl(
                        school.websiteLink || school.coursePageLink || school.sourceLink
                      );
                      return (
                        <tr key={school.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenSchool(school.id)}
                              className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                            >
                              {school.name}
                            </button>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{school.country}</div>
                          </td>
                          <td className="py-3 px-4">
                            <PriorityBadge priority={school.priority} />
                          </td>
                          <td className="py-3 px-4">
                            <CivilianCheckBadge status={school.civilianCheck} />
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                            {school.lastCheckedDate ? `${school.lastCheckedDate} (${school.checkedBy})` : 'Never checked'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-2">
                              {targetUrl && (
                                <a
                                  href={targetUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Check website
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => onMarkChecked(school)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md text-white bg-[#6A428C] hover:bg-[#583576] cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#F9A638]" />
                                Mark as checked
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {buckets.staleWebsites.map((school) => {
                  const targetUrl = sanitizeHttpUrl(
                    school.websiteLink || school.coursePageLink || school.sourceLink
                  );
                  return (
                    <div key={school.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenSchool(school.id)}
                            className="text-left font-semibold text-sm text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                          >
                            {school.name}
                          </button>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{school.country}</div>
                        </div>
                        <PriorityBadge priority={school.priority} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                        <CivilianCheckBadge status={school.civilianCheck} />
                        <span className="font-mono-tabular">
                          {school.lastCheckedDate || 'Never checked'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {targetUrl && (
                          <a
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Check website
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onMarkChecked(school)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg text-white bg-[#6A428C] hover:bg-[#583576] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#F9A638]" />
                          Mark checked
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
