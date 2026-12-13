import type { AccessResult, CacheItemSnapshot } from './fifo.ts';

class LFUNode {
  key: string;
  freq: number;
  prev: LFUNode | null = null;
  next: LFUNode | null = null;

  constructor(key: string, freq = 1) {
    this.key = key;
    this.freq = freq;
  }
}

class FreqDoublyLinkedList {
  readonly head = new LFUNode('', 0);
  readonly tail = new LFUNode('', 0);
  size = 0;

  constructor() {
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  addToFront(node: LFUNode): void {
    const first = this.head.next!;
    node.prev = this.head;
    node.next = first;
    this.head.next = node;
    first.prev = node;
    this.size += 1;
  }

  remove(node: LFUNode): void {
    const prevNode = node.prev;
    const nextNode = node.next;
    if (prevNode) prevNode.next = nextNode;
    if (nextNode) nextNode.prev = prevNode;
    node.prev = null;
    node.next = null;
    this.size -= 1;
  }

  popLRU(): LFUNode | null {
    if (this.size === 0) return null;
    const lruNode = this.tail.prev;
    if (!lruNode || lruNode === this.head) return null;
    this.remove(lruNode);
    return lruNode;
  }
}

/**
 * Least Frequently Used (LFU) cache with LRU tie-breaking.
 * Uses keyMap + frequency bucket DLLs + minFreq pointer.
 * Time Complexity: O(1) amortized per access.
 */
export class LFUCache {
  readonly capacity: number;
  private readonly keyMap = new Map<string, LFUNode>();
  private readonly freqMap = new Map<number, FreqDoublyLinkedList>();
  private minFreq = 0;
  hits = 0;
  misses = 0;
  evictions = 0;

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error('Cache capacity must be at least 1.');
    }
    this.capacity = capacity;
  }

  private incrementFrequency(node: LFUNode): void {
    const oldFreq = node.freq;
    const oldBucket = this.freqMap.get(oldFreq)!;
    oldBucket.remove(node);

    if (oldBucket.size === 0) {
      this.freqMap.delete(oldFreq);
      if (this.minFreq === oldFreq) {
        this.minFreq += 1;
      }
    }

    const newFreq = oldFreq + 1;
    node.freq = newFreq;
    let newBucket = this.freqMap.get(newFreq);
    if (!newBucket) {
      newBucket = new FreqDoublyLinkedList();
      this.freqMap.set(newFreq, newBucket);
    }
    newBucket.addToFront(node);
  }

  access(key: string): AccessResult {
    const existing = this.keyMap.get(key);
    if (existing) {
      this.hits += 1;
      this.incrementFrequency(existing);
      return { isHit: true, evictedKey: null, insertedKey: null };
    }

    this.misses += 1;
    let evictedKey: string | null = null;

    if (this.keyMap.size >= this.capacity) {
      const minBucket = this.freqMap.get(this.minFreq);
      if (minBucket) {
        const victim = minBucket.popLRU();
        if (victim) {
          evictedKey = victim.key;
          this.keyMap.delete(evictedKey);
          this.evictions += 1;
        }
        if (minBucket.size === 0) {
          this.freqMap.delete(this.minFreq);
        }
      }
    }

    const newNode = new LFUNode(key, 1);
    let freqOneBucket = this.freqMap.get(1);
    if (!freqOneBucket) {
      freqOneBucket = new FreqDoublyLinkedList();
      this.freqMap.set(1, freqOneBucket);
    }
    freqOneBucket.addToFront(newNode);
    this.keyMap.set(key, newNode);
    this.minFreq = 1;

    return { isHit: false, evictedKey, insertedKey: key };
  }

  snapshot(): CacheItemSnapshot[] {
    const items: CacheItemSnapshot[] = [];
    const total = this.keyMap.size;
    const sortedFreqs = Array.from(this.freqMap.keys()).sort((a, b) => b - a);
    for (const freq of sortedFreqs) {
      const bucket = this.freqMap.get(freq)!;
      let curr = bucket.head.next;
      while (curr && curr !== bucket.tail) {
        items.push({
          key: curr.key,
          freq: curr.freq,
          position: items.length + 1,
          isEvictionCandidate: false,
        });
        curr = curr.next;
      }
    }
    if (items.length > 0 && total >= this.capacity) {
      items[items.length - 1].isEvictionCandidate = true;
    }
    return items;
  }

  frequencies(): Record<string, number> {
    const freqs: Record<string, number> = {};
    for (const [k, node] of this.keyMap.entries()) {
      freqs[k] = node.freq;
    }
    return freqs;
  }

  keys(): string[] {
    return this.snapshot().map((item) => item.key);
  }
}
