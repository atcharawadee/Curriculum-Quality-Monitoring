import type { AcademicYearBE, DataStatus } from '../../types/curriculum';
import { formatMetricValue } from '../../data/demoData';

export interface TrendPoint {
  year: AcademicYearBE;
  actual: number | null;
  target: number | null;
  status: DataStatus;
}

export interface HistoricalTrendChartProps {
  title: string;
  subtitle?: string;
  unitTh: string;
  points: TrendPoint[];
  maxReference?: number;
}

export function HistoricalTrendChart({
  title,
  subtitle,
  unitTh,
  points,
  maxReference,
}: HistoricalTrendChartProps) {
  const numericValues: number[] = [];
  points.forEach((p) => {
    if (typeof p.actual === 'number' && (p.status === 'available' || p.status === 'zero')) {
      numericValues.push(p.actual);
    }
    if (typeof p.target === 'number') {
      numericValues.push(p.target);
    }
  });

  const highestData = numericValues.length > 0 ? Math.max(...numericValues) : 100;
  const yMax = (() => {
    if (maxReference && highestData <= maxReference) {
      return maxReference;
    }
    if (highestData === 0) return 10;
    const padded = highestData * 1.2;
    return Math.ceil(padded / 5) * 5;
  })();

  const width = 560;
  const height = 220;
  const padLeft = 48;
  const padRight = 28;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (index: number) => {
    if (points.length <= 1) return padLeft + plotW / 2;
    return padLeft + (index / (points.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / yMax));
    return padTop + plotH - ratio * plotH;
  };

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  // Build segments only across consecutive valid numeric actual points (never connect over missing)
  const actualSegments: Array<Array<{ x: number; y: number }>> = [];
  let currentSeg: Array<{ x: number; y: number }> = [];
  points.forEach((pt, idx) => {
    const isPlottable =
      typeof pt.actual === 'number' && (pt.status === 'available' || pt.status === 'zero');
    if (isPlottable) {
      currentSeg.push({ x: getX(idx), y: getY(pt.actual as number) });
    } else if (currentSeg.length > 0) {
      actualSegments.push(currentSeg);
      currentSeg = [];
    }
  });
  if (currentSeg.length > 0) actualSegments.push(currentSeg);

  const targetSegments: Array<Array<{ x: number; y: number }>> = [];
  let currentTargetSeg: Array<{ x: number; y: number }> = [];
  points.forEach((pt, idx) => {
    if (typeof pt.target === 'number') {
      currentTargetSeg.push({ x: getX(idx), y: getY(pt.target) });
    } else if (currentTargetSeg.length > 0) {
      targetSegments.push(currentTargetSeg);
      currentTargetSeg = [];
    }
  });
  if (currentTargetSeg.length > 0) targetSegments.push(currentTargetSeg);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" aria-hidden="true" />
            ค่าจริง (Actual)
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-0.5 w-4 border-t-2 border-dashed border-teal-600"
              aria-hidden="true"
            />
            เป้าหมาย (Target)
          </span>
        </div>
      </div>

      <div className="mt-4 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} แสดงแนวโน้มย้อนหลังรายปีการศึกษา (ข้อมูลตัวอย่าง)`}
          className="h-auto w-full min-w-[340px]"
        >
          {/* Horizontal gridlines */}
          {gridTicks.map((tick) => {
            const val = yMax * tick;
            const y = getY(val);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] tabular-nums"
                >
                  {Number.isInteger(val) ? val : val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Target dashed lines */}
          {targetSegments.map((seg, i) =>
            seg.length > 1 ? (
              <polyline
                key={`t-seg-${i}`}
                fill="none"
                stroke="#0D9488"
                strokeWidth="2"
                strokeDasharray="5 4"
                points={seg.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            ) : null
          )}

          {/* Actual solid lines */}
          {actualSegments.map((seg, i) =>
            seg.length > 1 ? (
              <polyline
                key={`a-seg-${i}`}
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={seg.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            ) : null
          )}

          {/* Points & X-axis labels */}
          {points.map((pt, idx) => {
            const x = getX(idx);
            const hasActual =
              typeof pt.actual === 'number' &&
              (pt.status === 'available' || pt.status === 'zero');
            const hasTarget = typeof pt.target === 'number';
            const actualY = hasActual ? getY(pt.actual as number) : null;
            const targetY = hasTarget ? getY(pt.target as number) : null;

            return (
              <g key={pt.year}>
                {targetY !== null && (
                  <rect
                    x={x - 3.5}
                    y={targetY - 3.5}
                    width={7}
                    height={7}
                    rx={1.5}
                    fill="#FFFFFF"
                    stroke="#0D9488"
                    strokeWidth="2"
                  />
                )}
                {actualY !== null ? (
                  <>
                    <circle
                      cx={x}
                      cy={actualY}
                      r={4.5}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y={actualY - 10}
                      textAnchor="middle"
                      className="fill-slate-900 text-[11px] font-semibold tabular-nums"
                    >
                      {formatMetricValue(pt.actual, unitTh === '%' ? '%' : undefined)}
                    </text>
                  </>
                ) : (
                  <text
                    x={x}
                    y={padTop + plotH / 2}
                    textAnchor="middle"
                    className="fill-slate-400 text-[11px]"
                  >
                    {pt.status === 'pending'
                      ? 'รอดำเนินการ'
                      : pt.status === 'not_applicable'
                        ? 'ไม่เกี่ยวข้อง'
                        : 'ขาดข้อมูล'}
                  </text>
                )}

                <text
                  x={x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-600 text-[12px] font-medium tabular-nums"
                >
                  ปีการศึกษา {pt.year}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        หมายเหตุ: เส้นกราฟเชื่อมต่อเฉพาะปีที่มีข้อมูลจริง (รวมค่า 0 ที่ตรวจสอบแล้ว) และเว้นช่วงสำหรับปีที่ขาดข้อมูลหรือรอดำเนินการ · หน่วย: {unitTh}
      </p>
    </div>
  );
}
