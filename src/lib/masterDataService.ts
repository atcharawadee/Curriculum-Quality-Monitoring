import {
  addDoc,
  collection,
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
import type { UserProfile } from '../types/auth';
import type {
  AcademicYearDoc,
  CurriculumMasterDoc,
  CurriculumYearRecordDoc,
  FacultyMasterDoc,
  FacultyYearRecordDoc,
  InstructorAssignmentDoc,
  InstructorAssignmentType,
  InstructorMasterDoc,
  InstructorYearRecordDoc,
  MasterAuditAction,
  MasterAuditEntityType,
  MasterAuditLogDoc,
} from '../types/masterData';

export class MasterDataValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterDataValidationError';
  }
}

const CODE_REGEX = /^[a-zA-Z0-9_-]{1,32}$/;

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export function validateCode(raw: string, labelTh: string): string {
  const normalized = normalizeCode(raw);
  if (!CODE_REGEX.test(normalized)) {
    throw new MasterDataValidationError(
      `${labelTh}ต้องใช้ตัวอักษรภาษาอังกฤษ ตัวเลข ขีดกลาง (-) หรือขีดล่าง (_) ความยาว 1–32 ตัวอักษรเท่านั้น`
    );
  }
  return normalized;
}

export function formatThaiDateTime(ts: Timestamp | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  try {
    return ts.toDate().toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function extractErrorMessageTh(err: unknown, fallback: string): string {
  if (err instanceof MasterDataValidationError) {
    return err.message;
  }
  if (err instanceof Error) {
    const msg = err.message;
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      return 'ปฏิเสธสิทธิ์การดำเนินการโดยระบบความปลอดภัย (Firestore Rules) กรุณาตรวจสอบว่าท่านเป็นผู้ดูแลระบบ และปีการศึกษาไม่ได้อยู่ในสถานะปิดแล้ว (Closed)';
    }
    if (msg.startsWith('{') && msg.includes('"error"')) {
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (
          parsed.error &&
          (parsed.error.includes('permission-denied') ||
            parsed.error.includes('Missing or insufficient permissions'))
        ) {
          return 'ปฏิเสธสิทธิ์การดำเนินการโดยระบบความปลอดภัย (Firestore Rules) กรุณาตรวจสอบสิทธิ์ผู้ดูแลระบบหรือสถานะปีการศึกษา';
        }
      } catch {
        // fall through
      }
    }
  }
  return fallback;
}

function serializeAuditPayload(val: Record<string, unknown> | null): string | null {
  if (!val) return null;
  const raw = JSON.stringify(val);
  return raw.length > 1900 ? `${raw.slice(0, 1897)}...` : raw;
}

function requireDb() {
  if (!db) {
    throw new MasterDataValidationError('ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase Firestore');
  }
  return db;
}

