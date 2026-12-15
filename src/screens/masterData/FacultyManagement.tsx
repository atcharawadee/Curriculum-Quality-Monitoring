import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  addExistingFacultyToYear,
  createFacultyWithYearRecord,
  extractErrorMessageTh,
  formatThaiDateTime,
  listAcademicYears,
  listCurriculumYearRecords,
  listFacultyMasters,
  listFacultyYearRecords,
  listMasterAuditLogs,
  toggleFacultyYearStatus,
  updateFacultyYearRecord,
} from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyMasterDoc,
  FacultyYearRecordDoc,
  MasterAuditLogDoc,
} from '../../types/masterData';
import {
  AcademicYearStatusBadge,
  ActiveStatusBadge,
  AuditLogListPanel,
  ClosedYearLockBanner,
} from './MasterDataShared';

export interface FacultyManagementProps {
  currentAdmin: UserProfile;
}

export function FacultyManagement({ currentAdmin }: FacultyManagementProps) {
  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [facultyMasters, setFacultyMasters] = useState<FacultyMasterDoc[]>([]);
  const [allFacultyYearRecords, setAllFacultyYearRecords] = useState<
    FacultyYearRecordDoc[]
  >([]);
  const [allCurriculumYearRecords, setAllCurriculumYearRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<MasterAuditLogDoc[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>(
    'all'
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add Modal (2 modes: create new Master+Year OR add existing Master to Year)
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'new' | 'existing'>('new');
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formNameTH, setFormNameTH] = useState('');
  const [formNameEN, setFormNameEN] = useState('');
  const [formDescription, setFormDescription] = useState('');

  // Edit Year Record Modal
  const [editingRecord, setEditingRecord] =
    useState<FacultyYearRecordDoc | null>(null);

  // View Details Modal
  const [viewingRecord, setViewingRecord] =
    useState<FacultyYearRecordDoc | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [yearList, masters, facYears, curYears, logs] = await Promise.all([
        listAcademicYears(),
        listFacultyMasters(),
        listFacultyYearRecords(),
        listCurriculumYearRecords(),
        listMasterAuditLogs({ entityType: 'facultyYearRecord' }),
      ]);
      setYears(yearList);
      setFacultyMasters(masters);
      setAllFacultyYearRecords(facYears);
      setAllCurriculumYearRecords(curYears);
      setAuditLogs(logs);

      setSelectedYearId((prev) => {
        if (prev && yearList.some((y) => y.academicYearId === prev)) return prev;
        return yearList[0]?.academicYearId ?? '';
      });
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถโหลดข้อมูลคณะได้ กรุณาลองใหม่อีกครั้ง')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentYearDoc = useMemo(
    () => years.find((y) => y.academicYearId === selectedYearId) ?? null,
    [years, selectedYearId]
  );

  const isSelectedYearClosed = currentYearDoc?.status === 'Closed';

  const recordsInSelectedYear = useMemo(() => {
    return allFacultyYearRecords.filter(
      (r) => r.academicYearId === selectedYearId
    );
  }, [allFacultyYearRecords, selectedYearId]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recordsInSelectedYear.filter((r) => {
      if (statusFilter === 'active' && !r.isActive) return false;
      if (statusFilter === 'inactive' && r.isActive) return false;
      if (!q) return true;
      return (
        r.facultyCode.toLowerCase().includes(q) ||
        r.facultyNameTH.toLowerCase().includes(q) ||
        r.facultyNameEN.toLowerCase().includes(q)
      );
    });
  }, [recordsInSelectedYear, searchQuery, statusFilter]);

  const availableExistingMasters = useMemo(() => {
    const usedIds = new Set(recordsInSelectedYear.map((r) => r.facultyId));
    return facultyMasters.filter((m) => !usedIds.has(m.facultyId));
  }, [facultyMasters, recordsInSelectedYear]);

  const curriculumCountByFacultyInYear = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of allCurriculumYearRecords) {
      if (c.academicYearId !== selectedYearId || !c.isActive) continue;
      map.set(c.facultyId, (map.get(c.facultyId) ?? 0) + 1);
    }
    return map;
  }, [allCurriculumYearRecords, selectedYearId]);

  const openAddModal = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setAddMode('new');
    setSelectedMasterId(availableExistingMasters[0]?.facultyId ?? '');
    setFormCode('');
    setFormNameTH('');
    setFormNameEN('');
    setFormDescription('');
    setShowAddModal(true);
  };

  const handleSelectExistingMaster = (facultyId: string) => {
    setSelectedMasterId(facultyId);
    const master = facultyMasters.find((m) => m.facultyId === facultyId);
    if (master) {
      setFormNameTH(master.facultyNameTH);
      setFormNameEN(master.facultyNameEN);
      setFormDescription(master.description);
    }
  };

  const handleSubmitAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      if (addMode === 'new') {
        await createFacultyWithYearRecord(currentAdmin, {
          academicYearId: selectedYearId,
          facultyCode: formCode,
          facultyNameTH: formNameTH,
          facultyNameEN: formNameEN,
          description: formDescription,
        });
        setSuccessMessage(
          `เพิ่มคณะใหม่ "${formNameTH.trim()}" เข้าสู่ปีการศึกษา พ.ศ. ${selectedYearId} เรียบร้อยแล้ว (ไม่กระทบปีการศึกษาอื่น)`
        );
      } else {
        await addExistingFacultyToYear(currentAdmin, {
          facultyId: selectedMasterId,
          academicYearId: selectedYearId,
          facultyNameTH: formNameTH,
          facultyNameEN: formNameEN,
          description: formDescription,
        });
        setSuccessMessage(
          `เปิดใช้งานคณะ "${formNameTH.trim()}" ในปีการศึกษา พ.ศ. ${selectedYearId} เรียบร้อยแล้ว`
        );
      }
      setShowAddModal(false);
      await loadData();
    } catch (err) {
      setErrorMessage(extractErrorMessageTh(err, 'ไม่สามารถบันทึกข้อมูลคณะได้'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (rec: FacultyYearRecordDoc) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingRecord(rec);
    setFormNameTH(rec.facultyNameTH);
    setFormNameEN(rec.facultyNameEN);
    setFormDescription(rec.description);
  };

  const handleSubmitEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateFacultyYearRecord(
        currentAdmin,
        editingRecord.facultyYearRecordId,
        {
          facultyNameTH: formNameTH,
          facultyNameEN: formNameEN,
          description: formDescription,
        }
      );
      setSuccessMessage(
        `บันทึกการแก้ไขคณะ ${editingRecord.facultyCode} เฉพาะปีการศึกษา พ.ศ. ${editingRecord.academicYearId} เรียบร้อยแล้ว (ข้อมูลปีอื่นไม่ได้รับผลกระทบ)`
      );
      setEditingRecord(null);
      await loadData();
    } catch (err) {
      setErrorMessage(extractErrorMessageTh(err, 'ไม่สามารถแก้ไขข้อมูลคณะได้'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (rec: FacultyYearRecordDoc) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await toggleFacultyYearStatus(
        currentAdmin,
        rec.facultyYearRecordId,
        !rec.isActive
      );
      setSuccessMessage(
        `${!rec.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน (Soft Delete)'} คณะ ${rec.facultyCode} ในปีการศึกษา พ.ศ. ${rec.academicYearId} เรียบร้อยแล้ว`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปลี่ยนสถานะการใช้งานคณะได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const viewingYearHistory = useMemo(() => {
    if (!viewingRecord) return [];
    return allFacultyYearRecords
      .filter((r) => r.facultyId === viewingRecord.facultyId)
      .sort((a, b) => b.year - a.year);
  }, [allFacultyYearRecords, viewingRecord]);

  const viewingCurriculaInYear = useMemo(() => {
    if (!viewingRecord) return [];
    return allCurriculumYearRecords.filter(
      (c) =>
        c.academicYearId === viewingRecord.academicYearId &&
        c.facultyId === viewingRecord.facultyId
    );
  }, [allCurriculumYearRecords, viewingRecord]);

  const viewingLogs = useMemo(() => {
    if (!viewingRecord) return [];
    return auditLogs.filter((l) =>
      l.entityId.startsWith(`${viewingRecord.facultyId}_`)
    );
  }, [auditLogs, viewingRecord]);

  return (
    <div className="space-y-6">
      {/* Header & Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <Building2 aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการข้อมูลคณะแยกตามปีการศึกษา (Faculty Management)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              ใช้รหัสอ้างอิงคงที่ (Stable ID) แยกข้อมูลประจำปีออกจากฐานข้อมูลหลัก — การเพิ่ม แก้ไข หรือปิดใช้งานในปีหนึ่งจะไม่กระทบปีอื่น
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="faculty-year-selector"
              className="text-xs font-semibold text-slate-600"
            >
              ปีการศึกษา:
            </label>
            <select
              id="faculty-year-selector"
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              disabled={years.length === 0}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {years.length === 0 ? (
                <option value="">ยังไม่มีปีการศึกษา</option>
              ) : (
                years.map((y) => (
                  <option key={y.academicYearId} value={y.academicYearId}>
                    พ.ศ. {y.academicYearId} ({y.status})
                  </option>
                ))
              )}
            </select>
          </div>

          {currentYearDoc && (
            <AcademicYearStatusBadge status={currentYearDoc.status} />
          )}

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรช</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            disabled={!currentYearDoc || isSelectedYearClosed}
            title={
              isSelectedYearClosed
                ? 'ปีการศึกษาถูกปิดแล้ว ไม่สามารถเพิ่มข้อมูลได้'
                : 'เพิ่มคณะเข้าสู่ปีการศึกษาที่เลือก'
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>เพิ่มคณะในปี {selectedYearId || '—'}</span>
          </button>
        </div>
      </div>

      {/* Closed Year Banner */}
      {currentYearDoc && <ClosedYearLockBanner yearDoc={currentYearDoc} />}

      {!isLoading && years.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          ยังไม่มีปีการศึกษาในระบบ กรุณาไปที่เมนู{' '}
          <span className="font-semibold">Academic Year Management</span>{' '}
          เพื่อสร้างปีการศึกษาอย่างน้อย 1 ปีก่อนเพิ่มข้อมูลคณะ
        </div>
      )}

      {/* Alerts */}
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

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหารหัสคณะ หรือชื่อคณะ (ไทย / อังกฤษ)..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-slate-500">สถานะ:</span>
          {(['all', 'active', 'inactive'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {status === 'all'
                ? 'ทั้งหมด'
                : status === 'active'
                  ? 'Active'
                  : 'Inactive'}
            </button>
          ))}
        </div>
      </div>

      {/* Faculty Year Records Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            รายชื่อคณะประจำปีการศึกษา พ.ศ. {selectedYearId || '—'} ({filteredRecords.length} รายการ)
          </h3>
          <span className="text-xs text-slate-500">
            คลังคณะหลักทั้งหมด (Master): {facultyMasters.length} คณะ
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">รหัสคณะ</th>
                <th className="px-4 py-3">ชื่อคณะภาษาไทย</th>
                <th className="px-4 py-3">ชื่อคณะภาษาอังกฤษ</th>
                <th className="px-4 py-3">ปีการศึกษา</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-right">จำนวนหลักสูตร</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    กำลังโหลดข้อมูลคณะ...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    ยังไม่มีข้อมูลคณะในปีการศึกษา พ.ศ. {selectedYearId || '—'} ที่ตรงตามเงื่อนไข
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr
                    key={rec.facultyYearRecordId}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-blue-900">
                        {rec.facultyCode}
                      </span>
                      <p className="font-mono text-[10px] text-slate-400">
                        ID: {rec.facultyId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {rec.facultyNameTH}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {rec.facultyNameEN || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                      พ.ศ. {rec.academicYearId}
                    </td>
                    <td className="px-4 py-3.5">
                      <ActiveStatusBadge isActive={rec.isActive} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-slate-800 tabular-nums">
                      {curriculumCountByFacultyInYear.get(rec.facultyId) ?? 0}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>View Details</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelectedYearClosed}
                          onClick={() => handleOpenEdit(rec)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelectedYearClosed || isSubmitting}
                          onClick={() => void handleToggleStatus(rec)}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                            rec.isActive
                              ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <Power aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{rec.isActive ? 'Deactivate' : 'Reactivate'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== MODAL: ADD FACULTY TO YEAR ==================== */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มคณะเข้าสู่ปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  เพิ่มคณะเข้าสู่ปีการศึกษา พ.ศ. {selectedYearId}
                </h3>
                <p className="text-xs text-slate-500">
                  บันทึกเฉพาะปีการศึกษา {selectedYearId} โดยไม่กระทบข้อมูลปีการศึกษาอื่น
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAddMode('new');
                  setFormCode('');
                  setFormNameTH('');
                  setFormNameEN('');
                  setFormDescription('');
                }}
                className={`rounded-md px-3 py-2 font-semibold transition-colors ${
                  addMode === 'new'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สร้างคณะใหม่ (New Master)
              </button>
              <button
                type="button"
                disabled={availableExistingMasters.length === 0}
                onClick={() => {
                  setAddMode('existing');
                  const first = availableExistingMasters[0];
                  if (first) handleSelectExistingMaster(first.facultyId);
                }}
                className={`rounded-md px-3 py-2 font-semibold transition-colors disabled:opacity-50 ${
                  addMode === 'existing'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ใช้คณะที่มีอยู่แล้ว ({availableExistingMasters.length})
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitAdd(e)} className="mt-4 space-y-4">
              {addMode === 'new' ? (
                <div>
                  <label
                    htmlFor="fac-code-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    รหัสคณะ (Faculty Code) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="fac-code-input"
                    type="text"
                    required
                    maxLength={32}
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="เช่น SCI, ENG, BUS"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    ห้ามซ้ำกับรหัสคณะเดิม (ใช้เป็นรหัสอ้างอิงคงที่ Stable ID)
                  </p>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="fac-master-select"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    เลือกคณะจากฐานข้อมูลหลัก <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="fac-master-select"
                    required
                    value={selectedMasterId}
                    onChange={(e) => handleSelectExistingMaster(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {availableExistingMasters.map((m) => (
                      <option key={m.facultyId} value={m.facultyId}>
                        {m.facultyCode} — {m.facultyNameTH}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="fac-name-th"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อคณะภาษาไทย (ประจำปี {selectedYearId}){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fac-name-th"
                  type="text"
                  required
                  maxLength={200}
                  value={formNameTH}
                  onChange={(e) => setFormNameTH(e.target.value)}
                  placeholder="เช่น คณะวิทยาศาสตร์และเทคโนโลยี"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="fac-name-en"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อคณะภาษาอังกฤษ (ถ้ามี)
                </label>
                <input
                  id="fac-name-en"
                  type="text"
                  maxLength={200}
                  value={formNameEN}
                  onChange={(e) => setFormNameEN(e.target.value)}
                  placeholder="e.g. Faculty of Science and Technology"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="fac-desc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  คำอธิบายเพิ่มเติม (ถ้ามี)
                </label>
                <textarea
                  id="fac-desc"
                  rows={2}
                  maxLength={1000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลคณะ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT FACULTY YEAR RECORD ==================== */}
      {editingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขข้อมูลคณะประจำปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  แก้ไขข้อมูลคณะ {editingRecord.facultyCode} (ปีการศึกษา {editingRecord.academicYearId})
                </h3>
                <p className="text-xs text-slate-500">
                  การแก้ไขนี้บันทึกเฉพาะปีการศึกษา {editingRecord.academicYearId} เท่านั้น — ชื่อคณะในปีอื่นจะยังคงเดิม
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitEdit(e)} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  ชื่อคณะภาษาไทย <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formNameTH}
                  onChange={(e) => setFormNameTH(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  ชื่อคณะภาษาอังกฤษ
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={formNameEN}
                  onChange={(e) => setFormNameEN(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  คำอธิบายเพิ่มเติม
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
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

      {/* ==================== MODAL: VIEW FACULTY DETAILS ==================== */}
      {viewingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดคณะ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-800">
                  {viewingRecord.facultyCode} · Stable ID: {viewingRecord.facultyId}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {viewingRecord.facultyNameTH}
                </h3>
                {viewingRecord.facultyNameEN && (
                  <p className="text-xs text-slate-500">{viewingRecord.facultyNameEN}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {/* Curricula in this Faculty for selected year */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  หลักสูตรในสังกัดปีการศึกษา พ.ศ. {viewingRecord.academicYearId} ({viewingCurriculaInYear.length})
                </h4>
                {viewingCurriculaInYear.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                    ยังไม่มีหลักสูตรในสังกัดคณะนี้ในปีการศึกษา พ.ศ. {viewingRecord.academicYearId}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {viewingCurriculaInYear.map((c) => (
                      <div
                        key={c.curriculumYearRecordId}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-800">
                            {c.curriculumCode}
                          </span>{' '}
                          <span className="text-slate-700">{c.curriculumNameTH}</span>
                        </div>
                        <ActiveStatusBadge isActive={c.isActive} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Multi-Year History */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติรายปีการศึกษาของคณะนี้ ({viewingYearHistory.length} ปี)
                </h4>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {viewingYearHistory.map((h) => (
                    <div
                      key={h.facultyYearRecordId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          พ.ศ. {h.academicYearId}
                        </span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span className="text-slate-700">{h.facultyNameTH}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ActiveStatusBadge isActive={h.isActive} />
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatThaiDateTime(h.updatedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Audit Logs */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติการเปลี่ยนแปลง (Audit Log)
                </h4>
                <AuditLogListPanel logs={viewingLogs} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
