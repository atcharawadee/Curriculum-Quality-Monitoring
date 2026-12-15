import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getDefaultFormulaForMethod,
  parseAndValidateTargetValue,
  validateFormulaSyntax,
} from './formulaEngine';
import {
  assertAcademicYearWritable,
  MasterDataValidationError,
  validateCode,
} from './masterDataService';
import type { UserProfile } from '../types/auth';
import type { CurriculumYearRecordDoc, FacultyYearRecordDoc } from '../types/masterData';
import type {
  CalculationMethod,
  EntityStatus,
  EvaluationDirection,
  IndicatorCategoryDoc,
  IndicatorChangeLogAction,
  IndicatorChangeLogDoc,
  IndicatorChangeLogEntityType,
  IndicatorDoc,
  IndicatorEvaluationRuleDoc,
  IndicatorOrgLevel,
  IndicatorTargetDoc,
  IndicatorUnitDoc,
  TargetValueType,
} from '../types/indicatorTarget';

function requireDb() {
  if (!db) {
    throw new MasterDataValidationError('ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase Firestore');
  }
  return db;
}

function serializePayload(val: Record<string, unknown> | null): string | null {
  if (!val) return null;
  const raw = JSON.stringify(val);
  return raw.length > 1900 ? `${raw.slice(0, 1897)}...` : raw;
}

function generateStableEntityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export function buildDeterministicTargetId(params: {
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
}): string {
  if (params.level === 'UNIVERSITY') {
    return `TGT_${params.academicYearId}_UNIVERSITY_${params.indicatorId}`;
  }
  if (params.level === 'FACULTY') {
    return `TGT_${params.academicYearId}_FACULTY_${params.facultyId}_${params.indicatorId}`;
  }
  return `TGT_${params.academicYearId}_CURRICULUM_${params.facultyId}_${params.curriculumId}_${params.indicatorId}`;
}

async function recordIndicatorChangeLog(params: {
  actor: UserProfile;
  action: IndicatorChangeLogAction;
  entityType: IndicatorChangeLogEntityType;
  entityId: string;
  indicatorId?: string | null;
  academicYearId?: string | null;
  level?: IndicatorOrgLevel | null;
  summary: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}): Promise<void> {
  const firestore = requireDb();
  try {
    await addDoc(collection(firestore, 'indicator_change_logs'), {
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      indicatorId: params.indicatorId ?? null,
      academicYearId: params.academicYearId ?? null,
      level: params.level ?? null,
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      summary: params.summary.slice(0, 300),
      oldValue: serializePayload(params.oldValue ?? null),
      newValue: serializePayload(params.newValue ?? null),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Failed to write indicator_change_logs:', error);
  }
}

// ==================== CATEGORIES & UNITS ====================

export async function listIndicatorCategories(): Promise<IndicatorCategoryDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'indicator_categories'), limit(100))
    );
    return snap.docs
      .map((d) => d.data() as IndicatorCategoryDoc)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'indicator_categories');
  }
}

