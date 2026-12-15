import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Download,
  FileCheck2,
  FolderOpen,
  Info,
  TrendingUp,
} from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { LoadingState } from '../../components/shared/LoadingState';
import {
  exportAnalyticsRowsToExcel,
  getCurriculumDashboard,
  getPerformanceTrend,
  loadAnalyticsDataset,
} from '../../lib/analyticsService';
import { extractErrorMessageTh } from '../../lib/masterDataService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import { EVIDENCE_COMPLETENESS_LABELS_TH } from '../../types/evidence';
import {
  ANALYTICS_STATUS_HEX,
  ANALYTICS_STATUS_SHORT_TH,
  type AnalyticsDataset,
  type AnalyticsFilterState,
  type PerformanceSummaryRow,
} from '../../types/analytics';
import {
  AnalyticsStatusBadge,
  MultiYearTrendLineChart,
  StatusDonutChart,
  TargetActualBarChart,
} from './AnalyticsCharts';
import { GlobalAnalyticsFilterBar } from './GlobalAnalyticsFilterBar';
import { IndicatorDrilldownModal } from './IndicatorDrilldownModal';

export interface CurriculumAnalyticsDashboardProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  selectedCurriculumId: string;
  onSelectCurriculumId: (curriculumId: string) => void;
  filters: AnalyticsFilterState;
  onFiltersChange: (next: AnalyticsFilterState) => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
}

