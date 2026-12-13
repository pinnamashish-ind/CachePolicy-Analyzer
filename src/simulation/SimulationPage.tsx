import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { NavSection } from '../components/Sidebar';
import type {
  AlgorithmName,
  AlgorithmSimulationResult,
  SimulationResponse,
  SimulationStep,
} from '../services/api';

interface SimulationPageProps {
  simulation: SimulationResponse | null;
  onNavigate: (section: NavSection) => void;
}

const SPEED_OPTIONS: Array<{ label: string; ms: number }> = [
  { label: '0.5x', ms: 1600 },
  { label: '1x', ms: 900 },
  { label: '2x', ms: 450 },
  { label: '4x', ms: 200 },
];

export function SimulationPage({ simulation, onNavigate }: SimulationPageProps) {
  const activeAlgorithms = simulation
    ? (['FIFO', 'LRU', 'LFU'] as AlgorithmName[]).filter((alg) => Boolean(simulation.results[alg]))
    : [];

  const totalSteps = simulation?.totalRequests ?? 0;
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(900);

  // Reset step index when simulation trace changes
  useEffect(() => {
    setCurrentStepIdx(0);
    setIsPlaying(false);
  }, [simulation]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;
    if (currentStepIdx >= totalSteps - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setCurrentStepIdx((prev) => {
        if (prev + 1 >= totalSteps - 1) {
          setIsPlaying(false);
        }
        return Math.min(prev + 1, totalSteps - 1);
      });
    }, speedMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStepIdx, totalSteps, speedMs]);

  if (!simulation || activeAlgorithms.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          No Simulation Loaded
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Configure a request sequence and run a simulation to step through cache state transitions.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('configuration')}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Go to Configuration</span>
        </button>
      </div>
    );
  }

  if (totalSteps === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Empty Request Sequence
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          The active simulation ran with 0 requests (0 hits, 0 misses, 0 evictions). Add keys to visualize step-by-step cache transitions.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('configuration')}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Edit Request Sequence</span>
        </button>
      </div>
    );
  }

  const safeStepIdx = Math.min(currentStepIdx, totalSteps - 1);
  const currentKey = simulation.sequence[safeStepIdx];

  return (
    <div className="space-y-6">
      {/* Header & Transport Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Request{' '}
                <span className="font-mono tabular-nums">
                  #{safeStepIdx + 1} / {totalSteps}
                </span>
              </h2>
              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                Key Requested:{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {currentKey}
                </strong>
              </span>
              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                Capacity: {simulation.capacity}
              </span>
            </div>
          </div>

          {/* Playback & Speed Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStepIdx((prev) => Math.max(0, prev - 1));
              }}
              disabled={safeStepIdx === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous Step</span>
            </button>

            {isPlaying ? (
              <button
                type="button"
                onClick={() => setIsPlaying(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors whitespace-nowrap"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Simulation</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (safeStepIdx >= totalSteps - 1) {
                    setCurrentStepIdx(0);
                  }
                  setIsPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Play Simulation</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStepIdx((prev) => Math.min(totalSteps - 1, prev + 1));
              }}
              disabled={safeStepIdx >= totalSteps - 1}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <span>Next Step</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStepIdx(0);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Simulation</span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 ml-1">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSpeedMs(opt.ms)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors ${
                    speedMs === opt.ms
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Request Sequence Tape */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Request Sequence Timeline (click any request to inspect)
            </span>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
                Cache HIT
              </span>
              <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-600" aria-hidden="true" />
                Cache MISS
              </span>
              <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
                Inserted
              </span>
              <span className="inline-flex items-center gap-1.5 text-orange-700 dark:text-orange-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-xs bg-orange-600" aria-hidden="true" />
                Evicted
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
            {simulation.sequence.slice(0, 120).map((key, idx) => {
              const isCurrent = idx === safeStepIdx;
              const isPast = idx < safeStepIdx;
              return (
                <button
                  key={`${idx}-${key}`}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx(idx);
                  }}
                  className={`shrink-0 min-w-10 px-2.5 py-1.5 rounded-md text-xs font-mono tabular-nums border transition-colors ${
                    isCurrent
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 font-bold'
                      : isPast
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        : 'bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <span className="opacity-60 mr-1">{idx + 1}:</span>
                  {key}
                </button>
              );
            })}
            {simulation.sequence.length > 120 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 px-2 whitespace-nowrap">
                +{simulation.sequence.length - 120} more
              </span>
            )}
          </div>

          {totalSteps > 1 && (
            <input
              type="range"
              min={0}
              max={totalSteps - 1}
              value={safeStepIdx}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentStepIdx(Number(e.target.value));
              }}
              aria-label="Step timeline slider"
              className="w-full mt-2 accent-blue-600"
            />
          )}
        </div>
      </div>

      {/* Algorithm Step Panels */}
      <div
        className={`grid grid-cols-1 ${
          activeAlgorithms.length === 1
            ? 'lg:grid-cols-1'
            : activeAlgorithms.length === 2
              ? 'lg:grid-cols-2'
              : 'lg:grid-cols-3'
        } gap-6`}
      >
        {activeAlgorithms.map((alg) => {
          const result = simulation.results[alg] as AlgorithmSimulationResult;
          const step: SimulationStep | undefined = result.history[safeStepIdx];
          if (!step) return null;

          const isHit = step.status === 'HIT';
          const orderLabel =
            alg === 'FIFO'
              ? 'Queue Order (Oldest → Newest)'
              : alg === 'LRU'
                ? 'Recency Order (MRU → LRU)'
                : 'Frequency Order (Highest Freq → Eviction Candidate)';

          return (
            <div
              key={alg}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                {/* Policy Header + HIT/MISS Status */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {alg} Policy
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Request #{step.step} · Key{' '}
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {step.key}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`px-3 py-1 rounded-md text-xs font-bold tracking-wide font-mono ${
                      isHit
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                        : 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-300 dark:border-red-800'
                    }`}
                  >
                    {step.status}
                  </div>
                </div>

                {/* Event Indicators: Inserted / Evicted */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div
                    className={`rounded-lg px-3 py-2 border ${
                      step.insertedKey
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <div className="font-medium">Inserted Key</div>
                    <div className="mt-0.5 font-mono font-bold">
                      {step.insertedKey ? `${step.insertedKey} (INSERTED)` : 'None'}
                    </div>
                  </div>

                  <div
                    className={`rounded-lg px-3 py-2 border ${
                      step.evictedKey
                        ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800 text-orange-800 dark:text-orange-200'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <div className="font-medium">Evicted Key</div>
                    <div className="mt-0.5 font-mono font-bold">
                      {step.evictedKey ? `${step.evictedKey} (EVICTED)` : 'None'}
                    </div>
                  </div>
                </div>

                {/* Visual Cache Slots */}
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span>{orderLabel}</span>
                    <span className="font-mono tabular-nums">
                      {step.cacheState.length}/{simulation.capacity} slots
                    </span>
                  </div>

                  <div className="space-y-2">
                    {Array.from({ length: simulation.capacity }).map((_, slotIdx) => {
                      const item = step.cacheState[slotIdx];
                      if (!item) {
                        return (
                          <div
                            key={slotIdx}
                            className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs text-slate-400 dark:text-slate-600 font-mono"
                          >
                            <span>Slot {slotIdx + 1}</span>
                            <span>Empty</span>
                          </div>
                        );
                      }

                      const isNewlyInserted = step.insertedKey === item.key;
                      const isHitKey = isHit && step.key === item.key;

                      let slotStyle =
                        'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100';
                      let stateTag: string | null = null;

                      if (isHitKey) {
                        slotStyle =
                          'border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100';
                        stateTag = 'HIT';
                      } else if (isNewlyInserted) {
                        slotStyle =
                          'border-blue-400 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100';
                        stateTag = 'INSERTED';
                      }

                      return (
                        <div
                          key={`${slotIdx}-${item.key}`}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition-all duration-200 ${slotStyle}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              #{slotIdx + 1}
                            </span>
                            <span className="text-sm font-mono font-bold truncate">
                              {item.key}
                            </span>
                            {stateTag && (
                              <span className="text-[11px] font-mono font-semibold uppercase">
                                [{stateTag}]
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
                            {alg === 'LFU' && item.freq !== undefined && (
                              <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold">
                                freq: {item.freq}
                              </span>
                            )}
                            {item.isEvictionCandidate && (
                              <span className="text-orange-600 dark:text-orange-400 font-semibold">
                                Next Evict
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Explanation */}
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {step.explanation}
                </div>
              </div>

              {/* Cumulative Running Stats */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Hits
                  </div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {step.hitsSoFar}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Misses
                  </div>
                  <div className="text-sm font-bold text-red-600 dark:text-red-400">
                    {step.missesSoFar}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Evictions
                  </div>
                  <div className="text-sm font-bold text-orange-600 dark:text-orange-400">
                    {step.evictionsSoFar}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Hit Rate
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {step.hitRateSoFar.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
