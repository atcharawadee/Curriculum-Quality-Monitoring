import type { Timestamp } from 'firebase/firestore';

export type IndicatorOrgLevel = 'UNIVERSITY' | 'FACULTY' | 'CURRICULUM';

export type BuiltInIndicatorDataType =
  | 'Number'
  | 'Decimal'
  | 'Percentage'
  | 'Currency'
  | 'Boolean'
  | 'Text'
  | 'Count';

export type CalculationMethod =
  | 'Sum'
  | 'Count'
  | 'Average'
  | 'Percentage'
  | 'Ratio'
  | 'Manual'
  | 'CustomFormula';

export type EvaluationDirection =
  | 'HIGHER_IS_BETTER'
  | 'LOWER_IS_BETTER'
  | 'EXACT_MATCH';

export type EvaluationResultStatus =
  | 'Achieved'
  | 'Not Achieved'
  | 'Pending'
  | 'Not Applicable';

export type EntityStatus = 'active' | 'inactive';

export type TargetValueType = number | string | boolean;

export interface IndicatorCategoryDoc {
  categoryId: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface IndicatorUnitDoc {
  unitId: string;
  name: string;
  symbol: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface IndicatorDoc {
  /** Stable generated Document ID — never derived from indicatorName or indicatorCode */
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  indicatorNameEn: string;
  description: string;
  categoryId: string;
  category: string;
  /** Extensible string supporting built-in and future custom data types */
  dataType: string;
  unitId: string;
  unit: string;
  calculationMethod: CalculationMethod;
  formula: string;
  numeratorLabel: string;
  denominatorLabel: string;
  direction: EvaluationDirection;
  applicableLevels: IndicatorOrgLevel[];
  status: EntityStatus;
  sortOrder: number;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface IndicatorTargetDoc {
  targetId: string;
  academicYearId: string;
  academicYearBE: number;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  targetValue: TargetValueType;
  unitId: string;
  unitName: string;
  note: string;
  status: EntityStatus;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface IndicatorEvaluationRuleDoc {
  ruleId: string;
  indicatorId: string;
  direction: EvaluationDirection;
  calculationMethod: CalculationMethod;
  formula: string;
  numeratorLabel: string;
  denominatorLabel: string;
  description: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export type IndicatorChangeLogAction =
  | 'CREATE_INDICATOR'
  | 'UPDATE_INDICATOR'
  | 'ACTIVATE_INDICATOR'
  | 'DEACTIVATE_INDICATOR'
  | 'CREATE_TARGET'
  | 'UPDATE_TARGET'
  | 'DELETE_TARGET'
  | 'UPDATE_EVALUATION_RULE'
  | 'CREATE_CATEGORY'
  | 'CREATE_UNIT';

export type IndicatorChangeLogEntityType =
  | 'indicator'
  | 'indicator_target'
  | 'indicator_evaluation_rule'
  | 'indicator_category'
  | 'indicator_unit';

export interface IndicatorChangeLogDoc {
  id: string;
  action: IndicatorChangeLogAction;
  entityType: IndicatorChangeLogEntityType;
  entityId: string;
  indicatorId: string | null;
  academicYearId: string | null;
  level: IndicatorOrgLevel | null;
  actorUid: string;
  actorEmail: string;
  summary: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: Timestamp | null;
}

export const BUILT_IN_DATA_TYPES: Array<{
  value: BuiltInIndicatorDataType;
  labelTh: string;
  descriptionTh: string;
}> = [
  { value: 'Number', labelTh: 'Number (จำนวนเต็ม)', descriptionTh: 'ตัวเลขจำนวนเต็ม เช่น 10, 500' },
  { value: 'Decimal', labelTh: 'Decimal (ทศนิยม)', descriptionTh: 'ตัวเลขทศนิยม เช่น 3.45, 4.20' },
  { value: 'Percentage', labelTh: 'Percentage (ร้อยละ)', descriptionTh: 'ค่าร้อยละระหว่าง 0–100 เช่น 85.5%' },
  { value: 'Currency', labelTh: 'Currency (จำนวนเงิน)', descriptionTh: 'มูลค่าทางการเงิน (บาท) เช่น 250000' },
  { value: 'Boolean', labelTh: 'Boolean (ใช่ / ไม่ใช่)', descriptionTh: 'ค่าความจริง ใช่ (true) หรือ ไม่ใช่ (false)' },
  { value: 'Text', labelTh: 'Text (ข้อความ)', descriptionTh: 'ระดับคุณภาพหรือข้อความ เช่น ระดับดีมาก, ผ่านเกณฑ์' },
  { value: 'Count', labelTh: 'Count (จำนวนรายการ/ผลงาน)', descriptionTh: 'จำนวนนับที่ไม่ติดลบ เช่น 15 ผลงาน' },
];

export const DEFAULT_INDICATOR_UNITS: Array<{
  unitId: string;
  name: string;
  symbol: string;
}> = [
  { unitId: 'UNIT_PERSON', name: 'คน', symbol: 'คน' },
  { unitId: 'UNIT_CURRICULUM', name: 'หลักสูตร', symbol: 'หลักสูตร' },
  { unitId: 'UNIT_COURSE', name: 'รายวิชา', symbol: 'รายวิชา' },
  { unitId: 'UNIT_WORK', name: 'ผลงาน', symbol: 'ผลงาน' },
  { unitId: 'UNIT_ITEM', name: 'เรื่อง', symbol: 'เรื่อง' },
  { unitId: 'UNIT_PROJECT', name: 'โครงการ', symbol: 'โครงการ' },
  { unitId: 'UNIT_TIME', name: 'ครั้ง', symbol: 'ครั้ง' },
  { unitId: 'UNIT_HOUR', name: 'ชั่วโมง', symbol: 'ชม.' },
  { unitId: 'UNIT_BAHT', name: 'บาท', symbol: 'บาท' },
  { unitId: 'UNIT_PERCENT', name: 'ร้อยละ', symbol: '%' },
  { unitId: 'UNIT_SCORE', name: 'คะแนน', symbol: 'คะแนน' },
];

export const DEFAULT_INDICATOR_CATEGORIES: Array<{
  categoryId: string;
  name: string;
  description: string;
}> = [
  {
    categoryId: 'CAT_CURRICULUM_QUALITY',
    name: 'คุณภาพหลักสูตรและการบริหารจัดการ',
    description: 'ตัวชี้วัดมาตรฐานหลักสูตร การรับรองคุณภาพ และผลลัพธ์การเรียนรู้',
  },
  {
    categoryId: 'CAT_INSTRUCTOR',
    name: 'ศักยภาพอาจารย์และตำแหน่งทางวิชาการ',
    description: 'ตัวชี้วัดคุณวุฒิปริญญาเอก ตำแหน่งทางวิชาการ และภาระงานอาจารย์',
  },
  {
    categoryId: 'CAT_RESEARCH',
    name: 'งานวิจัย ผลงานวิชาการ และนวัตกรรม',
    description: 'ตัวชี้วัดบทความตีพิมพ์ ทรัพย์สินทางปัญญา และทุนวิจัย',
  },
  {
    categoryId: 'CAT_STUDENT_GRADUATE',
    name: 'นักศึกษาและคุณภาพบัณฑิต',
    description: 'ตัวชี้วัดการคงอยู่ การสำเร็จการศึกษา และอัตราการมีงานทำของบัณฑิต',
  },
  {
    categoryId: 'CAT_BUDGET_RESOURCE',
    name: 'งบประมาณและทรัพยากรสนับสนุน',
    description: 'ตัวชี้วัดการลงทุน โครงการพัฒนา และทรัพยากรการเรียนรู้',
  },
];

export const CALCULATION_METHOD_OPTIONS: Array<{
  value: CalculationMethod;
  labelTh: string;
  descriptionTh: string;
}> = [
  { value: 'Sum', labelTh: 'Sum (ผลรวม)', descriptionTh: 'รวมค่าข้อมูลทุกรายการภายในระดับเดียวกัน' },
  { value: 'Count', labelTh: 'Count (นับจำนวนรายการ)', descriptionTh: 'นับจำนวนรายการหรือผลงานที่ตรงตามเงื่อนไข' },
  { value: 'Average', labelTh: 'Average (ค่าเฉลี่ย)', descriptionTh: 'หาค่าเฉลี่ยเลขคณิตของชุดข้อมูล' },
  { value: 'Percentage', labelTh: 'Percentage (ร้อยละ)', descriptionTh: 'คำนวณ (ตัวตั้ง / ตัวหาร) × 100 พร้อมตรวจตัวหารไม่เป็น 0' },
  { value: 'Ratio', labelTh: 'Ratio (อัตราส่วน)', descriptionTh: 'คำนวณ ตัวตั้ง / ตัวหาร พร้อมตรวจตัวหารไม่เป็น 0' },
  { value: 'Manual', labelTh: 'Manual (กรอกข้อมูลด้วยตนเอง)', descriptionTh: 'นำเข้าหรือบันทึกค่าจริงโดยตรงโดยไม่ต้องคำนวณสูตร' },
  { value: 'CustomFormula', labelTh: 'Custom Formula (สูตรคำนวณกำหนดเอง)', descriptionTh: 'ใช้ Formula Engine ที่อนุญาตเฉพาะตัวดำเนินการและฟังก์ชันปลอดภัย' },
];

export const EVALUATION_DIRECTION_OPTIONS: Array<{
  value: EvaluationDirection;
  labelTh: string;
  shortTh: string;
  ruleTh: string;
}> = [
  {
    value: 'HIGHER_IS_BETTER',
    labelTh: 'Higher is Better (ยิ่งมากยิ่งดี)',
    shortTh: 'มาก ≥ เป้าหมาย',
    ruleTh: 'ค่าจริง ≥ ค่าเป้าหมาย ถือว่าบรรลุเป้าหมาย (Achieved)',
  },
  {
    value: 'LOWER_IS_BETTER',
    labelTh: 'Lower is Better (ยิ่งน้อยยิ่งดี)',
    shortTh: 'น้อย ≤ เป้าหมาย',
    ruleTh: 'ค่าจริง ≤ ค่าเป้าหมาย ถือว่าบรรลุเป้าหมาย (Achieved)',
  },
  {
    value: 'EXACT_MATCH',
    labelTh: 'Exact Match (ต้องตรงตามเป้าหมาย)',
    shortTh: 'เท่ากับเป้าหมาย',
    ruleTh: 'ค่าจริง = ค่าเป้าหมาย เท่านั้น จึงถือว่าบรรลุเป้าหมาย (Achieved)',
  },
];

export const ORG_LEVEL_LABELS_TH: Record<IndicatorOrgLevel, string> = {
  UNIVERSITY: 'ระดับมหาวิทยาลัย',
  FACULTY: 'ระดับคณะ',
  CURRICULUM: 'ระดับหลักสูตร',
};

export const EVALUATION_STATUS_LABELS_TH: Record<EvaluationResultStatus, string> = {
  Achieved: 'บรรลุเป้าหมาย (Achieved)',
  'Not Achieved': 'ไม่บรรลุเป้าหมาย (Not Achieved)',
  Pending: 'ยังไม่มีข้อมูล (Pending)',
  'Not Applicable': 'ไม่เกี่ยวข้อง (Not Applicable)',
};