async function logMasterAudit(params: {
  actor: UserProfile;
  action: MasterAuditAction;
  entityType: MasterAuditEntityType;
  entityId: string;
  academicYearId?: string | null;
  summary: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  reason?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  try {
    await addDoc(collection(firestore, 'auditLogs'), {
      action: params.action,
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      targetUid: null,
      entityType: params.entityType,
      entityId: params.entityId,
      academicYearId: params.academicYearId ?? null,
      summary: params.summary.slice(0, 300),
      oldValue: serializeAuditPayload(params.oldValue ?? null),
      newValue: serializeAuditPayload(params.newValue ?? null),
      reason: params.reason ? params.reason.trim().slice(0, 500) : null,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Log audit failure without exposing stack traces in UI
    console.error('Failed to record master data audit log:', error);
  }
}

export async function assertAcademicYearWritable(
  academicYearId: string
): Promise<AcademicYearDoc> {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, 'academicYears', academicYearId));
  if (!snap.exists()) {
    throw new MasterDataValidationError(
      `ไม่พบปีการศึกษา พ.ศ. ${academicYearId} ในระบบ กรุณาสร้างปีการศึกษาก่อนดำเนินการ`
    );
  }
  const data = snap.data() as AcademicYearDoc;
  if (data.status === 'Closed') {
    throw new MasterDataValidationError(
      `ปีการศึกษา พ.ศ. ${academicYearId} ถูกปิดแล้ว (Closed) ทั้งปี — ไม่สามารถเพิ่ม แก้ไข หรือเปลี่ยนสถานะข้อมูลในปีนี้ได้ กรุณาเปิดปีการศึกษาใหม่ (Reopen) พร้อมระบุเหตุผลก่อน`
    );
  }
  return data;
}

// ==================== PART A: ACADEMIC YEAR MANAGEMENT ====================

export async function listAcademicYears(): Promise<AcademicYearDoc[]> {
  const firestore = requireDb();
  try {
    const q = query(
      collection(firestore, 'academicYears'),
      orderBy('year', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AcademicYearDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'academicYears');
  }
}

export async function createAcademicYear(
  actor: UserProfile,
  input: { year: number; name?: string }
): Promise<AcademicYearDoc> {
  const firestore = requireDb();
  const yearNum = Math.floor(Number(input.year));
  if (!Number.isInteger(yearNum) || yearNum < 2500 || yearNum > 2700) {
    throw new MasterDataValidationError(
      'กรุณาระบุปีการศึกษา พ.ศ. เป็นตัวเลข 4 หลัก ระหว่าง 2500 ถึง 2700'
    );
  }

  const academicYearId = String(yearNum);
  const name = (input.name?.trim() || `ปีการศึกษา ${academicYearId}`).slice(0, 120);
  const ref = doc(firestore, 'academicYears', academicYearId);

  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new MasterDataValidationError(
      `ปีการศึกษา พ.ศ. ${academicYearId} มีอยู่ในระบบแล้ว ไม่สามารถสร้างซ้ำได้`
    );
  }

  try {
    await setDoc(ref, {
      academicYearId,
      year: yearNum,
      name,
      status: 'Open',
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
      closedAt: null,
      closedBy: null,
      reopenedAt: null,
      reopenedBy: null,
      reopenReason: null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `academicYears/${academicYearId}`);
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'academicYear',
    entityId: academicYearId,
    academicYearId,
    summary: `สร้างปีการศึกษา พ.ศ. ${academicYearId} (${name}) สถานะ Open`,
    newValue: { academicYearId, year: yearNum, name, status: 'Open' },
  });

  const created = await getDoc(ref);
  return created.data() as AcademicYearDoc;
}

export async function updateAcademicYearName(
  actor: UserProfile,
  academicYearId: string,
  newName: string
): Promise<void> {
  const firestore = requireDb();
  const trimmed = newName.trim();
  if (!trimmed || trimmed.length > 120) {
    throw new MasterDataValidationError('กรุณาระบุชื่อปีการศึกษาความยาว 1–120 ตัวอักษร');
  }

  const current = await assertAcademicYearWritable(academicYearId);
  const ref = doc(firestore, 'academicYears', academicYearId);

  try {
    await updateDoc(ref, {
      name: trimmed,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `academicYears/${academicYearId}`);
  }

  await logMasterAudit({
    actor,
    action: 'UPDATE',
    entityType: 'academicYear',
    entityId: academicYearId,
    academicYearId,
    summary: `แก้ไขชื่อปีการศึกษา พ.ศ. ${academicYearId}`,
    oldValue: { name: current.name },
    newValue: { name: trimmed },
  });
}

export async function closeAcademicYear(
  actor: UserProfile,
  academicYearId: string
): Promise<void> {
  const firestore = requireDb();
  const current = await assertAcademicYearWritable(academicYearId);
  const ref = doc(firestore, 'academicYears', academicYearId);

  try {
    await updateDoc(ref, {
      status: 'Closed',
      closedAt: serverTimestamp(),
      closedBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `academicYears/${academicYearId}`);
  }

  await logMasterAudit({
    actor,
    action: 'CLOSE_YEAR',
    entityType: 'academicYear',
    entityId: academicYearId,
    academicYearId,
    summary: `ปิดปีการศึกษา พ.ศ. ${academicYearId} ทั้งปี (Whole-Year Closure)`,
    oldValue: { status: current.status },
    newValue: { status: 'Closed' },
  });
}

export async function reopenAcademicYear(
  actor: UserProfile,
  academicYearId: string,
  reopenReason: string
): Promise<void> {
  const firestore = requireDb();
  const trimmedReason = reopenReason.trim();
  if (trimmedReason.length < 3 || trimmedReason.length > 500) {
    throw new MasterDataValidationError(
      'กรุณาระบุเหตุผลการเปิดปีการศึกษาใหม่ (Reopen Reason) อย่างน้อย 3 ตัวอักษร และไม่เกิน 500 ตัวอักษร'
    );
  }

  const ref = doc(firestore, 'academicYears', academicYearId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError(`ไม่พบปีการศึกษา พ.ศ. ${academicYearId}`);
  }
  const current = snap.data() as AcademicYearDoc;
  if (current.status !== 'Closed') {
    throw new MasterDataValidationError(
      `ปีการศึกษา พ.ศ. ${academicYearId} ไม่ได้อยู่ในสถานะปิด (Closed)`
    );
  }

  try {
    await updateDoc(ref, {
      status: 'Reopened',
      reopenedAt: serverTimestamp(),
      reopenedBy: actor.uid,
      reopenReason: trimmedReason,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `academicYears/${academicYearId}`);
  }

  await logMasterAudit({
    actor,
    action: 'REOPEN_YEAR',
    entityType: 'academicYear',
    entityId: academicYearId,
    academicYearId,
    summary: `เปิดปีการศึกษา พ.ศ. ${academicYearId} ใหม่ (Reopened)`,
    oldValue: { status: 'Closed' },
    newValue: { status: 'Reopened', reopenReason: trimmedReason },
    reason: trimmedReason,
  });
}

// ==================== PART B: FACULTY MANAGEMENT ====================

export async function listFacultyMasters(): Promise<FacultyMasterDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(query(collection(firestore, 'faculties'), limit(200)));
    return snap.docs
      .map((d) => d.data() as FacultyMasterDoc)
      .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'faculties');
  }
}

export async function listFacultyYearRecords(
  academicYearId?: string
): Promise<FacultyYearRecordDoc[]> {
  const firestore = requireDb();
  try {
    const q = academicYearId
      ? query(
          collection(firestore, 'facultyYearRecords'),
          where('academicYearId', '==', academicYearId),
          limit(200)
        )
      : query(collection(firestore, 'facultyYearRecords'), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as FacultyYearRecordDoc)
      .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'facultyYearRecords');
  }
}

