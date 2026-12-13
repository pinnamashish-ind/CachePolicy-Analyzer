import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface AlgorithmChartDatum {
  algorithm: string;
  hitRate: number;
  missRate: number;
  executionTimeMs: number;
  evictions: number;
}

export interface WorkloadChartDatum {
  algorithm: string;
  recencyHitRate: number;
  frequencyHitRate: number;
}

export interface StepTrendDatum {
  step: number;
  FIFO?: number;
  LRU?: number;
  LFU?: number;
}

interface ChartThemeProps {
  isDark: boolean;
}

function useChartColors(isDark: boolean) {
  return {
    grid: isDark ? '#1e293b' : '#e2e8f0',
    axisText: isDark ? '#94a3b8' : '#64748b',
    tooltipBg: isDark ? '#0f172a' : '#ffffff',
    tooltipBorder: isDark ? '#334155' : '#cbd5e1',
    tooltipText: isDark ? '#f8fafc' : '#0f172a',
  };
}

export function HitMissRatioChart({
  data,
  isDark,
}: { data: AlgorithmChartDatum[] } & ChartThemeProps) {
  const c = useChartColors(isDark);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Run a simulation or benchmark to view hit and miss ratios.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="algorithm"
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={{ stroke: c.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderRadius: '8px',
              color: c.tooltipText,
              fontSize: '12px',
            }}
            formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, undefined]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="hitRate" name="Hit Ratio (%)" fill="#16a34a" radius={[4, 4, 0, 0]} />
          <Bar dataKey="missRate" name="Miss Ratio (%)" fill="#dc2626" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ExecutionTimeChart({
  data,
  isDark,
}: { data: AlgorithmChartDatum[] } & ChartThemeProps) {
  const c = useChartColors(isDark);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Run a simulation or benchmark to view execution timings.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="algorithm"
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={{ stroke: c.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            unit=" ms"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderRadius: '8px',
              color: c.tooltipText,
              fontSize: '12px',
            }}
            formatter={(value: unknown) => [`${Number(value).toFixed(4)} ms`, 'Execution Time']}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="executionTimeMs"
            name="Execution Time (ms)"
            fill="#2563eb"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkloadComparisonChart({
  data,
  isDark,
}: { data: WorkloadChartDatum[] } & ChartThemeProps) {
  const c = useChartColors(isDark);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Benchmark workloads will load here automatically.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="algorithm"
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={{ stroke: c.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderRadius: '8px',
              color: c.tooltipText,
              fontSize: '12px',
            }}
            formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, undefined]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="recencyHitRate"
            name="Workload A: Recency-Biased (%)"
            fill="#0284c7"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="frequencyHitRate"
            name="Workload B: Frequency-Skewed (%)"
            fill="#d97706"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CumulativeHitRateLineChart({
  data,
  algorithms,
  isDark,
}: {
  data: StepTrendDatum[];
  algorithms: string[];
} & ChartThemeProps) {
  const c = useChartColors(isDark);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Run a sequence with at least 1 request to inspect cumulative hit rate progression.
      </div>
    );
  }

  const lineColors: Record<string, string> = {
    FIFO: '#64748b',
    LRU: '#2563eb',
    LFU: '#16a34a',
  };

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="step"
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={{ stroke: c.grid }}
            tickLine={false}
            label={{ value: 'Request #', position: 'insideBottomRight', offset: -4, fill: c.axisText, fontSize: 11 }}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: c.axisText, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderRadius: '8px',
              color: c.tooltipText,
              fontSize: '12px',
            }}
            formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, undefined]}
            labelFormatter={(label) => `Request #${label}`}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          {algorithms.map((alg) => (
            <Line
              key={alg}
              type="monotone"
              dataKey={alg}
              name={`${alg} Hit Rate`}
              stroke={lineColors[alg] ?? '#2563eb'}
              strokeWidth={2}
              dot={data.length <= 25}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
