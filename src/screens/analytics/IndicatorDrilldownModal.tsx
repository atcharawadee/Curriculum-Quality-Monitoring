import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  Eye,
  FileText,
  Info,
  TrendingUp,
  X,
} from 'lucide-react';
import { getPerformanceTrend } from '../../lib/analyticsService';
import { downloadAuthenticatedEvidenceVersion } from '../../lib/evidenceService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import {
  EVIDENCE_COMPLETENESS_LABELS_TH,
  EVIDENCE_REQUIREMENT_LABELS_TH,
  type EvidenceDocumentDoc,
} from '../../types/evidence';
import {
  EVALUATION_DIRECTION_OPTIONS,
  ORG_LEVEL_LABELS_TH,
} from '../../types/indicatorTarget';
import { RECORD_STATUS_LABELS_TH } from '../../types/performance';
import type {
  AnalyticsDataset,
  PerformanceSummaryRow,
} from '../../types/analytics';
import { EvidenceDetailModal } from '../evidence/EvidenceDetailModal';
import { EvidenceStatusBadge } from '../evidence/EvidenceBadges';
import {
  AnalyticsStatusBadge,
  MultiYearTrendLineChart,
} from './AnalyticsCharts';

export interface IndicatorDrilldownModalProps {
  row: PerformanceSummaryRow;
  dataset: AnalyticsDataset;
  currentUser: UserProfile;
  isAdmin: boolean;
  trendYearIds?: string[];
  onClose: () => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
  onDatasetRefresh: () => Promise<void>;
}

