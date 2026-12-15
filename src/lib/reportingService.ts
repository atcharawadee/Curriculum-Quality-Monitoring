import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { db } from './firebase';

function requireDb(): Firestore {
  if (!db) {
    throw new Error('ระบบยังไม่ได้เชื่อมต่อ Cloud Firestore');
  }
  return db;
}
import {
  getCurriculumComparison,
  getCurriculumDashboard,
  getEvidenceAnalytics,
  getFacultyDashboard,
  getPerformanceSummary,
  getPublicationAnalytics,
  getUniversityDashboard,
} from './analyticsService';
import { formatThaiDateTime } from './masterDataService';
import type { AnalyticsDataset, AnalyticsFilterState, AnalyticsStatusKey } from '../types/analytics';
import type { AppRole as RoleId, ResolvedUserScope, UserProfile as AuthenticatedUser } from '../types/auth';
import type { IndicatorOrgLevel } from '../types/indicatorTarget';
import type {
  GeneratedReportDocument,
  PageOrientation,
  ReportActiveFilterTag,
  ReportCurriculumComparisonRow,
  ReportEvidenceRow,
  ReportExportFormat,
  ReportExportHistoryDoc,
  ReportFacultyComparisonRow,
  ReportFilterState,
  ReportHistoricalRow,
  ReportPerformanceRow,
  ReportPublicationRow,
  ReportTemplateId,
  ReportTemplateMeta,
  SystemSettingsDoc,
} from '../types/module8';

// ==================== REPORT TEMPLATES REGISTRY ====================

export const REPORT_TEMPLATES: ReportTemplateMeta[] = [
  {
    id: 'university-executive',
    templateNumber: 'Template 1',
    titleTH: 'รายงานสรุปสำหรับผู้บริหารระดับมหาวิทยาลัย',
    titleEN: 'University Executive Report',
    descriptionTH:
      'ภาพรวมผลการดำเนินงานระดับมหาวิทยาลัย เปรียบเทียบรายคณะ ผลงานวิจัย/ตีพิมพ์ และความครบถ้วนของเอกสารหลักฐาน',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive'],
    worksheets: ['Summary', 'Performance', 'Faculty Comparison', 'Publications', 'Evidence'],
  },
  {
    id: 'faculty-performance',
    templateNumber: 'Template 2',
    titleTH: 'รายงานผลการดำเนินงานระดับคณะ',
    titleEN: 'Faculty Performance Report',
    descriptionTH:
      'ผลการดำเนินงานระดับคณะเทียบเป้าหมายของคณะ รายการหลักสูตรในสังกัด ผลงานวิชาการ และสถานะหลักฐาน',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive'],
    worksheets: ['Summary', 'Performance', 'Curriculum Comparison', 'Publications', 'Evidence'],
  },
  {
    id: 'curriculum-performance',
    templateNumber: 'Template 3',
    titleTH: 'รายงานผลการดำเนินงานระดับหลักสูตร',
    titleEN: 'Curriculum Performance Report',
    descriptionTH:
      'ข้อมูลพื้นฐานหลักสูตรตามปีการศึกษา ผลลัพธ์ตัวชี้วัดเทียบเป้าหมายเฉพาะหลักสูตร ผลงานตีพิมพ์ และหลักฐานประกอบ',
    defaultOrientation: 'portrait',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive', 'curriculumExecutive'],
    worksheets: ['Summary', 'Performance', 'Publications', 'Evidence'],
  },
  {
    id: 'comparative',
    templateNumber: 'Template 4',
    titleTH: 'รายงานเปรียบเทียบผลการดำเนินงาน',
    titleEN: 'Comparative Performance Report',
    descriptionTH:
      'เปรียบเทียบระหว่างคณะหรือระหว่างหลักสูตร (ในคณะเดียวกันหรือข้ามคณะ) แยกค่าเป้าหมายอิสระพร้อมตรวจสอบความเข้ากันได้ของตัวชี้วัด',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive', 'curriculumExecutive'],
    worksheets: ['Summary', 'Faculty Comparison', 'Curriculum Comparison', 'Performance'],
  },
  {
    id: 'research-publication',
    templateNumber: 'Template 5',
    titleTH: 'รายงานผลงานวิจัยและตีพิมพ์ทางวิชาการ',
    titleEN: 'Research & Publication Report',
    descriptionTH:
      'สรุปจำนวนผลงานแยกตามหมวดหมู่แบบพลวัต นับไม่ซ้ำ (Distinct Work) รองรับผู้แต่งร่วมข้ามหน่วยงาน พร้อมตรวจสอบรายการที่อาจซ้ำซ้อน',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive', 'curriculumExecutive'],
    worksheets: ['Summary', 'Publications', 'Faculty Comparison', 'Curriculum Comparison'],
  },
  {
    id: 'evidence-completeness',
    templateNumber: 'Template 6',
    titleTH: 'รายงานความครบถ้วนของเอกสารหลักฐาน',
    titleEN: 'Evidence Completeness Report',
    descriptionTH:
      'สรุปสถานะเอกสารหลักฐาน (ตรวจสอบแล้ว รอตรวจ ส่งคืน ขาดเอกสารบังคับ ไม่ผูกเชื่อมโยง) รายตัวชี้วัดและรายเอกสาร',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive', 'curriculumExecutive'],
    worksheets: ['Summary', 'Evidence', 'Performance'],
  },
  {
    id: 'historical',
    templateNumber: 'Historical',
    titleTH: 'รายงานประวัติย้อนหลังข้ามปีการศึกษา (พ.ศ.)',
    titleEN: 'Historical Multi-Year Report (Buddhist Era)',
    descriptionTH:
      'เปรียบเทียบผลดำเนินงานข้ามปีการศึกษา รักษาโครงสร้างคณะ/หลักสูตรตามปีเดิม และระบุรายการที่มีการแก้ไขหลังการเปิดปีการศึกษาใหม่ (Reopened)',
    defaultOrientation: 'landscape',
    allowedRoles: ['admin', 'universityExecutive', 'facultyExecutive', 'curriculumExecutive'],
    worksheets: ['Summary', 'Historical Data', 'Performance'],
  },
];

export function getAllowedReportTemplates(role: RoleId): ReportTemplateMeta[] {
  return REPORT_TEMPLATES.filter((t) => t.allowedRoles.includes(role));
}

export function createDefaultReportFilters(
  dataset: AnalyticsDataset,
  scope: ResolvedUserScope
): ReportFilterState {
  const sortedYears = [...dataset.academicYears].sort((a, b) => b.year - a.year);
  const openYear =
    sortedYears.find((y) => y.status === 'Open' || y.status === 'Reopened') ??
    sortedYears[0];
  const defaultYearId = openYear?.academicYearId ?? '';
  const comparisonYearIds = sortedYears.slice(0, 3).map((y) => y.academicYearId);

  const defaultFacultyIds =
    scope.role === 'facultyExecutive' && scope.allowedFacultyIds.length > 0
      ? [scope.allowedFacultyIds[0]]
      : [];
  const defaultCurriculumIds =
    scope.role === 'curriculumExecutive' && scope.allowedCurriculumIds.length > 0
      ? [scope.allowedCurriculumIds[0]]
      : [];

  return {
    academicYearId: defaultYearId,
    comparisonYearIds,
    level:
      scope.role === 'facultyExecutive'
        ? 'FACULTY'
        : scope.role === 'curriculumExecutive'
          ? 'CURRICULUM'
          : 'ALL',
    facultyIds: defaultFacultyIds,
    curriculumIds: defaultCurriculumIds,
    indicatorCategory: 'ALL',
    indicatorId: 'ALL',
    publicationCategoryId: 'ALL',
    performanceStatus: 'ALL',
    evidenceStatus: 'ALL',
    reportingPeriodId: 'ALL',
    verificationStatus: 'ALL',
  };
}

// ==================== INTERNAL HELPERS ====================

const STATUS_TH_MAP: Record<AnalyticsStatusKey, string> = {
  Achieved: 'บรรลุเป้าหมาย',
  'Not Achieved': 'ยังไม่บรรลุเป้าหมาย',
  Pending: 'รอข้อมูลผลจริง',
  'Target Not Set': 'ยังไม่กำหนดเป้าหมาย',
  'Not Applicable': 'ไม่เกี่ยวข้อง',
};

const ROLE_LABEL_TH: Record<RoleId, string> = {
  admin: 'ผู้ดูแลระบบ (Admin)',
  universityExecutive: 'ผู้บริหารระดับมหาวิทยาลัย',
  facultyExecutive: 'ผู้บริหารระดับคณะ',
  curriculumExecutive: 'ผู้บริหารระดับหลักสูตร',
};

function clampFiltersToScope(
  filters: ReportFilterState,
  scope: ResolvedUserScope
): ReportFilterState {
  const facultyIds =
    scope.role === 'admin' || scope.role === 'universityExecutive'
      ? filters.facultyIds
      : filters.facultyIds.length > 0
        ? filters.facultyIds.filter((id) => scope.allowedFacultyIds.includes(id))
        : scope.role === 'facultyExecutive'
          ? [...scope.allowedFacultyIds]
          : filters.facultyIds;

  const curriculumIds =
    scope.role === 'admin' ||
    scope.role === 'universityExecutive' ||
    scope.role === 'facultyExecutive'
      ? filters.curriculumIds
      : filters.curriculumIds.length > 0
        ? filters.curriculumIds.filter((id) => scope.allowedCurriculumIds.includes(id))
        : [...scope.allowedCurriculumIds];

  return {
    ...filters,
    facultyIds,
    curriculumIds,
  };
}

function toAnalyticsFilterState(filters: ReportFilterState): AnalyticsFilterState {
  return {
    academicYearId: filters.academicYearId,
    trendYearIds: filters.comparisonYearIds,
    facultyIds: filters.facultyIds,
    curriculumIds: filters.curriculumIds,
    indicatorCategory: filters.indicatorCategory,
    indicatorId: filters.indicatorId,
    performanceStatus: filters.performanceStatus,
    evidenceStatus: filters.evidenceStatus,
    reportingPeriodId: filters.reportingPeriodId,
  };
}

