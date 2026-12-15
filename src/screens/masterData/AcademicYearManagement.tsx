import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  closeAcademicYear,
  createAcademicYear,
  extractErrorMessageTh,
  formatThaiDateTime,
  listAcademicYears,
  listCurriculumYearRecords,
  listFacultyYearRecords,
  listMasterAuditLogs,
  reopenAcademicYear,
  updateAcademicYearName,
} from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
  MasterAuditLogDoc,
} from '../../types/masterData';
import {
  AcademicYearStatusBadge,
  AuditLogListPanel,
} from './MasterDataShared';

export interface AcademicYearManagementProps {
  currentAdmin: UserProfile;
}

export function AcademicYearManagement({
  currentAdmin,
}: AcademicYearManagementProps) {
  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [facultyYearRecords, setFacultyYearRecords] = useState<
    FacultyYearRecordDoc[]
  >([]);
  const [curriculumYearRecords, setCurriculumYearRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<MasterAuditLogDoc[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Create Year Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newYearInput, setNewYearInput] = useState('2569');
  const [newYearName, setNewYearName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Name Modal State
  const [editingYear, setEditingYear] = useState<AcademicYearDoc | null>(null);
  const [editNameInput, setEditNameInput] = useState('');

  // Close Year Confirmation Modal
  const [closingYear, setClosingYear] = useState<AcademicYearDoc | null>(null);

  // Reopen Year Confirmation Modal (Mandatory Reason)
  const [reopeningYear, setReopeningYear] = useState<AcademicYearDoc | null>(
    null
  );
  const [reopenReasonInput, setReopenReasonInput] = useState('');

  // View Details Modal
  const [viewingYear, setViewingYear] = useState<AcademicYearDoc | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [yearList, facRecords, curRecords, logs] = await Promise.all([
        listAcademicYears(),
        listFacultyYearRecords(),
        listCurriculumYearRecords(),
        listMasterAuditLogs({ entityType: 'academicYear' }),
      ]);
      setYears(yearList);
      setFacultyYearRecords(facRecords);
      setCurriculumYearRecords(curRecords);
      setAuditLogs(logs);
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถโหลดข้อมูลปีการศึกษาได้ กรุณาลองใหม่อีกครั้ง')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Count active faculties & curricula per year
  const countsByYear = useMemo(() => {
    const map = new Map<string, { activeFaculties: number; activeCurricula: number }>();
    for (const y of years) {
      map.set(y.academicYearId, { activeFaculties: 0, activeCurricula: 0 });
    }
    for (const f of facultyYearRecords) {
      if (!f.isActive) continue;
      const entry = map.get(f.academicYearId);
      if (entry) entry.activeFaculties += 1;
    }
    for (const c of curriculumYearRecords) {
      if (!c.isActive) continue;
      const entry = map.get(c.academicYearId);
      if (entry) entry.activeCurricula += 1;
    }
    return map;
  }, [years, facultyYearRecords, curriculumYearRecords]);

  const handleCreateYear = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const yr = Number(newYearInput.trim());
      await createAcademicYear(currentAdmin, {
        year: yr,
        name: newYearName.trim() || `ปีการศึกษา ${yr}`,
      });
      setShowCreateModal(false);
      setNewYearName('');
      setSuccessMessage(`สร้างปีการศึกษา พ.ศ. ${yr} สถานะ Open เรียบร้อยแล้ว`);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถสร้างปีการศึกษาได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateName = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingYear) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateAcademicYearName(
        currentAdmin,
        editingYear.academicYearId,
        editNameInput
      );
      setSuccessMessage(
        `อัปเดตชื่อปีการศึกษา พ.ศ. ${editingYear.academicYearId} เรียบร้อยแล้ว`
      );
      setEditingYear(null);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถแก้ไขชื่อปีการศึกษาได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCloseYear = async () => {
    if (!closingYear) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await closeAcademicYear(currentAdmin, closingYear.academicYearId);
      setSuccessMessage(
        `ปิดปีการศึกษา พ.ศ. ${closingYear.academicYearId} ทั้งปีเรียบร้อยแล้ว (ข้อมูลคณะ หลักสูตร และอาจารย์ในปีนี้ถูกล็อก)`
      );
      setClosingYear(null);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถปิดปีการศึกษาได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReopenYear = async (e: FormEvent) => {
    e.preventDefault();
    if (!reopeningYear) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await reopenAcademicYear(
        currentAdmin,
        reopeningYear.academicYearId,
        reopenReasonInput
      );
      setSuccessMessage(
        `เปิดปีการศึกษา พ.ศ. ${reopeningYear.academicYearId} ใหม่ (Reopened) พร้อมบันทึกเหตุผลใน Audit Log เรียบร้อยแล้ว`
      );
      setReopeningYear(null);
      setReopenReasonInput('');
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปิดปีการศึกษาใหม่ได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const viewingYearLogs = useMemo(() => {
    if (!viewingYear) return [];
    return auditLogs.filter((l) => l.academicYearId === viewingYear.academicYearId);
  }, [auditLogs, viewingYear]);

  const openCount = years.filter((y) => y.status === 'Open').length;
  const closedCount = years.filter((y) => y.status === 'Closed').length;
  const reopenedCount = years.filter((y) => y.status === 'Reopened').length;

  return (
    <div className="space-y-6">
      {/* Action Bar & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <CalendarDays aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการปีการศึกษา (Academic Year Management)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              รองรับปีการศึกษา พ.ศ. และกฎ <span className="font-semibold text-slate-800">Whole-Year Closure</span> — การปิดปีการศึกษาจะล็อกทุกคณะ ทุกหลักสูตร และข้อมูลอาจารย์ในปีนั้นทั้งระบบ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรช</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const suggested =
                years.length > 0 ? String(years[0].year + 1) : '2569';
              setNewYearInput(suggested);
              setNewYearName(`ปีการศึกษา ${suggested}`);
              setErrorMessage(null);
              setShowCreateModal(true);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>เพิ่มปีการศึกษา (พ.ศ.)</span>
          </button>
        </div>
      </div>

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">ปีการศึกษาทั้งหมด</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {years.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">สถานะ Open</p>
          <p className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
            {openCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">สถานะ Closed (ล็อกทั้งปี)</p>
          <p className="mt-1 text-2xl font-bold text-slate-700 tabular-nums">
            {closedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">สถานะ Reopened</p>
          <p className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
            {reopenedCount}
          </p>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Academic Years Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            รายการปีการศึกษาในฐานข้อมูล Firestore
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ปีการศึกษา (พ.ศ.)</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-right">จำนวนคณะ (Active)</th>
                <th className="px-4 py-3 text-right">จำนวนหลักสูตร (Active)</th>
                <th className="px-4 py-3">วันที่สร้าง</th>
                <th className="px-4 py-3">วันที่แก้ไขล่าสุด</th>
                <th className="px-4 py-3">ผู้ดำเนินการล่าสุด</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    กำลังโหลดข้อมูลปีการศึกษา...
                  </td>
                </tr>
              ) : years.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    ยังไม่มีปีการศึกษาในระบบ กรุณากดปุ่ม &ldquo;เพิ่มปีการศึกษา (พ.ศ.)&rdquo; เพื่อเริ่มต้น
                  </td>
                </tr>
              ) : (
                years.map((item) => {
                  const counts = countsByYear.get(item.academicYearId) ?? {
                    activeFaculties: 0,
                    activeCurricula: 0,
                  };
                  const isClosed = item.status === 'Closed';

                  return (
                    <tr
                      key={item.academicYearId}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900 tabular-nums">
                          พ.ศ. {item.academicYearId}
                        </p>
                        <p className="text-xs text-slate-500">{item.name}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <AcademicYearStatusBadge status={item.status} />
                        {item.status === 'Reopened' && item.reopenReason && (
                          <p
                            title={item.reopenReason}
                            className="mt-1 max-w-[220px] truncate text-[11px] text-amber-800"
                          >
                            เหตุผล: {item.reopenReason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-slate-800 tabular-nums">
                        {counts.activeFaculties}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-slate-800 tabular-nums">
                        {counts.activeCurricula}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatThaiDateTime(item.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatThaiDateTime(item.updatedAt)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                        {item.updatedBy.slice(0, 14)}
                        {item.updatedBy.length > 14 ? '…' : ''}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingYear(item)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingYear(item);
                                setEditNameInput(item.name);
                              }}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          )}

                          {!isClosed ? (
                            <button
                              type="button"
                              onClick={() => setClosingYear(item)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                            >
                              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Close Year</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReopeningYear(item);
                                setReopenReasonInput('');
                              }}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Reopen Year</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Academic Year Audit Trail */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          ประวัติการจัดการปีการศึกษา (Audit Trail ล่าสุด)
        </h3>
        <AuditLogListPanel
          logs={auditLogs.slice(0, 10)}
          emptyMessage="ยังไม่มีประวัติการสร้าง ปิด หรือเปิดปีการศึกษา"
        />
      </section>

      {/* ==================== MODAL: CREATE ACADEMIC YEAR ==================== */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มปีการศึกษาใหม่"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                เพิ่มปีการศึกษาใหม่ (พ.ศ.)
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateYear(e)} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="new-year-be"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ปีการศึกษา พ.ศ. (ตัวเลข 4 หลัก) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="new-year-be"
                  type="number"
                  min={2500}
                  max={2700}
                  required
                  value={newYearInput}
                  onChange={(e) => {
                    setNewYearInput(e.target.value);
                    setNewYearName(e.target.value ? `ปีการศึกษา ${e.target.value}` : '');
                  }}
                  placeholder="เช่น 2569"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  ระบบป้องกันการสร้างปีการศึกษาซ้ำอัตโนมัติ และตั้งสถานะเริ่มต้นเป็น Open
                </p>
              </div>

              <div>
                <label
                  htmlFor="new-year-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อแสดงผลปีการศึกษา <span className="text-rose-600">*</span>
                </label>
                <input
                  id="new-year-name"
                  type="text"
                  required
                  maxLength={120}
                  value={newYearName}
                  onChange={(e) => setNewYearName(e.target.value)}
                  placeholder="เช่น ปีการศึกษา 2569"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'สร้างปีการศึกษา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT ACADEMIC YEAR NAME ==================== */}
      {editingYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขข้อมูลปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                แก้ไขชื่อปีการศึกษา พ.ศ. {editingYear.academicYearId}
              </h3>
              <button
                type="button"
                onClick={() => setEditingYear(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleUpdateName(e)} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-year-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อแสดงผลปีการศึกษา <span className="text-rose-600">*</span>
                </label>
                <input
                  id="edit-year-name"
                  type="text"
                  required
                  maxLength={120}
                  value={editNameInput}
                  onChange={(e) => setEditNameInput(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingYear(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CONFIRM CLOSE YEAR (WHOLE-YEAR CLOSURE) ==================== */}
      {closingYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการปิดปีการศึกษาทั้งปี"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-rose-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ยืนยันการปิดปีการศึกษา พ.ศ. {closingYear.academicYearId} ทั้งปี
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  การปิดปีการศึกษาเป็นแบบ <span className="font-semibold text-slate-900">Whole-Year Closure</span> เมื่อดำเนินการแล้ว ระบบจะล็อกข้อมูลต่อไปนี้สำหรับปีการศึกษา พ.ศ. {closingYear.academicYearId} ทั้งหมด (บังคับทั้งหน้าจอ UI และ Firestore Security Rules):
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                  <li>ไม่สามารถเพิ่ม แก้ไข หรือปิดการใช้งานคณะในปีการศึกษานี้ได้</li>
                  <li>ไม่สามารถเพิ่ม แก้ไข หรือปิดการใช้งานหลักสูตรในปีการศึกษานี้ได้</li>
                  <li>ไม่สามารถแก้ไขสถานะประจำปีหรือผูกอาจารย์เข้าหลักสูตรในปีการศึกษานี้ได้</li>
                  <li>หากต้องการแก้ไขในภายหลัง ต้องทำรายการ &ldquo;Reopen Year&rdquo; พร้อมระบุเหตุผล</li>
                </ul>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setClosingYear(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmCloseYear()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{isSubmitting ? 'กำลังปิดปีการศึกษา...' : 'ยืนยันปิดปีการศึกษาทั้งปี'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REOPEN YEAR (MANDATORY REASON) ==================== */}
      {reopeningYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เปิดปีการศึกษาใหม่พร้อมระบุเหตุผล"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <RotateCcw className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    เปิดปีการศึกษา พ.ศ. {reopeningYear.academicYearId} ใหม่ (Reopen Year)
                  </h3>
                  <p className="text-xs text-slate-500">
                    จำเป็นต้องระบุเหตุผล และระบบจะบันทึกประวัติใน Audit Log
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReopeningYear(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleConfirmReopenYear(e)}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="reopen-reason-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  เหตุผลการเปิดปีการศึกษาใหม่ (Reopen Reason){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="reopen-reason-input"
                  rows={3}
                  required
                  minLength={3}
                  maxLength={500}
                  value={reopenReasonInput}
                  onChange={(e) => setReopenReasonInput(e.target.value)}
                  placeholder="ระบุเหตุผลที่ต้องเปิดแก้ไขข้อมูลในปีการศึกษาที่ปิดแล้ว เช่น ปรับปรุงรายชื่ออาจารย์ผู้รับผิดชอบหลักสูตรตามมติสภามหาวิทยาลัย"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  ความยาวขั้นต่ำ 3 ตัวอักษร (บังคับตรวจทั้ง UI และ Firestore Security Rules)
                </p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReopeningYear(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || reopenReasonInput.trim().length < 3}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? 'กำลังดำเนินการ...' : 'ยืนยัน Reopen ปีการศึกษา'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: VIEW DETAILS & HISTORY ==================== */}
      {viewingYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  รายละเอียดปีการศึกษา พ.ศ. {viewingYear.academicYearId}
                </h3>
                <p className="text-xs text-slate-500">{viewingYear.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingYear(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">สถานะปัจจุบัน</p>
                <div className="mt-1">
                  <AcademicYearStatusBadge status={viewingYear.status} />
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-[11px] text-slate-500">วันที่สร้าง / แก้ไขล่าสุด</p>
                <p className="mt-1 font-medium text-slate-800 tabular-nums">
                  สร้าง: {formatThaiDateTime(viewingYear.createdAt)}
                </p>
                <p className="mt-0.5 text-slate-600 tabular-nums">
                  แก้ไข: {formatThaiDateTime(viewingYear.updatedAt)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-[11px] text-slate-500">ประวัติการปิดปีการศึกษา</p>
                <p className="mt-1 font-medium text-slate-800 tabular-nums">
                  {viewingYear.closedAt
                    ? formatThaiDateTime(viewingYear.closedAt)
                    : 'ยังไม่เคยปิดปีการศึกษา'}
                </p>
                {viewingYear.closedBy && (
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    UID: {viewingYear.closedBy}
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-[11px] text-slate-500">ประวัติการเปิดปีใหม่ (Reopen)</p>
                <p className="mt-1 font-medium text-slate-800 tabular-nums">
                  {viewingYear.reopenedAt
                    ? formatThaiDateTime(viewingYear.reopenedAt)
                    : 'ยังไม่เคยเปิดปีการศึกษาใหม่'}
                </p>
                {viewingYear.reopenReason && (
                  <p className="mt-1 text-amber-800">
                    เหตุผล: {viewingYear.reopenReason}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <h4 className="mb-2 text-xs font-semibold text-slate-700">
                ประวัติ Audit Log ของปีการศึกษา พ.ศ. {viewingYear.academicYearId}
              </h4>
              <AuditLogListPanel logs={viewingYearLogs} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
