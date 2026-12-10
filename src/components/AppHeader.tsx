import { LogOut, Plus } from 'lucide-react';
import type { AppRoute, TeamMember } from '../types/domain';
import { ThemeToggle } from './ThemeToggle';
import { RoleBadge } from './StatusBadge';

interface AppHeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  member: TeamMember;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => void;
  onAddSchool: () => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'today', label: 'Today' },
  { route: 'schools', label: 'Schools' },
  { route: 'outreach', label: 'Outreach Log' },
  { route: 'reports', label: 'Reports' },
  { route: 'team', label: 'Team' },
];

export function AppHeader({
  activeRoute,
  onNavigate,
  member,
  theme,
  onToggleTheme,
  onSignOut,
  onAddSchool,
}: AppHeaderProps) {
  const effectiveRoute = activeRoute === 'school_detail' ? 'schools' : activeRoute;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onNavigate('today')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A428C] rounded-lg"
        >
          <img
            src="/assets/aistudio/image_316af0df.png"
            alt="Aero Launch logo"
            className="w-9 h-9 rounded-full object-cover shrink-0"
          />
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Aero Launch
          </span>
        </button>

        {/* Zone 2: Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = effectiveRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A428C] ${
                  active
                    ? 'text-[#6A428C] dark:text-[#F9A638] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#6A428C] dark:bg-[#F9A638]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions & Account */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onAddSchool}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A428C]"
          >
            <Plus className="w-4 h-4 text-[#F9A638]" />
            <span>Add School</span>
          </button>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 max-w-[140px] truncate">
                {member.displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {member.role}
              </div>
            </div>
            <RoleBadge role={member.role} />
          </div>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Secondary Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active = effectiveRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              aria-current={active ? 'page' : undefined}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#6A428C] text-white dark:bg-[#F9A638] dark:text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
