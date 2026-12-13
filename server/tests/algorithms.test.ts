import assert from 'node:assert/strict';
import test from 'node:test';
import { FIFOCache } from '../algorithms/fifo.ts';
import { LRUCache } from '../algorithms/lru.ts';
import { LFUCache } from '../algorithms/lfu.ts';
import { runSimulation } from '../services/simulator.ts';
import { runBenchmark } from '../benchmarks/workloads.ts';

test('FIFO insertion and eviction keeps hit order unchanged', () => {
  const cache = new FIFOCache(3);
  const seq = ['A', 'B', 'C', 'A', 'D', 'A', 'B'];
  const hits = seq.map((k) => cache.access(k));
  assert.deepEqual(
    hits.map((h) => h.isHit),
    [false, false, false, true, false, false, false]
  );
  assert.equal(hits[4].evictedKey, 'A');
  assert.equal(hits[5].evictedKey, 'B');
  assert.equal(hits[6].evictedKey, 'C');
  assert.equal(cache.hits, 1);
  assert.equal(cache.misses, 6);
  assert.equal(cache.evictions, 3);
  assert.deepEqual(cache.keys(), ['D', 'A', 'B']);
});

test('LRU updates access order on hit and evicts least recently used', () => {
  const cache = new LRUCache(3);
  const seq = ['A', 'B', 'C', 'A', 'D', 'A', 'B'];
  const hits = seq.map((k) => cache.access(k));
  assert.deepEqual(
    hits.map((h) => h.isHit),
    [false, false, false, true, false, true, false]
  );
  assert.equal(hits[4].evictedKey, 'B');
  assert.equal(hits[6].evictedKey, 'C');
  assert.equal(cache.hits, 2);
  assert.equal(cache.misses, 5);
  assert.equal(cache.evictions, 2);
  assert.deepEqual(cache.keys(), ['B', 'A', 'D']);
});

test('LFU tracks frequencies and tie-breaks using LRU', () => {
  const cache = new LFUCache(2);
  cache.access('A');
  cache.access('B');
  cache.access('A'); // A=2, B=1
  const res = cache.access('C'); // Evicts B
  assert.equal(res.isHit, false);
  assert.equal(res.evictedKey, 'B');
  assert.deepEqual(cache.frequencies(), { A: 2, C: 1 });

  // Tie-break test
  const tie = new LFUCache(2);
  tie.access('X');
  tie.access('Y');
  tie.access('X');
  tie.access('Y'); // X=2 (older), Y=2 (newer)
  const tieRes = tie.access('Z');
  assert.equal(tieRes.evictedKey, 'X');
  assert.deepEqual(tie.frequencies(), { Y: 2, Z: 1 });
});

test('Capacity=1 and empty sequence edge cases', () => {
  for (const Ctor of [FIFOCache, LRUCache, LFUCache]) {
    assert.throws(() => new Ctor(0));
    const c = new Ctor(1);
    const seq = ['A', 'A', 'B', 'B', 'A'];
    const hits = seq.map((k) => c.access(k).isHit);
    assert.deepEqual(hits, [false, true, false, true, false]);
    assert.equal(c.evictions, 2);
  }

  const emptySim = runSimulation(3, [], ['FIFO', 'LRU', 'LFU']);
  assert.equal(emptySim.totalRequests, 0);
  assert.equal(emptySim.results.FIFO?.hits, 0);
  assert.equal(emptySim.results.LRU?.history.length, 0);
});

test('Benchmark execution returns valid metrics for both workloads', () => {
  const b1 = runBenchmark(4, 300, 'recency_biased', 2, 42);
  const b2 = runBenchmark(4, 300, 'frequency_skewed', 2, 42);
  for (const b of [b1, b2]) {
    assert.equal(b.results.length, 3);
    for (const r of b.results) {
      assert.equal(r.hits + r.misses, 300);
      assert.ok(r.totalExecutionTimeMs >= 0);
    }
  }
});
