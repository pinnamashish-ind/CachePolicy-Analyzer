from typing import Dict, List, Optional, Tuple


class _LFUNode:
    __slots__ = ("key", "freq", "prev", "next")

    def __init__(self, key: str = "", freq: int = 1) -> None:
        self.key: str = key
        self.freq: int = freq
        self.prev: Optional[_LFUNode] = None
        self.next: Optional[_LFUNode] = None


class _FreqDoublyLinkedList:
    """
    Doubly linked list for a single frequency bucket.
    Head.next is MRU within this frequency; Tail.prev is LRU within this frequency.
    """

    def __init__(self) -> None:
        self.head = _LFUNode()
        self.tail = _LFUNode()
        self.head.next = self.tail
        self.tail.prev = self.head
        self.size: int = 0

    def add_to_front(self, node: _LFUNode) -> None:
        first = self.head.next
        node.prev = self.head
        node.next = first
        self.head.next = node
        if first is not None:
            first.prev = node
        self.size += 1

    def remove(self, node: _LFUNode) -> None:
        prev_node = node.prev
        next_node = node.next
        if prev_node is not None:
            prev_node.next = next_node
        if next_node is not None:
            next_node.prev = prev_node
        node.prev = None
        node.next = None
        self.size -= 1

    def pop_lru(self) -> Optional[_LFUNode]:
        if self.size == 0:
            return None
        lru_node = self.tail.prev
        if lru_node is not None and lru_node is not self.head:
            self.remove(lru_node)
            return lru_node
        return None


class LFUCache:
    """
    Least Frequently Used (LFU) cache implementation with LRU tie-breaking.
    Uses:
      - key_map: key -> _LFUNode
      - freq_map: freq -> _FreqDoublyLinkedList
      - min_freq: tracks lowest non-empty frequency bucket in O(1)
    Time Complexity: O(1) amortized per access.
    """

    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("Cache capacity must be at least 1.")
        self.capacity: int = capacity
        self._key_map: Dict[str, _LFUNode] = {}
        self._freq_map: Dict[int, _FreqDoublyLinkedList] = {}
        self._min_freq: int = 0
        self.hits: int = 0
        self.misses: int = 0
        self.evictions: int = 0

    def _increment_frequency(self, node: _LFUNode) -> None:
        old_freq = node.freq
        bucket = self._freq_map[old_freq]
        bucket.remove(node)

        if bucket.size == 0:
            del self._freq_map[old_freq]
            if self._min_freq == old_freq:
                self._min_freq += 1

        new_freq = old_freq + 1
        node.freq = new_freq
        if new_freq not in self._freq_map:
            self._freq_map[new_freq] = _FreqDoublyLinkedList()
        self._freq_map[new_freq].add_to_front(node)

    def access(self, key: str) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Process a single key access.
        Returns: (is_hit, evicted_key, inserted_key)
        Time Complexity: O(1)
        """
        if key in self._key_map:
            self.hits += 1
            node = self._key_map[key]
            self._increment_frequency(node)
            return True, None, None

        self.misses += 1
        evicted_key: Optional[str] = None
        if len(self._key_map) >= self.capacity:
            min_bucket = self._freq_map[self._min_freq]
            victim = min_bucket.pop_lru()
            if victim is not None:
                evicted_key = victim.key
                del self._key_map[evicted_key]
                self.evictions += 1
            if min_bucket.size == 0:
                del self._freq_map[self._min_freq]

        new_node = _LFUNode(key=key, freq=1)
        if 1 not in self._freq_map:
            self._freq_map[1] = _FreqDoublyLinkedList()
        self._freq_map[1].add_to_front(new_node)
        self._key_map[key] = new_node
        self._min_freq = 1
        return False, evicted_key, key

    def snapshot(self) -> List[Dict[str, object]]:
        """
        Return items ordered from highest frequency (MRU first) down to lowest frequency (LRU last).
        The final element when full is the exact next eviction candidate.
        """
        items: List[Dict[str, object]] = []
        total = len(self._key_map)
        for freq in sorted(self._freq_map.keys(), reverse=True):
            bucket = self._freq_map[freq]
            curr = bucket.head.next
            while curr is not None and curr is not bucket.tail:
                items.append(
                    {
                        "key": curr.key,
                        "freq": curr.freq,
                        "position": len(items) + 1,
                        "isEvictionCandidate": False,
                    }
                )
                curr = curr.next
        if items and total >= self.capacity:
            items[-1]["isEvictionCandidate"] = True
        return items

    def frequencies(self) -> Dict[str, int]:
        return {k: node.freq for k, node in self._key_map.items()}

    def keys(self) -> List[str]:
        return [item["key"] for item in self.snapshot()]  # type: ignore[misc]

    def reset(self) -> None:
        self._key_map.clear()
        self._freq_map.clear()
        self._min_freq = 0
        self.hits = 0
        self.misses = 0
        self.evictions = 0
