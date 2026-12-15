import * as XLSX from 'xlsx';
import {
  evaluateEvidenceCompleteness,
  getEvidenceSystemConfig,
  listEvidenceCategories,
  listIndicatorEvidenceRequirements,
  listScopedEvidenceDocuments,
  listScopedEvidenceIndicatorLinks,
  listScopedEvidencePerformanceLinks,
} from './evidenceService';
import { formatTargetValueDisplay } from './formulaEngine';
import {
  listIndicatorCategories,
  listIndicatorChangeLogs,
  listIndicators,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
  listScopedIndicatorTargets,
} from './indicatorTargetService';
import { listAcademicYears } from './masterDataService';
import { evaluatePerformanceAgainstSameScopeTarget } from './performanceExcelEngine';
import {
  listReportingPeriods,
  listScopedPerformanceRecords,
} from './performanceService';
import {
  listPublicationCategories,
  listScopedPublications,
} from './publicationService';
import type { ResolvedUserScope } from '../types/auth';
import type {
  EvidenceDocumentDoc,
  EvidenceRequirementPolicy,
} from '../types/evidence';
import type {
  EvaluationDirection,
  IndicatorDoc,
  IndicatorOrgLevel,
  IndicatorTargetDoc,
  TargetValueType,
} from '../types/indicatorTarget';
import type { PerformanceRecordDoc } from '../types/performance';
import {
  extractNumericValue,
  type AnalyticsDataset,
  type AnalyticsFilterState,
  type AnalyticsStatusKey,
  type CurriculumComparisonEntry,
  type CurriculumComparisonResult,
  type CurriculumDashboardData,
  type CurriculumInFacultyRow,
  type DataCompletenessResult,
  type EvidenceAnalyticsResult,
  type EvidenceIndicatorSummaryRow,
  type FacultyDashboardData,
  type FacultyIndicatorComparisonRow,
  type HeatmapMatrixRow,
  type LevelCompletenessRow,
  type PerformanceGapInfo,
  type PerformanceSummaryCounts,
  type PerformanceSummaryResult,
  type PerformanceSummaryRow,
  type PerformanceTrendPoint,
  type PerformanceTrendResult,
  type PublicationAnalyticsResult,
  type PublicationCategoryBreakdown,
  type PublicationCurriculumBreakdown,
  type PublicationFacultyBreakdown,
  type PublicationTrendPoint,
  type UniversityDashboardData,
} from '../types/analytics';

// ==================== IN-MEMORY CACHE FOR FIRESTORE READ OPTIMIZATION ====================

const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  key: string;
  dataset: AnalyticsDataset;
}

let cachedEntry: CacheEntry | null = null;
let inflightPromise: { key: string; promise: Promise<AnalyticsDataset> } | null =
  null;

function buildScopeCacheKey(scope: ResolvedUserScope): string {
  const facs = [...scope.allowedFacultyIds].sort().join(',');
  const curs = [...scope.allowedCurriculumIds].sort().join(',');
  return `${scope.role}|${facs}|${curs}`;
}

export function invalidateAnalyticsCache(): void {
  cachedEntry = null;
  inflightPromise = null;
}

/**
 * Loads all RBAC-scoped live Firestore data once in parallel and caches it in memory
 * so navigating across University, Faculty, Curriculum, Comparison, and Deep Analytics
 * tabs does not incur redundant Firestore reads.
 */
export async function loadAnalyticsDataset(
  scope: ResolvedUserScope,
  options?: { forceRefresh?: boolean }
): Promise<AnalyticsDataset> {
  const key = buildScopeCacheKey(scope);

  if (
    !options?.forceRefresh &&
    cachedEntry &&
    cachedEntry.key === key &&
    Date.now() - cachedEntry.dataset.loadedAt < CACHE_TTL_MS
  ) {
    return cachedEntry.dataset;
  }

  if (!options?.forceRefresh && inflightPromise && inflightPromise.key === key) {
    return inflightPromise.promise;
  }

  const scopeArgs = {
    role: scope.role,
    allowedFacultyIds: scope.allowedFacultyIds,
    allowedCurriculumIds: scope.allowedCurriculumIds,
  };

  const promise = (async (): Promise<AnalyticsDataset> => {
    const [
      academicYears,
      indicators,
      indicatorCategories,
      indicatorChangeLogs,
      facultyYearRecords,
      curriculumYearRecords,
      targets,
      performanceRecords,
      reportingPeriods,
      evidenceCategories,
      evidenceDocuments,
      evidenceIndicatorLinks,
      evidencePerformanceLinks,
      evidenceRequirements,
      evidenceSystemConfig,
      publicationCategories,
      publications,
    ] = await Promise.all([
      listAcademicYears(),
      listIndicators(),
      listIndicatorCategories(),
      scope.role === 'admin'
        ? listIndicatorChangeLogs().catch(() => [])
        : Promise.resolve([]),
      listScopedFacultyYearRecords({
        role: scope.role,
        allowedFacultyIds: scope.allowedFacultyIds,
      }),
      listScopedCurriculumYearRecords(scopeArgs),
      listScopedIndicatorTargets(scopeArgs),
      listScopedPerformanceRecords(scopeArgs),
      listReportingPeriods().catch(() => []),
      listEvidenceCategories().catch(() => []),
      listScopedEvidenceDocuments(scopeArgs),
      listScopedEvidenceIndicatorLinks(scopeArgs),
      listScopedEvidencePerformanceLinks(scopeArgs),
      listIndicatorEvidenceRequirements().catch(() => []),
      getEvidenceSystemConfig(),
      listPublicationCategories().catch(() => []),
      listScopedPublications(scopeArgs).catch(() => []),
    ]);

    const dataset: AnalyticsDataset = {
      loadedAt: Date.now(),
      academicYears,
      indicators,
      indicatorCategories,
      indicatorChangeLogs,
      facultyYearRecords,
      curriculumYearRecords,
      targets,
      performanceRecords,
      reportingPeriods,
      evidenceCategories,
      evidenceDocuments,
      evidenceIndicatorLinks,
      evidencePerformanceLinks,
      evidenceRequirements,
      evidenceSystemConfig,
      publicationCategories,
      publications,
    };

    cachedEntry = { key, dataset };
    return dataset;
  })();

  inflightPromise = { key, promise };
  try {
    return await promise;
  } finally {
    if (inflightPromise?.key === key) {
      inflightPromise = null;
    }
  }
}

// ==================== CORE HELPER FUNCTIONS (PURE & CENTRALIZED) ====================

