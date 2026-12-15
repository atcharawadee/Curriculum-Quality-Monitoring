import { formatMetricValue } from '../../data/demoData';
import type { DataStatus } from '../../types/curriculum';

export interface ActualTargetDisplayProps {
  actual: number | string | null;
  target: number | string | null;
  unitTh?: string;
  status: DataStatus;
  layout?: 'inline' | 'stacked';
}

export function ActualTargetDisplay({
  actual,
  target,
  unitTh,
  status,
  layout = 'stacked',
}: ActualTargetDisplayProps) {
  const actualText = (() => {
    if (status === 'missing') return 'ขาดข้อมูล';
    if (status === 'pending') return 'รอตรวจสอบ';
    if (status === 'not_applicable') return 'ไม่เกี่ยวข้อง';
    if (status === 'zero') {
      return unitTh ? `0 ${unitTh}` : '0';
    }
    return formatMetricValue(actual, unitTh);
  })();

  const isActualMissing =
    status === 'missing' || status === 'pending' || status === 'not_applicable';

  const hasTarget = target !== null && target !== undefined && target !== '';
  const targetText = hasTarget
    ? formatMetricValue(target, unitTh)
    : 'ไม่ระบุเป้าหมาย';

  if (layout === 'inline') {
    return (
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-baseline gap-1">
          <span className="text-xs text-slate-500">ค่าจริง:</span>
          <span
            className={
              isActualMissing
                ? 'font-medium text-slate-500'
                : 'font-semibold text-slate-900 tabular-nums'
            }
          >
            {actualText}
          </span>
        </span>
        <span aria-hidden="true" className="text-slate-300">
          /
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span className="text-xs text-slate-500">เป้าหมาย:</span>
          <span
            className={
              hasTarget
                ? 'font-medium text-slate-700 tabular-nums'
                : 'text-xs italic text-slate-500'
            }
          >
            {targetText}
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <div className="flex items-baseline gap-1.5">
        <span className="text-xs text-slate-500">ค่าจริง</span>
        <span
          className={
            isActualMissing
              ? 'text-xs font-medium text-slate-500'
              : 'font-semibold text-slate-900 tabular-nums'
          }
        >
          {actualText}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-xs text-slate-500">เป้าหมาย</span>
        <span
          className={
            hasTarget
              ? 'text-xs font-medium text-slate-700 tabular-nums'
              : 'text-xs italic text-slate-500'
          }
        >
          {targetText}
        </span>
      </div>
    </div>
  );
}
