export interface CacheItemSnapshot {
  key: string;
  position: number;
  freq?: number;
  isEvictionCandidate: boolean;
}

export interface AccessResult {
  isHit: boolean;
  evictedKey: string | null;
  insertedKey: string | null;
}

class QueueNode {
  key: string;
  prev: QueueNode | null = null;
  next: QueueNode | null = null;

  constructor(key: string) {
    this.key = key;
  }
}

/**
 * First-In First-Out (FIFO) cache using Map + Doubly-Linked Queue.
 * Guarantees true O(1) lookup, enqueue, and dequeue without Array.shift().
 * Cache hits do not alter insertion order.
 */
export class FIFOCache {
  readonly capacity: number;
  private readonly store = new Map<string, QueueNode>();
  private readonly head = new QueueNode('');
  private readonly tail = new QueueNode('');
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

  private enqueue(node: QueueNode): void {
    const last = this.tail.prev!;
    last.next = node;
    node.prev = last;
    node.next = this.tail;
    this.tail.prev = node;
  }

  private dequeueOldest(): QueueNode | null {
    const first = this.head.next;
    if (!first || first === this.tail) return null;
    const second = first.next!;
    this.head.next = second;
    second.prev = this.head;
    first.prev = null;
    first.next = null;
    return first;
  }

  access(key: string): AccessResult {
    if (this.store.has(key)) {
      this.hits += 1;
      return { isHit: true, evictedKey: null, insertedKey: null };
    }

    this.misses += 1;
    let evictedKey: string | null = null;

    if (this.store.size >= this.capacity) {
      const oldest = this.dequeueOldest();
      if (oldest) {
        evictedKey = oldest.key;
        this.store.delete(evictedKey);
        this.evictions += 1;
      }
    }

    const node = new QueueNode(key);
    this.enqueue(node);
    this.store.set(key, node);
    return { isHit: false, evictedKey, insertedKey: key };
  }

  snapshot(): CacheItemSnapshot[] {
    const items: CacheItemSnapshot[] = [];
    let curr = this.head.next;
    let idx = 0;
    const total = this.store.size;
    while (curr && curr !== this.tail) {
      items.push({
        key: curr.key,
        position: idx + 1,
        isEvictionCandidate: idx === 0 && total >= this.capacity,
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
