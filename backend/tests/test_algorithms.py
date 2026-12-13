import unittest

from backend.algorithms import FIFOCache, LFUCache, LRUCache
from backend.benchmarks.workloads import generate_workload, run_benchmark
from backend.services.simulator import run_simulation


class TestCacheAlgorithms(unittest.TestCase):
    def test_fifo_insertion_and_eviction_ignores_hit_recency(self) -> None:
        cache = FIFOCache(3)
        seq = ["A", "B", "C", "A", "D", "A", "B"]
        # Step 1: A (MISS) -> [A]
        # Step 2: B (MISS) -> [A, B]
        # Step 3: C (MISS) -> [A, B, C]
        # Step 4: A (HIT)  -> [A, B, C] (FIFO order unchanged!)
        # Step 5: D (MISS, evict A) -> [B, C, D]
        # Step 6: A (MISS, evict B) -> [C, D, A]
        # Step 7: B (MISS, evict C) -> [D, A, B]
        results = [cache.access(k) for k in seq]
        self.assertEqual([r[0] for r in results], [False, False, False, True, False, False, False])
        self.assertEqual(results[4][1], "A")
        self.assertEqual(results[5][1], "B")
        self.assertEqual(results[6][1], "C")
        self.assertEqual(cache.hits, 1)
        self.assertEqual(cache.misses, 6)
        self.assertEqual(cache.evictions, 3)
        self.assertEqual(cache.keys(), ["D", "A", "B"])

    def test_lru_access_order_updates(self) -> None:
        cache = LRUCache(3)
        seq = ["A", "B", "C", "A", "D", "A", "B"]
        # Step 1: A (MISS) -> MRU [A]
        # Step 2: B (MISS) -> MRU [B, A]
        # Step 3: C (MISS) -> MRU [C, B, A]
        # Step 4: A (HIT)  -> MRU [A, C, B]
        # Step 5: D (MISS, evict B) -> MRU [D, A, C]
        # Step 6: A (HIT)  -> MRU [A, D, C]
        # Step 7: B (MISS, evict C) -> MRU [B, A, D]
        results = [cache.access(k) for k in seq]
        self.assertEqual([r[0] for r in results], [False, False, False, True, False, True, False])
        self.assertEqual(results[4][1], "B")
        self.assertEqual(results[6][1], "C")
        self.assertEqual(cache.hits, 2)
        self.assertEqual(cache.misses, 5)
        self.assertEqual(cache.evictions, 2)
        self.assertEqual(cache.keys(), ["B", "A", "D"])

    def test_lfu_frequency_updates_and_lru_tie_breaking(self) -> None:
        cache = LFUCache(2)
        # Insert A (freq 1), B (freq 1). Both freq=1; A is LRU, B is MRU.
        self.assertEqual(cache.access("A"), (False, None, "A"))
        self.assertEqual(cache.access("B"), (False, None, "B"))
        # Access A -> A has freq 2, B has freq 1.
        self.assertEqual(cache.access("A"), (True, None, None))
        # Insert C -> evicts B (lowest freq=1). C enters with freq 1.
        is_hit, evicted, inserted = cache.access("C")
        self.assertFalse(is_hit)
        self.assertEqual(evicted, "B")
        self.assertEqual(inserted, "C")
        self.assertEqual(cache.frequencies(), {"A": 2, "C": 1})

        # Tie-breaking test: capacity=2, insert X (f=1), Y (f=1), hit X (f=2), hit Y (f=2)
        # Now both X and Y have freq 2, Y was accessed more recently so X is LRU at freq=2.
        tie_cache = LFUCache(2)
        tie_cache.access("X")
        tie_cache.access("Y")
        tie_cache.access("X")
        tie_cache.access("Y")
        is_hit, evicted, _ = tie_cache.access("Z")
        self.assertFalse(is_hit)
        self.assertEqual(evicted, "X")
        self.assertEqual(tie_cache.frequencies(), {"Y": 2, "Z": 1})

    def test_capacity_validation_and_limits(self) -> None:
        for Cls in (FIFOCache, LRUCache, LFUCache):
            with self.assertRaises(ValueError):
                Cls(0)
            with self.assertRaises(ValueError):
                Cls(-2)

    def test_capacity_of_one(self) -> None:
        seq = ["A", "A", "B", "B", "A"]
        for Cls in (FIFOCache, LRUCache, LFUCache):
            cache = Cls(1)
            hits = [cache.access(k)[0] for k in seq]
            self.assertEqual(hits, [False, True, False, True, False])
            self.assertEqual(cache.hits, 2)
            self.assertEqual(cache.misses, 3)
            self.assertEqual(cache.evictions, 2)
            self.assertEqual(len(cache.keys()), 1)

    def test_empty_request_sequence(self) -> None:
        sim = run_simulation(capacity=3, sequence=[], algorithms=["FIFO", "LRU", "LFU"])
        self.assertEqual(sim["totalRequests"], 0)
        for alg in ("FIFO", "LRU", "LFU"):
            res = sim["results"][alg]
            self.assertEqual(res["hits"], 0)
            self.assertEqual(res["misses"], 0)
            self.assertEqual(res["evictions"], 0)
            self.assertEqual(res["hitRate"], 0.0)
            self.assertEqual(res["missRate"], 0.0)
            self.assertEqual(res["history"], [])

    def test_all_hit_after_warmup_and_all_miss_scenarios(self) -> None:
        # All miss: unique keys exceeding capacity
        all_miss_seq = ["K1", "K2", "K3", "K4", "K5"]
        sim_miss = run_simulation(capacity=3, sequence=all_miss_seq, algorithms=["FIFO", "LRU", "LFU"])
        for alg in ("FIFO", "LRU", "LFU"):
            res = sim_miss["results"][alg]
            self.assertEqual(res["hits"], 0)
            self.assertEqual(res["misses"], 5)
            self.assertEqual(res["evictions"], 2)
            self.assertEqual(res["hitRate"], 0.0)
            self.assertEqual(res["missRate"], 100.0)

        # Repeated single key: 1 miss + 9 hits = 90% hit rate
        repeated_seq = ["HOT"] * 10
        sim_rep = run_simulation(capacity=3, sequence=repeated_seq, algorithms=["FIFO", "LRU", "LFU"])
        for alg in ("FIFO", "LRU", "LFU"):
            res = sim_rep["results"][alg]
            self.assertEqual(res["hits"], 9)
            self.assertEqual(res["misses"], 1)
            self.assertEqual(res["evictions"], 0)
            self.assertEqual(res["hitRate"], 90.0)
            self.assertEqual(res["missRate"], 10.0)

    def test_benchmark_correctness_and_workload_generators(self) -> None:
        seq_recency = generate_workload("recency_biased", request_count=200, capacity=4, seed=42)
        seq_freq = generate_workload("frequency_skewed", request_count=200, capacity=4, seed=42)
        self.assertEqual(len(seq_recency), 200)
        self.assertEqual(len(seq_freq), 200)

        bench_a = run_benchmark(capacity=4, request_count=300, workload_type="recency_biased", repetitions=2, seed=42)
        bench_b = run_benchmark(capacity=4, request_count=300, workload_type="frequency_skewed", repetitions=2, seed=42)

        for bench in (bench_a, bench_b):
            self.assertEqual(len(bench["results"]), 3)
            for r in bench["results"]:
                self.assertEqual(r["hits"] + r["misses"], 300)
                self.assertAlmostEqual(r["hitRate"] + r["missRate"], 100.0, places=1)
                self.assertGreaterEqual(r["totalExecutionTimeMs"], 0.0)


if __name__ == "__main__":
    unittest.main()
