import { FIFOCache, type CacheItemSnapshot } from '../algorithms/fifo.ts';
import { LRUCache } from '../algorithms/lru.ts';
import { LFUCache } from '../algorithms/lfu.ts';

export type AlgorithmName = 'FIFO' | 'LRU' | 'LFU';

export interface SimulationStep {
  step: number;
  key: string;
  status: 'HIT' | 'MISS';
  cacheState: CacheItemSnapshot[];
  frequencies: Record<string, number> | null;
  evictedKey: string | null;
  insertedKey: string | null;
  explanation: string;
  hitsSoFar: number;
  missesSoFar: number;
  evictionsSoFar: number;
  hitRateSoFar: number;
}

export interface AlgorithmSimulationResult {
  algorithm: AlgorithmName;
  capacity: number;
  totalRequests: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
  missRate: number;
  executionTimeMs: number;
  avgTimePerRequestUs: number;
  history: SimulationStep[];
}

export interface SimulationResponse {
  capacity: number;
  totalRequests: number;
  sequence: string[];
  results: Partial<Record<AlgorithmName, AlgorithmSimulationResult>>;
}

function buildExplanation(
  algorithm: AlgorithmName,
  key: string,
  isHit: boolean,
  evictedKey: string | null,
  cacheSize: number,
  capacity: number,
  freq?: number
): string {
  if (isHit) {
    if (algorithm === 'FIFO') {
      return `Cache HIT for '${key}'. FIFO keeps insertion order unchanged on hits.`;
    }
    if (algorithm === 'LRU') {
      return `Cache HIT for '${key}'. Moved '${key}' to the Most Recently Used (MRU) position.`;
    }
    return `Cache HIT for '${key}'. Incremented access frequency to ${freq ?? 1} and updated bucket recency.`;
  }

  if (evictedKey !== null) {
    if (algorithm === 'FIFO') {
      return `Cache MISS for '${key}'. Cache full (${capacity}/${capacity}); evicted oldest inserted key '${evictedKey}' and inserted '${key}'.`;
    }
    if (algorithm === 'LRU') {
      return `Cache MISS for '${key}'. Cache full (${capacity}/${capacity}); evicted Least Recently Used key '${evictedKey}' and inserted '${key}' at MRU.`;
    }
    return `Cache MISS for '${key}'. Cache full (${capacity}/${capacity}); evicted lowest-frequency (LRU tie-broken) key '${evictedKey}' and inserted '${key}' with freq 1.`;
  }

  return `Cache MISS for '${key}'. Inserted '${key}' into free slot (${cacheSize}/${capacity}).`;
}

function createCache(algorithm: AlgorithmName, capacity: number): FIFOCache | LRUCache | LFUCache {
  if (algorithm === 'FIFO') return new FIFOCache(capacity);
  if (algorithm === 'LRU') return new LRUCache(capacity);
  return new LFUCache(capacity);
}

export function runSimulationForAlgorithm(
  algorithm: AlgorithmName,
  capacity: number,
  sequence: string[]
): AlgorithmSimulationResult {
  const totalRequests = sequence.length;

  // Pure algorithm timing using high-resolution monotonic timer
  const benchCache = createCache(algorithm, capacity);
  const startNs = process.hrtime.bigint();
  for (let i = 0; i < sequence.length; i += 1) {
    benchCache.access(sequence[i]);
  }
  const elapsedNs = Number(process.hrtime.bigint() - startNs);

  // Isolated visual trace execution
  const traceCache = createCache(algorithm, capacity);
  const history: SimulationStep[] = [];

  for (let idx = 0; idx < sequence.length; idx += 1) {
    const key = sequence[idx];
    const { isHit, evictedKey, insertedKey } = traceCache.access(key);
    const snapshot = traceCache.snapshot();
    const frequencies = traceCache instanceof LFUCache ? traceCache.frequencies() : null;
    const curFreq = frequencies ? frequencies[key] : undefined;
    const processed = idx + 1;
    const hitRateSoFar = Number(((traceCache.hits / processed) * 100).toFixed(2));

    history.push({
      step: processed,
      key,
      status: isHit ? 'HIT' : 'MISS',
      cacheState: snapshot,
      frequencies,
      evictedKey,
      insertedKey,
      explanation: buildExplanation(
        algorithm,
        key,
        isHit,
        evictedKey,
        snapshot.length,
        capacity,
        curFreq
      ),
      hitsSoFar: traceCache.hits,
      missesSoFar: traceCache.misses,
      evictionsSoFar: traceCache.evictions,
      hitRateSoFar,
    });
  }

  const hitRate = totalRequests > 0 ? Number(((traceCache.hits / totalRequests) * 100).toFixed(2)) : 0;
  const missRate = totalRequests > 0 ? Number(((traceCache.misses / totalRequests) * 100).toFixed(2)) : 0;
  const executionTimeMs = Number((elapsedNs / 1_000_000).toFixed(4));
  const avgTimePerRequestUs =
    totalRequests > 0 ? Number((elapsedNs / 1_000 / totalRequests).toFixed(4)) : 0;

  return {
    algorithm,
    capacity,
    totalRequests,
    hits: traceCache.hits,
    misses: traceCache.misses,
    evictions: traceCache.evictions,
    hitRate,
    missRate,
    executionTimeMs,
    avgTimePerRequestUs,
    history,
  };
}

export function runSimulation(
  capacity: number,
  sequence: string[],
  algorithms: AlgorithmName[]
): SimulationResponse {
  const results: Partial<Record<AlgorithmName, AlgorithmSimulationResult>> = {};
  for (const alg of algorithms) {
    results[alg] = runSimulationForAlgorithm(alg, capacity, sequence);
  }
  return {
    capacity,
    totalRequests: sequence.length,
    sequence,
    results,
  };
}