export async function createIndicatorCategory(
  actor: UserProfile,
  input: { name: string; description?: string; sortOrder?: number }
): Promise<IndicatorCategoryDoc> {
  const firestore = requireDb();
  const name = input.name.trim();
  const description = (input.description ?? '').trim().slice(0, 500);
  if (!name || name.length > 120) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหมวดหมู่ตัวชี้วัด (1–120 ตัวอักษร)');
  }

  const existing = await listIndicatorCategories();
  if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new MasterDataValidationError(`หมวดหมู่ "${name}" มีอยู่ในระบบแล้ว`);
  }

  const categoryId = generateStableEntityId('CAT');
  const sortOrder = Math.max(0, Math.floor(input.sortOrder ?? existing.length + 1));
  const ref = doc(firestore, 'indicator_categories', categoryId);

  try {
    await setDoc(ref, {
      categoryId,
      name,
      description,
      sortOrder,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `indicator_categories/${categoryId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'CREATE_CATEGORY',
    entityType: 'indicator_category',
    entityId: categoryId,
    summary: `เพิ่มหมวดหมู่ตัวชี้วัด "${name}"`,
    newValue: { categoryId, name, description, sortOrder },
  });

  const snap = await getDoc(ref);
  return snap.data() as IndicatorCategoryDoc;
}

export async function listIndicatorUnits(): Promise<IndicatorUnitDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'indicator_units'), limit(100))
    );
    return snap.docs
      .map((d) => d.data() as IndicatorUnitDoc)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'indicator_units');
  }
}

export async function createIndicatorUnit(
  actor: UserProfile,
  input: { name: string; symbol?: string }
): Promise<IndicatorUnitDoc> {
  const firestore = requireDb();
  const name = input.name.trim();
  const symbol = (input.symbol?.trim() || name).slice(0, 30);
  if (!name || name.length > 60) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหน่วยนับ (1–60 ตัวอักษร)');
  }

  const existing = await listIndicatorUnits();
  if (existing.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
    throw new MasterDataValidationError(`หน่วยนับ "${name}" มีอยู่ในระบบแล้ว`);
  }

  const unitId = generateStableEntityId('UNIT');
  const ref = doc(firestore, 'indicator_units', unitId);

  try {
    await setDoc(ref, {
      unitId,
      name,
      symbol,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `indicator_units/${unitId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'CREATE_UNIT',
    entityType: 'indicator_unit',
    entityId: unitId,
    summary: `เพิ่มหน่วยนับ "${name}"`,
    newValue: { unitId, name, symbol },
  });

  const snap = await getDoc(ref);
  return snap.data() as IndicatorUnitDoc;
}

// ==================== INDICATORS & EVALUATION RULES ====================

export async function listIndicators(): Promise<IndicatorDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'indicators'), limit(300))
    );
    return snap.docs
      .map((d) => d.data() as IndicatorDoc)
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.indicatorCode.localeCompare(b.indicatorCode)
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'indicators');
  }
}

export async function listEvaluationRules(): Promise<IndicatorEvaluationRuleDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'indicator_evaluation_rules'), limit(300))
    );
    return snap.docs.map((d) => d.data() as IndicatorEvaluationRuleDoc);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'indicator_evaluation_rules'
    );
  }
}

export interface UpsertIndicatorInput {
  indicatorCode: string;
  indicatorName: string;
  indicatorNameEn: string;
  description: string;
  categoryId: string;
  category: string;
  dataType: string;
  unitId: string;
  unit: string;
  calculationMethod: CalculationMethod;
  formula: string;
  numeratorLabel: string;
  denominatorLabel: string;
  direction: EvaluationDirection;
  applicableLevels: IndicatorOrgLevel[];
  sortOrder: number;
}

function validateIndicatorPayload(input: UpsertIndicatorInput) {
  const indicatorCode = validateCode(input.indicatorCode, 'รหัสตัวชี้วัด');
  const indicatorName = input.indicatorName.trim();
  const indicatorNameEn = input.indicatorNameEn.trim();
  const description = input.description.trim();
  const category = input.category.trim();
  const categoryId = input.categoryId.trim() || 'CAT_GENERAL';
  const dataType = input.dataType.trim();
  const unit = input.unit.trim();
  const unitId = input.unitId.trim() || 'UNIT_CUSTOM';
  const numeratorLabel = input.numeratorLabel.trim();
  const denominatorLabel = input.denominatorLabel.trim();
  const sortOrder = Math.max(0, Math.min(9999, Math.floor(Number(input.sortOrder) || 0)));

  if (!indicatorName || indicatorName.length > 250) {
    throw new MasterDataValidationError('กรุณาระบุชื่อตัวชี้วัด (1–250 ตัวอักษร)');
  }
  if (indicatorNameEn.length > 250) {
    throw new MasterDataValidationError('ชื่อตัวชี้วัดภาษาอังกฤษต้องไม่เกิน 250 ตัวอักษร');
  }
  if (description.length > 1000) {
    throw new MasterDataValidationError('คำอธิบายตัวชี้วัดต้องไม่เกิน 1,000 ตัวอักษร');
  }
  if (!category || category.length > 120) {
    throw new MasterDataValidationError('กรุณาระบุหมวดหมู่ตัวชี้วัด');
  }
  if (!dataType || dataType.length > 60) {
    throw new MasterDataValidationError('กรุณาระบุประเภทข้อมูล (Data Type)');
  }
  if (!unit || unit.length > 60) {
    throw new MasterDataValidationError('กรุณาระบุหน่วยนับ (Unit)');
  }

  const uniqueLevels = Array.from(new Set(input.applicableLevels));
  if (uniqueLevels.length === 0) {
    throw new MasterDataValidationError(
      'กรุณากำหนดระดับการใช้งานตัวชี้วัดอย่างน้อย 1 ระดับ (มหาวิทยาลัย / คณะ / หลักสูตร)'
    );
  }

  let formula = input.formula.trim();
  if (!formula) {
    formula = getDefaultFormulaForMethod(input.calculationMethod);
  }

  if (input.calculationMethod === 'CustomFormula') {
    const check = validateFormulaSyntax(formula);
    if (!check.valid) {
      throw new MasterDataValidationError(
        `สูตรคำนวณไม่ถูกต้อง: ${check.errorTh ?? 'รูปแบบไม่รองรับ'}`
      );
    }
  } else if (
    (input.calculationMethod === 'Percentage' ||
      input.calculationMethod === 'Ratio') &&
    (!numeratorLabel || !denominatorLabel)
  ) {
    throw new MasterDataValidationError(
      `วิธีคำนวณแบบ ${input.calculationMethod} กรุณาระบุชื่อ "ตัวตั้ง (Numerator)" และ "ตัวหาร (Denominator)" ให้ครบถ้วน`
    );
  }

  if (formula.length > 300) {
    throw new MasterDataValidationError('สูตรคำนวณต้องไม่เกิน 300 ตัวอักษร');
  }

  return {
    indicatorCode,
    indicatorName,
    indicatorNameEn,
    description,
    categoryId,
    category,
    dataType,
    unitId,
    unit,
    calculationMethod: input.calculationMethod,
    formula,
    numeratorLabel: numeratorLabel.slice(0, 150),
    denominatorLabel: denominatorLabel.slice(0, 150),
    direction: input.direction,
    applicableLevels: uniqueLevels,
    sortOrder,
  };
}

