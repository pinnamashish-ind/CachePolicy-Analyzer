from typing import Dict, List, Optional, Tuple


class _LRUNode:
    __slots__ = ("key", "prev", "next")

    def __init__(self, key: str = "") -> None:
        self.key: str = key
        self.prev: Optional[_LRUNode] = None
        self.next: Optional[_LRUNode] = None


class LRUCache:
    """
    Least Recently Used (LRU) cache implementation.
    Uses a hash map (dict) + doubly linked list with sentinel head/tail nodes.
    Head.next is Most Recently Used (MRU); Tail.prev is Least Recently Used (LRU).
    Time Complexity: O(1) per access.
    """

    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("Cache capacity must be at least 1.")
        self.capacity: int = capacity
        self._map: Dict[str, _LRUNode] = {}
        self._head = _LRUNode()
        self._tail = _LRUNode()
        self._head.next = self._tail
        self._tail.prev = self._head
        self.hits: int = 0
        self.misses: int = 0
        self.evictions: int = 0

    def _remove(self, node: _LRUNode) -> None:
        prev_node = node.prev
        next_node = node.next
        if prev_node is not None:
            prev_node.next = next_node
        if next_node is not None:
            next_node.prev = prev_node
        node.prev = None
        node.next = None

    def _add_to_front(self, node: _LRUNode) -> None:
        first = self._head.next
        node.prev = self._head
        node.next = first
        self._head.next = node
        if first is not None:
            first.prev = node

    def access(self, key: str) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Process a single key access.
        Returns: (is_hit, evicted_key, inserted_key)
        Time Complexity: O(1)
        """
        if key in self._map:
            self.hits += 1
            node = self._map[key]
            self._remove(node)
            self._add_to_front(node)
            return True, None, None

        self.misses += 1
        evicted_key: Optional[str] = None
        if len(self._map) >= self.capacity:
            lru_node = self._tail.prev
            if lru_node is not None and lru_node is not self._head:
                evicted_key = lru_node.key
                self._remove(lru_node)
                del self._map[evicted_key]
                self.evictions += 1

        new_node = _LRUNode(key)
        self._add_to_front(new_node)
        self._map[key] = new_node
        return False, evicted_key, key

    def snapshot(self) -> List[Dict[str, object]]:
        """
        Return ordered cache state from MRU (index 0) to LRU (last).
        """
        items: List[Dict[str, object]] = []
        curr = self._head.next
        idx = 0
        total = len(self._map)
        while curr is not None and curr is not self._tail:
            items.append(
                {
                    "key": curr.key,
                    "position": idx + 1,
                    "isEvictionCandidate": (idx == total - 1) and total >= self.capacity,
                }
            )
            curr = curr.next
            idx += 1
        return items

    def keys(self) -> List[str]:
        res: List[str] = []
        curr = self._head.next
        while curr is not None and curr is not self._tail:
            res.append(curr.key)
            curr = curr.next
        return res

    def reset(self) -> None:
        self._map.clear()
        self._head.next = self._tail
        self._tail.prev = self._head
        self.hits = 0
        self.misses = 0
        self.evictions = 0
