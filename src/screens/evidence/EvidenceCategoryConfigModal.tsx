import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FolderCog,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createEvidenceCategory,
  saveEvidenceSystemConfig,
  seedDefaultEvidenceCategories,
  setIndicatorEvidenceRequirement,
  updateEvidenceCategory,
} from '../../lib/evidenceService';
import type { UserProfile } from '../../types/auth';
import type { IndicatorDoc } from '../../types/indicatorTarget';
import {
  ALL_SUPPORTED_EVIDENCE_EXTENSIONS,
  EVIDENCE_REQUIREMENT_LABELS_TH,
  type EvidenceCategoryDoc,
  type EvidenceIndicatorRequirementDoc,
  type EvidenceRequirementPolicy,
  type EvidenceSystemConfigDoc,
} from '../../types/evidence';

export interface EvidenceCategoryConfigModalProps {
  categories: EvidenceCategoryDoc[];
  systemConfig: EvidenceSystemConfigDoc;
  indicators: IndicatorDoc[];
  requirements: EvidenceIndicatorRequirementDoc[];
  currentUser: UserProfile;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

type ConfigTab = 'categories' | 'file_policy' | 'indicator_policy';

export function EvidenceCategoryConfigModal({
  categories,
  systemConfig,
  indicators,
  requirements,
  currentUser,
  onClose,
  onSaved,
}: EvidenceCategoryConfigModalProps) {
  const [activeTab, setActiveTab] = useState<ConfigTab>('categories');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Category Form State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSortOrder, setCatSortOrder] = useState<number>(
    categories.length + 1
  );

  // File Config State
  const [selectedExts, setSelectedExts] = useState<string[]>(
    systemConfig.allowedExtensions
  );
  const [maxFileSizeMB, setMaxFileSizeMB] = useState<number>(
    systemConfig.maxFileSizeMB
  );

  // Indicator Requirement Search
  const [indSearch, setIndSearch] = useState('');
  const [savingIndId, setSavingIndId] = useState<string | null>(null);

  const reqMap = new Map(requirements.map((r) => [r.indicatorId, r]));

  const resetCatForm = () => {
    setEditingCatId(null);
    setCatCode('');
    setCatName('');
    setCatNameEn('');
    setCatDesc('');
    setCatSortOrder(categories.length + 1);
  };