function formatSignedNumber(value: number, dataType: string): string {
  const isFloat =
    dataType === 'Decimal' ||
    dataType === 'Percentage' ||
    !Number.isInteger(value);
  const absFormatted = isFloat
    ? Math.abs(value).toLocaleString('th-TH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    : Math.abs(value).toLocaleString('th-TH');
  if (value > 0) return `+${absFormatted}`;
  if (value < 0) return `-${absFormatted}`;
  return '0';
}

/**
 * Computes Performance Gap strictly respecting Evaluation Direction and Unit.
 * NEVER sums gaps across different units and NEVER replaces missing data with 0.
 */
export function computePerformanceGap(params: {
  actualValue: TargetValueType | null | undefined;
  targetValue: TargetValueType | null | undefined;
  direction: EvaluationDirection;
  dataType: string;
  unitName: string;
}): PerformanceGapInfo {
  const { actualValue, targetValue, direction, dataType, unitName } = params;

  if (actualValue === null || actualValue === undefined) {
    return {
      gapNumber: null,
      displayText: 'ไม่มีข้อมูล',
      explanationTh: 'ยังไม่มีข้อมูลผลการดำเนินงานจริง (No Data)',
      isFavorable: null,
      unitName,
      direction,
    };
  }

  if (targetValue === null || targetValue === undefined) {
    return {
      gapNumber: null,
      displayText: 'ยังไม่กำหนดเป้าหมาย',
      explanationTh: 'ไม่สามารถคำนวณส่วนต่างได้เนื่องจากยังไม่ได้กำหนดค่าเป้าหมายในระดับเดียวกัน',
      isFavorable: null,
      unitName,
      direction,
    };
  }

  const actualNum = extractNumericValue(actualValue);
  const targetNum = extractNumericValue(targetValue);

  if (actualNum === null || targetNum === null) {
    const matched =
      String(actualValue).trim().toLowerCase() ===
      String(targetValue).trim().toLowerCase();
    return {
      gapNumber: null,
      displayText: matched ? 'ตรงตามเป้าหมาย' : 'ไม่ตรงตามเป้าหมาย',
      explanationTh: matched
        ? 'ค่าผลการดำเนินงานตรงตามเกณฑ์เป้าหมาย (ข้อความ/ตรรกะ)'
        : 'ค่าผลการดำเนินงานไม่ตรงตามเกณฑ์เป้าหมาย (ข้อความ/ตรรกะ)',
      isFavorable: matched,
      unitName,
      direction,
    };
  }

  const unitSuffix = unitName ? ` ${unitName}` : '';

  if (direction === 'HIGHER_IS_BETTER') {
    const gap = Number((actualNum - targetNum).toFixed(4));
    const favorable = gap >= 0;
    return {
      gapNumber: gap,
      displayText: `${formatSignedNumber(gap, dataType)}${unitSuffix}`,
      explanationTh: favorable
        ? gap === 0
          ? 'บรรลุเป้าหมายพอดี (ค่าจริงเท่ากับค่าเป้าหมาย)'
          : `สูงกว่าเป้าหมาย ${formatSignedNumber(gap, dataType)}${unitSuffix}`
        : `ต่ำกว่าเป้าหมาย ${formatSignedNumber(gap, dataType)}${unitSuffix}`,
      isFavorable: favorable,
      unitName,
      direction,
    };
  }

  if (direction === 'LOWER_IS_BETTER') {
    const gap = Number((targetNum - actualNum).toFixed(4));
    const favorable = gap >= 0;
    return {
      gapNumber: gap,
      displayText: `${formatSignedNumber(gap, dataType)}${unitSuffix}`,
      explanationTh: favorable
        ? gap === 0
          ? 'บรรลุเป้าหมายพอดี (ค่าจริงเท่ากับเพดานเป้าหมาย)'
          : `ดีกว่าเป้าหมาย (ต่ำกว่าเพดาน) ${formatSignedNumber(gap, dataType)}${unitSuffix}`
        : `เกินเพดานเป้าหมาย ${formatSignedNumber(Math.abs(gap), dataType)}${unitSuffix}`,
      isFavorable: favorable,
      unitName,
      direction,
    };
  }

  // EXACT_MATCH
  const diff = Number((actualNum - targetNum).toFixed(4));
  const favorable = diff === 0;
  return {
    gapNumber: diff,
    displayText: favorable
      ? `0${unitSuffix} (ตรงตามเป้าหมาย)`
      : `${formatSignedNumber(diff, dataType)}${unitSuffix}`,
    explanationTh: favorable
      ? 'ตรงตามค่าเป้าหมายทุกประการ (Exact Match)'
      : `คลาดเคลื่อนจากค่าเป้าหมาย ${formatSignedNumber(diff, dataType)}${unitSuffix}`,
    isFavorable: favorable,
    unitName,
    direction,
  };
}

function resolveDefaultYearId(
  dataset: AnalyticsDataset,
  requestedYearId?: string
): string {
  if (
    requestedYearId &&
    dataset.academicYears.some((y) => y.academicYearId === requestedYearId)
  ) {
    return requestedYearId;
  }
  return dataset.academicYears[0]?.academicYearId ?? '';
}

function buildRequirementMap(
  dataset: AnalyticsDataset
): Map<string, EvidenceRequirementPolicy> {
  const map = new Map<string, EvidenceRequirementPolicy>();
  for (const r of dataset.evidenceRequirements) {
    map.set(r.indicatorId, r.requirement);
  }
  return map;
}

function buildActiveEvidenceByRecordMap(
  dataset: AnalyticsDataset
): Map<string, EvidenceDocumentDoc[]> {
  const docById = new Map<string, EvidenceDocumentDoc>();
  for (const d of dataset.evidenceDocuments) {
    if (d.status !== 'Inactive') {
      docById.set(d.evidenceId, d);
    }
  }

  const map = new Map<string, EvidenceDocumentDoc[]>();
  for (const link of dataset.evidencePerformanceLinks) {
    if (link.status !== 'active') continue;
    const ev = docById.get(link.evidenceId);
    if (!ev) continue;
    const list = map.get(link.recordId) ?? [];
    if (!list.some((item) => item.evidenceId === ev.evidenceId)) {
      list.push(ev);
    }
    map.set(link.recordId, list);
  }
  return map;
}

function buildTargetLookupKey(params: {
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
}): string {
  return `${params.academicYearId}|${params.level}|${params.facultyId ?? 'NULL'}|${params.curriculumId ?? 'NULL'}|${params.indicatorId}`;
}

function selectPreferredPerformanceRecord(
  candidates: PerformanceRecordDoc[],
  reportingPeriodId: string
): PerformanceRecordDoc | null {
  if (candidates.length === 0) return null;

  if (reportingPeriodId && reportingPeriodId !== 'ALL') {
    if (reportingPeriodId === 'ANNUAL') {
      return (
        candidates.find((c) => c.reportingPeriodId === null) ?? null
      );
    }
    return (
      candidates.find((c) => c.reportingPeriodId === reportingPeriodId) ?? null
    );
  }

  // Prefer ANNUAL (null) Submitted record first, otherwise latest updated
  const sorted = [...candidates].sort((a, b) => {
    const aAnnual = a.reportingPeriodId === null ? 0 : 1;
    const bAnnual = b.reportingPeriodId === null ? 0 : 1;
    if (aAnnual !== bAnnual) return aAnnual - bAnnual;
    const statusWeight: Record<string, number> = {
      Submitted: 0,
      PendingReview: 1,
      Draft: 2,
      Returned: 3,
    };
    const sw = (statusWeight[a.recordStatus] ?? 9) - (statusWeight[b.recordStatus] ?? 9);
    if (sw !== 0) return sw;
    const aMs = a.updatedAt?.toMillis?.() ?? 0;
    const bMs = b.updatedAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });

  return sorted[0] ?? null;
}

function computeSummaryCounts(
  rows: PerformanceSummaryRow[]
): PerformanceSummaryCounts {
  const totalApplicable = rows.length;
  let recordedActualCount = 0;
  let targetSetCount = 0;
  let achievedCount = 0;
  let notAchievedCount = 0;
  let pendingCount = 0;
  let targetNotSetCount = 0;
  let notApplicableCount = 0;

  for (const row of rows) {
    if (row.performanceRecord) recordedActualCount += 1;
    if (row.target) targetSetCount += 1;

    switch (row.evaluationStatus) {
      case 'Achieved':
        achievedCount += 1;
        break;
      case 'Not Achieved':
        notAchievedCount += 1;
        break;
      case 'Pending':
        pendingCount += 1;
        break;
      case 'Target Not Set':
        targetNotSetCount += 1;
        break;
      case 'Not Applicable':
        notApplicableCount += 1;
        break;
    }
  }

  const evaluableCount = achievedCount + notAchievedCount;
  const achievementRatePct =
    evaluableCount > 0
      ? Number(((achievedCount / evaluableCount) * 100).toFixed(1))
      : null;
  const completenessRatePct =
    totalApplicable > 0
      ? Number(((recordedActualCount / totalApplicable) * 100).toFixed(1))
      : null;

  return {
    totalApplicable,
    recordedActualCount,
    targetSetCount,
    evaluableCount,
    achievedCount,
    notAchievedCount,
    pendingCount,
    targetNotSetCount,
    notApplicableCount,
    achievementRatePct,
    completenessRatePct,
  };
}

function matchesIndicatorFilters(
  indicator: IndicatorDoc,
  filters: Partial<AnalyticsFilterState>
): boolean {
  if (
    filters.indicatorCategory &&
    filters.indicatorCategory !== 'ALL' &&
    indicator.categoryId !== filters.indicatorCategory &&
    indicator.category !== filters.indicatorCategory
  ) {
    return false;
  }
  if (
    filters.indicatorId &&
    filters.indicatorId !== 'ALL' &&
    indicator.indicatorId !== filters.indicatorId
  ) {
    return false;
  }
  return true;
}

// ==================== 1. getPerformanceSummary ====================

export function getPerformanceSummary(
  dataset: AnalyticsDataset,
  params: {
    academicYearId: string;
    level: IndicatorOrgLevel;
    facultyId?: string | null;
    curriculumId?: string | null;
    filters?: Partial<AnalyticsFilterState>;
  }
): PerformanceSummaryResult {
  const yearId = resolveDefaultYearId(dataset, params.academicYearId);
  const yearDoc = dataset.academicYears.find((y) => y.academicYearId === yearId);
  const yearBE = yearDoc?.year ?? Number(yearId || 0);
  const filters = params.filters ?? {};
  const reportingPeriodId = filters.reportingPeriodId ?? 'ALL';

  const reqMap = buildRequirementMap(dataset);
  const evByRecordMap = buildActiveEvidenceByRecordMap(dataset);

  // Index active same-year targets
  const targetMap = new Map<string, IndicatorTargetDoc>();
  for (const t of dataset.targets) {
    if (t.academicYearId !== yearId || t.status !== 'active') continue;
    targetMap.set(
      buildTargetLookupKey({
        academicYearId: t.academicYearId,
        level: t.level,
        facultyId: t.facultyId,
        curriculumId: t.curriculumId,
        indicatorId: t.indicatorId,
      }),
      t
    );
  }

  // Index same-year performance records by scope + indicator
  const perfMap = new Map<string, PerformanceRecordDoc[]>();
  for (const r of dataset.performanceRecords) {
    if (r.academicYearId !== yearId) continue;
    const k = buildTargetLookupKey({
      academicYearId: r.academicYearId,
      level: r.level,
      facultyId: r.facultyId,
      curriculumId: r.curriculumId,
      indicatorId: r.indicatorId,
    });
    const list = perfMap.get(k) ?? [];
    list.push(r);
    perfMap.set(k, list);
  }

  const facultyById = new Map(
    dataset.facultyYearRecords
      .filter((f) => f.academicYearId === yearId)
      .map((f) => [f.facultyId, f])
  );
  const curriculumById = new Map(
    dataset.curriculumYearRecords
      .filter((c) => c.academicYearId === yearId)
      .map((c) => [c.curriculumId, c])
  );

  // Applicable active indicators for this exact level
  const applicableIndicators = dataset.indicators
    .filter(
      (ind) =>
        ind.status === 'active' &&
        ind.applicableLevels.includes(params.level) &&
        matchesIndicatorFilters(ind, filters)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || a.indicatorCode.localeCompare(b.indicatorCode));

  const entities: Array<{
    facultyId: string | null;
    facultyCode: string;
    facultyName: string;
    curriculumId: string | null;
    curriculumCode: string;
    curriculumName: string;
  }> = [];

  if (params.level === 'UNIVERSITY') {
    entities.push({
      facultyId: null,
      facultyCode: 'UNIV',
      facultyName: 'ระดับมหาวิทยาลัย',
      curriculumId: null,
      curriculumCode: '',
      curriculumName: '',
    });
  } else if (params.level === 'FACULTY') {
    const faculties = dataset.facultyYearRecords.filter(
      (f) =>
        f.academicYearId === yearId &&
        f.isActive &&
        (!params.facultyId || f.facultyId === params.facultyId) &&
        (!filters.facultyIds ||
          filters.facultyIds.length === 0 ||
          filters.facultyIds.includes(f.facultyId))
    );
    for (const f of faculties) {
      entities.push({
        facultyId: f.facultyId,
        facultyCode: f.facultyCode,
        facultyName: f.facultyNameTH,
        curriculumId: null,
        curriculumCode: '',
        curriculumName: '',
      });
    }
  } else {
    const curricula = dataset.curriculumYearRecords.filter(
      (c) =>
        c.academicYearId === yearId &&
        c.isActive &&
        (!params.curriculumId || c.curriculumId === params.curriculumId) &&
        (!params.facultyId || c.facultyId === params.facultyId) &&
        (!filters.facultyIds ||
          filters.facultyIds.length === 0 ||
          filters.facultyIds.includes(c.facultyId)) &&
        (!filters.curriculumIds ||
          filters.curriculumIds.length === 0 ||
          filters.curriculumIds.includes(c.curriculumId))
    );
    for (const c of curricula) {
      const fac = facultyById.get(c.facultyId);
      entities.push({
        facultyId: c.facultyId,
        facultyCode: fac?.facultyCode ?? c.facultyId,
        facultyName: fac?.facultyNameTH ?? c.facultyId,
        curriculumId: c.curriculumId,
        curriculumCode: c.curriculumCode,
        curriculumName: c.curriculumNameTH,
      });
    }
  }

  const rows: PerformanceSummaryRow[] = [];

  for (const entity of entities) {
    for (const indicator of applicableIndicators) {
      const key = buildTargetLookupKey({
        academicYearId: yearId,
        level: params.level,
        facultyId: entity.facultyId,
        curriculumId: entity.curriculumId,
        indicatorId: indicator.indicatorId,
      });

      const target = targetMap.get(key) ?? null;
      const perfCandidates = perfMap.get(key) ?? [];
      const record = selectPreferredPerformanceRecord(
        perfCandidates,
        reportingPeriodId
      );

      // Strict Same-Scope evaluation via single centralized rule (never borrows from another level)
      const evaluationStatus: AnalyticsStatusKey =
        evaluatePerformanceAgainstSameScopeTarget({
          indicator,
          level: params.level,
          actualValue: record?.actualValue ?? null,
          sameScopeTarget: target,
        });

      const unitName = record?.unitName || target?.unitName || indicator.unit;
      const targetDisplay = target
        ? formatTargetValueDisplay(target.targetValue, indicator.dataType, unitName)
        : 'ยังไม่กำหนดเป้าหมาย';
      const actualDisplay = record
        ? formatTargetValueDisplay(record.actualValue, indicator.dataType, unitName)
        : 'ไม่มีข้อมูล';

      const gap = computePerformanceGap({
        actualValue: record?.actualValue ?? null,
        targetValue: target?.targetValue ?? null,
        direction: indicator.direction,
        dataType: indicator.dataType,
        unitName,
      });

      // Evidence linked strictly to this Performance Record (never unlinked docs)
      const linkedEvidenceDocs = record
        ? evByRecordMap.get(record.recordId) ?? []
        : [];
      const evidenceRequirement: EvidenceRequirementPolicy =
        reqMap.get(indicator.indicatorId) ?? 'OPTIONAL';
      const evComp = evaluateEvidenceCompleteness({
        linkedDocs: linkedEvidenceDocs,
        requirementPolicy: evidenceRequirement,
      });

      const curRec = entity.curriculumId
        ? curriculumById.get(entity.curriculumId)
        : undefined;

      const row: PerformanceSummaryRow = {
        rowKey: key,
        academicYearId: yearId,
        academicYearBE: yearBE,
        level: params.level,
        facultyId: entity.facultyId,
        facultyCode: entity.facultyCode,
        facultyName: entity.facultyName,
        curriculumId: entity.curriculumId,
        curriculumCode: curRec?.curriculumCode ?? entity.curriculumCode,
        curriculumName: curRec?.curriculumNameTH ?? entity.curriculumName,
        indicator,
        target,
        performanceRecord: record,
        targetNumeric: target ? extractNumericValue(target.targetValue) : null,
        actualNumeric: record ? extractNumericValue(record.actualValue) : null,
        targetDisplay,
        actualDisplay,
        unitName,
        evaluationStatus,
        gap,
        evidenceRequirement,
        evidenceCompleteness: evComp.status,
        linkedEvidenceDocs,
        verifiedEvidenceCount: evComp.verifiedCount,
        pendingEvidenceCount: evComp.pendingCount,
        hasData: Boolean(record),
      };

      if (
        filters.performanceStatus &&
        filters.performanceStatus !== 'ALL' &&
        row.evaluationStatus !== filters.performanceStatus
      ) {
        continue;
      }

      if (
        filters.evidenceStatus &&
        filters.evidenceStatus !== 'ALL' &&
        row.evidenceCompleteness !== filters.evidenceStatus
      ) {
        continue;
      }

      rows.push(row);
    }
  }

  return {
    counts: computeSummaryCounts(rows),
    rows,
  };
}

// ==================== 2. getUniversityDashboard ====================

export function getUniversityDashboard(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState,
  comparisonIndicatorId?: string
): UniversityDashboardData {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const yearDoc = dataset.academicYears.find((y) => y.academicYearId === yearId);
  const yearBE = yearDoc?.year ?? Number(yearId || 0);

  const activeFaculties = dataset.facultyYearRecords.filter(
    (f) =>
      f.academicYearId === yearId &&
      f.isActive &&
      (filters.facultyIds.length === 0 || filters.facultyIds.includes(f.facultyId))
  );
  const activeCurricula = dataset.curriculumYearRecords.filter(
    (c) =>
      c.academicYearId === yearId &&
      c.isActive &&
      (filters.facultyIds.length === 0 || filters.facultyIds.includes(c.facultyId)) &&
      (filters.curriculumIds.length === 0 ||
        filters.curriculumIds.includes(c.curriculumId))
  );

  // University-level indicator performance ONLY (never sums faculty actuals!)
  const summary = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level: 'UNIVERSITY',
    filters,
  });

  // Faculty-level comparison table using each faculty's OWN faculty-level actual & target
  const facultyIndicators = dataset.indicators
    .filter(
      (i) =>
        i.status === 'active' &&
        i.applicableLevels.includes('FACULTY') &&
        matchesIndicatorFilters(i, filters)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const selectedComparisonIndicator =
    facultyIndicators.find((i) => i.indicatorId === comparisonIndicatorId) ??
    (filters.indicatorId !== 'ALL'
      ? facultyIndicators.find((i) => i.indicatorId === filters.indicatorId)
      : undefined) ??
    facultyIndicators[0] ??
    null;

  const allFacultyLevelSummary = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level: 'FACULTY',
    filters: {
      indicatorCategory: filters.indicatorCategory,
      reportingPeriodId: filters.reportingPeriodId,
      facultyIds: filters.facultyIds,
    },
  });

  const activeYearEvidence = dataset.evidenceDocuments.filter(
    (e) => e.academicYearId === yearId && e.status !== 'Inactive'
  );

  const facultyOverviewRows: FacultyIndicatorComparisonRow[] = activeFaculties.map(
    (fac) => {
      const facRows = allFacultyLevelSummary.rows.filter(
        (r) => r.facultyId === fac.facultyId
      );
      const selectedRow = selectedComparisonIndicator
        ? facRows.find(
            (r) => r.indicator.indicatorId === selectedComparisonIndicator.indicatorId
          )
        : undefined;

      const facCounts = computeSummaryCounts(facRows);
      const facEvCount = activeYearEvidence.filter(
        (e) => e.facultyId === fac.facultyId
      ).length;

      return {
        facultyId: fac.facultyId,
        facultyCode: fac.facultyCode,
        facultyName: fac.facultyNameTH,
        curriculumCount: activeCurricula.filter((c) => c.facultyId === fac.facultyId)
          .length,
        targetNumeric: selectedRow?.targetNumeric ?? null,
        actualNumeric: selectedRow?.actualNumeric ?? null,
        targetDisplay: selectedRow?.targetDisplay ?? 'ยังไม่กำหนดเป้าหมาย',
        actualDisplay: selectedRow?.actualDisplay ?? 'ไม่มีข้อมูล',
        evaluationStatus: selectedRow?.evaluationStatus ?? 'Target Not Set',
        gap:
          selectedRow?.gap ??
          computePerformanceGap({
            actualValue: null,
            targetValue: null,
            direction: selectedComparisonIndicator?.direction ?? 'HIGHER_IS_BETTER',
            dataType: selectedComparisonIndicator?.dataType ?? 'Number',
            unitName: selectedComparisonIndicator?.unit ?? '',
          }),
        achievedIndicatorsCount: facCounts.achievedCount,
        notAchievedIndicatorsCount: facCounts.notAchievedCount,
        pendingIndicatorsCount: facCounts.pendingCount,
        targetNotSetIndicatorsCount: facCounts.targetNotSetCount,
        evidenceCount: facEvCount,
      };
    }
  );

  // Deduplicated publications for the year
  const distinctPubIds = new Set(
    dataset.publications
      .filter((p) => p.academicYearId === yearId && p.status === 'active')
      .map((p) => p.publicationId)
  );

  const activeUniversityIndicatorsCount = dataset.indicators.filter(
    (i) => i.status === 'active' && i.applicableLevels.includes('UNIVERSITY')
  ).length;

  return {
    academicYearId: yearId,
    academicYearBE: yearBE,
    yearStatus: yearDoc?.status ?? null,
    totalFaculties: activeFaculties.length,
    totalCurricula: activeCurricula.length,
    activeUniversityIndicatorsCount,
    summary,
    facultyOverviewRows,
    selectedComparisonIndicator,
    totalActiveEvidenceDocs: activeYearEvidence.length,
    verifiedEvidenceDocs: activeYearEvidence.filter(
      (e) => e.status === 'Verified' || e.status === 'Archived'
    ).length,
    totalDistinctPublications: distinctPubIds.size,
  };
}

