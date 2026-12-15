export type AcademicYearBE = 2567 | 2568 | 2569;

export type DataStatus =
  | 'available'
  | 'zero'
  | 'missing'
  | 'pending'
  | 'not_applicable';

export type IndicatorDataType = 'percentage' | 'count' | 'score' | 'quality_level';

export type OrganizationalLevel = 'university' | 'faculty' | 'curriculum';

export type NavigationSectionId =
  | 'university'
  | 'faculty'
  | 'curriculum'
  | 'comparison'
  | 'master-years'
  | 'master-faculties'
  | 'master-curricula'
  | 'master-instructors'
  | 'indicator-management'
  | 'target-management'
  | 'performance-recording'
  | 'excel-import'
  | 'evidence-management'
  | 'reports'
  | 'report-center'
  | 'data-management'
  | 'system-admin'
  | 'admin-roles'
  | 'admin-settings'
  | 'admin-audit'
  | 'admin-backup'
  | 'admin-health';

export type DemoViewState = 'normal' | 'loading' | 'empty' | 'error';

export interface AcademicYearOption {
  year: AcademicYearBE;
  labelTh: string;
  lifecycleDemoNote: string;
}

export interface FacultyRecord {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  shortNameTh: string;
}

export interface CurriculumRecord {
  id: string;
  code: string;
  facultyId: string;
  nameTh: string;
  nameEn: string;
  degreeLevelTh: string;
  statusNoteTh: string;
}

export interface IndicatorDefinition {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  categoryTh: string;
  dataType: IndicatorDataType;
  unitTh: string;
  applicableLevels: OrganizationalLevel[];
  descriptionTh: string;
  /** Used only to scale visual bars cleanly; never used for ranking or overall scores */
  chartMaxReference?: number;
}

export interface IndicatorMeasurement {
  indicatorId: string;
  actual: number | string | null;
  target: number | string | null;
  status: DataStatus;
  sourceLabelTh: string;
  updatedAtTh: string;
  noteTh?: string;
}

export interface StatusCountBreakdown {
  available: number;
  zero: number;
  missing: number;
  pending: number;
  not_applicable: number;
}

export interface UniversityYearSummary {
  year: AcademicYearBE;
  /** Explicitly independent sample figures — NOT derived by summing faculty or curriculum data */
  facultyCount: number;
  curriculumCount: number;
  instructorCount: number;
  studentCount: number;
  independentFigureNoteTh: string;
  statusSummary: StatusCountBreakdown;
  indicatorMeasurements: IndicatorMeasurement[];
  facultyCompletenessPreview: Array<{
    facultyId: string;
    reportedPercent: number;
    labelTh: string;
  }>;
  lastUpdatedTh: string;
}

export interface FacultyYearSummary {
  facultyId: string;
  year: AcademicYearBE;
  /** Explicitly independent sample figures — NOT derived by summing curricula */
  curriculumCount: number;
  instructorCount: number;
  studentCount: number;
  completeIndicatorsCount: number;
  totalIndicatorsCount: number;
  independentFigureNoteTh: string;
  statusSummary: StatusCountBreakdown;
  indicatorMeasurements: IndicatorMeasurement[];
  lastUpdatedTh: string;
}

export interface MetricFieldValue {
  value: number | null;
  status: DataStatus;
  noteTh?: string;
}

export interface PublicationCategoryDemo {
  categoryTh: string;
  count: MetricFieldValue;
}

export interface DataSourceProvenanceItem {
  id: string;
  categoryTh: string;
  demoSourceFile: string;
  importModeTh: string;
  updatedAtTh: string;
  status: DataStatus;
  noteTh: string;
}

export interface CurriculumYearProfile {
  curriculumId: string;
  year: AcademicYearBE;
  instructorsTotal: MetricFieldValue;
  studentsTotal: MetricFieldValue;
  doctoralInstructors: MetricFieldValue;
  academicPositionInstructors: MetricFieldValue;
  academicPositionBreakdown: {
    professor: MetricFieldValue;
    associateProfessor: MetricFieldValue;
    assistantProfessor: MetricFieldValue;
    lecturer: MetricFieldValue;
  };
  studentBreakdown: {
    firstYear: MetricFieldValue;
    continuing: MetricFieldValue;
    graduatingCohort: MetricFieldValue;
  };
  publications: PublicationCategoryDemo[];
  indicatorMeasurements: IndicatorMeasurement[];
  dataSources: DataSourceProvenanceItem[];
  lastUpdatedTh: string;
}
