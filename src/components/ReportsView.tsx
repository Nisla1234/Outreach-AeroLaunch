import { useMemo } from 'react';
import type { OutreachRecord, School } from '../types/domain';
import { computeOutreachReports, type ReportRow } from '../utils/outreachRules';

interface ReportsViewProps {
  outreach: OutreachRecord[];
  schools: School[];
  loading: boolean;
}

function ReportTable({
  title,
  dimensionLabel,
  rows,
}: {
  title: string;
  dimensionLabel: string;
  rows: ReportRow[];
}) {
  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">{title}</h2>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
          No outreach activity recorded yet.
        </div>
      ) : (
        <>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-2.5 px-4">{dimensionLabel}</th>
                  <th className="py-2.5 px-4 text-right">Sent</th>
                  <th className="py-2.5 px-4 text-right">Replied</th>
                  <th className="py-2.5 px-4 text-right">Reply Rate</th>
                  <th className="py-2.5 px-4 text-right">Meetings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {rows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {row.key}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{row.sent}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{row.replied}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#6A428C] dark:text-[#F9A638] font-semibold">
                      {row.replyRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{row.meetings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row) => (
              <div key={row.key} className="p-4 space-y-1.5">
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{row.key}</div>
                <div className="grid grid-cols-4 gap-2 text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                  <div>Sent: {row.sent}</div>
                  <div>Replies: {row.replied}</div>
                  <div>Rate: {row.replyRate}%</div>
                  <div>Mtgs: {row.meetings}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function ReportsView({ outreach, schools, loading }: ReportsViewProps) {
  const summary = useMemo(() => computeOutreachReports(outreach, schools), [outreach, schools]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Reports
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Outreach sent, replies, reply rates, and meetings across the whole team.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Emails Sent</div>
          <div className="mt-1 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {summary.totals.sent}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Replies Received</div>
          <div className="mt-1 text-3xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {summary.totals.replied}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Reply Rate</div>
          <div className="mt-1 text-3xl font-bold font-mono-tabular text-[#6A428C] dark:text-[#F9A638]">
            {summary.totals.replyRate}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Meetings Booked</div>
          <div className="mt-1 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {summary.totals.meetings}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ReportTable title="By Team Member" dimensionLabel="Person" rows={summary.byPerson} />
        <ReportTable title="By Country" dimensionLabel="Country" rows={summary.byCountry} />
      </div>

      <ReportTable title="By Month" dimensionLabel="Month" rows={summary.byMonth} />
    </div>
  );
}