// ==================== 3. getFacultyDashboard ====================

export function getFacultyDashboard(
  dataset: AnalyticsDataset,
  facultyId: string,
  filters: AnalyticsFilterState,
  selectedCurriculumIndicatorId?: string
): FacultyDashboardData {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const yearDoc = dataset.academicYears.find((y) => y.academicYearId === yearId);
  const yearBE = yearDoc?.year ?? Number(yearId || 0);

  const faculty =
    dataset.facultyYearRecords.find(
      (f) => f.academicYearId === yearId && f.facultyId === facultyId
    ) ?? null;

  // Faculty-level performance strictly for this facultyId
  const summary = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level: 'FACULTY',
    facultyId,
    filters: {
      ...filters,
      facultyIds: [facultyId],
    },
  });

  // Curricula inside this faculty (strictly evaluated against each curriculum's own target!)
  const curriculaInFaculty = dataset.curriculumYearRecords.filter(
    (c) =>
      c.academicYearId === yearId &&
      c.facultyId === facultyId &&
      c.isActive &&
      (filters.curriculumIds.length === 0 ||
        filters.curriculumIds.includes(c.curriculumId))
  );

  const curriculumSummaryAll = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level: 'CURRICULUM',
    facultyId,
    filters: {
      indicatorCategory: filters.indicatorCategory,
      reportingPeriodId: filters.reportingPeriodId,
      curriculumIds: filters.curriculumIds,
    },
  });

  const curriculumIndicators = dataset.indicators
    .filter(
      (i) =>
        i.status === 'active' &&
        i.applicableLevels.includes('CURRICULUM') &&
        matchesIndicatorFilters(i, filters)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const selectedCurriculumIndicator =
    curriculumIndicators.find(
      (i) => i.indicatorId === selectedCurriculumIndicatorId
    ) ??
    (filters.indicatorId !== 'ALL'
      ? curriculumIndicators.find((i) => i.indicatorId === filters.indicatorId)
      : undefined) ??
    curriculumIndicators[0] ??
    null;

  const yearActiveEvidence = dataset.evidenceDocuments.filter(
    (e) => e.academicYearId === yearId && e.status !== 'Inactive'
  );

  const curriculumRows: CurriculumInFacultyRow[] = curriculaInFaculty.map((c) => {
    const cRows = curriculumSummaryAll.rows.filter(
      (r) => r.curriculumId === c.curriculumId
    );
    const cCounts = computeSummaryCounts(cRows);
    const chosenRow = selectedCurriculumIndicator
      ? cRows.find(
          (r) => r.indicator.indicatorId === selectedCurriculumIndicator.indicatorId
        )
      : undefined;
    const cEvidence = yearActiveEvidence.filter(
      (e) => e.curriculumId === c.curriculumId
    );

    return {
      curriculumId: c.curriculumId,
      curriculumCode: c.curriculumCode,
      curriculumName: c.curriculumNameTH,
      degreeLevel: c.degreeLevel,
      programType: c.programType,
      facultyId: c.facultyId,
      facultyName: faculty?.facultyNameTH ?? c.facultyId,
      totalApplicableIndicators: cCounts.totalApplicable,
      recordedActualCount: cCounts.recordedActualCount,
      achievedCount: cCounts.achievedCount,
      notAchievedCount: cCounts.notAchievedCount,
      pendingCount: cCounts.pendingCount,
      targetNotSetCount: cCounts.targetNotSetCount,
      evidenceCount: cEvidence.length,
      verifiedEvidenceCount: cEvidence.filter(
        (e) => e.status === 'Verified' || e.status === 'Archived'
      ).length,
      selectedIndicatorActualDisplay: chosenRow?.actualDisplay ?? 'ไม่มีข้อมูล',
      selectedIndicatorTargetDisplay:
        chosenRow?.targetDisplay ?? 'ยังไม่กำหนดเป้าหมาย',
      selectedIndicatorStatus: chosenRow?.evaluationStatus ?? null,
      selectedIndicatorActualNumeric: chosenRow?.actualNumeric ?? null,
      selectedIndicatorTargetNumeric: chosenRow?.targetNumeric ?? null,
    };
  });

  const facultyEvidenceDocs = yearActiveEvidence.filter(
    (e) => e.facultyId === facultyId
  );

  const distinctFacultyPubs = new Set(
    dataset.publications
      .filter(
        (p) =>
          p.academicYearId === yearId &&
          p.status === 'active' &&
          p.facultyIds.includes(facultyId)
      )
      .map((p) => p.publicationId)
  );

  return {
    academicYearId: yearId,
    academicYearBE: yearBE,
    yearStatus: yearDoc?.status ?? null,
    faculty,
    curriculaCount: curriculaInFaculty.length,
    summary,
    curriculumRows,
    selectedCurriculumIndicator,
    totalFacultyEvidenceDocs: facultyEvidenceDocs.length,
    verifiedFacultyEvidenceDocs: facultyEvidenceDocs.filter(
      (e) => e.status === 'Verified' || e.status === 'Archived'
    ).length,
    distinctFacultyPublications: distinctFacultyPubs.size,
  };
}

