import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Unlink,
  X,
} from 'lucide-react';
import {
  downloadAuthenticatedEvidenceVersion,
  evaluateEvidenceCompleteness,
  unlinkEvidenceFromPerformanceRecord,
} from '../../lib/evidenceService';
import { formatTargetValueDisplay } from '../../lib/formulaEngine';
import { formatThaiDateTime } from '../../lib/masterDataService';
import {
  approvePerformanceAsSubmitted,
  listPerformanceChangeLogs,
  returnPerformanceForRevision,
  submitPerformanceForReview,
} from '../../lib/performanceService';
import type { UserProfile } from '../../types/auth';
import {
  EVIDENCE_REQUIREMENT_LABELS_TH,
  type EvidenceDocumentDoc,
  type EvidencePerformanceLinkDoc,
  type EvidenceRequirementPolicy,
} from '../../types/evidence';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorDoc,
  type IndicatorTargetDoc,
} from '../../types/indicatorTarget';
import type {
  PerformanceChangeLogDoc,
  PerformanceRecordDoc,
} from '../../types/performance';
import {
  EvidenceCompletenessBadge,
  EvidenceStatusBadge,
  FileTypeIconBadge,
} from '../evidence/EvidenceBadges';
import { PerformanceEvidenceLinkerModal } from '../evidence/PerformanceEvidenceLinkerModal';
import {
  EvaluationStatusBadge,
  RecordWorkflowBadge,
} from './PerformanceBadges';

export interface PerformanceRecordDetailModalProps {
  record: PerformanceRecordDoc;
  indicator: IndicatorDoc | null;
  sameScopeTarget: IndicatorTargetDoc | null;
  entityLabel: string;
  currentUser: UserProfile;
  isAdmin: boolean;
  isYearClosed: boolean;
  evidenceDocs?: EvidenceDocumentDoc[];
  evidencePerfLinks?: EvidencePerformanceLinkDoc[];
  evidenceRequirement?: EvidenceRequirementPolicy;
  onClose: () => void;
  onWorkflowUpdated: (message: string) => Promise<void>;
}

const CHANGE_ACTION_LABELS_TH: Record<string, string> = {
  CREATE: 'บันทึกข้อมูลใหม่',
  UPDATE: 'แก้ไขผลการดำเนินงาน',
  SUBMIT_FOR_REVIEW: 'ส่งข้อมูลเพื่อตรวจสอบ',
  APPROVE_SUBMITTED: 'ยืนยันส่งข้อมูล (Submitted)',
  RETURN_FOR_REVISION: 'ส่งกลับเพื่อแก้ไข (Returned)',
  EXCEL_IMPORT: 'นำเข้าจากไฟล์ Excel',
};