export async function createFacultyWithYearRecord(
  actor: UserProfile,
  input: {
    academicYearId: string;
    facultyCode: string;
    facultyNameTH: string;
    facultyNameEN: string;
    description: string;
  }
): Promise<FacultyYearRecordDoc> {
  const firestore = requireDb();
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);

  const facultyCode = validateCode(input.facultyCode, 'รหัสคณะ');
  const facultyNameTH = input.facultyNameTH.trim();
  const facultyNameEN = input.facultyNameEN.trim();
  const description = input.description.trim();

  if (!facultyNameTH || facultyNameTH.length > 200) {
    throw new MasterDataValidationError('กรุณาระบุชื่อคณะภาษาไทย (1–200 ตัวอักษร)');
  }
  if (facultyNameEN.length > 200) {
    throw new MasterDataValidationError('ชื่อคณะภาษาอังกฤษต้องไม่เกิน 200 ตัวอักษร');
  }
  if (description.length > 1000) {
    throw new MasterDataValidationError('คำอธิบายต้องไม่เกิน 1,000 ตัวอักษร');
  }

  // Prevent duplicate facultyCode across Master records
  const dupSnap = await getDocs(
    query(
      collection(firestore, 'faculties'),
      where('facultyCode', '==', facultyCode),
      limit(1)
    )
  );
  if (!dupSnap.empty) {
    throw new MasterDataValidationError(
      `รหัสคณะ "${facultyCode}" มีอยู่ในฐานข้อมูลหลักแล้ว หากต้องการเปิดคณะนี้ในปีการศึกษา ${input.academicYearId} กรุณาเลือกโหมด "เพิ่มคณะที่มีอยู่แล้วเข้าสู่ปีการศึกษา"`
    );
  }

  const facultyId = facultyCode.startsWith('FAC-')
    ? facultyCode
    : `FAC-${facultyCode}`;
  const facultyRef = doc(firestore, 'faculties', facultyId);
  const existingIdSnap = await getDoc(facultyRef);
  if (existingIdSnap.exists()) {
    throw new MasterDataValidationError(`รหัสอ้างอิงคณะ ${facultyId} ซ้ำกับข้อมูลที่มีอยู่แล้ว`);
  }

  const recordId = `${facultyId}_${input.academicYearId}`;
  const yearRecordRef = doc(firestore, 'facultyYearRecords', recordId);

  // Step 1: Create Faculty Master first (required for Security Rules exists() check)
  try {
    await setDoc(facultyRef, {
      facultyId,
      facultyCode,
      facultyNameTH,
      facultyNameEN,
      description,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `faculties/${facultyId}`);
  }

  // Step 2: Create Faculty Year Record for the selected year ONLY
  try {
    await setDoc(yearRecordRef, {
      facultyYearRecordId: recordId,
      facultyId,
      academicYearId: input.academicYearId,
      year: yearDoc.year,
      facultyCode,
      facultyNameTH,
      facultyNameEN,
      description,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `facultyYearRecords/${recordId}`);
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'facultyYearRecord',
    entityId: recordId,
    academicYearId: input.academicYearId,
    summary: `เพิ่มคณะใหม่ ${facultyCode} (${facultyNameTH}) ในปีการศึกษา ${input.academicYearId}`,
    newValue: {
      facultyId,
      facultyCode,
      facultyNameTH,
      facultyNameEN,
      academicYearId: input.academicYearId,
      isActive: true,
    },
  });

  const created = await getDoc(yearRecordRef);
  return created.data() as FacultyYearRecordDoc;
}

export async function addExistingFacultyToYear(
  actor: UserProfile,
  input: {
    facultyId: string;
    academicYearId: string;
    facultyNameTH: string;
    facultyNameEN: string;
    description: string;
  }
): Promise<FacultyYearRecordDoc> {
  const firestore = requireDb();
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);

  const masterSnap = await getDoc(doc(firestore, 'faculties', input.facultyId));
  if (!masterSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลคณะหลัก (Master) ที่เลือก');
  }
  const master = masterSnap.data() as FacultyMasterDoc;

  const facultyNameTH = input.facultyNameTH.trim();
  const facultyNameEN = input.facultyNameEN.trim();
  const description = input.description.trim();
  if (!facultyNameTH || facultyNameTH.length > 200) {
    throw new MasterDataValidationError('กรุณาระบุชื่อคณะภาษาไทย (1–200 ตัวอักษร)');
  }

  const recordId = `${master.facultyId}_${input.academicYearId}`;
  const yearRecordRef = doc(firestore, 'facultyYearRecords', recordId);
  const existingYearSnap = await getDoc(yearRecordRef);
  if (existingYearSnap.exists()) {
    throw new MasterDataValidationError(
      `คณะ ${master.facultyCode} มีรายการในปีการศึกษา ${input.academicYearId} อยู่แล้ว (หากถูกปิดใช้งาน สามารถกดเปิดใช้งานอีกครั้งได้จากตาราง)`
    );
  }

  try {
    await setDoc(yearRecordRef, {
      facultyYearRecordId: recordId,
      facultyId: master.facultyId,
      academicYearId: input.academicYearId,
      year: yearDoc.year,
      facultyCode: master.facultyCode,
      facultyNameTH,
      facultyNameEN,
      description,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `facultyYearRecords/${recordId}`);
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'facultyYearRecord',
    entityId: recordId,
    academicYearId: input.academicYearId,
    summary: `เปิดใช้งานคณะ ${master.facultyCode} (${facultyNameTH}) ในปีการศึกษา ${input.academicYearId}`,
    newValue: {
      facultyId: master.facultyId,
      facultyCode: master.facultyCode,
      facultyNameTH,
      facultyNameEN,
      academicYearId: input.academicYearId,
      isActive: true,
    },
  });

  const created = await getDoc(yearRecordRef);
  return created.data() as FacultyYearRecordDoc;
}

export async function updateFacultyYearRecord(
  actor: UserProfile,
  recordId: string,
  updates: {
    facultyNameTH: string;
    facultyNameEN: string;
    description: string;
  }
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'facultyYearRecords', recordId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลคณะประจำปีการศึกษาที่ต้องการแก้ไข');
  }
  const current = snap.data() as FacultyYearRecordDoc;
  await assertAcademicYearWritable(current.academicYearId);

  const facultyNameTH = updates.facultyNameTH.trim();
  const facultyNameEN = updates.facultyNameEN.trim();
  const description = updates.description.trim();

  if (!facultyNameTH || facultyNameTH.length > 200) {
    throw new MasterDataValidationError('กรุณาระบุชื่อคณะภาษาไทย (1–200 ตัวอักษร)');
  }

  try {
    await updateDoc(ref, {
      facultyNameTH,
      facultyNameEN,
      description,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `facultyYearRecords/${recordId}`);
  }

  await logMasterAudit({
    actor,
    action: 'UPDATE',
    entityType: 'facultyYearRecord',
    entityId: recordId,
    academicYearId: current.academicYearId,
    summary: `แก้ไขข้อมูลคณะ ${current.facultyCode} เฉพาะปีการศึกษา ${current.academicYearId}`,
    oldValue: {
      facultyNameTH: current.facultyNameTH,
      facultyNameEN: current.facultyNameEN,
      description: current.description,
    },
    newValue: { facultyNameTH, facultyNameEN, description },
  });
}