// ==================== 4. getCurriculumDashboard ====================

export function getCurriculumDashboard(
  dataset: AnalyticsDataset,
  curriculumId: string,
  filters: AnalyticsFilterState
): CurriculumDashboardData {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const yearDoc = dataset.academicYears.find((y) => y.academicYearId === yearId);
  const yearBE = yearDoc?.year ?? Number(yearId || 0);

  const curriculum =
    dataset.curriculumYearRecords.find(
      (c) => c.academicYearId === yearId && c.curriculumId === curriculumId
    ) ?? null;

  const faculty = curriculum
    ? dataset.facultyYearRecords.find(
        (f) => f.academicYearId === yearId && f.facultyId === curriculum.facultyId
      )
    : null;

  const summary = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level: 'CURRICULUM',
    curriculumId,
    facultyId: curriculum?.facultyId ?? null,
    filters: {
      ...filters,
      curriculumIds: [curriculumId],
    },
  });

  const curEvidence = dataset.evidenceDocuments.filter(
    (e) =>
      e.academicYearId === yearId &&
      e.status !== 'Inactive' &&
      e.curriculumId === curriculumId
  );

  const distinctCurPubs = new Set(
    dataset.publications
      .filter(
        (p) =>
          p.academicYearId === yearId &&
          p.status === 'active' &&
          p.curriculumIds.includes(curriculumId)
      )
      .map((p) => p.publicationId)
  );

  return {
    academicYearId: yearId,
    academicYearBE: yearBE,
    yearStatus: yearDoc?.status ?? null,
    curriculum,
    facultyName: faculty?.facultyNameTH ?? curriculum?.facultyId ?? '—',
    summary,
    totalCurriculumEvidenceDocs: curEvidence.length,
    verifiedCurriculumEvidenceDocs: curEvidence.filter(
      (e) => e.status === 'Verified' || e.status === 'Archived'
    ).length,
    distinctCurriculumPublications: distinctCurPubs.size,
  };
}

