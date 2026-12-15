import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Link2,
  Loader2,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  createEvidenceWithInitialVersion,
  getEvidenceSystemConfig,
  linkEvidenceToIndicator,
  linkEvidenceToPerformanceRecord,
  listEvidenceCategories,
} from '../../lib/evidenceService';
import {
  formatFileSize,
  validateEvidenceFileClient,
} from '../../lib/evidenceStorageClient';
import type { UserProfile } from '../../types/auth';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorDoc,
} from '../../types/indicatorTarget';
import type { PerformanceRecordDoc } from '../../types/performance';
import {
  DEFAULT_EVIDENCE_CONFIG,
  type EvidenceCategoryDoc,
  type EvidenceDocumentDoc,
  type EvidencePerformanceLinkDoc,
  type EvidenceSystemConfigDoc,
} from '../../types/evidence';
import { EvidenceStatusBadge, FileTypeIconBadge } from './EvidenceBadges';

export interface PerformanceEvidenceLinkerModalProps {
  record: PerformanceRecordDoc;
  indicator: IndicatorDoc | null;
  availableDocs: EvidenceDocumentDoc[];
  existingLinks: EvidencePerformanceLinkDoc[];
  currentUser: UserProfile;
  onClose: () => void;
  onLinked: (message: string) => Promise<void>;
}

