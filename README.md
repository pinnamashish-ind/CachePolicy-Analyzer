# CachePolicyAnalyzer

**Analyze. Simulate. Optimize.**

CachePolicyAnalyzer is a full-stack cache management and performance analysis system designed to simulate, visualize, benchmark, and quantitatively compare three foundational cache eviction policies:

1. **FIFO** — First In First Out
2. **LRU** — Least Recently Used
3. **LFU** — Least Frequently Used

---

## 1. Problem Statement & Objectives

Modern distributed systems, databases, and operating systems rely on bounded caches to minimize high-latency backing-store reads. Selecting the wrong eviction policy for an application's access distribution causes cache thrashing, unnecessary evictions, and degraded hit ratios.

**Objectives:**
- Implement **FIFO**, **LRU**, and **LFU** independently using strict **$O(1)$** (and **$O(1)$ amortized**) core data structures without linear scans.
- Provide an **interactive step-by-step visualizer** illustrating every cache hit, miss, insertion, eviction, and LFU frequency update.
- Benchmark all three algorithms against identical **Recency-Biased (Workload A)** and **Frequency-Skewed (Workload B)** request traces using high-resolution monotonic timers.
- Demonstrate quantitatively why no single eviction algorithm is universally optimal across all workloads.

---

## 2. System Architecture

```text
CachePolicyAnalyzer/
├── backend/                     # Python FastAPI REST backend
│   ├── algorithms/
│   │   ├── fifo.py              # O(1) HashMap + collections.deque
│   │   ├── lru.py               # O(1) HashMap + Doubly Linked List
│   │   └── lfu.py               # O(1) HashMap + Frequency Bucket DLLs
│   ├── models/schemas.py        # Pydantic v2 request/response schemas
│   ├── services/simulator.py    # Step-by-step execution & high-res timing
│   ├── benchmarks/workloads.py  # Workload A & Workload B generators + runner
│   ├── routes/api.py            # /api/health, /api/simulate, /api/benchmark
│   ├── tests/test_algorithms.py # Unit tests for policies & edge cases
│   ├── main.py                  # FastAPI application entrypoint
│   └── requirements.txt
├── server/                      # Integrated Node.js / Express runtime API
│   ├── algorithms/              # Parity O(1) TypeScript implementations
│   ├── services/simulator.ts    # process.hrtime.bigint() execution engine
│   ├── benchmarks/workloads.ts  # Identical seeded Workload A & B generators
│   ├── routes/api.ts            # REST endpoints mounted on port 3000
│   └── tests/algorithms.test.ts # Node test runner suite
├── server.ts                    # Full-stack Express + Vite server entrypoint
└── src/                         # React + Tailwind CSS + Recharts frontend
    ├── charts/PerformanceCharts.tsx
    ├── components/Sidebar.tsx & TopBar.tsx
    ├── comparison/ComparisonPage.tsx
    ├── dashboard/DashboardPage.tsx
    ├── pages/ConfigurationPage.tsx & BenchmarkingPage.tsx
    ├── services/api.ts
    └── simulation/SimulationPage.tsx
```

---

## 3. Algorithms, Data Structures & Complexity

| Policy | Data Structures | Access Time Complexity | Space Complexity | Eviction Rule |
| :--- | :--- | :--- | :--- | :--- |
| **FIFO** | HashMap + Queue (`deque` / Linked Queue) | $O(1)$ | $O(C)$ | Evicts earliest inserted key; cache hits do **not** modify queue order. |
| **LRU** | HashMap + Doubly Linked List (Sentinels) | $O(1)$ | $O(C)$ | Moves accessed keys to MRU head; evicts tail (least recently used). |
| **LFU** | Key HashMap + Frequency Bucket DLLs + `min_freq` | $O(1)$ amortized | $O(C)$ | Evicts key with lowest access count; ties broken via LRU within the bucket. |

*(Where $C$ is the configured cache capacity.)*

---

## 4. REST API Documentation

### `GET /api/health`
Returns service health metadata.

### `POST /api/simulate`
Executes independent cache instances for the requested algorithms and returns full step-by-step state snapshots.

**Request Body:**
```json
{
  "capacity": 3,
  "sequence": ["A", "B", "C", "A", "D", "A", "B"],
  "algorithms": ["FIFO", "LRU", "LFU"]
}
```

