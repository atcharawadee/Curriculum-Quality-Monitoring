import {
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
import { buildDeterministicTargetId } from './indicatorTargetService';
import {
  assertAcademicYearWritable,
  MasterDataValidationError,
} from './masterDataService';
import {
  buildDeterministicPerformanceRecordId,
  evaluatePerformanceAgainstSameScopeTarget,
  parseAndValidateActualValue,
} from './performanceExcelEngine';
import type { UserProfile } from '../types/auth';
import type {
  IndicatorDoc,
  IndicatorOrgLevel,
  IndicatorTargetDoc,
} from '../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../types/masterData';
import type {
  ExcelImportMode,
  ImportBatchStatus,
  ImportCommitRowStatus,
  ImportTargetLevel,
  PerformanceChangeAction,
  PerformanceChangeLogDoc,
  PerformanceImportBatchDoc,
  PerformanceImportRowDoc,
  PerformanceImportTemplateDoc,
  PerformanceRecordDoc,
  PerformanceRecordStatus,
  PerformanceReportingPeriodDoc,
  ReportingPeriodType,
  ValidatedExcelRow,
} from '../types/performance';

export const CLOSED_YEAR_ERROR_TH =
  'ปีการศึกษานี้ปิดการบันทึกข้อมูลแล้ว ไม่สามารถเพิ่ม แก้ไข หรือนำเข้าข้อมูลได้';

function requireDb() {
  if (!db) {
    throw new MasterDataValidationError(
      'ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase Firestore'
    );
  }
  return db;
}

function generateStableId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

function serializeAuditValue(val: Record<string, unknown> | null): string | null {
  if (!val) return null;
  const raw = JSON.stringify(val);
  return raw.length > 1800 ? `${raw.slice(0, 1797)}...` : raw;
}

function sanitizeStringMap(
  input: Record<string, string>,
  maxKeys = 25,
  maxValLen = 300
): Record<string, string> {
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of Object.entries(input)) {
    if (count >= maxKeys) break;
    const cleanKey = k.trim().slice(0, 80);
    if (!cleanKey) continue;
    out[cleanKey] = String(v ?? '').trim().slice(0, maxValLen);
    count += 1;
  }
  return out;
}

async function assertYearOpenForPerformance(
  academicYearId: string
): Promise<AcademicYearDoc> {
  try {
    return await assertAcademicYearWritable(academicYearId);
  } catch {
    throw new MasterDataValidationError(CLOSED_YEAR_ERROR_TH);
  }
}

async function writePerformanceChangeLog(params: {
  actor: UserProfile;
  recordId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  indicatorId: string;
  action: PerformanceChangeAction;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  reason?: string | null;
  source: 'MANUAL' | 'EXCEL_IMPORT' | 'WORKFLOW';
}): Promise<void> {
  const firestore = requireDb();
  const logId = generateStableId('PLOG');
  try {
    await setDoc(doc(firestore, 'performance_change_logs', logId), {
      logId,
      recordId: params.recordId,
      academicYearId: params.academicYearId,
      level: params.level,
      indicatorId: params.indicatorId,
      action: params.action,
      previousValue: serializeAuditValue(params.previousValue ?? null),
      newValue: serializeAuditValue(params.newValue ?? null),
      changedBy: params.actor.uid,
      changedByEmail: params.actor.email,
      changedAt: serverTimestamp(),
      reason: params.reason ? params.reason.trim().slice(0, 500) : null,
      source: params.source,
    });
  } catch (error) {
    console.error('Failed to write performance_change_logs:', error);
  }
}

// ==================== PERFORMANCE RECORDS (SCOPED READS) ====================

export async function listScopedPerformanceRecords(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<PerformanceRecordDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'performance_records'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'performance_records'), limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as PerformanceRecordDoc);
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'performance_records'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as PerformanceRecordDoc);
      return params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows;
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'performance_records'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as PerformanceRecordDoc);
    return params.academicYearId
      ? rows.filter((r) => r.academicYearId === params.academicYearId)
      : rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'performance_records');
  }
}

// ==================== MANUAL DATA ENTRY (CREATE & UPDATE) ====================

