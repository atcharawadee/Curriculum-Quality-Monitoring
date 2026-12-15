import type { Timestamp } from 'firebase/firestore';

export type AcademicYearStatus = 'Open' | 'Closed' | 'Reopened';

export interface AcademicYearDoc {
  academicYearId: string;
  year: number;
  name: string;
  status: AcademicYearStatus;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
  closedAt: Timestamp | null;
  closedBy: string | null;
  reopenedAt: Timestamp | null;
  reopenedBy: string | null;
  reopenReason: string | null;
}

export interface FacultyMasterDoc {
  facultyId: string;
  facultyCode: string;
  facultyNameTH: string;
  facultyNameEN: string;
  description: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface FacultyYearRecordDoc {
  facultyYearRecordId: string;
  facultyId: string;
  academicYearId: string;
  year: number;
  facultyCode: string;
  facultyNameTH: string;
  facultyNameEN: string;
  description: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface CurriculumMasterDoc {
  curriculumId: string;
  curriculumCode: string;
  curriculumNameTH: string;
  curriculumNameEN: string;
  degreeLevel: string;
  programType: string;
  facultyId: string;
  description: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface CurriculumYearRecordDoc {
  curriculumYearRecordId: string;
  curriculumId: string;
  academicYearId: string;
  year: number;
  curriculumCode: string;
  curriculumNameTH: string;
  curriculumNameEN: string;
  facultyId: string;
  degreeLevel: string;
  programType: string;
  description: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface InstructorMasterDoc {
  instructorId: string;
  instructorCode: string;
  prefix: string;
  firstNameTH: string;
  lastNameTH: string;
  firstNameEN: string;
  lastNameEN: string;
  gender: string;
  highestDegree: string;
  academicPosition: string;
  employmentStatus: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface InstructorYearRecordDoc {
  instructorYearRecordId: string;
  instructorId: string;
  academicYearId: string;
  year: number;
  highestDegree: string;
  academicPosition: string;
  employmentStatus: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export type InstructorAssignmentType =
  | 'curriculumResponsible'
  | 'curriculumLecturer'
  | 'courseInstructor';

export interface InstructorAssignmentDoc {
  assignmentId: string;
  academicYearId: string;
  year: number;
  facultyId: string;
  curriculumId: string;
  instructorId: string;
  assignmentType: InstructorAssignmentType;
  note: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export type MasterAuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DEACTIVATE'
  | 'REACTIVATE'
  | 'CLOSE_YEAR'
  | 'REOPEN_YEAR';

export type MasterAuditEntityType =
  | 'academicYear'
  | 'faculty'
  | 'facultyYearRecord'
  | 'curriculum'
  | 'curriculumYearRecord'
  | 'instructor'
  | 'instructorYearRecord'
  | 'instructorAssignment'
  | 'user';

export interface MasterAuditLogDoc {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  academicYearId: string | null;
  actorUid: string;
  actorEmail: string;
  summary: string;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: Timestamp | null;
}

export const DEFAULT_DEGREE_LEVELS = [
  'ปริญญาตรี',
  'ปริญญาโท',
  'ปริญญาเอก',
] as const;

export const DEFAULT_PROGRAM_TYPES = [
  'หลักสูตรไทย',
  'หลักสูตรนานาชาติ',
  'หลักสูตรสองภาษา',
] as const;

export const DEFAULT_INSTRUCTOR_DEGREES = [
  'ปริญญาตรี',
  'ปริญญาโท',
  'ปริญญาเอก',
] as const;

export const DEFAULT_ACADEMIC_POSITIONS = [
  'ไม่มีตำแหน่งทางวิชาการ',
  'อาจารย์',
  'ผู้ช่วยศาสตราจารย์',
  'รองศาสตราจารย์',
  'ศาสตราจารย์',
] as const;

export const DEFAULT_EMPLOYMENT_STATUSES = [
  'ปฏิบัติงาน',
  'ลาออก',
  'เกษียณ',
  'สิ้นสุดการปฏิบัติงาน',
  'อื่น ๆ',
] as const;

export const DEFAULT_GENDERS = ['ชาย', 'หญิง', 'ไม่ระบุ'] as const;

export const ASSIGNMENT_TYPE_LABELS_TH: Record<InstructorAssignmentType, string> = {
  curriculumResponsible: 'อาจารย์ผู้รับผิดชอบหลักสูตร',
  curriculumLecturer: 'อาจารย์ประจำหลักสูตร',
  courseInstructor: 'อาจารย์ผู้สอน',
};
