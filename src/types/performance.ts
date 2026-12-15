import type { Timestamp } from 'firebase/firestore';
import type {
  IndicatorOrgLevel,
  TargetValueType,
} from './indicatorTarget';

export type PerformanceRecordStatus =
  | 'Draft'
  | 'PendingReview'
  | 'Submitted'
  | 'Returned';

export type PerformanceEvaluationStatus =
  | 'Achieved'
  | 'Not Achieved'
  | 'Pending'
  | 'Target Not Set'
  | 'Not Applicable';

export type PerformanceSourceType = 'MANUAL' | 'EXCEL_IMPORT';

export type ReportingPeriodType = 'ANNUAL' | 'SEMESTER' | 'QUARTER' | 'MONTH';

export type ExcelImportMode = 'COMBINED' | 'SEPARATE';

export type ImportTargetLevel = 'ALL' | IndicatorOrgLevel;

export type ValidationRowStatus = 'Valid' | 'Warning' | 'Invalid';

export type ImportCommitRowStatus = 'IMPORTED' | 'SKIPPED' | 'FAILED';

export type ImportBatchStatus = 'COMMITTED' | 'PARTIAL' | 'FAILED';

export type PerformanceChangeAction =
  | 'CREATE'
  | 'UPDATE'
  | 'SUBMIT_FOR_REVIEW'
  | 'APPROVE_SUBMITTED'
  | 'RETURN_FOR_REVISION'
  | 'EXCEL_IMPORT';

export type SystemImportFieldKey =
  | 'academicYear'
  | 'level'
  | 'facultyCode'
  | 'curriculumCode'
  | 'indicatorCode'
  | 'actualValue'
  | 'unit'
  | 'details'
  | 'note'
  | 'reportingPeriod';

export type ColumnMappingRecord = Partial<Record<SystemImportFieldKey, string>>;

export interface PerformanceRecordDoc {
  recordId: string;
  academicYearId: string;
  academicYearBE: number;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  actualValue: TargetValueType;
  unitId: string;
  unitName: string;
  reportingPeriodId: string | null;
  reportingPeriodType: ReportingPeriodType | null;
  details: string;
  note: string;
  recordStatus: PerformanceRecordStatus;
  evaluationStatus: PerformanceEvaluationStatus;
  source: PerformanceSourceType;
  importBatchId: string | null;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
  submittedBy: string | null;
  submittedByEmail: string | null;
  submittedAt: Timestamp | null;
  reviewedBy: string | null;
  reviewedByEmail: string | null;
  reviewedAt: Timestamp | null;
  returnedReason: string | null;
}

export interface PerformanceImportBatchDoc {
  batchId: string;
  academicYearId: string;
  academicYearBE: number;
  importMode: ExcelImportMode;
  targetLevel: ImportTargetLevel;
  fileName: string;
  worksheetName: string;
  fileStoragePath: string;
  totalRows: number;
  validRows: number;
  warningRows: number;
  invalidRows: number;
  importedRows: number;
  failedRows: number;
  importStatus: ImportBatchStatus;
  importedBy: string;
  importedByEmail: string;
  importedAt: Timestamp | null;
  completedAt: Timestamp | null;
}

export interface PerformanceImportRowDoc {
  importRowId: string;
  batchId: string;
  rowNumber: number;
  rawData: Record<string, string>;
  mappedData: Record<string, string>;
  validationStatus: ValidationRowStatus;
  validationErrors: string[];
  validationWarnings: string[];
  commitStatus: ImportCommitRowStatus;
  performanceRecordId: string | null;
  createdAt: Timestamp | null;
  createdBy: string;
}

export interface PerformanceChangeLogDoc {
  logId: string;
  recordId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  indicatorId: string;
  action: PerformanceChangeAction;
  previousValue: string | null;
  newValue: string | null;
  changedBy: string;
  changedByEmail: string;
  changedAt: Timestamp | null;
  reason: string | null;
  source: 'MANUAL' | 'EXCEL_IMPORT' | 'WORKFLOW';
}

