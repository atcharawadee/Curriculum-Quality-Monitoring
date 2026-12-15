import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  Building2,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Table2,
  X,
} from 'lucide-react';
import { formatTargetValueDisplay } from '../../lib/formulaEngine';
import {
  listIndicators,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
  listScopedIndicatorTargets,
} from '../../lib/indicatorTargetService';
import {
  formatThaiDateTime,
  listAcademicYears,
  MasterDataValidationError,
} from '../../lib/masterDataService';
import {
  evaluatePerformanceAgainstSameScopeTarget,
  exportPerformanceTableToExcel,
  parseAndValidateActualValue,
} from '../../lib/performanceExcelEngine';
import {
  createManualPerformanceRecord,
  createReportingPeriod,
  listReportingPeriods,
  listScopedPerformanceRecords,
  updateManualPerformanceRecord,
} from '../../lib/performanceService';
import {
  evaluateEvidenceCompleteness,
  listIndicatorEvidenceRequirements,
  listScopedEvidenceDocuments,
  listScopedEvidencePerformanceLinks,
} from '../../lib/evidenceService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type {
  EvidenceDocumentDoc,
  EvidenceIndicatorRequirementDoc,
  EvidencePerformanceLinkDoc,
} from '../../types/evidence';
import {
  EVALUATION_DIRECTION_OPTIONS,
  ORG_LEVEL_LABELS_TH,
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
  REPORTING_PERIOD_TYPE_LABELS_TH,
  type PerformanceEvaluationStatus,
  type PerformanceRecordDoc,
  type PerformanceRecordStatus,
  type PerformanceReportingPeriodDoc,
  type ReportingPeriodType,
} from '../../types/performance';
import { EvidenceCompletenessBadge } from '../evidence/EvidenceBadges';
import { AcademicYearStatusBadge } from '../masterData/MasterDataShared';
import {
  ClosedYearPerformanceBanner,
  EvaluationStatusBadge,
  RecordWorkflowBadge,
} from './PerformanceBadges';
import { PerformanceRecordDetailModal } from './PerformanceRecordDetailModal';

export interface PerformanceManagementProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
}

type ActivePerformanceTab = IndicatorOrgLevel | 'ALL_TABLE';

interface EntryModalContext {
  mode: 'create' | 'edit';
  indicator: IndicatorDoc;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  entityLabel: string;
  sameScopeTarget: IndicatorTargetDoc | null;
  existingRecord: PerformanceRecordDoc | null;
}

const PAGE_SIZE = 15;

function getAllowedLevelTabs(
  role: ResolvedUserScope['role']
): IndicatorOrgLevel[] {
  if (role === 'admin' || role === 'universityExecutive') {
    return ['UNIVERSITY', 'FACULTY', 'CURRICULUM'];
  }
  if (role === 'facultyExecutive') {
    return ['FACULTY', 'CURRICULUM'];
  }
  return ['CURRICULUM'];
}