export async function toggleFacultyYearStatus(
  actor: UserProfile,
  recordId: string,
  nextIsActive: boolean
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'facultyYearRecords', recordId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลคณะประจำปีการศึกษา');
  }
  const current = snap.data() as FacultyYearRecordDoc;
  await assertAcademicYearWritable(current.academicYearId);

  try {
    await updateDoc(ref, {
      isActive: nextIsActive,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `facultyYearRecords/${recordId}`);
  }

  await logMasterAudit({
    actor,
    action: nextIsActive ? 'REACTIVATE' : 'DEACTIVATE',
    entityType: 'facultyYearRecord',
    entityId: recordId,
    academicYearId: current.academicYearId,
    summary: `${nextIsActive ? 'เปิดใช้งานคณะ' : 'ปิดใช้งานคณะ (Soft Delete)'} ${current.facultyCode} ในปีการศึกษา ${current.academicYearId}`,
    oldValue: { isActive: current.isActive },
    newValue: { isActive: nextIsActive },
  });
}

// ==================== PART C: CURRICULUM MANAGEMENT ====================

export async function listCurriculumMasters(): Promise<CurriculumMasterDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(query(collection(firestore, 'curricula'), limit(300)));
    return snap.docs
      .map((d) => d.data() as CurriculumMasterDoc)
      .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'curricula');
  }
}

export async function listCurriculumYearRecords(
  academicYearId?: string
): Promise<CurriculumYearRecordDoc[]> {
  const firestore = requireDb();
  try {
    const q = academicYearId
      ? query(
          collection(firestore, 'curriculumYearRecords'),
          where('academicYearId', '==', academicYearId),
          limit(300)
        )
      : query(collection(firestore, 'curriculumYearRecords'), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CurriculumYearRecordDoc)
      .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'curriculumYearRecords');
  }
}

async function assertFacultyActiveInYear(
  facultyId: string,
  academicYearId: string
): Promise<FacultyYearRecordDoc> {
  const firestore = requireDb();
  const snap = await getDoc(
    doc(firestore, 'facultyYearRecords', `${facultyId}_${academicYearId}`)
  );
  if (!snap.exists()) {
    throw new MasterDataValidationError(
      `คณะที่เลือกยังไม่ได้เปิดใช้งานในปีการศึกษา ${academicYearId} กรุณาเพิ่มคณะเข้าสู่ปีการศึกษานี้ก่อน`
    );
  }
  const data = snap.data() as FacultyYearRecordDoc;
  if (!data.isActive) {
    throw new MasterDataValidationError(
      `คณะ "${data.facultyNameTH}" ถูกปิดใช้งาน (Inactive) ในปีการศึกษา ${academicYearId} ไม่สามารถผูกหลักสูตรที่เปิดใช้งานได้`
    );
  }
  return data;
}

export async function createCurriculumWithYearRecord(
  actor: UserProfile,
  input: {
    academicYearId: string;
    curriculumCode: string;
    curriculumNameTH: string;
    curriculumNameEN: string;
    facultyId: string;
    degreeLevel: string;
    programType: string;
    description: string;
  }
): Promise<CurriculumYearRecordDoc> {
  const firestore = requireDb();
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);
  await assertFacultyActiveInYear(input.facultyId, input.academicYearId);

  const curriculumCode = validateCode(input.curriculumCode, 'รหัสหลักสูตร');
  const curriculumNameTH = input.curriculumNameTH.trim();
  const curriculumNameEN = input.curriculumNameEN.trim();
  const degreeLevel = input.degreeLevel.trim();
  const programType = input.programType.trim();
  const description = input.description.trim();

  if (!curriculumNameTH || curriculumNameTH.length > 250) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหลักสูตรภาษาไทย (1–250 ตัวอักษร)');
  }
  if (!degreeLevel || degreeLevel.length > 80) {
    throw new MasterDataValidationError('กรุณาระบุระดับการศึกษา');
  }
  if (!programType || programType.length > 80) {
    throw new MasterDataValidationError('กรุณาระบุประเภทหลักสูตร');
  }

  // Block duplicate curriculumCode across Master records
  const dupSnap = await getDocs(
    query(
      collection(firestore, 'curricula'),
      where('curriculumCode', '==', curriculumCode),
      limit(1)
    )
  );
  if (!dupSnap.empty) {
    throw new MasterDataValidationError(
      `รหัสหลักสูตร "${curriculumCode}" มีอยู่ในฐานข้อมูลหลักแล้ว หากต้องการเปิดหลักสูตรนี้ในปีการศึกษา ${input.academicYearId} กรุณาใช้โหมด "เปิดหลักสูตรที่มีอยู่แล้วในปีการศึกษานี้"`
    );
  }

  const curriculumId = curriculumCode.startsWith('CUR-')
    ? curriculumCode
    : `CUR-${curriculumCode}`;
  const curriculumRef = doc(firestore, 'curricula', curriculumId);
  const existingIdSnap = await getDoc(curriculumRef);
  if (existingIdSnap.exists()) {
    throw new MasterDataValidationError(
      `รหัสอ้างอิงหลักสูตร ${curriculumId} ซ้ำกับข้อมูลที่มีอยู่แล้ว`
    );
  }

  const recordId = `${curriculumId}_${input.academicYearId}`;
  const yearRecordRef = doc(firestore, 'curriculumYearRecords', recordId);

  // Step 1: Create Curriculum Master
  try {
    await setDoc(curriculumRef, {
      curriculumId,
      curriculumCode,
      curriculumNameTH,
      curriculumNameEN,
      degreeLevel,
      programType,
      facultyId: input.facultyId,
      description,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `curricula/${curriculumId}`);
  }

  // Step 2: Create Curriculum Year Record (isolated to selected year)
  try {
    await setDoc(yearRecordRef, {
      curriculumYearRecordId: recordId,
      curriculumId,
      academicYearId: input.academicYearId,
      year: yearDoc.year,
      curriculumCode,
      curriculumNameTH,
      curriculumNameEN,
      facultyId: input.facultyId,
      degreeLevel,
      programType,
      description,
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
      `curriculumYearRecords/${recordId}`
    );
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'curriculumYearRecord',
    entityId: recordId,
    academicYearId: input.academicYearId,
    summary: `เพิ่มหลักสูตรใหม่ ${curriculumCode} (${curriculumNameTH}) ในปีการศึกษา ${input.academicYearId}`,
    newValue: {
      curriculumId,
      curriculumCode,
      curriculumNameTH,
      facultyId: input.facultyId,
      degreeLevel,
      programType,
      academicYearId: input.academicYearId,
      isActive: true,
    },
  });

  const created = await getDoc(yearRecordRef);
  return created.data() as CurriculumYearRecordDoc;
}