function buildActiveFilterTags(
  dataset: AnalyticsDataset,
  filters: ReportFilterState,
  templateId: ReportTemplateId
): ReportActiveFilterTag[] {
  const tags: ReportActiveFilterTag[] = [];

  if (templateId === 'historical' && filters.comparisonYearIds.length > 0) {
    tags.push({
      key: 'comparisonYearIds',
      labelTH: 'ปีการศึกษาที่เปรียบเทียบ',
      valueTH: filters.comparisonYearIds.map((y) => `พ.ศ. ${y}`).join(', '),
    });
  } else if (filters.academicYearId) {
    tags.push({
      key: 'academicYearId',
      labelTH: 'ปีการศึกษา',
      valueTH: `พ.ศ. ${filters.academicYearId}`,
    });
  }

  if (filters.level !== 'ALL') {
    tags.push({
      key: 'level',
      labelTH: 'ระดับองค์กร',
      valueTH:
        filters.level === 'UNIVERSITY'
          ? 'ระดับมหาวิทยาลัย'
          : filters.level === 'FACULTY'
            ? 'ระดับคณะ'
            : 'ระดับหลักสูตร',
    });
  }

  if (filters.facultyIds.length > 0) {
    const names = filters.facultyIds.map((fid) => {
      const f = dataset.facultyYearRecords.find((x) => x.facultyId === fid);
      return f ? f.facultyNameTH : fid;
    });
    tags.push({
      key: 'facultyIds',
      labelTH: 'คณะ',
      valueTH: names.join(', '),
    });
  }

  if (filters.curriculumIds.length > 0) {
    const names = filters.curriculumIds.map((cid) => {
      const c = dataset.curriculumYearRecords.find((x) => x.curriculumId === cid);
      return c ? `${c.curriculumCode} ${c.curriculumNameTH}` : cid;
    });
    tags.push({
      key: 'curriculumIds',
      labelTH: 'หลักสูตร',
      valueTH: names.join(', '),
    });
  }

  if (filters.indicatorCategory !== 'ALL') {
    tags.push({
      key: 'indicatorCategory',
      labelTH: 'หมวดตัวชี้วัด',
      valueTH: filters.indicatorCategory,
    });
  }

  if (filters.indicatorId !== 'ALL') {
    const ind = dataset.indicators.find((i) => i.indicatorId === filters.indicatorId);
    tags.push({
      key: 'indicatorId',
      labelTH: 'ตัวชี้วัด',
      valueTH: ind ? `${ind.indicatorCode} · ${ind.indicatorName}` : filters.indicatorId,
    });
  }

  if (filters.publicationCategoryId !== 'ALL') {
    const cat = dataset.publicationCategories.find(
      (c) => c.categoryId === filters.publicationCategoryId
    );
    tags.push({
      key: 'publicationCategoryId',
      labelTH: 'ประเภทผลงานวิชาการ',
      valueTH: cat ? cat.categoryName : filters.publicationCategoryId,
    });
  }

  if (filters.performanceStatus !== 'ALL') {
    tags.push({
      key: 'performanceStatus',
      labelTH: 'สถานะผลดำเนินงาน',
      valueTH: STATUS_TH_MAP[filters.performanceStatus] ?? filters.performanceStatus,
    });
  }

  if (filters.evidenceStatus !== 'ALL') {
    tags.push({
      key: 'evidenceStatus',
      labelTH: 'สถานะหลักฐาน',
      valueTH: filters.evidenceStatus,
    });
  }

  if (filters.reportingPeriodId !== 'ALL') {
    const period = dataset.reportingPeriods.find(
      (p) => p.periodId === filters.reportingPeriodId
    );
    tags.push({
      key: 'reportingPeriodId',
      labelTH: 'รอบการรายงาน',
      valueTH:
        filters.reportingPeriodId === 'ANNUAL'
          ? 'รายปี (Annual)'
          : period?.labelTh ?? filters.reportingPeriodId,
    });
  }

  if (filters.verificationStatus !== 'ALL') {
    tags.push({
      key: 'verificationStatus',
      labelTH: 'สถานะการตรวจสอบบันทึก',
      valueTH: filters.verificationStatus,
    });
  }

  return tags;
}

function isRecordModifiedAfterReopen(
  dataset: AnalyticsDataset,
  academicYearId: string,
  updatedAtMs: number | null
): boolean {
  if (!updatedAtMs) return false;
  const yearDoc = dataset.academicYears.find(
    (y) => y.academicYearId === academicYearId
  );
  if (!yearDoc || !yearDoc.reopenedAt) return false;
  const reopenedMs = yearDoc.reopenedAt.toMillis();
  return updatedAtMs > reopenedMs;
}

function buildPerformanceRowsForLevel(
  dataset: AnalyticsDataset,
  level: IndicatorOrgLevel,
  filters: ReportFilterState,
  overrideYearId?: string
): ReportPerformanceRow[] {
  const yearId = overrideYearId || filters.academicYearId;
  const summary = getPerformanceSummary(dataset, {
    academicYearId: yearId,
    level,
    filters: toAnalyticsFilterState({ ...filters, academicYearId: yearId }),
  });

  const periodNameMap = new Map(
    dataset.reportingPeriods.map((p) => [p.periodId, p.labelTh])
  );

  return summary.rows
    .filter((row) => {
      if (filters.verificationStatus === 'ALL') return true;
      return row.performanceRecord?.recordStatus === filters.verificationStatus;
    })
    .map((row) => {
      const updatedMs = row.performanceRecord?.updatedAt
        ? row.performanceRecord.updatedAt.toMillis()
        : null;
      const modifiedAfterReopen = isRecordModifiedAfterReopen(
        dataset,
        row.academicYearId,
        updatedMs
      );
      const periodId = row.performanceRecord?.reportingPeriodId ?? null;

      return {
        recordId: row.performanceRecord?.recordId ?? null,
        academicYearId: row.academicYearId,
        academicYearBE: row.academicYearBE,
        level: row.level,
        facultyId: row.facultyId,
        facultyCode: row.facultyCode,
        facultyName: row.facultyName,
        curriculumId: row.curriculumId,
        curriculumCode: row.curriculumCode,
        curriculumName: row.curriculumName,
        indicatorId: row.indicator.indicatorId,
        indicatorCode: row.indicator.indicatorCode,
        indicatorName: row.indicator.indicatorName,
        categoryName: row.indicator.category,
        unitName: row.unitName,
        targetNumeric: row.targetNumeric,
        actualNumeric: row.actualNumeric,
        targetDisplay: row.targetDisplay,
        actualDisplay: row.actualDisplay,
        gapDisplay: row.gap.displayText,
        evaluationStatus: row.evaluationStatus,
        verificationStatus: row.performanceRecord?.recordStatus ?? 'Not Recorded',
        evidenceCompleteness: row.evidenceCompleteness,
        verifiedEvidenceCount: row.verifiedEvidenceCount,
        linkedEvidenceCount: row.linkedEvidenceDocs.length,
        reportingPeriodName: periodId
          ? periodNameMap.get(periodId) ?? periodId
          : 'รายปี (Annual)',
        modifiedAfterReopen,
      };
    });
}

function buildPublicationRows(
  dataset: AnalyticsDataset,
  filters: ReportFilterState
): {
  rows: ReportPublicationRow[];
  categorySummary: Array<{
    categoryId: string;
    categoryCode: string;
    categoryName: string;
    distinctCount: number;
  }>;
  duplicateNotes: string[];
  deduplicationRule: string;
} {
  const pubAnalytics = getPublicationAnalytics(
    dataset,
    toAnalyticsFilterState(filters)
  );
  const yearId = pubAnalytics.academicYearId;

  const catMap = new Map(
    dataset.publicationCategories.map((c) => [c.categoryId, c.categoryName])
  );
  const facMap = new Map(
    dataset.facultyYearRecords
      .filter((f) => f.academicYearId === yearId)
      .map((f) => [f.facultyId, f.facultyNameTH])
  );
  const curMap = new Map(
    dataset.curriculumYearRecords
      .filter((c) => c.academicYearId === yearId)
      .map((c) => [c.curriculumId, `${c.curriculumCode} ${c.curriculumNameTH}`])
  );

  const filteredPubs = pubAnalytics.filteredPublications.filter((p) => {
    if (
      filters.publicationCategoryId !== 'ALL' &&
      p.categoryId !== filters.publicationCategoryId
    ) {
      return false;
    }
    return true;
  });

  // Duplicate Review Status: detect duplicate normalized titles or DOIs across active publications
  const titleCountMap = new Map<string, number>();
  const doiCountMap = new Map<string, number>();
  for (const p of filteredPubs) {
    const normTitle = p.title.trim().toLowerCase().replace(/\s+/g, ' ');
    titleCountMap.set(normTitle, (titleCountMap.get(normTitle) ?? 0) + 1);
    const normDoi = p.doiOrReference.trim().toLowerCase();
    if (normDoi.length >= 6) {
      doiCountMap.set(normDoi, (doiCountMap.get(normDoi) ?? 0) + 1);
    }
  }

  const duplicateNotes: string[] = [];
  const rows: ReportPublicationRow[] = filteredPubs.map((p) => {
    const normTitle = p.title.trim().toLowerCase().replace(/\s+/g, ' ');
    const normDoi = p.doiOrReference.trim().toLowerCase();
    let duplicateFlag: string | null = null;
    if (normDoi.length >= 6 && (doiCountMap.get(normDoi) ?? 0) > 1) {
      duplicateFlag = 'พบ DOI/เลขที่อ้างอิงซ้ำซ้อน (ต้องตรวจสอบ)';
    } else if ((titleCountMap.get(normTitle) ?? 0) > 1) {
      duplicateFlag = 'พบชื่อผลงานใกล้เคียง/ซ้ำกัน (ต้องตรวจสอบ)';
    }
    if (duplicateFlag) {
      duplicateNotes.push(
        `[${p.publicationId}] "${p.title}" — ${duplicateFlag}`
      );
    }

    return {
      publicationId: p.publicationId,
      academicYearId: p.academicYearId,
      academicYearBE: p.academicYearBE,
      title: p.title,
      categoryId: p.categoryId,
      categoryName: catMap.get(p.categoryId) ?? p.categoryId,
      authors: p.authors,
      venue: p.venue,
      doiOrReference: p.doiOrReference,
      facultyNames: p.facultyIds.map((fid) => facMap.get(fid) ?? fid).join(', '),
      curriculumNames: p.curriculumIds
        .map((cid) => curMap.get(cid) ?? cid)
        .join(', '),
      isCoAuthoredAcrossFaculties: p.facultyIds.length > 1,
      isCoAuthoredAcrossCurricula: p.curriculumIds.length > 1,
      duplicateFlag,
    };
  });

  const categorySummary = pubAnalytics.activeCategories
    .filter(
      (c) =>
        filters.publicationCategoryId === 'ALL' ||
        c.categoryId === filters.publicationCategoryId
    )
    .map((c) => ({
      categoryId: c.categoryId,
      categoryCode: c.categoryCode,
      categoryName: c.categoryName,
      distinctCount: filteredPubs.filter((p) => p.categoryId === c.categoryId).length,
    }));

  return {
    rows,
    categorySummary,
    duplicateNotes,
    deduplicationRule: pubAnalytics.deduplicationRuleTh,
  };
}

