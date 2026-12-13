import { ArrowRight, Play, SlidersHorizontal } from 'lucide-react';
import {
  ExecutionTimeChart,
  HitMissRatioChart,
  WorkloadComparisonChart,
  type AlgorithmChartDatum,
  type WorkloadChartDatum,
} from '../charts/PerformanceCharts';
import type { NavSection } from '../components/Sidebar';
import type {
  AlgorithmName,
  AlgorithmSimulationResult,
  BenchmarkResponse,
  SimulationResponse,
} from '../services/api';

interface DashboardPageProps {
  simulation: SimulationResponse | null;
  recencyBenchmark: BenchmarkResponse | null;
  frequencyBenchmark: BenchmarkResponse | null;
  isLoading: boolean;
  isDark: boolean;
  onNavigate: (section: NavSection) => void;
  onRunSimulation: () => void;
}

const ALGORITHM_DESCRIPTIONS: Record<AlgorithmName, { structure: string; rule: string }> = {
  FIFO: {
    structure: 'HashMap + Queue (O(1))',
    rule: 'Evicts earliest inserted item; hits preserve queue order.',
  },
  LRU: {
    structure: 'HashMap + Doubly Linked List (O(1))',
    rule: 'Promotes accessed keys to MRU; evicts least recently used.',
  },
  LFU: {
    structure: 'HashMap + Frequency Buckets (O(1)*)',
    rule: 'Evicts lowest access count; breaks frequency ties with LRU.',
  },
};

export function DashboardPage({
  simulation,
  recencyBenchmark,
  frequencyBenchmark,
  isLoading,
  isDark,
  onNavigate,
  onRunSimulation,
}: DashboardPageProps) {
  const simEntries = simulation
    ? (Object.values(simulation.results).filter(Boolean) as AlgorithmSimulationResult[])
    : [];

  // Aggregate metrics directly from live algorithm executions
  const totalRequestsProcessed = simEntries.reduce((acc, r) => acc + r.totalRequests, 0);
  const totalHits = simEntries.reduce((acc, r) => acc + r.hits, 0);
  const totalMisses = simEntries.reduce((acc, r) => acc + r.misses, 0);
  const totalEvictions = simEntries.reduce((acc, r) => acc + r.evictions, 0);
  const aggregateHitRate =
    totalRequestsProcessed > 0 ? (totalHits / totalRequestsProcessed) * 100 : 0;
  const aggregateMissRate =
    totalRequestsProcessed > 0 ? (totalMisses / totalRequestsProcessed) * 100 : 0;
  const avgExecutionTimeMs =
    simEntries.length > 0
      ? simEntries.reduce((acc, r) => acc + r.executionTimeMs, 0) / simEntries.length
      : 0;

  const chartData: AlgorithmChartDatum[] = simEntries.map((r) => ({
    algorithm: r.algorithm,
    hitRate: r.hitRate,
    missRate: r.missRate,
    executionTimeMs: r.executionTimeMs,
    evictions: r.evictions,
  }));

  const workloadComparisonData: WorkloadChartDatum[] = (['FIFO', 'LRU', 'LFU'] as AlgorithmName[]).map(
    (alg) => {
      const rMatch = recencyBenchmark?.results.find((r) => r.algorithm === alg);
      const fMatch = frequencyBenchmark?.results.find((r) => r.algorithm === alg);
      return {
        algorithm: alg,
        recencyHitRate: rMatch?.hitRate ?? 0,
        frequencyHitRate: fMatch?.hitRate ?? 0,
      };
    }
  );

  if (isLoading && !simulation) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Overview Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Cache Performance Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live metrics computed from isolated O(1) executions across{' '}
            <span className="font-mono text-slate-900 dark:text-slate-200">
              {simulation ? `${simulation.totalRequests} requests` : '0 requests'}
            </span>{' '}
            at capacity{' '}
            <span className="font-mono text-slate-900 dark:text-slate-200">
              {simulation?.capacity ?? '-'}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('configuration')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Configure Trace</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('simulation')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Step Visualizer</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Empty state if user ran an empty sequence */}
      {simEntries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No simulation results available
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure a cache capacity and request sequence to execute FIFO, LRU, and LFU policies.
          </p>
          <button
            type="button"
            onClick={onRunSimulation}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run Default Simulation</span>
          </button>
        </div>
      ) : (
        <>
          {/* 7 Required Overview KPI Metrics */}
          <section aria-label="Aggregate Execution Metrics">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Requests
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {totalRequestsProcessed}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {simEntries.length} {simEntries.length === 1 ? 'policy' : 'policies'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cache Hits
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {totalHits}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Combined hits
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cache Misses
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {totalMisses}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Combined misses
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Hit Ratio
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {aggregateHitRate.toFixed(1)}%
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mean across runs
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Miss Ratio
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {aggregateMissRate.toFixed(1)}%
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mean across runs
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Evictions
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-orange-600 dark:text-orange-400">
                  {totalEvictions}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Capacity replacements
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Avg Exec Time
                </div>
                <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {avgExecutionTimeMs.toFixed(3)}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  ms per policy
                </div>
              </div>
            </div>
          </section>

          {/* Algorithm Comparison Cards */}
          <section aria-label="Algorithm Comparison Cards">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Policy Breakdown on Active Sequence
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Capacity: {simulation?.capacity} · Requests: {simulation?.totalRequests}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(['FIFO', 'LRU', 'LFU'] as AlgorithmName[]).map((alg) => {
                const res = simulation?.results[alg];
                const meta = ALGORITHM_DESCRIPTIONS[alg];
                return (
                  <div
                    key={alg}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {alg}
                        </h4>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {meta.structure}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {meta.rule}
                      </p>
                    </div>

                    {res ? (
                      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 font-mono tabular-nums">
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                            Hit Rate
                          </div>
                          <div className="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">
                            {res.hitRate.toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                            Miss Rate
                          </div>
                          <div className="mt-0.5 text-base font-bold text-red-600 dark:text-red-400">
                            {res.missRate.toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                            Evictions
                          </div>
                          <div className="mt-0.5 text-base font-bold text-orange-600 dark:text-orange-400">
                            {res.evictions}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                            Hits / Misses
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {res.hits} / {res.misses}
                          </div>
                        </div>
                        <div className="col-span-2 text-right">
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                            Execution Time
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                            {res.executionTimeMs.toFixed(4)} ms
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        Not selected in current simulation run.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Charts Grid */}
          <section aria-label="Performance Charts" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Cache Hit & Miss Ratio Comparison
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Percentage of hits vs misses across selected algorithms on the active trace.
                </p>
              </div>
              <HitMissRatioChart data={chartData} isDark={isDark} />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Execution Time Comparison
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Measured wall-clock algorithm runtime in milliseconds using high-resolution timers.
                </p>
              </div>
              <ExecutionTimeChart data={chartData} isDark={isDark} />
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Algorithm Performance Across Synthetic Workloads
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Real benchmark comparison across Recency-Biased (Workload A) and Frequency-Skewed (Workload B) traces
                    {recencyBenchmark
                      ? ` (${recencyBenchmark.requestCount} requests, capacity ${recencyBenchmark.capacity})`
                      : ''}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('benchmarking')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Open Benchmarking Suite
                </button>
              </div>
              <WorkloadComparisonChart data={workloadComparisonData} isDark={isDark} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
