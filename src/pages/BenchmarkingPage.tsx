import { useState } from 'react';
import { AlertCircle, ArrowRight, Gauge, Play, RefreshCw } from 'lucide-react';
import {
  ExecutionTimeChart,
  HitMissRatioChart,
  WorkloadComparisonChart,
  type AlgorithmChartDatum,
  type WorkloadChartDatum,
} from '../charts/PerformanceCharts';
import type { NavSection } from '../components/Sidebar';
import {
  benchmarkCache,
  type AlgorithmName,
  type BenchmarkResponse,
  type WorkloadType,
} from '../services/api';

interface BenchmarkingPageProps {
  recencyBenchmark: BenchmarkResponse | null;
  frequencyBenchmark: BenchmarkResponse | null;
  isDark: boolean;
  onUpdateBenchmarks: (
    recency: BenchmarkResponse,
    frequency: BenchmarkResponse
  ) => void;
  onNavigate: (section: NavSection) => void;
}

export function BenchmarkingPage({
  recencyBenchmark,
  frequencyBenchmark,
  isDark,
  onUpdateBenchmarks,
  onNavigate,
}: BenchmarkingPageProps) {
  const [selectedWorkload, setSelectedWorkload] = useState<WorkloadType>('recency_biased');
  const [capacityInput, setCapacityInput] = useState<string>('16');
  const [requestCountInput, setRequestCountInput] = useState<string>('5000');
  const [repetitionsInput, setRepetitionsInput] = useState<string>('5');
  const [seedInput, setSeedInput] = useState<string>('42');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBenchmark =
    selectedWorkload === 'recency_biased' ? recencyBenchmark : frequencyBenchmark;

  const handleRunBenchmarks = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const capacity = Number(capacityInput);
    const requestCount = Number(requestCountInput);
    const repetitions = Number(repetitionsInput);
    const seed = Number(seedInput);

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      setError('Cache capacity must be an integer between 1 and 500.');
      return;
    }
    if (!Number.isInteger(requestCount) || requestCount < 10 || requestCount > 50000) {
      setError('Request count must be an integer between 10 and 50,000.');
      return;
    }
    if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 30) {
      setError('Repetitions must be an integer between 1 and 30.');
      return;
    }

    setIsRunning(true);
    try {
      const [recencyRes, frequencyRes] = await Promise.all([
        benchmarkCache({
          capacity,
          requestCount,
          workloadType: 'recency_biased',
          repetitions,
          seed: Number.isFinite(seed) ? seed : 42,
        }),
        benchmarkCache({
          capacity,
          requestCount,
          workloadType: 'frequency_skewed',
          repetitions,
          seed: Number.isFinite(seed) ? seed : 42,
        }),
      ]);
      onUpdateBenchmarks(recencyRes, frequencyRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Benchmark execution failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const chartData: AlgorithmChartDatum[] = activeBenchmark
    ? activeBenchmark.results.map((r) => ({
        algorithm: r.algorithm,
        hitRate: r.hitRate,
        missRate: r.missRate,
        executionTimeMs: r.totalExecutionTimeMs,
        evictions: r.evictions,
      }))
    : [];

  const crossWorkloadData: WorkloadChartDatum[] = (['FIFO', 'LRU', 'LFU'] as AlgorithmName[]).map(
    (alg) => ({
      algorithm: alg,
      recencyHitRate:
        recencyBenchmark?.results.find((r) => r.algorithm === alg)?.hitRate ?? 0,
      frequencyHitRate:
        frequencyBenchmark?.results.find((r) => r.algorithm === alg)?.hitRate ?? 0,
    })
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Performance Benchmarking Suite
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Execute FIFO, LRU, and LFU on identical generated workloads with high-resolution timers averaged over multiple repetitions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('comparison')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <span>Full Comparison View</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Workload Selector + Parameters Form */}
      <form
        onSubmit={handleRunBenchmarks}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Workload Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setSelectedWorkload('recency_biased')}
            className={`rounded-xl border p-4 text-left transition-colors ${
              selectedWorkload === 'recency_biased'
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Workload A: Recency-Biased
              </span>
              <span className="text-xs font-mono text-blue-600 dark:text-blue-400">
                {selectedWorkload === 'recency_biased' ? 'Viewing' : 'Select'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Shifting working sets where recently accessed keys are likely to be requested again soon before phase transitions occur.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedWorkload('frequency_skewed')}
            className={`rounded-xl border p-4 text-left transition-colors ${
              selectedWorkload === 'frequency_skewed'
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Workload B: Frequency-Skewed
              </span>
              <span className="text-xs font-mono text-blue-600 dark:text-blue-400">
                {selectedWorkload === 'frequency_skewed' ? 'Viewing' : 'Select'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Hot-spot skewed access pattern where a small subset of keys receives heavy traffic amid one-time scan keys.
            </p>
          </button>
        </div>

        {/* Numeric Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="bench-capacity"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Cache Capacity
            </label>
            <input
              id="bench-capacity"
              type="number"
              min={1}
              max={500}
              value={capacityInput}
              onChange={(e) => setCapacityInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="bench-requests"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Request Count
            </label>
            <input
              id="bench-requests"
              type="number"
              min={10}
              max={50000}
              value={requestCountInput}
              onChange={(e) => setRequestCountInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="bench-reps"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Repetitions (Averaged)
            </label>
            <input
              id="bench-reps"
              type="number"
              min={1}
              max={30}
              value={repetitionsInput}
              onChange={(e) => setRepetitionsInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="bench-seed"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Generator Seed
            </label>
            <input
              id="bench-seed"
              type="number"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Hit Rate = (Hits / Total Requests) × 100 · Miss Rate = (Misses / Total Requests) × 100
          </div>
          <button
            type="submit"
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0"
          >
            {isRunning ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>{isRunning ? 'Benchmarking...' : 'Run Benchmark (Both Workloads)'}</span>
          </button>
        </div>
      </form>

      {/* Active Benchmark Results */}
      {activeBenchmark ? (
        <div className="space-y-6">
          {/* Result Summary Banner */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeBenchmark.workloadLabel} — Results
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {activeBenchmark.workloadDescription}
                </p>
              </div>
              <div className="text-xs font-mono text-slate-700 dark:text-slate-300 shrink-0">
                Top Policy:{' '}
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {activeBenchmark.bestAlgorithm}
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Algorithm</th>
                    <th className="py-2.5 px-3 text-right">Requests</th>
                    <th className="py-2.5 px-3 text-right">Hits</th>
                    <th className="py-2.5 px-3 text-right">Misses</th>
                    <th className="py-2.5 px-3 text-right">Hit Rate</th>
                    <th className="py-2.5 px-3 text-right">Miss Rate</th>
                    <th className="py-2.5 px-3 text-right">Evictions</th>
                    <th className="py-2.5 px-3 text-right">Total Time (ms)</th>
                    <th className="py-2.5 pl-3 text-right">Avg / Req (µs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {activeBenchmark.results.map((r) => (
                    <tr
                      key={r.algorithm}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pr-4 font-sans font-bold text-slate-900 dark:text-slate-100">
                        {r.algorithm}
                        {r.algorithm === activeBenchmark.bestAlgorithm && (
                          <span className="ml-2 text-xs font-mono font-medium text-emerald-600 dark:text-emerald-400">
                            Best
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                        {r.totalRequests}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                        {r.hits}
                      </td>
                      <td className="py-3 px-3 text-right text-red-600 dark:text-red-400 font-semibold">
                        {r.misses}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                        {r.hitRate.toFixed(2)}%
                      </td>
                      <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                        {r.missRate.toFixed(2)}%
                      </td>
                      <td className="py-3 px-3 text-right text-orange-600 dark:text-orange-400">
                        {r.evictions}
                      </td>
                      <td className="py-3 px-3 text-right text-blue-600 dark:text-blue-400">
                        {r.totalExecutionTimeMs.toFixed(4)}
                      </td>
                      <td className="py-3 pl-3 text-right text-slate-700 dark:text-slate-300">
                        {r.avgTimePerRequestUs.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeBenchmark.analysisSummary}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                <strong className="font-semibold">Measurement Note:</strong>{' '}
                {activeBenchmark.environmentNote} (Averaged across {activeBenchmark.repetitions}{' '}
                independent runs.)
              </p>
              <div className="pt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Trace preview (first {activeBenchmark.sampleSequence.length} keys):{' '}
                {activeBenchmark.sampleSequence.join(', ')}
              </div>
            </div>
          </div>

          {/* Benchmark Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                {activeBenchmark.workloadLabel} — Hit vs Miss Rate
              </h4>
              <HitMissRatioChart data={chartData} isDark={isDark} />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                {activeBenchmark.workloadLabel} — Execution Time (ms)
              </h4>
              <ExecutionTimeChart data={chartData} isDark={isDark} />
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Side-by-Side Hit Rate: Workload A vs Workload B
              </h4>
              <WorkloadComparisonChart data={crossWorkloadData} isDark={isDark} />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <Gauge className="h-8 w-8 mx-auto text-slate-400 mb-2" />
          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Click &ldquo;Run Benchmark&rdquo; above to measure Workload A and Workload B.
          </div>
        </div>
      )}
    </div>
  );
}
