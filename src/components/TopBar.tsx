import { Menu, Moon, Play, Sun } from 'lucide-react';
import type { NavSection } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  onRunQuickSimulation: () => void;
  isSimulating: boolean;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Overview Dashboard',
  configuration: 'Cache Configuration',
  simulation: 'Step-by-Step Visualization',
  benchmarking: 'Performance Benchmarking',
  comparison: 'Algorithm Comparison',
};

export function TopBar({
  activeSection,
  theme,
  onToggleTheme,
  onOpenMobileNav,
  onRunQuickSimulation,
  isSimulating,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Workspace
          </span>
          <span className="hidden sm:inline text-slate-400 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Light Theme</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dark Theme</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRunQuickSimulation}
          disabled={isSimulating}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{isSimulating ? 'Running...' : 'Run Simulation'}</span>
        </button>
      </div>
    </header>
  );
}