export function IndicatorDrilldownModal({
  row,
  dataset,
  currentUser,
  isAdmin,
  trendYearIds,
  onClose,
  onNavigateToSection,
  onDatasetRefresh,
}: IndicatorDrilldownModalProps) {
  const [selectedEvidenceDoc, setSelectedEvidenceDoc] =
    useState<EvidenceDocumentDoc | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const trend = useMemo(
    () =>
      getPerformanceTrend(dataset, {
        indicatorId: row.indicator.indicatorId,
        level: row.level,
        facultyId: row.facultyId,
        curriculumId: row.curriculumId,
        yearIds: trendYearIds,
      }),
    [dataset, row, trendYearIds]
  );

  const directionInfo = EVALUATION_DIRECTION_OPTIONS.find(
    (d) => d.value === row.indicator.direction
  );

  const yearDoc = dataset.academicYears.find(
    (y) => y.academicYearId === row.academicYearId
  );

  const handleQuickDownload = async (ev: EvidenceDocumentDoc) => {
    setDownloadError(null);
    setDownloadingId(ev.evidenceId);
    try {
      await downloadAuthenticatedEvidenceVersion(
        currentUser,
        ev.evidenceId,
        ev.currentVersionId,
        ev.currentVersionNumber,
        ev.currentFileName
      );
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์เอกสารได้'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`รายละเอียดตัวชี้วัด ${row.indicator.indicatorCode}`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-mono font-semibold text-blue-800">
                  {row.indicator.indicatorCode}
                </span>
                <span>·</span>
                <span>{ORG_LEVEL_LABELS_TH[row.level]}</span>
                <span>·</span>
                <span className="tabular-nums">ปีการศึกษา {row.academicYearBE}</span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {row.indicator.indicatorName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                ขอบเขตข้อมูล:{' '}
                <span className="font-semibold text-slate-800">
                  {row.level === 'UNIVERSITY'
                    ? 'ระดับมหาวิทยาลัย'
                    : row.level === 'FACULTY'
                      ? `${row.facultyCode} · ${row.facultyName}`
                      : `${row.curriculumCode} · ${row.curriculumName} (${row.facultyName})`}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างรายละเอียด"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Key Metric Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <p className="text-xs font-medium text-slate-500">ค่าเป้าหมาย (Target)</p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {row.targetDisplay}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  เป้าหมายเฉพาะระดับนี้เท่านั้น
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <p className="text-xs font-medium text-slate-500">
                  ผลการดำเนินงานจริง (Actual)
                </p>
                <p className="mt-1 text-lg font-bold text-blue-900 tabular-nums">
                  {row.actualDisplay}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {row.performanceRecord
                    ? RECORD_STATUS_LABELS_TH[row.performanceRecord.recordStatus]
                    : 'ยังไม่มีการบันทึกผลจริง'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <p className="text-xs font-medium text-slate-500">
                  ส่วนต่างเป้าหมาย (Performance Gap)
                </p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    row.gap.isFavorable === true
                      ? 'text-emerald-700'
                      : row.gap.isFavorable === false
                        ? 'text-rose-700'
                        : 'text-slate-600'
                  }`}
                >
                  {row.gap.displayText}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {row.gap.explanationTh}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <p className="text-xs font-medium text-slate-500">ผลการประเมิน</p>
                <div className="mt-1.5">
                  <AnalyticsStatusBadge status={row.evaluationStatus} />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {directionInfo?.shortTh ?? row.indicator.direction}
                </p>
              </div>
            </div>

            {/* Indicator Metadata & Calculation Rules */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Info aria-hidden="true" className="h-4 w-4 text-blue-700" />
                <span>คำอธิบาย วิธีคำนวณ และเกณฑ์การประเมิน (Module 4)</span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-slate-500">หมวดหมู่ตัวชี้วัด</dt>
                  <dd className="mt-0.5 text-slate-800">{row.indicator.category}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">หน่วยนับ / ประเภทข้อมูล</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {row.unitName} ({row.indicator.dataType})
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">วิธีการคำนวณ / สูตร</dt>
                  <dd className="mt-0.5 font-mono text-slate-800">
                    {row.indicator.calculationMethod}
                    {row.indicator.formula ? ` · ${row.indicator.formula}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">เกณฑ์ตัดสินความสำเร็จ</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {directionInfo?.ruleTh ?? row.indicator.direction}
                  </dd>
                </div>
                {row.indicator.description && (
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-slate-500">รายละเอียดตัวชี้วัด</dt>
                    <dd className="mt-0.5 leading-relaxed text-slate-700">
                      {row.indicator.description}
                    </dd>
                  </div>
                )}
                {row.performanceRecord?.details && (
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-slate-500">
                      รายละเอียดผลการดำเนินงานที่บันทึก (Module 5)
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-slate-700">
                      {row.performanceRecord.details}
                    </dd>
                  </div>
                )}
                {row.performanceRecord && (
                  <div className="sm:col-span-2 text-[11px] text-slate-500">
                    อัปเดตล่าสุดโดย {row.performanceRecord.updatedByEmail} เมื่อ{' '}
                    {formatThaiDateTime(row.performanceRecord.updatedAt)} · แหล่งข้อมูล:{' '}
                    {row.performanceRecord.source}
                  </div>
                )}
              </dl>
            </div>

            {/* Historical Multi-Year Trend */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <TrendingUp aria-hidden="true" className="h-4 w-4 text-blue-700" />
                  <span>แนวโน้มย้อนหลังหลายปีการศึกษา ({trend.entityLabel})</span>
                </div>
                <span className="text-xs text-slate-500">
                  หน่วยนับ: {row.unitName}
                </span>
              </div>

              {trend.definitionChangeWarnings.length > 0 && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    />
                    <ul className="space-y-1">
                      {trend.definitionChangeWarnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="mt-3">
                <MultiYearTrendLineChart
                  data={trend.points.map((p) => ({
                    yearLabel: `พ.ศ. ${p.academicYearBE}`,
                    actual: p.actualNumeric,
                    target: p.targetNumeric,
                  }))}
                  unit={row.unitName}
                  height={240}
                />
              </div>

              {/* Accessible Companion Trend Table */}
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 font-semibold">ปีการศึกษา</th>
                      <th className="px-3 py-2 font-semibold">ค่าเป้าหมาย</th>
                      <th className="px-3 py-2 font-semibold">ผลดำเนินงานจริง</th>
                      <th className="px-3 py-2 font-semibold">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {trend.points.map((pt) => (
                      <tr key={pt.academicYearId}>
                        <td className="px-3 py-2 font-medium tabular-nums">
                          พ.ศ. {pt.academicYearBE}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-700">
                          {pt.targetDisplay}
                        </td>
                        <td className="px-3 py-2 font-semibold tabular-nums text-slate-900">
                          {pt.actualDisplay}
                        </td>
                        <td className="px-3 py-2">
                          <AnalyticsStatusBadge status={pt.evaluationStatus} compact />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Linked Evidence Documents (Module 6) */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileText aria-hidden="true" className="h-4 w-4 text-teal-700" />
                  <span>
                    เอกสารและหลักฐานประกอบที่เชื่อมโยง ({row.linkedEvidenceDocs.length} รายการ)
                  </span>
                </div>
                <span className="text-xs text-slate-600">
                  นโยบาย: {EVIDENCE_REQUIREMENT_LABELS_TH[row.evidenceRequirement]} ·{' '}
                  <strong className="text-slate-800">
                    {EVIDENCE_COMPLETENESS_LABELS_TH[row.evidenceCompleteness]}
                  </strong>
                </span>
              </div>

              {downloadError && (
                <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {downloadError}
                </div>
              )}

              {row.linkedEvidenceDocs.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
                  ยังไม่มีเอกสารหลักฐานที่เชื่อมโยงกับผลการดำเนินงานรายการนี้
                  (ระบบไม่นำเอกสารที่ยังไม่เชื่อมโยงมานับรวมเป็นหลักฐานของตัวชี้วัด)
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {row.linkedEvidenceDocs.map((ev) => (
                    <li
                      key={ev.evidenceId}
                      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-blue-800">
                            {ev.evidenceCode}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {ev.documentName}
                          </span>
                          <EvidenceStatusBadge status={ev.status} />
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          ไฟล์ปัจจุบัน: {ev.currentFileName} (v{ev.currentVersionNumber}) · วันที่เอกสาร:{' '}
                          {ev.documentDate || '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedEvidenceDoc(ev)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>ดูรายละเอียด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickDownload(ev)}
                          disabled={downloadingId === ev.evidenceId}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>ดาวน์โหลด</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Footer Read-Only Notice & Cross-Module Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3">
            <p className="text-xs text-slate-500">
              โหมดวิเคราะห์ข้อมูล (Read-Only): หากต้องการแก้ไขผลการดำเนินงานหรือแนบหลักฐาน กรุณาไปยังโมดูลต้นทาง
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToSection('performance-recording');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <span>เปิดหน้าบันทึกผล (Module 5)</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToSection('evidence-management');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <span>เปิดคลังหลักฐาน (Module 6)</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Nested Evidence Detail Modal for Direct Evidence Drill-down */}
      {selectedEvidenceDoc && (
        <EvidenceDetailModal
          evidenceDoc={selectedEvidenceDoc}
          categories={dataset.evidenceCategories}
          indicators={dataset.indicators}
          faculties={dataset.facultyYearRecords.filter(
            (f) => f.academicYearId === selectedEvidenceDoc.academicYearId
          )}
          curricula={dataset.curriculumYearRecords.filter(
            (c) => c.academicYearId === selectedEvidenceDoc.academicYearId
          )}
          performanceRecords={dataset.performanceRecords.filter(
            (r) => r.academicYearId === selectedEvidenceDoc.academicYearId
          )}
          indicatorLinks={dataset.evidenceIndicatorLinks}
          performanceLinks={dataset.evidencePerformanceLinks}
          systemConfig={dataset.evidenceSystemConfig}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isYearClosed={yearDoc?.status === 'Closed'}
          onClose={() => setSelectedEvidenceDoc(null)}
          onUpdated={async () => {
            await onDatasetRefresh();
          }}
        />
      )}
    </>
  );
}
