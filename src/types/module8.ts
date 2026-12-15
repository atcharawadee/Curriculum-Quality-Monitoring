import type { Timestamp } from 'firebase/firestore';
import type { AnalyticsStatusKey } from './analytics';
import type { AppRole } from './auth';
import type { EvidenceCompletenessStatus } from './evidence';
import type { IndicatorOrgLevel } from './indicatorTarget';
import type { PerformanceRecordStatus } from './performance';

export type RoleId = AppRole;

// ==================== PART A: REPORTS & EXPORT MANAGEMENT ====================

export type ReportTemplateId =
  | 'university-executive'
  | 'faculty-performance'
  | 'curriculum-performance'
  | 'comparative'
  | 'research-publication'
  | 'evidence-completeness'
  | 'historical';

export type ReportExportFormat = 'EXCEL' | 'PDF' | 'PRINT_HTML';
export type PageOrientation = 'portrait' | 'landscape';

export interface ReportTemplateMeta {
  id: ReportTemplateId;
  templateNumber: string;
  titleTH: string;
  titleEN: string;
  descriptionTH: string;
  defaultOrientation: PageOrientation;
  allowedRoles: RoleId[];
  worksheets: string[];
}

export interface ReportFilterState {
  academicYearId: string;
  comparisonYearIds: string[];
  level: 'ALL' | IndicatorOrgLevel;
  facultyIds: string[];
  curriculumIds: string[];
  indicatorCategory: string;
  indicatorId: string;
  publicationCategoryId: string;
  performanceStatus: 'ALL' | AnalyticsStatusKey;
  evidenceStatus: 'ALL' | EvidenceCompletenessStatus;
  reportingPeriodId: string;
  verificationStatus: 'ALL' | PerformanceRecordStatus;
}

export interface ReportActiveFilterTag {
  key: string;
  labelTH: string;
  valueTH: string;
}

export interface ReportKpiItem {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'neutral' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'sky';
}

export interface ReportPerformanceRow {
  recordId: string | null;
  academicYearId: string;
  academicYearBE: number;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  facultyCode: string;
  facultyName: string;
  curriculumId: string | null;
  curriculumCode: string;
  curriculumName: string;
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  categoryName: string;
  unitName: string;
  targetNumeric: number | null;
  actualNumeric: number | null;
  targetDisplay: string;
  actualDisplay: string;
  gapDisplay: string;
  evaluationStatus: AnalyticsStatusKey;
  verificationStatus: PerformanceRecordStatus | 'Not Recorded';
  evidenceCompleteness: EvidenceCompletenessStatus;
  verifiedEvidenceCount: number;
  linkedEvidenceCount: number;
  reportingPeriodName: string;
  modifiedAfterReopen: boolean;
}

export interface ReportFacultyComparisonRow {
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  curriculumCount: number;
  achievedCount: number;
  notAchievedCount: number;
  pendingCount: number;
  targetNotSetCount: number;
  selectedIndicatorActualNumeric: number | null;
  selectedIndicatorTargetNumeric: number | null;
  selectedIndicatorActualDisplay: string;
  selectedIndicatorTargetDisplay: string;
  selectedIndicatorStatus: AnalyticsStatusKey;
  evidenceCount: number;
  distinctPublicationsCount: number;
}

export interface ReportCurriculumComparisonRow {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  degreeLevel: string;
  programType: string;
  totalApplicableIndicators: number;
  recordedActualCount: number;
  achievedCount: number;
  notAchievedCount: number;
  pendingCount: number;
  targetNotSetCount: number;
  selectedIndicatorActualNumeric: number | null;
  selectedIndicatorTargetNumeric: number | null;
  selectedIndicatorActualDisplay: string;
  selectedIndicatorTargetDisplay: string;
  selectedIndicatorGapDisplay: string;
  selectedIndicatorStatus: AnalyticsStatusKey | null;
  evidenceCount: number;
  verifiedEvidenceCount: number;
  distinctPublicationsCount: number;
}

export interface ReportPublicationRow {
  publicationId: string;
  academicYearId: string;
  academicYearBE: number;
  title: string;
  categoryId: string;
  categoryName: string;
  authors: string;
  venue: string;
  doiOrReference: string;
  facultyNames: string;
  curriculumNames: string;
  isCoAuthoredAcrossFaculties: boolean;
  isCoAuthoredAcrossCurricula: boolean;
  duplicateFlag: string | null;
}