// ==================== 5. getPerformanceTrend ====================

export function getPerformanceTrend(
  dataset: AnalyticsDataset,
  params: {
    indicatorId: string;
    level: IndicatorOrgLevel;
    facultyId?: string | null;
    curriculumId?: string | null;
    yearIds?: string[];
    reportingPeriodId?: string;
  }
): PerformanceTrendResult {
  const indicator =
    dataset.indicators.find((i) => i.indicatorId === params.indicatorId) ?? null;

  const sortedYears = [...dataset.academicYears].sort((a, b) => a.year - b.year);
  const selectedYears =
    params.yearIds && params.yearIds.length > 0
      ? sortedYears.filter((y) => params.yearIds!.includes(y.academicYearId))
      : sortedYears.slice(-5);

  const reportingPeriodId = params.reportingPeriodId ?? 'ALL';

  let entityLabel = 'ระดับมหาวิทยาลัย';
  if (params.level === 'FACULTY' && params.facultyId) {
    const fac = dataset.facultyYearRecords.find(
      (f) => f.facultyId === params.facultyId
    );
    entityLabel = fac ? `${fac.facultyCode} · ${fac.facultyNameTH}` : params.facultyId;
  } else if (params.level === 'CURRICULUM' && params.curriculumId) {
    const cur = dataset.curriculumYearRecords.find(
      (c) => c.curriculumId === params.curriculumId
    );
    entityLabel = cur
      ? `${cur.curriculumCode} · ${cur.curriculumNameTH}`
      : params.curriculumId;
  }

  if (!indicator) {
    return {
      indicator: null,
      level: params.level,
      entityLabel,
      points: [],
      definitionChangeWarnings: [],
    };
  }

  const unitsSeen = new Set<string>();
  const points: PerformanceTrendPoint[] = selectedYears.map((y) => {
    const target =
      dataset.targets.find(
        (t) =>
          t.academicYearId === y.academicYearId &&
          t.status === 'active' &&
          t.level === params.level &&
          t.indicatorId === indicator.indicatorId &&
          (params.level === 'UNIVERSITY' || t.facultyId === (params.facultyId ?? null)) &&
          (params.level !== 'CURRICULUM' ||
            t.curriculumId === (params.curriculumId ?? null))
      ) ?? null;

    const candidates = dataset.performanceRecords.filter(
      (r) =>
        r.academicYearId === y.academicYearId &&
        r.level === params.level &&
        r.indicatorId === indicator.indicatorId &&
        (params.level === 'UNIVERSITY' || r.facultyId === (params.facultyId ?? null)) &&
        (params.level !== 'CURRICULUM' ||
          r.curriculumId === (params.curriculumId ?? null))
    );
    const record = selectPreferredPerformanceRecord(candidates, reportingPeriodId);

    const unitName = record?.unitName || target?.unitName || indicator.unit;
    if (record?.unitName) unitsSeen.add(record.unitName);
    if (target?.unitName) unitsSeen.add(target.unitName);

    const evaluationStatus: AnalyticsStatusKey =
      evaluatePerformanceAgainstSameScopeTarget({
        indicator,
        level: params.level,
        actualValue: record?.actualValue ?? null,
        sameScopeTarget: target,
      });

    return {
      academicYearId: y.academicYearId,
      academicYearBE: y.year,
      actualNumeric: record ? extractNumericValue(record.actualValue) : null,
      targetNumeric: target ? extractNumericValue(target.targetValue) : null,
      actualDisplay: record
        ? formatTargetValueDisplay(record.actualValue, indicator.dataType, unitName)
        : 'ไม่มีข้อมูล',
      targetDisplay: target
        ? formatTargetValueDisplay(target.targetValue, indicator.dataType, unitName)
        : 'ยังไม่กำหนดเป้าหมาย',
      evaluationStatus,
      unitName,
      hasActual: Boolean(record),
      hasTarget: Boolean(target),
      recordId: record?.recordId ?? null,
    };
  });

  // Definition / Formula / Unit change warning check (Section 13.3)
  const definitionChangeWarnings: string[] = [];
  if (unitsSeen.size > 1) {
    definitionChangeWarnings.push(
      `พบหน่วยนับของตัวชี้วัดต่างกันระหว่างปีการศึกษา (${Array.from(unitsSeen).join(', ')}) กรุณาตรวจสอบก่อนเปรียบเทียบแนวโน้มข้ามปี`
    );
  }
  const indUpdateLogs = dataset.indicatorChangeLogs.filter(
    (l) =>
      l.indicatorId === indicator.indicatorId &&
      (l.action === 'UPDATE_INDICATOR' || l.action === 'UPDATE_EVALUATION_RULE')
  );
  if (indUpdateLogs.length > 0) {
    definitionChangeWarnings.push(
      `ตัวชี้วัดนี้มีการแก้ไขนิยาม สูตรคำนวณ หรือเกณฑ์การประเมินจำนวน ${indUpdateLogs.length} ครั้งในประวัติระบบ โปรดพิจารณาบริบทก่อนเปรียบเทียบข้ามปี`
    );
  }

  return {
    indicator,
    level: params.level,
    entityLabel,
    points,
    definitionChangeWarnings,
  };
}

// ==================== 6. getCurriculumComparison (SECTION 7) ====================

