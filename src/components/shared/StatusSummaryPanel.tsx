import type { DataStatus, StatusCountBreakdown } from '../../types/curriculum';
import { STATUS_META, StatusBadge } from './StatusBadge';

export interface StatusSummaryPanelProps {
  title: string;
  subtitle?: string;
  counts: StatusCountBreakdown;
  unitLabel?: string;
}

const ORDERED_STATUSES: DataStatus[] = [
  'available',
  'zero',
  'missing',
  'pending',
  'not_applicable',
];

export function StatusSummaryPanel({
  title,
  subtitle,
  counts,
  unitLabel = 'รายการ',
}: StatusSummaryPanelProps) {
  const total = ORDERED_STATUSES.reduce((acc, key) => acc + counts[key], 0);

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          รวม {total} {unitLabel}
        </span>
      </div>
      {subtitle && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>
      )}

      {/* Segmented proportion strip */}
      {total > 0 && (
        <div
          aria-hidden="true"
          className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        >
          {ORDERED_STATUSES.map((statusKey) => {
            const count = counts[statusKey];
            if (count === 0) return null;
            const pct = (count / total) * 100;
            return (
              <div
                key={statusKey}
                style={{
                  width: `${pct}%`,
                  backgroundColor: STATUS_META[statusKey].barColor,
                }}
                className="h-full"
              />
            );
          })}
        </div>
      )}

      <ul className="mt-4 divide-y divide-slate-100">
        {ORDERED_STATUSES.map((statusKey) => {
          const count = counts[statusKey];
          return (
            <li
              key={statusKey}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <StatusBadge status={statusKey} />
              <div className="text-right tabular-nums">
                <span className="text-sm font-semibold text-slate-900">
                  {count.toLocaleString('th-TH')}
                </span>
                <span className="ml-1 text-xs text-slate-500">{unitLabel}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
