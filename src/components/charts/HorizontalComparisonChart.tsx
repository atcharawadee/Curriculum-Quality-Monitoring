import { formatMetricValue } from '../../data/demoData';
import type { DataStatus } from '../../types/curriculum';
import { StatusBadge } from '../shared/StatusBadge';

export interface ComparisonBarItem {
  id: string;
  code: string;
  label: string;
  sublabel?: string;
  actual: number | string | null;
  target: number | string | null;
  status: DataStatus;
}

export interface HorizontalComparisonChartProps {
  title: string;
  subtitle?: string;
  unitTh: string;
  items: ComparisonBarItem[];
  maxReference?: number;
  isQualitative?: boolean;
}

export function HorizontalComparisonChart({
  title,
  subtitle,
  unitTh,
  items,
  maxReference,
  isQualitative = false,
}: HorizontalComparisonChartProps) {
  const numericValues: number[] = [];
  items.forEach((item) => {
    if (typeof item.actual === 'number' && (item.status === 'available' || item.status === 'zero')) {
      numericValues.push(item.actual);
    }
    if (typeof item.target === 'number') {
      numericValues.push(item.target);
    }
  });

  const computedMax = (() => {
    const highest = numericValues.length > 0 ? Math.max(...numericValues) : 100;
    if (maxReference && highest <= maxReference) return maxReference;
    if (highest === 0) return 10;
    return Math.ceil((highest * 1.15) / 5) * 5;
  })();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {!isQualitative && (
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" aria-hidden="true" />
              ค่าจริง (Actual)
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600/80" aria-hidden="true" />
              เป้าหมายระดับหลักสูตร (Target)
            </span>
          </div>
        )}
      </div>

      <div className="mt-5 space-y-4">
        {items.map((item) => {
          const isNumericActual =
            typeof item.actual === 'number' &&
            (item.status === 'available' || item.status === 'zero');
          const hasNumericTarget = typeof item.target === 'number';
          const actualPct = isNumericActual
            ? Math.min(100, Math.max(0, ((item.actual as number) / computedMax) * 100))
            : 0;
          const targetPct = hasNumericTarget
            ? Math.min(100, Math.max(0, ((item.target as number) / computedMax) * 100))
            : 0;

          return (
            <div
              key={item.id}
              className="border-b border-slate-100 pb-4 last:border-b-0 last:pb-0"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-blue-800">
                      {item.code}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {item.label}
                    </span>
                  </div>
                  {item.sublabel && (
                    <p className="mt-0.5 text-xs text-slate-500">{item.sublabel}</p>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge status={item.status} />
                </div>
              </div>

              {isQualitative ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">ผลประเมินจริง: </span>
                    <span className="font-semibold text-slate-900">
                      {item.status === 'available' && item.actual !== null
                        ? String(item.actual)
                        : item.status === 'pending'
                          ? 'รอตรวจสอบ'
                          : item.status === 'not_applicable'
                            ? 'ไม่เกี่ยวข้อง'
                            : 'ขาดข้อมูล'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">เป้าหมาย: </span>
                    <span className="font-medium text-slate-700">
                      {item.target !== null && item.target !== ''
                        ? String(item.target)
                        : 'ไม่ระบุเป้าหมาย'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {/* Actual Bar */}
                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-3 text-xs text-slate-600 sm:col-span-2">
                      ค่าจริง
                    </span>
                    <div className="col-span-6 sm:col-span-7">
                      {isNumericActual ? (
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.status === 'zero' ? 'bg-sky-500' : 'bg-blue-600'
                            }`}
                            style={{
                              width: item.actual === 0 ? '4px' : `${Math.max(2, actualPct)}%`,
                            }}
                          />
                        </div>
                      ) : (
                        <div className="flex h-3 items-center rounded-full border border-dashed border-slate-300 bg-slate-50 px-2">
                          <span className="sr-only">ไม่มีข้อมูลเชิงตัวเลข</span>
                        </div>
                      )}
                    </div>
                    <span className="col-span-3 text-right text-xs font-semibold text-slate-900 tabular-nums">
                      {isNumericActual
                        ? formatMetricValue(item.actual, unitTh)
                        : item.status === 'pending'
                          ? 'รอตรวจสอบ'
                          : item.status === 'not_applicable'
                            ? 'ไม่เกี่ยวข้อง'
                            : 'ขาดข้อมูล'}
                    </span>
                  </div>

                  {/* Target Bar */}
                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-3 text-xs text-slate-500 sm:col-span-2">
                      เป้าหมาย
                    </span>
                    <div className="col-span-6 sm:col-span-7">
                      {hasNumericTarget ? (
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-teal-600/80 transition-all"
                            style={{ width: `${Math.max(2, targetPct)}%` }}
                          />
                        </div>
                      ) : (
                        <div className="text-xs italic text-slate-400">
                          ไม่ระบุเป้าหมายสำหรับระดับนี้
                        </div>
                      )}
                    </div>
                    <span className="col-span-3 text-right text-xs font-medium text-slate-600 tabular-nums">
                      {hasNumericTarget
                        ? formatMetricValue(item.target, unitTh)
                        : 'ไม่ระบุเป้าหมาย'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        แสดงค่าจริงและเป้าหมายของแต่ละรายการแบบเคียงข้างโดยไม่คำนวณคะแนนคุณภาพรวมหรือจัดอันดับ · ข้อมูลตัวอย่างเท่านั้น
      </p>
    </div>
  );
}