export interface CreateManualPerformanceInput {
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  rawActualValue: string | boolean;
  details?: string;
  note?: string;
  reportingPeriodId?: string | null;
  reportingPeriodType?: ReportingPeriodType | null;
  submitForReviewImmediately?: boolean;
}

export async function createManualPerformanceRecord(
  actor: UserProfile,
  input: CreateManualPerformanceInput
): Promise<PerformanceRecordDoc> {
  const firestore = requireDb();

  // 1. Academic Year Validation (Whole-Year Closure)
  const yearDoc = await assertYearOpenForPerformance(input.academicYearId);

  // 2. Indicator Validation (Module 4)
  const indSnap = await getDoc(doc(firestore, 'indicators', input.indicatorId));
  if (!indSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบตัวชี้วัดที่เลือกในระบบ (Module 4)');
  }
  const indicator = indSnap.data() as IndicatorDoc;
  if (indicator.status !== 'active') {
    throw new MasterDataValidationError(
      `ตัวชี้วัด "${indicator.indicatorCode}" ถูกปิดใช้งานอยู่ ไม่สามารถบันทึกผลการดำเนินงานได้`
    );
  }
  if (!indicator.applicableLevels.includes(input.level)) {
    throw new MasterDataValidationError(
      `ตัวชี้วัด "${indicator.indicatorCode}" ไม่ได้เปิดใช้งานสำหรับระดับ ${input.level}`
    );
  }

  // 3. Organization Validation (Module 3 Master Data)
  let facultyId: string | null = null;
  let curriculumId: string | null = null;

  if (input.level === 'UNIVERSITY') {
    facultyId = null;
    curriculumId = null;
  } else if (input.level === 'FACULTY') {
    if (!input.facultyId) {
      throw new MasterDataValidationError('กรุณาเลือกคณะสำหรับผลการดำเนินงานระดับคณะ');
    }
    facultyId = input.facultyId;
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
        'กรุณาเลือกคณะและหลักสูตรสำหรับผลการดำเนินงานระดับหลักสูตร'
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
    if (!curData.isActive || curData.facultyId !== facultyId) {
      throw new MasterDataValidationError(
        `หลักสูตร "${curData.curriculumNameTH}" ไม่ได้เปิดใช้งานหรือสังกัดไม่ตรงกับคณะในปีการศึกษา พ.ศ. ${input.academicYearId}`
      );
    }
  }

  // 4. Strict Actual Value Validation (No silent coercion)
  const parsedActual = parseAndValidateActualValue(
    input.rawActualValue,
    indicator.dataType
  );
  if (!parsedActual.valid) {
    throw new MasterDataValidationError(parsedActual.errorTh);
  }

  // 5. Duplicate Prevention Check
  const reportingPeriodId = input.reportingPeriodId?.trim() || null;
  const reportingPeriodType = reportingPeriodId
    ? input.reportingPeriodType ?? 'ANNUAL'
    : null;

  const recordId = buildDeterministicPerformanceRecordId({
    academicYearId: input.academicYearId,
    level: input.level,
    facultyId,
    curriculumId,
    indicatorId: input.indicatorId,
    reportingPeriodId,
  });

  const recordRef = doc(firestore, 'performance_records', recordId);
  const existingSnap = await getDoc(recordRef);
  if (existingSnap.exists()) {
    throw new MasterDataValidationError(
      `พบข้อมูลผลการดำเนินงานของตัวชี้วัด "${indicator.indicatorCode}" สำหรับหน่วยงานและช่วงเวลานี้อยู่แล้ว (ห้ามบันทึกซ้ำ กรุณาใช้ปุ่มแก้ไขแทน)`
    );
  }

  // 6. Strictly Same-Scope Target Lookup (Module 4 — NEVER borrows another level!)
  const sameScopeTargetId = buildDeterministicTargetId({
    academicYearId: input.academicYearId,
    level: input.level,
    facultyId,
    curriculumId,
    indicatorId: input.indicatorId,
  });
  const targetSnap = await getDoc(
    doc(firestore, 'indicator_targets', sameScopeTargetId)
  );
  const sameScopeTarget = targetSnap.exists()
    ? (targetSnap.data() as IndicatorTargetDoc)
    : null;

  const evaluationStatus = evaluatePerformanceAgainstSameScopeTarget({
    indicator,
    level: input.level,
    actualValue: parsedActual.value,
    sameScopeTarget,
  });

  const details = (input.details ?? '').trim().slice(0, 1000);
  const note = (input.note ?? '').trim().slice(0, 500);
  const initialStatus: PerformanceRecordStatus =
    input.submitForReviewImmediately ? 'PendingReview' : 'Draft';

  try {
    await setDoc(recordRef, {
      recordId,
      academicYearId: input.academicYearId,
      academicYearBE: yearDoc.year,
      level: input.level,
      facultyId,
      curriculumId,
      indicatorId: input.indicatorId,
      actualValue: parsedActual.value,
      unitId: indicator.unitId,
      unitName: indicator.unit,
      reportingPeriodId,
      reportingPeriodType,
      details,
      note,
      recordStatus: initialStatus,
      evaluationStatus,
      source: 'MANUAL',
      importBatchId: null,
      createdBy: actor.uid,
      createdByEmail: actor.email,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
      submittedBy: input.submitForReviewImmediately ? actor.uid : null,
      submittedByEmail: input.submitForReviewImmediately ? actor.email : null,
      submittedAt: input.submitForReviewImmediately ? serverTimestamp() : null,
      reviewedBy: null,
      reviewedByEmail: null,
      reviewedAt: null,
      returnedReason: null,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `performance_records/${recordId}`
    );
  }

  await writePerformanceChangeLog({
    actor,
    recordId,
    academicYearId: input.academicYearId,
    level: input.level,
    indicatorId: input.indicatorId,
    action: 'CREATE',
    newValue: {
      actualValue: parsedActual.value,
      recordStatus: initialStatus,
      evaluationStatus,
      details,
      note,
    },
    source: 'MANUAL',
  });

  const createdSnap = await getDoc(recordRef);
  return createdSnap.data() as PerformanceRecordDoc;
}

export interface UpdateManualPerformanceInput {
  rawActualValue: string | boolean;
  details: string;
  note: string;
  submitForReviewAfterSave?: boolean;
}

export async function updateManualPerformanceRecord(
  actor: UserProfile,
  recordId: string,
  input: UpdateManualPerformanceInput
): Promise<void> {
  const firestore = requireDb();
  const recordRef = doc(firestore, 'performance_records', recordId);
  const currentSnap = await getDoc(recordRef);
  if (!currentSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการผลการดำเนินงานที่ต้องการแก้ไข');
  }
  const current = currentSnap.data() as PerformanceRecordDoc;

  // Enforce Whole-Year Closure
  await assertYearOpenForPerformance(current.academicYearId);

  // Prevent editing already approved/submitted records unless returned first
  if (current.recordStatus === 'Submitted') {
    throw new MasterDataValidationError(
      'รายการนี้ผ่านการตรวจสอบและส่งข้อมูลแล้ว (Submitted) หากต้องการแก้ไขต้องส่งกลับเพื่อแก้ไข (Return) ก่อน'
    );
  }

  const indSnap = await getDoc(doc(firestore, 'indicators', current.indicatorId));
  if (!indSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบข้อมูลตัวชี้วัดอ้างอิง');
  }
  const indicator = indSnap.data() as IndicatorDoc;

  const parsedActual = parseAndValidateActualValue(
    input.rawActualValue,
    indicator.dataType
  );
  if (!parsedActual.valid) {
    throw new MasterDataValidationError(parsedActual.errorTh);
  }

  // Re-evaluate strictly against Same-Scope Target
  const sameScopeTargetId = buildDeterministicTargetId({
    academicYearId: current.academicYearId,
    level: current.level,
    facultyId: current.facultyId,
    curriculumId: current.curriculumId,
    indicatorId: current.indicatorId,
  });
  const targetSnap = await getDoc(
    doc(firestore, 'indicator_targets', sameScopeTargetId)
  );
  const sameScopeTarget = targetSnap.exists()
    ? (targetSnap.data() as IndicatorTargetDoc)
    : null;

  const evaluationStatus = evaluatePerformanceAgainstSameScopeTarget({
    indicator,
    level: current.level,
    actualValue: parsedActual.value,
    sameScopeTarget,
  });

  const details = input.details.trim().slice(0, 1000);
  const note = input.note.trim().slice(0, 500);
  const nextStatus: PerformanceRecordStatus = input.submitForReviewAfterSave
    ? 'PendingReview'
    : 'Draft';

  const updatePayload: Record<string, unknown> = {
    actualValue: parsedActual.value,
    details,
    note,
    evaluationStatus,
    recordStatus: nextStatus,
    updatedBy: actor.uid,
    updatedByEmail: actor.email,
    updatedAt: serverTimestamp(),
  };

  if (input.submitForReviewAfterSave) {
    updatePayload.submittedBy = actor.uid;
    updatePayload.submittedByEmail = actor.email;
    updatePayload.submittedAt = serverTimestamp();
    updatePayload.returnedReason = null;
  }

  try {
    await updateDoc(recordRef, updatePayload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `performance_records/${recordId}`
    );
  }

  await writePerformanceChangeLog({
    actor,
    recordId,
    academicYearId: current.academicYearId,
    level: current.level,
    indicatorId: current.indicatorId,
    action: 'UPDATE',
    previousValue: {
      actualValue: current.actualValue,
      recordStatus: current.recordStatus,
      evaluationStatus: current.evaluationStatus,
      details: current.details,
      note: current.note,
    },
    newValue: {
      actualValue: parsedActual.value,
      recordStatus: nextStatus,
      evaluationStatus,
      details,
      note,
    },
    source: 'MANUAL',
  });
}

// ==================== WORKFLOW TRANSITIONS ====================

export async function submitPerformanceForReview(
  actor: UserProfile,
  recordId: string
): Promise<void> {
  const firestore = requireDb();
  const recordRef = doc(firestore, 'performance_records', recordId);
  const snap = await getDoc(recordRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการผลการดำเนินงาน');
  }
  const current = snap.data() as PerformanceRecordDoc;
  await assertYearOpenForPerformance(current.academicYearId);

  if (current.recordStatus !== 'Draft' && current.recordStatus !== 'Returned') {
    throw new MasterDataValidationError(
      'สามารถส่งตรวจสอบได้เฉพาะรายการที่มีสถานะ Draft หรือ Returned เท่านั้น'
    );
  }

  try {
    await updateDoc(recordRef, {
      recordStatus: 'PendingReview',
      submittedBy: actor.uid,
      submittedByEmail: actor.email,
      submittedAt: serverTimestamp(),
      returnedReason: null,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `performance_records/${recordId}`
    );
  }

  await writePerformanceChangeLog({
    actor,
    recordId,
    academicYearId: current.academicYearId,
    level: current.level,
    indicatorId: current.indicatorId,
    action: 'SUBMIT_FOR_REVIEW',
    previousValue: { recordStatus: current.recordStatus },
    newValue: { recordStatus: 'PendingReview' },
    source: 'WORKFLOW',
  });
}

export async function approvePerformanceAsSubmitted(
  actor: UserProfile,
  recordId: string
): Promise<void> {
  const firestore = requireDb();
  const recordRef = doc(firestore, 'performance_records', recordId);
  const snap = await getDoc(recordRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการผลการดำเนินงาน');
  }
  const current = snap.data() as PerformanceRecordDoc;
  await assertYearOpenForPerformance(current.academicYearId);

  if (
    current.recordStatus !== 'PendingReview' &&
    current.recordStatus !== 'Draft'
  ) {
    throw new MasterDataValidationError(
      'สามารถยืนยันส่งข้อมูล (Submitted) ได้เฉพาะรายการที่รอตรวจสอบหรือฉบับร่าง'
    );
  }

  try {
    await updateDoc(recordRef, {
      recordStatus: 'Submitted',
      submittedBy: current.submittedBy ?? actor.uid,
      submittedByEmail: current.submittedByEmail ?? actor.email,
      submittedAt: current.submittedAt ?? serverTimestamp(),
      reviewedBy: actor.uid,
      reviewedByEmail: actor.email,
      reviewedAt: serverTimestamp(),
      returnedReason: null,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `performance_records/${recordId}`
    );
  }

  await writePerformanceChangeLog({
    actor,
    recordId,
    academicYearId: current.academicYearId,
    level: current.level,
    indicatorId: current.indicatorId,
    action: 'APPROVE_SUBMITTED',
    previousValue: { recordStatus: current.recordStatus },
    newValue: { recordStatus: 'Submitted' },
    source: 'WORKFLOW',
  });
}

export async function returnPerformanceForRevision(
  actor: UserProfile,
  recordId: string,
  reason: string
): Promise<void> {
  const firestore = requireDb();
  const cleanReason = reason.trim();
  if (cleanReason.length < 3 || cleanReason.length > 500) {
    throw new MasterDataValidationError(
      'กรุณาระบุเหตุผลการส่งกลับเพื่อแก้ไขอย่างน้อย 3 ตัวอักษร (ไม่เกิน 500 ตัวอักษร)'
    );
  }

  const recordRef = doc(firestore, 'performance_records', recordId);
  const snap = await getDoc(recordRef);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการผลการดำเนินงาน');
  }
  const current = snap.data() as PerformanceRecordDoc;
  await assertYearOpenForPerformance(current.academicYearId);

  if (
    current.recordStatus !== 'PendingReview' &&
    current.recordStatus !== 'Submitted'
  ) {
    throw new MasterDataValidationError(
      'สามารถส่งกลับแก้ไขได้เฉพาะรายการที่ส่งตรวจสอบหรือ Submitted แล้วเท่านั้น'
    );
  }

  try {
    await updateDoc(recordRef, {
      recordStatus: 'Returned',
      reviewedBy: actor.uid,
      reviewedByEmail: actor.email,
      reviewedAt: serverTimestamp(),
      returnedReason: cleanReason,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `performance_records/${recordId}`
    );
  }

  await writePerformanceChangeLog({
    actor,
    recordId,
    academicYearId: current.academicYearId,
    level: current.level,
    indicatorId: current.indicatorId,
    action: 'RETURN_FOR_REVISION',
    previousValue: { recordStatus: current.recordStatus },
    newValue: { recordStatus: 'Returned', returnedReason: cleanReason },
    reason: cleanReason,
    source: 'WORKFLOW',
  });
}

// ==================== EXCEL BATCH IMPORT COMMIT ====================

export interface CommitExcelImportParams {
  actor: UserProfile;
  academicYearDoc: AcademicYearDoc;
  importMode: ExcelImportMode;
  targetLevel: ImportTargetLevel;
  fileName: string;
  worksheetName: string;
  validatedRows: ValidatedExcelRow[];
  includeWarnings: boolean;
  onProgress?: (processed: number, total: number) => void;
}

export interface CommitExcelImportResult {
  batchId: string;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  failedRows: number;
  importStatus: ImportBatchStatus;
  rowResults: Array<{
    rowNumber: number;
    indicatorCode: string;
    commitStatus: ImportCommitRowStatus;
    recordId: string | null;
    message: string;
  }>;
}

export async function commitValidatedExcelImport(
  params: CommitExcelImportParams
): Promise<CommitExcelImportResult> {
  const firestore = requireDb();

  // Strictly enforce Whole-Year Closure before writing anything
  const yearDoc = await assertYearOpenForPerformance(
    params.academicYearDoc.academicYearId
  );

  const batchId = generateStableId('BATCH');
  const validRowsCount = params.validatedRows.filter(
    (r) => r.validationStatus === 'Valid'
  ).length;
  const warningRowsCount = params.validatedRows.filter(
    (r) => r.validationStatus === 'Warning'
  ).length;
  const invalidRowsCount = params.validatedRows.filter(
    (r) => r.validationStatus === 'Invalid'
  ).length;

  const batchRef = doc(firestore, 'performance_import_batches', batchId);
  const safeFileName = params.fileName.trim().slice(0, 200);
  const safeSheetName = params.worksheetName.trim().slice(0, 120);

  // Step 1: Create Batch Header Document
  try {
    await setDoc(batchRef, {
      batchId,
      academicYearId: yearDoc.academicYearId,
      academicYearBE: yearDoc.year,
      importMode: params.importMode,
      targetLevel: params.targetLevel,
      fileName: safeFileName,
      worksheetName: safeSheetName,
      fileStoragePath: `client-upload/${yearDoc.academicYearId}/${safeFileName}`.slice(
        0,
        300
      ),
      totalRows: params.validatedRows.length,
      validRows: validRowsCount,
      warningRows: warningRowsCount,
      invalidRows: invalidRowsCount,
      importedRows: 0,
      failedRows: 0,
      importStatus: 'PARTIAL',
      importedBy: params.actor.uid,
      importedByEmail: params.actor.email,
      importedAt: serverTimestamp(),
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `performance_import_batches/${batchId}`
    );
  }

  let importedRows = 0;
  let skippedRows = 0;
  let failedRows = 0;
  const rowResults: CommitExcelImportResult['rowResults'] = [];
  const total = params.validatedRows.length;

  for (let i = 0; i < total; i++) {
    const row = params.validatedRows[i];
    const isEligible =
      row.validationStatus === 'Valid' ||
      (params.includeWarnings && row.validationStatus === 'Warning');

    let commitStatus: ImportCommitRowStatus = 'SKIPPED';
    let createdRecordId: string | null = null;
    let message =
      row.errors[0] ??
      (row.validationStatus === 'Warning'
        ? 'ข้ามแถวที่มีคำเตือนตามการตั้งค่าผู้ใช้'
        : 'ข้ามรายการ');

    if (
      isEligible &&
      row.deterministicRecordId &&
      row.level &&
      row.indicatorId &&
      row.parsedActualValue !== null
    ) {
      const recordRef = doc(
        firestore,
        'performance_records',
        row.deterministicRecordId
      );
      try {
        // Final server-side duplicate check (never overwrite existing record!)
        const existingSnap = await getDoc(recordRef);
        if (existingSnap.exists()) {
          commitStatus = 'SKIPPED';
          skippedRows += 1;
          message = 'พบข้อมูลซ้ำในฐานข้อมูลขณะนำเข้า — ข้ามโดยไม่เขียนทับ';
        } else {
          await setDoc(recordRef, {
            recordId: row.deterministicRecordId,
            academicYearId: yearDoc.academicYearId,
            academicYearBE: yearDoc.year,
            level: row.level,
            facultyId: row.facultyId,
            curriculumId: row.curriculumId,
            indicatorId: row.indicatorId,
            actualValue: row.parsedActualValue,
            unitId: row.unitId,
            unitName: row.unitName,
            reportingPeriodId: row.reportingPeriodId,
            reportingPeriodType: row.reportingPeriodType,
            details: row.details,
            note: row.note,
            recordStatus: 'Draft',
            evaluationStatus: row.evaluationStatus,
            source: 'EXCEL_IMPORT',
            importBatchId: batchId,
            createdBy: params.actor.uid,
            createdByEmail: params.actor.email,
            createdAt: serverTimestamp(),
            updatedBy: params.actor.uid,
            updatedByEmail: params.actor.email,
            updatedAt: serverTimestamp(),
            submittedBy: null,
            submittedByEmail: null,
            submittedAt: null,
            reviewedBy: null,
            reviewedByEmail: null,
            reviewedAt: null,
            returnedReason: null,
          });

          await writePerformanceChangeLog({
            actor: params.actor,
            recordId: row.deterministicRecordId,
            academicYearId: yearDoc.academicYearId,
            level: row.level,
            indicatorId: row.indicatorId,
            action: 'EXCEL_IMPORT',
            newValue: {
              actualValue: row.parsedActualValue,
              evaluationStatus: row.evaluationStatus,
              batchId,
              rowNumber: row.rowNumber,
            },
            reason: `นำเข้าจากไฟล์ ${safeFileName} (${safeSheetName}) แถวที่ ${row.rowNumber}`,
            source: 'EXCEL_IMPORT',
          });

          commitStatus = 'IMPORTED';
          createdRecordId = row.deterministicRecordId;
          importedRows += 1;
          message = 'นำเข้าสำเร็จ (Draft)';
        }
      } catch (err) {
        commitStatus = 'FAILED';
        failedRows += 1;
        message =
          err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูล';
      }
    } else {
      skippedRows += 1;
    }

    // Store row audit trail in performance_import_rows
    const importRowId = `${batchId}_R${row.rowNumber}`;
    try {
      await setDoc(doc(firestore, 'performance_import_rows', importRowId), {
        importRowId,
        batchId,
        rowNumber: row.rowNumber,
        rawData: sanitizeStringMap(row.rawData),
        mappedData: sanitizeStringMap(row.mappedData),
        validationStatus: row.validationStatus,
        validationErrors: row.errors.slice(0, 10).map((e) => e.slice(0, 250)),
        validationWarnings: row.warnings.slice(0, 10).map((w) => w.slice(0, 250)),
        commitStatus,
        performanceRecordId: createdRecordId,
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
      });
    } catch (err) {
      console.error('Failed to persist performance_import_rows:', err);
    }

    rowResults.push({
      rowNumber: row.rowNumber,
      indicatorCode: row.indicatorCode,
      commitStatus,
      recordId: createdRecordId,
      message,
    });

    params.onProgress?.(i + 1, total);
  }

  const importStatus: ImportBatchStatus =
    importedRows === 0
      ? 'FAILED'
      : failedRows === 0 && skippedRows === 0
        ? 'COMMITTED'
        : 'PARTIAL';

  // Finalize batch counts & status
  try {
    await updateDoc(batchRef, {
      importedRows,
      failedRows: failedRows + skippedRows,
      importStatus,
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `performance_import_batches/${batchId}`
    );
  }

  return {
    batchId,
    totalRows: total,
    importedRows,
    skippedRows,
    failedRows,
    importStatus,
    rowResults,
  };
}

// ==================== IMPORT HISTORY & ROW DETAILS ====================

export async function listImportBatches(): Promise<PerformanceImportBatchDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(
        collection(firestore, 'performance_import_batches'),
        orderBy('importedAt', 'desc'),
        limit(100)
      )
    );
    return snap.docs.map((d) => d.data() as PerformanceImportBatchDoc);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'performance_import_batches'
    );
  }
}

export async function listImportRowsByBatch(
  batchId: string
): Promise<PerformanceImportRowDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(
        collection(firestore, 'performance_import_rows'),
        where('batchId', '==', batchId),
        limit(500)
      )
    );
    return snap.docs
      .map((d) => d.data() as PerformanceImportRowDoc)
      .sort((a, b) => a.rowNumber - b.rowNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'performance_import_rows');
  }
}

