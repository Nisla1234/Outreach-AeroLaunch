import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Filter,
  Globe,
} from 'lucide-react';
import type { OutreachRecord, School, SchoolInput, TeamMember } from '../types/domain';
import {
  computeSchoolTaskBuckets,
  computeTodayBuckets,
  isAssignedToMember,
  sanitizeHttpUrl,
  todayIsoDate,
} from '../utils/outreachRules';
import {
  CivilianCheckBadge,
  LastCheckedBadge,
  PriorityBadge,
  ReplyStatusBadge,
  SentBeforeCheckBadge,
} from './StatusBadge';

interface TodayViewProps {
  schools: School[];
  outreach: OutreachRecord[];
  members: TeamMember[];
  currentMember: TeamMember;
  loading: boolean;
  justCheckedIds: Record<string, boolean>;
  onOpenSchool: (schoolId: string) => void;
  onEditOutreach: (record: OutreachRecord) => void;
  onPatchSchool: (schoolId: string, updates: Partial<SchoolInput>) => Promise<School>;
  onMarkChecked: (school: School) => Promise<School>;
  onUndoCheck: (school: School) => Promise<School>;
  onOpenAddTask: () => void;
  onSeedStarter: () => Promise<void>;
  seeding: boolean;
}

export function TodayView({
  schools,
  outreach,
  members,
  currentMember,
  loading,
  justCheckedIds,
  onOpenSchool,
  onEditOutreach,
  onPatchSchool,
  onMarkChecked,
  onUndoCheck,
  onOpenAddTask,
  onSeedStarter,
  seeding,
}: TodayViewProps) {
  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [nextActionDrafts, setNextActionDrafts] = useState<Record<string, string>>({});
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const activeMembers = members.filter((m) => m.active);
  const today = todayIsoDate();

  const scopedSchools = myTasksOnly
    ? schools.filter((s) => isAssignedToMember(s, currentMember))
    : schools;
  const scopedOutreach = myTasksOnly
    ? outreach.filter((o) => isAssignedToMember(o, currentMember))
    : outreach;

  const taskBuckets = computeSchoolTaskBuckets(scopedSchools, today);
  const outreachBuckets = computeTodayBuckets(schools, scopedOutreach, today);
  const remainingStale = myTasksOnly
    ? outreachBuckets.staleWebsites.filter((s) => isAssignedToMember(s, currentMember))
    : outreachBuckets.staleWebsites;

  const displayedStaleWebsites = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of remainingStale) {
      map.set(s.id, s);
    }
    for (const s of scopedSchools) {
      if (
        justCheckedIds[s.id] &&
        s.civilianCheck !== 'Excluded' &&
        s.lastCheckedDate === today
      ) {
        map.set(s.id, s);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aDate = justCheckedIds[a.id] ? '' : a.lastCheckedDate;
      const bDate = justCheckedIds[b.id] ? '' : b.lastCheckedDate;
      if (!aDate && bDate) return -1;
      if (aDate && !bDate) return 1;
      return aDate.localeCompare(bDate) || a.name.localeCompare(b.name);
    });
  }, [remainingStale, scopedSchools, justCheckedIds, today]);

  const markSaved = (schoolId: string) => {
    setSavedIds((prev) => ({ ...prev, [schoolId]: true }));
    window.setTimeout(() => {
      setSavedIds((prev) => ({ ...prev, [schoolId]: false }));
    }, 2400);
  };

  const handlePatch = async (schoolId: string, updates: Partial<SchoolInput>) => {
    setActionError(null);
    setSavingIds((prev) => ({ ...prev, [schoolId]: true }));
    try {
      await onPatchSchool(schoolId, updates);
      markSaved(schoolId);
      if (updates.nextAction !== undefined) {
        setNextActionDrafts((prev) => {
          const next = { ...prev };
          delete next[schoolId];
          return next;
        });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSavingIds((prev) => ({ ...prev, [schoolId]: false }));
    }
  };

  const handleMarkCheckedClick = async (school: School) => {
    setActionError(null);
    setSavingIds((prev) => ({ ...prev, [school.id]: true }));
    try {
      await onMarkChecked(school);
      markSaved(school.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to mark ${school.name} as checked.`
      );
    } finally {
      setSavingIds((prev) => ({ ...prev, [school.id]: false }));
    }
  };

  const handleUndoClick = async (school: School) => {
    setActionError(null);
    setSavingIds((prev) => ({ ...prev, [school.id]: true }));
    try {
      await onUndoCheck(school);
      markSaved(school.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to undo check for ${school.name}.`
      );
    } finally {
      setSavingIds((prev) => ({ ...prev, [school.id]: false }));
    }
  };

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
    {
      label: 'Overdue',
      count: taskBuckets.overdue.length + outreachBuckets.overdue.length,
      tone: 'text-red-700 dark:text-red-400',
    },
    {
      label: 'Due Today',
      count: taskBuckets.dueToday.length + outreachBuckets.followUpsDue.length,
      tone: 'text-amber-700 dark:text-amber-400',
    },
    {
      label: 'Upcoming',
      count: taskBuckets.upcoming.length,
      tone: 'text-[#6A428C] dark:text-[#F9A638]',
    },
    {
      label: 'Awaiting Reply',
      count: outreachBuckets.awaitingReply.length + outreachBuckets.newReplies.length,
      tone: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Unchecked >30d',
      count: remainingStale.length,
      tone: 'text-slate-900 dark:text-white',
    },
  ];

  const renderCheckControls = (school: School, isSaving: boolean, isSaved: boolean, mobile = false) => {
    const isCheckedToday = school.lastCheckedDate === today;
    const canUndo = Boolean(justCheckedIds[school.id]) && isCheckedToday;

    if (isCheckedToday) {
      return (
        <div className={`inline-flex items-center gap-1.5 ${mobile ? 'w-full justify-end' : ''}`}>
          {isSaved && (
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mr-1">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white">
            <Check className="w-3.5 h-3.5" />
            Checked
          </span>
          {canUndo && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleUndoClick(school)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 bg-white dark:bg-slate-900 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      );
    }

    return (
      <div className={`inline-flex items-center gap-1.5 ${mobile ? 'flex-1' : ''}`}>
        {isSaved && (
          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mr-1">
            <Check className="w-3.5 h-3.5" />
            Saved
          </span>
        )}
        <button
          type="button"
          disabled={isSaving}
          onClick={() => handleMarkCheckedClick(school)}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 cursor-pointer ${
            mobile ? 'flex-1 py-2 rounded-lg' : ''
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#F9A638]" />
          {isSaving ? 'Saving...' : mobile ? 'Mark checked' : 'Mark as checked'}
        </button>
      </div>
    );
  };

  const renderSchoolTaskSection = (
    title: string,
    description: string,
    items: School[],
    emptyText: string,
    accentClass: string
  ) => (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <CalendarClock className={`w-4 h-4 mt-1 shrink-0 ${accentClass}`} />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
          </div>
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
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Assigned to</th>
                  <th className="py-2.5 px-4">Due date</th>
                  <th className="py-2.5 px-4">Next action</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {items.map((school) => {
                  const isSaving = Boolean(savingIds[school.id]);
                  const isSaved = Boolean(savedIds[school.id]);
                  const isCheckedToday = school.lastCheckedDate === today;
                  const draftVal =
                    nextActionDrafts[school.id] !== undefined
                      ? nextActionDrafts[school.id]
                      : school.nextAction || '';

                  return (
                    <tr
                      key={school.id}
                      className={
                        isCheckedToday
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenSchool(school.id)}
                          className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                        >
                          {school.name}
                        </button>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{school.country}</div>
                        {isCheckedToday && (
                          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                            ✓ Checked today by {school.checkedBy || currentMember.displayName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <PriorityBadge priority={school.priority} />
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Task assigned to for ${school.name}`}
                          value={school.ownerEmail || ''}
                          disabled={isSaving}
                          onChange={(e) => {
                            const matched = members.find((m) => m.username === e.target.value);
                            handlePatch(school.id, {
                              owner: matched ? matched.displayName : '',
                              ownerEmail: matched ? matched.username : '',
                            });
                          }}
                          className="w-36 px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="">Unassigned</option>
                          {activeMembers.map((m) => (
                            <option key={m.id} value={m.username}>
                              {m.displayName}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="date"
                          aria-label={`Task due date for ${school.name}`}
                          value={school.dueDate || ''}
                          disabled={isSaving}
                          onChange={(e) => handlePatch(school.id, { dueDate: e.target.value })}
                          className="px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <input
                          type="text"
                          aria-label={`Task next action for ${school.name}`}
                          value={draftVal}
                          placeholder="Add next action..."
                          onChange={(e) =>
                            setNextActionDrafts((prev) => ({
                              ...prev,
                              [school.id]: e.target.value,
                            }))
                          }
                          onBlur={(e) => {
                            if (e.target.value.trim() !== (school.nextAction || '')) {
                              handlePatch(school.id, { nextAction: e.target.value.trim() });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {renderCheckControls(school, isSaving, isSaved)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {items.map((school) => {
              const isSaving = Boolean(savingIds[school.id]);
              const isSaved = Boolean(savedIds[school.id]);
              const isCheckedToday = school.lastCheckedDate === today;
              const draftVal =
                nextActionDrafts[school.id] !== undefined
                  ? nextActionDrafts[school.id]
                  : school.nextAction || '';

              return (
                <div
                  key={school.id}
                  className={`p-4 space-y-2.5 ${
                    isCheckedToday ? 'bg-emerald-50/70 dark:bg-emerald-950/25' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenSchool(school.id)}
                        className="text-left font-semibold text-sm text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                      >
                        {school.name}
                      </button>
                      {isCheckedToday && (
                        <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          ✓ Checked today by {school.checkedBy || currentMember.displayName}
                        </div>
                      )}
                    </div>
                    <PriorityBadge priority={school.priority} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label={`Mobile task assigned to for ${school.name}`}
                      value={school.ownerEmail || ''}
                      disabled={isSaving}
                      onChange={(e) => {
                        const matched = members.find((m) => m.username === e.target.value);
                        handlePatch(school.id, {
                          owner: matched ? matched.displayName : '',
                          ownerEmail: matched ? matched.username : '',
                        });
                      }}
                      className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="">Unassigned</option>
                      {activeMembers.map((m) => (
                        <option key={m.id} value={m.username}>
                          {m.displayName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      aria-label={`Mobile task due date for ${school.name}`}
                      value={school.dueDate || ''}
                      disabled={isSaving}
                      onChange={(e) => handlePatch(school.id, { dueDate: e.target.value })}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <input
                    type="text"
                    value={draftVal}
                    placeholder="Add next action..."
                    onChange={(e) =>
                      setNextActionDrafts((prev) => ({
                        ...prev,
                        [school.id]: e.target.value,
                      }))
                    }
                    onBlur={(e) => {
                      if (e.target.value.trim() !== (school.nextAction || '')) {
                        handlePatch(school.id, { nextAction: e.target.value.trim() });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <div className="flex items-center justify-end">
                    {renderCheckControls(school, isSaving, isSaved, true)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );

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
                  <th className="py-2.5 px-4">Assigned</th>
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
                      <div className="flex flex-col items-start gap-1">
                        <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdueFlag} />
                        {rec.sentBeforeCivilianCheck && (
                          <SentBeforeCheckBadge reason={rec.civilianOverrideReason} />
                        )}
                      </div>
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
                  <div className="flex flex-col items-end gap-1">
                    <ReplyStatusBadge replyReceived={rec.replyReceived} overdue={overdueFlag} />
                    {rec.sentBeforeCivilianCheck && (
                      <SentBeforeCheckBadge reason={rec.civilianOverrideReason} />
                    )}
                  </div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {rec.subject} · To {rec.sentTo}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  <span>Assigned: {rec.owner}</span>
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Today
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Daily tasks, outreach queue, and website review reminders for {today}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={myTasksOnly}
            onClick={() => setMyTasksOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
              myTasksOnly
                ? 'bg-[#6A428C] text-white border-[#6A428C] dark:bg-[#F9A638] dark:text-slate-950 dark:border-[#F9A638]'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            My tasks
          </button>

          <button
            type="button"
            onClick={onOpenAddTask}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4 text-[#F9A638]" />
            Add task
          </button>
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
        {renderSchoolTaskSection(
          'Overdue Tasks',
          'Schools with a due date before today.',
          taskBuckets.overdue,
          myTasksOnly ? 'No overdue schools assigned to you.' : 'No overdue school tasks.',
          'text-red-600 dark:text-red-400'
        )}

        {renderSchoolTaskSection(
          'Due Today Tasks',
          `Schools scheduled for follow-up or review today (${today}).`,
          taskBuckets.dueToday,
          myTasksOnly ? 'No tasks due today assigned to you.' : 'No school tasks due today.',
          'text-amber-600 dark:text-amber-400'
        )}

        {renderSchoolTaskSection(
          'Upcoming Tasks',
          'Schools with future due dates.',
          taskBuckets.upcoming,
          myTasksOnly ? 'No upcoming tasks assigned to you.' : 'No upcoming school tasks scheduled.',
          'text-[#6A428C] dark:text-[#F9A638]'
        )}

        {(outreachBuckets.overdue.length > 0 || outreachBuckets.followUpsDue.length > 0) && (
          <>
            {renderOutreachSection(
              'Overdue Email Follow-Ups',
              'Sent emails with a follow-up date before today and no reply recorded.',
              outreachBuckets.overdue,
              'No overdue follow-ups.',
              true
            )}

            {renderOutreachSection(
              'Email Follow-Ups Due Today',
              'Sent emails scheduled for follow-up today.',
              outreachBuckets.followUpsDue,
              'No follow-ups due today.',
              false
            )}
          </>
        )}

        {outreachBuckets.newReplies.length > 0 &&
          renderOutreachSection(
            'New Replies (Last 14 Days)',
            'Recent responses to review and schedule meetings.',
            outreachBuckets.newReplies,
            'No new replies in the last 14 days.',
            false
          )}

        {outreachBuckets.awaitingReply.length > 0 &&
          renderOutreachSection(
            'Awaiting Reply',
            'Active outreach emails waiting for a response before their follow-up date.',
            outreachBuckets.awaitingReply,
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
              {remainingStale.length}
            </span>
          </div>

          {displayedStaleWebsites.length === 0 ? (
            <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
              All active schools{myTasksOnly ? ' assigned to you' : ''} have been checked within the last 30 days.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                      <th className="py-2.5 px-4">School</th>
                      <th className="py-2.5 px-4">Assigned to</th>
                      <th className="py-2.5 px-4">Due date</th>
                      <th className="py-2.5 px-4">Next action</th>
                      <th className="py-2.5 px-4">Civilian Check</th>
                      <th className="py-2.5 px-4">Last Checked</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {displayedStaleWebsites.map((school) => {
                      const targetUrl = sanitizeHttpUrl(
                        school.websiteLink || school.coursePageLink || school.sourceLink
                      );
                      const isSaving = Boolean(savingIds[school.id]);
                      const isSaved = Boolean(savedIds[school.id]);
                      const isCheckedToday = Boolean(justCheckedIds[school.id]) && school.lastCheckedDate === today;
                      const draftVal =
                        nextActionDrafts[school.id] !== undefined
                          ? nextActionDrafts[school.id]
                          : school.nextAction || '';

                      return (
                        <tr
                          key={school.id}
                          className={
                            isCheckedToday
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 transition-colors'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors'
                          }
                        >
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenSchool(school.id)}
                              className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                            >
                              {school.name}
                            </button>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                              <span>{school.country}</span>
                              <PriorityBadge priority={school.priority} />
                            </div>
                            {isCheckedToday && (
                              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                                ✓ Checked today by {school.checkedBy || currentMember.displayName}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              aria-label={`Stale assigned to for ${school.name}`}
                              value={school.ownerEmail || ''}
                              disabled={isSaving}
                              onChange={(e) => {
                                const matched = members.find((m) => m.username === e.target.value);
                                handlePatch(school.id, {
                                  owner: matched ? matched.displayName : '',
                                  ownerEmail: matched ? matched.username : '',
                                });
                              }}
                              className="w-32 px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            >
                              <option value="">Unassigned</option>
                              {activeMembers.map((m) => (
                                <option key={m.id} value={m.username}>
                                  {m.displayName}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="date"
                              aria-label={`Stale due date for ${school.name}`}
                              value={school.dueDate || ''}
                              disabled={isSaving}
                              onChange={(e) => handlePatch(school.id, { dueDate: e.target.value })}
                              className="px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <input
                              type="text"
                              aria-label={`Stale next action for ${school.name}`}
                              value={draftVal}
                              placeholder="Add next action..."
                              onChange={(e) =>
                                setNextActionDrafts((prev) => ({
                                  ...prev,
                                  [school.id]: e.target.value,
                                }))
                              }
                              onBlur={(e) => {
                                if (e.target.value.trim() !== (school.nextAction || '')) {
                                  handlePatch(school.id, { nextAction: e.target.value.trim() });
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <CivilianCheckBadge status={school.civilianCheck} />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <LastCheckedBadge
                              lastCheckedDate={school.lastCheckedDate}
                              checkedBy={school.checkedBy}
                            />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {targetUrl && (
                                <a
                                  href={targetUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Check website
                                </a>
                              )}
                              {renderCheckControls(school, isSaving, isSaved)}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {displayedStaleWebsites.map((school) => {
                  const targetUrl = sanitizeHttpUrl(
                    school.websiteLink || school.coursePageLink || school.sourceLink
                  );
                  const isSaving = Boolean(savingIds[school.id]);
                  const isSaved = Boolean(savedIds[school.id]);
                  const isCheckedToday = Boolean(justCheckedIds[school.id]) && school.lastCheckedDate === today;
                  const draftVal =
                    nextActionDrafts[school.id] !== undefined
                      ? nextActionDrafts[school.id]
                      : school.nextAction || '';

                  return (
                    <div
                      key={school.id}
                      className={`p-4 space-y-3 ${
                        isCheckedToday ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''
                      }`}
                    >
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
                          {isCheckedToday && (
                            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                              ✓ Checked today by {school.checkedBy || currentMember.displayName}
                            </div>
                          )}
                        </div>
                        <PriorityBadge priority={school.priority} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                        <CivilianCheckBadge status={school.civilianCheck} />
                        <LastCheckedBadge
                          lastCheckedDate={school.lastCheckedDate}
                          checkedBy={school.checkedBy}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label={`Mobile stale assigned to for ${school.name}`}
                          value={school.ownerEmail || ''}
                          disabled={isSaving}
                          onChange={(e) => {
                            const matched = members.find((m) => m.username === e.target.value);
                            handlePatch(school.id, {
                              owner: matched ? matched.displayName : '',
                              ownerEmail: matched ? matched.username : '',
                            });
                          }}
                          className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="">Unassigned</option>
                          {activeMembers.map((m) => (
                            <option key={m.id} value={m.username}>
                              {m.displayName}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          aria-label={`Mobile stale due date for ${school.name}`}
                          value={school.dueDate || ''}
                          disabled={isSaving}
                          onChange={(e) => handlePatch(school.id, { dueDate: e.target.value })}
                          className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <input
                        type="text"
                        value={draftVal}
                        placeholder="Add next action..."
                        onChange={(e) =>
                          setNextActionDrafts((prev) => ({
                            ...prev,
                            [school.id]: e.target.value,
                          }))
                        }
                        onBlur={(e) => {
                          if (e.target.value.trim() !== (school.nextAction || '')) {
                            handlePatch(school.id, { nextAction: e.target.value.trim() });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <div className="flex items-center gap-2">
                        {targetUrl && (
                          <a
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Check website
                          </a>
                        )}
                        {renderCheckControls(school, isSaving, isSaved, true)}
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
