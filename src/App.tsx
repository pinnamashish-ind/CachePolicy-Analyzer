import { useEffect, useState } from 'react';
import { Sidebar, type NavSection } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './dashboard/DashboardPage';
import {
  ConfigurationPage,
  parseSequenceInput,
  type ConfigWorkloadOption,
} from './pages/ConfigurationPage';
import { SimulationPage } from './simulation/SimulationPage';
import { BenchmarkingPage } from './pages/BenchmarkingPage';
import { ComparisonPage } from './comparison/ComparisonPage';
import {
  benchmarkCache,
  simulateCache,
  type AlgorithmName,
  type BenchmarkResponse,
  type SimulationResponse,
} from './services/api';

const DEFAULT_CAPACITY = 3;
const DEFAULT_SEQUENCE_TEXT = 'A, B, C, A, D, A, B';
const DEFAULT_ALGORITHMS: AlgorithmName[] = ['FIFO', 'LRU', 'LFU'];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('cpa_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'dark';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  // Configuration state
  const [capacity, setCapacity] = useState<number>(DEFAULT_CAPACITY);
  const [sequenceText, setSequenceText] = useState<string>(DEFAULT_SEQUENCE_TEXT);
  const [selectedAlgorithms, setSelectedAlgorithms] =
    useState<AlgorithmName[]>(DEFAULT_ALGORITHMS);
  const [workloadOption, setWorkloadOption] = useState<ConfigWorkloadOption>('custom');

  // Execution state (strictly populated from real API executions)
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [recencyBenchmark, setRecencyBenchmark] = useState<BenchmarkResponse | null>(null);
  const [frequencyBenchmark, setFrequencyBenchmark] = useState<BenchmarkResponse | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('cpa_theme', theme);
  }, [theme]);

  // Execute initial simulation and benchmarks on load so every metric is real
  useEffect(() => {
    let active = true;
    async function loadInitialExecutions() {
      setIsInitialLoading(true);
      setApiError(null);
      try {
        const [simRes, recRes, freqRes] = await Promise.all([
          simulateCache({
            capacity: DEFAULT_CAPACITY,
            sequence: parseSequenceInput(DEFAULT_SEQUENCE_TEXT),
            algorithms: DEFAULT_ALGORITHMS,
          }),
          benchmarkCache({
            capacity: 16,
            requestCount: 5000,
            workloadType: 'recency_biased',
            repetitions: 5,
            seed: 42,
          }),
          benchmarkCache({
            capacity: 16,
            requestCount: 5000,
            workloadType: 'frequency_skewed',
            repetitions: 5,
            seed: 42,
          }),
        ]);
        if (!active) return;
        setSimulation(simRes);
        setRecencyBenchmark(recRes);
        setFrequencyBenchmark(freqRes);
      } catch (err) {
        if (!active) return;
        setApiError(err instanceof Error ? err.message : 'Failed to connect to simulation API.');
      } finally {
        if (active) setIsInitialLoading(false);
      }
    }
    void loadInitialExecutions();
    return () => {
      active = false;
    };
  }, []);

  const handleApplyAndSimulate = async (config: {
    capacity: number;
    sequenceText: string;
    sequence: string[];
    algorithms: AlgorithmName[];
    workloadOption: ConfigWorkloadOption;
  }) => {
    setIsSimulating(true);
    setApiError(null);
    try {
      const res = await simulateCache({
        capacity: config.capacity,
        sequence: config.sequence,
        algorithms: config.algorithms,
      });
      setCapacity(config.capacity);
      setSequenceText(config.sequenceText);
      setSelectedAlgorithms(config.algorithms);
      setWorkloadOption(config.workloadOption);
      setSimulation(res);
      setActiveSection('simulation');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleQuickRunSimulation = async () => {
    setIsSimulating(true);
    setApiError(null);
    try {
      const seq = parseSequenceInput(sequenceText);
      const res = await simulateCache({
        capacity,
        sequence: seq,
        algorithms: selectedAlgorithms,
      });
      setSimulation(res);
      if (activeSection === 'configuration') {
        setActiveSection('simulation');
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleResetDefaults = () => {
    setCapacity(DEFAULT_CAPACITY);
    setSequenceText(DEFAULT_SEQUENCE_TEXT);
    setSelectedAlgorithms(DEFAULT_ALGORITHMS);
    setWorkloadOption('custom');
    setApiError(null);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onOpenMobileNav={() => setMobileOpen(true)}
          onRunQuickSimulation={() => void handleQuickRunSimulation()}
          isSimulating={isSimulating}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {apiError && activeSection !== 'configuration' && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {apiError}
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardPage
              simulation={simulation}
              recencyBenchmark={recencyBenchmark}
              frequencyBenchmark={frequencyBenchmark}
              isLoading={isInitialLoading}
              isDark={theme === 'dark'}
              onNavigate={setActiveSection}
              onRunSimulation={() => void handleQuickRunSimulation()}
            />
          )}

          {activeSection === 'configuration' && (
            <ConfigurationPage
              capacity={capacity}
              sequenceText={sequenceText}
              selectedAlgorithms={selectedAlgorithms}
              workloadOption={workloadOption}
              isSimulating={isSimulating}
              serverError={apiError}
              onApplyAndSimulate={handleApplyAndSimulate}
              onResetDefaults={handleResetDefaults}
            />
          )}

          {activeSection === 'simulation' && (
            <SimulationPage simulation={simulation} onNavigate={setActiveSection} />
          )}

          {activeSection === 'benchmarking' && (
            <BenchmarkingPage
              recencyBenchmark={recencyBenchmark}
              frequencyBenchmark={frequencyBenchmark}
              isDark={theme === 'dark'}
              onUpdateBenchmarks={(rec, freq) => {
                setRecencyBenchmark(rec);
                setFrequencyBenchmark(freq);
              }}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'comparison' && (
            <ComparisonPage
              simulation={simulation}
              recencyBenchmark={recencyBenchmark}
              frequencyBenchmark={frequencyBenchmark}
              isDark={theme === 'dark'}
            />
          )}
        </main>
      </div>
    </div>
  );
}
