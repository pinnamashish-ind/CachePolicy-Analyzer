import time
from typing import Dict, List

from backend.algorithms import FIFOCache, LFUCache, LRUCache


def _build_explanation(
    algorithm: str,
    key: str,
    is_hit: bool,
    evicted_key: str | None,
    cache_size: int,
    capacity: int,
    freq: int | None = None,
) -> str:
    if is_hit:
        if algorithm == "FIFO":
            return f"Cache HIT for '{key}'. FIFO keeps insertion order unchanged on hits."
        if algorithm == "LRU":
            return f"Cache HIT for '{key}'. Moved '{key}' to the Most Recently Used (MRU) position."
        return f"Cache HIT for '{key}'. Incremented access frequency to {freq} and updated bucket recency."

    if evicted_key is not None:
        if algorithm == "FIFO":
            return f"Cache MISS for '{key}'. Cache full ({capacity}/{capacity}); evicted oldest inserted key '{evicted_key}' and inserted '{key}'."
        if algorithm == "LRU":
            return f"Cache MISS for '{key}'. Cache full ({capacity}/{capacity}); evicted Least Recently Used key '{evicted_key}' and inserted '{key}' at MRU."
        return f"Cache MISS for '{key}'. Cache full ({capacity}/{capacity}); evicted lowest-frequency (LRU tie-broken) key '{evicted_key}' and inserted '{key}' with freq 1."

    return f"Cache MISS for '{key}'. Inserted '{key}' into free slot ({cache_size}/{capacity})."


def run_simulation_for_algorithm(
    algorithm: str, capacity: int, sequence: List[str]
) -> Dict[str, object]:
    if algorithm == "FIFO":
        cache = FIFOCache(capacity)
    elif algorithm == "LRU":
        cache = LRUCache(capacity)
    elif algorithm == "LFU":
        cache = LFUCache(capacity)
    else:
        raise ValueError(f"Unsupported algorithm: {algorithm}")

    history: List[Dict[str, object]] = []
    total_requests = len(sequence)

    # Measure pure algorithm execution separately from snapshot serialization
    pure_start = time.perf_counter_ns()
    if algorithm == "FIFO":
        bench_cache = FIFOCache(capacity)
    elif algorithm == "LRU":
        bench_cache = LRUCache(capacity)
    else:
        bench_cache = LFUCache(capacity)

    for key in sequence:
        bench_cache.access(key)
    pure_elapsed_ns = time.perf_counter_ns() - pure_start

    # Step-by-step execution on fresh isolated instance for visual trace
    for idx, key in enumerate(sequence):
        is_hit, evicted_key, inserted_key = cache.access(key)
        snapshot = cache.snapshot()
        freqs = cache.frequencies() if isinstance(cache, LFUCache) else None
        cur_freq = freqs.get(key) if freqs is not None else None
        processed = idx + 1
        hit_rate_so_far = round((cache.hits / processed) * 100.0, 2) if processed > 0 else 0.0

        history.append(
            {
                "step": processed,
                "key": key,
                "status": "HIT" if is_hit else "MISS",
                "cacheState": snapshot,
                "frequencies": freqs,
                "evictedKey": evicted_key,
                "insertedKey": inserted_key,
                "explanation": _build_explanation(
                    algorithm=algorithm,
                    key=key,
                    is_hit=is_hit,
                    evicted_key=evicted_key,
                    cache_size=len(snapshot),
                    capacity=capacity,
                    freq=cur_freq,
                ),
                "hitsSoFar": cache.hits,
                "missesSoFar": cache.misses,
                "evictionsSoFar": cache.evictions,
                "hitRateSoFar": hit_rate_so_far,
            }
        )

    hit_rate = round((cache.hits / total_requests) * 100.0, 2) if total_requests > 0 else 0.0
    miss_rate = round((cache.misses / total_requests) * 100.0, 2) if total_requests > 0 else 0.0
    execution_ms = round(pure_elapsed_ns / 1_000_000.0, 4)
    avg_us = round((pure_elapsed_ns / 1_000.0) / total_requests, 4) if total_requests > 0 else 0.0

    return {
        "algorithm": algorithm,
        "capacity": capacity,
        "totalRequests": total_requests,
        "hits": cache.hits,
        "misses": cache.misses,
        "evictions": cache.evictions,
        "hitRate": hit_rate,
        "missRate": miss_rate,
        "executionTimeMs": execution_ms,
        "avgTimePerRequestUs": avg_us,
        "history": history,
    }


def run_simulation(
    capacity: int, sequence: List[str], algorithms: List[str]
) -> Dict[str, object]:
    results: Dict[str, Dict[str, object]] = {}
    for alg in algorithms:
        results[alg] = run_simulation_for_algorithm(alg, capacity, sequence)

    return {
        "capacity": capacity,
        "totalRequests": len(sequence),
        "sequence": sequence,
        "results": results,
    }
