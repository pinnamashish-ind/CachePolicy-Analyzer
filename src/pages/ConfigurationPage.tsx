import { useState } from 'react';
import { AlertCircle, CheckCircle2, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  generateWorkloadSequence,
  type AlgorithmName,
  type WorkloadType,
} from '../services/api';

export type ConfigWorkloadOption = 'custom' | WorkloadType;

interface ConfigurationPageProps {
  capacity: number;
  sequenceText: string;
  selectedAlgorithms: AlgorithmName[];
  workloadOption: ConfigWorkloadOption;
  isSimulating: boolean;
  serverError: string | null;
  onApplyAndSimulate: (config: {
    capacity: number;
    sequenceText: string;
    sequence: string[];
    algorithms: AlgorithmName[];
    workloadOption: ConfigWorkloadOption;
  }) => Promise<void>;
  onResetDefaults: () => void;
}

const EXAMPLE_PRESETS: Array<{
  label: string;
  capacity: number;
  sequence: string;
  description: string;
}> = [
  {
    label: 'Classic Divergence (Cap 3)',
    capacity: 3,
    sequence: 'A, B, C, A, D, A, B',
    description: 'Highlights how FIFO ignores hits while LRU promotes A.',
  },
  {
    label: 'Frequency vs Recency (Cap 3)',
    capacity: 3,
    sequence: 'A, A, A, B, C, D, B, E, A, B, C, A',
    description: 'Contrasts LFU frequency retention against LRU recency.',
  },
  {
    label: 'Thrashing / Scan Burst (Cap 4)',
    capacity: 4,
    sequence: 'H1, H2, H1, H2, S1, S2, S3, S4, H1, H2, H1, H2',
    description: 'Demonstrates scan pollution when cold keys pass through.',
  },
];

