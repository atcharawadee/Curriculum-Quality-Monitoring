import type { ReactNode } from 'react';
import type { DataStatus } from '../../types/curriculum';
import { StatusBadge } from './StatusBadge';

export interface SummaryMetricProps {
  label: string;
  value: number | string | null;
  unit?: string;
  caption?: string;
  status?: DataStatus;
  icon?: ReactNode;
  accent?: 'blue' | 'teal' | 'slate';
}

export function SummaryMetric({
  label,
  value,
  unit,
  caption,
  status,
  icon,
  accent = 'blue',
}: SummaryMetricProps) {
  const iconTone =
    accent === 'teal'
      ? 'bg-teal-50 text-teal-700 border-teal-100'
      : accent === 'slate'
        ? 'bg-slate-100 text-slate-700 border-slate-200'
        : 'bg-blue-50 text-blue-700 border-blue-100';

  const displayValue = (() => {
    if (status === 'missing') return 'ขาดข้อมูล';
    if (status === 'pending') return 'รอดำเนินการ';
    if (status === 'not_applicable') return 'ไม่เกี่ยวข้อง';
    if (status === 'zero') return '0';
    if (value === null || value === undefined) return '—';
    if (typeof value === 'number') return value.toLocaleString('th-TH');
    return value;
  })();

  const isNonNumericLabel =
    status === 'missing' || status === 'pending' || status === 'not_applicable';

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-600 leading-relaxed">{label}</p>
        {icon && (
          <div
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconTone}`}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span
          className={
            isNonNumericLabel
              ? 'text-lg font-semibold text-slate-500'
              : 'text-2xl font-bold tracking-tight text-slate-900 tabular-nums'
          }
        >
          {displayValue}
        </span>
        {!isNonNumericLabel && unit && (
          <span className="text-xs font-medium text-slate-500">{unit}</span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        {caption && (
          <p className="text-xs text-slate-500 leading-snug">{caption}</p>
        )}
        {status && status !== 'available' && <StatusBadge status={status} />}
      </div>
    </div>
  );
}