export interface ReportEvidenceRow {
  evidenceId: string;
  academicYearId: string;
  documentName: string;
  categoryName: string;
  level: IndicatorOrgLevel;
  scopeLabel: string;
  status: string;
  currentVersionNumber: string;
  linkedIndicatorCount: number;
  linkedPerformanceCount: number;
  uploadedByEmail: string;
  updatedAtText: string;
}

export interface ReportHistoricalRow {
  academicYearId: string;
  academicYearBE: number;
  yearStatus: string;
  reopenedAtText: string;
  reopenReason: string;
  activeFacultiesCount: number;
  activeCurriculaCount: number;
  historicalStructureLabel: string;
  totalApplicableIndicators: number;
  achievedCount: number;
  notAchievedCount: number;
  pendingCount: number;
  targetNotSetCount: number;
  distinctPublicationsCount: number;
  verifiedEvidenceCount: number;
  modifiedAfterReopenCount: number;
}

export interface ReportChartSeriesItem {
  label: string;
  actual?: number | null;
  target?: number | null;
  count?: number;
  secondaryCount?: number;
}

export interface GeneratedReportDocument {
  templateId: ReportTemplateId;
  templateNumber: string;
  titleTH: string;
  titleEN: string;
  academicYearLabel: string;
  academicYearIds: string[];
  scopeSummary: string;
  generatedAtIso: string;
  generatedAtDisplayTH: string;
  generatedByName: string;
  generatedByEmail: string;
  generatedByRole: RoleId;
  activeFilters: ReportActiveFilterTag[];
  filtersSnapshot: ReportFilterState;
  recommendedOrientation: PageOrientation;
  kpis: ReportKpiItem[];
  performanceRows: ReportPerformanceRow[];
  facultyComparisonRows: ReportFacultyComparisonRow[];
  curriculumComparisonRows: ReportCurriculumComparisonRow[];
  publicationRows: ReportPublicationRow[];
  publicationCategorySummary: Array<{
    categoryId: string;
    categoryCode: string;
    categoryName: string;
    distinctCount: number;
  }>;
  evidenceRows: ReportEvidenceRow[];
  evidenceSummary: {
    totalActive: number;
    verified: number;
    submitted: number;
    returned: number;
    draft: number;
    archived: number;
    unlinked: number;
    missingRequired: number;
  };
  historicalRows: ReportHistoricalRow[];
  primaryChartTitle: string;
  primaryChartData: ReportChartSeriesItem[];
  secondaryChartTitle?: string;
  secondaryChartData?: ReportChartSeriesItem[];
  compatibilityNote?: string;
  duplicateReviewNotes: string[];
  reopenedModificationNotes: string[];
  dataSources: string[];
  limitations: string[];
}

export interface ReportExportHistoryDoc {
  exportId: string;
  reportType: ReportTemplateId;
  reportTitle: string;
  academicYearId: string;
  scopeSummary: string;
  filtersJson: string;
  fileFormat: ReportExportFormat;
  orientation: PageOrientation | 'n/a';
  fileName: string;
  rowCount: number;
  status: 'COMPLETED' | 'FAILED';
  generatedByUid: string;
  generatedByName: string;
  generatedByEmail: string;
  generatedByRole: RoleId;
  generatedAt: Timestamp | null;
}

// ==================== PART B: SYSTEM ADMINISTRATION ====================

export type AdminPermissionKey =
  | 'View'
  | 'Create'
  | 'Edit'
  | 'Delete'
  | 'Submit'
  | 'Verify'
  | 'Return'
  | 'Approve'
  | 'Export'
  | 'ManageUsers'
  | 'ManageConfiguration'
  | 'ManageAcademicYears'
  | 'ViewAuditLogs';

