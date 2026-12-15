import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  GitCompareArrows,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { LoadingState } from '../../components/shared/LoadingState';
import {
  exportAnalyticsRowsToExcel,
  getCurriculumComparison,
  getPerformanceSummary,
  loadAnalyticsDataset,
} from '../../lib/analyticsService';
import { extractErrorMessageTh } from '../../lib/masterDataService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import { EVIDENCE_COMPLETENESS_LABELS_TH } from '../../types/evidence';
import {
  ANALYTICS_STATUS_SHORT_TH,
  type AnalyticsDataset,
  type AnalyticsFilterState,
  type PerformanceSummaryRow,
} from '../../types/analytics';
import {
  AnalyticsStatusBadge,
  CurriculumStatusHeatmap,
  MultiSeriesLineChart,
  TargetActualBarChart,
} from './AnalyticsCharts';
import { GlobalAnalyticsFilterBar } from './GlobalAnalyticsFilterBar';
import { IndicatorDrilldownModal } from './IndicatorDrilldownModal';

type ComparisonChartView = 'groupedBar' | 'horizontalBar' | 'trendLine' | 'heatmap';

export interface ComparativeAnalyticsScreenProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onFiltersChange: (next: AnalyticsFilterState) => void;
  onDrilldownCurriculum: (curriculumId: string, curriculumName: string) => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
}