  const handleSeed12 = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await seedDefaultEvidenceCategories(currentUser);
      await onSaved('สร้างหมวดหมู่เอกสารมาตรฐาน 12 รายการใน Firestore เรียบร้อยแล้ว');
      setNotice('สร้างหมวดหมู่มาตรฐานเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างหมวดหมู่ได้');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editingCatId) {
        const current = categories.find((c) => c.categoryId === editingCatId);
        await updateEvidenceCategory(currentUser, editingCatId, {
          categoryCode: catCode,
          categoryName: catName,
          categoryNameEn: catNameEn,
          description: catDesc,
          sortOrder: catSortOrder,
          status: current?.status ?? 'active',
        });
        await onSaved(`บันทึกการแก้ไขหมวดหมู่ "${catName}" เรียบร้อยแล้ว`);
        setNotice(`แก้ไขหมวดหมู่ "${catName}" เรียบร้อยแล้ว`);
      } else {
        await createEvidenceCategory(currentUser, {
          categoryCode: catCode,
          categoryName: catName,
          categoryNameEn: catNameEn,
          description: catDesc,
          sortOrder: catSortOrder,
        });
        await onSaved(`เพิ่มหมวดหมู่เอกสาร "${catName}" เรียบร้อยแล้ว`);
        setNotice(`เพิ่มหมวดหมู่ "${catName}" เรียบร้อยแล้ว`);
      }
      resetCatForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกหมวดหมู่ได้');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCategoryStatus = async (cat: EvidenceCategoryDoc) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const nextStatus = cat.status === 'active' ? 'inactive' : 'active';
      await updateEvidenceCategory(currentUser, cat.categoryId, {
        categoryCode: cat.categoryCode,
        categoryName: cat.categoryName,
        categoryNameEn: cat.categoryNameEn,
        description: cat.description,
        sortOrder: cat.sortOrder,
        status: nextStatus,
      });
      await onSaved(
        `${nextStatus === 'active' ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}หมวดหมู่ "${cat.categoryName}" เรียบร้อยแล้ว (เอกสารเดิมยังคงอยู่ครบถ้วน)`
      );
      setNotice(
        `อัปเดตสถานะหมวดหมู่ "${cat.categoryName}" เป็น ${nextStatus} เรียบร้อยแล้ว`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะได้');
    } finally {
      setBusy(false);
    }
  };

  const toggleExtension = (ext: string) => {
    setSelectedExts((prev) =>
      prev.includes(ext) ? prev.filter((e) => e !== ext) : [...prev, ext]
    );
  };

  const handleSaveFileConfig = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await saveEvidenceSystemConfig(currentUser, {
        allowedExtensions: selectedExts,
        maxFileSizeMB,
      });
      await onSaved('บันทึกการตั้งค่าประเภทไฟล์และขนาดสูงสุดเรียบร้อยแล้ว');
      setNotice('บันทึก System Configuration เรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeIndicatorPolicy = async (
    ind: IndicatorDoc,
    policy: EvidenceRequirementPolicy
  ) => {
    setSavingIndId(ind.indicatorId);
    setError(null);
    setNotice(null);
    try {
      await setIndicatorEvidenceRequirement(currentUser, {
        indicatorId: ind.indicatorId,
        requirement: policy,
        note: reqMap.get(ind.indicatorId)?.note ?? '',
      });
      await onSaved(
        `กำหนดนโยบายหลักฐานสำหรับตัวชี้วัด ${ind.indicatorCode} เป็น ${policy} เรียบร้อยแล้ว`
      );
      setNotice(`อัปเดตนโยบายตัวชี้วัด ${ind.indicatorCode} แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตนโยบายได้');
    } finally {
      setSavingIndId(null);
    }
  };

  const filteredIndicators = indicators.filter((ind) => {
    const q = indSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ind.indicatorCode.toLowerCase().includes(q) ||
      ind.indicatorName.toLowerCase().includes(q)
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-config-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3
              id="evidence-config-title"
              className="text-base font-bold text-slate-900"
            >
              จัดการหมวดหมู่เอกสาร &amp; ตั้งค่าระบบหลักฐาน (Admin Configuration)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              จัดการหมวดหมู่แบบ Dynamic ใน Firestore, กำหนดประเภท/ขนาดไฟล์ และนโยบายความจำเป็นของหลักฐานรายตัวชี้วัด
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

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('categories');
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'categories'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FolderCog className="h-3.5 w-3.5" />
            <span>หมวดหมู่เอกสาร ({categories.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('file_policy');
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'file_policy'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>ตั้งค่าไฟล์ที่อนุญาต &amp; ขนาดสูงสุด</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('indicator_policy');
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'indicator_policy'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>นโยบายหลักฐานรายตัวชี้วัด</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* TAB 1: CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                <div>
                  <p className="font-bold text-slate-900">
                    หมวดหมู่เอกสารหลักฐานใน Firestore (Dynamic Categories)
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    สามารถเพิ่ม แก้ไข หรือปิดใช้งานได้โดยไม่กระทบเอกสารที่อัปโหลดไปแล้ว
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSeed12()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>สร้างหมวดหมู่มาตรฐาน 12 รายการ</span>
                </button>
              </div>

              {/* Add / Edit Category Form */}
              <form
                onSubmit={(e) => void handleSaveCategory(e)}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-bold text-slate-800">
                    {editingCatId
                      ? 'แก้ไขหมวดหมู่เอกสาร'
                      : 'เพิ่มหมวดหมู่เอกสารใหม่'}
                  </p>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={resetCatForm}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      ยกเลิกการแก้ไข
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      รหัสหมวดหมู่ <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={catCode}
                      onChange={(e) => setCatCode(e.target.value)}
                      placeholder="เช่น CAT-NEW"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      ชื่อหมวดหมู่ (ไทย) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="เช่น ความร่วมมือกับภาคอุตสาหกรรม"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      ชื่อภาษาอังกฤษ
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={catNameEn}
                      onChange={(e) => setCatNameEn(e.target.value)}
                      placeholder="Industry Partnership"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      ลำดับแสดงผล
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={catSortOrder}
                      onChange={(e) =>
                        setCatSortOrder(parseInt(e.target.value, 10) || 0)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <label className="mb-1 block font-semibold text-slate-700">
                      คำอธิบาย
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      placeholder="ตัวอย่างเอกสารที่อยู่ในหมวดหมู่นี้"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{editingCatId ? 'บันทึกการแก้ไข' : 'เพิ่มหมวดหมู่'}</span>
                  </button>
                </div>
              </form>

              {/* Category Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">ลำดับ</th>
                      <th className="px-3 py-2">รหัส</th>
                      <th className="px-3 py-2">ชื่อหมวดหมู่</th>
                      <th className="px-3 py-2">สถานะ</th>
                      <th className="px-3 py-2 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categories.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          ยังไม่มีหมวดหมู่เอกสารในฐานข้อมูล กดปุ่ม
                          &ldquo;สร้างหมวดหมู่มาตรฐาน 12 รายการ&rdquo; เพื่อเริ่มต้น
                        </td>
                      </tr>
                    ) : (
                      categories.map((cat) => (
                        <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 tabular-nums text-slate-600">
                            {cat.sortOrder}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-blue-800">
                            {cat.categoryCode}
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-slate-900">
                              {cat.categoryName}
                            </p>
                            {cat.categoryNameEn && (
                              <p className="text-[11px] text-slate-500">
                                {cat.categoryNameEn}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                cat.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {cat.status === 'active' ? 'ใช้งาน' : 'ปิดใช้งาน'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingCatId(cat.categoryId);
                                  setCatCode(cat.categoryCode);
                                  setCatName(cat.categoryName);
                                  setCatNameEn(cat.categoryNameEn);
                                  setCatDesc(cat.description);
                                  setCatSortOrder(cat.sortOrder);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3" />
                                แก้ไข
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleToggleCategoryStatus(cat)}
                                className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                              >
                                {cat.status === 'active'
                                  ? 'ปิดใช้งาน'
                                  : 'เปิดใช้งาน'}
                              </button>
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

          {/* TAB 2: FILE POLICY */}
          {activeTab === 'file_policy' && (
            <form
              onSubmit={(e) => void handleSaveFileConfig(e)}
              className="space-y-4"
            >
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-emerald-950">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="font-bold">
                    การป้องกันความปลอดภัยระดับเซิร์ฟเวอร์ (Active Server Validation)
                  </p>
                  <p className="mt-0.5">
                    ระบบบล็อกไฟล์ Executable และ Script อันตรายทั้งหมด (เช่น .exe, .sh, .bat, .js, .php, .html, .svg)
                    พร้อมตรวจ Magic Bytes ทุกครั้งที่อัปโหลดโดยไม่สามารถปิดการป้องกันนี้ได้
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="font-bold text-slate-900">
                  ประเภทไฟล์ที่อนุญาตให้อัปโหลด (Allowed File Extensions)
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ALL_SUPPORTED_EVIDENCE_EXTENSIONS.map((ext) => {
                    const checked = selectedExts.includes(ext);
                    return (
                      <label
                        key={ext}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs font-semibold transition ${
                          checked
                            ? 'border-blue-400 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExtension(ext)}
                          className="h-3.5 w-3.5 accent-blue-700"
                        />
                        <span>{ext}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <label className="block font-bold text-slate-900">
                  ขนาดไฟล์สูงสุดต่อไฟล์ (MB) — อนุญาต 1 ถึง 50 MB
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxFileSizeMB}
                    onChange={(e) =>
                      setMaxFileSizeMB(
                        Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1))
                      )
                    }
                    className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold tabular-nums text-slate-900"
                  />
                  <span className="text-slate-600">MB ต่อไฟล์</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>บันทึกการตั้งค่าไฟล์</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: INDICATOR EVIDENCE REQUIREMENT POLICY */}
          {activeTab === 'indicator_policy' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-700">
                <p className="font-bold text-slate-900">
                  นโยบายความจำเป็นในการแนบเอกสารหลักฐานรายตัวชี้วัด
                </p>
                <p className="mt-0.5">
                  ค่าเริ่มต้นของทุกตัวชี้วัดคือ <strong>Optional</strong>{' '}
                  (ระบบไม่บังคับว่าทุกตัวชี้วัดต้องแนบหลักฐานโดยอัตโนมัติ)
                  สามารถเลือกกำหนดเป็น <strong>Not Required</strong> สำหรับตัวชี้วัดที่ไม่ต้องแนบเอกสารได้
                </p>
              </div>

              <input
                type="search"
                value={indSearch}
                onChange={(e) => setIndSearch(e.target.value)}
                placeholder="ค้นหารหัสหรือชื่อตัวชี้วัด..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />

              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">รหัสตัวชี้วัด</th>
                      <th className="px-3 py-2">ชื่อตัวชี้วัด</th>
                      <th className="px-3 py-2">นโยบายเอกสารหลักฐาน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredIndicators.map((ind) => {
                      const currentPolicy: EvidenceRequirementPolicy =
                        reqMap.get(ind.indicatorId)?.requirement ?? 'OPTIONAL';
                      return (
                        <tr key={ind.indicatorId}>
                          <td className="px-3 py-2 font-mono font-semibold text-blue-800">
                            {ind.indicatorCode}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {ind.indicatorName}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              disabled={savingIndId === ind.indicatorId}
                              value={currentPolicy}
                              onChange={(e) =>
                                void handleChangeIndicatorPolicy(
                                  ind,
                                  e.target.value as EvidenceRequirementPolicy
                                )
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                            >
                              {(
                                ['OPTIONAL', 'REQUIRED', 'NOT_REQUIRED'] as const
                              ).map((policy) => (
                                <option key={policy} value={policy}>
                                  {EVIDENCE_REQUIREMENT_LABELS_TH[policy]}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