export interface SystemSettingsDoc {
  settingId: string;
  systemName: string;
  systemDescription: string;
  universityName: string;
  universityNameEn: string;
  defaultLanguage: 'th' | 'en';
  dateFormat: 'DD/MM/BBBB' | 'D MMM BBBB' | 'YYYY-MM-DD';
  academicYearFormat: 'BE_YYYY';
  timeZone: string;
  defaultReportFormat: 'EXCEL' | 'PDF';
  defaultPageOrientation: PageOrientation;
  reportHeaderText: string;
  reportFooterText: string;
  universityLogoUrl: string;
  defaultReportingPeriod: string;
  exportFileNamePattern: string;
  notifyOnSubmit: boolean;
  notifyOnVerify: boolean;
  notifyOnReturn: boolean;
  notifyOnYearClosure: boolean;
  notifyAdminAlerts: boolean;
  requireReasonOnReopen: boolean;
  requireDuplicateCheck: boolean;
  updatedBy: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
}

export interface RolePermissionDoc {
  roleId: RoleId;
  displayNameTH: string;
  displayNameEN: string;
  description: string;
  scopeType: 'ALL' | 'UNIVERSITY' | 'FACULTY' | 'CURRICULUM';
  permissions: AdminPermissionKey[];
  isActive: boolean;
  updatedBy: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
}

export interface UnifiedAuditLogItem {
  id: string;
  sourceCollection:
    | 'auditLogs'
    | 'indicator_change_logs'
    | 'performance_change_logs'
    | 'evidence_change_logs';
  moduleLabel: string;
  action: string;
  actorUid: string;
  actorEmail: string;
  entityType: string;
  entityId: string;
  academicYearId: string;
  summary: string;
  oldValue: string;
  newValue: string;
  reason: string;
  timestampMs: number;
  timestampDisplay: string;
}

export interface BackupHistoryDoc {
  backupId: string;
  operationType: 'BACKUP' | 'RESTORE_DRY_RUN' | 'RESTORE_EXECUTED';
  scopeSummary: string;
  collectionsIncluded: string[];
  totalDocuments: number;
  evidenceFilesVerified: number;
  evidenceMissingCount: number;
  snapshotChecksum: string;
  fileName: string;
  status: 'COMPLETED' | 'COMPLETED_WITH_WARNINGS' | 'FAILED';
  notes: string;
  performedByUid: string;
  performedByEmail: string;
  performedAt: Timestamp | null;
}

export interface DataIntegrityFinding {
  id: string;
  severity: 'HIGH' | 'MEDIUM' | 'INFO';
  category: string;
  titleTH: string;
  detailTH: string;
  recordId: string;
  academicYearId: string;
}

export interface DataIntegrityReport {
  checkedAtIso: string;
  totalChecksRun: number;
  highCount: number;
  mediumCount: number;
  infoCount: number;
  findings: DataIntegrityFinding[];
}

export interface PreClosureValidationSummary {
  academicYearId: string;
  totalPerformanceRecords: number;
  draftPerformanceCount: number;
  pendingReviewPerformanceCount: number;
  returnedPerformanceCount: number;
  submittedPerformanceCount: number;
  totalEvidenceDocs: number;
  pendingVerificationEvidenceCount: number;
  returnedEvidenceCount: number;
  draftEvidenceCount: number;
  verifiedEvidenceCount: number;
  isReadyToClose: boolean;
}

export interface StorageInventoryFileItem {
  relativePath: string;
  sizeBytes: number;
  modifiedAt: string;
  sha256: string | null;
}

export interface SystemHealthSnapshot {
  checkedAtIso: string;
  appVersion: string;
  serverStatus: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE';
  serverUptimeSeconds: number | null;
  nodeVersion: string;
  firestoreStatus: 'CONNECTED' | 'ERROR';
  firestoreLatencyMs: number | null;
  storageStatus: 'AVAILABLE' | 'MISSING' | 'UNAVAILABLE';
  storageFileCount: number | null;
  storageTotalBytes: number | null;
  recentFailedImportsCount: number;
  lastBackupStatus: string;
  lastBackupAt: string;
  cpuUsageMetric: string;
  cloudBillingQuotaMetric: string;
}

export interface BackupSnapshotPayload {
  schemaVersion: '1.0';
  exportedAt: string;
  exportedByEmail: string;
  exportedByUid: string;
  snapshotChecksum: string;
  collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>>;
  evidenceInventory: {
    verifiedCount: number;
    missingFromDiskCount: number;
    missingStoragePaths: string[];
    files: StorageInventoryFileItem[];
  };
}
