import type { Timestamp } from 'firebase/firestore';
import type { EntityStatus, IndicatorOrgLevel } from './indicatorTarget';

export type EvidenceStatus =
  | 'Draft'
  | 'Submitted'
  | 'Verified'
  | 'Returned'
  | 'Archived'
  | 'Inactive';

export type EvidenceVersionStatus = 'active' | 'archived';

export type EvidenceLinkStatus = 'active' | 'unlinked';

export type EvidenceReviewStatus =
  | 'Submitted'
  | 'Verified'
  | 'Returned'
  | 'Archived';

export type EvidenceRequirementPolicy =
  | 'REQUIRED'
  | 'OPTIONAL'
  | 'NOT_REQUIRED';

export type EvidenceCompletenessStatus =
  | 'Evidence Verified'
  | 'Evidence Pending'
  | 'Evidence Available'
  | 'Evidence Missing'
  | 'Not Required';

export type EvidenceChangeAction =
  | 'UPLOAD'
  | 'EDIT_METADATA'
  | 'UPLOAD_VERSION'
  | 'SET_CURRENT_VERSION'
  | 'LINK_INDICATOR'
  | 'UNLINK_INDICATOR'
  | 'LINK_PERFORMANCE'
  | 'UNLINK_PERFORMANCE'
  | 'SUBMIT'
  | 'VERIFY'
  | 'RETURN'
  | 'ARCHIVE'
  | 'DEACTIVATE'
  | 'REACTIVATE'
  | 'DOWNLOAD';

