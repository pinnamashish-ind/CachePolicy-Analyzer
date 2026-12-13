import { useState } from 'react';
import {
  CumulativeHitRateLineChart,
  ExecutionTimeChart,
  HitMissRatioChart,
  type AlgorithmChartDatum,
  type StepTrendDatum,
} from '../charts/PerformanceCharts';
import type {
  AlgorithmName,
  AlgorithmSimulationResult,
  BenchmarkResponse,
  SimulationResponse,
} from '../services/api';

interface ComparisonPageProps {
  simulation: SimulationResponse | null;
  recencyBenchmark: BenchmarkResponse | null;
  frequencyBenchmark: BenchmarkResponse | null;
  isDark: boolean;
}

type ComparisonSource = 'simulation' | 'recency_biased' | 'frequency_skewed';

export function ComparisonPage({
  simulation,
  recencyBenchmark,
  frequencyBenchmark,
  isDark,
}: ComparisonPageProps) {
  const [source, setSource] = useState<ComparisonSource>('simulation');

  // Build standardized comparison rows depending on source
  let rows: Array<{
    algorithm: AlgorithmName;
    hits: number;
    misses: number;
    hitRate: number;
    missRate: number;
    evictions: number;
    executionTimeMs: number;
  }> = [];

  let subtitle = '';
  let bestAlgorithm: AlgorithmName | null = null;
  let analysisExplanation = '';

  if (source === 'simulation') {
    const entries = simulation
      ? (Object.values(simulation.results).filter(Boolean) as AlgorithmSimulationResult[])
      : [];
    rows = entries.map((r) => ({
      algorithm: r.algorithm,
      hits: r.hits,
      misses: r.misses,
      hitRate: r.hitRate,
      missRate: r.missRate,
      evictions: r.evictions,
      executionTimeMs: r.executionTimeMs,
    }));
    subtitle = simulation
      ? `Active custom/preset simulation (${simulation.totalRequests} requests, capacity ${simulation.capacity})`
      : 'No simulation run yet';

    if (rows.length > 0) {
      const sorted = [...rows].sort((a, b) =>
        b.hitRate !== a.hitRate ? b.hitRate - a.hitRate : a.executionTimeMs - b.executionTimeMs
      );
      bestAlgorithm = sorted[0].algorithm;
      const topRate = sorted[0].hitRate;
      const tied = sorted.filter((r) => r.hitRate === topRate).map((r) => r.algorithm);

      if (tied.length > 1) {
        analysisExplanation = `${tied.join(' and ')} tied with the highest hit rate (${topRate.toFixed(2)}%) on this request sequence. When access patterns lack strong recency vs frequency divergence or fit within capacity, multiple policies can yield identical hit counts—highlighting that algorithm choice depends on workload characteristics rather than a universal winner.`;
      } else if (bestAlgorithm === 'LRU') {
        analysisExplanation = `LRU achieved the highest hit rate (${topRate.toFixed(2)}%) on this trace because recently accessed keys were re-referenced before aging out, whereas FIFO could not promote hits and LFU may have retained stale frequency counts or evicted newer working-set items.`;
      } else if (bestAlgorithm === 'LFU') {
        analysisExplanation = `LFU achieved the highest hit rate (${topRate.toFixed(2)}%) because repeatedly accessed hot keys accumulated higher frequency counts, shielding them from eviction when infrequent keys entered the cache.`;
      } else {
        analysisExplanation = `FIFO achieved the highest hit rate (${topRate.toFixed(2)}%) on this sequence. While FIFO is simpler and does not reorder on hits, specific cyclic or sequential access patterns can occasionally align favorably with insertion-order eviction.`;
      }
    }
  } else {
    const bench = source === 'recency_biased' ? recencyBenchmark : frequencyBenchmark;
    if (bench) {
      rows = bench.results.map((r) => ({
        algorithm: r.algorithm,
        hits: r.hits,
        misses: r.misses,
        hitRate: r.hitRate,
        missRate: r.missRate,
        evictions: r.evictions,
        executionTimeMs: r.totalExecutionTimeMs,
      }));
      subtitle = `${bench.workloadLabel} (${bench.requestCount} requests, capacity ${bench.capacity}, ${bench.repetitions} reps avg)`;
      bestAlgorithm = bench.bestAlgorithm;
      analysisExplanation = bench.analysisSummary;
    }
  }

  const chartData: AlgorithmChartDatum[] = rows.map((r) => ({
    algorithm: r.algorithm,
    hitRate: r.hitRate,
    missRate: r.missRate,
    executionTimeMs: r.executionTimeMs,
    evictions: r.evictions,
  }));

  // Cumulative hit rate line chart data (from simulation steps, sampled cleanly if large)
  const simEntries = simulation
    ? (Object.values(simulation.results).filter(Boolean) as AlgorithmSimulationResult[])
    : [];
  const stepTrendData: StepTrendDatum[] = [];
  const activeAlgs = simEntries.map((r) => r.algorithm);
  if (simEntries.length > 0 && simEntries[0].history.length > 0) {
    const len = simEntries[0].history.length;
    const stride = len > 80 ? Math.ceil(len / 80) : 1;
    for (let i = 0; i < len; i += stride) {
      const point: StepTrendDatum = { step: i + 1 };
      for (const entry of simEntries) {
        point[entry.algorithm] = entry.history[i]?.hitRateSoFar ?? 0;
      }
      stepTrendData.push(point);
    }
    if ((len - 1) % stride !== 0) {
      const lastPoint: StepTrendDatum = { step: len };
      for (const entry of simEntries) {
        lastPoint[entry.algorithm] = entry.history[len - 1]?.hitRateSoFar ?? 0;
      }
      stepTrendData.push(lastPoint);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Algorithm Comparison &amp; Analysis
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Side-by-side quantitative evaluation of FIFO, LRU, and LFU. No single policy is universally optimal across all access patterns.
          </p>
        </div>

        {/* Source Segmented Filter */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
          {(
            [
              { id: 'simulation', label: 'Active Simulation' },
              { id: 'recency_biased', label: 'Workload A (Recency)' },
              { id: 'frequency_skewed', label: 'Workload B (Frequency)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSource(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                source === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Comparison Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Performance Metrics Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          </div>
          {bestAlgorithm && (
            <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
              Best on Selected Trace:{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {bestAlgorithm}
              </span>
            </div>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No comparison data available for this source yet.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Algorithm</th>
                  <th className="py-3 px-4 text-right">Hits</th>
                  <th className="py-3 px-4 text-right">Misses</th>
                  <th className="py-3 px-4 text-right">Hit Rate</th>
                  <th className="py-3 px-4 text-right">Miss Rate</th>
                  <th className="py-3 px-4 text-right">Evictions</th>
                  <th className="py-3 pl-4 text-right">Execution Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {rows.map((row) => (
                  <tr
                    key={row.algorithm}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 pr-4 font-sans font-bold text-slate-900 dark:text-slate-100">
                      {row.algorithm}
                      {row.algorithm === bestAlgorithm && (
                        <span className="ml-2 text-xs font-mono font-medium text-emerald-600 dark:text-emerald-400">
                          Best
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                      {row.hits}
                    </td>
                    <td className="py-3.5 px-4 text-right text-red-600 dark:text-red-400 font-semibold">
                      {row.misses}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-slate-100">
                      {row.hitRate.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                      {row.missRate.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right text-orange-600 dark:text-orange-400">
                      {row.evictions}
                    </td>
                    <td className="py-3.5 pl-4 text-right text-blue-600 dark:text-blue-400">
                      {row.executionTimeMs.toFixed(4)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {analysisExplanation && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Why this result occurred:{' '}
            </span>
            {analysisExplanation}
          </div>
        )}
      </section>

      {/* Bar Charts + Cumulative Line Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Hit Rate &amp; Miss Rate Comparison (Bar Chart)
          </h4>
          <HitMissRatioChart data={chartData} isDark={isDark} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Execution Time Comparison (Bar Chart)
          </h4>
          <ExecutionTimeChart data={chartData} isDark={isDark} />
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cumulative Hit Rate Progression Across Active Request Sequence (Line Chart)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Shows how each policy&apos;s hit ratio evolves request-by-request on the active simulation trace.
            </p>
          </div>
          <CumulativeHitRateLineChart
            data={stepTrendData}
            algorithms={activeAlgs}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Trade-off Reference Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
          Algorithmic Trade-Off Summary
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              FIFO (First In First Out)
            </div>
            <p>
              Maintains strict insertion order with minimal metadata overhead (HashMap + Queue). Performs predictably with low constant-factor latency, but suffers from Belady&apos;s anomaly and can evict frequently used keys simply because they entered early.
            </p>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              LRU (Least Recently Used)
            </div>
            <p>
              Uses a HashMap + Doubly Linked List to promote hits in O(1). Excels on workloads with strong temporal locality and shifting working sets, but sequential scans can flush hot items out of the cache.
            </p>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              LFU (Least Frequently Used)
            </div>
            <p>
              Tracks per-key frequency in O(1) buckets with LRU tie-breaking. Resists one-off scan pollution on skewed workloads, but reacts slowly when a previously hot key becomes cold (&ldquo;cache pollution from history&rdquo;).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
