import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Info,
  Scale,
} from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import {
  exportAnalyticsRowsToExcel,
  getDataCompleteness,
  getPerformanceSummary,
} from '../../lib/analyticsService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import {
  EVALUATION_DIRECTION_OPTIONS,
  ORG_LEVEL_LABELS_TH,
  type IndicatorOrgLevel,
} from '../../types/indicatorTarget';
import {
  ANALYTICS_STATUS_SHORT_TH,
  type AnalyticsDataset,
  type AnalyticsFilterState,
  type PerformanceSummaryRow,
} from '../../types/analytics';
import { AnalyticsStatusBadge } from './AnalyticsCharts';
import { IndicatorDrilldownModal } from './IndicatorDrilldownModal';

export interface PerformanceGapAnalyticsPanelProps {
  dataset: AnalyticsDataset;
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onNavigateToSection: (section: NavigationSectionId) => void;
  onDatasetRefresh: () => Promise<void>;
}

export function PerformanceGapAnalyticsPanel({
  dataset,
  currentUser,
  userScope,
  filters,
  onNavigateToSection,
  onDatasetRefresh,
}: PerformanceGapAnalyticsPanelProps) {
  const allowedLevels: IndicatorOrgLevel[] = useMemo(() => {
    if (
      userScope.role === 'admin' ||
      userScope.role === 'universityExecutive'
    ) {
      return ['UNIVERSITY', 'FACULTY', 'CURRICULUM'];
    }
    if (userScope.role === 'facultyExecutive') {
      return ['FACULTY', 'CURRICULUM'];
    }
    return ['CURRICULUM'];
  }, [userScope.role]);

  const [selectedLevel, setSelectedLevel] = useState<IndicatorOrgLevel>(
    allowedLevels[0]
  );
  const [onlyNotAchieved, setOnlyNotAchieved] = useState(false);
  const [drilldownRow, setDrilldownRow] = useState<PerformanceSummaryRow | null>(
    null
  );

  const activeYearId =
    filters.academicYearId || dataset.academicYears[0]?.academicYearId || '';

  const completeness = useMemo(
    () => getDataCompleteness(dataset, filters, allowedLevels),
    [dataset, filters, allowedLevels]
  );

  const summary = useMemo(
    () =>
      getPerformanceSummary(dataset, {
        academicYearId: activeYearId,
        level: selectedLevel,
        filters,
      }),
    [dataset, activeYearId, selectedLevel, filters]
  );

  const displayedRows = useMemo(
    () =>
      onlyNotAchieved
        ? summary.rows.filter((r) => r.evaluationStatus === 'Not Achieved')
        : summary.rows,
    [summary.rows, onlyNotAchieved]
  );

  const handleExportGapTable = () => {
    const rows = displayedRows.map((r) => ({
      ปีการศึกษา: r.academicYearBE,
      ระดับ: ORG_LEVEL_LABELS_TH[r.level],
      หน่วยงาน:
        r.level === 'UNIVERSITY'
          ? 'ระดับมหาวิทยาลัย'
          : r.level === 'FACULTY'
            ? `${r.facultyCode} · ${r.facultyName}`
            : `${r.curriculumCode} · ${r.curriculumName} (${r.facultyName})`,
      รหัสตัวชี้วัด: r.indicator.indicatorCode,
      ชื่อตัวชี้วัด: r.indicator.indicatorName,
      ทิศทางการประเมิน: r.indicator.direction,
      ค่าเป้าหมาย: r.targetDisplay,
      ผลดำเนินงานจริง: r.actualDisplay,
      หน่วยนับ: r.unitName,
      ส่วนต่างเป้าหมาย_Gap: r.gap.displayText,
      ความหมายส่วนต่าง: r.gap.explanationTh,
      สถานะ: ANALYTICS_STATUS_SHORT_TH[r.evaluationStatus],
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Performance_Gap_${selectedLevel}_${activeYearId}.xlsx`,
      'PerformanceGap'
    );
  };

  return (
    <div className="space-y-6">
      {/* Direction-Aware Gap Formula Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <div className="space-y-1">
          <p className="font-semibold">
            หลักการคำนวณส่วนต่างเป้าหมาย (Performance Gap Analysis) ตามทิศทางตัวชี้วัด:
          </p>
          <p>
            • <strong>HIGHER_IS_BETTER</strong>: Gap = Actual − Target (ค่าบวก/0 = บรรลุ) ·{' '}
            <strong>LOWER_IS_BETTER</strong>: Gap = Target − Actual (ค่าบวก/0 = ดีกว่าเพดาน) ·{' '}
            <strong>EXACT_MATCH</strong>: บรรลุเมื่อ Actual = Target เท่านั้น — ห้ามนำส่วนต่างข้ามหน่วยนับมาบวกรวมกัน
          </p>
        </div>
      </div>

      {/* Section A: Data Completeness Matrix by Level */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ClipboardCheck className="h-4 w-4 text-teal-700" />
              <span>
                ความครบถ้วนของข้อมูลผลการดำเนินงาน เป้าหมาย และหลักฐานบังคับ (Data Completeness)
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              แยกตรวจสอบความครบถ้วนในแต่ละระดับองค์กรตามสิทธิ์การเข้าถึง (ไม่แทนข้อมูลว่างด้วย 0)
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">ระดับองค์กร</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  รายการที่ต้องรายงาน
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  กำหนดเป้าหมายแล้ว
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ยังไม่กำหนดเป้าหมาย
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  บันทึกผลจริงแล้ว
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ยังไม่มีผลจริง
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  ขาดหลักฐานบังคับ
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-right">
                  % ครบถ้วนผลจริง
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {completeness.byLevel.map((row) => (
                <tr key={row.level} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                    {row.levelLabelTh}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {row.totalApplicableSlots}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-emerald-700">
                    {row.withTarget}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                    {row.missingTarget}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-blue-800">
                    {row.withActual}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-amber-700">
                    {row.missingActual}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-semibold tabular-nums ${
                      row.missingRequiredEvidence > 0
                        ? 'text-rose-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {row.missingRequiredEvidence}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-slate-900">
                    {row.actualCompletenessPct !== null
                      ? `${row.actualCompletenessPct}%`
                      : 'ไม่มีข้อมูล'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section B: Detailed Performance Gap Analysis Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Scale className="h-4 w-4 text-blue-700" />
              <span>ตารางวิเคราะห์ส่วนต่างเป้าหมายรายตัวชี้วัด (Performance Gap)</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              คลิกที่แถวเพื่อดูรายละเอียดตัวชี้วัด แนวโน้ม และหลักฐานประกอบ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Level Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              {allowedLevels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    selectedLevel === lvl
                      ? 'bg-white text-blue-800 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {lvl === 'UNIVERSITY'
                    ? 'มหาวิทยาลัย'
                    : lvl === 'FACULTY'
                      ? 'คณะ'
                      : 'หลักสูตร'}
                </button>
              ))}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyNotAchieved}
                onChange={(e) => setOnlyNotAchieved(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-rose-600"
              />
              <span>เฉพาะที่ไม่บรรลุเป้าหมาย</span>
            </label>

            <button
              type="button"
              onClick={handleExportGapTable}
              disabled={displayedRows.length === 0}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออก Excel</span>
            </button>
          </div>
        </div>

        {displayedRows.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title={
                onlyNotAchieved
                  ? 'ไม่พบตัวชี้วัดที่ไม่บรรลุเป้าหมายในระดับนี้'
                  : 'ไม่พบรายการข้อมูลในระดับและตัวกรองที่เลือก'
              }
              description="ลองเปลี่ยนระดับองค์กรหรือยกเลิกตัวกรองเพื่อดูรายการทั้งหมด"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  {selectedLevel !== 'UNIVERSITY' && (
                    <th className="px-3.5 py-2.5 font-semibold">หน่วยงาน</th>
                  )}
                  <th className="px-3.5 py-2.5 font-semibold">ตัวชี้วัด / เกณฑ์</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    เป้าหมาย
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ผลจริง
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ส่วนต่าง (Gap)
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">การแปลผล</th>
                  <th className="px-3.5 py-2.5 font-semibold">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {displayedRows.map((row) => {
                  const dirMeta = EVALUATION_DIRECTION_OPTIONS.find(
                    (d) => d.value === row.indicator.direction
                  );
                  return (
                    <tr
                      key={row.rowKey}
                      onClick={() => setDrilldownRow(row)}
                      className="cursor-pointer transition-colors hover:bg-blue-50/50"
                    >
                      {selectedLevel !== 'UNIVERSITY' && (
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {row.level === 'FACULTY'
                              ? `${row.facultyCode} · ${row.facultyName}`
                              : `${row.curriculumCode} · ${row.curriculumName}`}
                          </div>
                          {row.level === 'CURRICULUM' && (
                            <div className="text-[11px] text-slate-500">
                              คณะ: {row.facultyName}
                            </div>
                          )}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5">
                        <div className="font-mono text-[11px] font-semibold text-blue-800">
                          {row.indicator.indicatorCode}
                        </div>
                        <div className="font-medium text-slate-900">
                          {row.indicator.indicatorName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {dirMeta?.shortTh ?? row.indicator.direction} · หน่วย:{' '}
                          {row.unitName}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {row.targetDisplay}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-slate-900">
                        {row.actualDisplay}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-bold tabular-nums ${
                          row.gap.isFavorable === true
                            ? 'text-emerald-700'
                            : row.gap.isFavorable === false
                              ? 'text-rose-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.gap.displayText}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          {row.gap.isFavorable === true && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          )}
                          <span>{row.gap.explanationTh}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <AnalyticsStatusBadge
                          status={row.evaluationStatus}
                          compact
                        />
                      </td>
                    </tr>
                  );
                })}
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
          onDatasetRefresh={onDatasetRefresh}
        />
      )}
    </div>
  );
}
