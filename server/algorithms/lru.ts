import type { AccessResult, CacheItemSnapshot } from './fifo.ts';

class LRUNode {
  key: string;
  prev: LRUNode | null = null;
  next: LRUNode | null = null;

  constructor(key: string) {
    this.key = key;
  }
}

/**
 * Least Recently Used (LRU) cache using Map + Doubly Linked List.
 * Head.next is Most Recently Used (MRU); Tail.prev is Least Recently Used (LRU).
 * Time Complexity: O(1) per access.
 */
export class LRUCache {
  readonly capacity: number;
  private readonly map = new Map<string, LRUNode>();
  private readonly head = new LRUNode('');
  private readonly tail = new LRUNode('');
  hits = 0;
  misses = 0;
  evictions = 0;

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error('Cache capacity must be at least 1.');
    }
    this.capacity = capacity;
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  private remove(node: LRUNode): void {
    const prevNode = node.prev;
    const nextNode = node.next;
    if (prevNode) prevNode.next = nextNode;
    if (nextNode) nextNode.prev = prevNode;
    node.prev = null;
    node.next = null;
  }

  private addToFront(node: LRUNode): void {
    const first = this.head.next!;
    node.prev = this.head;
    node.next = first;
    this.head.next = node;
    first.prev = node;
  }

  access(key: string): AccessResult {
    const existing = this.map.get(key);
    if (existing) {
      this.hits += 1;
      this.remove(existing);
      this.addToFront(existing);
      return { isHit: true, evictedKey: null, insertedKey: null };
    }

    this.misses += 1;
    let evictedKey: string | null = null;

    if (this.map.size >= this.capacity) {
      const lruNode = this.tail.prev;
      if (lruNode && lruNode !== this.head) {
        evictedKey = lruNode.key;
        this.remove(lruNode);
        this.map.delete(evictedKey);
        this.evictions += 1;
      }
    }

    const node = new LRUNode(key);
    this.addToFront(node);
    this.map.set(key, node);
    return { isHit: false, evictedKey, insertedKey: key };
  }

  snapshot(): CacheItemSnapshot[] {
    const items: CacheItemSnapshot[] = [];
    let curr = this.head.next;
    let idx = 0;
    const total = this.map.size;
    while (curr && curr !== this.tail) {
      items.push({
        key: curr.key,
        position: idx + 1,
        isEvictionCandidate: idx === total - 1 && total >= this.capacity,
      });
      curr = curr.next;
      idx += 1;
    }
    return items;
  }

  keys(): string[] {
    return this.snapshot().map((item) => item.key);
  }
}
