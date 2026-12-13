import {
  Activity,
  BarChart3,
  Cpu,
  Gauge,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export type NavSection =
  | 'dashboard'
  | 'configuration'
  | 'simulation'
  | 'benchmarking'
  | 'comparison';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Overview',
    description: 'Live metrics & summary',
    icon: LayoutDashboard,
  },
  {
    id: 'configuration',
    label: 'Configuration',
    description: 'Capacity & trace input',
    icon: SlidersHorizontal,
  },
  {
    id: 'simulation',
    label: 'Visualization',
    description: 'Step-by-step execution',
    icon: Activity,
  },
  {
    id: 'benchmarking',
    label: 'Benchmarking',
    description: 'Recency & skewed loads',
    icon: Gauge,
  },
  {
    id: 'comparison',
    label: 'Comparison',
    description: 'Policy matrix & charts',
    icon: BarChart3,
  },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              <Cpu className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                CachePolicyAnalyzer
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Analyze. Simulate. Optimize.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-white dark:text-slate-900'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight whitespace-nowrap truncate">
                    {item.label}
                  </div>
                  <div
                    className={`text-xs leading-tight mt-0.5 truncate ${
                      isActive
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Target Complexities
        </div>
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <div className="flex items-center justify-between">
            <span>FIFO (Map + Queue)</span>
            <span className="text-slate-900 dark:text-slate-200 font-medium">O(1)</span>
          </div>
          <div className="flex items-center justify-between">
            <span>LRU (Map + DLL)</span>
            <span className="text-slate-900 dark:text-slate-200 font-medium">O(1)</span>
          </div>
          <div className="flex items-center justify-between">
            <span>LFU (Freq Buckets)</span>
            <span className="text-slate-900 dark:text-slate-200 font-medium">O(1)*</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