export interface PerformanceImportTemplateDoc {
  templateId: string;
  templateName: string;
  importMode: ExcelImportMode;
  level: ImportTargetLevel;
  columnMapping: Record<string, string>;
  worksheetName: string;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PerformanceReportingPeriodDoc {
  periodId: string;
  academicYearId: string;
  academicYearBE: number;
  periodType: ReportingPeriodType;
  labelTh: string;
  sortOrder: number;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface ParsedExcelRow {
  rowNumber: number;
  raw: Record<string, string>;
}

export interface ValidatedExcelRow {
  rowNumber: number;
  rawData: Record<string, string>;
  mappedData: Record<string, string>;
  validationStatus: ValidationRowStatus;
  errors: string[];
  warnings: string[];
  // Resolved canonical keys (null when invalid)
  academicYearId: string | null;
  level: IndicatorOrgLevel | null;
  facultyId: string | null;
  facultyLabel: string;
  curriculumId: string | null;
  curriculumLabel: string;
  indicatorId: string | null;
  indicatorCode: string;
  indicatorName: string;
  dataType: string;
  unitId: string;
  unitName: string;
  parsedActualValue: TargetValueType | null;
  details: string;
  note: string;
  reportingPeriodId: string | null;
  reportingPeriodType: ReportingPeriodType | null;
  targetValueDisplay: string;
  evaluationStatus: PerformanceEvaluationStatus;
  deterministicRecordId: string | null;
}

export const RECORD_STATUS_LABELS_TH: Record<PerformanceRecordStatus, string> = {
  Draft: 'ฉบับร่าง (Draft)',
  PendingReview: 'รอตรวจสอบ (Pending Review)',
  Submitted: 'ส่งข้อมูลแล้ว (Submitted)',
  Returned: 'ส่งกลับแก้ไข (Returned)',
};

export const PERFORMANCE_EVAL_LABELS_TH: Record<
  PerformanceEvaluationStatus,
  string
> = {
  Achieved: 'บรรลุเป้าหมาย (Achieved)',
  'Not Achieved': 'ไม่บรรลุเป้าหมาย (Not Achieved)',
  Pending: 'ยังไม่มีข้อมูล (Pending)',
  'Target Not Set': 'ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set)',
  'Not Applicable': 'ไม่เกี่ยวข้อง (Not Applicable)',
};

export const REPORTING_PERIOD_TYPE_LABELS_TH: Record<
  ReportingPeriodType,
  string
> = {
  ANNUAL: 'รายปีการศึกษา',
  SEMESTER: 'รายภาคการศึกษา',
  QUARTER: 'รายไตรมาส',
  MONTH: 'รายเดือน',
};

export const SYSTEM_IMPORT_FIELDS: Array<{
  key: SystemImportFieldKey;
  labelTh: string;
  labelEn: string;
  requiredInCombined: boolean;
  requiredInSeparate: (level: IndicatorOrgLevel) => boolean;
  autoMatchAliases: string[];
}> = [
  {
    key: 'academicYear',
    labelTh: 'ปีการศึกษา (พ.ศ.)',
    labelEn: 'Academic Year',
    requiredInCombined: true,
    requiredInSeparate: () => true,
    autoMatchAliases: [
      'ปีการศึกษา',
      'ปี',
      'academicyear',
      'academic_year',
      'academicyearid',
      'academicyearbe',
      'year',
      'yearbe',
    ],
  },
  {
    key: 'level',
    labelTh: 'ระดับองค์กร',
    labelEn: 'Level',
    requiredInCombined: true,
    requiredInSeparate: () => false,
    autoMatchAliases: [
      'ระดับ',
      'ระดับองค์กร',
      'level',
      'orglevel',
      'org_level',
    ],
  },
  {
    key: 'facultyCode',
    labelTh: 'รหัสคณะ / Stable Faculty ID',
    labelEn: 'Faculty Code / ID',
    requiredInCombined: false,
    requiredInSeparate: (lvl) => lvl === 'FACULTY' || lvl === 'CURRICULUM',
    autoMatchAliases: [
      'รหัสคณะ',
      'คณะ',
      'faculty',
      'facultyid',
      'faculty_id',
      'facultycode',
      'faculty_code',
    ],
  },
  {
    key: 'curriculumCode',
    labelTh: 'รหัสหลักสูตร / Stable Curriculum ID',
    labelEn: 'Curriculum Code / ID',
    requiredInCombined: false,
    requiredInSeparate: (lvl) => lvl === 'CURRICULUM',
    autoMatchAliases: [
      'รหัสหลักสูตร',
      'หลักสูตร',
      'curriculum',
      'curriculumid',
      'curriculum_id',
      'curriculumcode',
      'curriculum_code',
    ],
  },
  {
    key: 'indicatorCode',
    labelTh: 'รหัสตัวชี้วัด / Indicator ID',
    labelEn: 'Indicator Code',
    requiredInCombined: true,
    requiredInSeparate: () => true,
    autoMatchAliases: [
      'รหัสตัวชี้วัด',
      'ตัวชี้วัด',
      'indicatorcode',
      'indicator_code',
      'indicatorid',
      'indicator_id',
      'indicator',
    ],
  },
  {
    key: 'actualValue',
    labelTh: 'ผลการดำเนินงานจริง (Actual)',
    labelEn: 'Actual Value',
    requiredInCombined: true,
    requiredInSeparate: () => true,
    autoMatchAliases: [
      'ผลการดำเนินงาน',
      'ผลการดำเนินงานจริง',
      'ค่าจริง',
      'actual',
      'actualvalue',
      'actual_value',
      'value',
      'result',
    ],
  },
  {
    key: 'unit',
    labelTh: 'หน่วยนับ (ไม่บังคับ — ตรวจเทียบกับตัวชี้วัด)',
    labelEn: 'Unit',
    requiredInCombined: false,
    requiredInSeparate: () => false,
    autoMatchAliases: ['หน่วยนับ', 'หน่วย', 'unit', 'unitname', 'unit_name'],
  },
  {
    key: 'details',
    labelTh: 'รายละเอียดเพิ่มเติม',
    labelEn: 'Details',
    requiredInCombined: false,
    requiredInSeparate: () => false,
    autoMatchAliases: [
      'รายละเอียด',
      'รายละเอียดเพิ่มเติม',
      'details',
      'description',
      'evidence',
    ],
  },
  {
    key: 'note',
    labelTh: 'หมายเหตุ',
    labelEn: 'Note',
    requiredInCombined: false,
    requiredInSeparate: () => false,
    autoMatchAliases: ['หมายเหตุ', 'note', 'remark', 'remarks', 'comment'],
  },
  {
    key: 'reportingPeriod',
    labelTh: 'ช่วงเวลารายงาน (Reporting Period)',
    labelEn: 'Reporting Period',
    requiredInCombined: false,
    requiredInSeparate: () => false,
    autoMatchAliases: [
      'ช่วงเวลา',
      'รอบรายงาน',
      'reportingperiod',
      'reporting_period',
      'period',
      'periodid',
    ],
  },
];
