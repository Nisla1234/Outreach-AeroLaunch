import { useMemo, useState } from 'react';
import { Download, ExternalLink, Search, Upload, Sparkles } from 'lucide-react';
import {
  PART_147_CATEGORIES,
  type CivilianCheck,
  type Priority,
  type School,
  type TeamMember,
  type VerificationStatus,
} from '../types/domain';
import { sanitizeHttpUrl } from '../utils/outreachRules';
import {
  CivilianCheckBadge,
  PriorityBadge,
  VerificationBadge,
} from './StatusBadge';

interface SchoolsViewProps {
  schools: School[];
  members: TeamMember[];
  loading: boolean;
  onOpenSchool: (schoolId: string) => void;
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
  onOpenSchool,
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
        const hay = `${s.name} ${s.country} ${s.admissionsEmail} ${s.part147ApprovalNumber} ${s.categoriesNote}`.toLowerCase();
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
            aria-label="Filter by owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Owners</option>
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
                    <th className="py-3 px-4">Country</th>
                    <th className="py-3 px-4">Categories</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Civilian</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Last Checked</th>
                    <th className="py-3 px-4 text-right">Site</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filtered.map((school) => {
                    const url = sanitizeHttpUrl(school.websiteLink || school.sourceLink);
                    return (
                      <tr
                        key={school.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onOpenSchool(school.id)}
                            className="text-left font-semibold text-[#6A428C] dark:text-[#F9A638] hover:underline cursor-pointer"
                          >
                            {school.name}
                          </button>
                          {school.admissionsEmail && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {school.admissionsEmail}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {school.country}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-mono-tabular text-slate-800 dark:text-slate-200">
                            {school.categories.join(', ')}
                          </div>
                          {school.categoriesNote && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {school.categoriesNote}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <PriorityBadge priority={school.priority} />
                        </td>
                        <td className="py-3 px-4">
                          <CivilianCheckBadge status={school.civilianCheck} />
                        </td>
                        <td className="py-3 px-4">
                          <VerificationBadge status={school.verificationStatus} />
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {school.owner || 'Unassigned'}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono-tabular text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {school.lastCheckedDate || 'Never'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open website for ${school.name}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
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
            {filtered.map((school) => (
              <div
                key={school.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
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
                  <PriorityBadge priority={school.priority} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CivilianCheckBadge status={school.civilianCheck} />
                  <VerificationBadge status={school.verificationStatus} />
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Owner: {school.owner || 'Unassigned'}</span>
                  <span className="font-mono-tabular">Checked: {school.lastCheckedDate || 'Never'}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
