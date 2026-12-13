import { Router, type Request, type Response } from 'express';
import { runSimulation, type AlgorithmName } from '../services/simulator.ts';
import { generateWorkload, runBenchmark, type WorkloadType } from '../benchmarks/workloads.ts';

const VALID_ALGORITHMS = new Set<AlgorithmName>(['FIFO', 'LRU', 'LFU']);
const VALID_WORKLOADS = new Set<WorkloadType>(['recency_biased', 'frequency_skewed']);

export const apiRouter = Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'CachePolicyAnalyzer API',
    runtime: 'node-express-ts',
  });
});

apiRouter.post('/simulate', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const capacity = Number(body.capacity);

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      res.status(400).json({
        error: 'Cache capacity must be an integer between 1 and 500.',
      });
      return;
    }

    if (!Array.isArray(body.sequence)) {
      res.status(400).json({
        error: 'Request sequence must be an array of string keys.',
      });
      return;
    }

    const sequence = body.sequence
      .map((item: unknown) => String(item).trim())
      .filter((item: string) => item.length > 0);

    if (sequence.length > 10000) {
      res.status(400).json({
        error: 'Request sequence cannot exceed 10,000 items for step visualization.',
      });
      return;
    }

    const rawAlgorithms: unknown[] = Array.isArray(body.algorithms)
      ? body.algorithms
      : ['FIFO', 'LRU', 'LFU'];

    const algorithms: AlgorithmName[] = [];
    for (const alg of rawAlgorithms) {
      if (typeof alg === 'string' && VALID_ALGORITHMS.has(alg as AlgorithmName)) {
        if (!algorithms.includes(alg as AlgorithmName)) {
          algorithms.push(alg as AlgorithmName);
        }
      } else {
        res.status(400).json({
          error: `Unsupported algorithm '${String(alg)}'. Allowed values: FIFO, LRU, LFU.`,
        });
        return;
      }
    }

    if (algorithms.length === 0) {
      res.status(400).json({
        error: 'Select at least one algorithm (FIFO, LRU, or LFU).',
      });
      return;
    }

    const result = runSimulation(capacity, sequence, algorithms);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Simulation failed.';
    res.status(500).json({ error: message });
  }
});

apiRouter.post('/benchmark', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const capacity = Number(body.capacity);
    const requestCount = Number(body.requestCount);
    const repetitions = body.repetitions !== undefined ? Number(body.repetitions) : 5;
    const seed = body.seed !== undefined ? Number(body.seed) : 42;
    const workloadType = String(body.workloadType ?? 'recency_biased') as WorkloadType;

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      res.status(400).json({
        error: 'Cache capacity must be an integer between 1 and 500.',
      });
      return;
    }

    if (!Number.isInteger(requestCount) || requestCount < 10 || requestCount > 50000) {
      res.status(400).json({
        error: 'Request count must be an integer between 10 and 50,000.',
      });
      return;
    }

    if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 30) {
      res.status(400).json({
        error: 'Repetitions must be an integer between 1 and 30.',
      });
      return;
    }

    if (!VALID_WORKLOADS.has(workloadType)) {
      res.status(400).json({
        error: `Invalid workloadType '${workloadType}'. Use 'recency_biased' or 'frequency_skewed'.`,
      });
      return;
    }

    const result = runBenchmark(
      capacity,
      requestCount,
      workloadType,
      repetitions,
      Number.isFinite(seed) ? seed : 42
    );
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Benchmark execution failed.';
    res.status(500).json({ error: message });
  }
});

apiRouter.post('/workload/generate', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const capacity = Number(body.capacity ?? 4);
    const requestCount = Number(body.requestCount ?? 25);
    const workloadType = String(body.workloadType ?? 'recency_biased') as WorkloadType;
    const seed = body.seed !== undefined ? Number(body.seed) : 42;

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      res.status(400).json({ error: 'Cache capacity must be between 1 and 500.' });
      return;
    }
    if (!Number.isInteger(requestCount) || requestCount < 1 || requestCount > 10000) {
      res.status(400).json({ error: 'Request count must be between 1 and 10,000.' });
      return;
    }
    if (!VALID_WORKLOADS.has(workloadType)) {
      res.status(400).json({ error: 'Invalid workload type.' });
      return;
    }

    const sequence = generateWorkload(
      workloadType,
      requestCount,
      capacity,
      Number.isFinite(seed) ? seed : 42
    );
    res.json({ workloadType, capacity, requestCount, sequence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate workload.';
    res.status(500).json({ error: message });
  }
});
