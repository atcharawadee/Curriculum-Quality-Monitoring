import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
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
  addExistingCurriculumToYear,
  createCurriculumWithYearRecord,
  extractErrorMessageTh,
  formatThaiDateTime,
  listAcademicYears,
  listCurriculumMasters,
  listCurriculumYearRecords,
  listFacultyYearRecords,
  listMasterAuditLogs,
  toggleCurriculumYearStatus,
  updateCurriculumYearRecord,
} from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import {
  DEFAULT_DEGREE_LEVELS,
  DEFAULT_PROGRAM_TYPES,
  type AcademicYearDoc,
  type CurriculumMasterDoc,
  type CurriculumYearRecordDoc,
  type FacultyYearRecordDoc,
  type MasterAuditLogDoc,
} from '../../types/masterData';
import {
  AcademicYearStatusBadge,
  ActiveStatusBadge,
  AuditLogListPanel,
  ClosedYearLockBanner,
} from './MasterDataShared';

export interface CurriculumManagementProps {
  currentAdmin: UserProfile;
}

const CUSTOM_OPTION = '__CUSTOM__';

export function CurriculumManagement({
  currentAdmin,
}: CurriculumManagementProps) {
  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [facultyYearRecords, setFacultyYearRecords] = useState<
    FacultyYearRecordDoc[]
  >([]);
  const [curriculumMasters, setCurriculumMasters] = useState<
    CurriculumMasterDoc[]
  >([]);
  const [allCurriculumYearRecords, setAllCurriculumYearRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<MasterAuditLogDoc[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [facultyFilter, setFacultyFilter] = useState<string>('ALL');
  const [degreeFilter, setDegreeFilter] = useState<string>('ALL');
  const [programTypeFilter, setProgramTypeFilter] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'new' | 'existing'>('new');
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formNameTH, setFormNameTH] = useState('');
  const [formNameEN, setFormNameEN] = useState('');
  const [formFacultyId, setFormFacultyId] = useState('');
  const [formDegreeSelect, setFormDegreeSelect] = useState<string>(
    DEFAULT_DEGREE_LEVELS[0]
  );
  const [formDegreeCustom, setFormDegreeCustom] = useState('');
  const [formProgramTypeSelect, setFormProgramTypeSelect] = useState<string>(
    DEFAULT_PROGRAM_TYPES[0]
  );
  const [formProgramTypeCustom, setFormProgramTypeCustom] = useState('');
  const [formDescription, setFormDescription] = useState('');

  // Edit Modal
  const [editingRecord, setEditingRecord] =
    useState<CurriculumYearRecordDoc | null>(null);

  // View Details Modal
  const [viewingRecord, setViewingRecord] =
    useState<CurriculumYearRecordDoc | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [yearList, facYears, masters, curYears, logs] = await Promise.all([
        listAcademicYears(),
        listFacultyYearRecords(),
        listCurriculumMasters(),
        listCurriculumYearRecords(),
        listMasterAuditLogs({ entityType: 'curriculumYearRecord' }),
      ]);
      setYears(yearList);
      setFacultyYearRecords(facYears);
      setCurriculumMasters(masters);
      setAllCurriculumYearRecords(curYears);
      setAuditLogs(logs);

      setSelectedYearId((prev) => {
        if (prev && yearList.some((y) => y.academicYearId === prev)) return prev;
        return yearList[0]?.academicYearId ?? '';
      });
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถโหลดข้อมูลหลักสูตรได้ กรุณาลองใหม่อีกครั้ง')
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

  const activeFacultiesInYear = useMemo(
    () =>
      facultyYearRecords.filter(
        (f) => f.academicYearId === selectedYearId && f.isActive
      ),
    [facultyYearRecords, selectedYearId]
  );

  const facultyNameLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of facultyYearRecords) {
      map.set(`${f.facultyId}_${f.academicYearId}`, `${f.facultyCode} — ${f.facultyNameTH}`);
      if (!map.has(f.facultyId)) {
        map.set(f.facultyId, `${f.facultyCode} — ${f.facultyNameTH}`);
      }
    }
    return map;
  }, [facultyYearRecords]);

  const recordsInSelectedYear = useMemo(
    () =>
      allCurriculumYearRecords.filter(
        (r) => r.academicYearId === selectedYearId
      ),
    [allCurriculumYearRecords, selectedYearId]
  );

  const degreeOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_DEGREE_LEVELS);
    for (const r of allCurriculumYearRecords) {
      if (r.degreeLevel) set.add(r.degreeLevel);
    }
    return Array.from(set);
  }, [allCurriculumYearRecords]);

  const programTypeOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_PROGRAM_TYPES);
    for (const r of allCurriculumYearRecords) {
      if (r.programType) set.add(r.programType);
    }
    return Array.from(set);
  }, [allCurriculumYearRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recordsInSelectedYear.filter((r) => {
      if (facultyFilter !== 'ALL' && r.facultyId !== facultyFilter) return false;
      if (degreeFilter !== 'ALL' && r.degreeLevel !== degreeFilter) return false;
      if (programTypeFilter !== 'ALL' && r.programType !== programTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.curriculumCode.toLowerCase().includes(q) ||
        r.curriculumNameTH.toLowerCase().includes(q) ||
        r.curriculumNameEN.toLowerCase().includes(q)
      );
    });
  }, [
    recordsInSelectedYear,
    facultyFilter,
    degreeFilter,
    programTypeFilter,
    searchQuery,
  ]);

  const availableExistingMasters = useMemo(() => {
    const usedIds = new Set(recordsInSelectedYear.map((r) => r.curriculumId));
    return curriculumMasters.filter((m) => !usedIds.has(m.curriculumId));
  }, [curriculumMasters, recordsInSelectedYear]);

  const resolveDegreeLevel = () =>
    formDegreeSelect === CUSTOM_OPTION
      ? formDegreeCustom.trim()
      : formDegreeSelect;

  const resolveProgramType = () =>
    formProgramTypeSelect === CUSTOM_OPTION
      ? formProgramTypeCustom.trim()
      : formProgramTypeSelect;

  const applyDegreeAndProgramToForm = (degree: string, programType: string) => {
    if (degreeOptions.includes(degree)) {
      setFormDegreeSelect(degree);
      setFormDegreeCustom('');
    } else {
      setFormDegreeSelect(CUSTOM_OPTION);
      setFormDegreeCustom(degree);
    }
    if (programTypeOptions.includes(programType)) {
      setFormProgramTypeSelect(programType);
      setFormProgramTypeCustom('');
    } else {
      setFormProgramTypeSelect(CUSTOM_OPTION);
      setFormProgramTypeCustom(programType);
    }
  };

  const openAddModal = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setAddMode('new');
    setSelectedMasterId(availableExistingMasters[0]?.curriculumId ?? '');
    setFormCode('');
    setFormNameTH('');
    setFormNameEN('');
    setFormFacultyId(activeFacultiesInYear[0]?.facultyId ?? '');
    setFormDegreeSelect(DEFAULT_DEGREE_LEVELS[0]);
    setFormDegreeCustom('');
    setFormProgramTypeSelect(DEFAULT_PROGRAM_TYPES[0]);
    setFormProgramTypeCustom('');
    setFormDescription('');
    setShowAddModal(true);
  };

  const handleSelectExistingMaster = (curriculumId: string) => {
    setSelectedMasterId(curriculumId);
    const master = curriculumMasters.find((m) => m.curriculumId === curriculumId);
    if (!master) return;
    setFormNameTH(master.curriculumNameTH);
    setFormNameEN(master.curriculumNameEN);
    const preferredFaculty = activeFacultiesInYear.some(
      (f) => f.facultyId === master.facultyId
    )
      ? master.facultyId
      : activeFacultiesInYear[0]?.facultyId ?? '';
    setFormFacultyId(preferredFaculty);
    applyDegreeAndProgramToForm(master.degreeLevel, master.programType);
    setFormDescription(master.description);
  };

  const handleSubmitAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const degreeLevel = resolveDegreeLevel();
      const programType = resolveProgramType();
      if (addMode === 'new') {
        await createCurriculumWithYearRecord(currentAdmin, {
          academicYearId: selectedYearId,
          curriculumCode: formCode,
          curriculumNameTH: formNameTH,
          curriculumNameEN: formNameEN,
          facultyId: formFacultyId,
          degreeLevel,
          programType,
          description: formDescription,
        });
        setSuccessMessage(
          `เพิ่มหลักสูตรใหม่ "${formNameTH.trim()}" ในปีการศึกษา พ.ศ. ${selectedYearId} เรียบร้อยแล้ว`
        );
      } else {
        await addExistingCurriculumToYear(currentAdmin, {
          curriculumId: selectedMasterId,
          academicYearId: selectedYearId,
          curriculumNameTH: formNameTH,
          curriculumNameEN: formNameEN,
          facultyId: formFacultyId,
          degreeLevel,
          programType,
          description: formDescription,
        });
        setSuccessMessage(
          `เปิดหลักสูตร "${formNameTH.trim()}" ในปีการศึกษา พ.ศ. ${selectedYearId} เรียบร้อยแล้ว (ไม่กระทบข้อมูลปีอื่น)`
        );
      }
      setShowAddModal(false);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถบันทึกข้อมูลหลักสูตรได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (rec: CurriculumYearRecordDoc) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingRecord(rec);
    setFormNameTH(rec.curriculumNameTH);
    setFormNameEN(rec.curriculumNameEN);
    setFormFacultyId(rec.facultyId);
    applyDegreeAndProgramToForm(rec.degreeLevel, rec.programType);
    setFormDescription(rec.description);
  };

  const handleSubmitEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateCurriculumYearRecord(
        currentAdmin,
        editingRecord.curriculumYearRecordId,
        {
          curriculumNameTH: formNameTH,
          curriculumNameEN: formNameEN,
          facultyId: formFacultyId,
          degreeLevel: resolveDegreeLevel(),
          programType: resolveProgramType(),
          description: formDescription,
        }
      );
      setSuccessMessage(
        `บันทึกการแก้ไขหลักสูตร ${editingRecord.curriculumCode} เฉพาะปีการศึกษา พ.ศ. ${editingRecord.academicYearId} เรียบร้อยแล้ว`
      );
      setEditingRecord(null);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถแก้ไขข้อมูลหลักสูตรได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (rec: CurriculumYearRecordDoc) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await toggleCurriculumYearStatus(
        currentAdmin,
        rec.curriculumYearRecordId,
        !rec.isActive
      );
      setSuccessMessage(
        `${!rec.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน (Soft Delete)'} หลักสูตร ${rec.curriculumCode} ในปีการศึกษา พ.ศ. ${rec.academicYearId} เรียบร้อยแล้ว`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปลี่ยนสถานะหลักสูตรได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const viewingHistory = useMemo(() => {
    if (!viewingRecord) return [];
    return allCurriculumYearRecords
      .filter((r) => r.curriculumId === viewingRecord.curriculumId)
      .sort((a, b) => b.year - a.year);
  }, [allCurriculumYearRecords, viewingRecord]);

  const viewingLogs = useMemo(() => {
    if (!viewingRecord) return [];
    return auditLogs.filter((l) =>
      l.entityId.startsWith(`${viewingRecord.curriculumId}_`)
    );
  }, [auditLogs, viewingRecord]);

  return (
    <div className="space-y-6">
      {/* Header & Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการข้อมูลหลักสูตรแยกตามปีการศึกษา (Curriculum Management)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              รองรับการเปลี่ยนชื่อหลักสูตรหรือย้ายคณะสังกัดในปีใหม่โดยไม่กระทบประวัติปีเก่า และตรวจสอบว่าคณะสังกัดต้องเปิดใช้งานในปีนั้น
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="curriculum-year-selector"
              className="text-xs font-semibold text-slate-600"
            >
              ปีการศึกษา:
            </label>
            <select
              id="curriculum-year-selector"
              value={selectedYearId}
              onChange={(e) => {
                setSelectedYearId(e.target.value);
                setFacultyFilter('ALL');
              }}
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
            disabled={
              !currentYearDoc ||
              isSelectedYearClosed ||
              activeFacultiesInYear.length === 0
            }
            title={
              isSelectedYearClosed
                ? 'ปีการศึกษาถูกปิดแล้ว ไม่สามารถเพิ่มข้อมูลได้'
                : activeFacultiesInYear.length === 0
                  ? 'ต้องมีคณะที่เปิดใช้งานในปีการศึกษานี้อย่างน้อย 1 คณะ'
                  : 'เพิ่มหลักสูตรในปีการศึกษาที่เลือก'
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>เพิ่มหลักสูตรในปี {selectedYearId || '—'}</span>
          </button>
        </div>
      </div>

      {/* Closed Year Banner */}
      {currentYearDoc && <ClosedYearLockBanner yearDoc={currentYearDoc} />}

      {!isLoading &&
        currentYearDoc &&
        !isSelectedYearClosed &&
        activeFacultiesInYear.length === 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            ยังไม่มีคณะที่เปิดใช้งาน (Active) ในปีการศึกษา พ.ศ. {selectedYearId} กรุณาไปที่เมนู{' '}
            <span className="font-semibold">Faculty Management</span>{' '}
            เพื่อเพิ่มคณะเข้าสู่ปีการศึกษานี้ก่อนเพิ่มหลักสูตร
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

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหารหัส / ชื่อหลักสูตร..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="กรองตามคณะ"
          value={facultyFilter}
          onChange={(e) => setFacultyFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">ทุกคณะในปี {selectedYearId || '—'}</option>
          {facultyYearRecords
            .filter((f) => f.academicYearId === selectedYearId)
            .map((f) => (
              <option key={f.facultyId} value={f.facultyId}>
                {f.facultyCode} — {f.facultyNameTH}
              </option>
            ))}
        </select>

        <select
          aria-label="กรองตามระดับการศึกษา"
          value={degreeFilter}
          onChange={(e) => setDegreeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">ทุกระดับการศึกษา</option>
          {degreeOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="กรองตามประเภทหลักสูตร"
          value={programTypeFilter}
          onChange={(e) => setProgramTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">ทุกประเภทหลักสูตร</option>
          {programTypeOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Curricula Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            รายชื่อหลักสูตรประจำปีการศึกษา พ.ศ. {selectedYearId || '—'} ({filteredRecords.length} รายการ)
          </h3>
          <span className="text-xs text-slate-500">
            คลังหลักสูตรหลัก (Master): {curriculumMasters.length} หลักสูตร
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">รหัสหลักสูตร</th>
                <th className="px-4 py-3">ชื่อหลักสูตร</th>
                <th className="px-4 py-3">คณะสังกัด</th>
                <th className="px-4 py-3">ระดับการศึกษา</th>
                <th className="px-4 py-3">ประเภทหลักสูตร</th>
                <th className="px-4 py-3">ปีการศึกษา</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    กำลังโหลดข้อมูลหลักสูตร...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    ยังไม่มีข้อมูลหลักสูตรในปีการศึกษา พ.ศ. {selectedYearId || '—'} ที่ตรงตามตัวกรอง
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr
                    key={rec.curriculumYearRecordId}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-blue-900">
                        {rec.curriculumCode}
                      </span>
                      <p className="font-mono text-[10px] text-slate-400">
                        ID: {rec.curriculumId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">
                        {rec.curriculumNameTH}
                      </p>
                      {rec.curriculumNameEN && (
                        <p className="text-xs text-slate-500">
                          {rec.curriculumNameEN}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {facultyNameLookup.get(
                        `${rec.facultyId}_${rec.academicYearId}`
                      ) ??
                        facultyNameLookup.get(rec.facultyId) ??
                        rec.facultyId}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {rec.degreeLevel}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {rec.programType}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                      พ.ศ. {rec.academicYearId}
                    </td>
                    <td className="px-4 py-3.5">
                      <ActiveStatusBadge isActive={rec.isActive} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>View</span>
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

      {/* ==================== MODAL: ADD CURRICULUM TO YEAR ==================== */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มหลักสูตรเข้าสู่ปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  เพิ่มหลักสูตรเข้าสู่ปีการศึกษา พ.ศ. {selectedYearId}
                </h3>
                <p className="text-xs text-slate-500">
                  เชื่อมโยงด้วย Stable ID — สามารถปรับชื่อหรือคณะสังกัดเฉพาะปีนี้โดยไม่กระทบปีอื่น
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

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAddMode('new');
                  setFormCode('');
                  setFormNameTH('');
                  setFormNameEN('');
                  setFormFacultyId(activeFacultiesInYear[0]?.facultyId ?? '');
                  setFormDescription('');
                }}
                className={`rounded-md px-3 py-2 font-semibold transition-colors ${
                  addMode === 'new'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สร้างหลักสูตรใหม่ (New Master)
              </button>
              <button
                type="button"
                disabled={availableExistingMasters.length === 0}
                onClick={() => {
                  setAddMode('existing');
                  const first = availableExistingMasters[0];
                  if (first) handleSelectExistingMaster(first.curriculumId);
                }}
                className={`rounded-md px-3 py-2 font-semibold transition-colors disabled:opacity-50 ${
                  addMode === 'existing'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                เปิดหลักสูตรเดิมในปีนี้ ({availableExistingMasters.length})
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitAdd(e)} className="mt-4 space-y-4">
              {addMode === 'new' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสหลักสูตร (Curriculum Code) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="เช่น SCI-DS-01"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    เลือกหลักสูตรจากฐานข้อมูลหลัก <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={selectedMasterId}
                    onChange={(e) => handleSelectExistingMaster(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {availableExistingMasters.map((m) => (
                      <option key={m.curriculumId} value={m.curriculumId}>
                        {m.curriculumCode} — {m.curriculumNameTH}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  คณะสังกัด (เฉพาะคณะที่ Active ในปี {selectedYearId}){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={formFacultyId}
                  onChange={(e) => setFormFacultyId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {activeFacultiesInYear.map((f) => (
                    <option key={f.facultyId} value={f.facultyId}>
                      {f.facultyCode} — {f.facultyNameTH}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อหลักสูตรภาษาไทย <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={formNameTH}
                    onChange={(e) => setFormNameTH(e.target.value)}
                    placeholder="เช่น วท.บ. วิทยาการข้อมูล"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อหลักสูตรภาษาอังกฤษ (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={formNameEN}
                    onChange={(e) => setFormNameEN(e.target.value)}
                    placeholder="e.g. B.Sc. in Data Science"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ระดับการศึกษา <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formDegreeSelect}
                    onChange={(e) => setFormDegreeSelect(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {degreeOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION}>อื่น ๆ (ระบุเอง)</option>
                  </select>
                  {formDegreeSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formDegreeCustom}
                      onChange={(e) => setFormDegreeCustom(e.target.value)}
                      placeholder="ระบุระดับการศึกษาเพิ่มเติม..."
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ประเภทหลักสูตร <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formProgramTypeSelect}
                    onChange={(e) => setFormProgramTypeSelect(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {programTypeOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION}>อื่น ๆ (ระบุเอง)</option>
                  </select>
                  {formProgramTypeSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formProgramTypeCustom}
                      onChange={(e) => setFormProgramTypeCustom(e.target.value)}
                      placeholder="ระบุประเภทหลักสูตรเพิ่มเติม..."
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  หมายเหตุ / คำอธิบายเพิ่มเติม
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
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลหลักสูตร'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT CURRICULUM YEAR RECORD ==================== */}
      {editingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขข้อมูลหลักสูตรประจำปีการศึกษา"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  แก้ไขหลักสูตร {editingRecord.curriculumCode} (ปีการศึกษา {editingRecord.academicYearId})
                </h3>
                <p className="text-xs text-slate-500">
                  การแก้ไขมีผลเฉพาะปีการศึกษา {editingRecord.academicYearId} เท่านั้น — ข้อมูลปีเก่าจะไม่เปลี่ยนแปลง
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
                  คณะสังกัดในปี {editingRecord.academicYearId} <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={formFacultyId}
                  onChange={(e) => setFormFacultyId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {activeFacultiesInYear.map((f) => (
                    <option key={f.facultyId} value={f.facultyId}>
                      {f.facultyCode} — {f.facultyNameTH}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อหลักสูตรภาษาไทย <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={formNameTH}
                    onChange={(e) => setFormNameTH(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อหลักสูตรภาษาอังกฤษ
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={formNameEN}
                    onChange={(e) => setFormNameEN(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ระดับการศึกษา <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formDegreeSelect}
                    onChange={(e) => setFormDegreeSelect(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {degreeOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION}>อื่น ๆ (ระบุเอง)</option>
                  </select>
                  {formDegreeSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formDegreeCustom}
                      onChange={(e) => setFormDegreeCustom(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ประเภทหลักสูตร <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formProgramTypeSelect}
                    onChange={(e) => setFormProgramTypeSelect(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {programTypeOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION}>อื่น ๆ (ระบุเอง)</option>
                  </select>
                  {formProgramTypeSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formProgramTypeCustom}
                      onChange={(e) => setFormProgramTypeCustom(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  )}
                </div>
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

      {/* ==================== MODAL: VIEW CURRICULUM DETAILS ==================== */}
      {viewingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดหลักสูตร"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-800">
                  {viewingRecord.curriculumCode} · Stable ID: {viewingRecord.curriculumId}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {viewingRecord.curriculumNameTH}
                </h3>
                {viewingRecord.curriculumNameEN && (
                  <p className="text-xs text-slate-500">
                    {viewingRecord.curriculumNameEN}
                  </p>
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
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติรายปีการศึกษาของหลักสูตรนี้ ({viewingHistory.length} ปี)
                </h4>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {viewingHistory.map((h) => (
                    <div
                      key={h.curriculumYearRecordId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          พ.ศ. {h.academicYearId}
                        </span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span className="font-medium text-slate-800">
                          {h.curriculumNameTH}
                        </span>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          คณะ:{' '}
                          {facultyNameLookup.get(
                            `${h.facultyId}_${h.academicYearId}`
                          ) ?? h.facultyId}{' '}
                          · {h.degreeLevel} · {h.programType}
                        </p>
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