export function PerformanceRecordDetailModal({
  record,
  indicator,
  sameScopeTarget,
  entityLabel,
  currentUser,
  isAdmin,
  isYearClosed,
  evidenceDocs = [],
  evidencePerfLinks = [],
  evidenceRequirement = 'OPTIONAL',
  onClose,
  onWorkflowUpdated,
}: PerformanceRecordDetailModalProps) {
  const [logs, setLogs] = useState<PerformanceChangeLogDoc[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showEvidenceLinker, setShowEvidenceLinker] = useState(false);

  const canModifyWorkflow = isAdmin && !isYearClosed;

  const activeRecordLinks = useMemo(
    () =>
      evidencePerfLinks.filter(
        (l) => l.status === 'active' && l.recordId === record.recordId
      ),
    [evidencePerfLinks, record.recordId]
  );

  const linkedEvidenceEntries = useMemo(() => {
    const docMap = new Map(evidenceDocs.map((d) => [d.evidenceId, d]));
    return activeRecordLinks
      .map((link) => {
        const doc = docMap.get(link.evidenceId);
        return doc ? { link, doc } : null;
      })
      .filter(
        (x): x is { link: EvidencePerformanceLinkDoc; doc: EvidenceDocumentDoc } =>
          x !== null
      );
  }, [activeRecordLinks, evidenceDocs]);

  const completeness = useMemo(
    () =>
      evaluateEvidenceCompleteness({
        linkedDocs: linkedEvidenceEntries.map((e) => e.doc),
        requirementPolicy: evidenceRequirement,
      }),
    [linkedEvidenceEntries, evidenceRequirement]
  );

  const handleUnlinkEvidence = async (link: EvidencePerformanceLinkDoc) => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await unlinkEvidenceFromPerformanceRecord(currentUser, link);
      await onWorkflowUpdated(
        'ยกเลิกการเชื่อมโยงเอกสารหลักฐานเรียบร้อยแล้ว (ไฟล์ต้นฉบับยังคงอยู่ในคลัง)'
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'ไม่สามารถยกเลิกการเชื่อมโยงเอกสารได้'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadLinkedDoc = async (docItem: EvidenceDocumentDoc) => {
    setActionError(null);
    try {
      await downloadAuthenticatedEvidenceVersion(
        currentUser,
        docItem.evidenceId,
        docItem.currentVersionId,
        docItem.currentVersionNumber,
        docItem.currentFileName
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'ไม่สามารถดาวน์โหลดไฟล์เอกสารได้'
      );
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    const loadLogs = async () => {
      setIsLoadingLogs(true);
      try {
        const list = await listPerformanceChangeLogs({
          recordId: record.recordId,
        });
        if (active) setLogs(list);
      } catch {
        // Non-blocking audit log fetch
      } finally {
        if (active) setIsLoadingLogs(false);
      }
    };
    void loadLogs();
    return () => {
      active = false;
    };
  }, [record.recordId, isAdmin]);

  const handleSubmitReview = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await submitPerformanceForReview(currentUser, record.recordId);
      await onWorkflowUpdated('ส่งข้อมูลเพื่อตรวจสอบ (Pending Review) เรียบร้อยแล้ว');
      onClose();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'ไม่สามารถส่งตรวจสอบได้'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApprove = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await approvePerformanceAsSubmitted(currentUser, record.recordId);
      await onWorkflowUpdated('อนุมัติและเปลี่ยนสถานะเป็น Submitted เรียบร้อยแล้ว');
      onClose();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'ไม่สามารถยืนยันข้อมูลได้'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReturnSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setActionError(null);
    try {
      await returnPerformanceForRevision(
        currentUser,
        record.recordId,
        returnReason
      );
      await onWorkflowUpdated('ส่งข้อมูลกลับเพื่อแก้ไข (Returned) เรียบร้อยแล้ว');
      onClose();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'ไม่สามารถส่งข้อมูลกลับได้'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perf-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-blue-800">
                {indicator?.indicatorCode ?? record.indicatorId}
              </span>
              <RecordWorkflowBadge status={record.recordStatus} />
              <EvaluationStatusBadge status={record.evaluationStatus} />
            </div>
            <h3
              id="perf-detail-title"
              className="mt-1 text-base font-bold text-slate-900"
            >
              {indicator?.indicatorName ?? 'รายละเอียดผลการดำเนินงาน'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {ORG_LEVEL_LABELS_TH[record.level]} · {entityLabel} · ปีการศึกษา พ.ศ.{' '}
              {record.academicYearId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Same-Scope Comparison Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">
                ค่าเป้าหมายระดับเดียวกัน (Same-Scope Target)
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {sameScopeTarget && sameScopeTarget.status === 'active'
                  ? formatTargetValueDisplay(
                      sameScopeTarget.targetValue,
                      indicator?.dataType ?? 'Number',
                      sameScopeTarget.unitName
                    )
                  : 'ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set)'}
              </p>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5">
              <p className="text-blue-800">ผลการดำเนินงานจริง (Actual Performance)</p>
              <p className="mt-1 text-lg font-bold text-blue-950 tabular-nums">
                {formatTargetValueDisplay(
                  record.actualValue,
                  indicator?.dataType ?? 'Number',
                  record.unitName
                )}
              </p>
            </div>
          </div>

          {/* Returned Reason Banner */}
          {record.recordStatus === 'Returned' && record.returnedReason && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-rose-900">
              <p className="font-bold">เหตุผลที่ถูกส่งกลับเพื่อแก้ไข (Returned Reason):</p>
              <p className="mt-1 leading-relaxed">{record.returnedReason}</p>
            </div>
          )}

          {/* Details & Note */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="font-semibold text-slate-700">รายละเอียดเพิ่มเติม</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                {record.details || '—'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="font-semibold text-slate-700">หมายเหตุ</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                {record.note || '—'}
              </p>
            </div>
          </div>

          {/* Evidence & Completeness Section (Module 6 Integration) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-blue-700" />
                  <p className="font-bold text-slate-900">
                    เอกสารหลักฐานประกอบ (Evidence &amp; Completeness)
                  </p>
                  <EvidenceCompletenessBadge
                    status={completeness.status}
                    count={completeness.activeCount}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  นโยบายตัวชี้วัด:{' '}
                  {EVIDENCE_REQUIREMENT_LABELS_TH[evidenceRequirement]} ·
                  นับเฉพาะเอกสารที่ใช้งานอยู่ ({completeness.activeCount} รายการ,
                  ตรวจสอบแล้ว {completeness.verifiedCount} รายการ)
                </p>
              </div>
              {canModifyWorkflow && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setShowEvidenceLinker(true)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>เพิ่มเอกสารหลักฐาน</span>
                </button>
              )}
            </div>

            {linkedEvidenceEntries.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-slate-500">
                ยังไม่มีเอกสารหลักฐานที่เชื่อมโยงกับรายการผลการดำเนินงานนี้
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {linkedEvidenceEntries.map(({ link, doc: evDoc }) => (
                  <div
                    key={link.linkId}
                    className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 ${
                      evDoc.status === 'Inactive' ? 'bg-slate-50 opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-blue-800">
                          {evDoc.evidenceCode}
                        </span>
                        <FileTypeIconBadge
                          extension={evDoc.currentFileExtension}
                        />
                        <span className="font-mono text-[10px] text-slate-500">
                          v{evDoc.currentVersionNumber}
                        </span>
                        <EvidenceStatusBadge status={evDoc.status} />
                        {link.isCrossLevel && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Cross-Level
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {evDoc.documentName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        ไฟล์: {evDoc.currentFileName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDownloadLinkedDoc(evDoc)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3 w-3" />
                        <span>ดาวน์โหลด</span>
                      </button>
                      {canModifyWorkflow && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => void handleUnlinkEvidence(link)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          title="ยกเลิกการเชื่อมโยง (ไม่ลบไฟล์ต้นฉบับ)"
                        >
                          <Unlink className="h-3 w-3" />
                          <span>ยกเลิก</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Metadata & Audit Provenance */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
            <p className="font-semibold text-slate-800">
              ข้อมูลผู้บันทึกและลำดับการตรวจสอบ (Workflow Provenance)
            </p>
            <dl className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">แหล่งที่มา</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-medium text-slate-900">
                  {record.source === 'EXCEL_IMPORT' && (
                    <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" />
                  )}
                  <span>
                    {record.source === 'EXCEL_IMPORT'
                      ? `Excel Import (${record.importBatchId ?? ''})`
                      : 'Manual Data Entry'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ช่วงเวลารายงาน (Reporting Period)</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {record.reportingPeriodId
                    ? `${record.reportingPeriodId} (${record.reportingPeriodType ?? ''})`
                    : 'รายปีการศึกษา (Annual)'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ผู้บันทึก / วันที่บันทึก</dt>
                <dd className="mt-0.5 text-slate-800 tabular-nums">
                  {record.createdByEmail} · {formatThaiDateTime(record.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ผู้แก้ไขล่าสุด / วันที่แก้ไข</dt>
                <dd className="mt-0.5 text-slate-800 tabular-nums">
                  {record.updatedByEmail} · {formatThaiDateTime(record.updatedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ผู้ส่งตรวจสอบ / วันที่ส่ง</dt>
                <dd className="mt-0.5 text-slate-800 tabular-nums">
                  {record.submittedByEmail
                    ? `${record.submittedByEmail} · ${formatThaiDateTime(record.submittedAt)}`
                    : 'ยังไม่ได้ส่งตรวจสอบ'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ผู้ตรวจสอบ / วันที่ตรวจสอบ</dt>
                <dd className="mt-0.5 text-slate-800 tabular-nums">
                  {record.reviewedByEmail
                    ? `${record.reviewedByEmail} · ${formatThaiDateTime(record.reviewedAt)}`
                    : 'ยังไม่ได้ตรวจสอบ'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Workflow Actions (Admin Only & Open/Reopened Year) */}
          {canModifyWorkflow && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4">
              <p className="font-bold text-slate-900">
                การดำเนินการตาม Workflow ตรวจสอบข้อมูล
              </p>

              {actionError && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(record.recordStatus === 'Draft' ||
                  record.recordStatus === 'Returned') && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleSubmitReview()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>ส่งข้อมูลเพื่อตรวจสอบ</span>
                  </button>
                )}

                {(record.recordStatus === 'PendingReview' ||
                  record.recordStatus === 'Draft') && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleApprove()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>อนุมัติ / ยืนยัน (Submitted)</span>
                  </button>
                )}

                {(record.recordStatus === 'PendingReview' ||
                  record.recordStatus === 'Submitted') && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setShowReturnForm((prev) => !prev)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ส่งกลับเพื่อแก้ไข (Return)</span>
                  </button>
                )}
              </div>

              {showReturnForm && (
                <form
                  onSubmit={(e) => void handleReturnSubmit(e)}
                  className="mt-3 space-y-2.5 rounded-lg border border-rose-200 bg-white p-3"
                >
                  <label
                    htmlFor="return-reason-input"
                    className="block font-semibold text-rose-900"
                  >
                    ระบุเหตุผลที่ส่งกลับเพื่อแก้ไข (จำเป็นต้องกรอก){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="return-reason-input"
                    required
                    minLength={3}
                    maxLength={500}
                    rows={2}
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="เช่น ตัวเลขไม่ตรงกับรายงานหลักฐานประกอบ กรุณาตรวจสอบและบันทึกใหม่"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-rose-500 focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReturnForm(false)}
                      className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      {isProcessing && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>ยืนยันส่งกลับแก้ไข</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Change History (Admin Only) */}
          {isAdmin && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 font-bold text-slate-900">
                <History className="h-4 w-4 text-slate-600" />
                <span>ประวัติการแก้ไขและการเปลี่ยนสถานะ (Audit Log)</span>
              </div>
              {isLoadingLogs ? (
                <p className="text-slate-500">กำลังโหลดประวัติ...</p>
              ) : logs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-slate-500">
                  ยังไม่มีประวัติการแก้ไขเพิ่มเติม
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {logs.map((log) => (
                    <div key={log.logId} className="px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {CHANGE_ACTION_LABELS_TH[log.action] ?? log.action}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {formatThaiDateTime(log.changedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        ผู้ดำเนินการ: {log.changedByEmail} · แหล่งที่มา:{' '}
                        {log.source}
                      </p>
                      {log.reason && (
                        <p className="mt-0.5 text-[11px] text-amber-900">
                          เหตุผล/รายละเอียด: {log.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-[11px] text-slate-500">
          <span className="font-mono">Record ID: {record.recordId}</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ปิด
          </button>
        </div>
      </div>

      {showEvidenceLinker && (
        <PerformanceEvidenceLinkerModal
          record={record}
          indicator={indicator}
          availableDocs={evidenceDocs}
          existingLinks={evidencePerfLinks}
          currentUser={currentUser}
          onClose={() => setShowEvidenceLinker(false)}
          onLinked={async (msg) => {
            await onWorkflowUpdated(msg);
          }}
        />
      )}
    </div>
  );
}