// ==================== COLUMN MAPPING TEMPLATES ====================

export async function listImportTemplates(): Promise<
  PerformanceImportTemplateDoc[]
> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'performance_import_templates'), limit(100))
    );
    return snap.docs
      .map((d) => d.data() as PerformanceImportTemplateDoc)
      .sort((a, b) => a.templateName.localeCompare(b.templateName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'performance_import_templates'
    );
  }
}

export async function saveImportTemplate(
  actor: UserProfile,
  input: {
    templateName: string;
    importMode: ExcelImportMode;
    level: ImportTargetLevel;
    columnMapping: Record<string, string>;
    worksheetName: string;
  }
): Promise<PerformanceImportTemplateDoc> {
  const firestore = requireDb();
  const templateName = input.templateName.trim();
  if (!templateName || templateName.length > 120) {
    throw new MasterDataValidationError(
      'กรุณาระบุชื่อ Mapping Template (1–120 ตัวอักษร)'
    );
  }

  const templateId = generateStableId('TPL');
  const ref = doc(firestore, 'performance_import_templates', templateId);
  const cleanMapping = sanitizeStringMap(input.columnMapping, 20, 120);

  try {
    await setDoc(ref, {
      templateId,
      templateName,
      importMode: input.importMode,
      level: input.level,
      columnMapping: cleanMapping,
      worksheetName: input.worksheetName.trim().slice(0, 120),
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `performance_import_templates/${templateId}`
    );
  }

  const snap = await getDoc(ref);
  return snap.data() as PerformanceImportTemplateDoc;
}

export async function deleteImportTemplate(templateId: string): Promise<void> {
  const firestore = requireDb();
  try {
    await deleteDoc(doc(firestore, 'performance_import_templates', templateId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `performance_import_templates/${templateId}`
    );
  }
}

// ==================== REPORTING PERIODS (FUTURE-READY) ====================

export async function listReportingPeriods(
  academicYearId?: string
): Promise<PerformanceReportingPeriodDoc[]> {
  const firestore = requireDb();
  try {
    const q = academicYearId
      ? query(
          collection(firestore, 'performance_reporting_periods'),
          where('academicYearId', '==', academicYearId),
          limit(100)
        )
      : query(collection(firestore, 'performance_reporting_periods'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PerformanceReportingPeriodDoc)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'performance_reporting_periods'
    );
  }
}

export async function createReportingPeriod(
  actor: UserProfile,
  input: {
    academicYearId: string;
    periodType: ReportingPeriodType;
    labelTh: string;
    sortOrder?: number;
  }
): Promise<PerformanceReportingPeriodDoc> {
  const firestore = requireDb();
  const yearDoc = await assertYearOpenForPerformance(input.academicYearId);
  const labelTh = input.labelTh.trim();
  if (!labelTh || labelTh.length > 100) {
    throw new MasterDataValidationError(
      'กรุณาระบุชื่อช่วงเวลารายงาน (1–100 ตัวอักษร)'
    );
  }

  const periodId = generateStableId(`PRD_${yearDoc.academicYearId}`);
  const ref = doc(firestore, 'performance_reporting_periods', periodId);

  try {
    await setDoc(ref, {
      periodId,
      academicYearId: yearDoc.academicYearId,
      academicYearBE: yearDoc.year,
      periodType: input.periodType,
      labelTh,
      sortOrder: Math.max(0, Math.floor(input.sortOrder ?? 1)),
      isActive: true,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `performance_reporting_periods/${periodId}`
    );
  }

  const snap = await getDoc(ref);
  return snap.data() as PerformanceReportingPeriodDoc;
}

// ==================== PERFORMANCE CHANGE LOGS ====================

export async function listPerformanceChangeLogs(filters?: {
  recordId?: string;
  academicYearId?: string;
}): Promise<PerformanceChangeLogDoc[]> {
  const firestore = requireDb();
  try {
    const q = filters?.recordId
      ? query(
          collection(firestore, 'performance_change_logs'),
          where('recordId', '==', filters.recordId),
          limit(100)
        )
      : query(
          collection(firestore, 'performance_change_logs'),
          orderBy('changedAt', 'desc'),
          limit(120)
        );
    const snap = await getDocs(q);
    let rows = snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        logId: String(raw.logId ?? d.id),
        recordId: String(raw.recordId ?? ''),
        academicYearId: String(raw.academicYearId ?? ''),
        level: raw.level as IndicatorOrgLevel,
        indicatorId: String(raw.indicatorId ?? ''),
        action: raw.action as PerformanceChangeAction,
        previousValue:
          typeof raw.previousValue === 'string' ? raw.previousValue : null,
        newValue: typeof raw.newValue === 'string' ? raw.newValue : null,
        changedBy: String(raw.changedBy ?? ''),
        changedByEmail: String(raw.changedByEmail ?? ''),
        changedAt: (raw.changedAt as Timestamp | null) ?? null,
        reason: typeof raw.reason === 'string' ? raw.reason : null,
        source: (raw.source as 'MANUAL' | 'EXCEL_IMPORT' | 'WORKFLOW') ?? 'MANUAL',
      };
    });

    if (filters?.academicYearId) {
      rows = rows.filter((r) => r.academicYearId === filters.academicYearId);
    }

    return rows.sort((a, b) => {
      const ta = a.changedAt ? a.changedAt.toMillis() : 0;
      const tb = b.changedAt ? b.changedAt.toMillis() : 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'performance_change_logs');
  }
}