export async function addExistingCurriculumToYear(
  actor: UserProfile,
  input: {
    curriculumId: string;
    academicYearId: string;
    curriculumNameTH: string;
    curriculumNameEN: string;
    facultyId: string;
    degreeLevel: string;
    programType: string;
    description: string;
  }
): Promise<CurriculumYearRecordDoc> {
  const firestore = requireDb();
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);
  await assertFacultyActiveInYear(input.facultyId, input.academicYearId);

  const masterSnap = await getDoc(doc(firestore, 'curricula', input.curriculumId));
  if (!masterSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลหลักสูตรหลัก (Master) ที่เลือก');
  }
  const master = masterSnap.data() as CurriculumMasterDoc;

  const curriculumNameTH = input.curriculumNameTH.trim();
  const curriculumNameEN = input.curriculumNameEN.trim();
  const degreeLevel = input.degreeLevel.trim();
  const programType = input.programType.trim();
  const description = input.description.trim();

  if (!curriculumNameTH || curriculumNameTH.length > 250) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหลักสูตรภาษาไทย (1–250 ตัวอักษร)');
  }

  const recordId = `${master.curriculumId}_${input.academicYearId}`;
  const yearRecordRef = doc(firestore, 'curriculumYearRecords', recordId);
  const existingYearSnap = await getDoc(yearRecordRef);
  if (existingYearSnap.exists()) {
    throw new MasterDataValidationError(
      `หลักสูตร ${master.curriculumCode} มีรายการในปีการศึกษา ${input.academicYearId} อยู่แล้ว`
    );
  }

  try {
    await setDoc(yearRecordRef, {
      curriculumYearRecordId: recordId,
      curriculumId: master.curriculumId,
      academicYearId: input.academicYearId,
      year: yearDoc.year,
      curriculumCode: master.curriculumCode,
      curriculumNameTH,
      curriculumNameEN,
      facultyId: input.facultyId,
      degreeLevel,
      programType,
      description,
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
      `curriculumYearRecords/${recordId}`
    );
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'curriculumYearRecord',
    entityId: recordId,
    academicYearId: input.academicYearId,
    summary: `เปิดหลักสูตร ${master.curriculumCode} (${curriculumNameTH}) ในปีการศึกษา ${input.academicYearId}`,
    newValue: {
      curriculumId: master.curriculumId,
      curriculumCode: master.curriculumCode,
      curriculumNameTH,
      facultyId: input.facultyId,
      degreeLevel,
      programType,
      academicYearId: input.academicYearId,
      isActive: true,
    },
  });

  const created = await getDoc(yearRecordRef);
  return created.data() as CurriculumYearRecordDoc;
}

export async function updateCurriculumYearRecord(
  actor: UserProfile,
  recordId: string,
  updates: {
    curriculumNameTH: string;
    curriculumNameEN: string;
    facultyId: string;
    degreeLevel: string;
    programType: string;
    description: string;
  }
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'curriculumYearRecords', recordId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลหลักสูตรประจำปีการศึกษา');
  }
  const current = snap.data() as CurriculumYearRecordDoc;
  await assertAcademicYearWritable(current.academicYearId);
  if (current.isActive) {
    await assertFacultyActiveInYear(updates.facultyId, current.academicYearId);
  }

  const curriculumNameTH = updates.curriculumNameTH.trim();
  const curriculumNameEN = updates.curriculumNameEN.trim();
  const degreeLevel = updates.degreeLevel.trim();
  const programType = updates.programType.trim();
  const description = updates.description.trim();

  if (!curriculumNameTH || curriculumNameTH.length > 250) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหลักสูตรภาษาไทย (1–250 ตัวอักษร)');
  }

  try {
    await updateDoc(ref, {
      curriculumNameTH,
      curriculumNameEN,
      facultyId: updates.facultyId,
      degreeLevel,
      programType,
      description,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `curriculumYearRecords/${recordId}`
    );
  }

  await logMasterAudit({
    actor,
    action: 'UPDATE',
    entityType: 'curriculumYearRecord',
    entityId: recordId,
    academicYearId: current.academicYearId,
    summary: `แก้ไขหลักสูตร ${current.curriculumCode} เฉพาะปีการศึกษา ${current.academicYearId}`,
    oldValue: {
      curriculumNameTH: current.curriculumNameTH,
      facultyId: current.facultyId,
      degreeLevel: current.degreeLevel,
      programType: current.programType,
    },
    newValue: {
      curriculumNameTH,
      facultyId: updates.facultyId,
      degreeLevel,
      programType,
    },
  });
}

export async function toggleCurriculumYearStatus(
  actor: UserProfile,
  recordId: string,
  nextIsActive: boolean
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'curriculumYearRecords', recordId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลหลักสูตรประจำปีการศึกษา');
  }
  const current = snap.data() as CurriculumYearRecordDoc;
  await assertAcademicYearWritable(current.academicYearId);
  if (nextIsActive) {
    await assertFacultyActiveInYear(current.facultyId, current.academicYearId);
  }

  try {
    await updateDoc(ref, {
      isActive: nextIsActive,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `curriculumYearRecords/${recordId}`
    );
  }

  await logMasterAudit({
    actor,
    action: nextIsActive ? 'REACTIVATE' : 'DEACTIVATE',
    entityType: 'curriculumYearRecord',
    entityId: recordId,
    academicYearId: current.academicYearId,
    summary: `${nextIsActive ? 'เปิดใช้งานหลักสูตร' : 'ปิดใช้งานหลักสูตร (Soft Delete)'} ${current.curriculumCode} ในปีการศึกษา ${current.academicYearId}`,
    oldValue: { isActive: current.isActive },
    newValue: { isActive: nextIsActive },
  });
}

// ==================== PART D: INSTRUCTOR MASTER & YEAR RECORDS ====================

