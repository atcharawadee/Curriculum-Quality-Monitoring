import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  History,
  Info,
  Link2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Send,
  ShieldCheck,
  Slash,
  Unlink,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  downloadAuthenticatedEvidenceVersion,
  getEvidenceDocumentById,
  linkEvidenceToIndicator,
  linkEvidenceToPerformanceRecord,
  listEvidenceChangeLogs,
  listEvidenceReviews,
  listVersionsForEvidence,
  logEvidenceDownload,
  returnEvidenceDocument,
  setCurrentEvidenceVersion,
  setEvidenceLifecycleStatus,
  submitEvidenceForVerification,
  unlinkEvidenceFromIndicator,
  unlinkEvidenceFromPerformanceRecord,
  updateEvidenceMetadata,
  uploadNewEvidenceVersion,
  verifyEvidenceDocument,
} from '../../lib/evidenceService';
import {
  fetchProtectedEvidenceBlob,
  formatFileSize,
  isInlinePreviewableExtension,
  validateEvidenceFileClient,
} from '../../lib/evidenceStorageClient';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorDoc,
  type IndicatorOrgLevel,
} from '../../types/indicatorTarget';
import type {
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import type { PerformanceRecordDoc } from '../../types/performance';
import {
  EVIDENCE_CHANGE_ACTION_LABELS_TH,
  type EvidenceCategoryDoc,
  type EvidenceChangeLogDoc,
  type EvidenceDocumentDoc,
  type EvidenceIndicatorLinkDoc,
  type EvidencePerformanceLinkDoc,
  type EvidenceReviewDoc,
  type EvidenceSystemConfigDoc,
  type EvidenceVersionDoc,
} from '../../types/evidence';
import {
  ClosedYearEvidenceBanner,
  EvidenceStatusBadge,
  FileTypeIconBadge,
} from './EvidenceBadges';

export interface EvidenceDetailModalProps {
  evidenceDoc: EvidenceDocumentDoc;
  categories: EvidenceCategoryDoc[];
  indicators: IndicatorDoc[];
  faculties: FacultyYearRecordDoc[];
  curricula: CurriculumYearRecordDoc[];
  performanceRecords: PerformanceRecordDoc[];
  indicatorLinks: EvidenceIndicatorLinkDoc[];
  performanceLinks: EvidencePerformanceLinkDoc[];
  systemConfig: EvidenceSystemConfigDoc;
  currentUser: UserProfile;
  isAdmin: boolean;
  isYearClosed: boolean;
  onClose: () => void;
  onUpdated: (message: string) => Promise<void>;
}

type DetailTab = 'overview' | 'versions' | 'links' | 'workflow';

export function EvidenceDetailModal({
  evidenceDoc: initialDoc,
  categories,
  indicators,
  faculties,
  curricula,
  performanceRecords,
  indicatorLinks,
  performanceLinks,
  systemConfig,
  currentUser,
  isAdmin,
  isYearClosed,
  onClose,
  onUpdated,
}: EvidenceDetailModalProps) {
  const [docData, setDocData] = useState<EvidenceDocumentDoc>(initialDoc);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  const [versions, setVersions] = useState<EvidenceVersionDoc[]>([]);
  const [reviews, setReviews] = useState<EvidenceReviewDoc[]>([]);
  const [changeLogs, setChangeLogs] = useState<EvidenceChangeLogDoc[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(true);

  // Preview state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Action feedback
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Edit metadata form
  const [isEditingMeta, setIsEditingMeta] = useState<boolean>(false);
  const [editCode, setEditCode] = useState(initialDoc.evidenceCode);
  const [editName, setEditName] = useState(initialDoc.documentName);
  const [editDesc, setEditDesc] = useState(initialDoc.documentDescription);
  const [editCatId, setEditCatId] = useState(initialDoc.categoryId);
  const [editDate, setEditDate] = useState(initialDoc.documentDate);
  const [editNote, setEditNote] = useState(initialDoc.note);

  // Upload new version form
  const [newVerFile, setNewVerFile] = useState<File | null>(null);
  const [newVerNote, setNewVerNote] = useState('');
  const [newVerProgress, setNewVerProgress] = useState(0);

  // Link Indicator form
  const [linkIndId, setLinkIndId] = useState('');
  const [linkTargetLevel, setLinkTargetLevel] = useState<IndicatorOrgLevel>(
    initialDoc.level
  );
  const [linkTargetFacId, setLinkTargetFacId] = useState<string>(
    initialDoc.facultyId ?? ''
  );
  const [linkTargetCurId, setLinkTargetCurId] = useState<string>(
    initialDoc.curriculumId ?? ''
  );
  const [confirmIndCrossLevel, setConfirmIndCrossLevel] = useState(false);

  // Link Performance Record form
  const [linkPerfRecordId, setLinkPerfRecordId] = useState('');
  const [confirmPerfCrossLevel, setConfirmPerfCrossLevel] = useState(false);

  // Workflow return form
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [workflowComment, setWorkflowComment] = useState('');

  const canModify = isAdmin && !isYearClosed;

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c])),
    [categories]
  );
  const indicatorMap = useMemo(
    () => new Map(indicators.map((i) => [i.indicatorId, i])),
    [indicators]
  );
  const facultyMap = useMemo(
    () => new Map(faculties.map((f) => [f.facultyId, f])),
    [faculties]
  );
  const curriculumMap = useMemo(
    () => new Map(curricula.map((c) => [c.curriculumId, c])),
    [curricula]
  );
  const perfRecordMap = useMemo(
    () => new Map(performanceRecords.map((r) => [r.recordId, r])),
    [performanceRecords]
  );

  const activeIndicatorLinks = useMemo(
    () =>
      indicatorLinks.filter(
        (l) => l.evidenceId === docData.evidenceId && l.status === 'active'
      ),
    [indicatorLinks, docData.evidenceId]
  );
  const activePerformanceLinks = useMemo(
    () =>
      performanceLinks.filter(
        (l) => l.evidenceId === docData.evidenceId && l.status === 'active'
      ),
    [performanceLinks, docData.evidenceId]
  );

  const refreshDetailCollections = useCallback(async () => {
    setIsLoadingDetails(true);
    try {
      const [latestDoc, verList, revList, logList] = await Promise.all([
        getEvidenceDocumentById(initialDoc.evidenceId),
        listVersionsForEvidence(initialDoc.evidenceId),
        listEvidenceReviews(initialDoc.evidenceId),
        isAdmin
          ? listEvidenceChangeLogs(initialDoc.evidenceId)
          : Promise.resolve<EvidenceChangeLogDoc[]>([]),
      ]);
      if (latestDoc) {
        setDocData(latestDoc);
        setEditCode(latestDoc.evidenceCode);
        setEditName(latestDoc.documentName);
        setEditDesc(latestDoc.documentDescription);
        setEditCatId(latestDoc.categoryId);
        setEditDate(latestDoc.documentDate);
        setEditNote(latestDoc.note);
      }
      setVersions(verList);
      setReviews(revList);
      setChangeLogs(logList);
    } finally {
      setIsLoadingDetails(false);
    }
  }, [initialDoc.evidenceId, isAdmin]);

  useEffect(() => {
    void refreshDetailCollections();
  }, [refreshDetailCollections]);

  // Cleanup preview object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const loadInlinePreview = async (versionId: string, ext: string, verNum: string) => {
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewText(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
      setPreviewUrl(null);
    }

    try {
      const res = await fetchProtectedEvidenceBlob({
        evidenceId: docData.evidenceId,
        versionId,
        disposition: 'inline',
      });
      if (ext === '.txt' || ext === '.csv') {
        const text = await res.blob.text();
        setPreviewText(text.slice(0, 20000));
        URL.revokeObjectURL(res.objectUrl);
      } else {
        previewUrlRef.current = res.objectUrl;
        setPreviewUrl(res.objectUrl);
      }
      void logEvidenceDownload(
        currentUser,
        docData.evidenceId,
        versionId,
        verNum,
        'preview'
      );
    } catch (err) {
      setPreviewError(
        err instanceof Error ? err.message : 'ไม่สามารถเปิดดูตัวอย่างไฟล์ได้'
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadVersion = async (ver: {
    versionId: string;
    versionNumber: string;
    fileName: string;
  }) => {
    setActionError(null);
    try {
      await downloadAuthenticatedEvidenceVersion(
        currentUser,
        docData.evidenceId,
        ver.versionId,
        ver.versionNumber,
        ver.fileName
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ได้'
      );
    }
  };

  const handleSaveMetadata = async (e: FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await updateEvidenceMetadata(currentUser, docData.evidenceId, {
        evidenceCode: editCode,
        documentName: editName,
        documentDescription: editDesc,
        categoryId: editCatId,
        documentDate: editDate,
        note: editNote,
      });
      await refreshDetailCollections();
      await onUpdated('บันทึกการแก้ไขข้อมูล Metadata เอกสารเรียบร้อยแล้ว');
      setActionSuccess('บันทึกการแก้ไขข้อมูล Metadata เรียบร้อยแล้ว');
      setIsEditingMeta(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถแก้ไข Metadata ได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleUploadNewVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!newVerFile) {
      setActionError('กรุณาเลือกไฟล์เวอร์ชันใหม่');
      return;
    }
    const check = validateEvidenceFileClient(newVerFile, systemConfig);
    if (!check.valid) {
      setActionError(check.errorTh);
      return;
    }
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    setNewVerProgress(5);
    try {
      const createdVer = await uploadNewEvidenceVersion(currentUser, {
        evidenceDoc: docData,
        file: newVerFile,
        changeNote: newVerNote,
        systemConfig,
        onProgress: (pct) => setNewVerProgress(pct),
      });
      setNewVerFile(null);
      setNewVerNote('');
      setNewVerProgress(0);
      await refreshDetailCollections();
      await onUpdated(
        `อัปโหลดเวอร์ชันใหม่ (v${createdVer.versionNumber}) เรียบร้อยแล้ว โดยไม่ลบเวอร์ชันเดิม`
      );
      setActionSuccess(
        `อัปโหลดเวอร์ชัน v${createdVer.versionNumber} เรียบร้อยแล้ว`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดเวอร์ชันใหม่ได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleSetCurrentVersion = async (ver: EvidenceVersionDoc) => {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await setCurrentEvidenceVersion(
        currentUser,
        docData,
        ver,
        `สลับเวอร์ชันที่ใช้งานปัจจุบันเป็น v${ver.versionNumber}`
      );
      await refreshDetailCollections();
      await onUpdated(
        `เปลี่ยนเวอร์ชันปัจจุบันของเอกสารเป็น v${ver.versionNumber} เรียบร้อยแล้ว`
      );
      setActionSuccess(`สลับเป็นเวอร์ชัน v${ver.versionNumber} เรียบร้อยแล้ว`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนเวอร์ชันปัจจุบันได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  // Eligible indicators & performance records for linking
  const eligibleIndicatorsForLevel = useMemo(
    () =>
      indicators.filter(
        (ind) =>
          ind.status === 'active' &&
          ind.applicableLevels.includes(linkTargetLevel)
      ),
    [indicators, linkTargetLevel]
  );

  const yearFaculties = useMemo(
    () => faculties.filter((f) => f.isActive && f.academicYearId === docData.academicYearId),
    [faculties, docData.academicYearId]
  );
  const yearCurriculaForFac = useMemo(
    () =>
      curricula.filter(
        (c) =>
          c.isActive &&
          c.academicYearId === docData.academicYearId &&
          (!linkTargetFacId || c.facultyId === linkTargetFacId)
      ),
    [curricula, docData.academicYearId, linkTargetFacId]
  );

  const isIndicatorLinkCrossLevel = docData.level !== linkTargetLevel;

  const handleLinkIndicator = async (e: FormEvent) => {
    e.preventDefault();
    const ind = indicatorMap.get(linkIndId);
    if (!ind) {
      setActionError('กรุณาเลือกตัวชี้วัดที่ต้องการเชื่อมโยง');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await linkEvidenceToIndicator(currentUser, {
        evidenceDoc: docData,
        indicator: ind,
        targetLevel: linkTargetLevel,
        targetFacultyId:
          linkTargetLevel === 'UNIVERSITY' ? null : linkTargetFacId || null,
        targetCurriculumId:
          linkTargetLevel === 'CURRICULUM' ? linkTargetCurId || null : null,
        confirmCrossLevel: confirmIndCrossLevel,
      });
      setLinkIndId('');
      setConfirmIndCrossLevel(false);
      await refreshDetailCollections();
      await onUpdated(
        `เชื่อมโยงเอกสารกับตัวชี้วัด ${ind.indicatorCode} เรียบร้อยแล้ว`
      );
      setActionSuccess(`เชื่อมโยงกับตัวชี้วัด ${ind.indicatorCode} สำเร็จ`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมโยงตัวชี้วัดได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleUnlinkIndicator = async (link: EvidenceIndicatorLinkDoc) => {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await unlinkEvidenceFromIndicator(currentUser, link);
      await refreshDetailCollections();
      await onUpdated('ยกเลิกการเชื่อมโยงกับตัวชี้วัดเรียบร้อยแล้ว (ไฟล์ต้นฉบับยังคงอยู่)');
      setActionSuccess('ยกเลิกการเชื่อมโยงตัวชี้วัดเรียบร้อยแล้ว');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกการเชื่อมโยงได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const eligiblePerformanceRecords = useMemo(() => {
    const linkedRecordIds = new Set(activePerformanceLinks.map((l) => l.recordId));
    return performanceRecords.filter((rec) => {
      if (rec.academicYearId !== docData.academicYearId) return false;
      if (linkedRecordIds.has(rec.recordId)) return false;
      if (docData.level === 'UNIVERSITY') return true;
      if (docData.level === 'FACULTY') {
        return rec.level === 'FACULTY' && rec.facultyId === docData.facultyId;
      }
      return (
        rec.level === 'CURRICULUM' && rec.curriculumId === docData.curriculumId
      );
    });
  }, [performanceRecords, activePerformanceLinks, docData]);

  const selectedPerfRecord = perfRecordMap.get(linkPerfRecordId) ?? null;
  const isPerfLinkCrossLevel =
    selectedPerfRecord !== null && selectedPerfRecord.level !== docData.level;

  const handleLinkPerformance = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPerfRecord) {
      setActionError('กรุณาเลือกรายการผลการดำเนินงาน');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await linkEvidenceToPerformanceRecord(currentUser, {
        evidenceDoc: docData,
        record: selectedPerfRecord,
        confirmCrossLevel: confirmPerfCrossLevel,
      });
      setLinkPerfRecordId('');
      setConfirmPerfCrossLevel(false);
      await refreshDetailCollections();
      await onUpdated('เชื่อมโยงเอกสารกับรายการผลการดำเนินงานเรียบร้อยแล้ว');
      setActionSuccess('เชื่อมโยงผลการดำเนินงานสำเร็จ');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมโยงผลการดำเนินงานได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleUnlinkPerformance = async (link: EvidencePerformanceLinkDoc) => {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await unlinkEvidenceFromPerformanceRecord(currentUser, link);
      await refreshDetailCollections();
      await onUpdated('ยกเลิกการเชื่อมโยงกับผลการดำเนินงานเรียบร้อยแล้ว');
      setActionSuccess('ยกเลิกการเชื่อมโยงเรียบร้อยแล้ว');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกการเชื่อมโยงได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  // ==================== WORKFLOW HANDLERS ====================
  const runWorkflowAction = async (fn: () => Promise<void>, successMsg: string) => {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await fn();
      setWorkflowComment('');
      setReturnReason('');
      setShowReturnForm(false);
      await refreshDetailCollections();
      await onUpdated(successMsg);
      setActionSuccess(successMsg);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถดำเนินการเปลี่ยนสถานะได้'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const ownerEntityLabel = useMemo(() => {
    if (docData.level === 'UNIVERSITY') return 'ระดับมหาวิทยาลัย';
    if (docData.level === 'FACULTY') {
      const f = docData.facultyId ? facultyMap.get(docData.facultyId) : null;
      return f ? f.facultyNameTH : docData.facultyId ?? 'ระดับคณะ';
    }
    const c = docData.curriculumId
      ? curriculumMap.get(docData.curriculumId)
      : null;
    const f = docData.facultyId ? facultyMap.get(docData.facultyId) : null;
    if (c && f) return `${c.curriculumNameTH} (${f.facultyNameTH})`;
    return c?.curriculumNameTH ?? docData.curriculumId ?? 'ระดับหลักสูตร';
  }, [docData, facultyMap, curriculumMap]);

  const categoryName =
    categoryMap.get(docData.categoryId)?.categoryName ?? docData.categoryId;

  const canPreviewCurrent = isInlinePreviewableExtension(
    docData.currentFileExtension
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-blue-800">
                {docData.evidenceCode}
              </span>
              <FileTypeIconBadge extension={docData.currentFileExtension} />
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                v{docData.currentVersionNumber}
              </span>
              <EvidenceStatusBadge status={docData.status} />
            </div>
            <h3
              id="evidence-detail-title"
              className="mt-1.5 text-base font-bold text-slate-900"
            >
              {docData.documentName}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {ORG_LEVEL_LABELS_TH[docData.level]} · {ownerEntityLabel} · ปีการศึกษา พ.ศ.{' '}
              {docData.academicYearBE} · หมวดหมู่: {categoryName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void handleDownloadVersion({
                  versionId: docData.currentVersionId,
                  versionNumber: docData.currentVersionNumber,
                  fileName: docData.currentFileName,
                })
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ดาวน์โหลด (v{docData.currentVersionNumber})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          {(
            [
              { id: 'overview', label: 'รายละเอียด & ดูตัวอย่างไฟล์', icon: Eye },
              {
                id: 'versions',
                label: `ประวัติเวอร์ชัน (${versions.length})`,
                icon: GitBranch,
              },
              {
                id: 'links',
                label: `การเชื่อมโยง (${activeIndicatorLinks.length + activePerformanceLinks.length})`,
                icon: Link2,
              },
              {
                id: 'workflow',
                label: `ตรวจสอบเอกสาร & Audit (${reviews.length})`,
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setActionError(null);
                  setActionSuccess(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {isYearClosed && (
            <ClosedYearEvidenceBanner academicYearId={docData.academicYearId} />
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}
          {actionSuccess && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {docData.status === 'Returned' && docData.returnReason && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-rose-900">
              <p className="font-bold">เหตุผลที่ถูกส่งกลับแก้ไข (Return Reason):</p>
              <p className="mt-1">{docData.returnReason}</p>
            </div>
          )}

          {/* ==================== TAB 1: OVERVIEW & INLINE PREVIEW ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Metadata Card */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-bold text-slate-900">
                    ข้อมูลเอกสารหลักฐาน (Document Metadata)
                  </p>
                  {canModify && !isEditingMeta && (
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>แก้ไขข้อมูล Metadata</span>
                    </button>
                  )}
                </div>

                {isEditingMeta ? (
                  <form
                    onSubmit={(e) => void handleSaveMetadata(e)}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-700">
                          ชื่อเอกสาร <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={250}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          รหัสหลักฐาน <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={48}
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          หมวดหมู่เอกสาร
                        </label>
                        <select
                          value={editCatId}
                          onChange={(e) => setEditCatId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        >
                          {categories.map((c) => (
                            <option key={c.categoryId} value={c.categoryId}>
                              [{c.categoryCode}] {c.categoryName}
                              {c.status !== 'active' ? ' (ปิดใช้งาน)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          วันที่ของเอกสาร
                        </label>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          คำอธิบายเอกสาร
                        </label>
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          หมายเหตุเพิ่มเติม
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingMeta(false)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        {actionBusy && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>บันทึกการแก้ไข</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <dt className="text-slate-500">ชื่อไฟล์ปัจจุบัน</dt>
                      <dd className="mt-0.5 break-all font-medium text-slate-900">
                        {docData.currentFileName} ({formatFileSize(docData.currentFileSize)})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">วันที่เอกสาร</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">
                        {docData.documentDate || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">ผู้อัปโหลด / อัปเดตล่าสุด</dt>
                      <dd className="mt-0.5 text-slate-800">
                        {docData.createdByEmail} · {formatThaiDateTime(docData.updatedAt)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500">คำอธิบายเอกสาร</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-slate-700">
                        {docData.documentDescription || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">หมายเหตุ</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-slate-700">
                        {docData.note || '—'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {/* Authenticated Inline Preview Box */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">
                      ดูตัวอย่างไฟล์เอกสารแบบปลอดภัย (Authenticated File Preview)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      รองรับการแสดงผลทันทีในเบราว์เซอร์สำหรับ .pdf, รูปภาพ (.jpg, .png, .webp), .txt, .csv
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canPreviewCurrent && (
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={() =>
                          void loadInlinePreview(
                            docData.currentVersionId,
                            docData.currentFileExtension,
                            docData.currentVersionNumber
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                      >
                        {previewLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {previewUrl || previewText
                            ? 'โหลดตัวอย่างใหม่'
                            : 'เปิดดูตัวอย่างไฟล์'}
                        </span>
                      </button>
                    )}
                    {previewUrl && (
                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>เปิดแท็บใหม่</span>
                      </a>
                    )}
                  </div>
                </div>

                {previewError && (
                  <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
                    {previewError}
                  </div>
                )}

                {!canPreviewCurrent ? (
                  <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-slate-600">
                    <FileText className="mx-auto h-7 w-7 text-slate-400" />
                    <p className="mt-2 font-semibold text-slate-800">
                      ไฟล์นามสกุล {docData.currentFileExtension.toUpperCase()} ไม่รองรับการแสดงตัวอย่างในเบราว์เซอร์โดยตรง
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      กรุณากดปุ่ม &ldquo;ดาวน์โหลด&rdquo; ด้านบนเพื่อเปิดดูไฟล์ด้วยโปรแกรมสำนักงาน
                    </p>
                  </div>
                ) : previewUrl ? (
                  <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {docData.currentFileExtension === '.pdf' ? (
                      <iframe
                        src={previewUrl}
                        title={docData.documentName}
                        className="h-[460px] w-full bg-white"
                      />
                    ) : (
                      <div className="flex max-h-[460px] items-center justify-center overflow-auto p-3">
                        <img
                          src={previewUrl}
                          alt={docData.documentName}
                          className="max-h-[430px] rounded object-contain shadow-sm"
                        />
                      </div>
                    )}
                  </div>
                ) : previewText !== null ? (
                  <pre className="mt-3 max-h-[420px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] text-slate-100">
                    {previewText}
                  </pre>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-slate-500">
                    กดปุ่ม &ldquo;เปิดดูตัวอย่างไฟล์&rdquo; เพื่อดึงไฟล์ผ่านสิทธิ์การยืนยันตัวตน
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 2: VERSION CONTROL ==================== */}
          {activeTab === 'versions' && (
            <div className="space-y-4">
              {canModify && (
                <form
                  onSubmit={(e) => void handleUploadNewVersion(e)}
                  className="rounded-xl border border-blue-200 bg-blue-50/40 p-4"
                >
                  <p className="font-bold text-slate-900">
                    อัปโหลดเอกสารเวอร์ชันใหม่ (Upload New Version — ไม่เขียนทับเวอร์ชันเดิม)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    ระบบจะสร้างหมายเลขเวอร์ชันถัดไป (เช่น v2.0, v3.0) และยังคงเก็บรักษาไฟล์เวอร์ชันก่อนหน้าไว้ให้ดาวน์โหลดย้อนหลังได้เสมอ
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        เลือกไฟล์เวอร์ชันใหม่ <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="file"
                        disabled={actionBusy}
                        accept={systemConfig.allowedExtensions.join(',')}
                        onChange={(e) => setNewVerFile(e.target.files?.[0] ?? null)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        หมายเหตุการเปลี่ยนแปลง (Change Note){' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={500}
                        disabled={actionBusy}
                        value={newVerNote}
                        onChange={(e) => setNewVerNote(e.target.value)}
                        placeholder="เช่น แก้ไขตารางสถิติตามข้อเสนอแนะของผู้ตรวจสอบ"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  {newVerProgress > 0 && newVerProgress < 100 && (
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${newVerProgress}%` }}
                      />
                    </div>
                  )}
                  <div className="mt-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={actionBusy || !newVerFile}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      {actionBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <UploadCloud className="h-3.5 w-3.5" />
                      )}
                      <span>อัปโหลดเวอร์ชันใหม่</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Version List Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">เวอร์ชัน</th>
                      <th className="px-3 py-2.5">ชื่อไฟล์ &amp; ขนาด</th>
                      <th className="px-3 py-2.5">หมายเหตุการเปลี่ยนแปลง</th>
                      <th className="px-3 py-2.5">ผู้อัปโหลด / วันที่</th>
                      <th className="px-3 py-2.5 text-right">ดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoadingDetails ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          กำลังโหลดประวัติเวอร์ชัน...
                        </td>
                      </tr>
                    ) : (
                      versions.map((ver) => (
                        <tr
                          key={ver.versionId}
                          className={ver.isCurrent ? 'bg-blue-50/40' : ''}
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-900">
                                v{ver.versionNumber}
                              </span>
                              {ver.isCurrent ? (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  Current
                                </span>
                              ) : (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  Archived
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">
                              {ver.fileName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {formatFileSize(ver.fileSize)} · SHA-256:{' '}
                              {ver.checksum.slice(0, 12)}…
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {ver.changeNote || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-600 tabular-nums">
                            <p>{ver.uploadedByEmail}</p>
                            <p>{formatThaiDateTime(ver.uploadedAt)}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDownloadVersion(ver)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Download className="h-3 w-3" />
                                <span>ดาวน์โหลด</span>
                              </button>
                              {canModify && !ver.isCurrent && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleSetCurrentVersion(ver)}
                                  className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                                >
                                  <span>ตั้งเป็นเวอร์ชันปัจจุบัน</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: EVIDENCE LINKING ==================== */}
          {activeTab === 'links' && (
            <div className="space-y-5">
              {/* Section A: Linked Indicators */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">
                      ตัวชี้วัดที่เชื่อมโยง (Linked Indicators — {activeIndicatorLinks.length})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      เอกสาร 1 ฉบับสามารถเชื่อมโยงได้หลายตัวชี้วัดโดยไม่ต้องอัปโหลดไฟล์ซ้ำ
                    </p>
                  </div>
                </div>

                {activeIndicatorLinks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-slate-500">
                    เอกสารนี้ยังไม่ได้เชื่อมโยงกับตัวชี้วัดใด
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {activeIndicatorLinks.map((link) => {
                      const ind = indicatorMap.get(link.indicatorId);
                      return (
                        <div
                          key={link.linkId}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-blue-800">
                                {ind?.indicatorCode ?? link.indicatorId}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                {ORG_LEVEL_LABELS_TH[link.level]}
                              </span>
                              {link.isCrossLevel && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  เชื่อมโยงข้ามระดับ (Cross-Level)
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-slate-700">
                              {ind?.indicatorName ?? 'ตัวชี้วัด'}
                            </p>
                          </div>
                          {canModify && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleUnlinkIndicator(link)}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <Unlink className="h-3 w-3" />
                              <span>ยกเลิกการเชื่อมโยง</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {canModify && docData.status !== 'Inactive' && (
                  <form
                    onSubmit={(e) => void handleLinkIndicator(e)}
                    className="mt-3 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <p className="font-semibold text-slate-800">
                      เชื่อมโยงตัวชี้วัดเพิ่มเติม
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          ระดับปลายทาง
                        </label>
                        <select
                          value={linkTargetLevel}
                          onChange={(e) => {
                            const nextLvl = e.target.value as IndicatorOrgLevel;
                            setLinkTargetLevel(nextLvl);
                            setLinkIndId('');
                            setConfirmIndCrossLevel(false);
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          {docData.level === 'UNIVERSITY' ? (
                            <>
                              <option value="UNIVERSITY">ระดับมหาวิทยาลัย</option>
                              <option value="FACULTY">
                                ระดับคณะ (Cross-Level จากเอกสารมหาวิทยาลัย)
                              </option>
                              <option value="CURRICULUM">
                                ระดับหลักสูตร (Cross-Level จากเอกสารมหาวิทยาลัย)
                              </option>
                            </>
                          ) : (
                            <option value={docData.level}>
                              {ORG_LEVEL_LABELS_TH[docData.level]}
                            </option>
                          )}
                        </select>
                      </div>

                      {linkTargetLevel !== 'UNIVERSITY' &&
                        docData.level === 'UNIVERSITY' && (
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                              คณะปลายทาง
                            </label>
                            <select
                              value={linkTargetFacId}
                              onChange={(e) => {
                                setLinkTargetFacId(e.target.value);
                                setLinkTargetCurId('');
                              }}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="">-- เลือกคณะ --</option>
                              {yearFaculties.map((f) => (
                                <option key={f.facultyId} value={f.facultyId}>
                                  {f.facultyCode} · {f.facultyNameTH}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                      {linkTargetLevel === 'CURRICULUM' &&
                        docData.level === 'UNIVERSITY' && (
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                              หลักสูตรปลายทาง
                            </label>
                            <select
                              value={linkTargetCurId}
                              onChange={(e) => setLinkTargetCurId(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="">-- เลือกหลักสูตร --</option>
                              {yearCurriculaForFac.map((c) => (
                                <option key={c.curriculumId} value={c.curriculumId}>
                                  {c.curriculumCode} · {c.curriculumNameTH}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          เลือกตัวชี้วัด
                        </label>
                        <select
                          value={linkIndId}
                          onChange={(e) => setLinkIndId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">-- เลือกตัวชี้วัดที่ต้องการเชื่อมโยง --</option>
                          {eligibleIndicatorsForLevel.map((ind) => (
                            <option key={ind.indicatorId} value={ind.indicatorId}>
                              [{ind.indicatorCode}] {ind.indicatorName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {isIndicatorLinkCrossLevel && (
                      <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                        <input
                          type="checkbox"
                          checked={confirmIndCrossLevel}
                          onChange={(e) =>
                            setConfirmIndCrossLevel(e.target.checked)
                          }
                          className="mt-0.5 accent-amber-700"
                        />
                        <span>
                          <strong>ยืนยันการเชื่อมโยงข้ามระดับ (Cross-Level):</strong>{' '}
                          เอกสารนี้เป็นหลักฐานระดับมหาวิทยาลัย ระบบจะนำไปใช้อ้างอิงร่วมโดย
                          <strong>ไม่เปลี่ยนระดับเจ้าของเอกสารเดิม</strong>
                        </span>
                      </label>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={
                          actionBusy ||
                          !linkIndId ||
                          (isIndicatorLinkCrossLevel && !confirmIndCrossLevel)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>เชื่อมโยงตัวชี้วัด</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Section B: Linked Performance Records */}
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="mb-3 font-bold text-slate-900">
                  ผลการดำเนินงานที่เชื่อมโยง (Linked Performance Records —{' '}
                  {activePerformanceLinks.length})
                </p>

                {activePerformanceLinks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-slate-500">
                    เอกสารนี้ยังไม่ได้เชื่อมโยงกับรายการผลการดำเนินงาน (Module 5)
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {activePerformanceLinks.map((link) => {
                      const rec = perfRecordMap.get(link.recordId);
                      const ind = indicatorMap.get(link.indicatorId);
                      return (
                        <div
                          key={link.linkId}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-blue-800">
                                {ind?.indicatorCode ?? link.indicatorId}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                                {ORG_LEVEL_LABELS_TH[link.level]}
                              </span>
                              {link.isCrossLevel && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Cross-Level
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-slate-700">
                              {ind?.indicatorName ?? link.recordId}{' '}
                              {rec && (
                                <span className="text-slate-500">
                                  · ค่าผลจริง: {rec.actualValue} {rec.unitName}
                                </span>
                              )}
                            </p>
                          </div>
                          {canModify && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleUnlinkPerformance(link)}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <Unlink className="h-3 w-3" />
                              <span>ยกเลิกการเชื่อมโยง</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {canModify && docData.status !== 'Inactive' && (
                  <form
                    onSubmit={(e) => void handleLinkPerformance(e)}
                    className="mt-3 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <p className="font-semibold text-slate-800">
                      เชื่อมโยงกับรายการผลการดำเนินงาน ปีการศึกษา พ.ศ.{' '}
                      {docData.academicYearBE}
                    </p>
                    <select
                      value={linkPerfRecordId}
                      onChange={(e) => {
                        setLinkPerfRecordId(e.target.value);
                        setConfirmPerfCrossLevel(false);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">
                        -- เลือกรายการผลการดำเนินงาน ({eligiblePerformanceRecords.length} รายการ) --
                      </option>
                      {eligiblePerformanceRecords.map((rec) => {
                        const ind = indicatorMap.get(rec.indicatorId);
                        return (
                          <option key={rec.recordId} value={rec.recordId}>
                            [{ind?.indicatorCode ?? rec.indicatorId}] (
                            {ORG_LEVEL_LABELS_TH[rec.level]}) ค่าผลจริง:{' '}
                            {rec.actualValue} {rec.unitName} — {ind?.indicatorName ?? ''}
                          </option>
                        );
                      })}
                    </select>

                    {isPerfLinkCrossLevel && (
                      <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                        <input
                          type="checkbox"
                          checked={confirmPerfCrossLevel}
                          onChange={(e) =>
                            setConfirmPerfCrossLevel(e.target.checked)
                          }
                          className="mt-0.5 accent-amber-700"
                        />
                        <span>
                          <strong>ยืนยันการเชื่อมโยงข้ามระดับ:</strong> ใช้หลักฐานระดับมหาวิทยาลัยประกอบผลการดำเนินงานระดับ{' '}
                          {ORG_LEVEL_LABELS_TH[selectedPerfRecord.level]} โดยไม่เปลี่ยนระดับเจ้าของเอกสารเดิม
                        </span>
                      </label>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={
                          actionBusy ||
                          !linkPerfRecordId ||
                          (isPerfLinkCrossLevel && !confirmPerfCrossLevel)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>เชื่อมโยงผลการดำเนินงาน</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: VERIFICATION WORKFLOW & AUDIT ==================== */}
          {activeTab === 'workflow' && (
            <div className="space-y-4">
              {/* System Verification Disclaimer */}
              <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-sky-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                <p>
                  <strong>หมายเหตุความหมายสถานะ:</strong> สถานะ{' '}
                  <strong>Verified (ผ่านการตรวจสอบ)</strong>{' '}
                  หมายถึงผ่านการตรวจสอบความถูกต้องและความครบถ้วนของเอกสารภายในระบบเท่านั้น
                  ไม่ใช่การรับรองคุณภาพจากผู้ประเมินภายนอก
                </p>
              </div>

              {/* Admin Workflow Controls */}
              {canModify ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                  <p className="font-bold text-slate-900">
                    ดำเนินการตรวจสอบและจัดการสถานะเอกสาร (Verification Workflow)
                  </p>
                  <div className="mt-2.5">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      ความเห็นประกอบการตรวจสอบ (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={workflowComment}
                      onChange={(e) => setWorkflowComment(e.target.value)}
                      placeholder="เช่น ตรวจสอบลายเซ็นและเลขที่เอกสารครบถ้วนแล้ว"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {(docData.status === 'Draft' ||
                      docData.status === 'Returned') && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void runWorkflowAction(
                            () =>
                              submitEvidenceForVerification(
                                currentUser,
                                docData,
                                workflowComment
                              ),
                            'ส่งเอกสารเพื่อตรวจสอบ (Submitted) เรียบร้อยแล้ว'
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>ส่งตรวจสอบ (Submit)</span>
                      </button>
                    )}

                    {(docData.status === 'Submitted' ||
                      docData.status === 'Draft') && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void runWorkflowAction(
                            () =>
                              verifyEvidenceDocument(
                                currentUser,
                                docData,
                                workflowComment
                              ),
                            'ยืนยันเอกสารผ่านการตรวจสอบ (Verified) เรียบร้อยแล้ว'
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>ยืนยันผ่านการตรวจสอบ (Verify)</span>
                      </button>
                    )}

                    {(docData.status === 'Submitted' ||
                      docData.status === 'Verified') && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setShowReturnForm((p) => !p)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>ส่งกลับแก้ไข (Return)</span>
                      </button>
                    )}

                    {docData.status !== 'Archived' &&
                      docData.status !== 'Inactive' && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void runWorkflowAction(
                              () =>
                                setEvidenceLifecycleStatus(
                                  currentUser,
                                  docData,
                                  'Archived',
                                  workflowComment || 'จัดเก็บเป็นเอกสารอ้างอิงย้อนหลัง'
                                ),
                              'จัดเก็บเอกสารเป็นสถานะ Archived เรียบร้อยแล้ว'
                            )
                          }
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>จัดเก็บย้อนหลัง (Archive)</span>
                        </button>
                      )}

                    {docData.status !== 'Inactive' ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void runWorkflowAction(
                            () =>
                              setEvidenceLifecycleStatus(
                                currentUser,
                                docData,
                                'Inactive',
                                workflowComment || 'ปิดการใช้งานเอกสาร (ไม่ลบไฟล์ต้นฉบับ)'
                              ),
                            'ปิดใช้งานเอกสาร (Inactive) เรียบร้อยแล้ว (ไฟล์ต้นฉบับยังคงเก็บรักษาไว้)'
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Slash className="h-3.5 w-3.5" />
                        <span>ปิดใช้งาน (Soft Deactivate)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void runWorkflowAction(
                            () =>
                              setEvidenceLifecycleStatus(
                                currentUser,
                                docData,
                                'Draft',
                                workflowComment || 'เปิดใช้งานเอกสารอีกครั้ง'
                              ),
                            'เปิดใช้งานเอกสารอีกครั้ง (Draft) เรียบร้อยแล้ว'
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>เปิดใช้งานอีกครั้ง (Reactivate)</span>
                      </button>
                    )}
                  </div>

                  {showReturnForm && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runWorkflowAction(
                          () =>
                            returnEvidenceDocument(
                              currentUser,
                              docData,
                              returnReason,
                              workflowComment
                            ),
                          'ส่งเอกสารกลับเพื่อแก้ไข (Returned) เรียบร้อยแล้ว'
                        );
                      }}
                      className="mt-3 space-y-2 rounded-lg border border-rose-200 bg-white p-3"
                    >
                      <label className="block font-semibold text-rose-900">
                        ระบุเหตุผลการส่งกลับแก้ไข (บังคับกรอกอย่างน้อย 3 ตัวอักษร){' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        required
                        minLength={3}
                        maxLength={500}
                        rows={2}
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        placeholder="เช่น หน้าเอกสารไม่ชัดเจนหรือขาดลายเซ็นผู้รับรอง กรุณาอัปโหลดเวอร์ชันใหม่"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowReturnForm(false)}
                          className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-700"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="rounded-md bg-rose-700 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                        >
                          ยืนยันส่งกลับแก้ไข
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                !isAdmin && (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-600">
                    <Lock className="h-4 w-4 text-slate-400" />
                    <span>
                      บทบาทของคุณมีสิทธิ์ดูรายละเอียดและดาวน์โหลดเอกสาร (Read-Only)
                    </span>
                  </div>
                )
              )}

              {/* Review History */}
              <div>
                <p className="mb-2 font-bold text-slate-900">
                  ประวัติการตรวจสอบเอกสาร (Review History)
                </p>
                {reviews.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-slate-500">
                    ยังไม่มีรายการตรวจสอบเอกสาร
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {reviews.map((rev) => (
                      <div key={rev.reviewId} className="px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <EvidenceStatusBadge status={rev.reviewStatus} />
                            <span className="font-mono text-[11px] text-slate-600">
                              v{rev.versionNumber}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {formatThaiDateTime(rev.reviewDate)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          ผู้ดำเนินการ: {rev.reviewerEmail}
                        </p>
                        {rev.comment && (
                          <p className="mt-0.5 text-slate-800">{rev.comment}</p>
                        )}
                        {rev.returnReason && (
                          <p className="mt-0.5 text-rose-700">
                            เหตุผลส่งกลับ: {rev.returnReason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit Change Logs (Admin Only) */}
              {isAdmin && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 font-bold text-slate-900">
                    <History className="h-4 w-4 text-slate-600" />
                    <span>ประวัติการเปลี่ยนแปลงและดาวน์โหลด (Audit Change Logs)</span>
                  </div>
                  {changeLogs.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-slate-500">
                      ยังไม่มีประวัติ Audit Log
                    </p>
                  ) : (
                    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                      {changeLogs.map((log) => (
                        <div key={log.logId} className="px-3.5 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {EVIDENCE_CHANGE_ACTION_LABELS_TH[log.action] ??
                                log.action}
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {formatThaiDateTime(log.changedAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            โดย: {log.changedByEmail}
                            {log.reason ? ` · ${log.reason}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-[11px] text-slate-500">
          <span className="font-mono">Evidence ID: {docData.evidenceId}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
