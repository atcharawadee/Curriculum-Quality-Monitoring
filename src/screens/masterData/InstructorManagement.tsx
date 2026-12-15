import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Link2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  createInstructor,
  createInstructorAssignment,
  extractErrorMessageTh,
  formatThaiDateTime,
  listAcademicYears,
  listCurriculumYearRecords,
  listFacultyYearRecords,
  listInstructorAssignments,
  listInstructorMasters,
  listInstructorYearRecords,
  listMasterAuditLogs,
  toggleInstructorAssignmentStatus,
  toggleInstructorMasterStatus,
  updateInstructorProfileAndYearRecord,
} from '../../lib/masterDataService';
import type { UserProfile } from '../../types/auth';
import {
  ASSIGNMENT_TYPE_LABELS_TH,
  DEFAULT_ACADEMIC_POSITIONS,
  DEFAULT_EMPLOYMENT_STATUSES,
  DEFAULT_GENDERS,
  DEFAULT_INSTRUCTOR_DEGREES,
  type AcademicYearDoc,
  type CurriculumYearRecordDoc,
  type FacultyYearRecordDoc,
  type InstructorAssignmentDoc,
  type InstructorAssignmentType,
  type InstructorMasterDoc,
  type InstructorYearRecordDoc,
  type MasterAuditLogDoc,
} from '../../types/masterData';
import {
  AcademicYearStatusBadge,
  ActiveStatusBadge,
  AuditLogListPanel,
  ClosedYearLockBanner,
} from './MasterDataShared';

export interface InstructorManagementProps {
  currentAdmin: UserProfile;
}

