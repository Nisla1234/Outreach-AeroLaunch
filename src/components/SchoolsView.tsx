import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  PART_147_CATEGORIES,
  type CivilianCheck,
  type Priority,
  type School,
  type SchoolInput,
  type TeamMember,
  type VerificationStatus,
} from '../types/domain';
import { sanitizeHttpUrl, todayIsoDate } from '../utils/outreachRules';
import {
  getCivilianSelectClass,
  LastCheckedBadge,
  PriorityBadge,
  VerificationBadge,
} from './StatusBadge';

interface SchoolsViewProps {
  schools: School[];
  members: TeamMember[];
  loading: boolean;
  justCheckedIds: Record<string, boolean>;
  onOpenSchool: (schoolId: string) => void;
  onPatchSchool: (schoolId: string, updates: Partial<SchoolInput>) => Promise<School>;
  onMarkChecked: (school: School) => Promise<School>;
  onUndoCheck: (school: School) => Promise<School>;
  onOpenImport: () => void;
  onExportCsv: (filtered: School[]) => void;
  onExportExcel: (filtered: School[]) => void;
  onSeedStarter: () => Promise<void>;
  seeding: boolean;
}

export function SchoolsView({
  schools,
  members,
  loading,
  justCheckedIds,
  onOpenSchool,
  onPatchSchool,
  onMarkChecked,
  onUndoCheck,
  onOpenImport,
  onExportCsv,
  onExportExcel,
  onSeedStarter,
  seeding,
}: SchoolsViewProps) {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | Priority>('ALL');
  const [civilianFilter, setCivilianFilter] = useState<'ALL' | CivilianCheck>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<'ALL' | VerificationStatus>('ALL');
  const [ownerFilter, setOwnerFilter] = useState('ALL');

  const [nextActionDrafts, setNextActionDrafts] = useState<Record<string, string>>({});
  const [civilianNoteDrafts, setCivilianNoteDrafts] = useState<Record<string, string>>({});
  const [savingRows, setSavingRows] = useState<Record<string, boolean>>({});
  const [savedRows, setSavedRows] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const today = todayIsoDate();
  const activeMembers = useMemo(() => members.filter((m) => m.active), [members]);

  const markRowSaved = (schoolId: string) => {
    setSavedRows((prev) => ({ ...prev, [schoolId]: true }));
    window.setTimeout(() => {
      setSavedRows((prev) => ({ ...prev, [schoolId]: false }));
    }, 2400);
  };

  const runRowPatch = async (schoolId: string, updates: Partial<SchoolInput>) => {
    setActionError(null);
    setSavingRows((prev) => ({ ...prev, [schoolId]: true }));
    try {
      await onPatchSchool(schoolId, updates);
      markRowSaved(schoolId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSavingRows((prev) => ({ ...prev, [schoolId]: false }));
    }
  };

  const handleMarkCheckedClick = async (school: School) => {
    setActionError(null);
    setSavingRows((prev) => ({ ...prev, [school.id]: true }));
    try {
      await onMarkChecked(school);
      markRowSaved(school.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to mark ${school.name} as checked.`
      );
    } finally {
      setSavingRows((prev) => ({ ...prev, [school.id]: false }));
    }
  };

  const handleUndoCheckClick = async (school: School) => {
    setActionError(null);
    setSavingRows((prev) => ({ ...prev, [school.id]: true }));
    try {
      await onUndoCheck(school);
      markRowSaved(school.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to undo check for ${school.name}.`
      );
    } finally {
      setSavingRows((prev) => ({ ...prev, [school.id]: false }));
    }
  };

  const handleAssignedChange = async (school: School, username: string) => {
    const matched = members.find((m) => m.username === username);
    await runRowPatch(school.id, {
      owner: matched ? matched.displayName : '',
      ownerEmail: matched ? matched.username : '',
    });
  };

  const handleDueDateChange = async (school: School, dueDate: string) => {
    if (dueDate === school.dueDate) return;
    await runRowPatch(school.id, { dueDate });
  };

  const handleNextActionCommit = async (school: School, draftValue: string) => {
    const trimmed = draftValue.trim();
    if (trimmed !== (school.nextAction || '')) {
      await runRowPatch(school.id, { nextAction: trimmed });
    }
    setNextActionDrafts((prev) => {
      const next = { ...prev };
      delete next[school.id];
      return next;
    });
  };

  const handleCivilianCheckChange = async (school: School, status: CivilianCheck) => {
    const currentNote =
      civilianNoteDrafts[school.id] !== undefined
        ? civilianNoteDrafts[school.id].trim()
        : school.civilianCheckNote || '';
    await runRowPatch(school.id, {
      civilianCheck: status,
      civilianCheckNote: currentNote,
    });
  };

  const handleCivilianNoteCommit = async (school: School, draftValue: string) => {
    const trimmed = draftValue.trim();
    if (trimmed !== (school.civilianCheckNote || '')) {
      await runRowPatch(school.id, { civilianCheckNote: trimmed });
    }
    setCivilianNoteDrafts((prev) => {
      const next = { ...prev };
      delete next[school.id];
      return next;
    });
  };

  const countries = useMemo(() => {
    const set = new Set(schools.map((s) => s.country).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [schools]);

  const ownerNames = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.displayName) set.add(m.displayName);
    });
    schools.forEach((s) => {
      if (s.owner) set.add(s.owner);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [members, schools]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (q) {
        const hay = `${s.name} ${s.country} ${s.admissionsEmail} ${s.part147ApprovalNumber} ${s.categoriesNote} ${s.nextAction} ${s.civilianCheckNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (countryFilter !== 'ALL' && s.country !== countryFilter) return false;
      if (categoryFilter !== 'ALL' && !s.categories.includes(categoryFilter as never)) return false;
      if (priorityFilter !== 'ALL' && s.priority !== priorityFilter) return false;
      if (civilianFilter !== 'ALL' && s.civilianCheck !== civilianFilter) return false;
      if (verificationFilter !== 'ALL' && s.verificationStatus !== verificationFilter) return false;
      if (ownerFilter === 'UNASSIGNED' && s.owner !== '') return false;
      if (ownerFilter !== 'ALL' && ownerFilter !== 'UNASSIGNED' && s.owner !== ownerFilter) return false;
      return true;
    });
  }, [
    schools,
    search,
    countryFilter,
    categoryFilter,
    priorityFilter,
    civilianFilter,
    verificationFilter,
    ownerFilter,
  ]);

  const hasFilters =
    search !== '' ||
    countryFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    civilianFilter !== 'ALL' ||
    verificationFilter !== 'ALL' ||
    ownerFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setCountryFilter('ALL');
    setCategoryFilter('ALL');
    setPriorityFilter('ALL');
    setCivilianFilter('ALL');
    setVerificationFilter('ALL');
    setOwnerFilter('ALL');
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-10 w-72 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        <div className="h-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Schools
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-mono-tabular">
            Showing {filtered.length} of {schools.length} institutions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {schools.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedStarter}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F9A638]" />
              {seeding ? 'Loading...' : 'Load 30 Starter Schools'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV / Excel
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

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search schools"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, country, email, Part-147..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Categories</option>
            {PART_147_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | Priority)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Priorities</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
            <option value="HOLD">HOLD</option>
            <option value="EXISTING PARTNER">EXISTING PARTNER</option>
          </select>

          <select
            aria-label="Filter by status"
            value={civilianFilter}
            onChange={(e) => setCivilianFilter(e.target.value as 'ALL' | CivilianCheck)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Civilian Checks</option>
            <option value="Pending">Pending</option>
            <option value="Cleared">Cleared</option>
            <option value="Excluded">Excluded</option>
          </select>

          <select
            aria-label="Filter by assigned person"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Assigned</option>
            <option value="UNASSIGNED">Unassigned</option>
            {ownerNames.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Verification:</span>
            {(['ALL', 'Unconfirmed', 'Needs Review', 'Verified'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setVerificationFilter(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  verificationFilter === status
                    ? 'bg-[#6A428C] text-white dark:bg-[#F9A638] dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {status === 'ALL' ? 'All' : status}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {schools.length === 0 ? 'No schools added yet' : 'No schools match your filters'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {schools.length === 0
              ? 'Load the 30 starter aviation schools or import a CSV/Excel spreadsheet.'
              : 'Try clearing a filter or broadening your search.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-3 px-4">School</th>
                    <th className="py-3 px-4">Civilian Check & Note</th>
                    <th className="py-3 px-4">Assigned to</th>
                    <th className="py-3 px-4">Due date</th>
                    <th className="py-3 px-4">Next action</th>
                    <th className="py-3 px-4">Last Checked</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filtered.map((school) => {
                    const url = sanitizeHttpUrl(school.websiteLink || school.coursePageLink || school.sourceLink);
                    const nextActionVal =
                      nextActionDrafts[school.id] !== undefined
                        ? nextActionDrafts[school.id]
                        : school.nextAction || '';
                    const civNoteVal =
                      civilianNoteDrafts[school.id] !== undefined
                        ? civilianNoteDrafts[school.id]
                        : school.civilianCheckNote || '';
                    const isSaving = Boolean(savingRows[school.id]);
                    const isSaved = Boolean(savedRows[school.id]);
                    const isCheckedToday = school.lastCheckedDate === today;
                    const canUndo = Boolean(justCheckedIds[school.id]) && isCheckedToday;

                    return (
                      <tr
                        key={school.id}
                        className={`transition-colors align-top ${
                          isCheckedToday
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4 min-w-[200px]">
                          <button
                            type="button"
                            onClick={() => onOpenSchool(school.id)}
                            className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                          >
                            {school.name}
                          </button>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {school.country} · <span className="font-mono-tabular">{school.categories.join(', ')}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <PriorityBadge priority={school.priority} />
                            <VerificationBadge status={school.verificationStatus} />
                          </div>
                          {school.admissionsEmail && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px] mt-1">
                              {school.admissionsEmail}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[180px] space-y-1.5">
                          <select
                            aria-label={`Civilian check for ${school.name}`}
                            value={school.civilianCheck}
                            disabled={isSaving}
                            onChange={(e) =>
                              handleCivilianCheckChange(school, e.target.value as CivilianCheck)
                            }
                            className={`w-full px-2 py-1 text-xs rounded-md border transition-colors ${getCivilianSelectClass(
                              school.civilianCheck
                            )}`}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Cleared">Cleared</option>
                            <option value="Excluded">Excluded</option>
                          </select>
                          <input
                            type="text"
                            aria-label={`Civilian check note for ${school.name}`}
                            value={civNoteVal}
                            placeholder="Check note..."
                            onChange={(e) =>
                              setCivilianNoteDrafts((prev) => ({
                                ...prev,
                                [school.id]: e.target.value,
                              }))
                            }
                            onBlur={(e) => handleCivilianNoteCommit(school, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </td>

                        <td className="py-3 px-4">
                          <select
                            aria-label={`Assigned to for ${school.name}`}
                            value={school.ownerEmail || ''}
                            disabled={isSaving}
                            onChange={(e) => handleAssignedChange(school, e.target.value)}
                            className="w-36 px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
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
                        </td>

                        <td className="py-3 px-4">
                          <input
                            type="date"
                            aria-label={`Due date for ${school.name}`}
                            value={school.dueDate || ''}
                            disabled={isSaving}
                            onChange={(e) => handleDueDateChange(school, e.target.value)}
                            className="px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </td>

                        <td className="py-3 px-4 min-w-[165px]">
                          <input
                            type="text"
                            aria-label={`Next action for ${school.name}`}
                            value={nextActionVal}
                            placeholder="Add next action..."
                            onChange={(e) =>
                              setNextActionDrafts((prev) => ({
                                ...prev,
                                [school.id]: e.target.value,
                              }))
                            }
                            onBlur={(e) => handleNextActionCommit(school, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              }
                            }}
                            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <LastCheckedBadge
                            lastCheckedDate={school.lastCheckedDate}
                            checkedBy={school.checkedBy}
                          />
                          {school.checkedBy && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              {school.checkedBy}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isSaved && (
                              <span
                                data-testid={`saved-${school.id}`}
                                className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mr-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Saved
                              </span>
                            )}
                            {url && (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Check website for ${school.name}`}
                                title="Check website"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {isCheckedToday ? (
                              <>
                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white">
                                  <Check className="w-3.5 h-3.5" />
                                  Checked
                                </span>
                                {canUndo && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleUndoCheckClick(school)}
                                    className="px-2 py-1.5 text-xs font-medium rounded-md border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 cursor-pointer"
                                  >
                                    Undo
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleMarkCheckedClick(school)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#F9A638]" />
                                {isSaving ? 'Saving...' : 'Mark as checked'}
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

          {/* Mobile Card Layout */}
          <div className="md:hidden space-y-3">
            {filtered.map((school) => {
              const url = sanitizeHttpUrl(school.websiteLink || school.coursePageLink || school.sourceLink);
              const nextActionVal =
                nextActionDrafts[school.id] !== undefined
                  ? nextActionDrafts[school.id]
                  : school.nextAction || '';
              const civNoteVal =
                civilianNoteDrafts[school.id] !== undefined
                  ? civilianNoteDrafts[school.id]
                  : school.civilianCheckNote || '';
              const isSaving = Boolean(savingRows[school.id]);
              const isSaved = Boolean(savedRows[school.id]);
              const isCheckedToday = school.lastCheckedDate === today;
              const canUndo = Boolean(justCheckedIds[school.id]) && isCheckedToday;

              return (
                <div
                  key={school.id}
                  className={`border rounded-xl p-4 space-y-3 ${
                    isCheckedToday
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenSchool(school.id)}
                        className="text-left font-display text-base font-bold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                      >
                        {school.name}
                      </button>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {school.country} · {school.categories.join(', ')}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <PriorityBadge priority={school.priority} />
                      {isSaved && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="w-3 h-3" />
                          Saved
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 items-center">
                    <select
                      aria-label={`Mobile civilian check for ${school.name}`}
                      value={school.civilianCheck}
                      disabled={isSaving}
                      onChange={(e) =>
                        handleCivilianCheckChange(school, e.target.value as CivilianCheck)
                      }
                      className={`w-full px-2 py-1.5 text-xs rounded-md border ${getCivilianSelectClass(
                        school.civilianCheck
                      )}`}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Cleared">Cleared</option>
                      <option value="Excluded">Excluded</option>
                    </select>
                    <input
                      type="text"
                      aria-label={`Mobile civilian check note for ${school.name}`}
                      value={civNoteVal}
                      placeholder="Check note..."
                      onChange={(e) =>
                        setCivilianNoteDrafts((prev) => ({
                          ...prev,
                          [school.id]: e.target.value,
                        }))
                      }
                      onBlur={(e) => handleCivilianNoteCommit(school, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Assigned to
                      </span>
                      <select
                        aria-label={`Mobile assigned to for ${school.name}`}
                        value={school.ownerEmail || ''}
                        disabled={isSaving}
                        onChange={(e) => handleAssignedChange(school, e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="">Unassigned</option>
                        {activeMembers.map((m) => (
                          <option key={m.id} value={m.username}>
                            {m.displayName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Due date
                      </span>
                      <input
                        type="date"
                        aria-label={`Mobile due date for ${school.name}`}
                        value={school.dueDate || ''}
                        disabled={isSaving}
                        onChange={(e) => handleDueDateChange(school, e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Next action
                    </span>
                    <input
                      type="text"
                      aria-label={`Mobile next action for ${school.name}`}
                      value={nextActionVal}
                      placeholder="Add next action..."
                      onChange={(e) =>
                        setNextActionDrafts((prev) => ({
                          ...prev,
                          [school.id]: e.target.value,
                        }))
                      }
                      onBlur={(e) => handleNextActionCommit(school, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </label>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <LastCheckedBadge
                      lastCheckedDate={school.lastCheckedDate}
                      checkedBy={school.checkedBy}
                    />
                    <div className="flex items-center gap-2">
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700"
                        >
                          Website
                        </a>
                      )}
                      {isCheckedToday ? (
                        <>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white">
                            <Check className="w-3.5 h-3.5" />
                            Checked
                          </span>
                          {canUndo && (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleUndoCheckClick(school)}
                              className="px-2 py-1.5 text-xs font-medium rounded-md border border-emerald-300 text-emerald-800 cursor-pointer"
                            >
                              Undo
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleMarkCheckedClick(school)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md text-white bg-[#6A428C] hover:bg-[#583576] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#F9A638]" />
                          Mark checked
                        </button>
                      )}
                    </div>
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
