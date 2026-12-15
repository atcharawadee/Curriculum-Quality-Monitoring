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
  getPerformanceTrend,
  getUniversityDashboard,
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

export interface UniversityAnalyticsDashboardProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onFiltersChange: (next: AnalyticsFilterState) => void;
  onDrilldownFaculty: (facultyId: string, facultyName: string) => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
}

export function UniversityAnalyticsDashboard({
  currentUser,
  userScope,
  filters,
  onFiltersChange,
  onDrilldownFaculty,
  onNavigateToSection,
}: UniversityAnalyticsDashboardProps) {
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedTrendIndicatorId, setSelectedTrendIndicatorId] =
    useState<string>('');
  const [selectedFacultyComparisonIndId, setSelectedFacultyComparisonIndId] =
    useState<string>('');
  const [barOrientation, setBarOrientation] = useState<'vertical' | 'horizontal'>(
    'vertical'
  );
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
        if (!filters.academicYearId && data.academicYears.length > 0) {
          onFiltersChange({
            ...filters,
            academicYearId: data.academicYears[0].academicYearId,
          });
        }
      } catch (err) {
        setErrorMsg(
          extractErrorMessageTh(
            err,
            'ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับมหาวิทยาลัยจาก Firestore ได้'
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

  const dashboard = useMemo(() => {
    if (!dataset) return null;
    return getUniversityDashboard(
      dataset,
      filters,
      selectedFacultyComparisonIndId || undefined
    );
  }, [dataset, filters, selectedFacultyComparisonIndId]);

  const universityIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indicators
      .filter(
        (i) => i.status === 'active' && i.applicableLevels.includes('UNIVERSITY')
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dataset]);

  const facultyIndicators = useMemo(() => {
    if (!dataset) return [];
    return dataset.indicators
      .filter(
        (i) => i.status === 'active' && i.applicableLevels.includes('FACULTY')
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [dataset]);

  const activeTrendIndicatorId =
    selectedTrendIndicatorId ||
    (filters.indicatorId !== 'ALL' &&
    universityIndicators.some((i) => i.indicatorId === filters.indicatorId)
      ? filters.indicatorId
      : universityIndicators[0]?.indicatorId || '');

  const universityTrend = useMemo(() => {
    if (!dataset || !activeTrendIndicatorId) return null;
    return getPerformanceTrend(dataset, {
      indicatorId: activeTrendIndicatorId,
      level: 'UNIVERSITY',
      yearIds: filters.trendYearIds,
      reportingPeriodId: filters.reportingPeriodId,
    });
  }, [dataset, activeTrendIndicatorId, filters.trendYearIds, filters.reportingPeriodId]);

  const handleExportUniversityTable = () => {
    if (!dashboard) return;
    const rows = dashboard.summary.rows.map((r) => ({
      ปีการศึกษา: r.academicYearBE,
      ระดับ: 'ระดับมหาวิทยาลัย',
      รหัสตัวชี้วัด: r.indicator.indicatorCode,
      ชื่อตัวชี้วัด: r.indicator.indicatorName,
      หมวดหมู่: r.indicator.category,
      ค่าเป้าหมาย: r.targetDisplay,
      ผลการดำเนินงานจริง: r.actualDisplay,
      หน่วยนับ: r.unitName,
      ส่วนต่างเป้าหมาย: r.gap.displayText,
      สถานะผลดำเนินงาน: ANALYTICS_STATUS_SHORT_TH[r.evaluationStatus],
      สถานะหลักฐาน: EVIDENCE_COMPLETENESS_LABELS_TH[r.evidenceCompleteness],
      จำนวนหลักฐาน: r.linkedEvidenceDocs.length,
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `University_Analytics_${dashboard.academicYearBE}.xlsx`,
      'UniversityPerformance'
    );
  };

  if (loading) {
    return (
      <LoadingState label="กำลังโหลดข้อมูลแดชบอร์ดระดับมหาวิทยาลัยจากฐานข้อมูล Firestore..." />
    );
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดข้อมูลแดชบอร์ดระดับมหาวิทยาลัยได้"
        description={errorMsg}
        onRetry={() => void fetchDataset(true)}
      />
    );
  }

  if (!dataset || dataset.academicYears.length === 0 || !dashboard) {
    return (
      <EmptyState
        title="ยังไม่มีข้อมูลปีการศึกษาในระบบฐานข้อมูล"
        description="กรุณาสร้างปีการศึกษา (Module 3) ตัวชี้วัด/เป้าหมาย (Module 4) และบันทึกผลการดำเนินงาน (Module 5) เพื่อแสดงแดชบอร์ดวิเคราะห์ผล"
        actionLabel={
          userScope.role === 'admin' ? 'ไปที่การจัดการปีการศึกษา' : undefined
        }
        onAction={
          userScope.role === 'admin'
            ? () => onNavigateToSection('master-years')
            : undefined
        }
      />
    );
  }

  const { counts } = dashboard.summary;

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
        contextLevel="UNIVERSITY"
        hideCurriculumMultiSelect
      />

      {/* Analytical Integrity Notice (Strict Level Isolation, Zero Overall Score) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-blue-700" />
          <span>
            <strong>หลักการประเมินระดับมหาวิทยาลัย:</strong> แสดงเฉพาะตัวชี้วัดและค่าเป้าหมายระดับมหาวิทยาลัย (University Level) แยกอิสระ ไม่นำผลระดับคณะมาบวกรวมอัตโนมัติ และไม่สร้างคะแนนรวมคุณภาพ
          </span>
        </div>
        <span className="font-semibold tabular-nums">
          ปีการศึกษา {dashboard.academicYearBE} · สถานะปี:{' '}
          {dashboard.yearStatus ?? '—'}
        </span>
      </div>

      {/* Executive KPI Cards */}
      <section aria-label="สรุปตัวเลขสำคัญระดับมหาวิทยาลัย">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>โครงสร้างวิชาการ (ปี {dashboard.academicYearBE})</span>
              <Building2 aria-hidden="true" className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 flex items-baseline gap-4">
              <div>
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {dashboard.totalFaculties}
                </span>
                <span className="ml-1 text-xs text-slate-500">คณะ</span>
              </div>
              <div className="h-5 w-px bg-slate-200" />
              <div>
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {dashboard.totalCurricula}
                </span>
                <span className="ml-1 text-xs text-slate-500">หลักสูตร</span>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              ผลงานวิชาการไม่นับซ้ำ:{' '}
              <span className="font-semibold text-slate-800 tabular-nums">
                {dashboard.totalDistinctPublications}
              </span>{' '}
              รายการ
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ตัวชี้วัดระดับมหาวิทยาลัย (บันทึกผลแล้ว)</span>
              <BarChart3 aria-hidden="true" className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {counts.recordedActualCount}
              </span>
              <span className="text-sm text-slate-500 tabular-nums">
                / {counts.totalApplicable} ตัวชี้วัด
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              ความครบถ้วนการบันทึก:{' '}
              <strong>
                {counts.completenessRatePct !== null
                  ? `${counts.completenessRatePct}%`
                  : 'ไม่มีข้อมูล'}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ผลบรรลุเป้าหมาย (เฉพาะที่มีเป้าและผลจริง)</span>
              <FileCheck2 aria-hidden="true" className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-emerald-700 tabular-nums">
                {counts.achievedCount}
              </span>
              <span className="text-xs font-medium text-emerald-800">บรรลุ</span>
              <span className="text-slate-300">|</span>
              <span className="text-2xl font-bold text-rose-700 tabular-nums">
                {counts.notAchievedCount}
              </span>
              <span className="text-xs font-medium text-rose-800">ไม่บรรลุ</span>
            </div>
            <p className="mt-2 text-xs text-slate-500 tabular-nums">
              รอผล (Pending): {counts.pendingCount} · ยังไม่ตั้งเป้า:{' '}
              {counts.targetNotSetCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>เอกสารหลักฐานประกอบ (Module 6)</span>
              <FolderOpen aria-hidden="true" className="h-4 w-4 text-teal-700" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {dashboard.totalActiveEvidenceDocs}
              </span>
              <span className="text-xs text-slate-500">เอกสารใช้งานอยู่</span>
            </div>
            <p className="mt-2 text-xs text-teal-800 tabular-nums">
              ตรวจสอบแล้ว (Verified/Archived):{' '}
              <strong>{dashboard.verifiedEvidenceDocs}</strong> รายการ
            </p>
          </div>
        </div>
      </section>

      {/* Row 2: Achievement Status Donut + Multi-Year University Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-sm font-bold text-slate-900">
            สัดส่วนสถานะตัวชี้วัดระดับมหาวิทยาลัย
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            แยกชัดเจนระหว่าง บรรลุ ไม่บรรลุ รอข้อมูล (Pending) และยังไม่กำหนดเป้าหมาย
          </p>
          <div className="mt-4">
            <StatusDonutChart
              centerLabel="ตัวชี้วัดรวม"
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
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <TrendingUp aria-hidden="true" className="h-4 w-4 text-blue-700" />
                <span>แนวโน้มผลการดำเนินงานระดับมหาวิทยาลัยข้ามปี</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                เปรียบเทียบตัวชี้วัดเดียวกันข้ามปีการศึกษา (ปีที่ไม่มีข้อมูลจะเว้นว่าง ไม่แทนด้วย 0)
              </p>
            </div>
            <select
              aria-label="เลือกตัวชี้วัดระดับมหาวิทยาลัยสำหรับกราฟแนวโน้ม"
              value={activeTrendIndicatorId}
              onChange={(e) => setSelectedTrendIndicatorId(e.target.value)}
              className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {universityIndicators.length === 0 ? (
                <option value="">ไม่มีตัวชี้วัดระดับมหาวิทยาลัย</option>
              ) : (
                universityIndicators.map((ind) => (
                  <option key={ind.indicatorId} value={ind.indicatorId}>
                    {ind.indicatorCode} · {ind.indicatorName} ({ind.unit})
                  </option>
                ))
              )}
            </select>
          </div>

          {universityTrend && universityTrend.definitionChangeWarnings.length > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{universityTrend.definitionChangeWarnings[0]}</span>
            </div>
          )}

          <div className="mt-4">
            <MultiYearTrendLineChart
              data={(universityTrend?.points ?? []).map((p) => ({
                yearLabel: `พ.ศ. ${p.academicYearBE}`,
                actual: p.actualNumeric,
                target: p.targetNumeric,
              }))}
              unit={universityTrend?.indicator?.unit ?? ''}
              height={240}
            />
          </div>
        </section>
      </div>

      {/* Row 3: University-Level Indicator Performance Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              ตารางผลการดำเนินงานตัวชี้วัดระดับมหาวิทยาลัย (ปีการศึกษา{' '}
              {dashboard.academicYearBE})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              คลิกที่แถวตัวชี้วัดเพื่อเปิดดูรายละเอียด สูตรคำนวณ แนวโน้มย้อนหลัง และเอกสารหลักฐานที่เชื่อมโยง
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportUniversityTable}
            disabled={dashboard.summary.rows.length === 0}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            <span>ส่งออก Excel</span>
          </button>
        </div>

        {dashboard.summary.rows.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="ไม่พบรายการตัวชี้วัดระดับมหาวิทยาลัยตามตัวกรองที่เลือก"
              description="ลองเปลี่ยนปีการศึกษาหรือล้างตัวกรองสถานะ เพื่อดูตัวชี้วัดระดับมหาวิทยาลัยทั้งหมด"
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
                    ค่าเป้าหมาย
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ผลดำเนินงานจริง
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ส่วนต่าง (Gap)
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">สถานะประเมิน</th>
                  <th className="px-3.5 py-2.5 font-semibold">หลักฐานประกอบ</th>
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
                    <td className="px-3.5 py-3 text-right font-medium text-slate-700 tabular-nums">
                      {row.targetDisplay}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold text-slate-900 tabular-nums">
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

      {/* Row 4: Faculty Comparison Section (Strict Faculty-Level Own Target & Actual, Drill-down to Faculty) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              ภาพรวมและเปรียบเทียบผลการดำเนินงานรายคณะ (Faculty Level)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              เปรียบเทียบเฉพาะตัวชี้วัดระดับคณะเดียวกัน (Same Indicator &amp; Unit) โดยแยกค่าเป้าหมายของแต่ละคณะอิสระ — คลิกที่คณะเพื่อ Drill-down
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="เลือกตัวชี้วัดระดับคณะสำหรับเปรียบเทียบรายคณะ"
              value={dashboard.selectedComparisonIndicator?.indicatorId ?? ''}
              onChange={(e) => setSelectedFacultyComparisonIndId(e.target.value)}
              className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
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

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBarOrientation('vertical')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  barOrientation === 'vertical'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                แท่งแนวตั้ง
              </button>
              <button
                type="button"
                onClick={() => setBarOrientation('horizontal')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  barOrientation === 'horizontal'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                แท่งแนวนอน
              </button>
            </div>
          </div>
        </div>

        {dashboard.selectedComparisonIndicator && (
          <div className="mt-4">
            <TargetActualBarChart
              orientation={barOrientation}
              unit={dashboard.selectedComparisonIndicator.unit}
              data={dashboard.facultyOverviewRows.map((f) => ({
                name: f.facultyCode,
                fullName: f.facultyName,
                target: f.targetNumeric,
                actual: f.actualNumeric,
                status: f.evaluationStatus,
              }))}
              emptyLabel="ยังไม่มีข้อมูลเชิงตัวเลขระดับคณะสำหรับตัวชี้วัดที่เลือก"
            />
          </div>
        )}

        {/* Accessible Faculty Drill-down Table */}
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">คณะ</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  หลักสูตร
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  เป้าหมายคณะ (ตัวชี้วัดที่เลือก)
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ผลจริงคณะ
                </th>
                <th className="px-3.5 py-2.5 font-semibold">สถานะ</th>
                <th className="px-3.5 py-2.5 font-semibold text-center">
                  บรรลุ / ไม่บรรลุ / รอผล
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  หลักฐาน
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ดูรายละเอียด
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {dashboard.facultyOverviewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    ยังไม่มีข้อมูลคณะในปีการศึกษา {dashboard.academicYearBE}
                  </td>
                </tr>
              ) : (
                dashboard.facultyOverviewRows.map((fac) => (
                  <tr
                    key={fac.facultyId}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">
                        {fac.facultyName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {fac.facultyCode}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3 w-3 text-slate-400" />
                        {fac.curriculumCount}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {fac.targetDisplay}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {fac.actualDisplay}
                    </td>
                    <td className="px-3.5 py-3">
                      <AnalyticsStatusBadge
                        status={fac.evaluationStatus}
                        compact
                      />
                    </td>
                    <td className="px-3.5 py-3 text-center tabular-nums">
                      <span className="font-semibold text-emerald-700">
                        {fac.achievedIndicatorsCount}
                      </span>{' '}
                      /{' '}
                      <span className="font-semibold text-rose-700">
                        {fac.notAchievedIndicatorsCount}
                      </span>{' '}
                      /{' '}
                      <span className="text-amber-700">
                        {fac.pendingIndicatorsCount}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                      {fac.evidenceCount}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onDrilldownFaculty(fac.facultyId, fac.facultyName)
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <span>ระดับคณะ</span>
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

      {/* Indicator Drill-down Modal */}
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
