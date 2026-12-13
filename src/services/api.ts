export type AlgorithmName = 'FIFO' | 'LRU' | 'LFU';
export type WorkloadType = 'recency_biased' | 'frequency_skewed';

export interface CacheItemSnapshot {
  key: string;
  position: number;
  freq?: number;
  isEvictionCandidate: boolean;
}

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

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.detail === 'string'
          ? data.detail
          : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function checkApiHealth(): Promise<{ status: string; service: string }> {
  return requestJson('/health');
}

export async function simulateCache(payload: {
  capacity: number;
  sequence: string[];
  algorithms: AlgorithmName[];
}): Promise<SimulationResponse> {
  return requestJson<SimulationResponse>('/simulate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function benchmarkCache(payload: {
  capacity: number;
  requestCount: number;
  workloadType: WorkloadType;
  repetitions?: number;
  seed?: number;
}): Promise<BenchmarkResponse> {
  return requestJson<BenchmarkResponse>('/benchmark', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateWorkloadSequence(payload: {
  capacity: number;
  requestCount: number;
  workloadType: WorkloadType;
  seed?: number;
}): Promise<{ workloadType: WorkloadType; capacity: number; requestCount: number; sequence: string[] }> {
  return requestJson('/workload/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