export function CurriculumAnalyticsDashboard({
  currentUser,
  userScope,
  selectedCurriculumId,
  onSelectCurriculumId,
  filters,
  onFiltersChange,
  onNavigateToSection,
}: CurriculumAnalyticsDashboardProps) {
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedTrendIndicatorId, setSelectedTrendIndicatorId] =
    useState<string>('');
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
        const yearCurricula = data.curriculumYearRecords.filter(
          (c) => c.academicYearId === yearId && c.isActive
        );
        if (
          yearCurricula.length > 0 &&
          !yearCurricula.some((c) => c.curriculumId === selectedCurriculumId)
        ) {
          onSelectCurriculumId(yearCurricula[0].curriculumId);
        }
      } catch (err) {
        setErrorMsg(
          extractErrorMessageTh(
            err,
            'ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับหลักสูตรจาก Firestore ได้'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      userScope,
      filters,
      onFiltersChange,
      selectedCurriculumId,
      onSelectCurriculumId,
    ]
  );

  useEffect(() => {
    void fetchDataset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userScope.role]);

  const activeYearId =
    filters.academicYearId || dataset?.academicYears[0]?.academicYearId || '';

  const facultyNameMap = useMemo(() => {
    if (!dataset) return new Map<string, string>();
    return new Map(
      dataset.facultyYearRecords
        .filter((f) => f.academicYearId === activeYearId)
        .map((f) => [f.facultyId, f.facultyNameTH])
    );
  }, [dataset, activeYearId]);

  const availableCurricula = useMemo(() => {
    if (!dataset) return [];
    return dataset.curriculumYearRecords
      .filter((c) => c.academicYearId === activeYearId && c.isActive)
      .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
  }, [dataset, activeYearId]);

  const effectiveCurriculumId =
    availableCurricula.find((c) => c.curriculumId === selectedCurriculumId)
      ?.curriculumId ??
    availableCurricula[0]?.curriculumId ??
    selectedCurriculumId;

  const dashboard = useMemo(() => {
    if (!dataset || !effectiveCurriculumId) return null;
    return getCurriculumDashboard(dataset, effectiveCurriculumId, filters);
  }, [dataset, effectiveCurriculumId, filters]);

  const curriculumIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indicators
      .filter(
        (i) => i.status === 'active' && i.applicableLevels.includes('CURRICULUM')
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dataset]);

  const activeTrendIndicatorId =
    selectedTrendIndicatorId ||
    (filters.indicatorId !== 'ALL' &&
    curriculumIndicators.some((i) => i.indicatorId === filters.indicatorId)
      ? filters.indicatorId
      : curriculumIndicators[0]?.indicatorId || '');

  const curriculumTrend = useMemo(() => {
    if (!dataset || !activeTrendIndicatorId || !effectiveCurriculumId) {
      return null;
    }
    return getPerformanceTrend(dataset, {
      indicatorId: activeTrendIndicatorId,
      level: 'CURRICULUM',
      facultyId: dashboard?.curriculum?.facultyId ?? null,
      curriculumId: effectiveCurriculumId,
      yearIds: filters.trendYearIds,
      reportingPeriodId: filters.reportingPeriodId,
    });
  }, [
    dataset,
    activeTrendIndicatorId,
    effectiveCurriculumId,
    dashboard?.curriculum?.facultyId,
    filters.trendYearIds,
    filters.reportingPeriodId,
  ]);

  const handleExportCurriculumTable = () => {
    if (!dashboard) return;
    const rows = dashboard.summary.rows.map((r) => ({
      ปีการศึกษา: r.academicYearBE,
      รหัสหลักสูตร: r.curriculumCode,
      ชื่อหลักสูตร: r.curriculumName,
      คณะ: r.facultyName,
      รหัสตัวชี้วัด: r.indicator.indicatorCode,
      ชื่อตัวชี้วัด: r.indicator.indicatorName,
      ค่าเป้าหมายหลักสูตร: r.targetDisplay,
      ผลดำเนินงานจริง: r.actualDisplay,
      หน่วยนับ: r.unitName,
      ส่วนต่างเป้าหมาย: r.gap.displayText,
      สถานะผลดำเนินงาน: ANALYTICS_STATUS_SHORT_TH[r.evaluationStatus],
      สถานะหลักฐาน: EVIDENCE_COMPLETENESS_LABELS_TH[r.evidenceCompleteness],
      จำนวนหลักฐาน: r.linkedEvidenceDocs.length,
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Curriculum_Analytics_${dashboard.curriculum?.curriculumCode ?? effectiveCurriculumId}_${dashboard.academicYearBE}.xlsx`,
      'CurriculumPerformance'
    );
  };

  if (loading) {
    return (
      <LoadingState label="กำลังโหลดข้อมูลแดชบอร์ดระดับหลักสูตรจากฐานข้อมูล Firestore..." />
    );
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับหลักสูตรได้"
        description={errorMsg}
        onRetry={() => void fetchDataset(true)}
      />
    );
  }

  if (!dataset || availableCurricula.length === 0 || !dashboard) {
    return (
      <EmptyState
        title="ไม่พบข้อมูลหลักสูตรในขอบเขตสิทธิ์หรือปีการศึกษาที่เลือก"
        description="กรุณาตรวจสอบข้อมูลหลักสูตรประจำปีการศึกษา (Module 3) และสิทธิ์ของบัญชีผู้ใช้งาน"
      />
    );
  }

  const { counts } = dashboard.summary;

  // Group numeric rows sharing the same unit (first common unit) for quick bar overview
  const firstNumericRow = dashboard.summary.rows.find(
    (r) => r.actualNumeric !== null || r.targetNumeric !== null
  );
  const sameUnitRows = firstNumericRow
    ? dashboard.summary.rows.filter(
        (r) => r.unitName === firstNumericRow.unitName
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Curriculum Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              หลักสูตรที่กำลังวิเคราะห์ · คณะ:{' '}
              <span className="font-semibold text-slate-700">
                {dashboard.facultyName}
              </span>
            </p>
            <h2 className="truncate text-base font-bold text-slate-900">
              {dashboard.curriculum
                ? `${dashboard.curriculum.curriculumCode} · ${dashboard.curriculum.curriculumNameTH}`
                : effectiveCurriculumId}
            </h2>
            {dashboard.curriculum && (
              <p className="text-xs text-slate-500">
                {dashboard.curriculum.degreeLevel} ·{' '}
                {dashboard.curriculum.programType}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="curriculum-dashboard-selector"
            className="text-xs font-semibold text-slate-600"
          >
            เปลี่ยนหลักสูตร:
          </label>
          <select
            id="curriculum-dashboard-selector"
            value={effectiveCurriculumId}
            onChange={(e) => onSelectCurriculumId(e.target.value)}
            className="min-h-[38px] max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {availableCurricula.map((c) => {
              const fname = facultyNameMap.get(c.facultyId);
              return (
                <option key={c.curriculumId} value={c.curriculumId}>
                  {c.curriculumCode} · {c.curriculumNameTH}
                  {fname ? ` (${fname})` : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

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

      {/* Analytical Rule Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs text-teal-950">
        <div className="flex items-center gap-2">
          <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-teal-700" />
          <span>
            <strong>การประเมินระดับหลักสูตร:</strong> เปรียบเทียบผลจริงกับค่าเป้าหมายของหลักสูตรนี้เท่านั้น หากไม่มีการกำหนดเป้าหมายหลักสูตรจะแสดง "ยังไม่กำหนดเป้าหมาย" และไม่นำเป้าหมายคณะหรือมหาวิทยาลัยมาแทน
          </span>
        </div>
        <span className="font-semibold tabular-nums">
          ปีการศึกษา {dashboard.academicYearBE}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ตัวชี้วัดระดับหลักสูตร (บันทึกผลแล้ว)</span>
            <BarChart3 aria-hidden="true" className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {counts.recordedActualCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {counts.totalApplicable}
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            ความครบถ้วน:{' '}
            <strong>
              {counts.completenessRatePct !== null
                ? `${counts.completenessRatePct}%`
                : 'ไม่มีข้อมูล'}
            </strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>บรรลุเป้าหมาย / ไม่บรรลุเป้าหมาย</span>
            <FileCheck2 aria-hidden="true" className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {counts.achievedCount}
            </span>
            <span className="text-xs text-emerald-800">บรรลุ</span>
            <span className="text-slate-300">|</span>
            <span className="text-2xl font-bold text-rose-700 tabular-nums">
              {counts.notAchievedCount}
            </span>
            <span className="text-xs text-rose-800">ไม่บรรลุ</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            อัตราบรรลุ (เฉพาะที่ประเมินได้):{' '}
            <strong>
              {counts.achievementRatePct !== null
                ? `${counts.achievementRatePct}%`
                : 'ไม่มีข้อมูล'}
            </strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>รอข้อมูล / ยังไม่กำหนดเป้าหมาย</span>
            <AlertTriangle aria-hidden="true" className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold text-amber-700 tabular-nums">
              {counts.pendingCount}
            </span>
            <span className="text-xs text-amber-800">รอผล (Pending)</span>
            <span className="text-slate-300">|</span>
            <span className="text-2xl font-bold text-slate-700 tabular-nums">
              {counts.targetNotSetCount}
            </span>
            <span className="text-xs text-slate-600">ไม่ตั้งเป้า</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            แยกออกจากตัวหารอัตราการบรรลุเป้าหมาย
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>หลักฐานประกอบ &amp; ผลงานวิชาการ</span>
            <FolderOpen aria-hidden="true" className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {dashboard.totalCurriculumEvidenceDocs}{' '}
            <span className="text-xs font-normal text-slate-500">
              เอกสาร (ตรวจแล้ว {dashboard.verifiedCurriculumEvidenceDocs})
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            ผลงานวิจัย/ตีพิมพ์ของหลักสูตร:{' '}
            <strong>{dashboard.distinctCurriculumPublications}</strong> รายการ
          </p>
        </div>
      </div>

      {/* Status Donut + Multi-Year Curriculum Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            สัดส่วนสถานะตัวชี้วัดหลักสูตร
          </h3>
          <div className="mt-4">
            <StatusDonutChart
              centerLabel="ตัวชี้วัด"
              centerValue={counts.totalApplicable}
              slices={[
                {
                  name: 'บรรลุเป้าหมาย (Achieved)',
                  value: counts.achievedCount,
                  color: ANALYTICS_STATUS_HEX.Achieved,
                },
                {
                  name: 'ไม่บรรลุเป้าหมาย (Not Achieved)',
                  value: counts.notAchievedCount,
                  color: ANALYTICS_STATUS_HEX['Not Achieved'],
                },
                {
                  name: 'ยังไม่มีข้อมูล (Pending)',
                  value: counts.pendingCount,
                  color: ANALYTICS_STATUS_HEX.Pending,
                },
                {
                  name: 'ยังไม่กำหนดเป้าหมาย',
                  value: counts.targetNotSetCount,
                  color: ANALYTICS_STATUS_HEX['Target Not Set'],
                },
              ]}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <TrendingUp aria-hidden="true" className="h-4 w-4 text-blue-700" />
                <span>แนวโน้มผลการดำเนินงานหลักสูตรหลายปีการศึกษา</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                ปีที่ไม่มีข้อมูลจะแสดงจุดขาด (No Data) ไม่แทนด้วย 0
              </p>
            </div>
            <select
              aria-label="เลือกตัวชี้วัดระดับหลักสูตรสำหรับกราฟแนวโน้ม"
              value={activeTrendIndicatorId}
              onChange={(e) => setSelectedTrendIndicatorId(e.target.value)}
              className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {curriculumIndicators.length === 0 ? (
                <option value="">ไม่มีตัวชี้วัดระดับหลักสูตร</option>
              ) : (
                curriculumIndicators.map((ind) => (
                  <option key={ind.indicatorId} value={ind.indicatorId}>
                    {ind.indicatorCode} · {ind.indicatorName} ({ind.unit})
                  </option>
                ))
              )}
            </select>
          </div>

          {curriculumTrend &&
            curriculumTrend.definitionChangeWarnings.length > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{curriculumTrend.definitionChangeWarnings[0]}</span>
              </div>
            )}

          <div className="mt-4">
            <MultiYearTrendLineChart
              data={(curriculumTrend?.points ?? []).map((p) => ({
                yearLabel: `พ.ศ. ${p.academicYearBE}`,
                actual: p.actualNumeric,
                target: p.targetNumeric,
              }))}
              unit={curriculumTrend?.indicator?.unit ?? ''}
              height={240}
            />
          </div>
        </section>
      </div>

      {/* Same-Unit Target vs Actual Visual Chart (Never mixes incompatible units) */}
      {firstNumericRow && sameUnitRows.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                กราฟเปรียบเทียบค่าเป้าหมาย vs ผลจริง (กลุ่มหน่วยนับเดียวกัน: &quot;
                {firstNumericRow.unitName}&quot;)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                แสดงเฉพาะตัวชี้วัดที่มีหน่วยนับเดียวกันบนแกนเดียวกันเพื่อป้องกันการตีความคลาดเคลื่อน
              </p>
            </div>
          </div>
          <div className="mt-4">
            <TargetActualBarChart
              unit={firstNumericRow.unitName}
              data={sameUnitRows.map((r) => ({
                name: r.indicator.indicatorCode,
                fullName: r.indicator.indicatorName,
                target: r.targetNumeric,
                actual: r.actualNumeric,
                status: r.evaluationStatus,
              }))}
              height={270}
            />
          </div>
        </section>
      )}

      {/* Full Curriculum Indicator Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ตารางตัวชี้วัดและผลการดำเนินงานระดับหลักสูตรทั้งหมด
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              คลิกที่แถวตัวชี้วัดเพื่อดูรายละเอียด แนวโน้มย้อนหลัง และเปิดดู/ดาวน์โหลดหลักฐานประกอบ
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCurriculumTable}
            disabled={dashboard.summary.rows.length === 0}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ส่งออก Excel</span>
          </button>
        </div>

        {dashboard.summary.rows.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="ไม่พบข้อมูลตัวชี้วัดระดับหลักสูตรตามตัวกรองที่เลือก"
              description="ลองเปลี่ยนตัวกรองหรือปีการศึกษาเพื่อดูข้อมูลตัวชี้วัดของหลักสูตรนี้"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">ตัวชี้วัด</th>
                  <th className="px-3.5 py-2.5 font-semibold">หมวดหมู่</th>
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
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {dashboard.summary.rows.map((row) => (
                  <tr
                    key={row.rowKey}
                    onClick={() => setDrilldownRow(row)}
                    className="cursor-pointer transition-colors hover:bg-blue-50/50"
                  >
                    <td className="px-3.5 py-3">
                      <div className="font-mono text-[11px] font-semibold text-blue-800">
                        {row.indicator.indicatorCode}
                      </div>
                      <div className="mt-0.5 font-medium text-slate-900">
                        {row.indicator.indicatorName}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {row.indicator.category}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {row.targetDisplay}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold tabular-nums text-slate-900">
                      {row.actualDisplay}
                    </td>
                    <td
                      className={`px-3.5 py-3 text-right font-semibold tabular-nums ${
                        row.gap.isFavorable === true
                          ? 'text-emerald-700'
                          : row.gap.isFavorable === false
                            ? 'text-rose-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {row.gap.displayText}
                    </td>
                    <td className="px-3.5 py-3">
                      <AnalyticsStatusBadge status={row.evaluationStatus} compact />
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      <span className="font-semibold tabular-nums">
                        {row.linkedEvidenceDocs.length}
                      </span>{' '}
                      ไฟล์ ·{' '}
                      <span className="text-[11px] text-slate-500">
                        {EVIDENCE_COMPLETENESS_LABELS_TH[row.evidenceCompleteness]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