export function PerformanceManagement({
  currentUser,
  userScope,
}: PerformanceManagementProps) {
  const isAdmin = userScope.role === 'admin';
  const allowedLevels = useMemo(
    () => getAllowedLevelTabs(userScope.role),
    [userScope.role]
  );

  // Core Data State
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActivePerformanceTab>(
    allowedLevels[0]
  );

  const [indicators, setIndicators] = useState<IndicatorDoc[]>([]);
  const [facultyRecords, setFacultyRecords] = useState<FacultyYearRecordDoc[]>([]);
  const [curriculumRecords, setCurriculumRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [targets, setTargets] = useState<IndicatorTargetDoc[]>([]);
  const [records, setRecords] = useState<PerformanceRecordDoc[]>([]);
  const [reportingPeriods, setReportingPeriods] = useState<
    PerformanceReportingPeriodDoc[]
  >([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('ANNUAL');
  const [evidenceDocs, setEvidenceDocs] = useState<EvidenceDocumentDoc[]>([]);
  const [evidencePerfLinks, setEvidencePerfLinks] = useState<
    EvidencePerformanceLinkDoc[]
  >([]);
  const [evidenceRequirements, setEvidenceRequirements] = useState<
    EvidenceIndicatorRequirementDoc[]
  >([]);

  // Entity Selection in Manual Tabs
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>('');
  const [curFacultyFilter, setCurFacultyFilter] = useState<string>('ALL');
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>('');

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [tableLevelFilter, setTableLevelFilter] = useState<string>('ALL');
  const [tableEvalFilter, setTableEvalFilter] = useState<string>('ALL');
  const [tableWorkflowFilter, setTableWorkflowFilter] = useState<string>('ALL');
  const [tableIndicatorFilter, setTableIndicatorFilter] =
    useState<string>('ALL');
  const [sortField, setSortField] = useState<
    'indicatorCode' | 'evaluationStatus' | 'recordStatus' | 'updatedAt'
  >('indicatorCode');
  const [sortAsc, setSortAsc] = useState(true);
  const [tablePage, setTablePage] = useState(1);

  // Loading & Feedback
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isYearLoading, setIsYearLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Manual Entry Modal
  const [entryModal, setEntryModal] = useState<EntryModalContext | null>(null);
  const [rawActual, setRawActual] = useState<string>('');
  const [entryDetails, setEntryDetails] = useState<string>('');
  const [entryNote, setEntryNote] = useState<string>('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Detail & Workflow Modal
  const [detailModalRecord, setDetailModalRecord] =
    useState<PerformanceRecordDoc | null>(null);

  // Optional Add Reporting Period Modal
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [newPeriodType, setNewPeriodType] =
    useState<ReportingPeriodType>('SEMESTER');
  const [newPeriodLabel, setNewPeriodLabel] = useState('');
  const [isCreatingPeriod, setIsCreatingPeriod] = useState(false);

  useEffect(() => {
    if (
      activeTab !== 'ALL_TABLE' &&
      !allowedLevels.includes(activeTab)
    ) {
      setActiveTab(allowedLevels[0]);
    }
  }, [allowedLevels, activeTab]);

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

  // Step 2: Load Year-Scoped Master Data, Targets, Performance Records & Periods
  const loadYearData = useCallback(
    async (yearId: string) => {
      if (!yearId) {
        setFacultyRecords([]);
        setCurriculumRecords([]);
        setTargets([]);
        setRecords([]);
        setReportingPeriods([]);
        setEvidenceDocs([]);
        setEvidencePerfLinks([]);
        setEvidenceRequirements([]);
        return;
      }
      setIsYearLoading(true);
      setErrorMessage(null);
      try {
        const [
          facList,
          curList,
          tgtList,
          perfList,
          periodList,
          evDocsList,
          evPerfLinksList,
          evReqList,
        ] = await Promise.all([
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
          listScopedPerformanceRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId: yearId,
          }),
          listReportingPeriods(yearId),
          listScopedEvidenceDocuments({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId: yearId,
          }).catch(() => [] as EvidenceDocumentDoc[]),
          listScopedEvidencePerformanceLinks({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
            academicYearId: yearId,
          }).catch(() => [] as EvidencePerformanceLinkDoc[]),
          listIndicatorEvidenceRequirements().catch(
            () => [] as EvidenceIndicatorRequirementDoc[]
          ),
        ]);
        setFacultyRecords(facList);
        setCurriculumRecords(curList);
        setTargets(tgtList);
        setRecords(perfList);
        setReportingPeriods(periodList.filter((p) => p.isActive));
        setEvidenceDocs(evDocsList);
        setEvidencePerfLinks(evPerfLinksList);
        setEvidenceRequirements(evReqList);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'ไม่สามารถโหลดข้อมูลผลการดำเนินงานประจำปีการศึกษาได้'
        );
      } finally {
        setIsYearLoading(false);
      }
    },
    [userScope]
  );

  useEffect(() => {
    if (selectedYearId) {
      setSelectedPeriodId('ANNUAL');
      void loadYearData(selectedYearId);
    }
  }, [selectedYearId, loadYearData]);

  const selectedYearDoc = useMemo(
    () => academicYears.find((y) => y.academicYearId === selectedYearId) ?? null,
    [academicYears, selectedYearId]
  );
  const isYearClosed = selectedYearDoc?.status === 'Closed';
  const canWrite = isAdmin && Boolean(selectedYearDoc) && !isYearClosed;

  const selectedPeriodDoc = useMemo(
    () =>
      selectedPeriodId === 'ANNUAL'
        ? null
        : reportingPeriods.find((p) => p.periodId === selectedPeriodId) ?? null,
    [selectedPeriodId, reportingPeriods]
  );

  // Lookup Maps
  const indicatorById = useMemo(() => {
    const map = new Map<string, IndicatorDoc>();
    for (const i of indicators) map.set(i.indicatorId, i);
    return map;
  }, [indicators]);

  const facultyById = useMemo(() => {
    const map = new Map<string, FacultyYearRecordDoc>();
    for (const f of facultyRecords) map.set(f.facultyId, f);
    return map;
  }, [facultyRecords]);

  const curriculumById = useMemo(() => {
    const map = new Map<string, CurriculumYearRecordDoc>();
    for (const c of curriculumRecords) map.set(c.curriculumId, c);
    return map;
  }, [curriculumRecords]);

  // Evidence Completeness Helper (Module 6 — excludes Inactive docs, defaults to OPTIONAL)
  const evidenceDocById = useMemo(() => {
    const map = new Map<string, EvidenceDocumentDoc>();
    for (const d of evidenceDocs) map.set(d.evidenceId, d);
    return map;
  }, [evidenceDocs]);

  const evidenceRequirementByIndicatorId = useMemo(() => {
    const map = new Map<string, EvidenceIndicatorRequirementDoc>();
    for (const r of evidenceRequirements) map.set(r.indicatorId, r);
    return map;
  }, [evidenceRequirements]);

  const getRecordCompleteness = useCallback(
    (recordId: string, indicatorId: string) => {
      const linkedDocs = evidencePerfLinks
        .filter((l) => l.status === 'active' && l.recordId === recordId)
        .map((l) => evidenceDocById.get(l.evidenceId))
        .filter((d): d is EvidenceDocumentDoc => Boolean(d));
      const policy =
        evidenceRequirementByIndicatorId.get(indicatorId)?.requirement ??
        'OPTIONAL';
      return evaluateEvidenceCompleteness({
        linkedDocs,
        requirementPolicy: policy,
      });
    },
    [evidencePerfLinks, evidenceDocById, evidenceRequirementByIndicatorId]
  );

  const activeFaculties = useMemo(
    () => facultyRecords.filter((f) => f.isActive),
    [facultyRecords]
  );
  const activeCurricula = useMemo(
    () => curriculumRecords.filter((c) => c.isActive),
    [curriculumRecords]
  );

  const filteredCurriculaForSelect = useMemo(() => {
    if (
      userScope.role === 'curriculumExecutive' ||
      curFacultyFilter === 'ALL'
    ) {
      return activeCurricula;
    }
    return activeCurricula.filter((c) => c.facultyId === curFacultyFilter);
  }, [activeCurricula, curFacultyFilter, userScope.role]);

  useEffect(() => {
    if (activeFaculties.length === 0) {
      setSelectedFacultyId('');
    } else if (!activeFaculties.some((f) => f.facultyId === selectedFacultyId)) {
      setSelectedFacultyId(activeFaculties[0].facultyId);
    }
  }, [activeFaculties, selectedFacultyId]);

  useEffect(() => {
    if (filteredCurriculaForSelect.length === 0) {
      setSelectedCurriculumId('');
    } else if (
      !filteredCurriculaForSelect.some(
        (c) => c.curriculumId === selectedCurriculumId
      )
    ) {
      setSelectedCurriculumId(filteredCurriculaForSelect[0].curriculumId);
    }
  }, [filteredCurriculaForSelect, selectedCurriculumId]);

  // Same-Scope Target Lookup Index: level|facultyId|curriculumId|indicatorId -> Target
  const targetIndex = useMemo(() => {
    const map = new Map<string, IndicatorTargetDoc>();
    for (const t of targets) {
      const key = `${t.level}|${t.facultyId ?? ''}|${t.curriculumId ?? ''}|${t.indicatorId}`;
      map.set(key, t);
    }
    return map;
  }, [targets]);

  const findSameScopeTarget = useCallback(
    (
      level: IndicatorOrgLevel,
      facultyId: string | null,
      curriculumId: string | null,
      indicatorId: string
    ): IndicatorTargetDoc | null => {
      const key = `${level}|${facultyId ?? ''}|${curriculumId ?? ''}|${indicatorId}`;
      return targetIndex.get(key) ?? null;
    },
    [targetIndex]
  );

  // Records filtered by currently selected Reporting Period
  const periodRecords = useMemo(() => {
    const wantPeriod = selectedPeriodId === 'ANNUAL' ? null : selectedPeriodId;
    return records.filter(
      (r) => (r.reportingPeriodId ?? null) === wantPeriod
    );
  }, [records, selectedPeriodId]);

  // Live Overview KPI Stats (100% Real Firestore Data — NO Mockup, NO Combined Score)
  const overviewStats = useMemo(() => {
    const activeIndicatorsCount = indicators.filter(
      (i) => i.status === 'active'
    ).length;

    // Count expected slots in user's permitted scope for selected year
    const univActiveInds = allowedLevels.includes('UNIVERSITY')
      ? indicators.filter(
          (i) =>
            i.status === 'active' && i.applicableLevels.includes('UNIVERSITY')
        ).length
      : 0;
    const facActiveInds = allowedLevels.includes('FACULTY')
      ? indicators.filter(
          (i) => i.status === 'active' && i.applicableLevels.includes('FACULTY')
        ).length * activeFaculties.length
      : 0;
    const curActiveInds = allowedLevels.includes('CURRICULUM')
      ? indicators.filter(
          (i) =>
            i.status === 'active' && i.applicableLevels.includes('CURRICULUM')
        ).length * activeCurricula.length
      : 0;

    const totalExpectedEntries = univActiveInds + facActiveInds + curActiveInds;
    const recordedCount = periodRecords.length;
    const unrecordedCount = Math.max(0, totalExpectedEntries - recordedCount);

    let achievedCount = 0;
    let notAchievedCount = 0;
    let pendingReviewCount = 0;

    for (const r of periodRecords) {
      const ind = indicatorById.get(r.indicatorId);
      const tgt = findSameScopeTarget(
        r.level,
        r.facultyId,
        r.curriculumId,
        r.indicatorId
      );
      const liveEval = ind
        ? evaluatePerformanceAgainstSameScopeTarget({
            indicator: ind,
            level: r.level,
            actualValue: r.actualValue,
            sameScopeTarget: tgt,
          })
        : r.evaluationStatus;

      if (liveEval === 'Achieved') achievedCount += 1;
      if (liveEval === 'Not Achieved') notAchievedCount += 1;
      if (r.recordStatus === 'PendingReview' || r.recordStatus === 'Draft') {
        pendingReviewCount += 1;
      }
    }

    return {
      activeIndicatorsCount,
      recordedCount,
      unrecordedCount,
      achievedCount,
      notAchievedCount,
      pendingReviewCount,
    };
  }, [
    indicators,
    allowedLevels,
    activeFaculties.length,
    activeCurricula.length,
    periodRecords,
    indicatorById,
    findSameScopeTarget,
  ]);

  const resolveEntityLabel = useCallback(
    (
      level: IndicatorOrgLevel,
      facultyId: string | null,
      curriculumId: string | null
    ): string => {
      if (level === 'UNIVERSITY') return 'ระดับมหาวิทยาลัย';
      if (level === 'FACULTY') {
        const f = facultyId ? facultyById.get(facultyId) : null;
        return f ? `${f.facultyCode} — ${f.facultyNameTH}` : facultyId ?? '—';
      }
      const c = curriculumId ? curriculumById.get(curriculumId) : null;
      return c
        ? `${c.curriculumCode} — ${c.curriculumNameTH}`
        : curriculumId ?? '—';
    },
    [facultyById, curriculumById]
  );

  // Active Entity Context for the 3 Manual Entry Tabs
  const manualContext = useMemo(() => {
    if (activeTab === 'ALL_TABLE' || !selectedYearDoc) return null;
    if (activeTab === 'UNIVERSITY') {
      return {
        level: 'UNIVERSITY' as IndicatorOrgLevel,
        facultyId: null,
        curriculumId: null,
        entityLabel: `ระดับมหาวิทยาลัย (พ.ศ. ${selectedYearDoc.academicYearId})`,
        ready: true,
      };
    }
    if (activeTab === 'FACULTY') {
      const f = activeFaculties.find((x) => x.facultyId === selectedFacultyId);
      return {
        level: 'FACULTY' as IndicatorOrgLevel,
        facultyId: f?.facultyId ?? null,
        curriculumId: null,
        entityLabel: f ? `${f.facultyCode} — ${f.facultyNameTH}` : '',
        ready: Boolean(f),
      };
    }
    const c = filteredCurriculaForSelect.find(
      (x) => x.curriculumId === selectedCurriculumId
    );
    return {
      level: 'CURRICULUM' as IndicatorOrgLevel,
      facultyId: c?.facultyId ?? null,
      curriculumId: c?.curriculumId ?? null,
      entityLabel: c ? `${c.curriculumCode} — ${c.curriculumNameTH}` : '',
      ready: Boolean(c),
    };
  }, [
    activeTab,
    selectedYearDoc,
    activeFaculties,
    selectedFacultyId,
    filteredCurriculaForSelect,
    selectedCurriculumId,
  ]);

  // Rows for the active Manual Entry Tab (ONLY indicators applicable to that level!)
  const manualTabRows = useMemo(() => {
    if (!manualContext || !manualContext.ready) return [];
    const q = searchTerm.trim().toLowerCase();

    const recordMap = new Map<string, PerformanceRecordDoc>();
    for (const r of periodRecords) {
      if (r.level !== manualContext.level) continue;
      if (
        manualContext.level === 'FACULTY' &&
        r.facultyId !== manualContext.facultyId
      ) {
        continue;
      }
      if (
        manualContext.level === 'CURRICULUM' &&
        (r.curriculumId !== manualContext.curriculumId ||
          r.facultyId !== manualContext.facultyId)
      ) {
        continue;
      }
      recordMap.set(r.indicatorId, r);
    }

    return indicators
      .filter((ind) => {
        const hasRec = recordMap.has(ind.indicatorId);
        const isApplicableActive =
          ind.status === 'active' &&
          ind.applicableLevels.includes(manualContext.level);
        if (!isApplicableActive && !hasRec) return false;
        if (q) {
          const hay = `${ind.indicatorCode} ${ind.indicatorName} ${ind.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((indicator) => {
        const record = recordMap.get(indicator.indicatorId) ?? null;
        const sameScopeTarget = findSameScopeTarget(
          manualContext.level,
          manualContext.facultyId,
          manualContext.curriculumId,
          indicator.indicatorId
        );
        const liveEval: PerformanceEvaluationStatus = record
          ? evaluatePerformanceAgainstSameScopeTarget({
              indicator,
              level: manualContext.level,
              actualValue: record.actualValue,
              sameScopeTarget,
            })
          : 'Pending';

        return {
          indicator,
          sameScopeTarget,
          record,
          liveEval,
        };
      });
  }, [
    manualContext,
    indicators,
    periodRecords,
    searchTerm,
    findSameScopeTarget,
  ]);

  // All-Records Table View Model (Tab 4: Sorting, Filtering, Searching, Pagination, Export)
  const allTableRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const enriched = periodRecords
      .map((rec) => {
        const indicator = indicatorById.get(rec.indicatorId) ?? null;
        const sameScopeTarget = findSameScopeTarget(
          rec.level,
          rec.facultyId,
          rec.curriculumId,
          rec.indicatorId
        );
        const entityLabel = resolveEntityLabel(
          rec.level,
          rec.facultyId,
          rec.curriculumId
        );
        const liveEval: PerformanceEvaluationStatus = indicator
          ? evaluatePerformanceAgainstSameScopeTarget({
              indicator,
              level: rec.level,
              actualValue: rec.actualValue,
              sameScopeTarget,
            })
          : rec.evaluationStatus;

        return {
          record: rec,
          indicator,
          sameScopeTarget,
          entityLabel,
          liveEval,
        };
      })
      .filter((item) => {
        if (
          tableLevelFilter !== 'ALL' &&
          item.record.level !== tableLevelFilter
        ) {
          return false;
        }
        if (
          tableEvalFilter !== 'ALL' &&
          item.liveEval !== tableEvalFilter
        ) {
          return false;
        }
        if (
          tableWorkflowFilter !== 'ALL' &&
          item.record.recordStatus !== tableWorkflowFilter
        ) {
          return false;
        }
        if (
          tableIndicatorFilter !== 'ALL' &&
          item.record.indicatorId !== tableIndicatorFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${item.indicator?.indicatorCode ?? ''} ${item.indicator?.indicatorName ?? ''} ${item.entityLabel} ${item.record.note} ${item.record.details}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    enriched.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'indicatorCode') {
        cmp = (a.indicator?.indicatorCode ?? '').localeCompare(
          b.indicator?.indicatorCode ?? ''
        );
      } else if (sortField === 'evaluationStatus') {
        cmp = a.liveEval.localeCompare(b.liveEval);
      } else if (sortField === 'recordStatus') {
        cmp = a.record.recordStatus.localeCompare(b.record.recordStatus);
      } else {
        const ta = a.record.updatedAt ? a.record.updatedAt.toMillis() : 0;
        const tb = b.record.updatedAt ? b.record.updatedAt.toMillis() : 0;
        cmp = ta - tb;
      }
      return sortAsc ? cmp : -cmp;
    });

    return enriched;
  }, [
    periodRecords,
    indicatorById,
    findSameScopeTarget,
    resolveEntityLabel,
    tableLevelFilter,
    tableEvalFilter,
    tableWorkflowFilter,
    tableIndicatorFilter,
    searchTerm,
    sortField,
    sortAsc,
  ]);

  const totalTablePages = Math.max(1, Math.ceil(allTableRows.length / PAGE_SIZE));
  const safePage = Math.min(tablePage, totalTablePages);
  const paginatedTableRows = useMemo(
    () =>
      allTableRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [allTableRows, safePage]
  );

  const toggleSort = (
    field: 'indicatorCode' | 'evaluationStatus' | 'recordStatus' | 'updatedAt'
  ) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Manual Entry Modal Handlers
  const openManualModal = (params: {
    mode: 'create' | 'edit';
    indicator: IndicatorDoc;
    level: IndicatorOrgLevel;
    facultyId: string | null;
    curriculumId: string | null;
    entityLabel: string;
    sameScopeTarget: IndicatorTargetDoc | null;
    existingRecord: PerformanceRecordDoc | null;
  }) => {
    if (!canWrite) return;
    setFeedback(null);
    setModalError(null);
    setEntryModal(params);
    if (params.mode === 'edit' && params.existingRecord) {
      setRawActual(String(params.existingRecord.actualValue));
      setEntryDetails(params.existingRecord.details ?? '');
      setEntryNote(params.existingRecord.note ?? '');
    } else {
      setRawActual(params.indicator.dataType === 'Boolean' ? 'true' : '');
      setEntryDetails('');
      setEntryNote('');
    }
  };

  const modalLiveCheck = useMemo(() => {
    if (!entryModal) return null;
    if (
      rawActual.trim() === '' &&
      entryModal.indicator.dataType !== 'Boolean'
    ) {
      return null;
    }
    const parsed = parseAndValidateActualValue(
      rawActual,
      entryModal.indicator.dataType
    );
    if (!parsed.valid) {
      return { valid: false as const, errorTh: parsed.errorTh };
    }
    const evalStatus = evaluatePerformanceAgainstSameScopeTarget({
      indicator: entryModal.indicator,
      level: entryModal.level,
      actualValue: parsed.value,
      sameScopeTarget: entryModal.sameScopeTarget,
    });
    return { valid: true as const, value: parsed.value, evalStatus };
  }, [entryModal, rawActual]);

  const handleSaveEntry = async (submitForReview: boolean) => {
    if (!entryModal || !selectedYearDoc || !canWrite) return;
    const parsed = parseAndValidateActualValue(
      rawActual,
      entryModal.indicator.dataType
    );
    if (!parsed.valid) {
      setModalError(parsed.errorTh);
      return;
    }

    setIsSaving(true);
    setModalError(null);
    setFeedback(null);

    try {
      if (entryModal.mode === 'create') {
        await createManualPerformanceRecord(currentUser, {
          academicYearId: selectedYearDoc.academicYearId,
          level: entryModal.level,
          facultyId: entryModal.facultyId,
          curriculumId: entryModal.curriculumId,
          indicatorId: entryModal.indicator.indicatorId,
          rawActualValue: rawActual,
          details: entryDetails,
          note: entryNote,
          reportingPeriodId: selectedPeriodDoc?.periodId ?? null,
          reportingPeriodType: selectedPeriodDoc?.periodType ?? null,
          submitForReviewImmediately: submitForReview,
        });
        setFeedback({
          type: 'success',
          message: submitForReview
            ? `บันทึกและส่งตรวจสอบ "${entryModal.indicator.indicatorCode}" เรียบร้อยแล้ว`
            : `บันทึกฉบับร่าง (Draft) ของ "${entryModal.indicator.indicatorCode}" เรียบร้อยแล้ว`,
        });
      } else if (entryModal.existingRecord) {
        await updateManualPerformanceRecord(
          currentUser,
          entryModal.existingRecord.recordId,
          {
            rawActualValue: rawActual,
            details: entryDetails,
            note: entryNote,
            submitForReviewAfterSave: submitForReview,
          }
        );
        setFeedback({
          type: 'success',
          message: submitForReview
            ? `อัปเดตและส่งตรวจสอบ "${entryModal.indicator.indicatorCode}" เรียบร้อยแล้ว`
            : `บันทึกการแก้ไข "${entryModal.indicator.indicatorCode}" เรียบร้อยแล้ว`,
        });
      }

      setEntryModal(null);
      await loadYearData(selectedYearDoc.academicYearId);
    } catch (error) {
      setModalError(
        error instanceof MasterDataValidationError || error instanceof Error
          ? error.message
          : 'ไม่สามารถบันทึกผลการดำเนินงานได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateReportingPeriod = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedYearDoc || !canWrite) return;
    setIsCreatingPeriod(true);
    try {
      const created = await createReportingPeriod(currentUser, {
        academicYearId: selectedYearDoc.academicYearId,
        periodType: newPeriodType,
        labelTh: newPeriodLabel,
        sortOrder: reportingPeriods.length + 1,
      });
      setShowPeriodModal(false);
      setNewPeriodLabel('');
      await loadYearData(selectedYearDoc.academicYearId);
      setSelectedPeriodId(created.periodId);
      setFeedback({
        type: 'success',
        message: `สร้างช่วงเวลารายงาน "${created.labelTh}" เรียบร้อยแล้ว`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'ไม่สามารถสร้างช่วงเวลารายงานได้',
      });
    } finally {
      setIsCreatingPeriod(false);
    }
  };

  const handleExportAllTable = () => {
    const exportRows = allTableRows.map((item) => ({
      ปีการศึกษา: item.record.academicYearId,
      ระดับ: ORG_LEVEL_LABELS_TH[item.record.level],
      หน่วยงาน: item.entityLabel,
      รหัสตัวชี้วัด: item.indicator?.indicatorCode ?? item.record.indicatorId,
      ชื่อตัวชี้วัด: item.indicator?.indicatorName ?? '',
      ค่าเป้าหมาย:
        item.sameScopeTarget && item.sameScopeTarget.status === 'active'
          ? String(item.sameScopeTarget.targetValue)
          : 'Target Not Set',
      ผลการดำเนินงานจริง: String(item.record.actualValue),
      หน่วยนับ: item.record.unitName,
      ผลการประเมิน: item.liveEval,
      สถานะWorkflow: item.record.recordStatus,
      ผู้บันทึก: item.record.createdByEmail,
      หมายเหตุ: item.record.note,
    }));
    exportPerformanceTableToExcel(exportRows, selectedYearId || 'ALL');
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
      {/* Top Year, Period & Controls Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
              <ClipboardCheck aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Performance Overview &amp; Manual Data Entry
              </h2>
              <p className="text-xs text-slate-500">
                บันทึกและตรวจสอบผลการดำเนินงานจริง (Actual Performance) แยก 3 ระดับ เปรียบเทียบเฉพาะ Target ระดับเดียวกัน (Same-Scope)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {academicYears.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="perf-year-select"
                  className="text-xs font-semibold text-slate-700"
                >
                  ปีการศึกษา:
                </label>
                <select
                  id="perf-year-select"
                  value={selectedYearId}
                  onChange={(e) => {
                    setSelectedYearId(e.target.value);
                    setFeedback(null);
                  }}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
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

            {/* Optional Reporting Period selector */}
            {selectedYearDoc && (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="เลือกช่วงเวลารายงาน"
                  value={selectedPeriodId}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="ANNUAL">รอบรายปีการศึกษา (Annual)</option>
                  {reportingPeriods.map((p) => (
                    <option key={p.periodId} value={p.periodId}>
                      {p.labelTh} ({REPORTING_PERIOD_TYPE_LABELS_TH[p.periodType]})
                    </option>
                  ))}
                </select>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setShowPeriodModal(true)}
                    title="เพิ่มช่วงเวลารายงานย่อย (ไม่บังคับ)"
                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    <CalendarPlus className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                void loadBaseData();
                if (selectedYearId) void loadYearData(selectedYearId);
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

        {/* Same-Scope & No Auto-Aggregation Policy Notice */}
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-950">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p className="leading-relaxed">
            <span className="font-bold">หลักการ Same-Scope &amp; No Auto-Aggregation:</span>{' '}
            ผลการดำเนินงานจริง (Actual) ของแต่ละระดับจะเปรียบเทียบกับค่าเป้าหมาย (Target) ของระดับและหน่วยงานเดียวกันเท่านั้น{' '}
            <span className="font-semibold">
              ระบบไม่รวมผลระหว่างหลักสูตร คณะ และมหาวิทยาลัยโดยอัตโนมัติ และไม่คำนวณคะแนนรวมของตัวชี้วัด
            </span>
          </p>
        </div>
      </section>

      {/* Read-Only Executive Notice */}
      {!isAdmin && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs text-slate-700">
          <Eye aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
          <div>
            <p className="font-semibold text-slate-900">
              โหมดดูข้อมูลอย่างเดียว (Read-Only Executive View)
            </p>
            <p className="mt-0.5 text-slate-600">
              ท่านสามารถติดตามผลการดำเนินงานและเปรียบเทียบกับค่าเป้าหมายได้เฉพาะขอบเขตที่ได้รับมอบหมายตามสิทธิ์ RBAC
            </p>
          </div>
        </div>
      )}

      {/* Closed Academic Year Lock Banner */}
      {selectedYearDoc && isYearClosed && (
        <ClosedYearPerformanceBanner yearDoc={selectedYearDoc} />
      )}

      {/* Live Overview KPI Cards (Calculated strictly from Firestore data) */}
      {selectedYearDoc && (
        <section
          aria-label="สรุปภาพรวมการบันทึกผลการดำเนินงาน"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-medium text-slate-500">
              ตัวชี้วัดที่ใช้งาน
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
              {overviewStats.activeIndicatorsCount}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
            <p className="text-[11px] font-medium text-blue-800">
              บันทึกผลแล้ว
            </p>
            <p className="mt-1.5 text-2xl font-bold text-blue-950 tabular-nums">
              {overviewStats.recordedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-medium text-slate-500">
              ยังไม่บันทึกผล
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-700 tabular-nums">
              {overviewStats.unrecordedCount}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <p className="text-[11px] font-medium text-emerald-800">
              บรรลุเป้าหมาย
            </p>
            <p className="mt-1.5 text-2xl font-bold text-emerald-900 tabular-nums">
              {overviewStats.achievedCount}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <p className="text-[11px] font-medium text-rose-800">
              ไม่บรรลุเป้าหมาย
            </p>
            <p className="mt-1.5 text-2xl font-bold text-rose-900 tabular-nums">
              {overviewStats.notAchievedCount}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <p className="text-[11px] font-medium text-amber-900">
              รอตรวจสอบ / ร่าง
            </p>
            <p className="mt-1.5 text-2xl font-bold text-amber-950 tabular-nums">
              {overviewStats.pendingReviewCount}
            </p>
          </div>
        </section>
      )}

      {/* Alerts */}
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

      {/* Main Content Card with 3 Manual Tabs + 1 All-Records Table Tab */}
      {academicYears.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <ClipboardCheck className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            ยังไม่มีข้อมูลปีการศึกษาในระบบ
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            กรุณาสร้างปีการศึกษาในเมนู Academic Year Management ก่อนบันทึกผลการดำเนินงาน
          </p>
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {/* Tabs Bar */}
          <div
            role="tablist"
            className="flex flex-wrap border-b border-slate-200 px-4 pt-3 sm:px-5"
          >
            {allowedLevels.includes('UNIVERSITY') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'UNIVERSITY'}
                onClick={() => setActiveTab('UNIVERSITY')}
                className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'UNIVERSITY'
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>University Performance</span>
              </button>
            )}
            {allowedLevels.includes('FACULTY') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'FACULTY'}
                onClick={() => setActiveTab('FACULTY')}
                className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'FACULTY'
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>Faculty Performance</span>
              </button>
            )}
            {allowedLevels.includes('CURRICULUM') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'CURRICULUM'}
                onClick={() => setActiveTab('CURRICULUM')}
                className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'CURRICULUM'
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>Curriculum Performance</span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ALL_TABLE'}
              onClick={() => {
                setActiveTab('ALL_TABLE');
                setTablePage(1);
              }}
              className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'ALL_TABLE'
                  ? 'border-teal-700 text-teal-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-4 w-4" />
              <span>ตารางรวม &amp; ส่งออก ({periodRecords.length})</span>
            </button>
          </div>

          <div className="space-y-5 p-5">
            {/* ==================== TAB 1-3: MANUAL DATA ENTRY ==================== */}
            {activeTab !== 'ALL_TABLE' && (
              <>
                {/* Entity Selectors for Faculty & Curriculum */}
                {activeTab === 'FACULTY' && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                    <label
                      htmlFor="perf-faculty-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      เลือกคณะ (Active ในปีการศึกษา พ.ศ. {selectedYearId})
                    </label>
                    {activeFaculties.length === 0 ? (
                      <p className="mt-1.5 text-xs text-amber-800">
                        ไม่พบคณะที่เปิดใช้งานในปีการศึกษา พ.ศ. {selectedYearId}
                      </p>
                    ) : (
                      <select
                        id="perf-faculty-select"
                        value={selectedFacultyId}
                        onChange={(e) => setSelectedFacultyId(e.target.value)}
                        className="mt-1.5 min-h-[38px] w-full max-w-lg rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      >
                        {activeFaculties.map((f) => (
                          <option key={f.facultyId} value={f.facultyId}>
                            {f.facultyCode} — {f.facultyNameTH}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {activeTab === 'CURRICULUM' && (
                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
                    {userScope.role !== 'curriculumExecutive' && (
                      <div>
                        <label
                          htmlFor="perf-cur-fac-filter"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          กรองตามคณะ
                        </label>
                        <select
                          id="perf-cur-fac-filter"
                          value={curFacultyFilter}
                          onChange={(e) => setCurFacultyFilter(e.target.value)}
                          className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="ALL">
                            ทุกคณะ ({activeFaculties.length})
                          </option>
                          {activeFaculties.map((f) => (
                            <option key={f.facultyId} value={f.facultyId}>
                              {f.facultyCode} — {f.facultyNameTH}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="perf-cur-select"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        เลือกหลักสูตร (Active ในปีการศึกษา พ.ศ. {selectedYearId})
                      </label>
                      {filteredCurriculaForSelect.length === 0 ? (
                        <p className="mt-2 text-xs text-amber-800">
                          ไม่พบหลักสูตรที่เปิดใช้งานในปีการศึกษา พ.ศ. {selectedYearId}
                        </p>
                      ) : (
                        <select
                          id="perf-cur-select"
                          value={selectedCurriculumId}
                          onChange={(e) =>
                            setSelectedCurriculumId(e.target.value)
                          }
                          className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
                )}

                {/* Search Input */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full max-w-sm">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="ค้นหารหัสหรือชื่อตัวชี้วัด..."
                      className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    แสดงเฉพาะตัวชี้วัดที่เปิดใช้งานสำหรับ{' '}
                    <span className="font-semibold text-slate-800">
                      {ORG_LEVEL_LABELS_TH[activeTab]}
                    </span>{' '}
                    ({manualTabRows.length} ตัวชี้วัด)
                  </p>
                </div>

                {/* Manual Performance Table */}
                {isYearLoading ? (
                  <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-700" />
                    กำลังโหลดข้อมูลผลการดำเนินงาน...
                  </div>
                ) : !manualContext?.ready ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-600">
                    กรุณาเลือก{activeTab === 'FACULTY' ? 'คณะ' : 'หลักสูตร'}ที่เปิดใช้งานในปีการศึกษา พ.ศ.{' '}
                    {selectedYearId}
                  </div>
                ) : manualTabRows.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-600">
                    ยังไม่มีตัวชี้วัดที่กำหนดให้ใช้งานในระดับ{' '}
                    {ORG_LEVEL_LABELS_TH[activeTab]} (ตรวจสอบได้ที่หน้า Indicator Management)
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-3">รหัส / ตัวชี้วัด</th>
                          <th className="px-3 py-3 text-right">
                            ค่าเป้าหมาย (Same-Scope Target)
                          </th>
                          <th className="px-3 py-3 text-right">
                            ผลการดำเนินงานจริง (Actual)
                          </th>
                          <th className="px-3 py-3">หน่วยนับ</th>
                          <th className="px-3 py-3">ผลการประเมิน</th>
                          <th className="px-3 py-3">สถานะ Workflow</th>
                          <th className="px-3 py-3">หลักฐาน (Evidence)</th>
                          <th className="px-3 py-3 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {manualTabRows.map(
                          ({ indicator, sameScopeTarget, record, liveEval }) => (
                            <tr
                              key={indicator.indicatorId}
                              className="transition-colors hover:bg-slate-50/70"
                            >
                              <td className="px-3 py-3">
                                <span className="font-mono font-bold text-blue-800">
                                  {indicator.indicatorCode}
                                </span>
                                <p className="mt-0.5 font-medium text-slate-900">
                                  {indicator.indicatorName}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {indicator.category} · {indicator.dataType}
                                </p>
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums">
                                {sameScopeTarget &&
                                sameScopeTarget.status === 'active' ? (
                                  <span className="font-semibold text-slate-800">
                                    {formatTargetValueDisplay(
                                      sameScopeTarget.targetValue,
                                      indicator.dataType
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-amber-800">
                                    ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set)
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums">
                                {record ? (
                                  <span className="inline-block rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-blue-950">
                                    {formatTargetValueDisplay(
                                      record.actualValue,
                                      indicator.dataType
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-slate-600">
                                {indicator.unit}
                              </td>
                              <td className="px-3 py-3">
                                <EvaluationStatusBadge status={liveEval} />
                              </td>
                              <td className="px-3 py-3">
                                {record ? (
                                  <div className="space-y-1">
                                    <RecordWorkflowBadge
                                      status={record.recordStatus}
                                    />
                                    <p className="text-[10px] text-slate-400 tabular-nums">
                                      {formatThaiDateTime(record.updatedAt)}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    ยังไม่บันทึก
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3">
                                {record ? (
                                  (() => {
                                    const comp = getRecordCompleteness(
                                      record.recordId,
                                      record.indicatorId
                                    );
                                    return (
                                      <EvidenceCompletenessBadge
                                        status={comp.status}
                                        count={comp.activeCount}
                                        compact
                                      />
                                    );
                                  })()
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {record && (
                                    <button
                                      type="button"
                                      onClick={() => setDetailModalRecord(record)}
                                      className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>รายละเอียด</span>
                                    </button>
                                  )}

                                  {isAdmin &&
                                    (isYearClosed ? (
                                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] text-slate-500">
                                        <Lock className="h-3 w-3" />
                                        <span>ล็อก</span>
                                      </span>
                                    ) : record ? (
                                      record.recordStatus !== 'Submitted' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openManualModal({
                                              mode: 'edit',
                                              indicator,
                                              level: manualContext.level,
                                              facultyId: manualContext.facultyId,
                                              curriculumId:
                                                manualContext.curriculumId,
                                              entityLabel:
                                                manualContext.entityLabel,
                                              sameScopeTarget,
                                              existingRecord: record,
                                            })
                                          }
                                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                          <span>แก้ไข</span>
                                        </button>
                                      )
                                    ) : (
                                      indicator.status === 'active' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openManualModal({
                                              mode: 'create',
                                              indicator,
                                              level: manualContext.level,
                                              facultyId: manualContext.facultyId,
                                              curriculumId:
                                                manualContext.curriculumId,
                                              entityLabel:
                                                manualContext.entityLabel,
                                              sameScopeTarget,
                                              existingRecord: null,
                                            })
                                          }
                                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                                        >
                                          <Plus className="h-3.5 w-3.5" />
                                          <span>บันทึกผล</span>
                                        </button>
                                      )
                                    ))}
                                </div>
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 4: PERFORMANCE DATA TABLE ==================== */}
            {activeTab === 'ALL_TABLE' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-60">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={searchTerm}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          setTablePage(1);
                        }}
                        placeholder="ค้นหาตัวชี้วัด หน่วยงาน หมายเหตุ..."
                        className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label="กรองตามระดับ"
                      value={tableLevelFilter}
                      onChange={(e) => {
                        setTableLevelFilter(e.target.value);
                        setTablePage(1);
                      }}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ALL">ทุกระดับองค์กร</option>
                      {allowedLevels.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {ORG_LEVEL_LABELS_TH[lvl]}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="กรองตามตัวชี้วัด"
                      value={tableIndicatorFilter}
                      onChange={(e) => {
                        setTableIndicatorFilter(e.target.value);
                        setTablePage(1);
                      }}
                      className="min-h-[36px] max-w-[200px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ALL">ทุกตัวชี้วัด</option>
                      {indicators.map((ind) => (
                        <option key={ind.indicatorId} value={ind.indicatorId}>
                          {ind.indicatorCode} — {ind.indicatorName}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="กรองตามผลการประเมิน"
                      value={tableEvalFilter}
                      onChange={(e) => {
                        setTableEvalFilter(e.target.value);
                        setTablePage(1);
                      }}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ALL">ทุกผลการประเมิน</option>
                      <option value="Achieved">Achieved (บรรลุเป้าหมาย)</option>
                      <option value="Not Achieved">Not Achieved (ไม่บรรลุ)</option>
                      <option value="Target Not Set">Target Not Set</option>
                    </select>

                    <select
                      aria-label="กรองตามสถานะ Workflow"
                      value={tableWorkflowFilter}
                      onChange={(e) => {
                        setTableWorkflowFilter(e.target.value);
                        setTablePage(1);
                      }}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ALL">ทุกสถานะ Workflow</option>
                      <option value="Draft">Draft</option>
                      <option value="PendingReview">PendingReview (รอตรวจสอบ)</option>
                      <option value="Submitted">Submitted (ส่งแล้ว)</option>
                      <option value="Returned">Returned (ส่งกลับแก้ไข)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={allTableRows.length === 0}
                    onClick={handleExportAllTable}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Excel (.xlsx)</span>
                  </button>
                </div>

                {allTableRows.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
                    ไม่พบรายการผลการดำเนินงานที่ตรงกับเงื่อนไขการค้นหา
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-3">ระดับ / หน่วยงาน</th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('indicatorCode')}
                                className="inline-flex items-center gap-1 hover:text-slate-900"
                              >
                                <span>ตัวชี้วัด</span>
                                <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3 text-right">Target</th>
                            <th className="px-3 py-3 text-right">Actual</th>
                            <th className="px-3 py-3">หน่วยนับ</th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('evaluationStatus')}
                                className="inline-flex items-center gap-1 hover:text-slate-900"
                              >
                                <span>ผลการประเมิน</span>
                                <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('recordStatus')}
                                className="inline-flex items-center gap-1 hover:text-slate-900"
                              >
                                <span>Workflow</span>
                                <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3">หลักฐาน (Evidence)</th>
                            <th className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => toggleSort('updatedAt')}
                                className="inline-flex items-center gap-1 hover:text-slate-900"
                              >
                                <span>อัปเดตล่าสุด</span>
                                <ArrowUpDown className="h-3 w-3" />
                              </button>
                            </th>
                            <th className="px-3 py-3 text-right">ตรวจสอบ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {paginatedTableRows.map(
                            ({
                              record,
                              indicator,
                              sameScopeTarget,
                              entityLabel,
                              liveEval,
                            }) => (
                              <tr
                                key={record.recordId}
                                className="hover:bg-slate-50/70"
                              >
                                <td className="px-3 py-3">
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                    {ORG_LEVEL_LABELS_TH[record.level]}
                                  </span>
                                  <p className="mt-1 font-medium text-slate-900">
                                    {entityLabel}
                                  </p>
                                </td>
                                <td className="px-3 py-3">
                                  <span className="font-mono font-bold text-blue-800">
                                    {indicator?.indicatorCode ??
                                      record.indicatorId}
                                  </span>
                                  <p className="mt-0.5 text-slate-800">
                                    {indicator?.indicatorName ?? '—'}
                                  </p>
                                </td>
                                <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                                  {sameScopeTarget &&
                                  sameScopeTarget.status === 'active'
                                    ? formatTargetValueDisplay(
                                        sameScopeTarget.targetValue,
                                        indicator?.dataType ?? 'Number'
                                      )
                                    : 'Target Not Set'}
                                </td>
                                <td className="px-3 py-3 text-right font-bold text-blue-950 tabular-nums">
                                  {formatTargetValueDisplay(
                                    record.actualValue,
                                    indicator?.dataType ?? 'Number'
                                  )}
                                </td>
                                <td className="px-3 py-3 text-slate-600">
                                  {record.unitName}
                                </td>
                                <td className="px-3 py-3">
                                  <EvaluationStatusBadge status={liveEval} />
                                </td>
                                <td className="px-3 py-3">
                                  <RecordWorkflowBadge
                                    status={record.recordStatus}
                                  />
                                </td>
                                <td className="px-3 py-3">
                                  {(() => {
                                    const comp = getRecordCompleteness(
                                      record.recordId,
                                      record.indicatorId
                                    );
                                    return (
                                      <EvidenceCompletenessBadge
                                        status={comp.status}
                                        count={comp.activeCount}
                                        compact
                                      />
                                    );
                                  })()}
                                </td>
                                <td className="px-3 py-3 text-[11px] text-slate-500 tabular-nums">
                                  <p>{formatThaiDateTime(record.updatedAt)}</p>
                                  <p className="truncate max-w-[140px]">
                                    {record.updatedByEmail}
                                  </p>
                                </td>
                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setDetailModalRecord(record)}
                                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>ดู/ตรวจ</span>
                                  </button>
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="tabular-nums">
                        แสดง {(safePage - 1) * PAGE_SIZE + 1}–
                        {Math.min(safePage * PAGE_SIZE, allTableRows.length)} จาก{' '}
                        {allTableRows.length} รายการ
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                          className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                        >
                          ก่อนหน้า
                        </button>
                        <span className="px-2 tabular-nums">
                          หน้า {safePage} / {totalTablePages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalTablePages}
                          onClick={() =>
                            setTablePage((p) => Math.min(totalTablePages, p + 1))
                          }
                          className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                        >
                          ถัดไป
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== MANUAL ENTRY MODAL ==================== */}
      {entryModal && selectedYearDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-entry-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3
                  id="manual-entry-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  {entryModal.mode === 'create'
                    ? 'บันทึกผลการดำเนินงานจริง (Manual Data Entry)'
                    : 'แก้ไขผลการดำเนินงานจริง (Edit Actual Performance)'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ORG_LEVEL_LABELS_TH[entryModal.level]} · ปีการศึกษา พ.ศ.{' '}
                  {selectedYearDoc.academicYearId}
                  {selectedPeriodDoc ? ` · ${selectedPeriodDoc.labelTh}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEntryModal(null)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {/* Context & Same-Scope Target Reference */}
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p>
                  <span className="font-semibold text-slate-700">หน่วยงาน:</span>{' '}
                  <span className="text-slate-900">{entryModal.entityLabel}</span>
                </p>
                <p>
                  <span className="font-semibold text-slate-700">ตัวชี้วัด:</span>{' '}
                  <span className="font-mono font-bold text-blue-800">
                    {entryModal.indicator.indicatorCode}
                  </span>{' '}
                  — {entryModal.indicator.indicatorName}
                </p>
                <p className="text-slate-600">
                  ประเภทข้อมูล:{' '}
                  <span className="font-semibold text-slate-800">
                    {entryModal.indicator.dataType}
                  </span>{' '}
                  · หน่วยนับ:{' '}
                  <span className="font-semibold text-slate-800">
                    {entryModal.indicator.unit}
                  </span>{' '}
                  · เกณฑ์:{' '}
                  <span className="font-semibold text-slate-800">
                    {EVALUATION_DIRECTION_OPTIONS.find(
                      (d) => d.value === entryModal.indicator.direction
                    )?.labelTh ?? entryModal.indicator.direction}
                  </span>
                </p>
                <div className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2">
                  <span className="text-slate-500">
                    ค่าเป้าหมายระดับเดียวกัน (Same-Scope Target):{' '}
                  </span>
                  {entryModal.sameScopeTarget &&
                  entryModal.sameScopeTarget.status === 'active' ? (
                    <span className="font-bold text-blue-900 tabular-nums">
                      {formatTargetValueDisplay(
                        entryModal.sameScopeTarget.targetValue,
                        entryModal.indicator.dataType,
                        entryModal.sameScopeTarget.unitName
                      )}
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-800">
                      ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set)
                    </span>
                  )}
                </div>
              </div>

              {/* Actual Value Input */}
              <div>
                <label
                  htmlFor="manual-actual-input"
                  className="block font-semibold text-slate-800"
                >
                  ผลการดำเนินงานจริง (Actual Performance){' '}
                  <span className="text-rose-600">*</span>
                  <span className="ml-1.5 font-normal text-slate-500">
                    (หน่วย: {entryModal.indicator.unit})
                  </span>
                </label>

                {entryModal.indicator.dataType === 'Boolean' ? (
                  <select
                    id="manual-actual-input"
                    value={rawActual}
                    onChange={(e) => setRawActual(e.target.value)}
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="true">ใช่ / ดำเนินการแล้ว (true)</option>
                    <option value="false">ไม่ใช่ / ยังไม่ดำเนินการ (false)</option>
                  </select>
                ) : entryModal.indicator.dataType === 'Text' ? (
                  <input
                    id="manual-actual-input"
                    type="text"
                    maxLength={500}
                    value={rawActual}
                    onChange={(e) => setRawActual(e.target.value)}
                    placeholder="ระบุข้อความผลการดำเนินงาน"
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <input
                    id="manual-actual-input"
                    type="text"
                    inputMode="decimal"
                    value={rawActual}
                    onChange={(e) => setRawActual(e.target.value)}
                    placeholder={`กรอกค่าตัวเลข (${entryModal.indicator.dataType})`}
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                )}

                {/* Live Validation & Evaluation Preview */}
                {modalLiveCheck && !modalLiveCheck.valid && (
                  <p className="mt-1.5 font-medium text-rose-700">
                    {modalLiveCheck.errorTh}
                  </p>
                )}
                {modalLiveCheck && modalLiveCheck.valid && (
                  <div className="mt-2 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5">
                    <span className="text-slate-600">
                      ผลการประเมินเทียบเป้าหมาย:
                    </span>
                    <EvaluationStatusBadge status={modalLiveCheck.evalStatus} />
                  </div>
                )}
              </div>

              {/* Details */}
              <div>
                <label
                  htmlFor="manual-details-input"
                  className="block font-semibold text-slate-800"
                >
                  รายละเอียดเพิ่มเติม / หลักฐานอ้างอิง
                </label>
                <textarea
                  id="manual-details-input"
                  rows={2}
                  maxLength={1000}
                  value={entryDetails}
                  onChange={(e) => setEntryDetails(e.target.value)}
                  placeholder="ระบุรายละเอียดประกอบผลการดำเนินงานหรือแหล่งที่มาของข้อมูล"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Note */}
              <div>
                <label
                  htmlFor="manual-note-input"
                  className="block font-semibold text-slate-800"
                >
                  หมายเหตุ
                </label>
                <input
                  id="manual-note-input"
                  type="text"
                  maxLength={500}
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                  className="mt-1.5 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEntryModal(null)}
                  disabled={isSaving}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveEntry(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>บันทึกฉบับร่าง (Draft)</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveEntry(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>บันทึกและส่งตรวจสอบ</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== RECORD DETAIL & WORKFLOW MODAL ==================== */}
      {detailModalRecord && (
        <PerformanceRecordDetailModal
          record={detailModalRecord}
          indicator={indicatorById.get(detailModalRecord.indicatorId) ?? null}
          sameScopeTarget={findSameScopeTarget(
            detailModalRecord.level,
            detailModalRecord.facultyId,
            detailModalRecord.curriculumId,
            detailModalRecord.indicatorId
          )}
          entityLabel={resolveEntityLabel(
            detailModalRecord.level,
            detailModalRecord.facultyId,
            detailModalRecord.curriculumId
          )}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isYearClosed={isYearClosed}
          evidenceDocs={evidenceDocs}
          evidencePerfLinks={evidencePerfLinks}
          evidenceRequirement={
            evidenceRequirementByIndicatorId.get(detailModalRecord.indicatorId)
              ?.requirement ?? 'OPTIONAL'
          }
          onClose={() => setDetailModalRecord(null)}
          onWorkflowUpdated={async (msg) => {
            setFeedback({ type: 'success', message: msg });
            if (selectedYearId) await loadYearData(selectedYearId);
          }}
        />
      )}

      {/* ==================== OPTIONAL REPORTING PERIOD MODAL ==================== */}
      {showPeriodModal && selectedYearDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="period-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="period-modal-title"
              className="text-base font-bold text-slate-900"
            >
              เพิ่มช่วงเวลารายงาน (Reporting Period)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              รองรับการบันทึกผลย่อยรายภาคการศึกษา ไตรมาส หรือรายเดือนในปี พ.ศ.{' '}
              {selectedYearDoc.academicYearId} (ไม่บังคับใช้งาน)
            </p>

            <form
              onSubmit={(e) => void handleCreateReportingPeriod(e)}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700">
                  ประเภทช่วงเวลา
                </label>
                <select
                  value={newPeriodType}
                  onChange={(e) =>
                    setNewPeriodType(e.target.value as ReportingPeriodType)
                  }
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                >
                  <option value="SEMESTER">รายภาคการศึกษา (Semester)</option>
                  <option value="QUARTER">รายไตรมาส (Quarter)</option>
                  <option value="MONTH">รายเดือน (Month)</option>
                  <option value="ANNUAL">รายปี (Annual)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  ชื่อช่วงเวลารายงาน
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={newPeriodLabel}
                  onChange={(e) => setNewPeriodLabel(e.target.value)}
                  placeholder="เช่น ภาคการศึกษาที่ 1/2569 หรือ ไตรมาสที่ 1"
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPeriodModal(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isCreatingPeriod}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {isCreatingPeriod && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>บันทึกช่วงเวลา</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