export function parseSequenceInput(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

export function ConfigurationPage({
  capacity: initialCapacity,
  sequenceText: initialSequenceText,
  selectedAlgorithms: initialAlgorithms,
  workloadOption: initialWorkloadOption,
  isSimulating,
  serverError,
  onApplyAndSimulate,
  onResetDefaults,
}: ConfigurationPageProps) {
  const [capacityInput, setCapacityInput] = useState<string>(String(initialCapacity));
  const [sequenceInput, setSequenceInput] = useState<string>(initialSequenceText);
  const [algorithms, setAlgorithms] = useState<AlgorithmName[]>(initialAlgorithms);
  const [workloadOption, setWorkloadOption] = useState<ConfigWorkloadOption>(initialWorkloadOption);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const toggleAlgorithm = (alg: AlgorithmName) => {
    setValidationError(null);
    setAlgorithms((prev) =>
      prev.includes(alg) ? prev.filter((item) => item !== alg) : [...prev, alg]
    );
  };

  const handleLoadExample = () => {
    setValidationError(null);
    setSuccessNote(null);
    setCapacityInput('3');
    setSequenceInput('A, B, C, A, D, A, B');
    setAlgorithms(['FIFO', 'LRU', 'LFU']);
    setWorkloadOption('custom');
  };

  const handleReset = () => {
    setValidationError(null);
    setSuccessNote(null);
    setCapacityInput('3');
    setSequenceInput('A, B, C, A, D, A, B');
    setAlgorithms(['FIFO', 'LRU', 'LFU']);
    setWorkloadOption('custom');
    onResetDefaults();
  };

  const handleGenerateWorkloadTrace = async (type: WorkloadType) => {
    const parsedCap = Number(capacityInput);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 500) {
      setValidationError('Enter a valid integer cache capacity between 1 and 500 before generating a trace.');
      return;
    }

    setValidationError(null);
    setSuccessNote(null);
    setIsGenerating(true);
    try {
      const res = await generateWorkloadSequence({
        capacity: parsedCap,
        requestCount: 30,
        workloadType: type,
        seed: Math.floor(Date.now() % 10000),
      });
      setSequenceInput(res.sequence.join(', '));
      setWorkloadOption(type);
      setSuccessNote(
        `Generated 30-request ${type === 'recency_biased' ? 'Recency-Biased' : 'Frequency-Skewed'} trace.`
      );
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to generate workload trace.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSuccessNote(null);

    const parsedCap = Number(capacityInput);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 500) {
      setValidationError('Cache capacity must be a whole integer between 1 and 500.');
      return;
    }

    if (algorithms.length === 0) {
      setValidationError('Select at least one algorithm (FIFO, LRU, or LFU) to simulate.');
      return;
    }

    const parsedSeq = parseSequenceInput(sequenceInput);
    if (parsedSeq.length > 10000) {
      setValidationError('Request sequence cannot exceed 10,000 keys for interactive simulation.');
      return;
    }

    await onApplyAndSimulate({
      capacity: parsedCap,
      sequenceText: sequenceInput,
      sequence: parsedSeq,
      algorithms,
      workloadOption,
    });
  };

  const parsedPreview = parseSequenceInput(sequenceInput);

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Cache Simulation Configuration
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Configure cache capacity, request keys, and eviction policies. Each selected algorithm runs on an independent cache instance.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        {(validationError || serverError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{validationError || serverError}</span>
          </div>
        )}

        {successNote && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successNote}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="cache-capacity"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
            >
              Cache Capacity
            </label>
            <input
              id="cache-capacity"
              type="number"
              min={1}
              max={500}
              value={capacityInput}
              onChange={(e) => {
                setCapacityInput(e.target.value);
                setValidationError(null);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              placeholder="e.g. 3"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Maximum number of items held simultaneously (1 to 500).
            </p>
          </div>

          <div>
            <label
              htmlFor="workload-type"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
            >
              Workload Pattern
            </label>
            <select
              id="workload-type"
              value={workloadOption}
              onChange={(e) => {
                const val = e.target.value as ConfigWorkloadOption;
                setWorkloadOption(val);
                if (val === 'recency_biased' || val === 'frequency_skewed') {
                  void handleGenerateWorkloadTrace(val);
                }
              }}
              disabled={isGenerating}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="custom">Custom Request Sequence</option>
              <option value="recency_biased">Workload A: Recency-Biased (Auto-generate 30 keys)</option>
              <option value="frequency_skewed">Workload B: Frequency-Skewed (Auto-generate 30 keys)</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Choose custom input or generate a synthetic workload sequence.
            </p>
          </div>
        </div>

        {/* Request Sequence */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="request-sequence"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Request Sequence
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {parsedPreview.length} {parsedPreview.length === 1 ? 'key' : 'keys'} parsed
            </span>
          </div>
          <textarea
            id="request-sequence"
            rows={3}
            value={sequenceInput}
            onChange={(e) => {
              setSequenceInput(e.target.value);
              setWorkloadOption('custom');
              setValidationError(null);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            placeholder="A, B, C, A, D, A, B"
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Separate keys by commas, spaces, or newlines. Empty sequence is supported to verify edge-case handling.
          </p>
        </div>

        {/* Algorithm Selection */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Algorithms to Execute
            </span>
            <button
              type="button"
              onClick={() => setAlgorithms(['FIFO', 'LRU', 'LFU'])}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Select All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { id: 'FIFO', title: 'FIFO', subtitle: 'First In First Out' },
                { id: 'LRU', title: 'LRU', subtitle: 'Least Recently Used' },
                { id: 'LFU', title: 'LFU', subtitle: 'Least Frequently Used' },
              ] as const
            ).map((item) => {
              const checked = algorithms.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleAlgorithm(item.id)}
                  aria-pressed={checked}
                  className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold">{item.title}</div>
                    <div className="text-xs opacity-80">{item.subtitle}</div>
                  </div>
                  <div
                    className={`h-4 w-4 rounded border flex items-center justify-center text-xs ${
                      checked
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked ? '✓' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            disabled={isSimulating || isGenerating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors"
          >
            <Play className="h-4 w-4" />
            <span>{isSimulating ? 'Running Simulation...' : 'Run Simulation'}</span>
          </button>

          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            <span>Load Example</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </form>

      {/* Preset Trace Library */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Quick Academic Scenarios
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {EXAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setCapacityInput(String(preset.capacity));
                setSequenceInput(preset.sequence);
                setWorkloadOption('custom');
                setValidationError(null);
                setSuccessNote(`Loaded preset: ${preset.label}`);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {preset.label}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {preset.description}
              </p>
              <div className="mt-2.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                {preset.sequence}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
