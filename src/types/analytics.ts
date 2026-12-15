import type { Timestamp } from 'firebase/firestore';
import type { NavigationSectionId } from './curriculum';
import type {
  EvidenceCategoryDoc,
  EvidenceCompletenessStatus,
  EvidenceDocumentDoc,
  EvidenceIndicatorLinkDoc,
  EvidenceIndicatorRequirementDoc,
  EvidencePerformanceLinkDoc,
  EvidenceRequirementPolicy,
  EvidenceSystemConfigDoc,
} from './evidence';
import type {
  EntityStatus,
  EvaluationDirection,
  IndicatorCategoryDoc,
  IndicatorChangeLogDoc,
  IndicatorDoc,
  IndicatorOrgLevel,
  IndicatorTargetDoc,
  TargetValueType,
} from './indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from './masterData';
import type {
  PerformanceEvaluationStatus,
  PerformanceRecordDoc,
  PerformanceReportingPeriodDoc,
} from './performance';

// ==================== PUBLICATION MASTER & RECORDS (SECTION 8) ====================

export interface PublicationCategoryDoc {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  categoryNameEn: string;
  description: string;
  sortOrder: number;
  status: EntityStatus;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface AcademicPublicationDoc {
  publicationId: string;
  /** Normalized canonical key (DOI or normalized title+year) preventing duplicate works */
  canonicalKey: string;
  title: string;
  categoryId: string;
  academicYearId: string;
  academicYearBE: number;
  /** Supports multi-faculty co-authorship without double-counting university total */
  facultyIds: string[];
  /** Supports multi-curriculum co-authorship without double-counting faculty/university total */
  curriculumIds: string[];
  authors: string;
  venue: string;
  doiOrReference: string;
  status: EntityStatus;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
}

/**
 * 12 standard academic publication categories used ONLY for one-click Admin seeding
 * into Firestore collection `publication_categories`. Never used as a hardcoded UI list.
 */
export const SEED_PUBLICATION_CATEGORIES: Array<{
  categoryCode: string;
  categoryName: string;
  categoryNameEn: string;
  description: string;
  sortOrder: number;
}> = [
  {
    categoryCode: 'PUB-INTL-JRN',
    categoryName: 'บทความวารสารระดับนานาชาติ',
    categoryNameEn: 'International Journal',
    description: 'บทความวิจัยหรือบทความวิชาการที่ตีพิมพ์ในวารสารระดับนานาชาติ (เช่น Scopus, Web of Science)',
    sortOrder: 1,
  },
  {
    categoryCode: 'PUB-NATL-JRN',
    categoryName: 'บทความวารสารระดับชาติ',
    categoryNameEn: 'National Journal',
    description: 'บทความวิจัยหรือบทความวิชาการที่ตีพิมพ์ในวารสารระดับชาติ (เช่น TCI กลุ่ม 1, กลุ่ม 2)',
    sortOrder: 2,
  },
  {
    categoryCode: 'PUB-INTL-CNF',
    categoryName: 'บทความประชุมวิชาการระดับนานาชาติ',
    categoryNameEn: 'International Conference',
    description: 'บทความวิจัยที่นำเสนอและตีพิมพ์ในรายงานสืบเนื่องจากการประชุมวิชาการระดับนานาชาติ (Proceedings)',
    sortOrder: 3,
  },
  {
    categoryCode: 'PUB-NATL-CNF',
    categoryName: 'บทความประชุมวิชาการระดับชาติ',
    categoryNameEn: 'National Conference',
    description: 'บทความวิจัยที่นำเสนอและตีพิมพ์ในรายงานสืบเนื่องจากการประชุมวิชาการระดับชาติ',
    sortOrder: 4,
  },
  {
    categoryCode: 'PUB-BOOK',
    categoryName: 'หนังสือวิชาการ',
    categoryNameEn: 'Book',
    description: 'หนังสือวิชาการหรือบทในหนังสือ (Book Chapter) ที่มี ISBN และผ่านการพิจารณาจากผู้ทรงคุณวุฒิ',
    sortOrder: 5,
  },
  {
    categoryCode: 'PUB-TEXTBOOK',
    categoryName: 'ตำรา',
    categoryNameEn: 'Textbook',
    description: 'ตำราประกอบการเรียนการสอนในระดับอุดมศึกษาที่ผ่านการตรวจสอบคุณภาพทางวิชาการ',
    sortOrder: 6,
  },
  {
    categoryCode: 'PUB-ARTICLE',
    categoryName: 'บทความวิชาการ',
    categoryNameEn: 'Academic Article',
    description: 'บทความวิเคราะห์ สังเคราะห์องค์ความรู้ หรือบทความปริทัศน์ทางวิชาการ',
    sortOrder: 7,
  },
  {
    categoryCode: 'PUB-REPORT',
    categoryName: 'รายงานการวิจัยฉบับสมบูรณ์',
    categoryNameEn: 'Research Report',
    description: 'รายงานการวิจัยฉบับสมบูรณ์ที่ได้รับทุนสนับสนุนจากภายในหรือภายนอกมหาวิทยาลัย',
    sortOrder: 8,
  },
  {
    categoryCode: 'PUB-IP',
    categoryName: 'ทรัพย์สินทางปัญญา',
    categoryNameEn: 'Intellectual Property',
    description: 'ลิขสิทธิ์ อนุสิทธิบัตร เครื่องหมายการค้า หรือการขึ้นทะเบียนทรัพย์สินทางปัญญาอื่น ๆ',
    sortOrder: 9,
  },
  {
    categoryCode: 'PUB-PATENT',
    categoryName: 'สิทธิบัตร',
    categoryNameEn: 'Patent',
    description: 'สิทธิบัตรการประดิษฐ์หรือสิทธิบัตรการออกแบบผลิตภัณฑ์ที่ยื่นจดหรือได้รับอนุมัติ',
    sortOrder: 10,
  },
  {
    categoryCode: 'PUB-INNOV',
    categoryName: 'นวัตกรรมและงานสร้างสรรค์',
    categoryNameEn: 'Innovation',
    description: 'ต้นแบบนวัตกรรม ซอฟต์แวร์ สิ่งประดิษฐ์ หรืองานสร้างสรรค์ที่นำไปใช้ประโยชน์ได้จริง',
    sortOrder: 11,
  },
  {
    categoryCode: 'PUB-OTHER',
    categoryName: 'ผลงานทางวิชาการอื่น ๆ',
    categoryNameEn: 'Other Academic Works',
    description: 'ผลงานวิชาการรับใช้สังคม เอกสารคำสอน หรือผลงานทางวิชาการประเภทอื่นตามเกณฑ์สถาบัน',
    sortOrder: 12,
  },
];

// ==================== GLOBAL FILTER & DRILL-DOWN TYPES ====================

export type AnalyticsStatusKey = PerformanceEvaluationStatus;

export interface AnalyticsFilterState {
  academicYearId: string;
  /** Selected years for multi-year trend charts (sorted ascending BE) */
  trendYearIds: string[];
  /** Multi-select faculty IDs; empty = all permitted faculties */
  facultyIds: string[];
  /** Multi-select curriculum IDs across faculties; empty = all permitted curricula */
  curriculumIds: string[];
  /** 'ALL' or indicator.categoryId / indicator.category */
  indicatorCategory: string;
  /** 'ALL' or specific indicatorId */
  indicatorId: string;
  /** 'ALL' or specific PerformanceEvaluationStatus */
  performanceStatus: 'ALL' | AnalyticsStatusKey;
  /** 'ALL' or specific EvidenceCompletenessStatus */
  evidenceStatus: 'ALL' | EvidenceCompletenessStatus;
  /** 'ALL', 'ANNUAL', or specific reportingPeriodId */
  reportingPeriodId: string;
}

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilterState = {
  academicYearId: '',
  trendYearIds: [],
  facultyIds: [],
  curriculumIds: [],
  indicatorCategory: 'ALL',
  indicatorId: 'ALL',
  performanceStatus: 'ALL',
  evidenceStatus: 'ALL',
  reportingPeriodId: 'ALL',
};

export interface DrilldownEntry {
  section: NavigationSectionId;
  academicYearId?: string;
  facultyId?: string;
  curriculumId?: string;
  indicatorId?: string;
  evidenceId?: string;
  labelTh: string;
}

// ==================== SHARED ANALYTICS DATASET ====================

export interface AnalyticsDataset {
  loadedAt: number;
  academicYears: AcademicYearDoc[];
  indicators: IndicatorDoc[];
  indicatorCategories: IndicatorCategoryDoc[];
  indicatorChangeLogs: IndicatorChangeLogDoc[];
  facultyYearRecords: FacultyYearRecordDoc[];
  curriculumYearRecords: CurriculumYearRecordDoc[];
  targets: IndicatorTargetDoc[];
  performanceRecords: PerformanceRecordDoc[];
  reportingPeriods: PerformanceReportingPeriodDoc[];
  evidenceCategories: EvidenceCategoryDoc[];
  evidenceDocuments: EvidenceDocumentDoc[];
  evidenceIndicatorLinks: EvidenceIndicatorLinkDoc[];
  evidencePerformanceLinks: EvidencePerformanceLinkDoc[];
  evidenceRequirements: EvidenceIndicatorRequirementDoc[];
  evidenceSystemConfig: EvidenceSystemConfigDoc;
  publicationCategories: PublicationCategoryDoc[];
  publications: AcademicPublicationDoc[];
}

// ==================== ANALYTICS SERVICE OUTPUT MODELS ====================

export interface PerformanceGapInfo {
  /** Signed gap aligned so >= 0 is favorable for HIGHER/LOWER; 0 is favorable for EXACT_MATCH */
  gapNumber: number | null;
  /** Formatted string including sign and unit, or 'ไม่มีข้อมูล' */
  displayText: string;
  /** Human-readable Thai interpretation without conflating different units */
  explanationTh: string;
  isFavorable: boolean | null;
  unitName: string;
  direction: EvaluationDirection;
}

export interface PerformanceSummaryRow {
  rowKey: string;
  academicYearId: string;
  academicYearBE: number;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  facultyCode: string;
  facultyName: string;
  curriculumId: string | null;
  curriculumCode: string;
  curriculumName: string;
  indicator: IndicatorDoc;
  target: IndicatorTargetDoc | null;
  performanceRecord: PerformanceRecordDoc | null;
  targetNumeric: number | null;
  actualNumeric: number | null;
  targetDisplay: string;
  actualDisplay: string;
  unitName: string;
  evaluationStatus: AnalyticsStatusKey;
  gap: PerformanceGapInfo;
  evidenceRequirement: EvidenceRequirementPolicy;
  evidenceCompleteness: EvidenceCompletenessStatus;
  linkedEvidenceDocs: EvidenceDocumentDoc[];
  verifiedEvidenceCount: number;
  pendingEvidenceCount: number;
  hasData: boolean;
}

export interface PerformanceSummaryCounts {
  totalApplicable: number;
  recordedActualCount: number;
  targetSetCount: number;
  evaluableCount: number;
  achievedCount: number;
  notAchievedCount: number;
  pendingCount: number;
  targetNotSetCount: number;
  notApplicableCount: number;
  /** Achieved / (Achieved + Not Achieved) * 100 — null if evaluableCount === 0 */
  achievementRatePct: number | null;
  /** RecordedActual / TotalApplicable * 100 — null if totalApplicable === 0 */
  completenessRatePct: number | null;
}

export interface PerformanceSummaryResult {
  counts: PerformanceSummaryCounts;
  rows: PerformanceSummaryRow[];
}

export interface FacultyIndicatorComparisonRow {
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  curriculumCount: number;
  targetNumeric: number | null;
  actualNumeric: number | null;
  targetDisplay: string;
  actualDisplay: string;
  evaluationStatus: AnalyticsStatusKey;
  gap: PerformanceGapInfo;
  achievedIndicatorsCount: number;
  notAchievedIndicatorsCount: number;
  pendingIndicatorsCount: number;
  targetNotSetIndicatorsCount: number;
  evidenceCount: number;
}

export interface UniversityDashboardData {
  academicYearId: string;
  academicYearBE: number;
  yearStatus: AcademicYearDoc['status'] | null;
  totalFaculties: number;
  totalCurricula: number;
  activeUniversityIndicatorsCount: number;
  summary: PerformanceSummaryResult;
  facultyOverviewRows: FacultyIndicatorComparisonRow[];
  selectedComparisonIndicator: IndicatorDoc | null;
  totalActiveEvidenceDocs: number;
  verifiedEvidenceDocs: number;
  totalDistinctPublications: number;
}

export interface CurriculumInFacultyRow {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  degreeLevel: string;
  programType: string;
  facultyId: string;
  facultyName: string;
  totalApplicableIndicators: number;
  recordedActualCount: number;
  achievedCount: number;
  notAchievedCount: number;
  pendingCount: number;
  targetNotSetCount: number;
  evidenceCount: number;
  verifiedEvidenceCount: number;
  selectedIndicatorActualDisplay: string;
  selectedIndicatorTargetDisplay: string;
  selectedIndicatorStatus: AnalyticsStatusKey | null;
  selectedIndicatorActualNumeric: number | null;
  selectedIndicatorTargetNumeric: number | null;
}

export interface FacultyDashboardData {
  academicYearId: string;
  academicYearBE: number;
  yearStatus: AcademicYearDoc['status'] | null;
  faculty: FacultyYearRecordDoc | null;
  curriculaCount: number;
  summary: PerformanceSummaryResult;
  curriculumRows: CurriculumInFacultyRow[];
  selectedCurriculumIndicator: IndicatorDoc | null;
  totalFacultyEvidenceDocs: number;
  verifiedFacultyEvidenceDocs: number;
  distinctFacultyPublications: number;
}

export interface CurriculumDashboardData {
  academicYearId: string;
  academicYearBE: number;
  yearStatus: AcademicYearDoc['status'] | null;
  curriculum: CurriculumYearRecordDoc | null;
  facultyName: string;
  summary: PerformanceSummaryResult;
  totalCurriculumEvidenceDocs: number;
  verifiedCurriculumEvidenceDocs: number;
  distinctCurriculumPublications: number;
}

export interface PerformanceTrendPoint {
  academicYearId: string;
  academicYearBE: number;
  actualNumeric: number | null;
  targetNumeric: number | null;
  actualDisplay: string;
  targetDisplay: string;
  evaluationStatus: AnalyticsStatusKey;
  unitName: string;
  hasActual: boolean;
  hasTarget: boolean;
  recordId: string | null;
}

export interface PerformanceTrendResult {
  indicator: IndicatorDoc | null;
  level: IndicatorOrgLevel;
  entityLabel: string;
  points: PerformanceTrendPoint[];
  definitionChangeWarnings: string[];
}

export interface CurriculumComparisonEntry {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  degreeLevel: string;
  targetNumeric: number | null;
  actualNumeric: number | null;
  targetDisplay: string;
  actualDisplay: string;
  evaluationStatus: AnalyticsStatusKey;
  gap: PerformanceGapInfo;
  evidenceCompleteness: EvidenceCompletenessStatus;
  linkedEvidenceCount: number;
  hasActual: boolean;
  hasTarget: boolean;
  yearlyTrend: Array<{
    academicYearId: string;
    academicYearBE: number;
    actualNumeric: number | null;
    targetNumeric: number | null;
    actualDisplay: string;
    evaluationStatus: AnalyticsStatusKey;
  }>;
}

export interface HeatmapMatrixRow {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  facultyName: string;
  cells: Array<{
    indicatorId: string;
    indicatorCode: string;
    indicatorName: string;
    unitName: string;
    actualDisplay: string;
    targetDisplay: string;
    evaluationStatus: AnalyticsStatusKey;
  }>;
}

export interface CurriculumComparisonResult {
  indicator: IndicatorDoc | null;
  academicYearId: string;
  academicYearBE: number;
  compatibilityPassed: boolean;
  compatibilityMessageTh: string;
  entries: CurriculumComparisonEntry[];
  trendYears: number[];
  heatmapIndicators: IndicatorDoc[];
  heatmapRows: HeatmapMatrixRow[];
}

export interface PublicationCategoryBreakdown {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  categoryNameEn: string;
  distinctCount: number;
}

export interface PublicationFacultyBreakdown {
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  distinctCount: number;
  coAuthoredCount: number;
  byCategory: Record<string, number>;
}

export interface PublicationCurriculumBreakdown {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  facultyId: string;
  facultyName: string;
  distinctCount: number;
  coAuthoredCount: number;
  byCategory: Record<string, number>;
}

export interface PublicationTrendPoint {
  academicYearId: string;
  academicYearBE: number;
  totalDistinct: number;
  byCategory: Record<string, number>;
}

export interface PublicationAnalyticsResult {
  academicYearId: string;
  deduplicationRuleTh: string;
  totalDistinctPublications: number;
  multiFacultyCoAuthoredCount: number;
  multiCurriculumCoAuthoredCount: number;
  activeCategories: PublicationCategoryDoc[];
  byCategory: PublicationCategoryBreakdown[];
  trendByYear: PublicationTrendPoint[];
  byFaculty: PublicationFacultyBreakdown[];
  byCurriculum: PublicationCurriculumBreakdown[];
  filteredPublications: AcademicPublicationDoc[];
}

export interface EvidenceIndicatorSummaryRow {
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  level: IndicatorOrgLevel;
  requirementPolicy: EvidenceRequirementPolicy;
  totalPerformanceRecords: number;
  recordsWithEvidence: number;
  recordsWithVerifiedEvidence: number;
  recordsMissingRequiredEvidence: number;
  linkedActiveDocsCount: number;
}

export interface EvidenceAnalyticsResult {
  academicYearId: string;
  totalActiveDocuments: number;
  verifiedCount: number;
  submittedCount: number;
  returnedCount: number;
  draftCount: number;
  archivedCount: number;
  inactiveExcludedCount: number;
  unlinkedActiveDocumentsCount: number;
  totalPerformanceRecords: number;
  performanceRecordsWithEvidence: number;
  performanceRecordsWithVerifiedEvidence: number;
  performanceRecordsMissingRequiredEvidence: number;
  byIndicator: EvidenceIndicatorSummaryRow[];
  filteredDocuments: EvidenceDocumentDoc[];
}

export interface LevelCompletenessRow {
  level: IndicatorOrgLevel;
  levelLabelTh: string;
  totalApplicableSlots: number;
  withTarget: number;
  missingTarget: number;
  withActual: number;
  missingActual: number;
  withRequiredEvidence: number;
  missingRequiredEvidence: number;
  actualCompletenessPct: number | null;
  targetCompletenessPct: number | null;
}

export interface DataCompletenessResult {
  academicYearId: string;
  byLevel: LevelCompletenessRow[];
  overallActualCompletenessPct: number | null;
  overallTargetCompletenessPct: number | null;
}

// Helper labels
export const ANALYTICS_STATUS_SHORT_TH: Record<AnalyticsStatusKey, string> = {
  Achieved: 'บรรลุเป้าหมาย',
  'Not Achieved': 'ไม่บรรลุเป้าหมาย',
  Pending: 'ยังไม่มีข้อมูล',
  'Target Not Set': 'ยังไม่กำหนดเป้าหมาย',
  'Not Applicable': 'ไม่เกี่ยวข้อง',
};

export const ANALYTICS_STATUS_HEX: Record<AnalyticsStatusKey, string> = {
  Achieved: '#16A34A',
  'Not Achieved': '#DC2626',
  Pending: '#D97706',
  'Target Not Set': '#64748B',
  'Not Applicable': '#94A3B8',
};

export function extractNumericValue(val: TargetValueType | null | undefined): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return null;
}
