import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  Eye,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatTargetValueDisplay,
  parseAndValidateTargetValue,
} from '../../lib/formulaEngine';
import {
  buildDeterministicTargetId,
  createIndependentTarget,
  deleteIndependentTarget,
  listIndicators,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
  listScopedIndicatorTargets,
  updateIndependentTarget,
} from '../../lib/indicatorTargetService';
import {
  listAcademicYears,
  MasterDataValidationError,
} from '../../lib/masterDataService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import {
  EVALUATION_DIRECTION_OPTIONS,
  ORG_LEVEL_LABELS_TH,
  type EntityStatus,
  type IndicatorDoc,
  type IndicatorOrgLevel,
  type IndicatorTargetDoc,
} from '../../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import {
  AcademicYearStatusBadge,
  ActiveStatusBadge,
  ClosedYearLockBanner,
} from '../masterData/MasterDataShared';

export interface TargetManagementProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
}

interface TargetRowViewModel {
  indicator: IndicatorDoc;
  target: IndicatorTargetDoc | null;
}

interface TargetModalState {
  mode: 'create' | 'edit';
  indicator: IndicatorDoc;
  existingTarget: IndicatorTargetDoc | null;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  entityLabel: string;
}

const LEVEL_TAB_CONFIG: Array<{
  level: IndicatorOrgLevel;
  labelEn: string;
  labelTh: string;
  Icon: typeof GraduationCap;
}> = [
  {
    level: 'UNIVERSITY',
    labelEn: 'University Target',
    labelTh: 'ระดับมหาวิทยาลัย',
    Icon: GraduationCap,
  },
  {
    level: 'FACULTY',
    labelEn: 'Faculty Target',
    labelTh: 'ระดับคณะ',
    Icon: Building2,
  },
  {
    level: 'CURRICULUM',
    labelEn: 'Curriculum Target',
    labelTh: 'ระดับหลักสูตร',
    Icon: BookOpen,
  },
];

function getAllowedTabsForRole(role: ResolvedUserScope['role']): IndicatorOrgLevel[] {
  if (role === 'admin' || role === 'universityExecutive') {
    return ['UNIVERSITY', 'FACULTY', 'CURRICULUM'];
  }
  if (role === 'facultyExecutive') {
    return ['FACULTY', 'CURRICULUM'];
  }
  return ['CURRICULUM'];
}

function getDataTypeInputHint(dataType: string): string {
  switch (dataType) {
    case 'Number':
      return 'กรอกจำนวนเต็ม (Integer) เช่น 10, 25';
    case 'Count':
      return 'กรอกจำนวนนับเต็มตั้งแต่ 0 ขึ้นไป เช่น 0, 12, 50';
    case 'Percentage':
      return 'กรอกค่าร้อยละระหว่าง 0 ถึง 100 เช่น 80 หรือ 85.5';
    case 'Decimal':
      return 'กรอกเลขทศนิยม เช่น 3.50, 4.25';
    case 'Currency':
      return 'กรอกจำนวนเงินตั้งแต่ 0 ขึ้นไป เช่น 250000';
    case 'Boolean':
      return 'เลือกค่าตรรกะ ใช่ (true) หรือ ไม่ใช่ (false)';
    case 'Text':
      return 'กรอกข้อความเกณฑ์เป้าหมาย เช่น ผ่านเกณฑ์มาตรฐาน';
    default:
      return 'กรอกค่าเป้าหมายให้สอดคล้องกับประเภทข้อมูลของตัวชี้วัด';
  }
}

