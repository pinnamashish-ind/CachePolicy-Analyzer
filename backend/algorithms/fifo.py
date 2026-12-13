from collections import deque
from typing import Dict, List, Optional, Tuple


class FIFOCache:
    """
    First-In First-Out (FIFO) cache implementation.
    Uses a hash map (dict) for O(1) lookup and collections.deque for O(1) queue operations.
    Cache hits do NOT alter insertion order.
    """

    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("Cache capacity must be at least 1.")
        self.capacity: int = capacity
        self._store: Dict[str, str] = {}
        self._queue: deque[str] = deque()
        self.hits: int = 0
        self.misses: int = 0
        self.evictions: int = 0

    def access(self, key: str) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Process a single key access.
        Returns: (is_hit, evicted_key, inserted_key)
        Time Complexity: O(1)
        """
        if key in self._store:
            self.hits += 1
            return True, None, None

        self.misses += 1
        evicted_key: Optional[str] = None
        if len(self._store) >= self.capacity:
            evicted_key = self._queue.popleft()
            del self._store[evicted_key]
            self.evictions += 1

        self._store[key] = key
        self._queue.append(key)
        return False, evicted_key, key

    def snapshot(self) -> List[Dict[str, object]]:
        """
        Return ordered cache state from oldest (next to evict) to newest.
        """
        return [
            {
                "key": k,
                "position": idx + 1,
                "isEvictionCandidate": idx == 0 and len(self._queue) >= self.capacity,
            }
            for idx, k in enumerate(self._queue)
        ]

    def keys(self) -> List[str]:
        return list(self._queue)

    def reset(self) -> None:
        self._store.clear()
        self._queue.clear()
        self.hits = 0
        self.misses = 0
        self.evictions = 0