export function getCurriculumComparison(
  dataset: AnalyticsDataset,
  params: {
    academicYearId: string;
    curriculumIds: string[];
    indicatorId: string;
    trendYearIds?: string[];
    reportingPeriodId?: string;
    heatmapIndicatorIds?: string[];
  }
): CurriculumComparisonResult {
  const yearId = resolveDefaultYearId(dataset, params.academicYearId);
  const yearDoc = dataset.academicYears.find((y) => y.academicYearId === yearId);
  const yearBE = yearDoc?.year ?? Number(yearId || 0);

  const indicator =
    dataset.indicators.find((i) => i.indicatorId === params.indicatorId) ?? null;

  const sortedYears = [...dataset.academicYears].sort((a, b) => a.year - b.year);
  const selectedTrendYears =
    params.trendYearIds && params.trendYearIds.length > 0
      ? sortedYears.filter((y) => params.trendYearIds!.includes(y.academicYearId))
      : sortedYears.slice(-5);

  const reportingPeriodId = params.reportingPeriodId ?? 'ALL';

  const facultyMap = new Map(
    dataset.facultyYearRecords
      .filter((f) => f.academicYearId === yearId)
      .map((f) => [f.facultyId, f])
  );

  // Compatibility verification (Section 7.4)
  if (!indicator) {
    return {
      indicator: null,
      academicYearId: yearId,
      academicYearBE: yearBE,
      compatibilityPassed: false,
      compatibilityMessageTh: 'กรุณาเลือกตัวชี้วัดระดับหลักสูตรที่ต้องการเปรียบเทียบ',
      entries: [],
      trendYears: selectedTrendYears.map((y) => y.year),
      heatmapIndicators: [],
      heatmapRows: [],
    };
  }

  if (!indicator.applicableLevels.includes('CURRICULUM')) {
    return {
      indicator,
      academicYearId: yearId,
      academicYearBE: yearBE,
      compatibilityPassed: false,
      compatibilityMessageTh: `ตัวชี้วัด "${indicator.indicatorCode}" ไม่ได้เปิดใช้งานสำหรับระดับหลักสูตร (CURRICULUM) จึงไม่สามารถใช้เปรียบเทียบหลักสูตรได้`,
      entries: [],
      trendYears: selectedTrendYears.map((y) => y.year),
      heatmapIndicators: [],
      heatmapRows: [],
    };
  }

  const reqMap = buildRequirementMap(dataset);
  const evByRecordMap = buildActiveEvidenceByRecordMap(dataset);

  const unitSet = new Set<string>([indicator.unit]);
  const entries: CurriculumComparisonEntry[] = [];

  for (const curriculumId of params.curriculumIds) {
    const curRec =
      dataset.curriculumYearRecords.find(
        (c) => c.academicYearId === yearId && c.curriculumId === curriculumId
      ) ??
      dataset.curriculumYearRecords.find((c) => c.curriculumId === curriculumId);

    if (!curRec) continue;

    const facRec = facultyMap.get(curRec.facultyId);

    // Own target strictly for this curriculum
    const target =
      dataset.targets.find(
        (t) =>
          t.academicYearId === yearId &&
          t.status === 'active' &&
          t.level === 'CURRICULUM' &&
          t.curriculumId === curriculumId &&
          t.indicatorId === indicator.indicatorId
      ) ?? null;

    const perfCandidates = dataset.performanceRecords.filter(
      (r) =>
        r.academicYearId === yearId &&
        r.level === 'CURRICULUM' &&
        r.curriculumId === curriculumId &&
        r.indicatorId === indicator.indicatorId
    );
    const record = selectPreferredPerformanceRecord(
      perfCandidates,
      reportingPeriodId
    );

    if (record?.unitName) unitSet.add(record.unitName);
    if (target?.unitName) unitSet.add(target.unitName);

    const unitName = record?.unitName || target?.unitName || indicator.unit;

    const evaluationStatus: AnalyticsStatusKey =
      evaluatePerformanceAgainstSameScopeTarget({
        indicator,
        level: 'CURRICULUM',
        actualValue: record?.actualValue ?? null,
        sameScopeTarget: target,
      });

    const gap = computePerformanceGap({
      actualValue: record?.actualValue ?? null,
      targetValue: target?.targetValue ?? null,
      direction: indicator.direction,
      dataType: indicator.dataType,
      unitName,
    });

    const linkedDocs = record ? evByRecordMap.get(record.recordId) ?? [] : [];
    const evComp = evaluateEvidenceCompleteness({
      linkedDocs,
      requirementPolicy: reqMap.get(indicator.indicatorId) ?? 'OPTIONAL',
    });

    // Multi-year trend per curriculum
    const yearlyTrend = selectedTrendYears.map((y) => {
      const yTarget =
        dataset.targets.find(
          (t) =>
            t.academicYearId === y.academicYearId &&
            t.status === 'active' &&
            t.level === 'CURRICULUM' &&
            t.curriculumId === curriculumId &&
            t.indicatorId === indicator.indicatorId
        ) ?? null;
      const yCandidates = dataset.performanceRecords.filter(
        (r) =>
          r.academicYearId === y.academicYearId &&
          r.level === 'CURRICULUM' &&
          r.curriculumId === curriculumId &&
          r.indicatorId === indicator.indicatorId
      );
      const yRecord = selectPreferredPerformanceRecord(
        yCandidates,
        reportingPeriodId
      );
      const yUnit = yRecord?.unitName || yTarget?.unitName || indicator.unit;
      const yStatus: AnalyticsStatusKey =
        evaluatePerformanceAgainstSameScopeTarget({
          indicator,
          level: 'CURRICULUM',
          actualValue: yRecord?.actualValue ?? null,
          sameScopeTarget: yTarget,
        });

      return {
        academicYearId: y.academicYearId,
        academicYearBE: y.year,
        actualNumeric: yRecord ? extractNumericValue(yRecord.actualValue) : null,
        targetNumeric: yTarget ? extractNumericValue(yTarget.targetValue) : null,
        actualDisplay: yRecord
          ? formatTargetValueDisplay(yRecord.actualValue, indicator.dataType, yUnit)
          : 'ไม่มีข้อมูล',
        evaluationStatus: yStatus,
      };
    });

    entries.push({
      curriculumId: curRec.curriculumId,
      curriculumCode: curRec.curriculumCode,
      curriculumName: curRec.curriculumNameTH,
      facultyId: curRec.facultyId,
      facultyCode: facRec?.facultyCode ?? curRec.facultyId,
      facultyName: facRec?.facultyNameTH ?? curRec.facultyId,
      degreeLevel: curRec.degreeLevel,
      targetNumeric: target ? extractNumericValue(target.targetValue) : null,
      actualNumeric: record ? extractNumericValue(record.actualValue) : null,
      targetDisplay: target
        ? formatTargetValueDisplay(target.targetValue, indicator.dataType, unitName)
        : 'ยังไม่กำหนดเป้าหมาย',
      actualDisplay: record
        ? formatTargetValueDisplay(record.actualValue, indicator.dataType, unitName)
        : 'ไม่มีข้อมูล',
      evaluationStatus,
      gap,
      evidenceCompleteness: evComp.status,
      linkedEvidenceCount: linkedDocs.length,
      hasActual: Boolean(record),
      hasTarget: Boolean(target),
      yearlyTrend,
    });
  }

  // Heatmap matrix across up to 8 active curriculum indicators
  const activeCurIndicators = dataset.indicators
    .filter(
      (i) => i.status === 'active' && i.applicableLevels.includes('CURRICULUM')
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const heatmapIndicators =
    params.heatmapIndicatorIds && params.heatmapIndicatorIds.length > 0
      ? activeCurIndicators.filter((i) =>
          params.heatmapIndicatorIds!.includes(i.indicatorId)
        )
      : activeCurIndicators.slice(0, 8);

  const heatmapRows: HeatmapMatrixRow[] = entries.map((entry) => ({
    curriculumId: entry.curriculumId,
    curriculumCode: entry.curriculumCode,
    curriculumName: entry.curriculumName,
    facultyName: entry.facultyName,
    cells: heatmapIndicators.map((ind) => {
      const t =
        dataset.targets.find(
          (x) =>
            x.academicYearId === yearId &&
            x.status === 'active' &&
            x.level === 'CURRICULUM' &&
            x.curriculumId === entry.curriculumId &&
            x.indicatorId === ind.indicatorId
        ) ?? null;
      const rCandidates = dataset.performanceRecords.filter(
        (x) =>
          x.academicYearId === yearId &&
          x.level === 'CURRICULUM' &&
          x.curriculumId === entry.curriculumId &&
          x.indicatorId === ind.indicatorId
      );
      const r = selectPreferredPerformanceRecord(rCandidates, reportingPeriodId);
      const unit = r?.unitName || t?.unitName || ind.unit;
      const status: AnalyticsStatusKey =
        evaluatePerformanceAgainstSameScopeTarget({
          indicator: ind,
          level: 'CURRICULUM',
          actualValue: r?.actualValue ?? null,
          sameScopeTarget: t,
        });

      return {
        indicatorId: ind.indicatorId,
        indicatorCode: ind.indicatorCode,
        indicatorName: ind.indicatorName,
        unitName: unit,
        actualDisplay: r
          ? formatTargetValueDisplay(r.actualValue, ind.dataType, unit)
          : 'ไม่มีข้อมูล',
        targetDisplay: t
          ? formatTargetValueDisplay(t.targetValue, ind.dataType, unit)
          : 'ยังไม่กำหนด',
        evaluationStatus: status,
      };
    }),
  }));

  const compatibilityPassed = unitSet.size <= 1;
  const compatibilityMessageTh = compatibilityPassed
    ? `ผ่านการตรวจสอบความเข้ากันได้: ตัวชี้วัดเดียวกัน (${indicator.indicatorCode}) · หน่วยนับ "${indicator.unit}" · ประเภทข้อมูล ${indicator.dataType} · แยกค่าเป้าหมายและผลจริงของแต่ละหลักสูตรอิสระ`
    : `คำเตือนความเข้ากันได้: พบหน่วยนับไม่ตรงกันในข้อมูลที่บันทึก (${Array.from(unitSet).join(', ')}) กรุณาตรวจสอบหน่วยนับก่อนเปรียบเทียบ`;

  return {
    indicator,
    academicYearId: yearId,
    academicYearBE: yearBE,
    compatibilityPassed,
    compatibilityMessageTh,
    entries,
    trendYears: selectedTrendYears.map((y) => y.year),
    heatmapIndicators,
    heatmapRows,
  };
}

// ==================== 7. getPublicationAnalytics (SECTION 8) ====================

export function getPublicationAnalytics(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState
): PublicationAnalyticsResult {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const activeCategories = dataset.publicationCategories
    .filter((c) => c.status === 'active')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const matchesScope = (pub: {
    facultyIds: string[];
    curriculumIds: string[];
  }) => {
    if (
      filters.facultyIds.length > 0 &&
      !pub.facultyIds.some((fid) => filters.facultyIds.includes(fid))
    ) {
      return false;
    }
    if (
      filters.curriculumIds.length > 0 &&
      !pub.curriculumIds.some((cid) => filters.curriculumIds.includes(cid))
    ) {
      return false;
    }
    return true;
  };

  // Deduplicate strictly by publicationId within active records
  const yearPubMap = new Map<string, (typeof dataset.publications)[number]>();
  for (const p of dataset.publications) {
    if (p.academicYearId !== yearId || p.status !== 'active') continue;
    if (!matchesScope(p)) continue;
    yearPubMap.set(p.publicationId, p);
  }
  const filteredPublications = Array.from(yearPubMap.values());

  const multiFacultyCoAuthoredCount = filteredPublications.filter(
    (p) => p.facultyIds.length > 1
  ).length;
  const multiCurriculumCoAuthoredCount = filteredPublications.filter(
    (p) => p.curriculumIds.length > 1
  ).length;

  // By Category (Dynamic)
  const byCategory: PublicationCategoryBreakdown[] = activeCategories.map(
    (cat) => ({
      categoryId: cat.categoryId,
      categoryCode: cat.categoryCode,
      categoryName: cat.categoryName,
      categoryNameEn: cat.categoryNameEn,
      distinctCount: filteredPublications.filter(
        (p) => p.categoryId === cat.categoryId
      ).length,
    })
  );

  // Trend by Year
  const sortedYears = [...dataset.academicYears].sort((a, b) => a.year - b.year);
  const trendYears =
    filters.trendYearIds.length > 0
      ? sortedYears.filter((y) => filters.trendYearIds.includes(y.academicYearId))
      : sortedYears.slice(-5);

  const trendByYear: PublicationTrendPoint[] = trendYears.map((y) => {
    const distinctInYear = new Map<string, (typeof dataset.publications)[number]>();
    for (const p of dataset.publications) {
      if (p.academicYearId !== y.academicYearId || p.status !== 'active') continue;
      if (!matchesScope(p)) continue;
      distinctInYear.set(p.publicationId, p);
    }
    const pubs = Array.from(distinctInYear.values());
    const byCat: Record<string, number> = {};
    for (const cat of activeCategories) {
      byCat[cat.categoryId] = pubs.filter(
        (p) => p.categoryId === cat.categoryId
      ).length;
    }
    return {
      academicYearId: y.academicYearId,
      academicYearBE: y.year,
      totalDistinct: pubs.length,
      byCategory: byCat,
    };
  });

  // By Faculty (each faculty counts distinct publicationIds where facultyIds includes facultyId)
  const faculties = dataset.facultyYearRecords.filter(
    (f) =>
      f.academicYearId === yearId &&
      f.isActive &&
      (filters.facultyIds.length === 0 || filters.facultyIds.includes(f.facultyId))
  );

  const byFaculty: PublicationFacultyBreakdown[] = faculties.map((fac) => {
    const facPubs = filteredPublications.filter((p) =>
      p.facultyIds.includes(fac.facultyId)
    );
    const byCat: Record<string, number> = {};
    for (const cat of activeCategories) {
      byCat[cat.categoryId] = facPubs.filter(
        (p) => p.categoryId === cat.categoryId
      ).length;
    }
    return {
      facultyId: fac.facultyId,
      facultyCode: fac.facultyCode,
      facultyName: fac.facultyNameTH,
      distinctCount: facPubs.length,
      coAuthoredCount: facPubs.filter((p) => p.facultyIds.length > 1).length,
      byCategory: byCat,
    };
  });

  // By Curriculum (shows Faculty Name clearly + category breakdown)
  const facNameMap = new Map(
    dataset.facultyYearRecords
      .filter((f) => f.academicYearId === yearId)
      .map((f) => [f.facultyId, f.facultyNameTH])
  );
  const curricula = dataset.curriculumYearRecords.filter(
    (c) =>
      c.academicYearId === yearId &&
      c.isActive &&
      (filters.facultyIds.length === 0 || filters.facultyIds.includes(c.facultyId)) &&
      (filters.curriculumIds.length === 0 ||
        filters.curriculumIds.includes(c.curriculumId))
  );

  const byCurriculum: PublicationCurriculumBreakdown[] = curricula.map((cur) => {
    const curPubs = filteredPublications.filter((p) =>
      p.curriculumIds.includes(cur.curriculumId)
    );
    const byCat: Record<string, number> = {};
    for (const cat of activeCategories) {
      byCat[cat.categoryId] = curPubs.filter(
        (p) => p.categoryId === cat.categoryId
      ).length;
    }
    return {
      curriculumId: cur.curriculumId,
      curriculumCode: cur.curriculumCode,
      curriculumName: cur.curriculumNameTH,
      facultyId: cur.facultyId,
      facultyName: facNameMap.get(cur.facultyId) ?? cur.facultyId,
      distinctCount: curPubs.length,
      coAuthoredCount: curPubs.filter((p) => p.curriculumIds.length > 1).length,
      byCategory: byCat,
    };
  });

  return {
    academicYearId: yearId,
    deduplicationRuleTh:
      'กติกาการนับ (Distinct Work Deduplication): ผลงานที่มีผู้แต่งร่วมข้ามคณะหรือข้ามหลักสูตรจะถูกนับ 1 ผลงานต่อรหัสผลงาน (publicationId) ในยอดรวมระดับมหาวิทยาลัยและระดับคณะ เพื่อป้องกันการนับซ้ำ ส่วนตารางรายคณะ/รายหลักสูตรแสดงจำนวนผลงานที่มีส่วนร่วมพร้อมระบุจำนวนผลงานร่วม (Co-authored)',
    totalDistinctPublications: filteredPublications.length,
    multiFacultyCoAuthoredCount,
    multiCurriculumCoAuthoredCount,
    activeCategories,
    byCategory,
    trendByYear,
    byFaculty,
    byCurriculum,
    filteredPublications,
  };
}

// ==================== 8. getEvidenceAnalytics (SECTION 9) ====================

export function getEvidenceAnalytics(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState,
  levelFilter: IndicatorOrgLevel | 'ALL' = 'ALL'
): EvidenceAnalyticsResult {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const reqMap = buildRequirementMap(dataset);

  const yearDocsAll = dataset.evidenceDocuments.filter((doc) => {
    if (doc.academicYearId !== yearId) return false;
    if (levelFilter !== 'ALL' && doc.level !== levelFilter) return false;
    if (
      filters.facultyIds.length > 0 &&
      (!doc.facultyId || !filters.facultyIds.includes(doc.facultyId))
    ) {
      return false;
    }
    if (
      filters.curriculumIds.length > 0 &&
      (!doc.curriculumId || !filters.curriculumIds.includes(doc.curriculumId))
    ) {
      return false;
    }
    return true;
  });

  const inactiveExcludedCount = yearDocsAll.filter(
    (d) => d.status === 'Inactive'
  ).length;
  const activeDocs = yearDocsAll.filter((d) => d.status !== 'Inactive');

  const activeDocIdSet = new Set(activeDocs.map((d) => d.evidenceId));
  const activePerfLinks = dataset.evidencePerformanceLinks.filter(
    (l) => l.status === 'active' && activeDocIdSet.has(l.evidenceId)
  );
  const activeIndLinks = dataset.evidenceIndicatorLinks.filter(
    (l) => l.status === 'active' && activeDocIdSet.has(l.evidenceId)
  );

  const linkedEvidenceIdSet = new Set<string>([
    ...activePerfLinks.map((l) => l.evidenceId),
    ...activeIndLinks.map((l) => l.evidenceId),
  ]);

  const unlinkedActiveDocumentsCount = activeDocs.filter(
    (d) => !linkedEvidenceIdSet.has(d.evidenceId)
  ).length;

  // Performance records scoped by filters
  const scopedPerfRecords = dataset.performanceRecords.filter((r) => {
    if (r.academicYearId !== yearId) return false;
    if (levelFilter !== 'ALL' && r.level !== levelFilter) return false;
    if (
      filters.facultyIds.length > 0 &&
      (!r.facultyId || !filters.facultyIds.includes(r.facultyId))
    ) {
      return false;
    }
    if (
      filters.curriculumIds.length > 0 &&
      (!r.curriculumId || !filters.curriculumIds.includes(r.curriculumId))
    ) {
      return false;
    }
    if (filters.indicatorId !== 'ALL' && r.indicatorId !== filters.indicatorId) {
      return false;
    }
    if (
      filters.reportingPeriodId !== 'ALL' &&
      (filters.reportingPeriodId === 'ANNUAL'
        ? r.reportingPeriodId !== null
        : r.reportingPeriodId !== filters.reportingPeriodId)
    ) {
      return false;
    }
    return true;
  });

  const evByRecordMap = buildActiveEvidenceByRecordMap(dataset);
  let performanceRecordsWithEvidence = 0;
  let performanceRecordsWithVerifiedEvidence = 0;
  let performanceRecordsMissingRequiredEvidence = 0;

  for (const r of scopedPerfRecords) {
    const docs = evByRecordMap.get(r.recordId) ?? [];
    const policy = reqMap.get(r.indicatorId) ?? 'OPTIONAL';
    if (docs.length > 0) {
      performanceRecordsWithEvidence += 1;
      if (docs.some((d) => d.status === 'Verified' || d.status === 'Archived')) {
        performanceRecordsWithVerifiedEvidence += 1;
      }
    } else if (policy === 'REQUIRED') {
      performanceRecordsMissingRequiredEvidence += 1;
    }
  }

  // Per-indicator evidence summary
  const byIndicator: EvidenceIndicatorSummaryRow[] = [];
  const activeIndicators = dataset.indicators
    .filter(
      (i) => i.status === 'active' && matchesIndicatorFilters(i, filters)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  for (const ind of activeIndicators) {
    const policy = reqMap.get(ind.indicatorId) ?? 'OPTIONAL';
    for (const level of ind.applicableLevels) {
      const levelRecords = scopedPerfRecords.filter(
        (r) => r.indicatorId === ind.indicatorId && r.level === level
      );
      let withEv = 0;
      let withVerified = 0;
      let missingReq = 0;
      const distinctLinkedDocs = new Set<string>();

      for (const rec of levelRecords) {
        const docs = evByRecordMap.get(rec.recordId) ?? [];
        for (const d of docs) distinctLinkedDocs.add(d.evidenceId);
        if (docs.length > 0) {
          withEv += 1;
          if (docs.some((d) => d.status === 'Verified' || d.status === 'Archived')) {
            withVerified += 1;
          }
        } else if (policy === 'REQUIRED') {
          missingReq += 1;
        }
      }

      // Also count direct active indicator links at same level
      for (const link of activeIndLinks) {
        if (link.indicatorId === ind.indicatorId && link.level === level) {
          distinctLinkedDocs.add(link.evidenceId);
        }
      }

      if (levelRecords.length === 0 && distinctLinkedDocs.size === 0) continue;

      byIndicator.push({
        indicatorId: ind.indicatorId,
        indicatorCode: ind.indicatorCode,
        indicatorName: ind.indicatorName,
        level,
        requirementPolicy: policy,
        totalPerformanceRecords: levelRecords.length,
        recordsWithEvidence: withEv,
        recordsWithVerifiedEvidence: withVerified,
        recordsMissingRequiredEvidence: missingReq,
        linkedActiveDocsCount: distinctLinkedDocs.size,
      });
    }
  }

  return {
    academicYearId: yearId,
    totalActiveDocuments: activeDocs.length,
    verifiedCount: activeDocs.filter((d) => d.status === 'Verified').length,
    submittedCount: activeDocs.filter((d) => d.status === 'Submitted').length,
    returnedCount: activeDocs.filter((d) => d.status === 'Returned').length,
    draftCount: activeDocs.filter((d) => d.status === 'Draft').length,
    archivedCount: activeDocs.filter((d) => d.status === 'Archived').length,
    inactiveExcludedCount,
    unlinkedActiveDocumentsCount,
    totalPerformanceRecords: scopedPerfRecords.length,
    performanceRecordsWithEvidence,
    performanceRecordsWithVerifiedEvidence,
    performanceRecordsMissingRequiredEvidence,
    byIndicator,
    filteredDocuments: activeDocs,
  };
}

// ==================== 9. getDataCompleteness (SECTION 10) ====================

export function getDataCompleteness(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState,
  allowedLevels: IndicatorOrgLevel[]
): DataCompletenessResult {
  const yearId = resolveDefaultYearId(dataset, filters.academicYearId);
  const levelLabels: Record<IndicatorOrgLevel, string> = {
    UNIVERSITY: 'ระดับมหาวิทยาลัย (University)',
    FACULTY: 'ระดับคณะ (Faculty)',
    CURRICULUM: 'ระดับหลักสูตร (Curriculum)',
  };

  const byLevel: LevelCompletenessRow[] = [];
  let totalSlots = 0;
  let totalActual = 0;
  let totalTarget = 0;

  for (const level of allowedLevels) {
    const summary = getPerformanceSummary(dataset, {
      academicYearId: yearId,
      level,
      filters: {
        ...filters,
        performanceStatus: 'ALL',
        evidenceStatus: 'ALL',
      },
    });

    const slots = summary.rows.length;
    const withTarget = summary.rows.filter((r) => r.target !== null).length;
    const withActual = summary.rows.filter(
      (r) => r.performanceRecord !== null
    ).length;
    const requiredRows = summary.rows.filter(
      (r) => r.evidenceRequirement === 'REQUIRED'
    );
    const withRequiredEvidence = requiredRows.filter(
      (r) => r.linkedEvidenceDocs.length > 0
    ).length;
    const missingRequiredEvidence = requiredRows.length - withRequiredEvidence;

    totalSlots += slots;
    totalActual += withActual;
    totalTarget += withTarget;

    byLevel.push({
      level,
      levelLabelTh: levelLabels[level],
      totalApplicableSlots: slots,
      withTarget,
      missingTarget: slots - withTarget,
      withActual,
      missingActual: slots - withActual,
      withRequiredEvidence,
      missingRequiredEvidence,
      actualCompletenessPct:
        slots > 0 ? Number(((withActual / slots) * 100).toFixed(1)) : null,
      targetCompletenessPct:
        slots > 0 ? Number(((withTarget / slots) * 100).toFixed(1)) : null,
    });
  }

  return {
    academicYearId: yearId,
    byLevel,
    overallActualCompletenessPct:
      totalSlots > 0
        ? Number(((totalActual / totalSlots) * 100).toFixed(1))
        : null,
    overallTargetCompletenessPct:
      totalSlots > 0
        ? Number(((totalTarget / totalSlots) * 100).toFixed(1))
        : null,
  };
}

// ==================== 10. RBAC-SCOPED EXCEL EXPORT ====================

export function exportAnalyticsRowsToExcel(
  rows: Array<Record<string, string | number>>,
  fileName: string,
  sheetName = 'AnalyticsReport'
): void {
  const safeSheet = sheetName.slice(0, 31).replace(/[\\/?*[\]]/g, '_');
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheet || 'Report');
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
