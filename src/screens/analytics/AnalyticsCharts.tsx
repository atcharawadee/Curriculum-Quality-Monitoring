import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import {
  ANALYTICS_STATUS_HEX,
  ANALYTICS_STATUS_SHORT_TH,
  type AnalyticsStatusKey,
  type HeatmapMatrixRow,
} from '../../types/analytics';
import type { IndicatorDoc } from '../../types/indicatorTarget';

export const CHART_SERIES_PALETTE = [
  '#1D4ED8', // Academic Royal Blue
  '#0D9488', // Academic Teal
  '#7C3AED', // Indigo Violet
  '#D97706', // Amber
  '#E11D48', // Rose Crimson
  '#0284C7', // Sky Blue
  '#059669', // Emerald
  '#4F46E5', // Indigo
  '#B45309', // Warm Ochre
  '#475569', // Slate
];

// ==================== STATUS BADGE (COLOR + TEXT, NEVER HUE-ONLY) ====================

export function AnalyticsStatusBadge({
  status,
  compact = false,
}: {
  status: AnalyticsStatusKey;
  compact?: boolean;
}) {
  const styles: Record<
    AnalyticsStatusKey,
    { cls: string; Icon: typeof CheckCircle2; label: string }
  > = {
    Achieved: {
      cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      Icon: CheckCircle2,
      label: compact ? 'บรรลุ' : 'บรรลุเป้าหมาย (Achieved)',
    },
    'Not Achieved': {
      cls: 'border-rose-200 bg-rose-50 text-rose-800',
      Icon: XCircle,
      label: compact ? 'ไม่บรรลุ' : 'ไม่บรรลุเป้าหมาย (Not Achieved)',
    },
    Pending: {
      cls: 'border-amber-200 bg-amber-50 text-amber-800',
      Icon: Clock,
      label: compact ? 'ไม่มีข้อมูล' : 'ยังไม่มีข้อมูล (Pending)',
    },
    'Target Not Set': {
      cls: 'border-slate-200 bg-slate-100 text-slate-700',
      Icon: HelpCircle,
      label: compact ? 'ไม่ตั้งเป้า' : 'ยังไม่กำหนดเป้าหมาย',
    },
    'Not Applicable': {
      cls: 'border-slate-200 bg-slate-50 text-slate-500',
      Icon: MinusCircle,
      label: compact ? 'ไม่เกี่ยว' : 'ไม่เกี่ยวข้อง (N/A)',
    },
  };

  const cfg = styles[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.cls}`}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

// ==================== 1. TARGET VS ACTUAL GROUPED / HORIZONTAL BAR CHART ====================

export interface TargetActualBarDatum {
  name: string;
  fullName?: string;
  subLabel?: string;
  target: number | null;
  actual: number | null;
  status?: AnalyticsStatusKey;
}

export function TargetActualBarChart({
  data,
  unit,
  orientation = 'vertical',
  height = 320,
  emptyLabel = 'ไม่มีข้อมูลเชิงตัวเลขสำหรับแสดงกราฟเปรียบเทียบ',
}: {
  data: TargetActualBarDatum[];
  unit: string;
  orientation?: 'vertical' | 'horizontal';
  height?: number;
  emptyLabel?: string;
}) {
  const hasAnyNumeric = data.some((d) => d.actual !== null || d.target !== null);

  if (data.length === 0 || !hasAnyNumeric) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        {emptyLabel}
      </div>
    );
  }

  const formatTooltipValue = (val: unknown, name: unknown) => {
    const label = String(name ?? '');
    if (val === null || val === undefined || val === '') {
      return ['ไม่มีข้อมูล (No Data)', label];
    }
    const num = Number(val);
    const formatted = Number.isFinite(num)
      ? num.toLocaleString('th-TH', { maximumFractionDigits: 2 })
      : String(val);
    return [`${formatted}${unit ? ` ${unit}` : ''}`, label];
  };

  if (orientation === 'horizontal') {
    const dynamicHeight = Math.max(height, data.length * 48 + 60);
    return (
      <div style={{ width: '100%', height: dynamicHeight }} className="min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 12, fill: '#475569' }}
              stroke="#CBD5E1"
            />
            <YAxis
              type="category"
              dataKey="name"
              width={160}
              tick={{ fontSize: 11, fill: '#334155' }}
              stroke="#CBD5E1"
            />
            <Tooltip
              formatter={formatTooltipValue}
              labelFormatter={(_, payload) => {
                const item = payload?.[0]?.payload as TargetActualBarDatum | undefined;
                if (!item) return '';
                return item.subLabel
                  ? `${item.fullName || item.name} (${item.subLabel})`
                  : item.fullName || item.name;
              }}
              contentStyle={{
                borderRadius: 8,
                borderColor: '#CBD5E1',
                fontSize: 12,
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
            <Bar
              dataKey="target"
              name={`ค่าเป้าหมาย (${unit || 'หน่วย'})`}
              fill="#94A3B8"
              radius={[0, 4, 4, 0]}
              barSize={14}
            />
            <Bar
              dataKey="actual"
              name={`ผลดำเนินงานจริง (${unit || 'หน่วย'})`}
              fill="#1D4ED8"
              radius={[0, 4, 4, 0]}
              barSize={14}
            >
              {data.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={
                    entry.status === 'Achieved'
                      ? '#16A34A'
                      : entry.status === 'Not Achieved'
                        ? '#DC2626'
                        : '#1D4ED8'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }} className="min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 20, left: 4, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#334155' }}
            stroke="#CBD5E1"
            interval={0}
            angle={data.length > 5 ? -18 : 0}
            textAnchor={data.length > 5 ? 'end' : 'middle'}
            height={data.length > 5 ? 56 : 32}
          />
          <YAxis tick={{ fontSize: 12, fill: '#475569' }} stroke="#CBD5E1" />
          <Tooltip
            formatter={formatTooltipValue}
            labelFormatter={(_, payload) => {
              const item = payload?.[0]?.payload as TargetActualBarDatum | undefined;
              if (!item) return '';
              return item.subLabel
                ? `${item.fullName || item.name} (${item.subLabel})`
                : item.fullName || item.name;
            }}
            contentStyle={{
              borderRadius: 8,
              borderColor: '#CBD5E1',
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Bar
            dataKey="target"
            name={`ค่าเป้าหมาย (${unit || 'หน่วย'})`}
            fill="#94A3B8"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="actual"
            name={`ผลดำเนินงานจริง (${unit || 'หน่วย'})`}
            fill="#1D4ED8"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
          >
            {data.map((entry, idx) => (
              <Cell
                key={`cell-${idx}`}
                fill={
                  entry.status === 'Achieved'
                    ? '#16A34A'
                    : entry.status === 'Not Achieved'
                      ? '#DC2626'
                      : '#1D4ED8'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ==================== 2. MULTI-YEAR TREND LINE CHART (NO DATA = GAP, NEVER 0) ====================

export interface TrendLineDatum {
  yearLabel: string;
  actual: number | null;
  target: number | null;
}

export function MultiYearTrendLineChart({
  data,
  unit,
  height = 290,
}: {
  data: TrendLineDatum[];
  unit: string;
  height?: number;
}) {
  const hasAnyNumeric = data.some((d) => d.actual !== null || d.target !== null);

  if (data.length === 0 || !hasAnyNumeric) {
    return (
      <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        ยังไม่มีข้อมูลแนวโน้มเชิงตัวเลขสำหรับช่วงปีการศึกษาที่เลือก (ระบบไม่แทนค่าว่างด้วย 0)
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }} className="min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 24, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            dataKey="yearLabel"
            tick={{ fontSize: 12, fill: '#334155' }}
            stroke="#CBD5E1"
          />
          <YAxis tick={{ fontSize: 12, fill: '#475569' }} stroke="#CBD5E1" />
          <Tooltip
            formatter={(val: unknown, name: unknown) => {
              const label = String(name ?? '');
              if (val === null || val === undefined) {
                return ['ไม่มีข้อมูล (No Data)', label];
              }
              return [
                `${Number(val).toLocaleString('th-TH', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`,
                label,
              ];
            }}
            contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Line
            type="monotone"
            dataKey="target"
            name={`ค่าเป้าหมาย (${unit || 'หน่วย'})`}
            stroke="#64748B"
            strokeWidth={2}
            strokeDasharray="6 4"
            connectNulls={false}
            dot={{ r: 4, fill: '#64748B' }}
            activeDot={{ r: 6 }}
          />
          <Line
            type="monotone"
            dataKey="actual"
            name={`ผลดำเนินงานจริง (${unit || 'หน่วย'})`}
            stroke="#1D4ED8"
            strokeWidth={2.5}
            connectNulls={false}
            dot={{ r: 5, fill: '#1D4ED8' }}
            activeDot={{ r: 7 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ==================== 3. MULTI-SERIES LINE CHART (MULTI-CURRICULUM TREND) ====================

export function MultiSeriesLineChart({
  data,
  series,
  unit,
  height = 320,
}: {
  data: Array<Record<string, string | number | null>>;
  series: Array<{ key: string; label: string; color?: string }>;
  unit: string;
  height?: number;
}) {
  const hasNumeric = data.some((row) =>
    series.some((s) => typeof row[s.key] === 'number')
  );

  if (data.length === 0 || series.length === 0 || !hasNumeric) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        ยังไม่มีข้อมูลเชิงตัวเลขข้ามปีสำหรับหลักสูตรที่เลือก
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }} className="min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 24, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            dataKey="yearLabel"
            tick={{ fontSize: 12, fill: '#334155' }}
            stroke="#CBD5E1"
          />
          <YAxis tick={{ fontSize: 12, fill: '#475569' }} stroke="#CBD5E1" />
          <Tooltip
            formatter={(val: unknown, name: unknown) => {
              const label = String(name ?? '');
              if (val === null || val === undefined) {
                return ['ไม่มีข้อมูล (No Data)', label];
              }
              return [
                `${Number(val).toLocaleString('th-TH', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`,
                label,
              ];
            }}
            contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          {series.map((s, idx) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color ?? CHART_SERIES_PALETTE[idx % CHART_SERIES_PALETTE.length]}
              strokeWidth={2.5}
              connectNulls={false}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ==================== 4. STATUS DONUT CHART ====================

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

export function StatusDonutChart({
  slices,
  centerLabel,
  centerValue,
  height = 240,
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string | number;
  height?: number;
}) {
  const activeSlices = slices.filter((s) => s.value > 0);
  const total = activeSlices.reduce((acc, s) => acc + s.value, 0);

  if (total === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        ยังไม่มีรายการข้อมูลสำหรับแสดงสัดส่วนสถานะ
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-[220px] w-full max-w-[240px] shrink-0">
        <ResponsiveContainer width="100%" height={height > 220 ? 220 : height}>
          <PieChart>
            <Pie
              data={activeSlices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={86}
              paddingAngle={2}
            >
              {activeSlices.map((s, idx) => (
                <Cell key={`slice-${idx}`} fill={s.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val: unknown, name: unknown) => [
                `${Number(val).toLocaleString('th-TH')} รายการ`,
                String(name ?? ''),
              ]}
              contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-slate-900 tabular-nums">
            {centerValue}
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-2 text-xs">
        {slices.map((slice) => {
          const pct = total > 0 ? ((slice.value / total) * 100).toFixed(1) : '0.0';
          return (
            <li
              key={slice.name}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
            >
              <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.name}</span>
              </span>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {slice.value.toLocaleString('th-TH')}{' '}
                <span className="font-normal text-slate-500">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ==================== 5. STACKED BAR CHART (PUBLICATIONS / CATEGORIES) ====================

export function StackedCategoryBarChart({
  data,
  xKey,
  categories,
  unit = 'ผลงาน',
  height = 310,
}: {
  data: Array<Record<string, string | number>>;
  xKey: string;
  categories: Array<{ key: string; label: string; color?: string }>;
  unit?: string;
  height?: number;
}) {
  if (data.length === 0 || categories.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        ยังไม่มีข้อมูลสำหรับแสดงกราฟแท่งแบบซ้อน (Stacked Bar)
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }} className="min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 20, left: 4, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#334155' }}
            stroke="#CBD5E1"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 12, fill: '#475569' }}
            stroke="#CBD5E1"
          />
          <Tooltip
            formatter={(val: unknown, name: unknown) => [
              `${Number(val ?? 0).toLocaleString('th-TH')} ${unit}`,
              String(name ?? ''),
            ]}
            contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
          {categories.map((cat, idx) => (
            <Bar
              key={cat.key}
              dataKey={cat.key}
              name={cat.label}
              stackId="stack"
              fill={
                cat.color ?? CHART_SERIES_PALETTE[idx % CHART_SERIES_PALETTE.length]
              }
              maxBarSize={42}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ==================== 6. ACCESSIBLE STATUS HEATMAP MATRIX ====================

export function CurriculumStatusHeatmap({
  indicators,
  rows,
  onCellClick,
}: {
  indicators: IndicatorDoc[];
  rows: HeatmapMatrixRow[];
  onCellClick?: (curriculumId: string, indicatorId: string) => void;
}) {
  if (rows.length === 0 || indicators.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
        กรุณาเลือกหลักสูตรและตัวชี้วัดระดับหลักสูตรอย่างน้อย 1 รายการเพื่อแสดงตาราง Heatmap
      </div>
    );
  }

  const cellClasses: Record<AnalyticsStatusKey, string> = {
    Achieved: 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
    'Not Achieved': 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100',
    Pending: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100',
    'Target Not Set': 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70',
    'Not Applicable': 'border-slate-200 bg-slate-50 text-slate-400',
  };

  return (
    <div className="space-y-3">
      {/* Explicit Color + Text Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">คำอธิบายสถานะ:</span>
        {(
          ['Achieved', 'Not Achieved', 'Pending', 'Target Not Set'] as AnalyticsStatusKey[]
        ).map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: ANALYTICS_STATUS_HEX[st] }}
            />
            <span>{ANALYTICS_STATUS_SHORT_TH[st]}</span>
          </span>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th className="sticky left-0 z-10 min-w-[220px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold">
                หลักสูตร / คณะ
              </th>
              {indicators.map((ind) => (
                <th
                  key={ind.indicatorId}
                  className="min-w-[130px] border-b border-r border-slate-200 px-3 py-2.5 font-semibold last:border-r-0"
                  title={`${ind.indicatorCode} — ${ind.indicatorName} (${ind.unit})`}
                >
                  <div className="font-mono text-[11px] text-blue-800">
                    {ind.indicatorCode}
                  </div>
                  <div className="mt-0.5 line-clamp-2 font-medium text-slate-700">
                    {ind.indicatorName}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {rows.map((row) => (
              <tr key={row.curriculumId}>
                <th className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2.5 align-top font-normal">
                  <div className="font-semibold text-slate-900">
                    {row.curriculumCode} · {row.curriculumName}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    คณะ: {row.facultyName}
                  </div>
                </th>
                {row.cells.map((cell) => (
                  <td
                    key={cell.indicatorId}
                    className="border-r border-slate-200 p-1.5 align-middle last:border-r-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onCellClick?.(row.curriculumId, cell.indicatorId)
                      }
                      className={`w-full rounded-md border px-2 py-2 text-left transition-colors ${cellClasses[cell.evaluationStatus]}`}
                    >
                      <div className="font-semibold tabular-nums">
                        {cell.actualDisplay}
                      </div>
                      <div className="mt-0.5 text-[10px] opacity-85">
                        เป้า: {cell.targetDisplay}
                      </div>
                      <div className="mt-1 text-[10px] font-semibold">
                        {ANALYTICS_STATUS_SHORT_TH[cell.evaluationStatus]}
                      </div>
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
