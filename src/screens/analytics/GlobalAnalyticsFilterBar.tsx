import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Filter,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ResolvedUserScope } from '../../types/auth';
import {
  EVIDENCE_COMPLETENESS_LABELS_TH,
  type EvidenceCompletenessStatus,
} from '../../types/evidence';
import type { IndicatorOrgLevel } from '../../types/indicatorTarget';
import {
  ANALYTICS_STATUS_SHORT_TH,
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsDataset,
  type AnalyticsFilterState,
  type AnalyticsStatusKey,
} from '../../types/analytics';

export interface GlobalAnalyticsFilterBarProps {
  dataset: AnalyticsDataset;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  /** Which organization level this screen focuses on, so relevant controls stay clean */
  contextLevel: 'ALL' | IndicatorOrgLevel;
  showTrendYears?: boolean;
  hideFacultyMultiSelect?: boolean;
  hideCurriculumMultiSelect?: boolean;
}

export function GlobalAnalyticsFilterBar({
  dataset,
  userScope,
  filters,
  onChange,
  onRefresh,
  isRefreshing = false,
  contextLevel,
  showTrendYears = true,
  hideFacultyMultiSelect = false,
  hideCurriculumMultiSelect = false,
}: GlobalAnalyticsFilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const selectedYearId =
    filters.academicYearId || dataset.academicYears[0]?.academicYearId || '';

  const yearFaculties = useMemo(
    () =>
      dataset.facultyYearRecords
        .filter((f) => f.academicYearId === selectedYearId && f.isActive)
        .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode)),
    [dataset.facultyYearRecords, selectedYearId]
  );

  const facultyNameById = useMemo(
    () => new Map(yearFaculties.map((f) => [f.facultyId, f.facultyNameTH])),
    [yearFaculties]
  );

  const yearCurricula = useMemo(
    () =>
      dataset.curriculumYearRecords
        .filter(
          (c) =>
            c.academicYearId === selectedYearId &&
            c.isActive &&
            (filters.facultyIds.length === 0 ||
              filters.facultyIds.includes(c.facultyId))
        )
        .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode)),
    [dataset.curriculumYearRecords, selectedYearId, filters.facultyIds]
  );

  const relevantIndicators = useMemo(
    () =>
      dataset.indicators
        .filter(
          (i) =>
            i.status === 'active' &&
            (contextLevel === 'ALL' || i.applicableLevels.includes(contextLevel)) &&
            (filters.indicatorCategory === 'ALL' ||
              i.categoryId === filters.indicatorCategory ||
              i.category === filters.indicatorCategory)
        )
        .sort((a, b) => a.sortOrder - b.sortOrder || a.indicatorCode.localeCompare(b.indicatorCode)),
    [dataset.indicators, contextLevel, filters.indicatorCategory]
  );

  const yearPeriods = useMemo(
    () =>
      dataset.reportingPeriods
        .filter((p) => p.academicYearId === selectedYearId && p.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [dataset.reportingPeriods, selectedYearId]
  );

  const sortedYearsAsc = useMemo(
    () => [...dataset.academicYears].sort((a, b) => a.year - b.year),
    [dataset.academicYears]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.facultyIds.length > 0) count += 1;
    if (filters.curriculumIds.length > 0) count += 1;
    if (filters.indicatorCategory !== 'ALL') count += 1;
    if (filters.indicatorId !== 'ALL') count += 1;
    if (filters.performanceStatus !== 'ALL') count += 1;
    if (filters.evidenceStatus !== 'ALL') count += 1;
    if (filters.reportingPeriodId !== 'ALL') count += 1;
    if (filters.trendYearIds.length > 0) count += 1;
    return count;
  }, [filters]);

  const handleToggleFaculty = (facultyId: string) => {
    const exists = filters.facultyIds.includes(facultyId);
    const nextFaculties = exists
      ? filters.facultyIds.filter((id) => id !== facultyId)
      : [...filters.facultyIds, facultyId];
    onChange({
      ...filters,
      facultyIds: nextFaculties,
      curriculumIds:
        nextFaculties.length === 0
          ? filters.curriculumIds
          : filters.curriculumIds.filter((cid) => {
              const cur = dataset.curriculumYearRecords.find(
                (c) => c.curriculumId === cid
              );
              return !cur || nextFaculties.includes(cur.facultyId);
            }),
    });
  };

  const handleToggleCurriculum = (curriculumId: string) => {
    const exists = filters.curriculumIds.includes(curriculumId);
    onChange({
      ...filters,
      curriculumIds: exists
        ? filters.curriculumIds.filter((id) => id !== curriculumId)
        : [...filters.curriculumIds, curriculumId],
    });
  };

  const handleToggleTrendYear = (yearId: string) => {
    const exists = filters.trendYearIds.includes(yearId);
    onChange({
      ...filters,
      trendYearIds: exists
        ? filters.trendYearIds.filter((id) => id !== yearId)
        : [...filters.trendYearIds, yearId],
    });
  };

  const handleReset = () => {
    onChange({
      ...DEFAULT_ANALYTICS_FILTERS,
      academicYearId: dataset.academicYears[0]?.academicYearId ?? '',
    });
  };

  return (
    <section
      aria-label="แถบตัวกรองข้อมูลการวิเคราะห์ (Global Analytics Filter)"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {/* Primary Row: Year + Category + Indicator + Status + Actions */}
      <div className="flex flex-wrap items-end gap-3">
        {/* 1. Academic Year */}
        <div className="min-w-[165px] flex-1 sm:max-w-[200px]">
          <label
            htmlFor="global-filter-year"
            className="block text-xs font-semibold text-slate-700"
          >
            ปีการศึกษา (พ.ศ.)
          </label>
          <select
            id="global-filter-year"
            value={selectedYearId}
            onChange={(e) =>
              onChange({
                ...filters,
                academicYearId: e.target.value,
                reportingPeriodId: 'ALL',
              })
            }
            className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {dataset.academicYears.length === 0 ? (
              <option value="">ยังไม่มีปีการศึกษา</option>
            ) : (
              dataset.academicYears.map((y) => (
                <option key={y.academicYearId} value={y.academicYearId}>
                  พ.ศ. {y.year} ({y.status})
                </option>
              ))
            )}
          </select>
        </div>

        {/* 2. Indicator Category */}
        <div className="min-w-[180px] flex-1 sm:max-w-[230px]">
          <label
            htmlFor="global-filter-category"
            className="block text-xs font-semibold text-slate-700"
          >
            หมวดหมู่ตัวชี้วัด
          </label>
          <select
            id="global-filter-category"
            value={filters.indicatorCategory}
            onChange={(e) =>
              onChange({
                ...filters,
                indicatorCategory: e.target.value,
                indicatorId: 'ALL',
              })
            }
            className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="ALL">ทุกหมวดหมู่ตัวชี้วัด</option>
            {dataset.indicatorCategories
              .filter((c) => c.isActive)
              .map((cat) => (
                <option key={cat.categoryId} value={cat.categoryId}>
                  {cat.name}
                </option>
              ))}
          </select>
        </div>

        {/* 3. Specific Indicator */}
        <div className="min-w-[200px] flex-1 sm:max-w-[260px]">
          <label
            htmlFor="global-filter-indicator"
            className="block text-xs font-semibold text-slate-700"
          >
            ตัวชี้วัดเฉพาะเจาะจง
          </label>
          <select
            id="global-filter-indicator"
            value={filters.indicatorId}
            onChange={(e) =>
              onChange({ ...filters, indicatorId: e.target.value })
            }
            className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="ALL">ทุกตัวชี้วัด ({relevantIndicators.length})</option>
            {relevantIndicators.map((ind) => (
              <option key={ind.indicatorId} value={ind.indicatorId}>
                {ind.indicatorCode} · {ind.indicatorName}
              </option>
            ))}
          </select>
        </div>

        {/* 4. Performance Status */}
        <div className="min-w-[165px] flex-1 sm:max-w-[200px]">
          <label
            htmlFor="global-filter-perf-status"
            className="block text-xs font-semibold text-slate-700"
          >
            สถานะผลดำเนินงาน
          </label>
          <select
            id="global-filter-perf-status"
            value={filters.performanceStatus}
            onChange={(e) =>
              onChange({
                ...filters,
                performanceStatus: e.target.value as 'ALL' | AnalyticsStatusKey,
              })
            }
            className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="ALL">ทุกสถานะ</option>
            {(
              [
                'Achieved',
                'Not Achieved',
                'Pending',
                'Target Not Set',
              ] as AnalyticsStatusKey[]
            ).map((st) => (
              <option key={st} value={st}>
                {ANALYTICS_STATUS_SHORT_TH[st]}
              </option>
            ))}
          </select>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Filter aria-hidden="true" className="h-3.5 w-3.5 text-blue-700" />
            <span>
              ตัวกรองเพิ่มเติม
              {activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
            </span>
            {expanded ? (
              <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="โหลดข้อมูลล่าสุดจากฐานข้อมูล Firestore"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรชข้อมูล</span>
          </button>
        </div>
      </div>

      {/* Expanded Secondary Controls: Evidence Status, Reporting Period, Multi-Year Trend, Multi-Faculty, Multi-Curriculum */}
      {expanded && (
        <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* 5. Evidence Status */}
            <div>
              <label
                htmlFor="global-filter-ev-status"
                className="block text-xs font-semibold text-slate-700"
              >
                สถานะความครบถ้วนหลักฐาน
              </label>
              <select
                id="global-filter-ev-status"
                value={filters.evidenceStatus}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    evidenceStatus: e.target.value as
                      | 'ALL'
                      | EvidenceCompletenessStatus,
                  })
                }
                className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">ทุกสถานะหลักฐาน</option>
                {(
                  [
                    'Evidence Verified',
                    'Evidence Pending',
                    'Evidence Available',
                    'Evidence Missing',
                    'Not Required',
                  ] as EvidenceCompletenessStatus[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {EVIDENCE_COMPLETENESS_LABELS_TH[st]}
                  </option>
                ))}
              </select>
            </div>

            {/* 6. Reporting Period */}
            <div>
              <label
                htmlFor="global-filter-period"
                className="block text-xs font-semibold text-slate-700"
              >
                รอบระยะเวลารายงาน (Reporting Period)
              </label>
              <select
                id="global-filter-period"
                value={filters.reportingPeriodId}
                onChange={(e) =>
                  onChange({ ...filters, reportingPeriodId: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">รอบหลักอัตโนมัติ (รายปีเป็นหลัก)</option>
                <option value="ANNUAL">เฉพาะข้อมูลรายปีการศึกษา (Annual)</option>
                {yearPeriods.map((p) => (
                  <option key={p.periodId} value={p.periodId}>
                    {p.labelTh} ({p.periodType})
                  </option>
                ))}
              </select>
            </div>

            {/* 7. Multi-Year Range for Trends */}
            {showTrendYears && sortedYearsAsc.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>ช่วงปีสำหรับกราฟแนวโน้ม (Multi-Year)</span>
                  <span className="flex gap-1.5 text-[11px] font-medium text-blue-700">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          trendYearIds: sortedYearsAsc
                            .slice(-3)
                            .map((y) => y.academicYearId),
                        })
                      }
                      className="hover:underline"
                    >
                      3 ปีล่าสุด
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          trendYearIds: sortedYearsAsc
                            .slice(-5)
                            .map((y) => y.academicYearId),
                        })
                      }
                      className="hover:underline"
                    >
                      5 ปีล่าสุด
                    </button>
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {sortedYearsAsc.map((y) => {
                    const selected = filters.trendYearIds.includes(
                      y.academicYearId
                    );
                    return (
                      <button
                        key={y.academicYearId}
                        type="button"
                        onClick={() => handleToggleTrendYear(y.academicYearId)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                          selected
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {y.year}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 8a. Multi-Select Faculties (for Admin / UniversityExec / Multi-Faculty Exec) */}
          {!hideFacultyMultiSelect &&
            userScope.role !== 'curriculumExecutive' &&
            yearFaculties.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  กรองตามคณะ (เลือกได้หลายคณะ — ไม่เลือกคือแสดงทุกคณะตามสิทธิ์)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {yearFaculties.map((fac) => {
                    const checked = filters.facultyIds.includes(fac.facultyId);
                    return (
                      <button
                        key={fac.facultyId}
                        type="button"
                        onClick={() => handleToggleFaculty(fac.facultyId)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {fac.facultyCode} · {fac.facultyNameTH}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          {/* 8b. Multi-Select Curricula across Faculties */}
          {!hideCurriculumMultiSelect && yearCurricula.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-700">
                กรองตามหลักสูตร (รองรับการเลือกหลายหลักสูตรข้ามคณะ)
              </p>
              <div className="mt-1.5 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {yearCurricula.map((cur) => {
                  const checked = filters.curriculumIds.includes(
                    cur.curriculumId
                  );
                  const facName = facultyNameById.get(cur.facultyId);
                  return (
                    <button
                      key={cur.curriculumId}
                      type="button"
                      onClick={() => handleToggleCurriculum(cur.curriculumId)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-600 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {cur.curriculumCode} · {cur.curriculumNameTH}
                      {facName ? ` (${facName})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Filter Summary Strip */}
      {activeFiltersCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">ตัวกรองที่ใช้งาน:</span>
          {filters.facultyIds.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-800">
              คณะ {filters.facultyIds.length} รายการ
              <button
                type="button"
                aria-label="ล้างตัวกรองคณะ"
                onClick={() => onChange({ ...filters, facultyIds: [] })}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.curriculumIds.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-teal-900">
              หลักสูตร {filters.curriculumIds.length} รายการ
              <button
                type="button"
                aria-label="ล้างตัวกรองหลักสูตร"
                onClick={() => onChange({ ...filters, curriculumIds: [] })}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.performanceStatus !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-800">
              สถานะ: {ANALYTICS_STATUS_SHORT_TH[filters.performanceStatus]}
              <button
                type="button"
                aria-label="ล้างตัวกรองสถานะผลดำเนินงาน"
                onClick={() =>
                  onChange({ ...filters, performanceStatus: 'ALL' })
                }
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.evidenceStatus !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-800">
              หลักฐาน: {EVIDENCE_COMPLETENESS_LABELS_TH[filters.evidenceStatus]}
              <button
                type="button"
                aria-label="ล้างตัวกรองหลักฐาน"
                onClick={() => onChange({ ...filters, evidenceStatus: 'ALL' })}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.reportingPeriodId !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-800">
              รอบรายงาน: {filters.reportingPeriodId}
              <button
                type="button"
                aria-label="ล้างตัวกรองรอบรายงาน"
                onClick={() =>
                  onChange({ ...filters, reportingPeriodId: 'ALL' })
                }
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