export async function createIndicator(
  actor: UserProfile,
  input: UpsertIndicatorInput
): Promise<IndicatorDoc> {
  const firestore = requireDb();
  const clean = validateIndicatorPayload(input);

  // Prevent duplicate indicatorCode
  const dupSnap = await getDocs(
    query(
      collection(firestore, 'indicators'),
      where('indicatorCode', '==', clean.indicatorCode),
      limit(1)
    )
  );
  if (!dupSnap.empty) {
    throw new MasterDataValidationError(
      `รหัสตัวชี้วัด "${clean.indicatorCode}" มีอยู่ในระบบแล้ว ไม่สามารถสร้างซ้ำได้`
    );
  }

  // Document ID MUST be a Stable generated ID (NOT indicatorCode or indicatorName)
  const indicatorId = generateStableEntityId('IND');
  const indRef = doc(firestore, 'indicators', indicatorId);
  const ruleRef = doc(firestore, 'indicator_evaluation_rules', indicatorId);

  // Step 1: Create Indicator Master Document
  try {
    await setDoc(indRef, {
      indicatorId,
      ...clean,
      status: 'active',
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `indicators/${indicatorId}`);
  }

  // Step 2: Create paired Evaluation Rule Document (sequential for Rules exists() check)
  try {
    await setDoc(ruleRef, {
      ruleId: indicatorId,
      indicatorId,
      direction: clean.direction,
      calculationMethod: clean.calculationMethod,
      formula: clean.formula,
      numeratorLabel: clean.numeratorLabel,
      denominatorLabel: clean.denominatorLabel,
      description: clean.description,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `indicator_evaluation_rules/${indicatorId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'CREATE_INDICATOR',
    entityType: 'indicator',
    entityId: indicatorId,
    indicatorId,
    summary: `สร้างตัวชี้วัด ${clean.indicatorCode} — ${clean.indicatorName}`,
    newValue: {
      indicatorId,
      indicatorCode: clean.indicatorCode,
      indicatorName: clean.indicatorName,
      dataType: clean.dataType,
      unit: clean.unit,
      applicableLevels: clean.applicableLevels,
      direction: clean.direction,
      calculationMethod: clean.calculationMethod,
    },
  });

  const snap = await getDoc(indRef);
  return snap.data() as IndicatorDoc;
}

export async function updateIndicator(
  actor: UserProfile,
  indicatorId: string,
  input: UpsertIndicatorInput
): Promise<void> {
  const firestore = requireDb();
  const indRef = doc(firestore, 'indicators', indicatorId);
  const currentSnap = await getDoc(indRef);
  if (!currentSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลตัวชี้วัดที่ต้องการแก้ไข');
  }
  const current = currentSnap.data() as IndicatorDoc;
  const clean = validateIndicatorPayload(input);

  // If indicatorCode changed, verify no collision with another indicator
  if (clean.indicatorCode !== current.indicatorCode) {
    const dupSnap = await getDocs(
      query(
        collection(firestore, 'indicators'),
        where('indicatorCode', '==', clean.indicatorCode),
        limit(2)
      )
    );
    const conflict = dupSnap.docs.find((d) => d.id !== indicatorId);
    if (conflict) {
      throw new MasterDataValidationError(
        `รหัสตัวชี้วัด "${clean.indicatorCode}" ถูกใช้งานโดยตัวชี้วัดอื่นแล้ว`
      );
    }
  }

  // Stable ID `indicatorId` is NEVER mutated!
  try {
    await updateDoc(indRef, {
      ...clean,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `indicators/${indicatorId}`);
  }

  // Sync paired indicator_evaluation_rules document
  const ruleRef = doc(firestore, 'indicator_evaluation_rules', indicatorId);
  const existingRuleSnap = await getDoc(ruleRef);
  try {
    if (existingRuleSnap.exists()) {
      await updateDoc(ruleRef, {
        direction: clean.direction,
        calculationMethod: clean.calculationMethod,
        formula: clean.formula,
        numeratorLabel: clean.numeratorLabel,
        denominatorLabel: clean.denominatorLabel,
        description: clean.description,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(ruleRef, {
        ruleId: indicatorId,
        indicatorId,
        direction: clean.direction,
        calculationMethod: clean.calculationMethod,
        formula: clean.formula,
        numeratorLabel: clean.numeratorLabel,
        denominatorLabel: clean.denominatorLabel,
        description: clean.description,
        isActive: current.status === 'active',
        createdAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `indicator_evaluation_rules/${indicatorId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'UPDATE_INDICATOR',
    entityType: 'indicator',
    entityId: indicatorId,
    indicatorId,
    summary: `แก้ไขตัวชี้วัด ${clean.indicatorCode} — ${clean.indicatorName}`,
    oldValue: {
      indicatorCode: current.indicatorCode,
      indicatorName: current.indicatorName,
      dataType: current.dataType,
      unit: current.unit,
      applicableLevels: current.applicableLevels,
      direction: current.direction,
      calculationMethod: current.calculationMethod,
      formula: current.formula,
    },
    newValue: {
      indicatorCode: clean.indicatorCode,
      indicatorName: clean.indicatorName,
      dataType: clean.dataType,
      unit: clean.unit,
      applicableLevels: clean.applicableLevels,
      direction: clean.direction,
      calculationMethod: clean.calculationMethod,
      formula: clean.formula,
    },
  });
}

export async function toggleIndicatorStatus(
  actor: UserProfile,
  indicatorId: string,
  nextStatus: EntityStatus
): Promise<void> {
  const firestore = requireDb();
  const indRef = doc(firestore, 'indicators', indicatorId);
  const currentSnap = await getDoc(indRef);
  if (!currentSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลตัวชี้วัด');
  }
  const current = currentSnap.data() as IndicatorDoc;

  try {
    await updateDoc(indRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `indicators/${indicatorId}`);
  }

  const ruleRef = doc(firestore, 'indicator_evaluation_rules', indicatorId);
  const ruleSnap = await getDoc(ruleRef);
  if (ruleSnap.exists()) {
    try {
      await updateDoc(ruleRef, {
        isActive: nextStatus === 'active',
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } catch {
      // non-blocking sync
    }
  }

  await recordIndicatorChangeLog({
    actor,
    action: nextStatus === 'active' ? 'ACTIVATE_INDICATOR' : 'DEACTIVATE_INDICATOR',
    entityType: 'indicator',
    entityId: indicatorId,
    indicatorId,
    summary: `${nextStatus === 'active' ? 'เปิดใช้งาน' : 'ปิดใช้งาน (Soft Delete)'} ตัวชี้วัด ${current.indicatorCode} — ${current.indicatorName}`,
    oldValue: { status: current.status },
    newValue: { status: nextStatus },
  });
}

// ==================== INDEPENDENT TARGET MANAGEMENT ====================

export async function listIndicatorTargets(filters?: {
  academicYearId?: string;
  indicatorId?: string;
}): Promise<IndicatorTargetDoc[]> {
  const firestore = requireDb();
  try {
    let q;
    if (filters?.academicYearId) {
      q = query(
        collection(firestore, 'indicator_targets'),
        where('academicYearId', '==', filters.academicYearId),
        limit(500)
      );
    } else if (filters?.indicatorId) {
      q = query(
        collection(firestore, 'indicator_targets'),
        where('indicatorId', '==', filters.indicatorId),
        limit(500)
      );
    } else {
      q = query(collection(firestore, 'indicator_targets'), limit(500));
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as IndicatorTargetDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'indicator_targets');
  }
}

/**
 * RBAC-safe scoped target listing so Firestore Rules `allow list` succeeds cleanly
 * for Executive roles without requiring composite indexes or leaking out-of-scope docs.
 */
export async function listScopedIndicatorTargets(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<IndicatorTargetDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      return await listIndicatorTargets(
        params.academicYearId ? { academicYearId: params.academicYearId } : undefined
      );
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'indicator_targets'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as IndicatorTargetDoc);
      return params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows;
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'indicator_targets'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as IndicatorTargetDoc);
    return params.academicYearId
      ? rows.filter((r) => r.academicYearId === params.academicYearId)
      : rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'indicator_targets');
  }
}

/**
 * RBAC-safe scoped listing of Module 3 facultyYearRecords.
 * Prevents PERMISSION_DENIED for facultyExecutive and curriculumExecutive.
 */
export async function listScopedFacultyYearRecords(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  academicYearId?: string;
}): Promise<FacultyYearRecordDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'curriculumExecutive') {
      return [];
    }

    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'facultyYearRecords'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'facultyYearRecords'), limit(500));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as FacultyYearRecordDoc)
        .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
    }

    const facSlice = params.allowedFacultyIds.slice(0, 10);
    if (facSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'facultyYearRecords'),
        where('facultyId', 'in', facSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as FacultyYearRecordDoc);
    return (
      params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows
    ).sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'facultyYearRecords');
  }
}