export function InstructorManagement({
  currentAdmin,
}: InstructorManagementProps) {
  const [activeTab, setActiveTab] = useState<'master' | 'assignments'>('master');

  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [facultyYearRecords, setFacultyYearRecords] = useState<
    FacultyYearRecordDoc[]
  >([]);
  const [curriculumYearRecords, setCurriculumYearRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [instructors, setInstructors] = useState<InstructorMasterDoc[]>([]);
  const [instructorYearRecords, setInstructorYearRecords] = useState<
    InstructorYearRecordDoc[]
  >([]);
  const [assignments, setAssignments] = useState<InstructorAssignmentDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<MasterAuditLogDoc[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Tab 1 Filters
  const [searchMaster, setSearchMaster] = useState('');
  const [degreeFilter, setDegreeFilter] = useState('ALL');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [employmentFilter, setEmploymentFilter] = useState('ALL');

  // Tab 1 Add / Edit Modal State
  const [showInstructorModal, setShowInstructorModal] = useState(false);
  const [editingInstructor, setEditingInstructor] =
    useState<InstructorMasterDoc | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formPrefix, setFormPrefix] = useState('อ.');
  const [formFirstTH, setFormFirstTH] = useState('');
  const [formLastTH, setFormLastTH] = useState('');
  const [formFirstEN, setFormFirstEN] = useState('');
  const [formLastEN, setFormLastEN] = useState('');
  const [formGender, setFormGender] = useState<string>(DEFAULT_GENDERS[0]);
  const [formDegree, setFormDegree] = useState<string>(
    DEFAULT_INSTRUCTOR_DEGREES[2]
  );
  const [formPosition, setFormPosition] = useState<string>(
    DEFAULT_ACADEMIC_POSITIONS[1]
  );
  const [formEmployment, setFormEmployment] = useState<string>(
    DEFAULT_EMPLOYMENT_STATUSES[0]
  );

  // View Details Modal
  const [viewingInstructor, setViewingInstructor] =
    useState<InstructorMasterDoc | null>(null);

  // Tab 2 Assignment Form & Filters
  const [asgFacultyId, setAsgFacultyId] = useState('');
  const [asgCurriculumId, setAsgCurriculumId] = useState('');
  const [asgInstructorId, setAsgInstructorId] = useState('');
  const [asgType, setAsgType] =
    useState<InstructorAssignmentType>('curriculumResponsible');
  const [asgNote, setAsgNote] = useState('');
  const [asgFilterCurriculum, setAsgFilterCurriculum] = useState('ALL');
  const [asgFilterType, setAsgFilterType] = useState('ALL');
  const [asgSearch, setAsgSearch] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [
        yearList,
        facYears,
        curYears,
        insMasters,
        insYears,
        asgList,
        logs,
      ] = await Promise.all([
        listAcademicYears(),
        listFacultyYearRecords(),
        listCurriculumYearRecords(),
        listInstructorMasters(),
        listInstructorYearRecords(),
        listInstructorAssignments(),
        listMasterAuditLogs(),
      ]);
      setYears(yearList);
      setFacultyYearRecords(facYears);
      setCurriculumYearRecords(curYears);
      setInstructors(insMasters);
      setInstructorYearRecords(insYears);
      setAssignments(asgList);
      setAuditLogs(
        logs.filter(
          (l) =>
            l.entityType === 'instructor' ||
            l.entityType === 'instructorYearRecord' ||
            l.entityType === 'instructorAssignment'
        )
      );

      setSelectedYearId((prev) => {
        if (prev && yearList.some((y) => y.academicYearId === prev)) return prev;
        return yearList[0]?.academicYearId ?? '';
      });
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถโหลดข้อมูลอาจารย์ได้ กรุณาลองใหม่อีกครั้ง')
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

  // Lookup maps
  const instructorMap = useMemo(() => {
    const map = new Map<string, InstructorMasterDoc>();
    for (const i of instructors) map.set(i.instructorId, i);
    return map;
  }, [instructors]);

  const yearSnapshotByInstructor = useMemo(() => {
    const map = new Map<string, InstructorYearRecordDoc>();
    for (const r of instructorYearRecords) {
      if (r.academicYearId === selectedYearId) {
        map.set(r.instructorId, r);
      }
    }
    return map;
  }, [instructorYearRecords, selectedYearId]);

  const activeFacultiesInYear = useMemo(
    () =>
      facultyYearRecords.filter(
        (f) => f.academicYearId === selectedYearId && f.isActive
      ),
    [facultyYearRecords, selectedYearId]
  );

  const activeCurriculaInYear = useMemo(
    () =>
      curriculumYearRecords.filter(
        (c) => c.academicYearId === selectedYearId && c.isActive
      ),
    [curriculumYearRecords, selectedYearId]
  );

  const curriculaForSelectedAsgFaculty = useMemo(
    () => activeCurriculaInYear.filter((c) => c.facultyId === asgFacultyId),
    [activeCurriculaInYear, asgFacultyId]
  );

  // Sync assignment dropdowns cleanly when year/faculty changes
  useEffect(() => {
    if (
      activeFacultiesInYear.length > 0 &&
      !activeFacultiesInYear.some((f) => f.facultyId === asgFacultyId)
    ) {
      setAsgFacultyId(activeFacultiesInYear[0].facultyId);
    } else if (activeFacultiesInYear.length === 0) {
      setAsgFacultyId('');
    }
  }, [activeFacultiesInYear, asgFacultyId]);

  useEffect(() => {
    if (
      curriculaForSelectedAsgFaculty.length > 0 &&
      !curriculaForSelectedAsgFaculty.some(
        (c) => c.curriculumId === asgCurriculumId
      )
    ) {
      setAsgCurriculumId(curriculaForSelectedAsgFaculty[0].curriculumId);
    } else if (curriculaForSelectedAsgFaculty.length === 0) {
      setAsgCurriculumId('');
    }
  }, [curriculaForSelectedAsgFaculty, asgCurriculumId]);

  const activeInstructors = useMemo(
    () => instructors.filter((i) => i.isActive),
    [instructors]
  );

  useEffect(() => {
    if (
      activeInstructors.length > 0 &&
      !activeInstructors.some((i) => i.instructorId === asgInstructorId)
    ) {
      setAsgInstructorId(activeInstructors[0].instructorId);
    }
  }, [activeInstructors, asgInstructorId]);

  // Tab 1 Filtered Instructors (reflecting year snapshot if available)
  const filteredInstructors = useMemo(() => {
    const q = searchMaster.trim().toLowerCase();
    return instructors.filter((ins) => {
      const snap = yearSnapshotByInstructor.get(ins.instructorId);
      const effDegree = snap?.highestDegree ?? ins.highestDegree;
      const effPosition = snap?.academicPosition ?? ins.academicPosition;
      const effEmployment = snap?.employmentStatus ?? ins.employmentStatus;

      if (degreeFilter !== 'ALL' && effDegree !== degreeFilter) return false;
      if (positionFilter !== 'ALL' && effPosition !== positionFilter) return false;
      if (employmentFilter !== 'ALL' && effEmployment !== employmentFilter) {
        return false;
      }
      if (!q) return true;
      const fullTH = `${ins.prefix}${ins.firstNameTH} ${ins.lastNameTH}`.toLowerCase();
      const fullEN = `${ins.firstNameEN} ${ins.lastNameEN}`.toLowerCase();
      return (
        ins.instructorCode.toLowerCase().includes(q) ||
        fullTH.includes(q) ||
        fullEN.includes(q)
      );
    });
  }, [
    instructors,
    yearSnapshotByInstructor,
    searchMaster,
    degreeFilter,
    positionFilter,
    employmentFilter,
  ]);

  // Tab 2 Assignments in Selected Year & Multi-Curriculum Counter
  const assignmentsInYear = useMemo(
    () => assignments.filter((a) => a.academicYearId === selectedYearId),
    [assignments, selectedYearId]
  );

  const curriculumCountPerInstructorInYear = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const a of assignmentsInYear) {
      if (!a.isActive) continue;
      if (!map.has(a.instructorId)) map.set(a.instructorId, new Set());
      map.get(a.instructorId)?.add(a.curriculumId);
    }
    return map;
  }, [assignmentsInYear]);

  const facultyNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of facultyYearRecords) {
      if (f.academicYearId === selectedYearId) {
        map.set(f.facultyId, `${f.facultyCode} — ${f.facultyNameTH}`);
      } else if (!map.has(f.facultyId)) {
        map.set(f.facultyId, `${f.facultyCode} — ${f.facultyNameTH}`);
      }
    }
    return map;
  }, [facultyYearRecords, selectedYearId]);

  const curriculumNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of curriculumYearRecords) {
      if (c.academicYearId === selectedYearId) {
        map.set(c.curriculumId, `${c.curriculumCode} — ${c.curriculumNameTH}`);
      } else if (!map.has(c.curriculumId)) {
        map.set(c.curriculumId, `${c.curriculumCode} — ${c.curriculumNameTH}`);
      }
    }
    return map;
  }, [curriculumYearRecords, selectedYearId]);

  const filteredAssignments = useMemo(() => {
    const q = asgSearch.trim().toLowerCase();
    return assignmentsInYear.filter((a) => {
      if (
        asgFilterCurriculum !== 'ALL' &&
        a.curriculumId !== asgFilterCurriculum
      ) {
        return false;
      }
      if (asgFilterType !== 'ALL' && a.assignmentType !== asgFilterType) {
        return false;
      }
      if (!q) return true;
      const ins = instructorMap.get(a.instructorId);
      const insLabel = ins
        ? `${ins.instructorCode} ${ins.prefix}${ins.firstNameTH} ${ins.lastNameTH}`.toLowerCase()
        : a.instructorId.toLowerCase();
      const curLabel = (curriculumNameById.get(a.curriculumId) ?? a.curriculumId).toLowerCase();
      return insLabel.includes(q) || curLabel.includes(q) || a.note.toLowerCase().includes(q);
    });
  }, [
    assignmentsInYear,
    asgFilterCurriculum,
    asgFilterType,
    asgSearch,
    instructorMap,
    curriculumNameById,
  ]);

  // Handlers for Tab 1
  const openCreateInstructorModal = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingInstructor(null);
    setFormCode('');
    setFormPrefix('อ.');
    setFormFirstTH('');
    setFormLastTH('');
    setFormFirstEN('');
    setFormLastEN('');
    setFormGender(DEFAULT_GENDERS[0]);
    setFormDegree(DEFAULT_INSTRUCTOR_DEGREES[2]);
    setFormPosition(DEFAULT_ACADEMIC_POSITIONS[1]);
    setFormEmployment(DEFAULT_EMPLOYMENT_STATUSES[0]);
    setShowInstructorModal(true);
  };

  const openEditInstructorModal = (ins: InstructorMasterDoc) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingInstructor(ins);
    const snap = yearSnapshotByInstructor.get(ins.instructorId);
    setFormCode(ins.instructorCode);
    setFormPrefix(ins.prefix);
    setFormFirstTH(ins.firstNameTH);
    setFormLastTH(ins.lastNameTH);
    setFormFirstEN(ins.firstNameEN);
    setFormLastEN(ins.lastNameEN);
    setFormGender(ins.gender || DEFAULT_GENDERS[0]);
    setFormDegree(snap?.highestDegree ?? ins.highestDegree);
    setFormPosition(snap?.academicPosition ?? ins.academicPosition);
    setFormEmployment(snap?.employmentStatus ?? ins.employmentStatus);
    setShowInstructorModal(true);
  };

  const handleSubmitInstructor = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const writableYearId =
        currentYearDoc && currentYearDoc.status !== 'Closed'
          ? currentYearDoc.academicYearId
          : null;

      if (!editingInstructor) {
        await createInstructor(currentAdmin, {
          instructorCode: formCode,
          prefix: formPrefix,
          firstNameTH: formFirstTH,
          lastNameTH: formLastTH,
          firstNameEN: formFirstEN,
          lastNameEN: formLastEN,
          gender: formGender,
          highestDegree: formDegree,
          academicPosition: formPosition,
          employmentStatus: formEmployment,
          academicYearId: writableYearId,
        });
        setSuccessMessage(
          `เพิ่มข้อมูลอาจารย์ ${formPrefix}${formFirstTH.trim()} ${formLastTH.trim()} เรียบร้อยแล้ว`
        );
      } else {
        await updateInstructorProfileAndYearRecord(
          currentAdmin,
          editingInstructor.instructorId,
          writableYearId,
          {
            prefix: formPrefix,
            firstNameTH: formFirstTH,
            lastNameTH: formLastTH,
            firstNameEN: formFirstEN,
            lastNameEN: formLastEN,
            gender: formGender,
            highestDegree: formDegree,
            academicPosition: formPosition,
            employmentStatus: formEmployment,
          }
        );
        setSuccessMessage(
          `อัปเดตข้อมูลอาจารย์ ${editingInstructor.instructorCode}${writableYearId ? ` พร้อมสถานะประจำปีการศึกษา ${writableYearId} (ไม่กระทบประวัติปีอื่น)` : ''} เรียบร้อยแล้ว`
        );
      }
      setShowInstructorModal(false);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถบันทึกข้อมูลอาจารย์ได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleInstructorStatus = async (ins: InstructorMasterDoc) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await toggleInstructorMasterStatus(
        currentAdmin,
        ins.instructorId,
        !ins.isActive
      );
      setSuccessMessage(
        `${!ins.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน (Soft Delete)'} อาจารย์ ${ins.instructorCode} เรียบร้อยแล้ว`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปลี่ยนสถานะอาจารย์ได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handlers for Tab 2
  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedYearId || !asgFacultyId || !asgCurriculumId || !asgInstructorId) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await createInstructorAssignment(currentAdmin, {
        academicYearId: selectedYearId,
        facultyId: asgFacultyId,
        curriculumId: asgCurriculumId,
        instructorId: asgInstructorId,
        assignmentType: asgType,
        note: asgNote,
      });
      setAsgNote('');
      setSuccessMessage(
        `บันทึกการกำหนดอาจารย์ (${ASSIGNMENT_TYPE_LABELS_TH[asgType]}) เข้าหลักสูตรในปีการศึกษา พ.ศ. ${selectedYearId} เรียบร้อยแล้ว`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถบันทึกการกำหนดอาจารย์เข้าหลักสูตรได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleAssignment = async (asg: InstructorAssignmentDoc) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await toggleInstructorAssignmentStatus(
        currentAdmin,
        asg.assignmentId,
        !asg.isActive
      );
      setSuccessMessage(
        `${!asg.isActive ? 'เปิดใช้งาน' : 'ยกเลิก (Soft Delete)'} การผูกอาจารย์เรียบร้อยแล้ว`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปลี่ยนสถานะการผูกอาจารย์ได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Details modal computed data
  const viewingInstructorSnapshots = useMemo(() => {
    if (!viewingInstructor) return [];
    return instructorYearRecords
      .filter((r) => r.instructorId === viewingInstructor.instructorId)
      .sort((a, b) => b.year - a.year);
  }, [instructorYearRecords, viewingInstructor]);

  const viewingInstructorAssignments = useMemo(() => {
    if (!viewingInstructor) return [];
    return assignments
      .filter((a) => a.instructorId === viewingInstructor.instructorId)
      .sort((a, b) => b.year - a.year);
  }, [assignments, viewingInstructor]);

  const viewingInstructorLogs = useMemo(() => {
    if (!viewingInstructor) return [];
    return auditLogs.filter(
      (l) =>
        l.entityId === viewingInstructor.instructorId ||
        l.entityId.includes(viewingInstructor.instructorId)
    );
  }, [auditLogs, viewingInstructor]);

  return (
    <div className="space-y-6">
      {/* Header & Shared Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <Users aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการข้อมูลอาจารย์และกำหนดเข้าหลักสูตร (Instructor Management)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              รองรับฐานข้อมูลกลางอาจารย์ ประวัติวุฒิ/ตำแหน่งรายปี และความสัมพันธ์แบบ Many-to-Many (อาจารย์ 1 คนสังกัด/สอนได้หลายหลักสูตร)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="instructor-year-selector"
              className="text-xs font-semibold text-slate-600"
            >
              ปีการศึกษา:
            </label>
            <select
              id="instructor-year-selector"
              value={selectedYearId}
              onChange={(e) => {
                setSelectedYearId(e.target.value);
                setAsgFilterCurriculum('ALL');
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
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div role="tablist" aria-label="ส่วนจัดการข้อมูลอาจารย์" className="flex gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'master'}
            onClick={() => {
              setActiveTab('master');
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'master'
                ? 'border-blue-700 text-blue-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users aria-hidden="true" className="h-4 w-4" />
            <span>จัดการข้อมูลอาจารย์ ({instructors.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assignments'}
            onClick={() => {
              setActiveTab('assignments');
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'assignments'
                ? 'border-blue-700 text-blue-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 aria-hidden="true" className="h-4 w-4" />
            <span>
              กำหนดอาจารย์เข้าหลักสูตร ปี {selectedYearId || '—'} (
              {assignmentsInYear.filter((a) => a.isActive).length})
            </span>
          </button>
        </div>

        {activeTab === 'master' && (
          <button
            type="button"
            onClick={openCreateInstructorModal}
            className="mb-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>เพิ่มอาจารย์ใหม่</span>
          </button>
        )}
      </div>

      {/* Closed Year Banner */}
      {currentYearDoc && <ClosedYearLockBanner yearDoc={currentYearDoc} />}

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

      {/* ==================== TAB 1: INSTRUCTOR MASTER & YEAR STATUS ==================== */}
      {activeTab === 'master' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchMaster}
                onChange={(e) => setSearchMaster(e.target.value)}
                placeholder="ค้นหารหัส / ชื่อ-นามสกุลอาจารย์..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="กรองตามวุฒิการศึกษา"
              value={degreeFilter}
              onChange={(e) => setDegreeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">ทุกวุฒิการศึกษา</option>
              {DEFAULT_INSTRUCTOR_DEGREES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="กรองตามตำแหน่งทางวิชาการ"
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">ทุกตำแหน่งทางวิชาการ</option>
              {DEFAULT_ACADEMIC_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="กรองตามสถานะการปฏิบัติงาน"
              value={employmentFilter}
              onChange={(e) => setEmploymentFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">ทุกสถานะการปฏิบัติงาน</option>
              {DEFAULT_EMPLOYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Instructors Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                รายชื่ออาจารย์ทั้งหมด ({filteredInstructors.length} รายการ)
              </h3>
              {selectedYearId && (
                <span className="text-xs text-slate-500">
                  แสดงวุฒิ/ตำแหน่ง/สถานะตามข้อมูลปีการศึกษา พ.ศ. {selectedYearId} (หากมีบันทึกประจำปี)
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">รหัสอาจารย์</th>
                    <th className="px-4 py-3">ชื่อ-นามสกุล</th>
                    <th className="px-4 py-3">เพศ</th>
                    <th className="px-4 py-3">วุฒิการศึกษา</th>
                    <th className="px-4 py-3">ตำแหน่งทางวิชาการ</th>
                    <th className="px-4 py-3">สถานะการปฏิบัติงาน</th>
                    <th className="px-4 py-3">สถานะระบบ</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                        กำลังโหลดข้อมูลอาจารย์...
                      </td>
                    </tr>
                  ) : filteredInstructors.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                        ยังไม่มีข้อมูลอาจารย์ที่ตรงตามตัวกรอง
                      </td>
                    </tr>
                  ) : (
                    filteredInstructors.map((ins) => {
                      const snap = yearSnapshotByInstructor.get(ins.instructorId);
                      const effDegree = snap?.highestDegree ?? ins.highestDegree;
                      const effPosition =
                        snap?.academicPosition ?? ins.academicPosition;
                      const effEmployment =
                        snap?.employmentStatus ?? ins.employmentStatus;

                      return (
                        <tr
                          key={ins.instructorId}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-xs font-semibold text-blue-900">
                              {ins.instructorCode}
                            </span>
                            <p className="font-mono text-[10px] text-slate-400">
                              ID: {ins.instructorId}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900">
                              {ins.prefix}
                              {ins.firstNameTH} {ins.lastNameTH}
                            </p>
                            {(ins.firstNameEN || ins.lastNameEN) && (
                              <p className="text-xs text-slate-500">
                                {ins.firstNameEN} {ins.lastNameEN}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            {ins.gender || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            {effDegree}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            {effPosition}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                              {effEmployment}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <ActiveStatusBadge isActive={ins.isActive} />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingInstructor(ins)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditInstructorModal(ins)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() =>
                                  void handleToggleInstructorStatus(ins)
                                }
                                className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                                  ins.isActive
                                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                <Power aria-hidden="true" className="h-3.5 w-3.5" />
                                <span>
                                  {ins.isActive ? 'Deactivate' : 'Reactivate'}
                                </span>
                              </button>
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
        </div>
      )}

      {/* ==================== TAB 2: INSTRUCTOR ASSIGNMENT (MANY-TO-MANY) ==================== */}
      {activeTab === 'assignments' && (
        <div className="space-y-6">
          {/* Assignment Form Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <h3 className="text-sm font-bold text-slate-900">
              กำหนดอาจารย์เข้าหลักสูตร (ปีการศึกษา พ.ศ. {selectedYearId || '—'})
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              รองรับความสัมพันธ์แบบ Many-to-Many: อาจารย์ 1 คนสามารถเป็นอาจารย์ประจำหรืออาจารย์ผู้สอนได้หลายหลักสูตร — ระบบป้องกันการเพิ่มอาจารย์ผู้รับผิดชอบหลักสูตรซ้ำในหลักสูตรและปีเดียวกัน
            </p>

            <form
              onSubmit={(e) => void handleCreateAssignment(e)}
              className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  คณะ (Active ในปี {selectedYearId || '—'}){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  disabled={isSelectedYearClosed || activeFacultiesInYear.length === 0}
                  value={asgFacultyId}
                  onChange={(e) => setAsgFacultyId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                >
                  {activeFacultiesInYear.length === 0 ? (
                    <option value="">ไม่มีคณะที่เปิดใช้งานในปีนี้</option>
                  ) : (
                    activeFacultiesInYear.map((f) => (
                      <option key={f.facultyId} value={f.facultyId}>
                        {f.facultyCode} — {f.facultyNameTH}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  หลักสูตร (Active ในคณะและปีนี้){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  disabled={
                    isSelectedYearClosed ||
                    curriculaForSelectedAsgFaculty.length === 0
                  }
                  value={asgCurriculumId}
                  onChange={(e) => setAsgCurriculumId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                >
                  {curriculaForSelectedAsgFaculty.length === 0 ? (
                    <option value="">ไม่มีหลักสูตรในคณะนี้</option>
                  ) : (
                    curriculaForSelectedAsgFaculty.map((c) => (
                      <option key={c.curriculumId} value={c.curriculumId}>
                        {c.curriculumCode} — {c.curriculumNameTH}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  อาจารย์ (Active) <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  disabled={isSelectedYearClosed || activeInstructors.length === 0}
                  value={asgInstructorId}
                  onChange={(e) => setAsgInstructorId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                >
                  {activeInstructors.length === 0 ? (
                    <option value="">ยังไม่มีอาจารย์ในระบบ</option>
                  ) : (
                    activeInstructors.map((i) => (
                      <option key={i.instructorId} value={i.instructorId}>
                        {i.instructorCode} — {i.prefix}
                        {i.firstNameTH} {i.lastNameTH}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  ประเภทอาจารย์ในหลักสูตร <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  disabled={isSelectedYearClosed}
                  value={asgType}
                  onChange={(e) =>
                    setAsgType(e.target.value as InstructorAssignmentType)
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                >
                  <option value="curriculumResponsible">
                    {ASSIGNMENT_TYPE_LABELS_TH.curriculumResponsible} (ห้ามซ้ำในหลักสูตร/ปีเดียวกัน)
                  </option>
                  <option value="curriculumLecturer">
                    {ASSIGNMENT_TYPE_LABELS_TH.curriculumLecturer} (รองรับหลายหลักสูตร)
                  </option>
                  <option value="courseInstructor">
                    {ASSIGNMENT_TYPE_LABELS_TH.courseInstructor} (รองรับหลายรายการ/หลายหลักสูตร)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  หมายเหตุ / รายวิชาที่สอน (ถ้ามี)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  disabled={isSelectedYearClosed}
                  value={asgNote}
                  onChange={(e) => setAsgNote(e.target.value)}
                  placeholder="เช่น ประธานหลักสูตร หรือ CS101"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={
                    isSelectedYearClosed ||
                    isSubmitting ||
                    !asgCurriculumId ||
                    !asgInstructorId
                  }
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Link2 aria-hidden="true" className="h-4 w-4" />
                  <span>
                    {isSubmitting
                      ? 'กำลังบันทึก...'
                      : 'บันทึกการกำหนดอาจารย์เข้าหลักสูตร'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Assignments Filter & Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                รายการอาจารย์ที่กำหนดเข้าหลักสูตร ปีการศึกษา พ.ศ. {selectedYearId || '—'} ({filteredAssignments.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={asgSearch}
                  onChange={(e) => setAsgSearch(e.target.value)}
                  placeholder="ค้นหาชื่ออาจารย์ / หลักสูตร..."
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <select
                  aria-label="กรองตามหลักสูตร"
                  value={asgFilterCurriculum}
                  onChange={(e) => setAsgFilterCurriculum(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="ALL">ทุกหลักสูตร</option>
                  {activeCurriculaInYear.map((c) => (
                    <option key={c.curriculumId} value={c.curriculumId}>
                      {c.curriculumCode} — {c.curriculumNameTH}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="กรองตามประเภทอาจารย์"
                  value={asgFilterType}
                  onChange={(e) => setAsgFilterType(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="ALL">ทุกประเภท</option>
                  <option value="curriculumResponsible">
                    {ASSIGNMENT_TYPE_LABELS_TH.curriculumResponsible}
                  </option>
                  <option value="curriculumLecturer">
                    {ASSIGNMENT_TYPE_LABELS_TH.curriculumLecturer}
                  </option>
                  <option value="courseInstructor">
                    {ASSIGNMENT_TYPE_LABELS_TH.courseInstructor}
                  </option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">อาจารย์</th>
                    <th className="px-4 py-3">หลักสูตร / คณะ</th>
                    <th className="px-4 py-3">ประเภทอาจารย์</th>
                    <th className="px-4 py-3">หมายเหตุ</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        ยังไม่มีรายการกำหนดอาจารย์เข้าหลักสูตรในปีการศึกษา พ.ศ. {selectedYearId || '—'}
                      </td>
                    </tr>
                  ) : (
                    filteredAssignments.map((asg) => {
                      const ins = instructorMap.get(asg.instructorId);
                      const multiCurCount =
                        curriculumCountPerInstructorInYear.get(asg.instructorId)
                          ?.size ?? 0;

                      return (
                        <tr
                          key={asg.assignmentId}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900">
                              {ins
                                ? `${ins.prefix}${ins.firstNameTH} ${ins.lastNameTH}`
                                : asg.instructorId}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-500">
                                {ins?.instructorCode ?? asg.instructorId}
                              </span>
                              {multiCurCount > 1 && (
                                <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                                  ผูกอยู่ {multiCurCount} หลักสูตรในปีนี้
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-medium text-slate-900">
                              {curriculumNameById.get(asg.curriculumId) ??
                                asg.curriculumId}
                            </p>
                            <p className="text-slate-500">
                              {facultyNameById.get(asg.facultyId) ?? asg.facultyId}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 font-semibold ${
                                asg.assignmentType === 'curriculumResponsible'
                                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                                  : asg.assignmentType === 'curriculumLecturer'
                                    ? 'border-teal-200 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}
                            >
                              {ASSIGNMENT_TYPE_LABELS_TH[asg.assignmentType]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            {asg.note || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <ActiveStatusBadge isActive={asg.isActive} />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              disabled={isSelectedYearClosed || isSubmitting}
                              onClick={() => void handleToggleAssignment(asg)}
                              className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                                asg.isActive
                                  ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <Power aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>
                                {asg.isActive ? 'ยกเลิกการผูก' : 'เปิดใช้งานอีกครั้ง'}
                              </span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT INSTRUCTOR ==================== */}
      {showInstructorModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingInstructor ? 'แก้ไขข้อมูลอาจารย์' : 'เพิ่มอาจารย์ใหม่'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingInstructor
                    ? `แก้ไขข้อมูลอาจารย์ ${editingInstructor.instructorCode}`
                    : 'เพิ่มอาจารย์ใหม่เข้าฐานข้อมูลกลาง'}
                </h3>
                <p className="text-xs text-slate-500">
                  {currentYearDoc && currentYearDoc.status !== 'Closed'
                    ? `บันทึกวุฒิการศึกษา ตำแหน่งทางวิชาการ และสถานะการปฏิบัติงานสำหรับปีการศึกษา พ.ศ. ${currentYearDoc.academicYearId} โดยไม่กระทบประวัติปีอื่น`
                    : 'กำลังบันทึกเฉพาะข้อมูล Master (ปีการศึกษาที่เลือกถูกปิดแล้วหรือยังไม่ได้สร้าง)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructorModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitInstructor(e)}
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสอาจารย์ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingInstructor)}
                    maxLength={32}
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="เช่น INS-001"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    คำนำหน้า
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formPrefix}
                    onChange={(e) => setFormPrefix(e.target.value)}
                    placeholder="เช่น ผศ.ดร., อ., รศ."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    เพศ
                  </label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {DEFAULT_GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อ (ภาษาไทย) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formFirstTH}
                    onChange={(e) => setFormFirstTH(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    นามสกุล (ภาษาไทย) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formLastTH}
                    onChange={(e) => setFormLastTH(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อ (ภาษาอังกฤษ - ถ้ามี)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formFirstEN}
                    onChange={(e) => setFormFirstEN(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    นามสกุล (ภาษาอังกฤษ - ถ้ามี)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formLastEN}
                    onChange={(e) => setFormLastEN(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    วุฒิการศึกษาสูงสุด <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formDegree}
                    onChange={(e) => setFormDegree(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {DEFAULT_INSTRUCTOR_DEGREES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ตำแหน่งทางวิชาการ <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {DEFAULT_ACADEMIC_POSITIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    สถานะการปฏิบัติงาน <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formEmployment}
                    onChange={(e) => setFormEmployment(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {DEFAULT_EMPLOYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowInstructorModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลอาจารย์'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: VIEW INSTRUCTOR DETAILS ==================== */}
      {viewingInstructor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดอาจารย์"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-800">
                  {viewingInstructor.instructorCode} · Stable ID:{' '}
                  {viewingInstructor.instructorId}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {viewingInstructor.prefix}
                  {viewingInstructor.firstNameTH} {viewingInstructor.lastNameTH}
                </h3>
                {(viewingInstructor.firstNameEN || viewingInstructor.lastNameEN) && (
                  <p className="text-xs text-slate-500">
                    {viewingInstructor.firstNameEN} {viewingInstructor.lastNameEN}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingInstructor(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {/* Year Snapshots */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติวุฒิ / ตำแหน่ง / สถานะการปฏิบัติงานรายปีการศึกษา (
                  {viewingInstructorSnapshots.length})
                </h4>
                {viewingInstructorSnapshots.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                    ยังไม่มีบันทึกแยกรายปี (ใช้ค่าเริ่มต้นจาก Master:{' '}
                    {viewingInstructor.highestDegree} ·{' '}
                    {viewingInstructor.academicPosition} ·{' '}
                    {viewingInstructor.employmentStatus})
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {viewingInstructorSnapshots.map((s) => (
                      <div
                        key={s.instructorYearRecordId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            พ.ศ. {s.academicYearId}
                          </span>
                          <span className="mx-2 text-slate-300">|</span>
                          <span className="text-slate-700">
                            {s.highestDegree} · {s.academicPosition} ·{' '}
                            {s.employmentStatus}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatThaiDateTime(s.updatedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Curriculum Assignments History */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติการผูกเข้าหลักสูตร (Many-to-Many) ({viewingInstructorAssignments.length})
                </h4>
                {viewingInstructorAssignments.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                    ยังไม่มีการกำหนดเข้าหลักสูตร
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {viewingInstructorAssignments.map((a) => (
                      <div
                        key={a.assignmentId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            พ.ศ. {a.academicYearId}
                          </span>
                          <span className="mx-2 text-slate-300">|</span>
                          <span className="text-slate-800">
                            {curriculumNameById.get(a.curriculumId) ??
                              a.curriculumId}
                          </span>
                          <span className="ml-2 text-teal-800">
                            ({ASSIGNMENT_TYPE_LABELS_TH[a.assignmentType]})
                          </span>
                        </div>
                        <ActiveStatusBadge isActive={a.isActive} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit Logs */}
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  ประวัติการเปลี่ยนแปลง (Audit Log)
                </h4>
                <AuditLogListPanel logs={viewingInstructorLogs} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