export async function listInstructorMasters(): Promise<InstructorMasterDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(query(collection(firestore, 'instructors'), limit(400)));
    return snap.docs
      .map((d) => d.data() as InstructorMasterDoc)
      .sort((a, b) => a.instructorCode.localeCompare(b.instructorCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'instructors');
  }
}

export async function listInstructorYearRecords(
  academicYearId?: string
): Promise<InstructorYearRecordDoc[]> {
  const firestore = requireDb();
  try {
    const q = academicYearId
      ? query(
          collection(firestore, 'instructorYearRecords'),
          where('academicYearId', '==', academicYearId),
          limit(400)
        )
      : query(collection(firestore, 'instructorYearRecords'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as InstructorYearRecordDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'instructorYearRecords');
  }
}

export async function createInstructor(
  actor: UserProfile,
  input: {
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
    academicYearId?: string | null;
  }
): Promise<InstructorMasterDoc> {
  const firestore = requireDb();
  const instructorCode = validateCode(input.instructorCode, 'รหัสอาจารย์');
  const prefix = input.prefix.trim();
  const firstNameTH = input.firstNameTH.trim();
  const lastNameTH = input.lastNameTH.trim();
  const firstNameEN = input.firstNameEN.trim();
  const lastNameEN = input.lastNameEN.trim();
  const gender = input.gender.trim();
  const highestDegree = input.highestDegree.trim();
  const academicPosition = input.academicPosition.trim();
  const employmentStatus = input.employmentStatus.trim();

  if (!firstNameTH || !lastNameTH) {
    throw new MasterDataValidationError('กรุณาระบุชื่อและนามสกุลภาษาไทยของอาจารย์');
  }
  if (!highestDegree || !academicPosition || !employmentStatus) {
    throw new MasterDataValidationError(
      'กรุณาระบุวุฒิการศึกษา ตำแหน่งทางวิชาการ และสถานะการปฏิบัติงานให้ครบถ้วน'
    );
  }

  let writableYear: AcademicYearDoc | null = null;
  if (input.academicYearId) {
    writableYear = await assertAcademicYearWritable(input.academicYearId);
  }

  const dupSnap = await getDocs(
    query(
      collection(firestore, 'instructors'),
      where('instructorCode', '==', instructorCode),
      limit(1)
    )
  );
  if (!dupSnap.empty) {
    throw new MasterDataValidationError(
      `รหัสอาจารย์ "${instructorCode}" มีอยู่ในระบบแล้ว ไม่สามารถสร้างข้อมูลอาจารย์ซ้ำได้`
    );
  }

  const instructorId = instructorCode.startsWith('INS-')
    ? instructorCode
    : `INS-${instructorCode}`;
  const masterRef = doc(firestore, 'instructors', instructorId);
  const existingIdSnap = await getDoc(masterRef);
  if (existingIdSnap.exists()) {
    throw new MasterDataValidationError(`รหัสอ้างอิงอาจารย์ ${instructorId} ซ้ำกับข้อมูลเดิม`);
  }

  // Step 1: Create Master Record
  try {
    await setDoc(masterRef, {
      instructorId,
      instructorCode,
      prefix,
      firstNameTH,
      lastNameTH,
      firstNameEN,
      lastNameEN,
      gender,
      highestDegree,
      academicPosition,
      employmentStatus,
      isActive: true,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `instructors/${instructorId}`);
  }

  // Step 2: Create Year Snapshot Record if an Open/Reopened year is selected
  if (writableYear) {
    const yearRecordId = `${instructorId}_${writableYear.academicYearId}`;
    try {
      await setDoc(doc(firestore, 'instructorYearRecords', yearRecordId), {
        instructorYearRecordId: yearRecordId,
        instructorId,
        academicYearId: writableYear.academicYearId,
        year: writableYear.year,
        highestDegree,
        academicPosition,
        employmentStatus,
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
        `instructorYearRecords/${yearRecordId}`
      );
    }
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'instructor',
    entityId: instructorId,
    academicYearId: writableYear?.academicYearId ?? null,
    summary: `เพิ่มข้อมูลอาจารย์ ${instructorCode} (${prefix}${firstNameTH} ${lastNameTH})`,
    newValue: {
      instructorId,
      instructorCode,
      nameTH: `${prefix}${firstNameTH} ${lastNameTH}`,
      highestDegree,
      academicPosition,
      employmentStatus,
    },
  });

  const created = await getDoc(masterRef);
  return created.data() as InstructorMasterDoc;
}

export async function updateInstructorProfileAndYearRecord(
  actor: UserProfile,
  instructorId: string,
  academicYearId: string | null,
  updates: {
    prefix: string;
    firstNameTH: string;
    lastNameTH: string;
    firstNameEN: string;
    lastNameEN: string;
    gender: string;
    highestDegree: string;
    academicPosition: string;
    employmentStatus: string;
  }
): Promise<void> {
  const firestore = requireDb();
  const masterRef = doc(firestore, 'instructors', instructorId);
  const masterSnap = await getDoc(masterRef);
  if (!masterSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลอาจารย์ที่ต้องการแก้ไข');
  }
  const currentMaster = masterSnap.data() as InstructorMasterDoc;

  let writableYear: AcademicYearDoc | null = null;
  if (academicYearId) {
    writableYear = await assertAcademicYearWritable(academicYearId);
  }

  const prefix = updates.prefix.trim();
  const firstNameTH = updates.firstNameTH.trim();
  const lastNameTH = updates.lastNameTH.trim();
  const firstNameEN = updates.firstNameEN.trim();
  const lastNameEN = updates.lastNameEN.trim();
  const gender = updates.gender.trim();
  const highestDegree = updates.highestDegree.trim();
  const academicPosition = updates.academicPosition.trim();
  const employmentStatus = updates.employmentStatus.trim();

  if (!firstNameTH || !lastNameTH) {
    throw new MasterDataValidationError('กรุณาระบุชื่อและนามสกุลภาษาไทยของอาจารย์');
  }

  try {
    await updateDoc(masterRef, {
      prefix,
      firstNameTH,
      lastNameTH,
      firstNameEN,
      lastNameEN,
      gender,
      highestDegree,
      academicPosition,
      employmentStatus,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `instructors/${instructorId}`);
  }

  // Update ONLY the selected academic year's snapshot so prior years' snapshots remain preserved
  if (writableYear) {
    const yearRecordId = `${instructorId}_${writableYear.academicYearId}`;
    const yearRef = doc(firestore, 'instructorYearRecords', yearRecordId);
    const existingYearSnap = await getDoc(yearRef);
    try {
      if (existingYearSnap.exists()) {
        await updateDoc(yearRef, {
          highestDegree,
          academicPosition,
          employmentStatus,
          updatedAt: serverTimestamp(),
          updatedBy: actor.uid,
        });
      } else {
        await setDoc(yearRef, {
          instructorYearRecordId: yearRecordId,
          instructorId,
          academicYearId: writableYear.academicYearId,
          year: writableYear.year,
          highestDegree,
          academicPosition,
          employmentStatus,
          isActive: currentMaster.isActive,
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
        `instructorYearRecords/${yearRecordId}`
      );
    }
  }

  await logMasterAudit({
    actor,
    action: 'UPDATE',
    entityType: 'instructor',
    entityId: instructorId,
    academicYearId: writableYear?.academicYearId ?? null,
    summary: `แก้ไขข้อมูลอาจารย์ ${currentMaster.instructorCode}${writableYear ? ` (รวมสถานะปี ${writableYear.academicYearId})` : ''}`,
    oldValue: {
      firstNameTH: currentMaster.firstNameTH,
      lastNameTH: currentMaster.lastNameTH,
      highestDegree: currentMaster.highestDegree,
      academicPosition: currentMaster.academicPosition,
      employmentStatus: currentMaster.employmentStatus,
    },
    newValue: {
      firstNameTH,
      lastNameTH,
      highestDegree,
      academicPosition,
      employmentStatus,
    },
  });
}

export async function toggleInstructorMasterStatus(
  actor: UserProfile,
  instructorId: string,
  nextIsActive: boolean
): Promise<void> {
  const firestore = requireDb();
  const masterRef = doc(firestore, 'instructors', instructorId);
  const snap = await getDoc(masterRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลอาจารย์');
  }
  const current = snap.data() as InstructorMasterDoc;

  try {
    await updateDoc(masterRef, {
      isActive: nextIsActive,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `instructors/${instructorId}`);
  }

  await logMasterAudit({
    actor,
    action: nextIsActive ? 'REACTIVATE' : 'DEACTIVATE',
    entityType: 'instructor',
    entityId: instructorId,
    academicYearId: null,
    summary: `${nextIsActive ? 'เปิดใช้งานอาจารย์' : 'ปิดใช้งานอาจารย์ (Soft Delete)'} ${current.instructorCode} (${current.prefix}${current.firstNameTH} ${current.lastNameTH})`,
    oldValue: { isActive: current.isActive },
    newValue: { isActive: nextIsActive },
  });
}

// ==================== PART D2: INSTRUCTOR ASSIGNMENTS (MANY-TO-MANY) ====================

export async function listInstructorAssignments(
  academicYearId?: string
): Promise<InstructorAssignmentDoc[]> {
  const firestore = requireDb();
  try {
    const q = academicYearId
      ? query(
          collection(firestore, 'instructorAssignments'),
          where('academicYearId', '==', academicYearId),
          limit(500)
        )
      : query(collection(firestore, 'instructorAssignments'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as InstructorAssignmentDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'instructorAssignments');
  }
}

export async function createInstructorAssignment(
  actor: UserProfile,
  input: {
    academicYearId: string;
    facultyId: string;
    curriculumId: string;
    instructorId: string;
    assignmentType: InstructorAssignmentType;
    note?: string;
  }
): Promise<InstructorAssignmentDoc> {
  const firestore = requireDb();
  const yearDoc = await assertAcademicYearWritable(input.academicYearId);

  // Verify curriculum is active in this year and matches facultyId
  const curYearSnap = await getDoc(
    doc(
      firestore,
      'curriculumYearRecords',
      `${input.curriculumId}_${input.academicYearId}`
    )
  );
  if (!curYearSnap.exists()) {
    throw new MasterDataValidationError(
      `ไม่พบหลักสูตรที่เลือกในปีการศึกษา ${input.academicYearId}`
    );
  }
  const curYear = curYearSnap.data() as CurriculumYearRecordDoc;
  if (!curYear.isActive) {
    throw new MasterDataValidationError(
      `หลักสูตร "${curYear.curriculumNameTH}" ถูกปิดใช้งานในปีการศึกษา ${input.academicYearId} ไม่สามารถผูกอาจารย์ได้`
    );
  }
  if (curYear.facultyId !== input.facultyId) {
    throw new MasterDataValidationError('ข้อมูลคณะไม่ตรงกับสังกัดของหลักสูตรในปีการศึกษานี้');
  }

  // Verify instructor master exists and is active
  const insSnap = await getDoc(doc(firestore, 'instructors', input.instructorId));
  if (!insSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลอาจารย์ที่เลือก');
  }
  const ins = insSnap.data() as InstructorMasterDoc;
  if (!ins.isActive) {
    throw new MasterDataValidationError(
      `อาจารย์ "${ins.prefix}${ins.firstNameTH} ${ins.lastNameTH}" อยู่ในสถานะปิดใช้งาน (Inactive) ไม่สามารถผูกเข้าหลักสูตรได้`
    );
  }

  const note = (input.note ?? '').trim().slice(0, 300);

  if (input.assignmentType === 'curriculumResponsible') {
    const deterministicId = `${input.academicYearId}_${input.curriculumId}_${input.instructorId}_responsible`;
    const ref = doc(firestore, 'instructorAssignments', deterministicId);
    const existingSnap = await getDoc(ref);

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as InstructorAssignmentDoc;
      if (existingData.isActive) {
        throw new MasterDataValidationError(
          `อาจารย์ ${ins.instructorCode} (${ins.prefix}${ins.firstNameTH} ${ins.lastNameTH}) ถูกกำหนดเป็น "อาจารย์ผู้รับผิดชอบหลักสูตร" ในหลักสูตร ${curYear.curriculumCode} ปีการศึกษา ${input.academicYearId} แล้ว ไม่สามารถเพิ่มซ้ำได้`
        );
      }

      // Previously soft-deleted: reactivate cleanly
      try {
        await updateDoc(ref, {
          isActive: true,
          note,
          updatedAt: serverTimestamp(),
          updatedBy: actor.uid,
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `instructorAssignments/${deterministicId}`
        );
      }

      await logMasterAudit({
        actor,
        action: 'REACTIVATE',
        entityType: 'instructorAssignment',
        entityId: deterministicId,
        academicYearId: input.academicYearId,
        summary: `เปิดใช้งานการกำหนดอาจารย์ผู้รับผิดชอบหลักสูตร ${ins.instructorCode} -> ${curYear.curriculumCode} (ปี ${input.academicYearId})`,
        oldValue: { isActive: false },
        newValue: { isActive: true, note },
      });

      const updated = await getDoc(ref);
      return updated.data() as InstructorAssignmentDoc;
    }

    try {
      await setDoc(ref, {
        assignmentId: deterministicId,
        academicYearId: input.academicYearId,
        year: yearDoc.year,
        facultyId: input.facultyId,
        curriculumId: input.curriculumId,
        instructorId: input.instructorId,
        assignmentType: 'curriculumResponsible',
        note,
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
        `instructorAssignments/${deterministicId}`
      );
    }

    await logMasterAudit({
      actor,
      action: 'CREATE',
      entityType: 'instructorAssignment',
      entityId: deterministicId,
      academicYearId: input.academicYearId,
      summary: `กำหนดอาจารย์ผู้รับผิดชอบหลักสูตร ${ins.instructorCode} -> ${curYear.curriculumCode} (ปี ${input.academicYearId})`,
      newValue: {
        assignmentId: deterministicId,
        academicYearId: input.academicYearId,
        curriculumId: input.curriculumId,
        instructorId: input.instructorId,
        assignmentType: 'curriculumResponsible',
        note,
      },
    });

    const created = await getDoc(ref);
    return created.data() as InstructorAssignmentDoc;
  }

  // curriculumLecturer & courseInstructor: Many-to-Many & multi-entry allowed
  const randomSuffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const assignmentId = `ASG_${input.academicYearId}_${Date.now()}_${randomSuffix}`;
  const ref = doc(firestore, 'instructorAssignments', assignmentId);

  try {
    await setDoc(ref, {
      assignmentId,
      academicYearId: input.academicYearId,
      year: yearDoc.year,
      facultyId: input.facultyId,
      curriculumId: input.curriculumId,
      instructorId: input.instructorId,
      assignmentType: input.assignmentType,
      note,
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
      `instructorAssignments/${assignmentId}`
    );
  }

  await logMasterAudit({
    actor,
    action: 'CREATE',
    entityType: 'instructorAssignment',
    entityId: assignmentId,
    academicYearId: input.academicYearId,
    summary: `กำหนดอาจารย์ (${input.assignmentType}) ${ins.instructorCode} -> ${curYear.curriculumCode} (ปี ${input.academicYearId})`,
    newValue: {
      assignmentId,
      academicYearId: input.academicYearId,
      curriculumId: input.curriculumId,
      instructorId: input.instructorId,
      assignmentType: input.assignmentType,
      note,
    },
  });

  const created = await getDoc(ref);
  return created.data() as InstructorAssignmentDoc;
}

export async function toggleInstructorAssignmentStatus(
  actor: UserProfile,
  assignmentId: string,
  nextIsActive: boolean
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'instructorAssignments', assignmentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการกำหนดอาจารย์เข้าหลักสูตร');
  }
  const current = snap.data() as InstructorAssignmentDoc;
  await assertAcademicYearWritable(current.academicYearId);

  try {
    await updateDoc(ref, {
      isActive: nextIsActive,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `instructorAssignments/${assignmentId}`
    );
  }

  await logMasterAudit({
    actor,
    action: nextIsActive ? 'REACTIVATE' : 'DEACTIVATE',
    entityType: 'instructorAssignment',
    entityId: assignmentId,
    academicYearId: current.academicYearId,
    summary: `${nextIsActive ? 'เปิดใช้งาน' : 'ยกเลิก (Soft Delete)'}การกำหนดอาจารย์ ${current.instructorId} ในหลักสูตร ${current.curriculumId} (ปี ${current.academicYearId})`,
    oldValue: { isActive: current.isActive },
    newValue: { isActive: nextIsActive },
  });
}

// ==================== AUDIT LOG QUERY ====================

export async function listMasterAuditLogs(filters?: {
  entityType?: MasterAuditEntityType;
  entityId?: string;
  academicYearId?: string;
}): Promise<MasterAuditLogDoc[]> {
  const firestore = requireDb();
  try {
    const q = query(
      collection(firestore, 'auditLogs'),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    let items: MasterAuditLogDoc[] = snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        action: String(raw.action ?? ''),
        entityType: String(raw.entityType ?? 'user'),
        entityId: String(raw.entityId ?? raw.targetUid ?? ''),
        academicYearId:
          typeof raw.academicYearId === 'string' ? raw.academicYearId : null,
        actorUid: String(raw.actorUid ?? ''),
        actorEmail: String(raw.actorEmail ?? ''),
        summary: String(raw.summary ?? ''),
        oldValue: typeof raw.oldValue === 'string' ? raw.oldValue : null,
        newValue: typeof raw.newValue === 'string' ? raw.newValue : null,
        reason: typeof raw.reason === 'string' ? raw.reason : null,
        createdAt: (raw.createdAt as Timestamp | null) ?? null,
      };
    });

    if (filters?.entityType) {
      items = items.filter((item) => item.entityType === filters.entityType);
    }
    if (filters?.entityId) {
      items = items.filter((item) => item.entityId === filters.entityId);
    }
    if (filters?.academicYearId) {
      items = items.filter(
        (item) => item.academicYearId === filters.academicYearId
      );
    }
    return items.slice(0, 50);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}
