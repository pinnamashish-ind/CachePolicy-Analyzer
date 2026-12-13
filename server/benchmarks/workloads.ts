import { FIFOCache } from '../algorithms/fifo.ts';
import { LRUCache } from '../algorithms/lru.ts';
import { LFUCache } from '../algorithms/lfu.ts';
import type { AlgorithmName } from '../services/simulator.ts';

export type WorkloadType = 'recency_biased' | 'frequency_skewed';

export interface BenchmarkAlgorithmResult {
  algorithm: AlgorithmName;
  capacity: number;
  totalRequests: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
  missRate: number;
  totalExecutionTimeMs: number;
  avgTimePerRequestUs: number;
  repetitions: number;
}

export interface BenchmarkResponse {
  workloadType: WorkloadType;
  workloadLabel: string;
  workloadDescription: string;
  capacity: number;
  requestCount: number;
  repetitions: number;
  sampleSequence: string[];
  results: BenchmarkAlgorithmResult[];
  bestAlgorithm: AlgorithmName;
  analysisSummary: string;
  environmentNote: string;
}

/**
 * Deterministic PRNG (Mulberry32) so identical seeds produce reproducible traces.
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateWorkload(
  workloadType: WorkloadType,
  requestCount: number,
  capacity: number,
  seed = 42
): string[] {
  const rng = createRng(seed);
  const sequence: string[] = [];

  if (workloadType === 'recency_biased') {
    const workingSetSize = Math.max(2, Math.min(capacity, 12));
    const universeSize = Math.max(workingSetSize * 4, 24);
    const phaseLength = Math.max(12, Math.floor(requestCount / 6));
    const recentWindow: string[] = [];

    for (let i = 0; i < requestCount; i += 1) {
      const phase = Math.floor(i / phaseLength);
      const base = (phase * Math.max(2, Math.floor(workingSetSize / 2))) % universeSize;
      let key: string;

      if (recentWindow.length > 0 && rng() < 0.78) {
        const idxBias = Math.floor(Math.pow(rng(), 1.8) * recentWindow.length);
        key = recentWindow[recentWindow.length - 1 - idxBias];
      } else {
        const offset = Math.floor(rng() * workingSetSize);
        key = `K${((base + offset) % universeSize) + 1}`;
      }

      sequence.push(key);
      const existingIdx = recentWindow.indexOf(key);
      if (existingIdx !== -1) {
        recentWindow.splice(existingIdx, 1);
      }
      recentWindow.push(key);
      if (recentWindow.length > workingSetSize) {
        recentWindow.shift();
      }
    }
    return sequence;
  }

  // Frequency-skewed workload
  const hotCount = Math.max(
    1,
    Math.min(capacity > 1 ? capacity - 1 : 1, Math.max(2, Math.floor(capacity / 2)))
  );
  const hotKeys = Array.from({ length: hotCount }, (_, i) => `HOT_${i + 1}`);
  const coldUniverse = Math.max(30, capacity * 8);

  for (let i = 0; i < requestCount; i += 1) {
    const r = rng();
    if (r < 0.72) {
      const idx = Math.min(hotCount - 1, Math.floor(Math.pow(rng(), 2.0) * hotCount));
      sequence.push(hotKeys[idx]);
    } else if (r < 0.86) {
      const warmId = Math.floor(rng() * Math.max(3, capacity + 2)) + 1;
      sequence.push(`WARM_${warmId}`);
    } else {
      const coldId = (i % coldUniverse) + 1;
      sequence.push(`SCAN_${coldId}`);
    }
  }

  return sequence;
}

export function runBenchmark(
  capacity: number,
  requestCount: number,
  workloadType: WorkloadType,
  repetitions = 5,
  seed = 42
): BenchmarkResponse {
  const sequence = generateWorkload(workloadType, requestCount, capacity, seed);

  const specs: Array<{ name: AlgorithmName; factory: () => FIFOCache | LRUCache | LFUCache }> = [
    { name: 'FIFO', factory: () => new FIFOCache(capacity) },
    { name: 'LRU', factory: () => new LRUCache(capacity) },
    { name: 'LFU', factory: () => new LFUCache(capacity) },
  ];

  const results: BenchmarkAlgorithmResult[] = [];

  for (const spec of specs) {
    let totalNs = 0;
    let finalHits = 0;
    let finalMisses = 0;
    let finalEvictions = 0;

    for (let rep = 0; rep < repetitions; rep += 1) {
      const cache = spec.factory();
      const startNs = process.hrtime.bigint();
      for (let i = 0; i < sequence.length; i += 1) {
        cache.access(sequence[i]);
      }
      const elapsedNs = Number(process.hrtime.bigint() - startNs);
      totalNs += elapsedNs;
      finalHits = cache.hits;
      finalMisses = cache.misses;
      finalEvictions = cache.evictions;
    }

    const avgNs = totalNs / repetitions;
    const totalExecutionTimeMs = Number((avgNs / 1_000_000).toFixed(4));
    const avgTimePerRequestUs =
      requestCount > 0 ? Number((avgNs / 1_000 / requestCount).toFixed(4)) : 0;
    const hitRate = requestCount > 0 ? Number(((finalHits / requestCount) * 100).toFixed(2)) : 0;
    const missRate =
      requestCount > 0 ? Number(((finalMisses / requestCount) * 100).toFixed(2)) : 0;

    results.push({
      algorithm: spec.name,
      capacity,
      totalRequests: requestCount,
      hits: finalHits,
      misses: finalMisses,
      evictions: finalEvictions,
      hitRate,
      missRate,
      totalExecutionTimeMs,
      avgTimePerRequestUs,
      repetitions,
    });
  }

  const sorted = [...results].sort((a, b) => {
    if (b.hitRate !== a.hitRate) return b.hitRate - a.hitRate;
    return a.totalExecutionTimeMs - b.totalExecutionTimeMs;
  });
  const best = sorted[0];

  const workloadLabel =
    workloadType === 'recency_biased'
      ? 'Workload A: Recency-Biased'
      : 'Workload B: Frequency-Skewed';

  const workloadDescription =
    workloadType === 'recency_biased'
      ? 'Shifting temporal working sets where recently accessed keys are likely to be requested again soon.'
      : 'Hot-spot access distribution where a small core set of keys receives heavy traffic amid transient scan keys.';

  const analysisSummary =
    workloadType === 'recency_biased'
      ? `${best.algorithm} achieved the highest hit rate (${best.hitRate}%) on this recency-biased trace. Because working sets shift over time, policies that promote recently accessed items (LRU) adapt quickly to phase changes, whereas pure frequency tracking (LFU) can retain stale high-count keys from earlier phases and FIFO ignores recency on hits.`
      : `${best.algorithm} achieved the highest hit rate (${best.hitRate}%) on this frequency-skewed trace. Frequency-aware eviction (LFU) protects consistently hot items against one-time scan keys, while FIFO and LRU can prematurely evict hot keys when bursts of cold keys arrive.`;

  return {
    workloadType,
    workloadLabel,
    workloadDescription,
    capacity,
    requestCount,
    repetitions,
    sampleSequence: sequence.slice(0, 30),
    results,
    bestAlgorithm: best.algorithm,
    analysisSummary,
    environmentNote:
      'Measured using high-resolution monotonic timers across multiple repetitions. Execution times vary depending on CPU architecture, runtime load, and JIT compilation state.',
  };
}
