import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Files,
  Loader2,
  Lock,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import {
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
} from '../../lib/indicatorTargetService';
import {
  createEvidenceWithInitialVersion,
} from '../../lib/evidenceService';
import {
  formatFileSize,
  validateEvidenceFileClient,
} from '../../lib/evidenceStorageClient';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorOrgLevel,
} from '../../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import type {
  EvidenceCategoryDoc,
  EvidenceSystemConfigDoc,
} from '../../types/evidence';
import { FileTypeIconBadge } from './EvidenceBadges';

export interface EvidenceUploadModalProps {
  initialMode: 'single' | 'bulk';
  academicYears: AcademicYearDoc[];
  defaultYearId: string;
  categories: EvidenceCategoryDoc[];
  systemConfig: EvidenceSystemConfigDoc;
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  onClose: () => void;
  onCompleted: (message: string) => Promise<void>;
}

interface BulkQueueItem {
  id: string;
  file: File;
  documentName: string;
  extension: string;
  status: 'pending' | 'uploading' | 'success' | 'error' | 'cancelled';
  progress: number;
  errorMessage?: string;
}

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

export function EvidenceUploadModal({
  initialMode,
  academicYears,
  defaultYearId,
  categories,
  systemConfig,
  currentUser,
  userScope,
  onClose,
  onCompleted,
}: EvidenceUploadModalProps) {
  const [mode, setMode] = useState<'single' | 'bulk'>(initialMode);

  const openYears = useMemo(
    () => academicYears.filter((y) => y.status !== 'Closed'),
    [academicYears]
  );
  const activeCategories = useMemo(
    () => categories.filter((c) => c.status === 'active'),
    [categories]
  );

  // Shared Metadata
  const [academicYearId, setAcademicYearId] = useState<string>(() => {
    const chosen = academicYears.find((y) => y.academicYearId === defaultYearId);
    if (chosen && chosen.status !== 'Closed') return chosen.academicYearId;
    return openYears[0]?.academicYearId ?? academicYears[0]?.academicYearId ?? '';
  });
  const [level, setLevel] = useState<IndicatorOrgLevel>('UNIVERSITY');
  const [facultyId, setFacultyId] = useState<string>('');
  const [curriculumId, setCurriculumId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>(
    activeCategories[0]?.categoryId ?? ''
  );
  const [documentDate, setDocumentDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState<string>('');

  // Single-specific fields
  const [documentName, setDocumentName] = useState<string>('');
  const [evidenceCode, setEvidenceCode] = useState<string>('');
  const [documentDescription, setDocumentDescription] = useState<string>('');
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [singleProgress, setSingleProgress] = useState<number>(0);
  const [isSingleUploading, setIsSingleUploading] = useState<boolean>(false);
  const singleAbortRef = useRef<AbortController | null>(null);

  // Bulk-specific fields
  const [bulkQueue, setBulkQueue] = useState<BulkQueueItem[]>([]);
  const [isBulkRunning, setIsBulkRunning] = useState<boolean>(false);
  const [bulkFinished, setBulkFinished] = useState<boolean>(false);
  const bulkAbortMapRef = useRef<Map<string, AbortController>>(new Map());
  const bulkStopAllRef = useRef<boolean>(false);

  // Dynamic org lists for selected year
  const [faculties, setFaculties] = useState<FacultyYearRecordDoc[]>([]);
  const [curricula, setCurricula] = useState<CurriculumYearRecordDoc[]>([]);
  const [isLoadingOrgs, setIsLoadingOrgs] = useState<boolean>(false);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedYearDoc = useMemo(
    () => academicYears.find((y) => y.academicYearId === academicYearId) ?? null,
    [academicYears, academicYearId]
  );
  const isSelectedYearClosed = selectedYearDoc?.status === 'Closed';

  useEffect(() => {
    if (!categoryId && activeCategories.length > 0) {
      setCategoryId(activeCategories[0].categoryId);
    }
  }, [activeCategories, categoryId]);

  // Load faculties & curricula when academicYearId changes
  useEffect(() => {
    if (!academicYearId) {
      setFaculties([]);
      setCurricula([]);
      return;
    }
    let active = true;
    const loadOrgs = async () => {
      setIsLoadingOrgs(true);
      try {
        const [facList, curList] = await Promise.all([
          listScopedFacultyYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            academicYearId,
          }),
          listScopedCurriculumYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId,
          }),
        ]);
        if (!active) return;
        const activeFacs = facList.filter((f) => f.isActive);
        const activeCurs = curList.filter((c) => c.isActive);
        setFaculties(activeFacs);
        setCurricula(activeCurs);
        setFacultyId((prev) =>
          activeFacs.some((f) => f.facultyId === prev)
            ? prev
            : activeFacs[0]?.facultyId ?? ''
        );
      } catch {
        if (active) {
          setFaculties([]);
          setCurricula([]);
        }
      } finally {
        if (active) setIsLoadingOrgs(false);
      }
    };
    void loadOrgs();
    return () => {
      active = false;
    };
  }, [academicYearId, userScope]);

  const curriculaForFaculty = useMemo(
    () => curricula.filter((c) => !facultyId || c.facultyId === facultyId),
    [curricula, facultyId]
  );

  useEffect(() => {
    if (level !== 'CURRICULUM') return;
    setCurriculumId((prev) =>
      curriculaForFaculty.some((c) => c.curriculumId === prev)
        ? prev
        : curriculaForFaculty[0]?.curriculumId ?? ''
    );
  }, [level, curriculaForFaculty]);

  const acceptAttribute = useMemo(
    () => systemConfig.allowedExtensions.join(','),
    [systemConfig.allowedExtensions]
  );

  const handleSelectSingleFile = (file: File | null) => {
    setFormError(null);
    if (!file) {
      setSingleFile(null);
      return;
    }
    const check = validateEvidenceFileClient(file, systemConfig);
    if (!check.valid) {
      setFormError(check.errorTh);
      return;
    }
    setSingleFile(file);
    if (!documentName.trim()) {
      setDocumentName(stripExtension(file.name));
    }
  };

  const addFilesToBulkQueue = (files: FileList | File[]) => {
    setFormError(null);
    setBulkFinished(false);
    const items: BulkQueueItem[] = Array.from(files).map((file, idx) => {
      const check = validateEvidenceFileClient(file, systemConfig);
      const ext = file.name.includes('.')
        ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
        : '';
      return {
        id: `BLK_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        file,
        documentName: stripExtension(file.name),
        extension: ext,
        status: check.valid ? 'pending' : 'error',
        progress: 0,
        errorMessage: check.valid ? undefined : check.errorTh,
      };
    });
    setBulkQueue((prev) => [...prev, ...items]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    if (mode === 'single') {
      handleSelectSingleFile(files[0]);
    } else {
      addFilesToBulkQueue(files);
    }
  };

  const validateSharedScope = (): string | null => {
    if (!academicYearId) return 'กรุณาเลือกปีการศึกษา';
    if (isSelectedYearClosed) {
      return `ไม่สามารถอัปโหลดได้ เนื่องจากปีการศึกษา พ.ศ. ${academicYearId} ปิดการใช้งานแล้ว`;
    }
    if (!categoryId) {
      return 'กรุณาเลือกหมวดหมู่เอกสาร (หากยังไม่มี กรุณาสร้างหมวดหมู่ในเมนูจัดการหมวดหมู่ก่อน)';
    }
    if (level === 'FACULTY' && !facultyId) {
      return 'กรุณาเลือกคณะสำหรับหลักฐานระดับคณะ';
    }
    if (level === 'CURRICULUM' && (!facultyId || !curriculumId)) {
      return 'กรุณาเลือกคณะและหลักสูตรสำหรับหลักฐานระดับหลักสูตร';
    }
    return null;
  };

  // ==================== SINGLE SUBMIT ====================
  const handleSingleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const scopeErr = validateSharedScope();
    if (scopeErr) {
      setFormError(scopeErr);
      return;
    }
    if (!documentName.trim()) {
      setFormError('กรุณาระบุชื่อเอกสารหลักฐาน');
      return;
    }
    if (!singleFile) {
      setFormError('กรุณาเลือกไฟล์เอกสารหลักฐานที่ต้องการอัปโหลด');
      return;
    }

    const controller = new AbortController();
    singleAbortRef.current = controller;
    setIsSingleUploading(true);
    setSingleProgress(5);

    try {
      await createEvidenceWithInitialVersion(currentUser, {
        file: singleFile,
        evidenceCode: evidenceCode.trim() || undefined,
        documentName: documentName.trim(),
        documentDescription: documentDescription.trim(),
        categoryId,
        academicYearId,
        level,
        facultyId: level === 'UNIVERSITY' ? null : facultyId,
        curriculumId: level === 'CURRICULUM' ? curriculumId : null,
        documentDate,
        note: note.trim(),
        systemConfig,
        onProgress: (pct) => setSingleProgress(pct),
        signal: controller.signal,
      });
      await onCompleted(
        `อัปโหลดเอกสาร "${documentName.trim()}" เข้าสู่คลังหลักฐานเรียบร้อยแล้ว (Version 1.0)`
      );
      onClose();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'ไม่สามารถอัปโหลดเอกสารได้'
      );
    } finally {
      setIsSingleUploading(false);
      singleAbortRef.current = null;
    }
  };

  // ==================== BULK RUNNER ====================
  const handleStartBulkUpload = async () => {
    setFormError(null);
    const scopeErr = validateSharedScope();
    if (scopeErr) {
      setFormError(scopeErr);
      return;
    }
    const pendingItems = bulkQueue.filter((item) => item.status === 'pending');
    if (pendingItems.length === 0) {
      setFormError('กรุณาเพิ่มไฟล์ที่พร้อมอัปโหลดอย่างน้อย 1 ไฟล์');
      return;
    }

    bulkStopAllRef.current = false;
    setIsBulkRunning(true);
    setBulkFinished(false);

    let successCount = 0;

    for (const item of pendingItems) {
      if (bulkStopAllRef.current) {
        setBulkQueue((prev) =>
          prev.map((q) =>
            q.id === item.id && q.status === 'pending'
              ? { ...q, status: 'cancelled', errorMessage: 'ยกเลิกโดยผู้ใช้งาน' }
              : q
          )
        );
        continue;
      }

      const controller = new AbortController();
      bulkAbortMapRef.current.set(item.id, controller);

      setBulkQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: 'uploading', progress: 5 } : q
        )
      );

      try {
        await createEvidenceWithInitialVersion(currentUser, {
          file: item.file,
          documentName: item.documentName.trim() || stripExtension(item.file.name),
          documentDescription: '',
          categoryId,
          academicYearId,
          level,
          facultyId: level === 'UNIVERSITY' ? null : facultyId,
          curriculumId: level === 'CURRICULUM' ? curriculumId : null,
          documentDate,
          note: note.trim(),
          systemConfig,
          onProgress: (pct) => {
            setBulkQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
            );
          },
          signal: controller.signal,
        });

        successCount += 1;
        setBulkQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'success', progress: 100 }
              : q
          )
        );
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : 'อัปโหลดไฟล์ล้มเหลว';
        const isCancelled = controller.signal.aborted;
        setBulkQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {
                  ...q,
                  status: isCancelled ? 'cancelled' : 'error',
                  errorMessage: msg,
                }
              : q
          )
        );
      } finally {
        bulkAbortMapRef.current.delete(item.id);
      }
    }

    setIsBulkRunning(false);
    setBulkFinished(true);
    if (successCount > 0) {
      await onCompleted(
        `อัปโหลดเอกสารแบบกลุ่มสำเร็จ ${successCount} ไฟล์ เข้าสู่คลังหลักฐานแล้ว`
      );
    }
  };

  const cancelSingleBulkItem = (itemId: string) => {
    const ctrl = bulkAbortMapRef.current.get(itemId);
    if (ctrl) {
      ctrl.abort();
    } else {
      setBulkQueue((prev) => prev.filter((q) => q.id !== itemId));
    }
  };

  const cancelAllBulk = () => {
    bulkStopAllRef.current = true;
    bulkAbortMapRef.current.forEach((ctrl) => ctrl.abort());
  };

  const bulkSummary = useMemo(() => {
    const success = bulkQueue.filter((q) => q.status === 'success').length;
    const failed = bulkQueue.filter((q) => q.status === 'error').length;
    const cancelled = bulkQueue.filter((q) => q.status === 'cancelled').length;
    const pending = bulkQueue.filter((q) => q.status === 'pending').length;
    return { success, failed, cancelled, pending, total: bulkQueue.length };
  }, [bulkQueue]);

  const busy = isSingleUploading || isBulkRunning;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-upload-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3
              id="evidence-upload-title"
              className="text-base font-bold text-slate-900"
            >
              อัปโหลดเอกสารหลักฐานเข้าสู่คลังกลาง (Central Evidence Repository)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              สามารถอัปโหลดจัดเก็บก่อนแล้วค่อยเชื่อมโยงกับตัวชี้วัดหรือผลการดำเนินงานภายหลังได้
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('single');
              setFormError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'single'
                ? 'bg-blue-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>อัปโหลดไฟล์เดี่ยว (Single Upload)</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('bulk');
              setFormError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'bulk'
                ? 'bg-blue-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Files className="h-3.5 w-3.5" />
            <span>อัปโหลดหลายไฟล์พร้อมกัน (Bulk Upload)</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {isSelectedYearClosed && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                ปีการศึกษา พ.ศ. {academicYearId} ปิดแล้ว — กรุณาเลือกปีการศึกษาที่เปิดใช้งาน (Open/Reopened)
              </span>
            </div>
          )}

          {activeCategories.length === 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                ยังไม่มีหมวดหมู่เอกสารที่เปิดใช้งานในระบบ กรุณาเปิดปุ่ม
                &ldquo;จัดการหมวดหมู่ &amp; ตั้งค่าไฟล์&rdquo; เพื่อสร้างหมวดหมู่มาตรฐาน 12 รายการก่อน
              </span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Shared Metadata Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="mb-3 font-bold text-slate-800">
              {mode === 'bulk'
                ? 'ข้อมูลพื้นฐานร่วมกันสำหรับทุกไฟล์ในชุดนี้ (Shared Metadata)'
                : 'ขอบเขตและหมวดหมู่เอกสารหลักฐาน'}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Academic Year */}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  ปีการศึกษา <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={busy}
                  value={academicYearId}
                  onChange={(e) => setAcademicYearId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {academicYears.map((y) => (
                    <option key={y.academicYearId} value={y.academicYearId}>
                      พ.ศ. {y.year} ({y.status})
                    </option>
                  ))}
                </select>
              </div>

              {/* Category */}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  หมวดหมู่เอกสาร <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={busy || activeCategories.length === 0}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {activeCategories.length === 0 ? (
                    <option value="">-- ไม่มีหมวดหมู่ที่เปิดใช้งาน --</option>
                  ) : (
                    activeCategories.map((c) => (
                      <option key={c.categoryId} value={c.categoryId}>
                        [{c.categoryCode}] {c.categoryName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Level (Dynamic Conditional Fields per Section 14.4) */}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  ระดับของหลักฐาน (Owner Level) <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={busy}
                  value={level}
                  onChange={(e) =>
                    setLevel(e.target.value as IndicatorOrgLevel)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="UNIVERSITY">
                    {ORG_LEVEL_LABELS_TH.UNIVERSITY}
                  </option>
                  <option value="FACULTY">{ORG_LEVEL_LABELS_TH.FACULTY}</option>
                  <option value="CURRICULUM">
                    {ORG_LEVEL_LABELS_TH.CURRICULUM}
                  </option>
                </select>
              </div>

              {/* Document Date */}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  วันที่ของเอกสาร (Document Date)
                </label>
                <input
                  type="date"
                  disabled={busy}
                  value={documentDate}
                  onChange={(e) => setDocumentDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Conditional Faculty Field (Shown for FACULTY & CURRICULUM) */}
              {(level === 'FACULTY' || level === 'CURRICULUM') && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    คณะ <span className="text-rose-600">*</span>
                  </label>
                  <select
                    disabled={busy || isLoadingOrgs}
                    value={facultyId}
                    onChange={(e) => setFacultyId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {faculties.length === 0 ? (
                      <option value="">-- ไม่พบคณะที่เปิดใช้งานในปีนี้ --</option>
                    ) : (
                      faculties.map((f) => (
                        <option key={f.facultyId} value={f.facultyId}>
                          {f.facultyCode} · {f.facultyNameTH}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* Conditional Curriculum Field (Shown for CURRICULUM only) */}
              {level === 'CURRICULUM' && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    หลักสูตร <span className="text-rose-600">*</span>
                  </label>
                  <select
                    disabled={busy || isLoadingOrgs}
                    value={curriculumId}
                    onChange={(e) => setCurriculumId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {curriculaForFaculty.length === 0 ? (
                      <option value="">-- ไม่พบหลักสูตรภายใต้คณะนี้ --</option>
                    ) : (
                      curriculaForFaculty.map((c) => (
                        <option key={c.curriculumId} value={c.curriculumId}>
                          {c.curriculumCode} · {c.curriculumNameTH}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* SINGLE UPLOAD FORM */}
          {mode === 'single' ? (
            <form
              id="single-evidence-form"
              onSubmit={(e) => void handleSingleSubmit(e)}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">
                    ชื่อเอกสารหลักฐาน (Document Name){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={busy}
                    maxLength={250}
                    value={documentName}
                    onChange={(e) => setDocumentName(e.target.value)}
                    placeholder="เช่น รายงานการประเมินตนเอง (SAR) ประจำปีการศึกษา 2569"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    รหัสหลักฐาน (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    disabled={busy}
                    maxLength={48}
                    value={evidenceCode}
                    onChange={(e) => setEvidenceCode(e.target.value)}
                    placeholder="เว้นว่างเพื่อสร้างอัตโนมัติ"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    คำอธิบายเอกสาร (Description)
                  </label>
                  <textarea
                    rows={2}
                    disabled={busy}
                    maxLength={1000}
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder="ระบุสาระสำคัญหรือขอบเขตเนื้อหาของเอกสาร"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    หมายเหตุเพิ่มเติม (Note)
                  </label>
                  <textarea
                    rows={2}
                    disabled={busy}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="หมายเหตุสำหรับผู้ตรวจสอบหรือหน่วยงาน"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-blue-400'
                }`}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-blue-600" />
                <p className="mt-2 font-semibold text-slate-800">
                  ลากไฟล์มาวางที่นี่ หรือเลือกไฟล์จากเครื่อง
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  รองรับ: {systemConfig.allowedExtensions.join(', ')} · สูงสุด{' '}
                  {systemConfig.maxFileSizeMB} MB ต่อไฟล์ (ไม่อนุญาตไฟล์ Executable)
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-1.5 font-semibold text-blue-700 shadow-sm hover:bg-blue-50">
                  <span>เลือกไฟล์หลักฐาน</span>
                  <input
                    type="file"
                    disabled={busy}
                    accept={acceptAttribute}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      handleSelectSingleFile(f);
                      e.target.value = '';
                    }}
                  />
                </label>

                {singleFile && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileTypeIconBadge
                        extension={
                          singleFile.name.includes('.')
                            ? singleFile.name.slice(singleFile.name.lastIndexOf('.'))
                            : ''
                        }
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {singleFile.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatFileSize(singleFile.size)}
                        </p>
                      </div>
                    </div>
                    {!isSingleUploading && (
                      <button
                        type="button"
                        onClick={() => setSingleFile(null)}
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="ลบไฟล์ที่เลือก"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}

                {isSingleUploading && (
                  <div className="mt-4 space-y-1.5 text-left">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-blue-800">
                      <span>กำลังอัปโหลดไฟล์และบันทึกข้อมูล...</span>
                      <span className="tabular-nums">{singleProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${singleProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </form>
          ) : (
            /* BULK UPLOAD VIEW */
            <div className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  หมายเหตุร่วมสำหรับชุดเอกสารนี้ (Note)
                </label>
                <input
                  type="text"
                  disabled={busy}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น ชุดเอกสารหลักฐาน SAR ประจำปีการศึกษา"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Multi-file Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-blue-400'
                }`}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-blue-600" />
                <p className="mt-2 font-semibold text-slate-800">
                  ลากหลายไฟล์มาวางพร้อมกัน หรือเลือกหลายไฟล์จากเครื่อง
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  รองรับ: {systemConfig.allowedExtensions.join(', ')} · สูงสุด{' '}
                  {systemConfig.maxFileSizeMB} MB ต่อไฟล์
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-1.5 font-semibold text-blue-700 shadow-sm hover:bg-blue-50">
                  <span>เพิ่มไฟล์เข้าคิวอัปโหลด</span>
                  <input
                    type="file"
                    multiple
                    disabled={busy}
                    accept={acceptAttribute}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        addFilesToBulkQueue(e.target.files);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {/* Bulk Summary Banner */}
              {bulkFinished && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-bold text-slate-800">
                    สรุปผลการอัปโหลดทั้งหมด ({bulkSummary.total} ไฟล์):
                  </span>
                  <span className="font-semibold text-emerald-700">
                    สำเร็จ {bulkSummary.success}
                  </span>
                  <span className="font-semibold text-rose-700">
                    ไม่สำเร็จ {bulkSummary.failed}
                  </span>
                  {bulkSummary.cancelled > 0 && (
                    <span className="font-semibold text-amber-700">
                      ยกเลิก {bulkSummary.cancelled}
                    </span>
                  )}
                </div>
              )}

              {/* Queue List */}
              {bulkQueue.length > 0 && (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {bulkQueue.map((item) => (
                    <div key={item.id} className="space-y-1.5 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <FileTypeIconBadge extension={item.extension} />
                          <input
                            type="text"
                            disabled={item.status !== 'pending' || busy}
                            value={item.documentName}
                            onChange={(e) =>
                              setBulkQueue((prev) =>
                                prev.map((q) =>
                                  q.id === item.id
                                    ? { ...q, documentName: e.target.value }
                                    : q
                                )
                              )
                            }
                            aria-label="ชื่อเอกสาร"
                            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {formatFileSize(item.file.size)}
                          </span>
                          {item.status === 'success' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              สำเร็จ
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                              <XCircle className="h-3.5 w-3.5" />
                              ล้มเหลว
                            </span>
                          )}
                          {item.status === 'cancelled' && (
                            <span className="text-[11px] font-semibold text-amber-700">
                              ยกเลิกแล้ว
                            </span>
                          )}
                          {item.status === 'uploading' && (
                            <button
                              type="button"
                              onClick={() => cancelSingleBulkItem(item.id)}
                              className="rounded border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              ยกเลิก
                            </button>
                          )}
                          {(item.status === 'pending' ||
                            item.status === 'error' ||
                            item.status === 'cancelled') &&
                            !isBulkRunning && (
                              <button
                                type="button"
                                onClick={() => cancelSingleBulkItem(item.id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="นำออกจากคิว"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">ไฟล์: {item.file.name}</span>
                        {item.status === 'uploading' && (
                          <span className="font-semibold text-blue-700 tabular-nums">
                            {item.progress}%
                          </span>
                        )}
                      </div>

                      {item.status === 'uploading' && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}

                      {item.errorMessage && (
                        <p className="text-[11px] text-rose-700">
                          เหตุผล: {item.errorMessage}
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
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5">
          <p className="text-[11px] text-slate-500">
            ไฟล์ต้นฉบับจะถูกจัดเก็บใน Authenticated Vault แยกตามปีการศึกษาและระดับ
          </p>
          <div className="flex items-center gap-2">
            {isSingleUploading && (
              <button
                type="button"
                onClick={() => singleAbortRef.current?.abort()}
                className="rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                ยกเลิกการอัปโหลด
              </button>
            )}
            {isBulkRunning && (
              <button
                type="button"
                onClick={cancelAllBulk}
                className="rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                หยุดการอัปโหลดทั้งหมด
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              ปิด
            </button>
            {mode === 'single' ? (
              <button
                type="submit"
                form="single-evidence-form"
                disabled={
                  busy ||
                  isSelectedYearClosed ||
                  activeCategories.length === 0 ||
                  !singleFile
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {isSingleUploading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>อัปโหลดเอกสาร</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  busy ||
                  isSelectedYearClosed ||
                  activeCategories.length === 0 ||
                  bulkSummary.pending === 0
                }
                onClick={() => void handleStartBulkUpload()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {isBulkRunning && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  เริ่มอัปโหลดทั้งหมด ({bulkSummary.pending} ไฟล์)
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
