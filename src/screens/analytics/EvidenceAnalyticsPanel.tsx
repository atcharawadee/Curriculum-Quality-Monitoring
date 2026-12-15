import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Eye,
  FileWarning,
  FolderOpen,
  Link2Off,
} from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import {
  exportAnalyticsRowsToExcel,
  getEvidenceAnalytics,
} from '../../lib/analyticsService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import {
  EVIDENCE_REQUIREMENT_LABELS_TH,
  EVIDENCE_STATUS_LABELS_TH,
  type EvidenceDocumentDoc,
} from '../../types/evidence';
import { ORG_LEVEL_LABELS_TH } from '../../types/indicatorTarget';
import type {
  AnalyticsDataset,
  AnalyticsFilterState,
} from '../../types/analytics';
import { EvidenceStatusBadge } from '../evidence/EvidenceBadges';
import { EvidenceDetailModal } from '../evidence/EvidenceDetailModal';
import { StatusDonutChart } from './AnalyticsCharts';

export interface EvidenceAnalyticsPanelProps {
  dataset: AnalyticsDataset;
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onNavigateToSection: (section: NavigationSectionId) => void;
  onDatasetRefresh: () => Promise<void>;
}

export function EvidenceAnalyticsPanel({
  dataset,
  currentUser,
  userScope,
  filters,
  onNavigateToSection,
  onDatasetRefresh,
}: EvidenceAnalyticsPanelProps) {
  const analytics = useMemo(
    () => getEvidenceAnalytics(dataset, filters),
    [dataset, filters]
  );

  const [selectedDoc, setSelectedDoc] = useState<EvidenceDocumentDoc | null>(
    null
  );

  const yearDoc = dataset.academicYears.find(
    (y) => y.academicYearId === analytics.academicYearId
  );

  const handleExportEvidenceSummary = () => {
    const rows = analytics.byIndicator.map((r) => ({
      ปีการศึกษา: yearDoc?.year ?? analytics.academicYearId,
      ระดับ: ORG_LEVEL_LABELS_TH[r.level],
      รหัสตัวชี้วัด: r.indicatorCode,
      ชื่อตัวชี้วัด: r.indicatorName,
      นโยบายแนบหลักฐาน: EVIDENCE_REQUIREMENT_LABELS_TH[r.requirementPolicy],
      จำนวนผลดำเนินงาน: r.totalPerformanceRecords,
      ผลที่มีหลักฐานแนบ: r.recordsWithEvidence,
      ผลที่มีหลักฐานตรวจสอบแล้ว: r.recordsWithVerifiedEvidence,
      ผลที่ขาดหลักฐานบังคับ: r.recordsMissingRequiredEvidence,
      จำนวนเอกสารเชื่อมโยง: r.linkedActiveDocsCount,
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Evidence_Analytics_${yearDoc?.year ?? analytics.academicYearId}.xlsx`,
      'EvidenceAnalytics'
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip (Live Module 6 Data, Inactive Excluded) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เอกสารหลักฐานที่ใช้งานอยู่</span>
            <FolderOpen className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.totalActiveDocuments}{' '}
            <span className="text-xs font-normal text-slate-500">เอกสาร</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            ไม่นับรวมเอกสารถูกปิดใช้งาน (Inactive):{' '}
            {analytics.inactiveExcludedCount} รายการ
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ตรวจสอบแล้ว / รอตรวจสอบ / ส่งกลับ</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-emerald-700">
              {analytics.verifiedCount}
            </span>
            <span className="text-xs text-emerald-800">Verified</span>
            <span className="text-slate-300">|</span>
            <span className="text-lg font-bold text-amber-700">
              {analytics.submittedCount}
            </span>
            <span className="text-xs text-amber-800">Submitted</span>
            <span className="text-slate-300">|</span>
            <span className="text-lg font-bold text-rose-700">
              {analytics.returnedCount}
            </span>
            <span className="text-xs text-rose-800">Returned</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Draft: {analytics.draftCount} · Archived: {analytics.archivedCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เอกสารที่ยังไม่เชื่อมโยง (Unlinked)</span>
            <Link2Off className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-800 tabular-nums">
            {analytics.unlinkedActiveDocumentsCount}{' '}
            <span className="text-xs font-normal text-slate-500">เอกสาร</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            ไม่ถูกนับเป็นหลักฐานของผลการดำเนินงานใด ๆ
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ผลการดำเนินงานที่ขาดหลักฐานบังคับ</span>
            <FileWarning className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
            {analytics.performanceRecordsMissingRequiredEvidence}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            ผลที่มีหลักฐานแล้ว:{' '}
            <strong>{analytics.performanceRecordsWithEvidence}</strong> /{' '}
            {analytics.totalPerformanceRecords} รายการ
          </p>
        </div>
      </div>

      {/* Status Donut + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-sm font-bold text-slate-900">
            สัดส่วนสถานะเอกสารหลักฐาน (Module 6 Live)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            แยกตามขั้นตอนการตรวจสอบเอกสาร (ไม่นับเอกสาร Inactive)
          </p>
          <div className="mt-4">
            <StatusDonutChart
              centerLabel="เอกสารใช้งาน"
              centerValue={analytics.totalActiveDocuments}
              slices={[
                {
                  name: EVIDENCE_STATUS_LABELS_TH.Verified,
                  value: analytics.verifiedCount,
                  color: '#16A34A',
                },
                {
                  name: EVIDENCE_STATUS_LABELS_TH.Submitted,
                  value: analytics.submittedCount,
                  color: '#2563EB',
                },
                {
                  name: EVIDENCE_STATUS_LABELS_TH.Returned,
                  value: analytics.returnedCount,
                  color: '#DC2626',
                },
                {
                  name: EVIDENCE_STATUS_LABELS_TH.Draft,
                  value: analytics.draftCount,
                  color: '#D97706',
                },
                {
                  name: EVIDENCE_STATUS_LABELS_TH.Archived,
                  value: analytics.archivedCount,
                  color: '#64748B',
                },
              ]}
            />
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              สรุปความเชื่อมโยงหลักฐานกับผลการดำเนินงาน
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              ระบบตรวจสอบความครบถ้วนของหลักฐานเฉพาะผ่านรายการเชื่อมโยงที่ใช้งานอยู่
              (<span className="font-mono">evidence_performance_links</span>)
              และไม่นำเอกสารที่ยังไม่ได้เชื่อมโยงหรือเอกสารถูกปิดใช้งาน (Inactive) มานับรวม
            </p>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-slate-700">
                  รายการผลการดำเนินงานทั้งหมดในช่วงตัวกรอง
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {analytics.totalPerformanceRecords} รายการ
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <span className="text-emerald-900">
                  รายการที่มีหลักฐานตรวจสอบแล้ว (Verified / Archived)
                </span>
                <span className="font-bold text-emerald-800 tabular-nums">
                  {analytics.performanceRecordsWithVerifiedEvidence} รายการ
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-rose-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-700" />
                  <span>รายการที่ตัวชี้วัดบังคับหลักฐาน (Required) แต่ยังขาด</span>
                </span>
                <span className="font-bold text-rose-800 tabular-nums">
                  {analytics.performanceRecordsMissingRequiredEvidence} รายการ
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleExportEvidenceSummary}
              disabled={analytics.byIndicator.length === 0}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออกรายงาน Excel</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToSection('evidence-management')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <span>เปิดคลังหลักฐาน (Module 6)</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Per-Indicator Evidence Completeness Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          ความครบถ้วนของเอกสารหลักฐานแยกตามตัวชี้วัดและระดับองค์กร
        </h3>
        {analytics.byIndicator.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="ยังไม่มีข้อมูลความเชื่อมโยงหลักฐานตามตัวกรองที่เลือก"
              description="เมื่อบันทึกผลการดำเนินงานและแนบหลักฐานใน Module 6 ระบบจะแสดงสถิติความครบถ้วนที่นี่อัตโนมัติ"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">ตัวชี้วัด</th>
                  <th className="px-3.5 py-2.5 font-semibold">ระดับ</th>
                  <th className="px-3.5 py-2.5 font-semibold">นโยบายหลักฐาน</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ผลดำเนินงานทั้งหมด
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    มีหลักฐานแล้ว
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ขาดหลักฐานบังคับ
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">
                    ไฟล์เชื่อมโยง
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {analytics.byIndicator.map((row) => (
                  <tr key={`${row.indicatorId}_${row.level}`} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono font-semibold text-blue-800">
                        {row.indicatorCode}
                      </span>{' '}
                      <span className="font-medium text-slate-900">
                        {row.indicatorName}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {ORG_LEVEL_LABELS_TH[row.level]}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {EVIDENCE_REQUIREMENT_LABELS_TH[row.requirementPolicy]}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                      {row.totalPerformanceRecords}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                      {row.recordsWithEvidence}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-semibold tabular-nums ${
                        row.recordsMissingRequiredEvidence > 0
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {row.recordsMissingRequiredEvidence}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {row.linkedActiveDocsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active Documents Drill-Down Table */}
      {analytics.filteredDocuments.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">
            รายการเอกสารหลักฐานในปีการศึกษา ({analytics.filteredDocuments.length}{' '}
            เอกสาร) — คลิกเพื่อดูรายละเอียดและดาวน์โหลด
          </h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">รหัส / ชื่อเอกสาร</th>
                  <th className="px-3.5 py-2.5 font-semibold">ระดับ</th>
                  <th className="px-3.5 py-2.5 font-semibold">ไฟล์ปัจจุบัน</th>
                  <th className="px-3.5 py-2.5 font-semibold">สถานะ</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">เจาะลึก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {analytics.filteredDocuments.slice(0, 20).map((doc) => (
                  <tr key={doc.evidenceId} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono font-semibold text-blue-800">
                        {doc.evidenceCode}
                      </span>{' '}
                      <span className="font-medium text-slate-900">
                        {doc.documentName}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {ORG_LEVEL_LABELS_TH[doc.level]}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {doc.currentFileName} (v{doc.currentVersionNumber})
                    </td>
                    <td className="px-3.5 py-2.5">
                      <EvidenceStatusBadge status={doc.status} />
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedDoc(doc)}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>เปิดเอกสาร</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedDoc && (
        <EvidenceDetailModal
          evidenceDoc={selectedDoc}
          categories={dataset.evidenceCategories}
          indicators={dataset.indicators}
          faculties={dataset.facultyYearRecords.filter(
            (f) => f.academicYearId === selectedDoc.academicYearId
          )}
          curricula={dataset.curriculumYearRecords.filter(
            (c) => c.academicYearId === selectedDoc.academicYearId
          )}
          performanceRecords={dataset.performanceRecords.filter(
            (r) => r.academicYearId === selectedDoc.academicYearId
          )}
          indicatorLinks={dataset.evidenceIndicatorLinks}
          performanceLinks={dataset.evidencePerformanceLinks}
          systemConfig={dataset.evidenceSystemConfig}
          currentUser={currentUser}
          isAdmin={userScope.role === 'admin'}
          isYearClosed={yearDoc?.status === 'Closed'}
          onClose={() => setSelectedDoc(null)}
          onUpdated={async () => {
            await onDatasetRefresh();
          }}
        />
      )}
    </div>
  );
}