export interface EvidenceCategoryDoc {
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

export interface EvidenceDocumentDoc {
  evidenceId: string;
  evidenceCode: string;
  documentName: string;
  documentDescription: string;
  categoryId: string;
  academicYearId: string;
  academicYearBE: number;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  ownerId: string;
  ownerEmail: string;
  currentVersionId: string;
  currentVersionNumber: string;
  currentFileName: string;
  currentFileExtension: string;
  currentMimeType: string;
  currentFileSize: number;
  currentStoragePath: string;
  documentDate: string;
  note: string;
  status: EvidenceStatus;
  submittedBy: string | null;
  submittedByEmail: string | null;
  submittedAt: Timestamp | null;
  reviewedBy: string | null;
  reviewedByEmail: string | null;
  reviewedAt: Timestamp | null;
  returnReason: string | null;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
}

export interface EvidenceVersionDoc {
  versionId: string;
  evidenceId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  versionNumber: string;
  fileName: string;
  fileExtension: string;
  mimeType: string;
  fileSize: number;
  storagePath: string;
  checksum: string;
  changeNote: string;
  uploadedBy: string;
  uploadedByEmail: string;
  uploadedAt: Timestamp | null;
  isCurrent: boolean;
  status: EvidenceVersionStatus;
}

export interface EvidenceIndicatorLinkDoc {
  linkId: string;
  evidenceId: string;
  indicatorId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  isCrossLevel: boolean;
  linkedBy: string;
  linkedByEmail: string;
  linkedAt: Timestamp | null;
  status: EvidenceLinkStatus;
  unlinkedBy: string | null;
  unlinkedAt: Timestamp | null;
}

export interface EvidencePerformanceLinkDoc {
  linkId: string;
  evidenceId: string;
  recordId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  isCrossLevel: boolean;
  linkedBy: string;
  linkedByEmail: string;
  linkedAt: Timestamp | null;
  status: EvidenceLinkStatus;
  unlinkedBy: string | null;
  unlinkedAt: Timestamp | null;
}

export interface EvidenceReviewDoc {
  reviewId: string;
  evidenceId: string;
  versionId: string;
  versionNumber: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  reviewStatus: EvidenceReviewStatus;
  reviewerId: string;
  reviewerEmail: string;
  reviewDate: Timestamp | null;
  comment: string;
  returnReason: string | null;
}

export interface EvidenceChangeLogDoc {
  logId: string;
  evidenceId: string;
  action: EvidenceChangeAction;
  previousData: string | null;
  newData: string | null;
  changedBy: string;
  changedByEmail: string;
  changedAt: Timestamp | null;
  reason: string | null;
}

export interface EvidenceSystemConfigDoc {
  configId: string;
  allowedExtensions: string[];
  maxFileSizeMB: number;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface EvidenceIndicatorRequirementDoc {
  indicatorId: string;
  requirement: EvidenceRequirementPolicy;
  note: string;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export const ALL_SUPPORTED_EVIDENCE_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.txt',
  '.csv',
] as const;

export const DEFAULT_EVIDENCE_CONFIG: Omit<
  EvidenceSystemConfigDoc,
  'updatedBy' | 'updatedAt'
> = {
  configId: 'default',
  allowedExtensions: [...ALL_SUPPORTED_EVIDENCE_EXTENSIONS],
  maxFileSizeMB: 25,
};

export const EVIDENCE_STATUS_LABELS_TH: Record<EvidenceStatus, string> = {
  Draft: 'เอกสารร่าง (Draft)',
  Submitted: 'ส่งตรวจสอบ (Submitted)',
  Verified: 'ผ่านการตรวจสอบ (Verified)',
  Returned: 'ส่งกลับแก้ไข (Returned)',
  Archived: 'จัดเก็บย้อนหลัง (Archived)',
  Inactive: 'ปิดใช้งาน (Inactive)',
};

export const EVIDENCE_COMPLETENESS_LABELS_TH: Record<
  EvidenceCompletenessStatus,
  string
> = {
  'Evidence Verified': 'มีหลักฐานที่ตรวจสอบแล้ว (Verified)',
  'Evidence Pending': 'มีหลักฐานรอตรวจสอบ (Pending)',
  'Evidence Available': 'มีหลักฐานประกอบ (Available)',
  'Evidence Missing': 'ยังไม่มีหลักฐาน (Missing)',
  'Not Required': 'ไม่บังคับแนบหลักฐาน',
};

export const EVIDENCE_REQUIREMENT_LABELS_TH: Record<
  EvidenceRequirementPolicy,
  string
> = {
  REQUIRED: 'จำเป็นต้องแนบหลักฐาน (Required)',
  OPTIONAL: 'แนบหลักฐานได้ตามความเหมาะสม (Optional)',
  NOT_REQUIRED: 'ไม่จำเป็นต้องแนบเอกสาร (Not Required)',
};

export const EVIDENCE_CHANGE_ACTION_LABELS_TH: Record<
  EvidenceChangeAction,
  string
> = {
  UPLOAD: 'อัปโหลดเอกสารหลักฐานใหม่',
  EDIT_METADATA: 'แก้ไขข้อมูล Metadata เอกสาร',
  UPLOAD_VERSION: 'อัปโหลดไฟล์เวอร์ชันใหม่',
  SET_CURRENT_VERSION: 'เปลี่ยนเวอร์ชันที่ใช้งานปัจจุบัน',
  LINK_INDICATOR: 'เชื่อมโยงเอกสารกับตัวชี้วัด',
  UNLINK_INDICATOR: 'ยกเลิกการเชื่อมโยงกับตัวชี้วัด',
  LINK_PERFORMANCE: 'เชื่อมโยงเอกสารกับผลการดำเนินงาน',
  UNLINK_PERFORMANCE: 'ยกเลิกการเชื่อมโยงกับผลการดำเนินงาน',
  SUBMIT: 'ส่งเอกสารเพื่อตรวจสอบ',
  VERIFY: 'ยืนยันผ่านการตรวจสอบ (Verified)',
  RETURN: 'ส่งกลับเพื่อแก้ไข (Returned)',
  ARCHIVE: 'จัดเก็บเป็นเอกสารย้อนหลัง (Archived)',
  DEACTIVATE: 'ปิดการใช้งานเอกสาร (Inactive)',
  REACTIVATE: 'เปิดใช้งานเอกสารอีกครั้ง',
  DOWNLOAD: 'ดาวน์โหลด / เปิดดูไฟล์เอกสาร',
};

/**
 * Standard academic categories used ONLY for one-click Admin initialization
 * into Firestore collection `evidence_categories`. Never used as a hardcoded UI list.
 */
export const SEED_EVIDENCE_CATEGORIES: Array<{
  categoryCode: string;
  categoryName: string;
  categoryNameEn: string;
  description: string;
  sortOrder: number;
}> = [
  {
    categoryCode: 'CAT-CUR',
    categoryName: 'ข้อมูลหลักสูตร',
    categoryNameEn: 'Curriculum Information',
    description: 'มคอ.2 เล่มหลักสูตร แผนการศึกษา และการปรับปรุงหลักสูตร',
    sortOrder: 1,
  },
  {
    categoryCode: 'CAT-TL',
    categoryName: 'การจัดการเรียนการสอน',
    categoryNameEn: 'Teaching and Learning',
    description: 'มคอ.3 มคอ.5 ประมวลรายวิชา และผลการประเมินการสอน',
    sortOrder: 2,
  },
  {
    categoryCode: 'CAT-STU',
    categoryName: 'ข้อมูลนักศึกษา',
    categoryNameEn: 'Student Information',
    description: 'สถิติการรับเข้า อัตราคงอยู่ และระบบอาจารย์ที่ปรึกษา',
    sortOrder: 3,
  },
  {
    categoryCode: 'CAT-GRD',
    categoryName: 'ข้อมูลบัณฑิต',
    categoryNameEn: 'Graduate Information',
    description: 'ภาวะการมีงานทำ ความพึงพอใจผู้ใช้บัณฑิต และผลลัพธ์การเรียนรู้',
    sortOrder: 4,
  },
  {
    categoryCode: 'CAT-STF',
    categoryName: 'ข้อมูลอาจารย์',
    categoryNameEn: 'Academic Staff',
    description: 'คุณวุฒิ ตำแหน่งทางวิชาการ และการพัฒนาศักยภาพอาจารย์',
    sortOrder: 5,
  },
  {
    categoryCode: 'CAT-RES',
    categoryName: 'งานวิจัยและผลงานวิชาการ',
    categoryNameEn: 'Research and Publication',
    description: 'บทความวิจัย ผลงานตีพิมพ์ สิทธิบัตร และงานสร้างสรรค์',
    sortOrder: 6,
  },
  {
    categoryCode: 'CAT-SVC',
    categoryName: 'บริการวิชาการ',
    categoryNameEn: 'Academic Services',
    description: 'โครงการบริการวิชาการแก่สังคมและบันทึกความร่วมมือ (MOU)',
    sortOrder: 7,
  },
  {
    categoryCode: 'CAT-ACT',
    categoryName: 'กิจกรรมนักศึกษา',
    categoryNameEn: 'Student Activities',
    description: 'รายงานกิจกรรมพัฒนานักศึกษาและส่งเสริมคุณลักษณะบัณฑิต',
    sortOrder: 8,
  },
  {
    categoryCode: 'CAT-QA',
    categoryName: 'การประกันคุณภาพ',
    categoryNameEn: 'Quality Assurance',
    description: 'รายงานการประเมินตนเอง (SAR) แผนพัฒนาคุณภาพ และผลตรวจประเมิน',
    sortOrder: 9,
  },
  {
    categoryCode: 'CAT-AWD',
    categoryName: 'รางวัลและการยอมรับ',
    categoryNameEn: 'Awards and Recognition',
    description: 'เกียรติบัตร รางวัลระดับชาติ/นานาชาติ และการรับรองมาตรฐาน',
    sortOrder: 10,
  },
  {
    categoryCode: 'CAT-FIN',
    categoryName: 'ข้อมูลด้านการเงิน',
    categoryNameEn: 'Financial Information',
    description: 'งบประมาณสนับสนุนหลักสูตร ทุนวิจัย และการใช้ทรัพยากร',
    sortOrder: 11,
  },
  {
    categoryCode: 'CAT-OTH',
    categoryName: 'อื่น ๆ',
    categoryNameEn: 'Other',
    description: 'เอกสารหลักฐานประกอบอื่น ๆ ที่เกี่ยวข้องกับคุณภาพหลักสูตร',
    sortOrder: 12,
  },
];