function buildEvidenceRows(
  dataset: AnalyticsDataset,
  filters: ReportFilterState
): {
  rows: ReportEvidenceRow[];
  summary: GeneratedReportDocument['evidenceSummary'];
} {
  const evAnalytics = getEvidenceAnalytics(
    dataset,
    toAnalyticsFilterState(filters),
    filters.level
  );
  const yearId = evAnalytics.academicYearId;

  const catMap = new Map(
    dataset.evidenceCategories.map((c) => [c.categoryId, c.categoryName])
  );
  const facMap = new Map(
    dataset.facultyYearRecords
      .filter((f) => f.academicYearId === yearId)
      .map((f) => [f.facultyId, f.facultyNameTH])
  );
  const curMap = new Map(
    dataset.curriculumYearRecords
      .filter((c) => c.academicYearId === yearId)
      .map((c) => [c.curriculumId, `${c.curriculumCode} ${c.curriculumNameTH}`])
  );

  const indLinkCount = new Map<string, number>();
  for (const l of dataset.evidenceIndicatorLinks) {
    if (l.status !== 'active') continue;
    indLinkCount.set(l.evidenceId, (indLinkCount.get(l.evidenceId) ?? 0) + 1);
  }
  const perfLinkCount = new Map<string, number>();
  for (const l of dataset.evidencePerformanceLinks) {
    if (l.status !== 'active') continue;
    perfLinkCount.set(l.evidenceId, (perfLinkCount.get(l.evidenceId) ?? 0) + 1);
  }

  // Reuse the exact filteredDocuments from getEvidenceAnalytics so summary KPIs & rows always match 100%
  const docs = evAnalytics.filteredDocuments;

  const rows: ReportEvidenceRow[] = docs.map((d) => {
    const scopeLabel =
      d.level === 'UNIVERSITY'
        ? 'ระดับมหาวิทยาลัย'
        : d.level === 'FACULTY'
          ? facMap.get(d.facultyId ?? '') ?? d.facultyId ?? 'ระดับคณะ'
          : curMap.get(d.curriculumId ?? '') ?? d.curriculumId ?? 'ระดับหลักสูตร';

    return {
      evidenceId: d.evidenceId,
      academicYearId: d.academicYearId,
      documentName: d.documentName,
      categoryName: catMap.get(d.categoryId) ?? d.categoryId,
      level: d.level,
      scopeLabel,
      status: d.status,
      currentVersionNumber: d.currentVersionNumber,
      linkedIndicatorCount: indLinkCount.get(d.evidenceId) ?? 0,
      linkedPerformanceCount: perfLinkCount.get(d.evidenceId) ?? 0,
      uploadedByEmail: d.createdByEmail,
      updatedAtText: formatThaiDateTime(d.updatedAt),
    };
  });

  return {
    rows,
    summary: {
      totalActive: evAnalytics.totalActiveDocuments,
      verified: evAnalytics.verifiedCount,
      submitted: evAnalytics.submittedCount,
      returned: evAnalytics.returnedCount,
      draft: evAnalytics.draftCount,
      archived: evAnalytics.archivedCount,
      unlinked: evAnalytics.unlinkedActiveDocumentsCount,
      missingRequired: evAnalytics.performanceRecordsMissingRequiredEvidence,
    },
  };
}

// ==================== MAIN REPORT GENERATOR ====================