/**
 * RBAC-safe scoped listing of Module 3 curriculumYearRecords.
 * Uses single-field IN filters for Executive roles to avoid composite indexes.
 */
export async function listScopedCurriculumYearRecords(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<CurriculumYearRecordDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'curriculumYearRecords'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'curriculumYearRecords'), limit(500));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as CurriculumYearRecordDoc)
        .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'curriculumYearRecords'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as CurriculumYearRecordDoc);
      return (
        params.academicYearId
          ? rows.filter((r) => r.academicYearId === params.academicYearId)
          : rows
      ).sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'curriculumYearRecords'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as CurriculumYearRecordDoc);
    return (
      params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows
    ).sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'curriculumYearRecords');
  }
}

export interface CreateTargetInput {
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  rawTargetValue: string | boolean;
  note?: string;
}

export async function createIndependentTarget(
  actor: UserProfile,
  input: CreateTargetInput
): Promise<IndicatorTargetDoc> {
  const firestore = requireDb();

  // 1. Validate Whole-Year Closure (Academic Year must be Open or Reopened)
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);

  // 2. Validate Indicator exists, is active, and supports the selected level
  const indSnap = await getDoc(doc(firestore, 'indicators', input.indicatorId));
  if (!indSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบตัวชี้วัดที่เลือกในระบบ');
  }
  const indicator = indSnap.data() as IndicatorDoc;
  if (indicator.status !== 'active') {
    throw new MasterDataValidationError(
      `ตัวชี้วัด "${indicator.indicatorName}" ถูกปิดใช้งานอยู่ ไม่สามารถกำหนดค่าเป้าหมายใหม่ได้`
    );
  }
  if (!indicator.applicableLevels.includes(input.level)) {
    throw new MasterDataValidationError(
      `ตัวชี้วัด "${indicator.indicatorName}" ไม่ได้เปิดใช้งานสำหรับระดับ ${input.level}`
    );
  }

  // 3. Validate level-entity consistency against Module 3 Master Data
  let facultyId: string | null = null;
  let curriculumId: string | null = null;

  if (input.level === 'UNIVERSITY') {
    facultyId = null;
    curriculumId = null;
  } else if (input.level === 'FACULTY') {
    if (!input.facultyId) {
      throw new MasterDataValidationError('กรุณาเลือกคณะสำหรับเป้าหมายระดับคณะ');
    }
    facultyId = input.facultyId;
    curriculumId = null;
    const facSnap = await getDoc(
      doc(firestore, 'facultyYearRecords', `${facultyId}_${input.academicYearId}`)
    );
    if (!facSnap.exists() || !(facSnap.data() as FacultyYearRecordDoc).isActive) {
      throw new MasterDataValidationError(
        `คณะที่เลือกไม่ได้เปิดใช้งานในปีการศึกษา พ.ศ. ${input.academicYearId}`
      );
    }
  } else {
    if (!input.facultyId || !input.curriculumId) {
      throw new MasterDataValidationError(
        'กรุณาเลือกคณะและหลักสูตรสำหรับเป้าหมายระดับหลักสูตร'
      );
    }
    facultyId = input.facultyId;
    curriculumId = input.curriculumId;
    const curSnap = await getDoc(
      doc(
        firestore,
        'curriculumYearRecords',
        `${curriculumId}_${input.academicYearId}`
      )
    );
    if (!curSnap.exists()) {
      throw new MasterDataValidationError(
        `ไม่พบหลักสูตรที่เลือกในปีการศึกษา พ.ศ. ${input.academicYearId}`
      );
    }
    const curData = curSnap.data() as CurriculumYearRecordDoc;
    if (!curData.isActive) {
      throw new MasterDataValidationError(
        `หลักสูตร "${curData.curriculumNameTH}" ถูกปิดใช้งานในปีการศึกษา พ.ศ. ${input.academicYearId}`
      );
    }
    if (curData.facultyId !== facultyId) {
      throw new MasterDataValidationError(
        'ความสัมพันธ์ระหว่างคณะและหลักสูตรไม่ตรงกับข้อมูลหลักใน Module 3'
      );
    }
  }

  // 4. Validate targetValue against Indicator Data Type
  const parsedVal = parseAndValidateTargetValue(
    input.rawTargetValue,
    indicator.dataType
  );
  if (!parsedVal.valid) {
    throw new MasterDataValidationError(parsedVal.errorTh);
  }

  // 5. Prevent duplicate Target for same (Year, Level, Entity, Indicator)
  const targetId = buildDeterministicTargetId({
    academicYearId: input.academicYearId,
    level: input.level,
    facultyId,
    curriculumId,
    indicatorId: input.indicatorId,
  });

  const targetRef = doc(firestore, 'indicator_targets', targetId);
  const existingSnap = await getDoc(targetRef);
  if (existingSnap.exists()) {
    throw new MasterDataValidationError(
      `มีการกำหนดค่าเป้าหมายของตัวชี้วัด "${indicator.indicatorCode}" สำหรับหน่วยงานและปีการศึกษา พ.ศ. ${input.academicYearId} อยู่แล้ว (ห้ามบันทึกซ้ำ กรุณาใช้ปุ่มแก้ไขแทน)`
    );
  }

  const note = (input.note ?? '').trim().slice(0, 500);

  // 6. Write ONLY this single independent target document (never propagates to other levels!)
  try {
    await setDoc(targetRef, {
      targetId,
      academicYearId: input.academicYearId,
      academicYearBE: yearDoc.year,
      level: input.level,
      facultyId,
      curriculumId,
      indicatorId: input.indicatorId,
      targetValue: parsedVal.value,
      unitId: indicator.unitId,
      unitName: indicator.unit,
      note,
      status: 'active',
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `indicator_targets/${targetId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'CREATE_TARGET',
    entityType: 'indicator_target',
    entityId: targetId,
    indicatorId: input.indicatorId,
    academicYearId: input.academicYearId,
    level: input.level,
    summary: `กำหนดเป้าหมาย ${input.level} ตัวชี้วัด ${indicator.indicatorCode} ปี ${input.academicYearId} = ${String(parsedVal.value)}`,
    newValue: {
      targetId,
      academicYearId: input.academicYearId,
      level: input.level,
      facultyId,
      curriculumId,
      targetValue: parsedVal.value,
      unitName: indicator.unit,
      note,
    },
  });

  const created = await getDoc(targetRef);
  return created.data() as IndicatorTargetDoc;
}

export async function updateIndependentTarget(
  actor: UserProfile,
  targetId: string,
  updates: {
    rawTargetValue: string | boolean;
    note: string;
    status: EntityStatus;
  }
): Promise<void> {
  const firestore = requireDb();
  const targetRef = doc(firestore, 'indicator_targets', targetId);
  const snap = await getDoc(targetRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการค่าเป้าหมายที่ต้องการแก้ไข');
  }
  const current = snap.data() as IndicatorTargetDoc;

  // Enforce Whole-Year Closure
  await assertAcademicYearWritable(current.academicYearId);

  const indSnap = await getDoc(doc(firestore, 'indicators', current.indicatorId));
  if (!indSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบตัวชี้วัดอ้างอิง');
  }
  const indicator = indSnap.data() as IndicatorDoc;

  const parsedVal = parseAndValidateTargetValue(
    updates.rawTargetValue,
    indicator.dataType
  );
  if (!parsedVal.valid) {
    throw new MasterDataValidationError(parsedVal.errorTh);
  }

  const note = updates.note.trim().slice(0, 500);

  // Strictly modifies ONLY this single target document — other levels/entities are untouched
  try {
    await updateDoc(targetRef, {
      targetValue: parsedVal.value,
      note,
      status: updates.status,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `indicator_targets/${targetId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'UPDATE_TARGET',
    entityType: 'indicator_target',
    entityId: targetId,
    indicatorId: current.indicatorId,
    academicYearId: current.academicYearId,
    level: current.level,
    summary: `แก้ไขเป้าหมาย ${current.level} ตัวชี้วัด ${indicator.indicatorCode} ปี ${current.academicYearId}`,
    oldValue: {
      targetValue: current.targetValue,
      note: current.note,
      status: current.status,
    },
    newValue: {
      targetValue: parsedVal.value,
      note,
      status: updates.status,
    },
  });
}

export async function deleteIndependentTarget(
  actor: UserProfile,
  targetId: string
): Promise<void> {
  const firestore = requireDb();
  const targetRef = doc(firestore, 'indicator_targets', targetId);
  const snap = await getDoc(targetRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการค่าเป้าหมายที่ต้องการลบ');
  }
  const current = snap.data() as IndicatorTargetDoc;

  // Enforce Whole-Year Closure — closed years cannot have targets deleted!
  await assertAcademicYearWritable(current.academicYearId);

  try {
    await deleteDoc(targetRef);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `indicator_targets/${targetId}`
    );
  }

  await recordIndicatorChangeLog({
    actor,
    action: 'DELETE_TARGET',
    entityType: 'indicator_target',
    entityId: targetId,
    indicatorId: current.indicatorId,
    academicYearId: current.academicYearId,
    level: current.level,
    summary: `ลบค่าเป้าหมาย ${current.level} (ปี ${current.academicYearId})`,
    oldValue: {
      targetId: current.targetId,
      level: current.level,
      facultyId: current.facultyId,
      curriculumId: current.curriculumId,
      targetValue: current.targetValue,
      note: current.note,
    },
  });
}