**Response Summary:**
Returns `capacity`, `totalRequests`, `sequence`, and `results[algorithm]` containing `hits`, `misses`, `evictions`, `hitRate`, `missRate`, `executionTimeMs`, `avgTimePerRequestUs`, and `history[]` (per-step status, cache state, LFU frequencies, evicted/inserted keys, and explanation).

### `POST /api/benchmark`
Generates deterministic synthetic workloads and runs multiple repetitions across FIFO, LRU, and LFU.

**Request Body:**
```json
{
  "capacity": 16,
  "requestCount": 5000,
  "workloadType": "recency_biased",
  "repetitions": 5,
  "seed": 42
}
```

---

## 5. Benchmark Methodology & Actual Run Results

- **Hit Rate Formula:** $\text{Hit Rate} = (\text{Hits} / \text{Total Requests}) \times 100$
- **Miss Rate Formula:** $\text{Miss Rate} = (\text{Misses} / \text{Total Requests}) \times 100$
- **Timing:** Measured using `time.perf_counter_ns()` (Python) and `process.hrtime.bigint()` (Node.js) averaged over 5 repetitions per algorithm on identical sequences.
- **Note:** Execution time varies depending on CPU architecture, OS scheduling, and interpreter/JIT state.

### Actual Measured Results (`capacity = 16`, `requestCount = 5000`, `repetitions = 5`, `seed = 42`)

#### Workload A: Recency-Biased (Shifting Working Sets)
| Algorithm | Hits | Misses | Hit Rate | Miss Rate | Evictions | Total Exec Time | Avg / Request |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **FIFO** | 4,931 | 69 | 98.62% | 1.38% | 53 | 0.6622 ms | 0.1324 µs |
| **LRU** | 4,953 | 47 | **99.06%** | 0.94% | 31 | 1.7318 ms | 0.3464 µs |
| **LFU** | 2,521 | 2,479 | 50.42% | 49.58% | 2,463 | 8.6821 ms | 1.7364 µs |

#### Workload B: Frequency-Skewed (Hot-Set + Cold Scans)
| Algorithm | Hits | Misses | Hit Rate | Miss Rate | Evictions | Total Exec Time | Avg / Request |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **FIFO** | 3,089 | 1,911 | 61.78% | 38.22% | 1,895 | 1.0847 ms | 0.2169 µs |
| **LRU** | 3,516 | 1,484 | 70.32% | 29.68% | 1,468 | 2.3301 ms | 0.4660 µs |
| **LFU** | 3,880 | 1,120 | **77.60%** | 22.40% | 1,104 | 8.0947 ms | 1.6189 µs |

**Interpretation:**
- On **Workload A (Recency-Biased)**, **LRU** achieves the highest hit rate (`99.06%`) because shifting working sets reward recency promotion, while **LFU** retains stale counts from earlier phases.
- On **Workload B (Frequency-Skewed)**, **LFU** achieves the highest hit rate (`77.60%`) by protecting consistently hot keys from one-off scan pollution that flushes **FIFO** and **LRU**.

---

## 6. Installation & Running Locally

### Option A: Full-Stack Integrated Mode (Express + Vite on Port 3000)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### Option B: Python FastAPI Backend + React Frontend
1. Start the Python FastAPI server:
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
2. Point the frontend to FastAPI and start Vite:
```bash
VITE_API_BASE_URL=http://localhost:8000/api npm run dev
```

### Running Tests
- **Python unit tests:**
```bash
python3 -m unittest discover -s backend/tests -v
```
- **TypeScript unit tests:**
```bash
npx tsx --test server/tests/algorithms.test.ts
```

---

## 7. Application Views

- **Overview Dashboard**: Live KPI summary, policy breakdown cards, hit/miss ratio bar chart, execution time chart, and cross-workload comparison chart.
- **Configuration**: Cache capacity, request sequence parser, individual or combined policy toggles, synthetic trace generator, validation, and academic trace presets.
- **Step-by-Step Visualization**: Interactive playback (`Previous`, `Next`, `Play`, `Pause`, `Reset`, `0.5x–4x` speed) showing `HIT` (green), `MISS` (red), `INSERTED` (blue), `EVICTED` (orange), LFU frequency counters, and per-step explanations.
- **Benchmarking**: Configurable Workload A & B generator, multi-repetition execution timing, and comparative charts.
- **Comparison**: Standardized policy metrics matrix, bar charts, cumulative hit-rate line chart, and workload-aware analysis.
