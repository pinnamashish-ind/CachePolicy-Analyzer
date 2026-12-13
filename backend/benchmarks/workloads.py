import random
import time
from typing import Dict, List, Literal, Optional

from backend.algorithms import FIFOCache, LFUCache, LRUCache

WorkloadType = Literal["recency_biased", "frequency_skewed"]


def generate_workload(
    workload_type: WorkloadType,
    request_count: int,
    capacity: int,
    seed: Optional[int] = 42,
) -> List[str]:
    """
    Generate realistic synthetic request sequences:
      - recency_biased: shifting working sets where recently accessed keys recur heavily,
        followed by gradual phase shifts.
      - frequency_skewed: Zipf/hot-set skewed distribution where a small hot set of keys
        receives ~80% of accesses while occasional cold scan keys pass through.
    """
    rng = random.Random(seed)
    sequence: List[str] = []

    if workload_type == "recency_biased":
        # Shifting temporal working sets sized close to capacity
        working_set_size = max(2, min(capacity, 12))
        universe_size = max(working_set_size * 4, 24)
        phase_length = max(12, request_count // 6)
        recent_window: List[str] = []

        for i in range(request_count):
            phase = i // phase_length
            base = (phase * max(2, working_set_size // 2)) % universe_size

            if recent_window and rng.random() < 0.78:
                # Strong temporal locality: pick from recent items (most recent weighted higher)
                idx_bias = int((rng.random() ** 1.8) * len(recent_window))
                key = recent_window[len(recent_window) - 1 - idx_bias]
            else:
                offset = rng.randint(0, working_set_size - 1)
                key = f"K{(base + offset) % universe_size + 1}"

            sequence.append(key)
            if key in recent_window:
                recent_window.remove(key)
            recent_window.append(key)
            if len(recent_window) > working_set_size:
                recent_window.pop(0)

        return sequence

    # frequency_skewed workload:
    # A small hot set fits within cache capacity (~max(1, capacity - 1)) and gets 75% of traffic,
    # while a steady stream of one-off/cold keys tests resistance to cache pollution.
    hot_count = max(1, min(capacity - 1 if capacity > 1 else 1, max(2, capacity // 2)))
    hot_keys = [f"HOT_{i + 1}" for i in range(hot_count)]
    cold_universe = max(30, capacity * 8)

    for i in range(request_count):
        r = rng.random()
        if r < 0.72:
            # Skew within hot keys (HOT_1 hottest)
            idx = min(hot_count - 1, int((rng.random() ** 2.0) * hot_count))
            sequence.append(hot_keys[idx])
        elif r < 0.86:
            # Warm keys
            warm_id = rng.randint(1, max(3, capacity + 2))
            sequence.append(f"WARM_{warm_id}")
        else:
            # Cold scan / transient keys that pollute recency-only caches
            cold_id = (i % cold_universe) + 1
            sequence.append(f"SCAN_{cold_id}")

    return sequence


def run_benchmark(
    capacity: int,
    request_count: int,
    workload_type: WorkloadType,
    repetitions: int = 5,
    seed: Optional[int] = 42,
) -> Dict[str, object]:
    sequence = generate_workload(
        workload_type=workload_type,
        request_count=request_count,
        capacity=capacity,
        seed=seed,
    )

    algorithms = [
        ("FIFO", FIFOCache),
        ("LRU", LRUCache),
        ("LFU", LFUCache),
    ]

    results: List[Dict[str, object]] = []

    for name, CacheCls in algorithms:
        total_ns = 0
        final_hits = 0
        final_misses = 0
        final_evictions = 0

        for _ in range(repetitions):
            cache = CacheCls(capacity)
            start_ns = time.perf_counter_ns()
            for key in sequence:
                cache.access(key)
            elapsed_ns = time.perf_counter_ns() - start_ns
            total_ns += elapsed_ns
            final_hits = cache.hits
            final_misses = cache.misses
            final_evictions = cache.evictions

        avg_ns = total_ns / repetitions
        total_ms = round(avg_ns / 1_000_000.0, 4)
        avg_us_per_req = round((avg_ns / 1_000.0) / request_count, 4) if request_count > 0 else 0.0
        hit_rate = round((final_hits / request_count) * 100.0, 2) if request_count > 0 else 0.0
        miss_rate = round((final_misses / request_count) * 100.0, 2) if request_count > 0 else 0.0

        results.append(
            {
                "algorithm": name,
                "capacity": capacity,
                "totalRequests": request_count,
                "hits": final_hits,
                "misses": final_misses,
                "evictions": final_evictions,
                "hitRate": hit_rate,
                "missRate": miss_rate,
                "totalExecutionTimeMs": total_ms,
                "avgTimePerRequestUs": avg_us_per_req,
                "repetitions": repetitions,
            }
        )

    best = max(results, key=lambda r: (float(r["hitRate"]), -float(r["totalExecutionTimeMs"])))
    best_alg = str(best["algorithm"])

    if workload_type == "recency_biased":
        workload_label = "Workload A: Recency-Biased"
        workload_desc = (
            "Shifting temporal working sets where recently accessed keys are likely to be requested again soon."
        )
        analysis = (
            f"{best_alg} achieved the highest hit rate ({best['hitRate']}%) on this recency-biased trace. "
            "Because working sets shift over time, policies that promote recently accessed items (LRU) adapt quickly to phase changes, "
            "whereas pure frequency tracking (LFU) can retain stale high-count keys from earlier phases and FIFO ignores recency on hits."
        )
    else:
        workload_label = "Workload B: Frequency-Skewed"
        workload_desc = (
            "Hot-spot access distribution where a small core set of keys receives heavy traffic amid transient scan keys."
        )
        analysis = (
            f"{best_alg} achieved the highest hit rate ({best['hitRate']}%) on this frequency-skewed trace. "
            "Frequency-aware eviction (LFU) protects consistently hot items against one-time scan keys, while FIFO and LRU can prematurely evict hot keys when bursts of cold keys arrive."
        )

    return {
        "workloadType": workload_type,
        "workloadLabel": workload_label,
        "workloadDescription": workload_desc,
        "capacity": capacity,
        "requestCount": request_count,
        "repetitions": repetitions,
        "sampleSequence": sequence[:25],
        "results": results,
        "bestAlgorithm": best_alg,
        "analysisSummary": analysis,
        "environmentNote": (
            "Measured using high-resolution monotonic timers across multiple repetitions. "
            "Execution times vary depending on CPU architecture, runtime load, and interpreter/JIT state."
        ),
    }