// ==================== CHANGE LOGS ====================

export async function listIndicatorChangeLogs(filters?: {
  indicatorId?: string;
  academicYearId?: string;
}): Promise<IndicatorChangeLogDoc[]> {
  const firestore = requireDb();
  try {
    const q = query(
      collection(firestore, 'indicator_change_logs'),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    let rows: IndicatorChangeLogDoc[] = snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        action: raw.action as IndicatorChangeLogAction,
        entityType: raw.entityType as IndicatorChangeLogEntityType,
        entityId: String(raw.entityId ?? ''),
        indicatorId:
          typeof raw.indicatorId === 'string' ? raw.indicatorId : null,
        academicYearId:
          typeof raw.academicYearId === 'string' ? raw.academicYearId : null,
        level: (raw.level as IndicatorOrgLevel | null) ?? null,
        actorUid: String(raw.actorUid ?? ''),
        actorEmail: String(raw.actorEmail ?? ''),
        summary: String(raw.summary ?? ''),
        oldValue: typeof raw.oldValue === 'string' ? raw.oldValue : null,
        newValue: typeof raw.newValue === 'string' ? raw.newValue : null,
        createdAt: (raw.createdAt as Timestamp | null) ?? null,
      };
    });

    if (filters?.indicatorId) {
      rows = rows.filter((r) => r.indicatorId === filters.indicatorId);
    }
    if (filters?.academicYearId) {
      rows = rows.filter((r) => r.academicYearId === filters.academicYearId);
    }
    return rows.slice(0, 50);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'indicator_change_logs'
    );
  }
}

export type { TargetValueType };