export function generateReportDocument(params: {
  templateId: ReportTemplateId;
  dataset: AnalyticsDataset;
  rawFilters: ReportFilterState;
  user: AuthenticatedUser;
  scope: ResolvedUserScope;
  settings?: SystemSettingsDoc | null;
}): GeneratedReportDocument {
  const { templateId, dataset, user, scope } = params;
  const meta =
    REPORT_TEMPLATES.find((t) => t.id === templateId) ?? REPORT_TEMPLATES[0];

  if (!meta.allowedRoles.includes(scope.role)) {
    throw new Error(
      'คุณไม่มีสิทธิ์สร้างรายงานประเภทนี้ตามบทบาทที่ได้รับมอบหมาย (Access Denied)'
    );
  }

  const filters = clampFiltersToScope(params.rawFilters, scope);
  const yearId =
    filters.academicYearId ||
    [...dataset.academicYears].sort((a, b) => b.year - a.year)[0]
      ?.academicYearId ||
    '';
  const effectiveFilters: ReportFilterState = {
    ...filters,
    academicYearId: yearId,
  };

  const now = new Date();
  const generatedAtIso = now.toISOString();
  const generatedAtDisplayTH = now.toLocaleString('th-TH', {
    timeZone: params.settings?.timeZone || 'Asia/Bangkok',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const activeFilters = buildActiveFilterTags(dataset, effectiveFilters, templateId);
  const pubBundle = buildPublicationRows(dataset, effectiveFilters);
  const evBundle = buildEvidenceRows(dataset, effectiveFilters);

  const dataSources = [
    'Firestore: academicYears, facultyYearRecords, curriculumYearRecords (Module 3)',
    'Firestore: indicators, indicator_targets (Module 4 — เป้าหมายอิสระแต่ละระดับ)',
    'Firestore: performance_records (Module 5 — ผลดำเนินงานจริงโดยไม่รวมคะแนนอัตโนมัติ)',
    'Firestore: evidence_documents, evidence_performance_links (Module 6)',
    'Firestore: publication_categories, academic_publications (Module 7 — นับผลงานไม่ซ้ำ)',
  ];

  const limitations: string[] = [
    'รายงานนี้แสดงผลจากข้อมูลจริงในฐานข้อมูลเท่านั้น ไม่มีการสร้างข้อมูลจำลองหรือคำนวณคะแนนคุณภาพรวม (No Aggregate Quality Score)',
    'เป้าหมายของระดับมหาวิทยาลัย คณะ และหลักสูตร แยกอิสระต่อกัน และไม่นำผลดำเนินงานระดับล่างมารวมเป็นระดับบนโดยอัตโนมัติ',
  ];

  let performanceRows: ReportPerformanceRow[] = [];
  let facultyComparisonRows: ReportFacultyComparisonRow[] = [];
  let curriculumComparisonRows: ReportCurriculumComparisonRow[] = [];
  let historicalRows: ReportHistoricalRow[] = [];
  let primaryChartTitle = 'สรุปผลการดำเนินงาน';
  let primaryChartData: GeneratedReportDocument['primaryChartData'] = [];
  let secondaryChartTitle: string | undefined;
  let secondaryChartData: GeneratedReportDocument['secondaryChartData'];
  let compatibilityNote: string | undefined;
  let scopeSummary = 'ทุกหน่วยงานที่ได้รับสิทธิ์';
  let academicYearLabel = yearId ? `ปีการศึกษา พ.ศ. ${yearId}` : 'ยังไม่ระบุปีการศึกษา';
  let academicYearIds = yearId ? [yearId] : [];
  let kpis: GeneratedReportDocument['kpis'] = [];

  if (templateId === 'university-executive') {
    const univDash = getUniversityDashboard(
      dataset,
      toAnalyticsFilterState(effectiveFilters),
      effectiveFilters.indicatorId !== 'ALL' ? effectiveFilters.indicatorId : undefined
    );
    performanceRows = buildPerformanceRowsForLevel(
      dataset,
      'UNIVERSITY',
      effectiveFilters
    );
    const pubByFacMap = new Map<string, number>();
    for (const p of dataset.publications.filter(
      (x) => x.academicYearId === yearId && x.status === 'active'
    )) {
      for (const fid of p.facultyIds) {
        pubByFacMap.set(fid, (pubByFacMap.get(fid) ?? 0) + 1);
      }
    }

    facultyComparisonRows = univDash.facultyOverviewRows.map((f) => ({
      facultyId: f.facultyId,
      facultyCode: f.facultyCode,
      facultyName: f.facultyName,
      curriculumCount: f.curriculumCount,
      achievedCount: f.achievedIndicatorsCount,
      notAchievedCount: f.notAchievedIndicatorsCount,
      pendingCount: f.pendingIndicatorsCount,
      targetNotSetCount: f.targetNotSetIndicatorsCount,
      selectedIndicatorActualNumeric: f.actualNumeric,
      selectedIndicatorTargetNumeric: f.targetNumeric,
      selectedIndicatorActualDisplay: f.actualDisplay,
      selectedIndicatorTargetDisplay: f.targetDisplay,
      selectedIndicatorStatus: f.evaluationStatus,
      evidenceCount: f.evidenceCount,
      distinctPublicationsCount: pubByFacMap.get(f.facultyId) ?? 0,
    }));

    scopeSummary = `ระดับมหาวิทยาลัย (${univDash.totalFaculties} คณะ · ${univDash.totalCurricula} หลักสูตร)`;
    kpis = [
      {
        label: 'คณะ / หลักสูตรที่เปิดสอน',
        value: `${univDash.totalFaculties} / ${univDash.totalCurricula}`,
        sublabel: `สถานะปีการศึกษา: ${univDash.yearStatus ?? '—'}`,
        tone: 'indigo',
      },
      {
        label: 'ตัวชี้วัดบรรลุเป้าหมาย (ม.)',
        value: `${univDash.summary.counts.achievedCount} / ${univDash.summary.counts.totalApplicable}`,
        sublabel: `ยังไม่บรรลุ ${univDash.summary.counts.notAchievedCount} · รอผล ${univDash.summary.counts.pendingCount}`,
        tone: 'emerald',
      },
      {
        label: 'ผลงานวิจัย/ตีพิมพ์ไม่ซ้ำ',
        value: `${univDash.totalDistinctPublications}`,
        sublabel: 'นับ 1 รายการต่อผลงาน (Distinct)',
        tone: 'sky',
      },
      {
        label: 'เอกสารหลักฐานตรวจแล้ว',
        value: `${univDash.verifiedEvidenceDocs} / ${univDash.totalActiveEvidenceDocs}`,
        sublabel: `ขาดเอกสารบังคับ ${evBundle.summary.missingRequired} รายการ`,
        tone: 'amber',
      },
    ];
    primaryChartTitle = 'เปรียบเทียบผลจริงกับค่าเป้าหมายระดับมหาวิทยาลัยรายตัวชี้วัด';
    primaryChartData = performanceRows
      .filter((r) => r.actualNumeric !== null || r.targetNumeric !== null)
      .slice(0, 12)
      .map((r) => ({
        label: r.indicatorCode,
        actual: r.actualNumeric,
        target: r.targetNumeric,
      }));
    secondaryChartTitle = 'จำนวนตัวชี้วัดที่บรรลุและยังไม่บรรลุเป้าหมายแยกตามคณะ';
    secondaryChartData = facultyComparisonRows.map((f) => ({
      label: f.facultyCode,
      count: f.achievedCount,
      secondaryCount: f.notAchievedCount,
    }));
  } else if (templateId === 'faculty-performance') {
    const activeFacs = dataset.facultyYearRecords.filter(
      (f) => f.academicYearId === yearId && f.isActive
    );
    const chosenFacultyId =
      effectiveFilters.facultyIds[0] ?? activeFacs[0]?.facultyId ?? '';

    const facDash = getFacultyDashboard(
      dataset,
      chosenFacultyId,
      toAnalyticsFilterState(effectiveFilters),
      effectiveFilters.indicatorId !== 'ALL' ? effectiveFilters.indicatorId : undefined
    );

    performanceRows = buildPerformanceRowsForLevel(dataset, 'FACULTY', {
      ...effectiveFilters,
      facultyIds: chosenFacultyId ? [chosenFacultyId] : effectiveFilters.facultyIds,
    });

    const pubByCurMap = new Map<string, number>();
    for (const p of dataset.publications.filter(
      (x) => x.academicYearId === yearId && x.status === 'active'
    )) {
      for (const cid of p.curriculumIds) {
        pubByCurMap.set(cid, (pubByCurMap.get(cid) ?? 0) + 1);
      }
    }

    curriculumComparisonRows = facDash.curriculumRows.map((c) => ({
      curriculumId: c.curriculumId,
      curriculumCode: c.curriculumCode,
      curriculumName: c.curriculumName,
      facultyId: c.facultyId,
      facultyCode: facDash.faculty?.facultyCode ?? c.facultyId,
      facultyName: c.facultyName,
      degreeLevel: c.degreeLevel,
      programType: c.programType,
      totalApplicableIndicators: c.totalApplicableIndicators,
      recordedActualCount: c.recordedActualCount,
      achievedCount: c.achievedCount,
      notAchievedCount: c.notAchievedCount,
      pendingCount: c.pendingCount,
      targetNotSetCount: c.targetNotSetCount,
      selectedIndicatorActualNumeric: c.selectedIndicatorActualNumeric,
      selectedIndicatorTargetNumeric: c.selectedIndicatorTargetNumeric,
      selectedIndicatorActualDisplay: c.selectedIndicatorActualDisplay,
      selectedIndicatorTargetDisplay: c.selectedIndicatorTargetDisplay,
      selectedIndicatorGapDisplay: '—',
      selectedIndicatorStatus: c.selectedIndicatorStatus,
      evidenceCount: c.evidenceCount,
      verifiedEvidenceCount: c.verifiedEvidenceCount,
      distinctPublicationsCount: pubByCurMap.get(c.curriculumId) ?? 0,
    }));

    scopeSummary = facDash.faculty
      ? `ระดับคณะ: ${facDash.faculty.facultyCode} · ${facDash.faculty.facultyNameTH} (${facDash.curriculaCount} หลักสูตร)`
      : 'ระดับคณะ (ยังไม่พบคณะที่เลือกในปีการศึกษานี้)';

    kpis = [
      {
        label: 'หลักสูตรในสังกัดคณะ',
        value: `${facDash.curriculaCount}`,
        sublabel: facDash.faculty?.facultyCode ?? '—',
        tone: 'indigo',
      },
      {
        label: 'ตัวชี้วัดระดับคณะบรรลุเป้าหมาย',
        value: `${facDash.summary.counts.achievedCount} / ${facDash.summary.counts.totalApplicable}`,
        sublabel: `ยังไม่บรรลุ ${facDash.summary.counts.notAchievedCount} · รอผล ${facDash.summary.counts.pendingCount}`,
        tone: 'emerald',
      },
      {
        label: 'ผลงานวิจัย/ตีพิมพ์ของคณะ',
        value: `${facDash.distinctFacultyPublications}`,
        sublabel: 'นับไม่ซ้ำ (Distinct Work)',
        tone: 'sky',
      },
      {
        label: 'เอกสารหลักฐานคณะตรวจแล้ว',
        value: `${facDash.verifiedFacultyEvidenceDocs} / ${facDash.totalFacultyEvidenceDocs}`,
        sublabel: 'เฉพาะเอกสารระดับคณะ/หลักสูตรในสังกัด',
        tone: 'amber',
      },
    ];
    primaryChartTitle = 'เปรียบเทียบผลจริงกับค่าเป้าหมายระดับคณะรายตัวชี้วัด';
    primaryChartData = performanceRows
      .filter((r) => r.actualNumeric !== null || r.targetNumeric !== null)
      .slice(0, 12)
      .map((r) => ({
        label: r.indicatorCode,
        actual: r.actualNumeric,
        target: r.targetNumeric,
      }));
  } else if (templateId === 'curriculum-performance') {
    const activeCurricula = dataset.curriculumYearRecords.filter(
      (c) =>
        c.academicYearId === yearId &&
        c.isActive &&
        (effectiveFilters.facultyIds.length === 0 ||
          effectiveFilters.facultyIds.includes(c.facultyId))
    );
    const chosenCurriculumId =
      effectiveFilters.curriculumIds[0] ?? activeCurricula[0]?.curriculumId ?? '';

    const curDash = getCurriculumDashboard(
      dataset,
      chosenCurriculumId,
      toAnalyticsFilterState(effectiveFilters)
    );

    performanceRows = buildPerformanceRowsForLevel(dataset, 'CURRICULUM', {
      ...effectiveFilters,
      curriculumIds: chosenCurriculumId
        ? [chosenCurriculumId]
        : effectiveFilters.curriculumIds,
    });

    scopeSummary = curDash.curriculum
      ? `ระดับหลักสูตร: ${curDash.curriculum.curriculumCode} · ${curDash.curriculum.curriculumNameTH} (${curDash.facultyName})`
      : 'ระดับหลักสูตร (ยังไม่พบหลักสูตรที่เลือกในปีการศึกษานี้)';

    kpis = [
      {
        label: 'ระดับปริญญา / ประเภท',
        value: curDash.curriculum?.degreeLevel ?? '—',
        sublabel: curDash.curriculum?.programType ?? '—',
        tone: 'indigo',
      },
      {
        label: 'ตัวชี้วัดบรรลุเป้าหมาย',
        value: `${curDash.summary.counts.achievedCount} / ${curDash.summary.counts.totalApplicable}`,
        sublabel: `ยังไม่บรรลุ ${curDash.summary.counts.notAchievedCount} · รอผล ${curDash.summary.counts.pendingCount}`,
        tone: 'emerald',
      },
      {
        label: 'ผลงานตีพิมพ์หลักสูตร',
        value: `${curDash.distinctCurriculumPublications}`,
        sublabel: 'นับผลงานไม่ซ้ำ',
        tone: 'sky',
      },
      {
        label: 'หลักฐานประกอบตรวจแล้ว',
        value: `${curDash.verifiedCurriculumEvidenceDocs} / ${curDash.totalCurriculumEvidenceDocs}`,
        sublabel: 'เฉพาะเอกสารหลักสูตรนี้',
        tone: 'amber',
      },
    ];
    primaryChartTitle = 'เปรียบเทียบผลจริงกับค่าเป้าหมายเฉพาะหลักสูตรรายตัวชี้วัด';
    primaryChartData = performanceRows
      .filter((r) => r.actualNumeric !== null || r.targetNumeric !== null)
      .slice(0, 12)
      .map((r) => ({
        label: r.indicatorCode,
        actual: r.actualNumeric,
        target: r.targetNumeric,
      }));
  } else if (templateId === 'comparative') {
    const activeCurricula = dataset.curriculumYearRecords.filter(
      (c) =>
        c.academicYearId === yearId &&
        c.isActive &&
        (effectiveFilters.facultyIds.length === 0 ||
          effectiveFilters.facultyIds.includes(c.facultyId))
    );
    const compareCurriculumIds =
      effectiveFilters.curriculumIds.length > 0
        ? effectiveFilters.curriculumIds
        : activeCurricula.slice(0, 8).map((c) => c.curriculumId);

    const curIndicators = dataset.indicators.filter(
      (i) => i.status === 'active' && i.applicableLevels.includes('CURRICULUM')
    );
    const chosenIndicatorId =
      effectiveFilters.indicatorId !== 'ALL'
        ? effectiveFilters.indicatorId
        : curIndicators[0]?.indicatorId ?? '';

    const comp = getCurriculumComparison(dataset, {
      academicYearId: yearId,
      curriculumIds: compareCurriculumIds,
      indicatorId: chosenIndicatorId,
      trendYearIds: effectiveFilters.comparisonYearIds,
      reportingPeriodId: effectiveFilters.reportingPeriodId,
    });

    compatibilityNote = comp.compatibilityMessageTh;
    if (!comp.compatibilityPassed) {
      limitations.push(`คำเตือนความเข้ากันได้: ${comp.compatibilityMessageTh}`);
    }

    curriculumComparisonRows = comp.entries.map((e) => ({
      curriculumId: e.curriculumId,
      curriculumCode: e.curriculumCode,
      curriculumName: e.curriculumName,
      facultyId: e.facultyId,
      facultyCode: e.facultyCode,
      facultyName: e.facultyName,
      degreeLevel: e.degreeLevel,
      programType: '—',
      totalApplicableIndicators: 1,
      recordedActualCount: e.hasActual ? 1 : 0,
      achievedCount: e.evaluationStatus === 'Achieved' ? 1 : 0,
      notAchievedCount: e.evaluationStatus === 'Not Achieved' ? 1 : 0,
      pendingCount: e.evaluationStatus === 'Pending' ? 1 : 0,
      targetNotSetCount: e.evaluationStatus === 'Target Not Set' ? 1 : 0,
      selectedIndicatorActualNumeric: e.actualNumeric,
      selectedIndicatorTargetNumeric: e.targetNumeric,
      selectedIndicatorActualDisplay: e.actualDisplay,
      selectedIndicatorTargetDisplay: e.targetDisplay,
      selectedIndicatorGapDisplay: e.gap.displayText,
      selectedIndicatorStatus: e.evaluationStatus,
      evidenceCount: e.linkedEvidenceCount,
      verifiedEvidenceCount: 0,
      distinctPublicationsCount: 0,
    }));

    // Also include faculty comparison if role permits
    if (scope.role === 'admin' || scope.role === 'universityExecutive') {
      const univDash = getUniversityDashboard(
        dataset,
        toAnalyticsFilterState(effectiveFilters),
        effectiveFilters.indicatorId !== 'ALL' ? effectiveFilters.indicatorId : undefined
      );
      facultyComparisonRows = univDash.facultyOverviewRows.map((f) => ({
        facultyId: f.facultyId,
        facultyCode: f.facultyCode,
        facultyName: f.facultyName,
        curriculumCount: f.curriculumCount,
        achievedCount: f.achievedIndicatorsCount,
        notAchievedCount: f.notAchievedIndicatorsCount,
        pendingCount: f.pendingIndicatorsCount,
        targetNotSetCount: f.targetNotSetIndicatorsCount,
        selectedIndicatorActualNumeric: f.actualNumeric,
        selectedIndicatorTargetNumeric: f.targetNumeric,
        selectedIndicatorActualDisplay: f.actualDisplay,
        selectedIndicatorTargetDisplay: f.targetDisplay,
        selectedIndicatorStatus: f.evaluationStatus,
        evidenceCount: f.evidenceCount,
        distinctPublicationsCount: 0,
      }));
    }

    performanceRows = buildPerformanceRowsForLevel(dataset, 'CURRICULUM', {
      ...effectiveFilters,
      curriculumIds: compareCurriculumIds,
      indicatorId: chosenIndicatorId || 'ALL',
    });

    scopeSummary = `เปรียบเทียบ ${curriculumComparisonRows.length} หลักสูตร · ตัวชี้วัด ${comp.indicator?.indicatorCode ?? '—'}`;
    kpis = [
      {
        label: 'หลักสูตรที่นำมาเปรียบเทียบ',
        value: `${curriculumComparisonRows.length}`,
        sublabel: comp.indicator?.indicatorCode ?? 'ยังไม่เลือกตัวชี้วัด',
        tone: 'indigo',
      },
      {
        label: 'บรรลุเป้าหมายเฉพาะหลักสูตร',
        value: `${comp.entries.filter((e) => e.evaluationStatus === 'Achieved').length}`,
        sublabel: 'เทียบเป้าหมายของแต่ละหลักสูตรแยกอิสระ',
        tone: 'emerald',
      },
      {
        label: 'ยังไม่บรรลุเป้าหมาย',
        value: `${comp.entries.filter((e) => e.evaluationStatus === 'Not Achieved').length}`,
        sublabel: 'ควรติดตามแผนพัฒนาคุณภาพ',
        tone: 'rose',
      },
      {
        label: 'ข้อมูลไม่ครบ / ยังไม่กำหนดเป้า',
        value: `${comp.entries.filter((e) => !e.hasActual || !e.hasTarget).length}`,
        sublabel: comp.compatibilityPassed ? 'หน่วยนับสอดคล้องกัน' : 'พบหน่วยนับต่างกัน',
        tone: 'amber',
      },
    ];
    primaryChartTitle = `เปรียบเทียบผลจริงและค่าเป้าหมายแยกตามหลักสูตร (${comp.indicator?.indicatorCode ?? ''})`;
    primaryChartData = curriculumComparisonRows.map((c) => ({
      label: c.curriculumCode,
      actual: c.selectedIndicatorActualNumeric,
      target: c.selectedIndicatorTargetNumeric,
    }));
  } else if (templateId === 'research-publication') {
    const pubAnalytics = getPublicationAnalytics(
      dataset,
      toAnalyticsFilterState(effectiveFilters)
    );
    limitations.push(pubBundle.deduplicationRule);
    scopeSummary = `ผลงานวิจัยและตีพิมพ์ทางวิชาการ (${pubBundle.rows.length} ผลงานไม่ซ้ำ)`;

    const filteredCatId = effectiveFilters.publicationCategoryId;
    const categoryFilteredPubs = pubAnalytics.filteredPublications.filter(
      (p) => filteredCatId === 'ALL' || p.categoryId === filteredCatId
    );

    facultyComparisonRows = pubAnalytics.byFaculty.map((f) => {
      const facFilteredPubs = categoryFilteredPubs.filter((p) =>
        p.facultyIds.includes(f.facultyId)
      );
      const distinctCount =
        filteredCatId === 'ALL' ? f.distinctCount : facFilteredPubs.length;
      const coAuthoredCount =
        filteredCatId === 'ALL'
          ? f.coAuthoredCount
          : facFilteredPubs.filter((p) => p.facultyIds.length > 1).length;
      return {
        facultyId: f.facultyId,
        facultyCode: f.facultyCode,
        facultyName: f.facultyName,
        curriculumCount: 0,
        achievedCount: 0,
        notAchievedCount: 0,
        pendingCount: 0,
        targetNotSetCount: 0,
        selectedIndicatorActualNumeric: distinctCount,
        selectedIndicatorTargetNumeric: null,
        selectedIndicatorActualDisplay: `${distinctCount} ผลงาน`,
        selectedIndicatorTargetDisplay: `ร่วมข้ามคณะ ${coAuthoredCount}`,
        selectedIndicatorStatus: 'Not Applicable',
        evidenceCount: 0,
        distinctPublicationsCount: distinctCount,
      };
    });

    curriculumComparisonRows = pubAnalytics.byCurriculum.map((c) => {
      const curFilteredPubs = categoryFilteredPubs.filter((p) =>
        p.curriculumIds.includes(c.curriculumId)
      );
      const distinctCount =
        filteredCatId === 'ALL' ? c.distinctCount : curFilteredPubs.length;
      const coAuthoredCount =
        filteredCatId === 'ALL'
          ? c.coAuthoredCount
          : curFilteredPubs.filter((p) => p.curriculumIds.length > 1).length;
      return {
        curriculumId: c.curriculumId,
        curriculumCode: c.curriculumCode,
        curriculumName: c.curriculumName,
        facultyId: c.facultyId,
        facultyCode: c.facultyId,
        facultyName: c.facultyName,
        degreeLevel: '—',
        programType: '—',
        totalApplicableIndicators: 0,
        recordedActualCount: 0,
        achievedCount: 0,
        notAchievedCount: 0,
        pendingCount: 0,
        targetNotSetCount: 0,
        selectedIndicatorActualNumeric: distinctCount,
        selectedIndicatorTargetNumeric: null,
        selectedIndicatorActualDisplay: `${distinctCount} ผลงาน`,
        selectedIndicatorTargetDisplay: `ร่วมข้ามหลักสูตร ${coAuthoredCount}`,
        selectedIndicatorGapDisplay: '—',
        selectedIndicatorStatus: null,
        evidenceCount: 0,
        verifiedEvidenceCount: 0,
        distinctPublicationsCount: distinctCount,
      };
    });

    kpis = [
      {
        label: 'ผลงานไม่ซ้ำทั้งหมด (Distinct)',
        value: `${pubBundle.rows.length}`,
        sublabel: 'นับ 1 รายการต่อผลงาน',
        tone: 'indigo',
      },
      {
        label: 'ผู้แต่งร่วมข้ามคณะ',
        value: `${pubBundle.rows.filter((r) => r.isCoAuthoredAcrossFaculties).length}`,
        sublabel: 'ไม่แบ่งเศษส่วนคะแนนอัตโนมัติ',
        tone: 'sky',
      },
      {
        label: 'ผู้แต่งร่วมข้ามหลักสูตร',
        value: `${pubBundle.rows.filter((r) => r.isCoAuthoredAcrossCurricula).length}`,
        sublabel: 'เชื่อมโยงทุกหลักสูตรที่มีส่วนร่วม',
        tone: 'emerald',
      },
      {
        label: 'รายการแจ้งเตือนอาจซ้ำซ้อน',
        value: `${pubBundle.duplicateNotes.length}`,
        sublabel: 'ตรวจสอบชื่อผลงานและ DOI',
        tone: pubBundle.duplicateNotes.length > 0 ? 'rose' : 'emerald',
      },
    ];
    primaryChartTitle = 'จำนวนผลงานตีพิมพ์แยกตามประเภทผลงาน (Dynamic Categories)';
    primaryChartData = pubBundle.categorySummary.map((c) => ({
      label: c.categoryCode,
      count: c.distinctCount,
    }));
  } else if (templateId === 'evidence-completeness') {
    const levelsToInclude: IndicatorOrgLevel[] =
      effectiveFilters.level !== 'ALL'
        ? [effectiveFilters.level]
        : scope.role === 'admin' || scope.role === 'universityExecutive'
          ? ['UNIVERSITY', 'FACULTY', 'CURRICULUM']
          : scope.role === 'facultyExecutive'
            ? ['FACULTY', 'CURRICULUM']
            : ['CURRICULUM'];

    performanceRows = levelsToInclude.flatMap((lv) =>
      buildPerformanceRowsForLevel(dataset, lv, effectiveFilters)
    );
    scopeSummary = `ความครบถ้วนของเอกสารหลักฐาน (${evBundle.summary.totalActive} เอกสารที่ใช้งานอยู่)`;
    kpis = [
      {
        label: 'เอกสารที่ใช้งานทั้งหมด',
        value: `${evBundle.summary.totalActive}`,
        sublabel: `ไม่รวมเอกสารถูกปิดใช้งาน (Inactive)`,
        tone: 'indigo',
      },
      {
        label: 'ตรวจสอบแล้ว / จัดเก็บถาวร',
        value: `${evBundle.summary.verified + evBundle.summary.archived}`,
        sublabel: `Verified ${evBundle.summary.verified} · Archived ${evBundle.summary.archived}`,
        tone: 'emerald',
      },
      {
        label: 'รอตรวจ / ส่งคืนแก้ไข',
        value: `${evBundle.summary.submitted} / ${evBundle.summary.returned}`,
        sublabel: `ฉบับร่าง (Draft) ${evBundle.summary.draft}`,
        tone: 'amber',
      },
      {
        label: 'ขาดหลักฐานบังคับ / ยังไม่ผูกเชื่อม',
        value: `${evBundle.summary.missingRequired} / ${evBundle.summary.unlinked}`,
        sublabel: 'เชื่อมโยงจาก Module 6',
        tone: evBundle.summary.missingRequired > 0 ? 'rose' : 'sky',
      },
    ];
    primaryChartTitle = 'จำนวนเอกสารหลักฐานแยกตามสถานะการตรวจสอบ';
    primaryChartData = [
      { label: 'Verified', count: evBundle.summary.verified },
      { label: 'Submitted', count: evBundle.summary.submitted },
      { label: 'Returned', count: evBundle.summary.returned },
      { label: 'Draft', count: evBundle.summary.draft },
      { label: 'Archived', count: evBundle.summary.archived },
      { label: 'Unlinked', count: evBundle.summary.unlinked },
    ];
  } else {
    // HISTORICAL MULTI-YEAR REPORT
    const sortedYears = [...dataset.academicYears].sort((a, b) => a.year - b.year);
    const chosenYears =
      effectiveFilters.comparisonYearIds.length > 0
        ? sortedYears.filter((y) =>
            effectiveFilters.comparisonYearIds.includes(y.academicYearId)
          )
        : sortedYears.slice(-4);

    academicYearIds = chosenYears.map((y) => y.academicYearId);
    academicYearLabel =
      chosenYears.length > 0
        ? `ปีการศึกษา ${chosenYears.map((y) => `พ.ศ. ${y.year}`).join(' – ')}`
        : 'ยังไม่พบปีการศึกษา';

    const targetLevel: IndicatorOrgLevel =
      effectiveFilters.level !== 'ALL'
        ? effectiveFilters.level
        : scope.role === 'facultyExecutive'
          ? 'FACULTY'
          : scope.role === 'curriculumExecutive'
            ? 'CURRICULUM'
            : 'UNIVERSITY';

    const allYearPerfRows: ReportPerformanceRow[] = [];

    historicalRows = chosenYears.map((y) => {
      const yRows = buildPerformanceRowsForLevel(
        dataset,
        targetLevel,
        effectiveFilters,
        y.academicYearId
      );
      allYearPerfRows.push(...yRows);

      const yFacs = dataset.facultyYearRecords.filter(
        (f) => f.academicYearId === y.academicYearId && f.isActive
      );
      const yCurs = dataset.curriculumYearRecords.filter(
        (c) => c.academicYearId === y.academicYearId && c.isActive
      );
      const yPubs = new Set(
        dataset.publications
          .filter(
            (p) => p.academicYearId === y.academicYearId && p.status === 'active'
          )
          .map((p) => p.publicationId)
      );
      const yVerifiedEv = dataset.evidenceDocuments.filter(
        (e) =>
          e.academicYearId === y.academicYearId &&
          (e.status === 'Verified' || e.status === 'Archived')
      ).length;

      const modifiedAfterReopenCount = yRows.filter(
        (r) => r.modifiedAfterReopen
      ).length;

      return {
        academicYearId: y.academicYearId,
        academicYearBE: y.year,
        yearStatus: y.status,
        reopenedAtText: y.reopenedAt ? formatThaiDateTime(y.reopenedAt) : '—',
        reopenReason: y.reopenReason || '—',
        activeFacultiesCount: yFacs.length,
        activeCurriculaCount: yCurs.length,
        historicalStructureLabel: `${yFacs.length} คณะ · ${yCurs.length} หลักสูตร (โครงสร้างปี พ.ศ. ${y.year})`,
        totalApplicableIndicators: yRows.length,
        achievedCount: yRows.filter((r) => r.evaluationStatus === 'Achieved').length,
        notAchievedCount: yRows.filter((r) => r.evaluationStatus === 'Not Achieved')
          .length,
        pendingCount: yRows.filter((r) => r.evaluationStatus === 'Pending').length,
        targetNotSetCount: yRows.filter(
          (r) => r.evaluationStatus === 'Target Not Set'
        ).length,
        distinctPublicationsCount: yPubs.size,
        verifiedEvidenceCount: yVerifiedEv,
        modifiedAfterReopenCount,
      };
    });

    performanceRows = allYearPerfRows;
    scopeSummary = `เปรียบเทียบย้อนหลัง ${chosenYears.length} ปีการศึกษา (ระดับ ${targetLevel})`;
    const totalReopenModified = allYearPerfRows.filter(
      (r) => r.modifiedAfterReopen
    ).length;

    kpis = [
      {
        label: 'จำนวนปีการศึกษาที่วิเคราะห์',
        value: `${chosenYears.length} ปี (พ.ศ.)`,
        sublabel: 'รักษาโครงสร้างคณะ/หลักสูตรตามปีเดิม',
        tone: 'indigo',
      },
      {
        label: 'รายการผลดำเนินงานทั้งหมด',
        value: `${allYearPerfRows.length}`,
        sublabel: `บรรลุเป้าหมายรวม ${allYearPerfRows.filter((r) => r.evaluationStatus === 'Achieved').length} รายการ`,
        tone: 'emerald',
      },
      {
        label: 'ปีที่เคยเปิดแก้ไขหลังปิดปี (Reopened)',
        value: `${chosenYears.filter((y) => y.status === 'Reopened' || Boolean(y.reopenedAt)).length}`,
        sublabel: 'ตรวจสอบจาก academicYears.reopenedAt',
        tone: 'amber',
      },
      {
        label: 'รายการที่แก้ไขหลัง Reopen',
        value: `${totalReopenModified}`,
        sublabel: 'ติดสัญลักษณ์แจ้งเตือนในตารางและไฟล์ส่งออก',
        tone: totalReopenModified > 0 ? 'rose' : 'sky',
      },
    ];
    primaryChartTitle = 'แนวโน้มจำนวนตัวชี้วัดที่บรรลุและยังไม่บรรลุเป้าหมายรายปีการศึกษา (พ.ศ.)';
    primaryChartData = historicalRows.map((h) => ({
      label: `พ.ศ. ${h.academicYearBE}`,
      count: h.achievedCount,
      secondaryCount: h.notAchievedCount,
    }));
  }

  // Collect reopened modification notes across all included performance rows
  const reopenedModificationNotes = performanceRows
    .filter((r) => r.modifiedAfterReopen)
    .map(
      (r) =>
        `ปี พ.ศ. ${r.academicYearBE} · [${r.indicatorCode}] ${r.curriculumName || r.facultyName || 'ระดับมหาวิทยาลัย'} — มีการแก้ไขข้อมูลหลังจากเปิดปีการศึกษาใหม่ (Reopened)`
    );

  if (reopenedModificationNotes.length > 0) {
    limitations.push(
      `พบข้อมูลที่มีการปรับปรุงหลังจากการเปิดปีการศึกษาใหม่ (Authorized Reopening) จำนวน ${reopenedModificationNotes.length} รายการ`
    );
  }

  return {
    templateId,
    templateNumber: meta.templateNumber,
    titleTH: meta.titleTH,
    titleEN: meta.titleEN,
    academicYearLabel,
    academicYearIds,
    scopeSummary,
    generatedAtIso,
    generatedAtDisplayTH,
    generatedByName: user.displayName || user.email,
    generatedByEmail: user.email,
    generatedByRole: scope.role,
    activeFilters,
    filtersSnapshot: effectiveFilters,
    recommendedOrientation:
      params.settings?.defaultPageOrientation ?? meta.defaultOrientation,
    kpis,
    performanceRows,
    facultyComparisonRows,
    curriculumComparisonRows,
    publicationRows: pubBundle.rows,
    publicationCategorySummary: pubBundle.categorySummary,
    evidenceRows: evBundle.rows,
    evidenceSummary: evBundle.summary,
    historicalRows,
    primaryChartTitle,
    primaryChartData,
    secondaryChartTitle,
    secondaryChartData,
    compatibilityNote,
    duplicateReviewNotes: pubBundle.duplicateNotes,
    reopenedModificationNotes,
    dataSources,
    limitations,
  };
}

// ==================== FILE NAMING & EXCEL MULTI-WORKSHEET EXPORT ====================

export function buildExportFileName(
  report: GeneratedReportDocument,
  ext: 'xlsx' | 'pdf' | 'html',
  settings?: SystemSettingsDoc | null
): string {
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const yearToken = report.academicYearIds.join('-') || 'ALL';
  const pattern =
    settings?.exportFileNamePattern?.trim() || 'CQM_{REPORT}_{YEAR}_{DATE}';
  const safeBase = pattern
    .replace('{REPORT}', report.templateId)
    .replace('{YEAR}', yearToken)
    .replace('{DATE}', dateStamp)
    .replace(/[^a-zA-Z0-9_\-\u0E00-\u0E7F]/g, '_');
  return `${safeBase}.${ext}`;
}

function autoSizeWorksheet(ws: XLSX.WorkSheet, rows: Record<string, unknown>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  ws['!cols'] = headers.map((h) => {
    let maxLen = h.length + 4;
    for (const row of rows.slice(0, 200)) {
      const val = row[h];
      const strLen = val === null || val === undefined ? 0 : String(val).length;
      if (strLen + 3 > maxLen) maxLen = strLen + 3;
    }
    return { wch: Math.min(Math.max(maxLen, 14), 52) };
  });
}

export function exportReportToExcel(
  report: GeneratedReportDocument,
  settings?: SystemSettingsDoc | null
): { fileName: string; rowCount: number } {
  const wb = XLSX.utils.book_new();
  let totalRows = 0;

  // 1. Summary & Metadata Worksheet (Always Included)
  const summaryRows: Array<Record<string, string | number>> = [
    { หัวข้อ: 'ชื่อระบบ', รายละเอียด: settings?.systemName || 'Curriculum Quality Monitoring System' },
    { หัวข้อ: 'สถาบัน / มหาวิทยาลัย', รายละเอียด: settings?.universityName || 'มหาวิทยาลัย' },
    { หัวข้อ: 'รายงาน', รายละเอียด: `${report.titleTH} (${report.titleEN})` },
    { หัวข้อ: 'ปีการศึกษา', รายละเอียด: report.academicYearLabel },
    { หัวข้อ: 'ขอบเขตข้อมูล (RBAC Scope)', รายละเอียด: report.scopeSummary },
    { หัวข้อ: 'วันที่สร้างรายงาน', รายละเอียด: report.generatedAtDisplayTH },
    { หัวข้อ: 'ผู้สร้างรายงาน', รายละเอียด: `${report.generatedByName} (${report.generatedByEmail})` },
    { หัวข้อ: 'บทบาท', รายละเอียด: ROLE_LABEL_TH[report.generatedByRole] },
    {
      หัวข้อ: 'ตัวกรองที่ใช้งาน',
      รายละเอียด:
        report.activeFilters.length > 0
          ? report.activeFilters.map((f) => `${f.labelTH}: ${f.valueTH}`).join(' | ')
          : 'ไม่มีตัวกรองเพิ่มเติม',
    },
    { หัวข้อ: '--- สรุปตัวเลขหลัก (KPIs) ---', รายละเอียด: '' },
    ...report.kpis.map((k) => ({
      หัวข้อ: k.label,
      รายละเอียด: k.sublabel ? `${k.value} (${k.sublabel})` : k.value,
    })),
    { หัวข้อ: '--- หมายเหตุและข้อจำกัด ---', รายละเอียด: '' },
    ...report.limitations.map((lim, idx) => ({
      หัวข้อ: `หมายเหตุ ${idx + 1}`,
      รายละเอียด: lim,
    })),
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  autoSizeWorksheet(wsSummary, summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // 2. Performance Worksheet (Included when performance rows exist)
  if (report.performanceRows.length > 0) {
    const perfSheetRows = report.performanceRows.map((r) => ({
      'ปีการศึกษา (พ.ศ.)': r.academicYearBE,
      ระดับ: r.level,
      รหัสคณะ: r.facultyCode,
      ชื่อคณะ: r.facultyName,
      รหัสหลักสูตร: r.curriculumCode,
      ชื่อหลักสูตร: r.curriculumName,
      รหัสตัวชี้วัด: r.indicatorCode,
      ชื่อตัวชี้วัด: r.indicatorName,
      หมวดหมู่: r.categoryName,
      หน่วยนับ: r.unitName,
      'ค่าเป้าหมาย (ตัวเลข)': r.targetNumeric ?? '',
      'ค่าเป้าหมาย (แสดงผล)': r.targetDisplay,
      'ผลจริง (ตัวเลข)': r.actualNumeric ?? '',
      'ผลจริง (แสดงผล)': r.actualDisplay,
      ส่วนต่าง: r.gapDisplay,
      สถานะผลประเมิน: STATUS_TH_MAP[r.evaluationStatus] ?? r.evaluationStatus,
      สถานะตรวจสอบบันทึก: r.verificationStatus,
      สถานะหลักฐาน: r.evidenceCompleteness,
      'จำนวนหลักฐานที่ตรวจแล้ว': r.verifiedEvidenceCount,
      รอบรายงาน: r.reportingPeriodName,
      'แก้ไขหลัง Reopen': r.modifiedAfterReopen ? 'ใช่ (Modified After Reopen)' : 'ไม่',
    }));
    totalRows += perfSheetRows.length;
    const wsPerf = XLSX.utils.json_to_sheet(perfSheetRows);
    autoSizeWorksheet(wsPerf, perfSheetRows);
    XLSX.utils.book_append_sheet(wb, wsPerf, 'Performance');
  }

  // 3. Faculty Comparison Worksheet
  if (report.facultyComparisonRows.length > 0) {
    const facRows = report.facultyComparisonRows.map((f) => ({
      รหัสคณะ: f.facultyCode,
      ชื่อคณะ: f.facultyName,
      จำนวนหลักสูตร: f.curriculumCount,
      'ตัวชี้วัดบรรลุเป้าหมาย': f.achievedCount,
      'ยังไม่บรรลุเป้าหมาย': f.notAchievedCount,
      รอข้อมูล: f.pendingCount,
      ยังไม่กำหนดเป้า: f.targetNotSetCount,
      'ค่าเป้าหมาย (ตัวชี้วัดหลัก)': f.selectedIndicatorTargetNumeric ?? f.selectedIndicatorTargetDisplay,
      'ผลจริง (ตัวชี้วัดหลัก)': f.selectedIndicatorActualNumeric ?? f.selectedIndicatorActualDisplay,
      สถานะตัวชี้วัดหลัก: STATUS_TH_MAP[f.selectedIndicatorStatus] ?? f.selectedIndicatorStatus,
      จำนวนเอกสารหลักฐาน: f.evidenceCount,
      'จำนวนผลงานตีพิมพ์ (Distinct)': f.distinctPublicationsCount,
    }));
    totalRows += facRows.length;
    const wsFac = XLSX.utils.json_to_sheet(facRows);
    autoSizeWorksheet(wsFac, facRows);
    XLSX.utils.book_append_sheet(wb, wsFac, 'Faculty Comparison');
  }

  // 4. Curriculum Comparison Worksheet
  if (report.curriculumComparisonRows.length > 0) {
    const curRows = report.curriculumComparisonRows.map((c) => ({
      รหัสหลักสูตร: c.curriculumCode,
      ชื่อหลักสูตร: c.curriculumName,
      คณะ: c.facultyName,
      ระดับปริญญา: c.degreeLevel,
      จำนวนตัวชี้วัดทั้งหมด: c.totalApplicableIndicators,
      บรรลุเป้าหมาย: c.achievedCount,
      ยังไม่บรรลุ: c.notAchievedCount,
      รอข้อมูล: c.pendingCount,
      ยังไม่กำหนดเป้า: c.targetNotSetCount,
      'ค่าเป้าหมาย (ตัวชี้วัดที่เลือก)': c.selectedIndicatorTargetNumeric ?? c.selectedIndicatorTargetDisplay,
      'ผลจริง (ตัวชี้วัดที่เลือก)': c.selectedIndicatorActualNumeric ?? c.selectedIndicatorActualDisplay,
      ส่วนต่าง: c.selectedIndicatorGapDisplay,
      สถานะ: c.selectedIndicatorStatus
        ? STATUS_TH_MAP[c.selectedIndicatorStatus] ?? c.selectedIndicatorStatus
        : '—',
      เอกสารหลักฐาน: c.evidenceCount,
      ผลงานตีพิมพ์: c.distinctPublicationsCount,
    }));
    totalRows += curRows.length;
    const wsCur = XLSX.utils.json_to_sheet(curRows);
    autoSizeWorksheet(wsCur, curRows);
    XLSX.utils.book_append_sheet(wb, wsCur, 'Curriculum Comparison');
  }

  // 5. Publications Worksheet
  if (
    report.publicationRows.length > 0 ||
    report.templateId === 'research-publication'
  ) {
    const pubRows = report.publicationRows.map((p) => ({
      รหัสผลงาน: p.publicationId,
      'ปีการศึกษา (พ.ศ.)': p.academicYearBE,
      ชื่อผลงาน: p.title,
      ประเภทผลงาน: p.categoryName,
      ผู้แต่ง: p.authors,
      แหล่งเผยแพร่: p.venue,
      'DOI / อ้างอิง': p.doiOrReference,
      คณะที่เกี่ยวข้อง: p.facultyNames,
      หลักสูตรที่เกี่ยวข้อง: p.curriculumNames,
      ร่วมข้ามคณะ: p.isCoAuthoredAcrossFaculties ? 'ใช่' : 'ไม่',
      ร่วมข้ามหลักสูตร: p.isCoAuthoredAcrossCurricula ? 'ใช่' : 'ไม่',
      การตรวจสอบซ้ำซ้อน: p.duplicateFlag || 'ปกติ',
    }));
    totalRows += pubRows.length;
    const wsPub = XLSX.utils.json_to_sheet(
      pubRows.length > 0 ? pubRows : [{ หมายเหตุ: 'ไม่พบข้อมูลผลงานตีพิมพ์ตามตัวกรองที่เลือก' }]
    );
    autoSizeWorksheet(wsPub, pubRows);
    XLSX.utils.book_append_sheet(wb, wsPub, 'Publications');
  }

  // 6. Evidence Worksheet
  if (
    report.evidenceRows.length > 0 ||
    report.templateId === 'evidence-completeness'
  ) {
    const evRows = report.evidenceRows.map((e) => ({
      รหัสเอกสาร: e.evidenceId,
      'ปีการศึกษา (พ.ศ.)': e.academicYearId,
      ชื่อเอกสาร: e.documentName,
      หมวดหมู่: e.categoryName,
      ระดับ: e.level,
      หน่วยงาน: e.scopeLabel,
      สถานะ: e.status,
      เวอร์ชันปัจจุบัน: e.currentVersionNumber,
      จำนวนตัวชี้วัดที่เชื่อมโยง: e.linkedIndicatorCount,
      จำนวนผลดำเนินงานที่เชื่อมโยง: e.linkedPerformanceCount,
      ผู้อัปโหลด: e.uploadedByEmail,
      อัปเดตล่าสุด: e.updatedAtText,
    }));
    totalRows += evRows.length;
    const wsEv = XLSX.utils.json_to_sheet(
      evRows.length > 0 ? evRows : [{ หมายเหตุ: 'ไม่พบเอกสารหลักฐานตามตัวกรองที่เลือก' }]
    );
    autoSizeWorksheet(wsEv, evRows);
    XLSX.utils.book_append_sheet(wb, wsEv, 'Evidence');
  }

  // 7. Historical Data Worksheet
  if (report.historicalRows.length > 0) {
    const histRows = report.historicalRows.map((h) => ({
      'ปีการศึกษา (พ.ศ.)': h.academicYearBE,
      สถานะปีการศึกษา: h.yearStatus,
      โครงสร้างตามปีเดิม: h.historicalStructureLabel,
      'จำนวนตัวชี้วัดที่เกี่ยวข้อง': h.totalApplicableIndicators,
      บรรลุเป้าหมาย: h.achievedCount,
      ยังไม่บรรลุ: h.notAchievedCount,
      รอผลจริง: h.pendingCount,
      ยังไม่กำหนดเป้า: h.targetNotSetCount,
      'ผลงานตีพิมพ์ (Distinct)': h.distinctPublicationsCount,
      หลักฐานตรวจแล้ว: h.verifiedEvidenceCount,
      'วันที่ Reopen': h.reopenedAtText,
      เหตุผลการเปิดปีใหม่: h.reopenReason,
      'รายการแก้ไขหลัง Reopen': h.modifiedAfterReopenCount,
    }));
    totalRows += histRows.length;
    const wsHist = XLSX.utils.json_to_sheet(histRows);
    autoSizeWorksheet(wsHist, histRows);
    XLSX.utils.book_append_sheet(wb, wsHist, 'Historical Data');
  }

  const fileName = buildExportFileName(report, 'xlsx', settings);
  XLSX.writeFile(wb, fileName, { bookType: 'xlsx', compression: true });
  return { fileName, rowCount: totalRows };
}

// ==================== THAI A4 PDF PRINT & PRINTABLE HTML EXPORT ====================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function triggerReportPdfPrint(orientation: PageOrientation): void {
  const safeOrientation: PageOrientation =
    orientation === 'portrait' ? 'portrait' : 'landscape';
  const styleId = 'cqm-dynamic-print-page-style';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { @page { size: A4 ${safeOrientation}; margin: 12mm 10mm 14mm 10mm; } }`;
  window.print();
}

export function downloadPrintableReportHtml(
  report: GeneratedReportDocument,
  orientation: PageOrientation,
  settings?: SystemSettingsDoc | null
): { fileName: string; rowCount: number } {
  const safeOrientation: PageOrientation =
    orientation === 'portrait' ? 'portrait' : 'landscape';
  const universityName = settings?.universityName || 'มหาวิทยาลัย';
  const headerNote = settings?.reportHeaderText || report.titleEN;
  const footerNote =
    settings?.reportFooterText ||
    'เอกสารรายงานจากระบบติดตามคุณภาพหลักสูตร (Curriculum Quality Monitoring System)';

  const kpiCardsHtml = report.kpis
    .map(
      (k) =>
        `<div class="kpi"><div class="kpi-label">${escapeHtml(k.label)}</div><div class="kpi-val">${escapeHtml(k.value)}</div><div class="kpi-sub">${escapeHtml(k.sublabel || '')}</div></div>`
    )
    .join('');

  const perfTableHtml =
    report.performanceRows.length > 0
      ? `<h2>ตารางผลการดำเนินงานรายตัวชี้วัด (${report.performanceRows.length} รายการ)</h2>
        <table>
          <thead><tr><th>ปี (พ.ศ.)</th><th>หน่วยงาน</th><th>ตัวชี้วัด</th><th>เป้าหมาย</th><th>ผลจริง</th><th>ส่วนต่าง</th><th>สถานะประเมิน</th><th>หลักฐาน</th></tr></thead>
          <tbody>
            ${report.performanceRows
              .map(
                (r) => `<tr>
                  <td>${r.academicYearBE}</td>
                  <td>${escapeHtml(r.curriculumName || r.facultyName || 'ระดับมหาวิทยาลัย')}</td>
                  <td><strong>${escapeHtml(r.indicatorCode)}</strong> ${escapeHtml(r.indicatorName)}${r.modifiedAfterReopen ? ' <span class="badge-warn">[แก้ไขหลัง Reopen]</span>' : ''}</td>
                  <td>${escapeHtml(r.targetDisplay)}</td>
                  <td>${escapeHtml(r.actualDisplay)}</td>
                  <td>${escapeHtml(r.gapDisplay)}</td>
                  <td>${escapeHtml(STATUS_TH_MAP[r.evaluationStatus] ?? r.evaluationStatus)}</td>
                  <td>${escapeHtml(r.evidenceCompleteness)} (${r.verifiedEvidenceCount}/${r.linkedEvidenceCount})</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const pubTableHtml =
    report.publicationRows.length > 0
      ? `<h2>รายการผลงานวิจัยและตีพิมพ์ทางวิชาการ (${report.publicationRows.length} ผลงานไม่ซ้ำ)</h2>
        <table>
          <thead><tr><th>ปี (พ.ศ.)</th><th>ชื่อผลงาน</th><th>ประเภท</th><th>ผู้แต่ง</th><th>คณะ / หลักสูตร</th><th>การตรวจซ้ำ</th></tr></thead>
          <tbody>
            ${report.publicationRows
              .map(
                (p) => `<tr>
                  <td>${p.academicYearBE}</td>
                  <td>${escapeHtml(p.title)}</td>
                  <td>${escapeHtml(p.categoryName)}</td>
                  <td>${escapeHtml(p.authors)}</td>
                  <td>${escapeHtml(p.facultyNames)}${p.curriculumNames ? ` / ${escapeHtml(p.curriculumNames)}` : ''}</td>
                  <td>${escapeHtml(p.duplicateFlag || 'ปกติ')}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const evTableHtml =
    report.evidenceRows.length > 0
      ? `<h2>รายการเอกสารหลักฐาน (${report.evidenceRows.length} เอกสาร)</h2>
        <table>
          <thead><tr><th>รหัส</th><th>ชื่อเอกสาร</th><th>หมวดหมู่</th><th>หน่วยงาน</th><th>สถานะ</th><th>เชื่อมตัวชี้วัด/ผล</th></tr></thead>
          <tbody>
            ${report.evidenceRows
              .map(
                (e) => `<tr>
                  <td>${escapeHtml(e.evidenceId)}</td>
                  <td>${escapeHtml(e.documentName)} (v${escapeHtml(e.currentVersionNumber)})</td>
                  <td>${escapeHtml(e.categoryName)}</td>
                  <td>${escapeHtml(e.scopeLabel)}</td>
                  <td>${escapeHtml(e.status)}</td>
                  <td>${e.linkedIndicatorCount} / ${e.linkedPerformanceCount}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const histTableHtml =
    report.historicalRows.length > 0
      ? `<h2>สรุปเปรียบเทียบประวัติย้อนหลังข้ามปีการศึกษา (${report.historicalRows.length} ปี)</h2>
        <table>
          <thead><tr><th>ปี (พ.ศ.)</th><th>สถานะปี</th><th>โครงสร้างเดิม</th><th>บรรลุ / ไม่บรรลุ / รอผล</th><th>ผลงานตีพิมพ์</th><th>หลักฐานตรวจแล้ว</th><th>แก้ไขหลัง Reopen</th></tr></thead>
          <tbody>
            ${report.historicalRows
              .map(
                (h) => `<tr>
                  <td>${h.academicYearBE}</td>
                  <td>${escapeHtml(h.yearStatus)}</td>
                  <td>${escapeHtml(h.historicalStructureLabel)}</td>
                  <td>${h.achievedCount} / ${h.notAchievedCount} / ${h.pendingCount}</td>
                  <td>${h.distinctPublicationsCount}</td>
                  <td>${h.verifiedEvidenceCount}</td>
                  <td>${h.modifiedAfterReopenCount}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(report.titleTH)} — ${escapeHtml(report.academicYearLabel)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 ${safeOrientation}; margin: 12mm 10mm 14mm 10mm; }
    body { font-family: 'Noto Sans Thai', sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 11px; line-height: 1.45; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    .header h1 { margin: 2px 0; font-size: 17px; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; font-size: 10px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #fff; }
    .kpi-label { font-size: 10px; color: #475569; }
    .kpi-val { font-size: 16px; font-weight: 700; margin: 2px 0; }
    .kpi-sub { font-size: 9px; color: #64748b; }
    h2 { font-size: 13px; margin: 14px 0 6px; border-left: 3px solid #1e40af; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 600; }
    .badge-warn { color: #b45309; font-weight: 700; }
    .footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #cbd5e1; font-size: 9.5px; color: #475569; }
    .print-btn { margin-bottom: 12px; padding: 8px 14px; background: #1e3a8a; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-family: inherit; }
    @media print { .print-btn { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF (A4 ${safeOrientation})</button>
  <div class="header">
    <div>
      <div style="font-size:11px;color:#334155;font-weight:600">${escapeHtml(universityName)} · ${escapeHtml(headerNote)}</div>
      <h1>${escapeHtml(report.titleTH)}</h1>
      <div style="font-size:11px;color:#475569">${escapeHtml(report.titleEN)}</div>
    </div>
    <div style="text-align:right;font-size:10px;color:#334155">
      <div><strong>${escapeHtml(report.academicYearLabel)}</strong></div>
      <div>สร้างเมื่อ: ${escapeHtml(report.generatedAtDisplayTH)}</div>
    </div>
  </div>
  <div class="meta">
    <div><strong>ขอบเขตข้อมูล:</strong> ${escapeHtml(report.scopeSummary)}</div>
    <div><strong>ผู้จัดทำ:</strong> ${escapeHtml(report.generatedByName)} (${escapeHtml(ROLE_LABEL_TH[report.generatedByRole])})</div>
    <div style="grid-column:span 2"><strong>ตัวกรองที่เลือก:</strong> ${escapeHtml(
      report.activeFilters.map((f) => `${f.labelTH}: ${f.valueTH}`).join(' | ') || 'ทั้งหมดตามสิทธิ์'
    )}</div>
  </div>
  <div class="kpis">${kpiCardsHtml}</div>
  ${histTableHtml}
  ${perfTableHtml}
  ${pubTableHtml}
  ${evTableHtml}
  <div class="footer">
    <div><strong>หมายเหตุและข้อจำกัด:</strong> ${escapeHtml(report.limitations.join(' • '))}</div>
    <div style="margin-top:4px">${escapeHtml(footerNote)}</div>
  </div>
</body>
</html>`;

  const fileName = buildExportFileName(report, 'html', settings);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  const rowCount =
    report.performanceRows.length +
    report.publicationRows.length +
    report.evidenceRows.length +
    report.historicalRows.length;

  return { fileName, rowCount };
}

// ==================== EXPORT HISTORY PERSISTENCE ====================

export async function recordReportExportHistory(params: {
  user: AuthenticatedUser;
  report: GeneratedReportDocument;
  fileFormat: ReportExportFormat;
  orientation: PageOrientation | 'n/a';
  fileName: string;
  rowCount: number;
  status: 'COMPLETED' | 'FAILED';
}): Promise<string> {
  const firestore = requireDb();
  const { user, report, fileFormat, orientation, fileName, rowCount, status } = params;
  const exportId = `EXP_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const filtersJson = JSON.stringify(report.activeFilters).slice(0, 2900);
  const academicYearId =
    report.academicYearIds.join('-').slice(0, 60) || 'ALL';

  await setDoc(doc(firestore, 'reportExportHistory', exportId), {
    exportId,
    reportType: report.templateId,
    reportTitle: report.titleTH.slice(0, 240),
    academicYearId,
    scopeSummary: report.scopeSummary.slice(0, 290),
    filtersJson,
    fileFormat,
    orientation,
    fileName: fileName.slice(0, 195),
    rowCount: Math.max(0, Math.floor(rowCount)),
    status,
    generatedByUid: user.uid,
    generatedByName: (user.displayName || user.email).slice(0, 145),
    generatedByEmail: user.email,
    generatedByRole: user.role,
    generatedAt: serverTimestamp(),
  });

  // Also record REPORT_EXPORTED in immutable auditLogs
  const auditId = `AUD_EXP_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  try {
    await setDoc(doc(firestore, 'auditLogs', auditId), {
      action: 'REPORT_EXPORTED',
      actorUid: user.uid,
      actorEmail: user.email,
      entityType: 'reportExportHistory',
      entityId: exportId,
      academicYearId: academicYearId.slice(0, 16),
      summary: `ส่งออกรายงาน ${report.titleTH} (${fileFormat}) — ${fileName}`.slice(0, 295),
      newValue: filtersJson.slice(0, 1900),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log fallback if transient network issue
  }

  return exportId;
}

export async function listScopedExportHistory(
  user: AuthenticatedUser
): Promise<ReportExportHistoryDoc[]> {
  const firestore = requireDb();
  const ref = collection(firestore, 'reportExportHistory');
  const q =
    user.role === 'admin'
      ? query(ref)
      : query(ref, where('generatedByUid', '==', user.uid));

  const snap = await getDocs(q);
  const items = snap.docs.map((d) => d.data() as ReportExportHistoryDoc);
  return items.sort((a, b) => {
    const aMs = a.generatedAt ? a.generatedAt.toMillis() : 0;
    const bMs = b.generatedAt ? b.generatedAt.toMillis() : 0;
    return bMs - aMs;
  });
}