export function ComparativeAnalyticsScreen({
  currentUser,
  userScope,
  filters,
  onFiltersChange,
  onDrilldownCurriculum,
  onNavigateToSection,
}: ComparativeAnalyticsScreenProps) {
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedCurriculumIds, setSelectedCurriculumIds] = useState<string[]>([]);
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string>('');
  const [facultySearchFilter, setFacultySearchFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [chartView, setChartView] = useState<ComparisonChartView>('groupedBar');
  const [drilldownRow, setDrilldownRow] = useState<PerformanceSummaryRow | null>(
    null
  );

  const fetchDataset = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const data = await loadAnalyticsDataset(userScope, { forceRefresh });
        setDataset(data);
        const yearId =
          filters.academicYearId || data.academicYears[0]?.academicYearId || '';
        if (!filters.academicYearId && yearId) {
          onFiltersChange({ ...filters, academicYearId: yearId });
        }

        const yearCurricula = data.curriculumYearRecords
          .filter((c) => c.academicYearId === yearId && c.isActive)
          .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));

        setSelectedCurriculumIds((prev) => {
          const validPrev = prev.filter((id) =>
            yearCurricula.some((c) => c.curriculumId === id)
          );
          if (validPrev.length > 0) return validPrev;
          return yearCurricula.slice(0, 4).map((c) => c.curriculumId);
        });

        const curIndicators = data.indicators
          .filter(
            (i) => i.status === 'active' && i.applicableLevels.includes('CURRICULUM')
          )
          .sort((a, b) => a.sortOrder - b.sortOrder);

        setSelectedIndicatorId((prev) => {
          if (prev && curIndicators.some((i) => i.indicatorId === prev)) {
            return prev;
          }
          return curIndicators[0]?.indicatorId ?? '';
        });
      } catch (err) {
        setErrorMsg(
          extractErrorMessageTh(
            err,
            'ไม่สามารถโหลดข้อมูลสำหรับหน้าเปรียบเทียบหลักสูตรจาก Firestore ได้'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userScope, filters, onFiltersChange]
  );

  useEffect(() => {
    void fetchDataset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userScope.role]);

  const activeYearId =
    filters.academicYearId || dataset?.academicYears[0]?.academicYearId || '';

  const yearFaculties = useMemo(() => {
    if (!dataset) return [];
    return dataset.facultyYearRecords
      .filter((f) => f.academicYearId === activeYearId && f.isActive)
      .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
  }, [dataset, activeYearId]);

  const facultyNameById = useMemo(
    () => new Map(yearFaculties.map((f) => [f.facultyId, f.facultyNameTH])),
    [yearFaculties]
  );

  const yearCurricula = useMemo(() => {
    if (!dataset) return [];
    return dataset.curriculumYearRecords
      .filter((c) => c.academicYearId === activeYearId && c.isActive)
      .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
  }, [dataset, activeYearId]);

  const filteredSelectableCurricula = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return yearCurricula.filter((c) => {
      if (facultySearchFilter !== 'ALL' && c.facultyId !== facultySearchFilter) {
        return false;
      }
      if (!q) return true;
      const facName = (facultyNameById.get(c.facultyId) ?? '').toLowerCase();
      return (
        c.curriculumCode.toLowerCase().includes(q) ||
        c.curriculumNameTH.toLowerCase().includes(q) ||
        facName.includes(q)
      );
    });
  }, [yearCurricula, facultySearchFilter, searchTerm, facultyNameById]);

  const curriculumIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indicators
      .filter(
        (i) =>
          i.status === 'active' &&
          i.applicableLevels.includes('CURRICULUM') &&
          (filters.indicatorCategory === 'ALL' ||
            i.categoryId === filters.indicatorCategory ||
            i.category === filters.indicatorCategory)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dataset, filters.indicatorCategory]);

  const effectiveIndicatorId =
    (filters.indicatorId !== 'ALL' &&
    curriculumIndicators.some((i) => i.indicatorId === filters.indicatorId)
      ? filters.indicatorId
      : selectedIndicatorId) ||
    curriculumIndicators[0]?.indicatorId ||
    '';

  const comparison = useMemo(() => {
    if (!dataset) return null;
    return getCurriculumComparison(dataset, {
      academicYearId: activeYearId,
      curriculumIds: selectedCurriculumIds,
      indicatorId: effectiveIndicatorId,
      trendYearIds: filters.trendYearIds,
      reportingPeriodId: filters.reportingPeriodId,
    });
  }, [
    dataset,
    activeYearId,
    selectedCurriculumIds,
    effectiveIndicatorId,
    filters.trendYearIds,
    filters.reportingPeriodId,
  ]);

  const handleToggleCurriculum = (curriculumId: string) => {
    setSelectedCurriculumIds((prev) =>
      prev.includes(curriculumId)
        ? prev.filter((id) => id !== curriculumId)
        : [...prev, curriculumId]
    );
  };

  const handleOpenCellDrilldown = (curriculumId: string, indicatorId: string) => {
    if (!dataset) return;
    const summary = getPerformanceSummary(dataset, {
      academicYearId: activeYearId,
      level: 'CURRICULUM',
      curriculumId,
      filters: { indicatorId, reportingPeriodId: filters.reportingPeriodId },
    });
    if (summary.rows[0]) {
      setDrilldownRow(summary.rows[0]);
    }
  };

  const handleExportComparisonExcel = () => {
    if (!comparison || !comparison.indicator) return;
    const rows = comparison.entries.map((entry) => ({
      ปีการศึกษา: comparison.academicYearBE,
      ตัวชี้วัด: `${comparison.indicator!.indicatorCode} · ${comparison.indicator!.indicatorName}`,
      หน่วยนับ: comparison.indicator!.unit,
      รหัสหลักสูตร: entry.curriculumCode,
      ชื่อหลักสูตร: entry.curriculumName,
      คณะ: entry.facultyName,
      ระดับปริญญา: entry.degreeLevel,
      ค่าเป้าหมายหลักสูตร: entry.targetDisplay,
      ผลดำเนินงานจริง: entry.actualDisplay,
      ส่วนต่างเป้าหมาย: entry.gap.displayText,
      สถานะผลดำเนินงาน: ANALYTICS_STATUS_SHORT_TH[entry.evaluationStatus],
      สถานะหลักฐาน: EVIDENCE_COMPLETENESS_LABELS_TH[entry.evidenceCompleteness],
      จำนวนหลักฐาน: entry.linkedEvidenceCount,
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Curriculum_Comparison_${comparison.indicator.indicatorCode}_${comparison.academicYearBE}.xlsx`,
      'CurriculumComparison'
    );
  };

  if (loading) {
    return (
      <LoadingState label="กำลังโหลดข้อมูลสำหรับเปรียบเทียบหลักสูตรจากฐานข้อมูล Firestore..." />
    );
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดข้อมูลหน้าเปรียบเทียบหลักสูตรได้"
        description={errorMsg}
        onRetry={() => void fetchDataset(true)}
      />
    );
  }

  if (!dataset || yearCurricula.length === 0) {
    return (
      <EmptyState
        title="ไม่พบหลักสูตรในขอบเขตสิทธิ์หรือปีการศึกษาที่เลือก"
        description="กรุณาตรวจสอบข้อมูลหลักสูตรใน Module 3 หรือเปลี่ยนปีการศึกษา"
      />
    );
  }

  // Build Multi-Year Line Chart dataset (Year rows with one column per selected curriculum)
  const multiYearChartData = (comparison?.trendYears ?? []).map((yr) => {
    const row: Record<string, string | number | null> = {
      yearLabel: `พ.ศ. ${yr}`,
    };
    for (const entry of comparison?.entries ?? []) {
      const point = entry.yearlyTrend.find((p) => p.academicYearBE === yr);
      row[entry.curriculumId] = point?.actualNumeric ?? null;
    }
    return row;
  });

  const multiYearSeries = (comparison?.entries ?? []).map((entry) => ({
    key: entry.curriculumId,
    label: `${entry.curriculumCode} (${entry.facultyCode})`,
  }));

  return (
    <div className="space-y-6">
      {/* Global Filter Bar */}
      <GlobalAnalyticsFilterBar
        dataset={dataset}
        userScope={userScope}
        filters={filters}
        onChange={onFiltersChange}
        onRefresh={() => void fetchDataset(true)}
        isRefreshing={refreshing}
        contextLevel="CURRICULUM"
        hideFacultyMultiSelect
        hideCurriculumMultiSelect
      />

      {/* Step 1: Free Multi-Curriculum Selector (Same Faculty OR Cross-Faculty) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <GitCompareArrows
                aria-hidden="true"
                className="h-4 w-4 text-blue-700"
              />
              <span>
                เลือกหลักสูตรที่ต้องการเปรียบเทียบ (เลือกได้อิสระภายในคณะเดียวกันหรือข้ามคณะตามสิทธิ์)
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              เลือกแล้ว{' '}
              <strong className="text-blue-800 tabular-nums">
                {selectedCurriculumIds.length}
              </strong>{' '}
              หลักสูตร · ระบบจะแสดงชื่อคณะกำกับทุกหลักสูตร และแยกค่าเป้าหมายของแต่ละหลักสูตรอิสระ (ไม่มีการจัดอันดับหรือคะแนนรวม)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedCurriculumIds(
                  filteredSelectableCurricula.map((c) => c.curriculumId)
                )
              }
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              เลือกทั้งหมดที่แสดง ({filteredSelectableCurricula.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedCurriculumIds([])}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              ล้างที่เลือก
            </button>
          </div>
        </div>

        {/* Selector Search & Faculty Filter */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหารหัสหลักสูตร ชื่อหลักสูตร หรือชื่อคณะ..."
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          {yearFaculties.length > 0 && (
            <select
              aria-label="กรองรายการหลักสูตรตามคณะ"
              value={facultySearchFilter}
              onChange={(e) => setFacultySearchFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">ทุกคณะในขอบเขต ({yearFaculties.length})</option>
              {yearFaculties.map((f) => (
                <option key={f.facultyId} value={f.facultyId}>
                  {f.facultyCode} · {f.facultyNameTH}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Selectable Curriculum Chips */}
        <div className="mt-3 grid max-h-44 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSelectableCurricula.map((cur) => {
            const checked = selectedCurriculumIds.includes(cur.curriculumId);
            const facName = facultyNameById.get(cur.facultyId) ?? cur.facultyId;
            return (
              <label
                key={cur.curriculumId}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                  checked
                    ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleCurriculum(cur.curriculumId)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-900">
                    {cur.curriculumCode} · {cur.curriculumNameTH}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                    คณะ: {facName} · {cur.degreeLevel}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Step 2: Indicator Selector + Compatibility Verification Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-[260px] flex-1">
            <label
              htmlFor="comparison-indicator-select"
              className="block text-xs font-semibold text-slate-700"
            >
              เลือกตัวชี้วัดระดับหลักสูตรสำหรับการเปรียบเทียบ (ต้องเป็นตัวชี้วัดเดียวกัน หน่วยนับเดียวกัน)
            </label>
            <select
              id="comparison-indicator-select"
              value={effectiveIndicatorId}
              onChange={(e) => setSelectedIndicatorId(e.target.value)}
              className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {curriculumIndicators.length === 0 ? (
                <option value="">ไม่มีตัวชี้วัดระดับหลักสูตร</option>
              ) : (
                curriculumIndicators.map((ind) => (
                  <option key={ind.indicatorId} value={ind.indicatorId}>
                    {ind.indicatorCode} · {ind.indicatorName} [{ind.unit} ·{' '}
                    {ind.dataType}]
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Chart Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="เลือกรูปแบบกราฟเปรียบเทียบ"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs"
            >
              {(
                [
                  { id: 'groupedBar', label: 'แท่งกลุ่ม' },
                  { id: 'horizontalBar', label: 'แท่งแนวนอน' },
                  { id: 'trendLine', label: 'แนวโน้มหลายปี' },
                  { id: 'heatmap', label: 'Heatmap สถานะ' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartView(tab.id)}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap ${
                    chartView === tab.id
                      ? 'bg-white text-blue-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportComparisonExcel}
              disabled={!comparison || comparison.entries.length === 0}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออก Excel</span>
            </button>
          </div>
        </div>

        {/* Compatibility Verification Banner (Section 7.4) */}
        {comparison && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
              comparison.compatibilityPassed
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {comparison.compatibilityPassed ? (
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              />
            ) : (
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              />
            )}
            <span>{comparison.compatibilityMessageTh}</span>
          </div>
        )}

        {/* Visualization Area */}
        <div className="mt-5">
          {selectedCurriculumIds.length === 0 ? (
            <EmptyState
              title="ยังไม่ได้เลือกหลักสูตรสำหรับเปรียบเทียบ"
              description="กรุณาติ๊กเลือกหลักสูตรอย่างน้อย 1–2 หลักสูตรจากรายการด้านบน"
            />
          ) : !comparison || !comparison.indicator ? (
            <EmptyState
              title="ยังไม่ได้เลือกตัวชี้วัดระดับหลักสูตร"
              description="กรุณาเลือกตัวชี้วัดระดับหลักสูตรเพื่อเปรียบเทียบข้อมูล"
            />
          ) : chartView === 'groupedBar' ? (
            <TargetActualBarChart
              orientation="vertical"
              unit={comparison.indicator.unit}
              data={comparison.entries.map((e) => ({
                name: e.curriculumCode,
                fullName: e.curriculumName,
                subLabel: `คณะ: ${e.facultyName}`,
                target: e.targetNumeric,
                actual: e.actualNumeric,
                status: e.evaluationStatus,
              }))}
              height={330}
            />
          ) : chartView === 'horizontalBar' ? (
            <TargetActualBarChart
              orientation="horizontal"
              unit={comparison.indicator.unit}
              data={comparison.entries.map((e) => ({
                name: `${e.curriculumCode} (${e.facultyCode})`,
                fullName: e.curriculumName,
                subLabel: `คณะ: ${e.facultyName}`,
                target: e.targetNumeric,
                actual: e.actualNumeric,
                status: e.evaluationStatus,
              }))}
              height={320}
            />
          ) : chartView === 'trendLine' ? (
            <MultiSeriesLineChart
              data={multiYearChartData}
              series={multiYearSeries}
              unit={comparison.indicator.unit}
              height={330}
            />
          ) : (
            <CurriculumStatusHeatmap
              indicators={comparison.heatmapIndicators}
              rows={comparison.heatmapRows}
              onCellClick={handleOpenCellDrilldown}
            />
          )}
        </div>
      </section>

      {/* Step 3: Side-by-Side Comparison Data Table (Always visible for accessibility & exact values) */}
      {comparison && comparison.indicator && comparison.entries.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ตารางเปรียบเทียบเคียงข้าง: {comparison.indicator.indicatorCode} ·{' '}
                {comparison.indicator.indicatorName}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                หน่วยนับ: {comparison.indicator.unit} · ประเภทข้อมูล:{' '}
                {comparison.indicator.dataType} · แสดงค่าเป้าหมายเฉพาะของแต่ละหลักสูตร (ไม่เฉลี่ยเป้าหมายรวมและไม่จัดอันดับ)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>ข้อมูลจริงจาก Firestore</span>
            </span>
          </div>

          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">หลักสูตร</th>
                  <th className="px-3.5 py-2.5 font-semibold">คณะต้นสังกัด</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    เป้าหมายหลักสูตร
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ผลดำเนินงานจริง
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ส่วนต่าง (Gap)
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">สถานะ</th>
                  <th className="px-3.5 py-2.5 font-semibold">หลักฐาน</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    เจาะลึก
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {comparison.entries.map((entry) => (
                  <tr key={entry.curriculumId} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">
                        {entry.curriculumName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {entry.curriculumCode} · {entry.degreeLevel}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      <div className="font-medium">{entry.facultyName}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {entry.facultyCode}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {entry.targetDisplay}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold tabular-nums text-slate-900">
                      {entry.actualDisplay}
                    </td>
                    <td
                      className={`px-3.5 py-3 text-right font-semibold tabular-nums ${
                        entry.gap.isFavorable === true
                          ? 'text-emerald-700'
                          : entry.gap.isFavorable === false
                            ? 'text-rose-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {entry.gap.displayText}
                    </td>
                    <td className="px-3.5 py-3">
                      <AnalyticsStatusBadge
                        status={entry.evaluationStatus}
                        compact
                      />
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      <span className="font-semibold tabular-nums">
                        {entry.linkedEvidenceCount}
                      </span>{' '}
                      ไฟล์
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onDrilldownCurriculum(
                            entry.curriculumId,
                            entry.curriculumName
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <span>ดูหลักสูตร</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {drilldownRow && (
        <IndicatorDrilldownModal
          row={drilldownRow}
          dataset={dataset}
          currentUser={currentUser}
          isAdmin={userScope.role === 'admin'}
          trendYearIds={filters.trendYearIds}
          onClose={() => setDrilldownRow(null)}
          onNavigateToSection={onNavigateToSection}
          onDatasetRefresh={() => fetchDataset(true)}
        />
      )}
    </div>
  );
}
