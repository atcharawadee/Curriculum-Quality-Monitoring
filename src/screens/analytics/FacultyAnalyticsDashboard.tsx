import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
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
  getFacultyDashboard,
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

export interface FacultyAnalyticsDashboardProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  selectedFacultyId: string;
  onSelectFacultyId: (facultyId: string) => void;
  filters: AnalyticsFilterState;
  onFiltersChange: (next: AnalyticsFilterState) => void;
  onDrilldownCurriculum: (curriculumId: string, curriculumName: string) => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
}

export function FacultyAnalyticsDashboard({
  currentUser,
  userScope,
  selectedFacultyId,
  onSelectFacultyId,
  filters,
  onFiltersChange,
  onDrilldownCurriculum,
  onNavigateToSection,
}: FacultyAnalyticsDashboardProps) {
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedTrendIndicatorId, setSelectedTrendIndicatorId] =
    useState<string>('');
  const [selectedCurIndId, setSelectedCurIndId] = useState<string>('');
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
        const yearFacs = data.facultyYearRecords.filter(
          (f) => f.academicYearId === yearId && f.isActive
        );
        if (
          yearFacs.length > 0 &&
          !yearFacs.some((f) => f.facultyId === selectedFacultyId)
        ) {
          onSelectFacultyId(yearFacs[0].facultyId);
        }
      } catch (err) {
        setErrorMsg(
          extractErrorMessageTh(
            err,
            'ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับคณะจาก Firestore ได้'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userScope, filters, onFiltersChange, selectedFacultyId, onSelectFacultyId]
  );

  useEffect(() => {
    void fetchDataset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userScope.role]);

  const activeYearId =
    filters.academicYearId || dataset?.academicYears[0]?.academicYearId || '';

  const availableFaculties = useMemo(() => {
    if (!dataset) return [];
    return dataset.facultyYearRecords
      .filter((f) => f.academicYearId === activeYearId && f.isActive)
      .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
  }, [dataset, activeYearId]);

  const effectiveFacultyId =
    availableFaculties.find((f) => f.facultyId === selectedFacultyId)
      ?.facultyId ??
    availableFaculties[0]?.facultyId ??
    selectedFacultyId;

  const dashboard = useMemo(() => {
    if (!dataset || !effectiveFacultyId) return null;
    return getFacultyDashboard(
      dataset,
      effectiveFacultyId,
      filters,
      selectedCurIndId || undefined
    );
  }, [dataset, effectiveFacultyId, filters, selectedCurIndId]);

  const facultyIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indicators
      .filter(
        (i) => i.status === 'active' && i.applicableLevels.includes('FACULTY')
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dataset]);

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
    facultyIndicators.some((i) => i.indicatorId === filters.indicatorId)
      ? filters.indicatorId
      : facultyIndicators[0]?.indicatorId || '');

  const facultyTrend = useMemo(() => {
    if (!dataset || !activeTrendIndicatorId || !effectiveFacultyId) return null;
    return getPerformanceTrend(dataset, {
      indicatorId: activeTrendIndicatorId,
      level: 'FACULTY',
      facultyId: effectiveFacultyId,
      yearIds: filters.trendYearIds,
      reportingPeriodId: filters.reportingPeriodId,
    });
  }, [
    dataset,
    activeTrendIndicatorId,
    effectiveFacultyId,
    filters.trendYearIds,
    filters.reportingPeriodId,
  ]);

  const handleExportFacultyTable = () => {
    if (!dashboard) return;
    const rows = dashboard.summary.rows.map((r) => ({
      ปีการศึกษา: r.academicYearBE,
      รหัสคณะ: r.facultyCode,
      ชื่อคณะ: r.facultyName,
      รหัสตัวชี้วัด: r.indicator.indicatorCode,
      ชื่อตัวชี้วัด: r.indicator.indicatorName,
      ค่าเป้าหมายคณะ: r.targetDisplay,
      ผลดำเนินงานจริงคณะ: r.actualDisplay,
      หน่วยนับ: r.unitName,
      ส่วนต่างเป้าหมาย: r.gap.displayText,
      สถานะผลดำเนินงาน: ANALYTICS_STATUS_SHORT_TH[r.evaluationStatus],
      สถานะหลักฐาน: EVIDENCE_COMPLETENESS_LABELS_TH[r.evidenceCompleteness],
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Faculty_Analytics_${dashboard.faculty?.facultyCode ?? effectiveFacultyId}_${dashboard.academicYearBE}.xlsx`,
      'FacultyPerformance'
    );
  };

  if (loading) {
    return (
      <LoadingState label="กำลังโหลดข้อมูลแดชบอร์ดระดับคณะจากฐานข้อมูล Firestore..." />
    );
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับคณะได้"
        description={errorMsg}
        onRetry={() => void fetchDataset(true)}
      />
    );
  }

  if (!dataset || availableFaculties.length === 0 || !dashboard) {
    return (
      <EmptyState
        title="ไม่พบข้อมูลคณะในขอบเขตสิทธิ์หรือปีการศึกษาที่เลือก"
        description="กรุณาตรวจสอบว่าได้สร้างข้อมูลคณะประจำปีการศึกษาใน Module 3 และกำหนดสิทธิ์คณะของบัญชีผู้ใช้เรียบร้อยแล้ว"
      />
    );
  }

  const { counts } = dashboard.summary;

  return (
    <div className="space-y-6">
      {/* Faculty Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <Building2 aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              คณะที่กำลังวิเคราะห์ (ขอบเขตตามสิทธิ์ RBAC)
            </p>
            <h2 className="truncate text-base font-bold text-slate-900">
              {dashboard.faculty
                ? `${dashboard.faculty.facultyCode} · ${dashboard.faculty.facultyNameTH}`
                : effectiveFacultyId}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="faculty-dashboard-selector"
            className="text-xs font-semibold text-slate-600"
          >
            เปลี่ยนคณะ:
          </label>
          <select
            id="faculty-dashboard-selector"
            value={effectiveFacultyId}
            onChange={(e) => onSelectFacultyId(e.target.value)}
            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {availableFaculties.map((f) => (
              <option key={f.facultyId} value={f.facultyId}>
                {f.facultyCode} · {f.facultyNameTH}
              </option>
            ))}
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
        contextLevel="FACULTY"
        hideFacultyMultiSelect
      />

      {/* Level Isolation Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-blue-700" />
          <span>
            <strong>การแยกเป้าหมายระดับคณะและหลักสูตร:</strong> ตัวชี้วัดด้านบนใช้ผลจริงและเป้าหมายระดับคณะ (Faculty Level) ส่วนตารางหลักสูตรด้านล่างประเมินตามเป้าหมายของแต่ละหลักสูตรแยกอิสระ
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
            <span>หลักสูตรในสังกัดคณะ</span>
            <BookOpen aria-hidden="true" className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {dashboard.curriculaCount}{' '}
            <span className="text-xs font-normal text-slate-500">หลักสูตร</span>
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            ผลงานวิชาการคณะ (ไม่นับซ้ำ):{' '}
            <strong className="text-slate-800">
              {dashboard.distinctFacultyPublications}
            </strong>{' '}
            รายการ
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ตัวชี้วัดระดับคณะ (บันทึกผลแล้ว)</span>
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
            <span>ผลประเมินระดับคณะ</span>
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
            รอผล: {counts.pendingCount} · ยังไม่ตั้งเป้า: {counts.targetNotSetCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เอกสารหลักฐานของคณะ</span>
            <FolderOpen aria-hidden="true" className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {dashboard.totalFacultyEvidenceDocs}{' '}
            <span className="text-xs font-normal text-slate-500">เอกสาร</span>
          </p>
          <p className="mt-2 text-xs text-teal-800 tabular-nums">
            ตรวจสอบแล้ว: <strong>{dashboard.verifiedFacultyEvidenceDocs}</strong>{' '}
            รายการ
          </p>
        </div>
      </div>

      {/* Status Donut + Faculty Multi-Year Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            สถานะการบรรลุเป้าหมายระดับคณะ
          </h3>
          <div className="mt-4">
            <StatusDonutChart
              centerLabel="ตัวชี้วัดคณะ"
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
                <span>แนวโน้มผลการดำเนินงานระดับคณะข้ามปี</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                แสดงค่าเป้าหมายและผลจริงเฉพาะของคณะนี้ (เว้นว่างเมื่อไม่มีข้อมูล)
              </p>
            </div>
            <select
              aria-label="เลือกตัวชี้วัดระดับคณะสำหรับกราฟแนวโน้ม"
              value={activeTrendIndicatorId}
              onChange={(e) => setSelectedTrendIndicatorId(e.target.value)}
              className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {facultyIndicators.length === 0 ? (
                <option value="">ไม่มีตัวชี้วัดระดับคณะ</option>
              ) : (
                facultyIndicators.map((ind) => (
                  <option key={ind.indicatorId} value={ind.indicatorId}>
                    {ind.indicatorCode} · {ind.indicatorName} ({ind.unit})
                  </option>
                ))
              )}
            </select>
          </div>

          {facultyTrend && facultyTrend.definitionChangeWarnings.length > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{facultyTrend.definitionChangeWarnings[0]}</span>
            </div>
          )}

          <div className="mt-4">
            <MultiYearTrendLineChart
              data={(facultyTrend?.points ?? []).map((p) => ({
                yearLabel: `พ.ศ. ${p.academicYearBE}`,
                actual: p.actualNumeric,
                target: p.targetNumeric,
              }))}
              unit={facultyTrend?.indicator?.unit ?? ''}
              height={240}
            />
          </div>
        </section>
      </div>

      {/* Faculty Indicator Performance Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ตารางตัวชี้วัดระดับคณะ ({dashboard.faculty?.facultyNameTH})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              คลิกที่รายการตัวชี้วัดเพื่อดูรายละเอียด แนวโน้ม และเอกสารหลักฐาน
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportFacultyTable}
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
              title="ไม่พบข้อมูลตัวชี้วัดระดับคณะตามตัวกรองที่เลือก"
              description="ลองเปลี่ยนตัวกรองหรือปีการศึกษาเพื่อดูข้อมูลตัวชี้วัดระดับคณะ"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">ตัวชี้วัด</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    เป้าหมายคณะ
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ผลจริงคณะ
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
                      ไฟล์
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Curricula within Faculty Performance & Drill-down */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ผลการดำเนินงานหลักสูตรภายใต้คณะ ({dashboard.curriculumRows.length}{' '}
              หลักสูตร)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              แสดงผลจริงเทียบกับค่าเป้าหมายเฉพาะของแต่ละหลักสูตร (Curriculum Level) — คลิกเพื่อเจาะลึกรายหลักสูตร
            </p>
          </div>
          <select
            aria-label="เลือกตัวชี้วัดระดับหลักสูตรเพื่อเปรียบเทียบภายในคณะ"
            value={dashboard.selectedCurriculumIndicator?.indicatorId ?? ''}
            onChange={(e) => setSelectedCurIndId(e.target.value)}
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

        {dashboard.selectedCurriculumIndicator &&
          dashboard.curriculumRows.length > 0 && (
            <div className="mt-4">
              <TargetActualBarChart
                unit={dashboard.selectedCurriculumIndicator.unit}
                data={dashboard.curriculumRows.map((c) => ({
                  name: c.curriculumCode,
                  fullName: c.curriculumName,
                  target: c.selectedIndicatorTargetNumeric,
                  actual: c.selectedIndicatorActualNumeric,
                  status: c.selectedIndicatorStatus ?? undefined,
                }))}
                emptyLabel="ยังไม่มีข้อมูลเชิงตัวเลขสำหรับตัวชี้วัดระดับหลักสูตรที่เลือก"
              />
            </div>
          )}

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">หลักสูตร</th>
                <th className="px-3.5 py-2.5 font-semibold">ระดับ / ประเภท</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  เป้าหมายหลักสูตร
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ผลจริงหลักสูตร
                </th>
                <th className="px-3.5 py-2.5 font-semibold">สถานะ (ตัวชี้วัดที่เลือก)</th>
                <th className="px-3.5 py-2.5 font-semibold text-center">
                  บรรลุ / ไม่บรรลุ / รอผล
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  หลักฐาน
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  Drill-down
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {dashboard.curriculumRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    ยังไม่มีหลักสูตรในคณะนี้สำหรับปีการศึกษา{' '}
                    {dashboard.academicYearBE}
                  </td>
                </tr>
              ) : (
                dashboard.curriculumRows.map((cur) => (
                  <tr key={cur.curriculumId} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">
                        {cur.curriculumName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {cur.curriculumCode}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {cur.degreeLevel} · {cur.programType}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {cur.selectedIndicatorTargetDisplay}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {cur.selectedIndicatorActualDisplay}
                    </td>
                    <td className="px-3.5 py-3">
                      {cur.selectedIndicatorStatus ? (
                        <AnalyticsStatusBadge
                          status={cur.selectedIndicatorStatus}
                          compact
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-center tabular-nums">
                      <span className="font-semibold text-emerald-700">
                        {cur.achievedCount}
                      </span>{' '}
                      /{' '}
                      <span className="font-semibold text-rose-700">
                        {cur.notAchievedCount}
                      </span>{' '}
                      /{' '}
                      <span className="text-amber-700">{cur.pendingCount}</span>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {cur.verifiedEvidenceCount}/{cur.evidenceCount}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onDrilldownCurriculum(
                            cur.curriculumId,
                            cur.curriculumName
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <span>ระดับหลักสูตร</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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