export function PerformanceEvidenceLinkerModal({
  record,
  indicator,
  availableDocs,
  existingLinks,
  currentUser,
  onClose,
  onLinked,
}: PerformanceEvidenceLinkerModalProps) {
  const [tab, setTab] = useState<'existing' | 'upload'>('existing');
  const [search, setSearch] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [confirmCrossLevel, setConfirmCrossLevel] = useState<boolean>(false);

  // Upload & link form
  const [categories, setCategories] = useState<EvidenceCategoryDoc[]>([]);
  const [systemConfig, setSystemConfig] = useState<EvidenceSystemConfigDoc>({
    ...DEFAULT_EVIDENCE_CONFIG,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [docName, setDocName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadMeta = async () => {
      try {
        const [cats, cfg] = await Promise.all([
          listEvidenceCategories(),
          getEvidenceSystemConfig(),
        ]);
        if (!active) return;
        const activeCats = cats.filter((c) => c.status === 'active');
        setCategories(activeCats);
        setSystemConfig(cfg);
        if (activeCats.length > 0) setCategoryId(activeCats[0].categoryId);
      } catch {
        // non-blocking
      }
    };
    void loadMeta();
    return () => {
      active = false;
    };
  }, []);

  const linkedDocIds = useMemo(
    () =>
      new Set(
        existingLinks
          .filter((l) => l.status === 'active' && l.recordId === record.recordId)
          .map((l) => l.evidenceId)
      ),
    [existingLinks, record.recordId]
  );

  const eligibleExistingDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableDocs.filter((d) => {
      if (d.status === 'Inactive') return false;
      if (d.academicYearId !== record.academicYearId) return false;
      const levelOk =
        d.level === 'UNIVERSITY' ||
        (d.level === record.level &&
          ((d.level === 'FACULTY' && d.facultyId === record.facultyId) ||
            (d.level === 'CURRICULUM' &&
              d.curriculumId === record.curriculumId)));
      if (!levelOk) return false;
      if (!q) return true;
      return (
        d.documentName.toLowerCase().includes(q) ||
        d.evidenceCode.toLowerCase().includes(q) ||
        d.currentFileName.toLowerCase().includes(q)
      );
    });
  }, [availableDocs, record, search]);

  const selectedDoc = useMemo(
    () => availableDocs.find((d) => d.evidenceId === selectedDocId) ?? null,
    [availableDocs, selectedDocId]
  );

  const isCrossLevel =
    selectedDoc !== null && selectedDoc.level !== record.level;

  const handleLinkExisting = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) {
      setError('กรุณาเลือกเอกสารหลักฐานที่ต้องการเชื่อมโยง');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await linkEvidenceToPerformanceRecord(currentUser, {
        evidenceDoc: selectedDoc,
        record,
        confirmCrossLevel,
      });
      // Also link to the Indicator if available and not already linked (best-effort)
      if (indicator) {
        try {
          await linkEvidenceToIndicator(currentUser, {
            evidenceDoc: selectedDoc,
            indicator,
            targetLevel: record.level,
            targetFacultyId: record.facultyId,
            targetCurriculumId: record.curriculumId,
            confirmCrossLevel,
          });
        } catch {
          // Already linked to indicator — ignore duplicate
        }
      }
      await onLinked(
        `เชื่อมโยงเอกสาร "${selectedDoc.documentName}" กับรายการผลการดำเนินงานเรียบร้อยแล้ว`
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมโยงเอกสารได้'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAndLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('กรุณาเลือกไฟล์เอกสาร');
      return;
    }
    const check = validateEvidenceFileClient(file, systemConfig);
    if (!check.valid) {
      setError(check.errorTh);
      return;
    }
    if (!categoryId) {
      setError('กรุณาสร้างหมวดหมู่เอกสารในคลังเอกสารหลักฐานก่อนอัปโหลด');
      return;
    }

    setBusy(true);
    setError(null);
    setProgress(5);
    try {
      const { doc: createdDoc } = await createEvidenceWithInitialVersion(
        currentUser,
        {
          file,
          documentName:
            docName.trim() ||
            (file.name.includes('.')
              ? file.name.slice(0, file.name.lastIndexOf('.'))
              : file.name),
          documentDescription: docDesc.trim(),
          categoryId,
          academicYearId: record.academicYearId,
          level: record.level,
          facultyId: record.facultyId,
          curriculumId: record.curriculumId,
          documentDate: new Date().toISOString().slice(0, 10),
          note: `อัปโหลดจากหน้าผลการดำเนินงาน (${record.recordId})`,
          systemConfig,
          onProgress: (pct) => setProgress(pct),
        }
      );

      await linkEvidenceToPerformanceRecord(currentUser, {
        evidenceDoc: createdDoc,
        record,
      });
      if (indicator) {
        try {
          await linkEvidenceToIndicator(currentUser, {
            evidenceDoc: createdDoc,
            indicator,
            targetLevel: record.level,
            targetFacultyId: record.facultyId,
            targetCurriculumId: record.curriculumId,
          });
        } catch {
          // non-blocking
        }
      }
      await onLinked(
        `อัปโหลดและเชื่อมโยงเอกสาร "${createdDoc.documentName}" เรียบร้อยแล้ว`
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดและเชื่อมโยงเอกสารได้'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perf-ev-linker-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3
              id="perf-ev-linker-title"
              className="text-base font-bold text-slate-900"
            >
              เพิ่มเอกสารหลักฐานประกอบผลการดำเนินงาน
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {indicator?.indicatorCode ?? record.indicatorId} ·{' '}
              {ORG_LEVEL_LABELS_TH[record.level]} · ปีการศึกษา พ.ศ.{' '}
              {record.academicYearId}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setTab('existing');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'existing'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>เลือกจากคลังเอกสารที่มีอยู่ ({eligibleExistingDocs.length})</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setTab('upload');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'upload'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>อัปโหลดเอกสารใหม่และเชื่อมโยงทันที</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'existing' ? (
            <form
              id="link-existing-evidence-form"
              onSubmit={(e) => void handleLinkExisting(e)}
              className="space-y-3"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อเอกสาร รหัสหลักฐาน หรือชื่อไฟล์..."
                  className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs"
                />
              </div>

              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                {eligibleExistingDocs.length === 0 ? (
                  <p className="p-6 text-center text-slate-500">
                    ไม่พบเอกสารในคลังกลางสำหรับปีการศึกษาและขอบเขตนี้
                    สามารถสลับไปยังแท็บ &ldquo;อัปโหลดเอกสารใหม่และเชื่อมโยงทันที&rdquo; ได้
                  </p>
                ) : (
                  eligibleExistingDocs.map((d) => {
                    const alreadyLinked = linkedDocIds.has(d.evidenceId);
                    const isSelected = selectedDocId === d.evidenceId;
                    return (
                      <label
                        key={d.evidenceId}
                        className={`flex cursor-pointer items-start gap-2.5 p-3 transition ${
                          alreadyLinked
                            ? 'cursor-not-allowed bg-slate-50 opacity-60'
                            : isSelected
                              ? 'bg-blue-50/70'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="existingEvidence"
                          disabled={alreadyLinked}
                          checked={isSelected}
                          onChange={() => {
                            setSelectedDocId(d.evidenceId);
                            setConfirmCrossLevel(false);
                          }}
                          className="mt-1 accent-blue-700"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-blue-800">
                              {d.evidenceCode}
                            </span>
                            <FileTypeIconBadge
                              extension={d.currentFileExtension}
                            />
                            <EvidenceStatusBadge status={d.status} />
                            {d.level !== record.level && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                ระดับมหาวิทยาลัย (Cross-Level)
                              </span>
                            )}
                            {alreadyLinked && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                เชื่อมโยงแล้ว
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-semibold text-slate-900">
                            {d.documentName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {d.currentFileName} ({formatFileSize(d.currentFileSize)}) ·
                            v{d.currentVersionNumber}
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              {isCrossLevel && (
                <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-950">
                  <input
                    type="checkbox"
                    checked={confirmCrossLevel}
                    onChange={(e) => setConfirmCrossLevel(e.target.checked)}
                    className="mt-0.5 accent-amber-700"
                  />
                  <span>
                    <strong>ยืนยันการเชื่อมโยงข้ามระดับ (Cross-Level):</strong>{' '}
                    เอกสารนี้เป็นหลักฐานระดับมหาวิทยาลัย ระบบจะนำไปใช้ประกอบผลการดำเนินงานระดับ{' '}
                    {ORG_LEVEL_LABELS_TH[record.level]} โดย
                    <strong>ไม่เปลี่ยนระดับเจ้าของเอกสารเดิม</strong>
                  </span>
                </label>
              )}
            </form>
          ) : (
            <form
              id="upload-and-link-evidence-form"
              onSubmit={(e) => void handleUploadAndLink(e)}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  ชื่อเอกสารหลักฐาน <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="ระบุชื่อเอกสารหลักฐาน"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  หมวดหมู่เอกสาร <span className="text-rose-600">*</span>
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {categories.length === 0 ? (
                    <option value="">
                      -- ยังไม่มีหมวดหมู่ (กรุณาสร้างในเมนูคลังเอกสารหลักฐาน) --
                    </option>
                  ) : (
                    categories.map((c) => (
                      <option key={c.categoryId} value={c.categoryId}>
                        [{c.categoryCode}] {c.categoryName}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  คำอธิบายเอกสาร
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={docDesc}
                  onChange={(e) => setDocDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  ไฟล์เอกสารหลักฐาน <span className="text-rose-600">*</span>
                </label>
                <input
                  type="file"
                  accept={systemConfig.allowedExtensions.join(',')}
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setFile(f);
                    if (f && !docName.trim()) {
                      setDocName(
                        f.name.includes('.')
                          ? f.name.slice(0, f.name.lastIndexOf('.'))
                          : f.name
                      );
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  รองรับ: {systemConfig.allowedExtensions.join(', ')} · สูงสุด{' '}
                  {systemConfig.maxFileSizeMB} MB
                </p>
              </div>
              {progress > 0 && progress < 100 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ยกเลิก
          </button>
          {tab === 'existing' ? (
            <button
              type="submit"
              form="link-existing-evidence-form"
              disabled={
                busy ||
                !selectedDoc ||
                (isCrossLevel && !confirmCrossLevel)
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>ยืนยันเชื่อมโยงเอกสาร</span>
            </button>
          ) : (
            <button
              type="submit"
              form="upload-and-link-evidence-form"
              disabled={busy || !file || !categoryId}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5" />
              )}
              <span>อัปโหลดและเชื่อมโยงทันที</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