export function TargetManagement({
  currentUser,
  userScope,
}: TargetManagementProps) {
  const isAdmin = userScope.role === 'admin';
  const allowedTabs = useMemo(
    () => getAllowedTabsForRole(userScope.role),
    [userScope.role]
  );

  // Master & Target Data State
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<IndicatorOrgLevel>(allowedTabs[0]);

  const [indicators, setIndicators] = useState<IndicatorDoc[]>([]);
  const [facultyRecords, setFacultyRecords] = useState<FacultyYearRecordDoc[]>([]);
  const [curriculumRecords, setCurriculumRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [targets, setTargets] = useState<IndicatorTargetDoc[]>([]);

  // Entity Selection per Tab
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>('');
  const [selectedCurFacultyFilter, setSelectedCurFacultyFilter] =
    useState<string>('ALL');
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>('');

  // Table Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showMissingOnly, setShowMissingOnly] = useState(false);

  // Loading & Feedback State
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isYearLoading, setIsYearLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal State (Add / Edit)
  const [modalState, setModalState] = useState<TargetModalState | null>(null);
  const [rawTargetValue, setRawTargetValue] = useState<string>('');
  const [targetNote, setTargetNote] = useState<string>('');
  const [targetStatus, setTargetStatus] = useState<EntityStatus>('active');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirmation Modal State
  const [deleteConfirm, setDeleteConfirm] = useState<{
    target: IndicatorTargetDoc;
    indicator: IndicatorDoc;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Ensure activeTab always belongs to allowedTabs when role changes
  useEffect(() => {
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeTab]);

  // Step 1: Load Academic Years + Indicators
  const loadBaseData = useCallback(async () => {
    setIsInitialLoading(true);
    setErrorMessage(null);
    try {
      const [yearsList, indList] = await Promise.all([
        listAcademicYears(),
        listIndicators(),
      ]);
      setAcademicYears(yearsList);
      setIndicators(indList);

      setSelectedYearId((prev) => {
        if (prev && yearsList.some((y) => y.academicYearId === prev)) {
          return prev;
        }
        const preferred =
          yearsList.find((y) => y.status !== 'Closed') ?? yearsList[0];
        return preferred ? preferred.academicYearId : '';
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'ไม่สามารถโหลดข้อมูลปีการศึกษาและตัวชี้วัดได้'
      );
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBaseData();
  }, [loadBaseData]);

  // Step 2: Load Year-Scoped Master Data (Module 3) & Independent Targets (Module 4)
  const loadYearScopedData = useCallback(
    async (yearId: string) => {
      if (!yearId) {
        setFacultyRecords([]);
        setCurriculumRecords([]);
        setTargets([]);
        return;
      }
      setIsYearLoading(true);
      setErrorMessage(null);
      try {
        const [facList, curList, tgtList] = await Promise.all([
          listScopedFacultyYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            academicYearId: yearId,
          }),
          listScopedCurriculumYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId: yearId,
          }),
          listScopedIndicatorTargets({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId: yearId,
          }),
        ]);
        setFacultyRecords(facList);
        setCurriculumRecords(curList);
        setTargets(tgtList);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'ไม่สามารถโหลดข้อมูลหน่วยงานและค่าเป้าหมายประจำปีการศึกษาได้'
        );
      } finally {
        setIsYearLoading(false);
      }
    },
    [userScope]
  );

  useEffect(() => {
    if (selectedYearId) {
      void loadYearScopedData(selectedYearId);
    }
  }, [selectedYearId, loadYearScopedData]);

  const selectedYearDoc = useMemo(
    () => academicYears.find((y) => y.academicYearId === selectedYearId) ?? null,
    [academicYears, selectedYearId]
  );

  const isYearClosed = selectedYearDoc?.status === 'Closed';
  const canWrite = isAdmin && Boolean(selectedYearDoc) && !isYearClosed;

  // Active Faculties in selected year
  const activeFacultiesInYear = useMemo(
    () => facultyRecords.filter((f) => f.isActive),
    [facultyRecords]
  );

  // Active Curricula in selected year (optionally filtered by faculty in Curriculum tab)
  const activeCurriculaInYear = useMemo(
    () => curriculumRecords.filter((c) => c.isActive),
    [curriculumRecords]
  );

  const filteredCurriculaForSelect = useMemo(() => {
    if (
      userScope.role === 'curriculumExecutive' ||
      selectedCurFacultyFilter === 'ALL'
    ) {
      return activeCurriculaInYear;
    }
    return activeCurriculaInYear.filter(
      (c) => c.facultyId === selectedCurFacultyFilter
    );
  }, [activeCurriculaInYear, selectedCurFacultyFilter, userScope.role]);

  // Keep selectedFacultyId synced with available active faculties
  useEffect(() => {
    if (activeFacultiesInYear.length === 0) {
      setSelectedFacultyId('');
      return;
    }
    if (!activeFacultiesInYear.some((f) => f.facultyId === selectedFacultyId)) {
      setSelectedFacultyId(activeFacultiesInYear[0].facultyId);
    }
  }, [activeFacultiesInYear, selectedFacultyId]);

  // Keep selectedCurriculumId synced with filtered active curricula
  useEffect(() => {
    if (filteredCurriculaForSelect.length === 0) {
      setSelectedCurriculumId('');
      return;
    }
    if (
      !filteredCurriculaForSelect.some(
        (c) => c.curriculumId === selectedCurriculumId
      )
    ) {
      setSelectedCurriculumId(filteredCurriculaForSelect[0].curriculumId);
    }
  }, [filteredCurriculaForSelect, selectedCurriculumId]);

  const selectedFacultyObj = useMemo(
    () =>
      activeFacultiesInYear.find((f) => f.facultyId === selectedFacultyId) ??
      null,
    [activeFacultiesInYear, selectedFacultyId]
  );

  const selectedCurriculumObj = useMemo(
    () =>
      filteredCurriculaForSelect.find(
        (c) => c.curriculumId === selectedCurriculumId
      ) ?? null,
    [filteredCurriculaForSelect, selectedCurriculumId]
  );

  // Determine active context entity for current Tab
  const activeEntityContext = useMemo(() => {
    if (!selectedYearDoc) return null;
    if (activeTab === 'UNIVERSITY') {
      return {
        level: 'UNIVERSITY' as IndicatorOrgLevel,
        facultyId: null,
        curriculumId: null,
        entityLabel: `ระดับมหาวิทยาลัย (ปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId})`,
        ready: true,
      };
    }
    if (activeTab === 'FACULTY') {
      if (!selectedFacultyObj) {
        return {
          level: 'FACULTY' as IndicatorOrgLevel,
          facultyId: null,
          curriculumId: null,
          entityLabel: '',
          ready: false,
        };
      }
      return {
        level: 'FACULTY' as IndicatorOrgLevel,
        facultyId: selectedFacultyObj.facultyId,
        curriculumId: null,
        entityLabel: `${selectedFacultyObj.facultyCode} — ${selectedFacultyObj.facultyNameTH}`,
        ready: true,
      };
    }
    if (!selectedCurriculumObj) {
      return {
        level: 'CURRICULUM' as IndicatorOrgLevel,
        facultyId: null,
        curriculumId: null,
        entityLabel: '',
        ready: false,
      };
    }
    return {
      level: 'CURRICULUM' as IndicatorOrgLevel,
      facultyId: selectedCurriculumObj.facultyId,
      curriculumId: selectedCurriculumObj.curriculumId,
      entityLabel: `${selectedCurriculumObj.curriculumCode} — ${selectedCurriculumObj.curriculumNameTH}`,
      ready: true,
    };
  }, [selectedYearDoc, activeTab, selectedFacultyObj, selectedCurriculumObj]);

  // Index existing targets for the currently selected (year, level, entity)
  const targetByIndicatorId = useMemo(() => {
    const map = new Map<string, IndicatorTargetDoc>();
    if (!activeEntityContext || !activeEntityContext.ready) return map;
    for (const t of targets) {
      if (t.level !== activeEntityContext.level) continue;
      if (
        activeEntityContext.level === 'FACULTY' &&
        t.facultyId !== activeEntityContext.facultyId
      ) {
        continue;
      }
      if (
        activeEntityContext.level === 'CURRICULUM' &&
        (t.curriculumId !== activeEntityContext.curriculumId ||
          t.facultyId !== activeEntityContext.facultyId)
      ) {
        continue;
      }
      map.set(t.indicatorId, t);
    }
    return map;
  }, [targets, activeEntityContext]);

  // Build rows: all Active indicators applicable to this level + any deactivated indicator that already has a saved historical target
  const allRowsForContext = useMemo<TargetRowViewModel[]>(() => {
    if (!activeEntityContext || !activeEntityContext.ready) return [];
    const rows: TargetRowViewModel[] = [];
    for (const ind of indicators) {
      const existingTarget = targetByIndicatorId.get(ind.indicatorId) ?? null;
      const isApplicableActive =
        ind.status === 'active' &&
        ind.applicableLevels.includes(activeEntityContext.level);

      if (isApplicableActive || existingTarget) {
        rows.push({
          indicator: ind,
          target: existingTarget,
        });
      }
    }
    return rows;
  }, [indicators, targetByIndicatorId, activeEntityContext]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const row of allRowsForContext) {
      set.add(row.indicator.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allRowsForContext]);

  // Summary KPIs for current Tab & Entity
  const summaryStats = useMemo(() => {
    const activeApplicable = allRowsForContext.filter(
      (r) =>
        r.indicator.status === 'active' &&
        activeEntityContext &&
        r.indicator.applicableLevels.includes(activeEntityContext.level)
    );
    const definedCount = allRowsForContext.filter((r) => r.target !== null).length;
    const missingCount = activeApplicable.filter((r) => r.target === null).length;
    return {
      totalApplicable: activeApplicable.length,
      definedCount,
      missingCount,
    };
  }, [allRowsForContext, activeEntityContext]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allRowsForContext.filter(({ indicator, target }) => {
      if (showMissingOnly && target !== null) return false;
      if (categoryFilter !== 'ALL' && indicator.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${indicator.indicatorCode} ${indicator.indicatorName} ${indicator.indicatorNameEn} ${indicator.category} ${target?.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRowsForContext, showMissingOnly, categoryFilter, searchTerm]);

  // Open Create Target Modal
  const openCreateModal = (indicator: IndicatorDoc) => {
    if (!canWrite || !activeEntityContext || !activeEntityContext.ready) return;
    setFeedback(null);
    setModalError(null);
    setModalState({
      mode: 'create',
      indicator,
      existingTarget: null,
      level: activeEntityContext.level,
      facultyId: activeEntityContext.facultyId,
      curriculumId: activeEntityContext.curriculumId,
      entityLabel: activeEntityContext.entityLabel,
    });
    setRawTargetValue(indicator.dataType === 'Boolean' ? 'true' : '');
    setTargetNote('');
    setTargetStatus('active');
  };

  // Open Edit Target Modal
  const openEditModal = (
    indicator: IndicatorDoc,
    target: IndicatorTargetDoc
  ) => {
    if (!canWrite || !activeEntityContext || !activeEntityContext.ready) return;
    setFeedback(null);
    setModalError(null);
    setModalState({
      mode: 'edit',
      indicator,
      existingTarget: target,
      level: target.level,
      facultyId: target.facultyId,
      curriculumId: target.curriculumId,
      entityLabel: activeEntityContext.entityLabel,
    });
    setRawTargetValue(String(target.targetValue));
    setTargetNote(target.note ?? '');
    setTargetStatus(target.status);
  };

  const liveValidation = useMemo(() => {
    if (!modalState) return null;
    if (rawTargetValue.trim() === '' && modalState.indicator.dataType !== 'Boolean') {
      return null;
    }
    return parseAndValidateTargetValue(
      rawTargetValue,
      modalState.indicator.dataType
    );
  }, [modalState, rawTargetValue]);

  const handleSaveTarget = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalState || !selectedYearDoc || !canWrite) return;

    const validation = parseAndValidateTargetValue(
      rawTargetValue,
      modalState.indicator.dataType
    );
    if (!validation.valid) {
      setModalError(validation.errorTh);
      return;
    }

    setIsSubmitting(true);
    setModalError(null);
    setFeedback(null);

    try {
      if (modalState.mode === 'create') {
        await createIndependentTarget(currentUser, {
          academicYearId: selectedYearDoc.academicYearId,
          level: modalState.level,
          facultyId: modalState.facultyId,
          curriculumId: modalState.curriculumId,
          indicatorId: modalState.indicator.indicatorId,
          rawTargetValue,
          note: targetNote,
        });
        setFeedback({
          type: 'success',
          message: `กำหนดค่าเป้าหมายอิสระสำหรับ "${modalState.indicator.indicatorCode}" (${ORG_LEVEL_LABELS_TH[modalState.level]}) เรียบร้อยแล้ว`,
        });
      } else if (modalState.existingTarget) {
        await updateIndependentTarget(
          currentUser,
          modalState.existingTarget.targetId,
          {
            rawTargetValue,
            note: targetNote,
            status: targetStatus,
          }
        );
        setFeedback({
          type: 'success',
          message: `บันทึกการแก้ไขค่าเป้าหมาย "${modalState.indicator.indicatorCode}" เรียบร้อยแล้ว (ไม่กระทบเป้าหมายระดับอื่น)`,
        });
      }

      setModalState(null);
      await loadYearScopedData(selectedYearDoc.academicYearId);
    } catch (error) {
      const msg =
        error instanceof MasterDataValidationError || error instanceof Error
          ? error.message
          : 'ไม่สามารถบันทึกค่าเป้าหมายได้';
      setModalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm || !selectedYearDoc || !canWrite) return;
    setIsDeleting(true);
    setFeedback(null);
    try {
      await deleteIndependentTarget(currentUser, deleteConfirm.target.targetId);
      setFeedback({
        type: 'success',
        message: `ลบค่าเป้าหมายของ "${deleteConfirm.indicator.indicatorCode}" (${ORG_LEVEL_LABELS_TH[deleteConfirm.target.level]}) เรียบร้อยแล้ว`,
      });
      setDeleteConfirm(null);
      await loadYearScopedData(selectedYearDoc.academicYearId);
    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'ไม่สามารถลบค่าเป้าหมายได้',
      });
      setDeleteConfirm(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const getDirectionShortLabel = (dir: IndicatorDoc['direction']) => {
    const found = EVALUATION_DIRECTION_OPTIONS.find((d) => d.value === dir);
    return found ? found.labelTh : dir;
  };

  if (isInitialLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-slate-200 bg-white p-10">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
          <span>กำลังโหลดข้อมูลปีการศึกษาและตัวชี้วัดจาก Firestore...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Control Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                <Target aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Target Management — กำหนดค่าเป้าหมายแยก 3 ระดับอย่างอิสระ
                </h2>
                <p className="text-xs text-slate-500">
                  จัดการค่าเป้าหมายประจำปีการศึกษา (พ.ศ.) แยกอิสระระดับมหาวิทยาลัย คณะ และหลักสูตร โดยอ้างอิง Master Data จาก Module 3
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {academicYears.length > 0 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="target-year-select"
                  className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                >
                  ปีการศึกษา:
                </label>
                <select
                  id="target-year-select"
                  value={selectedYearId}
                  onChange={(e) => {
                    setSelectedYearId(e.target.value);
                    setFeedback(null);
                  }}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {academicYears.map((y) => (
                    <option key={y.academicYearId} value={y.academicYearId}>
                      พ.ศ. {y.academicYearId} ({y.status})
                    </option>
                  ))}
                </select>
                {selectedYearDoc && (
                  <AcademicYearStatusBadge status={selectedYearDoc.status} />
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                void loadBaseData();
                if (selectedYearId) void loadYearScopedData(selectedYearId);
              }}
              disabled={isYearLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${isYearLoading ? 'animate-spin' : ''}`}
              />
              <span>รีเฟรช</span>
            </button>
          </div>
        </div>

        {/* Independent Target Architecture Notice */}
        <div className="mt-4 flex flex-wrap items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-950">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p className="leading-relaxed">
            <span className="font-bold">หลักการ Independent Target:</span>{' '}
            ค่าเป้าหมายระดับมหาวิทยาลัย ระดับคณะ และระดับหลักสูตร{' '}
            <span className="font-semibold">แยกบันทึกเป็นอิสระต่อกันอย่างสมบูรณ์</span>{' '}
            ไม่มีการสืบทอดอัตโนมัติ (No Auto-Inheritance) การแก้ไขค่าเป้าหมายระดับมหาวิทยาลัยจะไม่กระทบระดับคณะหรือหลักสูตร และการแก้ไขระดับคณะจะไม่กระทบระดับหลักสูตร
          </p>
        </div>
      </section>

      {/* Read-Only Banner for Executives */}
      {!isAdmin && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs text-slate-700">
          <Eye aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
          <div>
            <p className="font-semibold text-slate-900">
              โหมดดูข้อมูลอย่างเดียว (Read-Only Executive View)
            </p>
            <p className="mt-0.5 text-slate-600">
              ท่านสามารถตรวจสอบค่าเป้าหมายเฉพาะในขอบเขตหน่วยงานที่ได้รับมอบหมายตามสิทธิ์ RBAC การเพิ่ม แก้ไข หรือลบค่าเป้าหมายสงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin)
            </p>
          </div>
        </div>
      )}

      {/* Closed Year Whole-Year Lock Banner */}
      {selectedYearDoc && isYearClosed && (
        <ClosedYearLockBanner yearDoc={selectedYearDoc} />
      )}

      {/* Error & Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="text-slate-500 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Empty Academic Years State */}
      {academicYears.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Target className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            ยังไม่มีข้อมูลปีการศึกษาในระบบ
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            กรุณาสร้างปีการศึกษา (พ.ศ.) ในเมนู{' '}
            <span className="font-semibold text-slate-700">
              Academic Year Management (Module 3)
            </span>{' '}
            ก่อนกำหนดค่าเป้าหมาย
          </p>
        </div>
      ) : (
        /* Main 3-Level Target Card */
        <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {/* 3-Level Tabs Bar */}
          <div
            role="tablist"
            aria-label="เลือกระดับองค์กรสำหรับกำหนดค่าเป้าหมาย"
            className="flex flex-wrap border-b border-slate-200 px-4 pt-3 sm:px-5"
          >
            {LEVEL_TAB_CONFIG.filter((t) => allowedTabs.includes(t.level)).map(
              (tab) => {
                const Icon = tab.Icon;
                const isSelected = activeTab === tab.level;
                const tabCount = targets.filter(
                  (x) => x.level === tab.level
                ).length;
                return (
                  <button
                    key={tab.level}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveTab(tab.level);
                      setFeedback(null);
                    }}
                    className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'border-blue-700 text-blue-800'
                        : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`h-4 w-4 ${
                        isSelected ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    />
                    <span>{tab.labelEn}</span>
                    <span className="hidden text-[11px] font-normal text-slate-500 sm:inline">
                      ({tab.labelTh})
                    </span>
                    <span
                      className={`ml-1 rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isSelected
                          ? 'bg-blue-50 text-blue-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tabCount}
                    </span>
                  </button>
                );
              }
            )}
          </div>

          <div className="space-y-5 p-5">
            {/* Level-Specific Entity Selector */}
            {activeTab === 'UNIVERSITY' && selectedYearDoc && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">
                    ขอบเขตที่เลือก: ระดับมหาวิทยาลัย (University Level)
                  </span>
                  <span className="ml-2 text-slate-500 tabular-nums">
                    ปีการศึกษา พ.ศ. {selectedYearDoc.academicYearId}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  level = UNIVERSITY
                </span>
              </div>
            )}

            {activeTab === 'FACULTY' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-[260px] flex-1">
                    <label
                      htmlFor="target-faculty-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      เลือกคณะ (Active ในปีการศึกษา พ.ศ. {selectedYearId})
                    </label>
                    {activeFacultiesInYear.length === 0 ? (
                      <p className="mt-1.5 text-xs text-amber-800">
                        ยังไม่มีคณะที่เปิดใช้งาน (Active) ในปีการศึกษา พ.ศ.{' '}
                        {selectedYearId} กรุณาเพิ่มข้อมูลคณะใน Faculty Management (Module 3)
                      </p>
                    ) : (
                      <select
                        id="target-faculty-select"
                        value={selectedFacultyId}
                        onChange={(e) => setSelectedFacultyId(e.target.value)}
                        className="mt-1.5 min-h-[38px] w-full max-w-lg rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        {activeFacultiesInYear.map((f) => (
                          <option key={f.facultyId} value={f.facultyId}>
                            {f.facultyCode} — {f.facultyNameTH}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  {selectedFacultyObj && (
                    <span className="font-mono text-[11px] text-slate-500">
                      Stable ID: {selectedFacultyObj.facultyId}
                    </span>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'CURRICULUM' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {userScope.role !== 'curriculumExecutive' && (
                    <div>
                      <label
                        htmlFor="target-cur-faculty-filter"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        กรองตามคณะ (Faculty Filter)
                      </label>
                      <select
                        id="target-cur-faculty-filter"
                        value={selectedCurFacultyFilter}
                        onChange={(e) =>
                          setSelectedCurFacultyFilter(e.target.value)
                        }
                        className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        <option value="ALL">ทุกคณะในขอบเขต ({activeFacultiesInYear.length})</option>
                        {activeFacultiesInYear.map((f) => (
                          <option key={f.facultyId} value={f.facultyId}>
                            {f.facultyCode} — {f.facultyNameTH}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="target-curriculum-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      เลือกหลักสูตร (Active ในปีการศึกษา พ.ศ. {selectedYearId})
                    </label>
                    {filteredCurriculaForSelect.length === 0 ? (
                      <p className="mt-2 text-xs text-amber-800">
                        ไม่พบหลักสูตรที่เปิดใช้งาน (Active) ในเงื่อนไขนี้สำหรับปีการศึกษา พ.ศ.{' '}
                        {selectedYearId}
                      </p>
                    ) : (
                      <select
                        id="target-curriculum-select"
                        value={selectedCurriculumId}
                        onChange={(e) => setSelectedCurriculumId(e.target.value)}
                        className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        {filteredCurriculaForSelect.map((c) => (
                          <option key={c.curriculumId} value={c.curriculumId}>
                            {c.curriculumCode} — {c.curriculumNameTH} ({c.degreeLevel})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                {selectedCurriculumObj && (
                  <p className="mt-2 font-mono text-[11px] text-slate-500">
                    Curriculum Stable ID: {selectedCurriculumObj.curriculumId} · Faculty ID:{' '}
                    {selectedCurriculumObj.facultyId}
                  </p>
                )}
              </div>
            )}

            {/* KPI Summary Strip */}
            {activeEntityContext?.ready && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                  <p className="text-xs text-slate-500">
                    ตัวชี้วัดที่เปิดใช้ในระดับนี้ (Active)
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                    {summaryStats.totalApplicable}
                  </p>
                </div>
                <div className="rounded-lg border border-teal-200 bg-teal-50/50 px-4 py-3">
                  <p className="text-xs text-teal-800">กำหนดค่าเป้าหมายแล้ว</p>
                  <p className="mt-1 text-2xl font-bold text-teal-900 tabular-nums">
                    {summaryStats.definedCount}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-4 py-3">
                  <p className="text-xs text-amber-900">
                    ยังไม่ได้กำหนดค่าเป้าหมาย (Missing Target)
                  </p>
                  <p className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">
                    {summaryStats.missingCount}
                  </p>
                </div>
              </div>
            )}

            {/* Search & Filters */}
            {activeEntityContext?.ready && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-64 sm:w-72">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="ค้นหารหัส ชื่อตัวชี้วัด หรือหมายเหตุ..."
                      className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>

                  <select
                    aria-label="กรองตามหมวดหมู่"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="ALL">ทุกหมวดหมู่</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <input
                    type="checkbox"
                    checked={showMissingOnly}
                    onChange={(e) => setShowMissingOnly(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>แสดงเฉพาะตัวชี้วัดที่ยังไม่ได้กำหนดเป้าหมาย</span>
                </label>
              </div>
            )}

            {/* Target Table */}
            {isYearLoading ? (
              <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-700" />
                กำลังโหลดข้อมูลค่าเป้าหมาย...
              </div>
            ) : !activeEntityContext?.ready ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-xs text-slate-600">
                กรุณาเลือก{activeTab === 'FACULTY' ? 'คณะ' : 'หลักสูตร'}ที่เปิดใช้งานในปีการศึกษา พ.ศ.{' '}
                {selectedYearId} เพื่อตรวจสอบหรือกำหนดค่าเป้าหมาย
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  {allRowsForContext.length === 0
                    ? `ยังไม่มีตัวชี้วัดที่เปิดใช้งานสำหรับ${ORG_LEVEL_LABELS_TH[activeTab]}`
                    : 'ไม่พบรายการตัวชี้วัดที่ตรงกับตัวกรองที่เลือก'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {allRowsForContext.length === 0
                    ? 'กรุณาสร้างตัวชี้วัดและระบุ Applicable Levels ในหน้า Indicator Management ก่อน'
                    : 'ลองล้างคำค้นหาหรือปิดตัวกรอง "แสดงเฉพาะที่ยังไม่ได้กำหนดเป้าหมาย"'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-3 text-center">ลำดับ</th>
                      <th className="px-3 py-3">รหัส / ตัวชี้วัด</th>
                      <th className="px-3 py-3">หมวดหมู่ / ประเภท</th>
                      <th className="px-3 py-3">ทิศทางประเมิน</th>
                      <th className="px-3 py-3 text-right">
                        ค่าเป้าหมาย (Target)
                      </th>
                      <th className="px-3 py-3">หมายเหตุ / สถานะ</th>
                      <th className="px-3 py-3 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRows.map(({ indicator, target }, idx) => (
                      <tr
                        key={indicator.indicatorId}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-3 py-3 text-center text-slate-500 tabular-nums">
                          {indicator.sortOrder || idx + 1}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-blue-800">
                              {indicator.indicatorCode}
                            </span>
                            {indicator.status !== 'active' && (
                              <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                ตัวชี้วัดปิดใช้งาน
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-medium text-slate-900">
                            {indicator.indicatorName}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <p className="font-medium text-slate-800">
                            {indicator.category}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {indicator.dataType} · {indicator.unit}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {getDirectionShortLabel(indicator.direction)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {target ? (
                            <span className="inline-block rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-blue-900 tabular-nums">
                              {formatTargetValueDisplay(
                                target.targetValue,
                                indicator.dataType,
                                target.unitName
                              )}
                            </span>
                          ) : (
                            <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              ยังไม่ได้กำหนดเป้าหมาย
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {target ? (
                            <div className="space-y-1">
                              <ActiveStatusBadge
                                isActive={target.status === 'active'}
                              />
                              {target.note && (
                                <p className="max-w-[200px] truncate text-[11px] text-slate-500">
                                  {target.note}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {!isAdmin ? (
                            <span className="text-[11px] text-slate-400">
                              อ่านอย่างเดียว
                            </span>
                          ) : isYearClosed ? (
                            <span
                              title="ปีการศึกษาปิดแล้ว (Whole-Year Closed)"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500"
                            >
                              <Lock className="h-3 w-3" />
                              <span>ล็อก</span>
                            </span>
                          ) : target ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(indicator, target)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>แก้ไข</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({ target, indicator })
                                }
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>ลบ</span>
                              </button>
                            </div>
                          ) : indicator.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => openCreateModal(indicator)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>กำหนดเป้าหมาย</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              ปิดใช้งาน
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Create / Edit Independent Target Modal */}
      {modalState && selectedYearDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="target-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3
                  id="target-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  {modalState.mode === 'create'
                    ? 'กำหนดค่าเป้าหมายอิสระ (Create Target)'
                    : 'แก้ไขค่าเป้าหมายอิสระ (Edit Target)'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ORG_LEVEL_LABELS_TH[modalState.level]} · ปีการศึกษา พ.ศ.{' '}
                  {selectedYearDoc.academicYearId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalState(null)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveTarget(e)} className="space-y-4 p-5">
              {/* Target Context Summary */}
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <p>
                  <span className="font-semibold text-slate-700">หน่วยงาน:</span>{' '}
                  <span className="text-slate-900">{modalState.entityLabel}</span>
                </p>
                <p>
                  <span className="font-semibold text-slate-700">ตัวชี้วัด:</span>{' '}
                  <span className="font-mono font-bold text-blue-800">
                    {modalState.indicator.indicatorCode}
                  </span>{' '}
                  — {modalState.indicator.indicatorName}
                </p>
                <p className="text-slate-600">
                  ประเภทข้อมูล:{' '}
                  <span className="font-semibold text-slate-800">
                    {modalState.indicator.dataType}
                  </span>{' '}
                  · หน่วยนับ:{' '}
                  <span className="font-semibold text-slate-800">
                    {modalState.indicator.unit}
                  </span>{' '}
                  · ทิศทาง:{' '}
                  <span className="font-semibold text-slate-800">
                    {getDirectionShortLabel(modalState.indicator.direction)}
                  </span>
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Target ID:{' '}
                  {buildDeterministicTargetId({
                    academicYearId: selectedYearDoc.academicYearId,
                    level: modalState.level,
                    facultyId: modalState.facultyId,
                    curriculumId: modalState.curriculumId,
                    indicatorId: modalState.indicator.indicatorId,
                  })}
                </p>
              </div>

              {/* Dynamic Value Input matching Indicator Data Type */}
              <div>
                <label
                  htmlFor="target-value-input"
                  className="block text-xs font-semibold text-slate-800"
                >
                  ค่าเป้าหมาย (Target Value){' '}
                  <span className="text-rose-600">*</span>
                  <span className="ml-1.5 font-normal text-slate-500">
                    (หน่วย: {modalState.indicator.unit})
                  </span>
                </label>

                {modalState.indicator.dataType === 'Boolean' ? (
                  <select
                    id="target-value-input"
                    value={rawTargetValue}
                    onChange={(e) => setRawTargetValue(e.target.value)}
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="true">ใช่ / ผ่าน (true)</option>
                    <option value="false">ไม่ใช่ / ไม่ผ่าน (false)</option>
                  </select>
                ) : modalState.indicator.dataType === 'Text' ? (
                  <input
                    id="target-value-input"
                    type="text"
                    required
                    maxLength={200}
                    value={rawTargetValue}
                    onChange={(e) => setRawTargetValue(e.target.value)}
                    placeholder="ระบุข้อความเกณฑ์เป้าหมาย"
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                ) : (
                  <input
                    id="target-value-input"
                    type="number"
                    required
                    step={
                      modalState.indicator.dataType === 'Number' ||
                      modalState.indicator.dataType === 'Count'
                        ? '1'
                        : 'any'
                    }
                    min={
                      modalState.indicator.dataType === 'Count' ||
                      modalState.indicator.dataType === 'Percentage' ||
                      modalState.indicator.dataType === 'Currency'
                        ? 0
                        : undefined
                    }
                    max={
                      modalState.indicator.dataType === 'Percentage'
                        ? 100
                        : undefined
                    }
                    value={rawTargetValue}
                    onChange={(e) => setRawTargetValue(e.target.value)}
                    placeholder="ระบุตัวเลขเป้าหมาย"
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                )}

                <p className="mt-1 text-[11px] text-slate-500">
                  {getDataTypeInputHint(modalState.indicator.dataType)}
                </p>

                {liveValidation && !liveValidation.valid && (
                  <p className="mt-1 text-xs font-medium text-rose-700">
                    {liveValidation.errorTh}
                  </p>
                )}
              </div>

              {/* Note */}
              <div>
                <label
                  htmlFor="target-note-input"
                  className="block text-xs font-semibold text-slate-800"
                >
                  หมายเหตุ / คำอธิบายประกอบเป้าหมาย (ไม่บังคับ)
                </label>
                <textarea
                  id="target-note-input"
                  rows={2}
                  maxLength={500}
                  value={targetNote}
                  onChange={(e) => setTargetNote(e.target.value)}
                  placeholder="เช่น อ้างอิงมติที่ประชุมคณะกรรมการประจำปีการศึกษา..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              {/* Status selector on Edit */}
              {modalState.mode === 'edit' && (
                <div>
                  <label
                    htmlFor="target-status-select"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    สถานะรายการเป้าหมาย
                  </label>
                  <select
                    id="target-status-select"
                    value={targetStatus}
                    onChange={(e) =>
                      setTargetStatus(e.target.value as EntityStatus)
                    }
                    className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="active">Active (ใช้งาน)</option>
                    <option value="inactive">Inactive (ปิดใช้งาน)</option>
                  </select>
                </div>
              )}

              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalState(null)}
                  disabled={isSubmitting}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {modalState.mode === 'create'
                      ? 'บันทึกค่าเป้าหมาย'
                      : 'บันทึกการแก้ไข'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Independent Target Confirmation Modal */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-target-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="delete-target-title"
              className="text-base font-bold text-slate-900"
            >
              ยืนยันการลบค่าเป้าหมาย
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              ต้องการลบค่าเป้าหมายของตัวชี้วัด{' '}
              <span className="font-mono font-bold text-slate-900">
                {deleteConfirm.indicator.indicatorCode}
              </span>{' '}
              ({deleteConfirm.indicator.indicatorName}) ระดับ{' '}
              <span className="font-semibold text-slate-900">
                {ORG_LEVEL_LABELS_TH[deleteConfirm.target.level]}
              </span>{' '}
              ปีการศึกษา พ.ศ. {deleteConfirm.target.academicYearId} ใช่หรือไม่?
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500">
              การลบนี้กระทบเฉพาะรายการเป้าหมายนี้เท่านั้น ไม่มีผลกับตัวชี้วัดหลักหรือเป้าหมายในระดับองค์กรอื่น
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                disabled={isDeleting}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>ยืนยันการลบ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
