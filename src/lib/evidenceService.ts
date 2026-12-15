import {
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
import {
  assertAcademicYearWritable,
  MasterDataValidationError,
} from './masterDataService';
import {
  fetchProtectedEvidenceBlob,
  triggerBlobDownload,
  uploadEvidenceBinaryWithProgress,
  validateEvidenceFileClient,
} from './evidenceStorageClient';
import { CLOSED_YEAR_ERROR_TH } from './performanceService';
import type { UserProfile } from '../types/auth';
import type {
  EntityStatus,
  IndicatorDoc,
  IndicatorOrgLevel,
} from '../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../types/masterData';
import type { PerformanceRecordDoc } from '../types/performance';
import {
  DEFAULT_EVIDENCE_CONFIG,
  SEED_EVIDENCE_CATEGORIES,
  type EvidenceCategoryDoc,
  type EvidenceChangeAction,
  type EvidenceChangeLogDoc,
  type EvidenceCompletenessStatus,
  type EvidenceDocumentDoc,
  type EvidenceIndicatorLinkDoc,
  type EvidenceIndicatorRequirementDoc,
  type EvidencePerformanceLinkDoc,
  type EvidenceRequirementPolicy,
  type EvidenceReviewDoc,
  type EvidenceReviewStatus,
  type EvidenceSystemConfigDoc,
  type EvidenceVersionDoc,
} from '../types/evidence';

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

function serializeAuditData(val: Record<string, unknown> | null): string | null {
  if (!val) return null;
  const raw = JSON.stringify(val);
  return raw.length > 1800 ? `${raw.slice(0, 1797)}...` : raw;
}

async function assertYearOpenForEvidence(
  academicYearId: string
): Promise<AcademicYearDoc> {
  try {
    return await assertAcademicYearWritable(academicYearId);
  } catch {
    throw new MasterDataValidationError(CLOSED_YEAR_ERROR_TH);
  }
}

export function buildIndicatorLinkId(params: {
  evidenceId: string;
  indicatorId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
}): string {
  const scopePart =
    params.level === 'UNIVERSITY'
      ? 'UNIV'
      : params.level === 'FACULTY'
        ? `FAC_${params.facultyId ?? 'NONE'}`
        : `CUR_${params.curriculumId ?? 'NONE'}`;
  return `EIL_${params.evidenceId}_${params.indicatorId}_${params.academicYearId}_${scopePart}`;
}

export function buildPerformanceLinkId(
  evidenceId: string,
  recordId: string
): string {
  return `EPL_${evidenceId}_${recordId}`;
}

export function computeNextVersionNumber(versions: EvidenceVersionDoc[]): string {
  let maxMajor = 0;
  for (const v of versions) {
    const parsed = parseInt(v.versionNumber.split('.')[0] ?? '0', 10);
    if (Number.isFinite(parsed) && parsed > maxMajor) {
      maxMajor = parsed;
    }
  }
  return `${maxMajor + 1}.0`;
}

// ==================== AUDIT LOGGING ====================

async function writeEvidenceChangeLog(params: {
  actor: UserProfile;
  evidenceId: string;
  action: EvidenceChangeAction;
  previousData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  reason?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  const logId = generateStableId('ELOG');
  try {
    await setDoc(doc(firestore, 'evidence_change_logs', logId), {
      logId,
      evidenceId: params.evidenceId,
      action: params.action,
      previousData: serializeAuditData(params.previousData ?? null),
      newData: serializeAuditData(params.newData ?? null),
      changedBy: params.actor.uid,
      changedByEmail: params.actor.email,
      changedAt: serverTimestamp(),
      reason: params.reason ? params.reason.trim().slice(0, 500) : null,
    });
  } catch (err) {
    console.error('Failed to write evidence_change_logs:', err);
  }
}

export async function logEvidenceDownload(
  actor: UserProfile,
  evidenceId: string,
  versionId: string,
  versionNumber: string,
  mode: 'download' | 'preview'
): Promise<void> {
  await writeEvidenceChangeLog({
    actor,
    evidenceId,
    action: 'DOWNLOAD',
    newData: { versionId, versionNumber, mode },
    reason:
      mode === 'preview'
        ? `เปิดดูตัวอย่างเอกสารเวอร์ชัน ${versionNumber}`
        : `ดาวน์โหลดเอกสารเวอร์ชัน ${versionNumber}`,
  });
}

// ==================== EVIDENCE CATEGORIES (DYNAMIC) ====================

export async function listEvidenceCategories(): Promise<EvidenceCategoryDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'evidence_categories'), limit(200))
    );
    return snap.docs
      .map((d) => d.data() as EvidenceCategoryDoc)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_categories');
  }
}

export async function seedDefaultEvidenceCategories(
  actor: UserProfile
): Promise<EvidenceCategoryDoc[]> {
  const firestore = requireDb();
  const existing = await listEvidenceCategories();
  const existingCodes = new Set(existing.map((c) => c.categoryCode.toUpperCase()));
  const created: EvidenceCategoryDoc[] = [];

  for (const item of SEED_EVIDENCE_CATEGORIES) {
    if (existingCodes.has(item.categoryCode.toUpperCase())) continue;
    const categoryId = generateStableId('ECAT');
    const ref = doc(firestore, 'evidence_categories', categoryId);
    try {
      await setDoc(ref, {
        categoryId,
        categoryCode: item.categoryCode,
        categoryName: item.categoryName,
        categoryNameEn: item.categoryNameEn,
        description: item.description,
        sortOrder: item.sortOrder,
        status: 'active',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedBy: actor.uid,
        updatedAt: serverTimestamp(),
      });
      const snap = await getDoc(ref);
      if (snap.exists()) {
        created.push(snap.data() as EvidenceCategoryDoc);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `evidence_categories/${categoryId}`
      );
    }
  }

  return [...existing, ...created].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function createEvidenceCategory(
  actor: UserProfile,
  input: {
    categoryCode: string;
    categoryName: string;
    categoryNameEn: string;
    description: string;
    sortOrder: number;
  }
): Promise<EvidenceCategoryDoc> {
  const firestore = requireDb();
  const categoryCode = input.categoryCode.trim().toUpperCase();
  const categoryName = input.categoryName.trim();
  const categoryNameEn = input.categoryNameEn.trim();
  const description = input.description.trim().slice(0, 500);

  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(categoryCode)) {
    throw new MasterDataValidationError(
      'รหัสหมวดหมู่ต้องเป็นตัวอักษรภาษาอังกฤษ ตัวเลข ขีดกลาง หรือขีดล่าง (1–32 ตัวอักษร)'
    );
  }
  if (!categoryName || categoryName.length > 150) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหมวดหมู่ภาษาไทย (1–150 ตัวอักษร)');
  }

  const categoryId = generateStableId('ECAT');
  const ref = doc(firestore, 'evidence_categories', categoryId);
  try {
    await setDoc(ref, {
      categoryId,
      categoryCode,
      categoryName,
      categoryNameEn: categoryNameEn.slice(0, 150),
      description,
      sortOrder: Math.max(0, Math.min(9999, Math.floor(input.sortOrder || 0))),
      status: 'active',
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `evidence_categories/${categoryId}`
    );
  }

  const snap = await getDoc(ref);
  return snap.data() as EvidenceCategoryDoc;
}

export async function updateEvidenceCategory(
  actor: UserProfile,
  categoryId: string,
  input: {
    categoryCode: string;
    categoryName: string;
    categoryNameEn: string;
    description: string;
    sortOrder: number;
    status: EntityStatus;
  }
): Promise<void> {
  const firestore = requireDb();
  const categoryCode = input.categoryCode.trim().toUpperCase();
  const categoryName = input.categoryName.trim();
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(categoryCode)) {
    throw new MasterDataValidationError('รหัสหมวดหมู่ไม่ถูกต้อง');
  }
  if (!categoryName || categoryName.length > 150) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหมวดหมู่ภาษาไทย');
  }

  try {
    await updateDoc(doc(firestore, 'evidence_categories', categoryId), {
      categoryCode,
      categoryName,
      categoryNameEn: input.categoryNameEn.trim().slice(0, 150),
      description: input.description.trim().slice(0, 500),
      sortOrder: Math.max(0, Math.min(9999, Math.floor(input.sortOrder || 0))),
      status: input.status,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_categories/${categoryId}`
    );
  }
}

// ==================== SYSTEM CONFIG & INDICATOR REQUIREMENTS ====================

export async function getEvidenceSystemConfig(): Promise<EvidenceSystemConfigDoc> {
  const firestore = requireDb();
  try {
    const snap = await getDoc(doc(firestore, 'evidence_system_config', 'default'));
    if (snap.exists()) {
      return snap.data() as EvidenceSystemConfigDoc;
    }
    return {
      ...DEFAULT_EVIDENCE_CONFIG,
      updatedBy: 'system',
      updatedAt: null,
    };
  } catch {
    return {
      ...DEFAULT_EVIDENCE_CONFIG,
      updatedBy: 'system',
      updatedAt: null,
    };
  }
}

export async function saveEvidenceSystemConfig(
  actor: UserProfile,
  input: {
    allowedExtensions: string[];
    maxFileSizeMB: number;
  }
): Promise<EvidenceSystemConfigDoc> {
  const firestore = requireDb();
  const cleanExts = Array.from(
    new Set(
      input.allowedExtensions
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.startsWith('.'))
    )
  );
  if (cleanExts.length === 0) {
    throw new MasterDataValidationError(
      'กรุณาเลือกประเภทไฟล์ที่อนุญาตอย่างน้อย 1 ประเภท'
    );
  }
  const maxMB = Math.max(1, Math.min(50, Math.floor(input.maxFileSizeMB)));
  const ref = doc(firestore, 'evidence_system_config', 'default');

  try {
    await setDoc(ref, {
      configId: 'default',
      allowedExtensions: cleanExts,
      maxFileSizeMB: maxMB,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'evidence_system_config/default'
    );
  }

  const snap = await getDoc(ref);
  return snap.data() as EvidenceSystemConfigDoc;
}

export async function listIndicatorEvidenceRequirements(): Promise<
  EvidenceIndicatorRequirementDoc[]
> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'evidence_indicator_requirements'), limit(300))
    );
    return snap.docs.map((d) => d.data() as EvidenceIndicatorRequirementDoc);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'evidence_indicator_requirements'
    );
  }
}

export async function setIndicatorEvidenceRequirement(
  actor: UserProfile,
  input: {
    indicatorId: string;
    requirement: EvidenceRequirementPolicy;
    note: string;
  }
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(
    firestore,
    'evidence_indicator_requirements',
    input.indicatorId
  );
  try {
    await setDoc(ref, {
      indicatorId: input.indicatorId,
      requirement: input.requirement,
      note: input.note.trim().slice(0, 300),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `evidence_indicator_requirements/${input.indicatorId}`
    );
  }
}

// ==================== EVIDENCE DOCUMENTS (SCOPED READS) ====================

export async function listScopedEvidenceDocuments(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<EvidenceDocumentDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'evidence_documents'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'evidence_documents'), limit(500));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as EvidenceDocumentDoc)
        .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'evidence_documents'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      let rows = snap.docs.map((d) => d.data() as EvidenceDocumentDoc);
      if (params.academicYearId) {
        rows = rows.filter((r) => r.academicYearId === params.academicYearId);
      }
      return rows.sort(
        (a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
      );
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'evidence_documents'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    let rows = snap.docs.map((d) => d.data() as EvidenceDocumentDoc);
    if (params.academicYearId) {
      rows = rows.filter((r) => r.academicYearId === params.academicYearId);
    }
    return rows.sort(
      (a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_documents');
  }
}

export async function getEvidenceDocumentById(
  evidenceId: string
): Promise<EvidenceDocumentDoc | null> {
  const firestore = requireDb();
  try {
    const snap = await getDoc(doc(firestore, 'evidence_documents', evidenceId));
    return snap.exists() ? (snap.data() as EvidenceDocumentDoc) : null;
  } catch {
    return null;
  }
}

// ==================== UPLOAD NEW EVIDENCE (SINGLE & BULK) ====================

export interface UploadNewEvidenceInput {
  file: File;
  evidenceCode?: string;
  documentName: string;
  documentDescription: string;
  categoryId: string;
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  documentDate: string;
  note: string;
  changeNote?: string;
  systemConfig?: EvidenceSystemConfigDoc | null;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export async function createEvidenceWithInitialVersion(
  actor: UserProfile,
  input: UploadNewEvidenceInput
): Promise<{ doc: EvidenceDocumentDoc; version: EvidenceVersionDoc }> {
  const firestore = requireDb();

  // 1. Validate file client-side before sending bytes
  const fileCheck = validateEvidenceFileClient(input.file, input.systemConfig);
  if (!fileCheck.valid) {
    throw new MasterDataValidationError(fileCheck.errorTh);
  }

  // 2. Enforce Whole-Year Closure
  const yearDoc = await assertYearOpenForEvidence(input.academicYearId);

  // 3. Validate Category exists
  const catSnap = await getDoc(
    doc(firestore, 'evidence_categories', input.categoryId)
  );
  if (!catSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบหมวดหมู่เอกสารที่เลือกในระบบ');
  }

  // 4. Validate Organization Master Data (Module 3)
  let facultyId: string | null = null;
  let curriculumId: string | null = null;
  if (input.level === 'FACULTY') {
    if (!input.facultyId) {
      throw new MasterDataValidationError('กรุณาเลือกคณะสำหรับหลักฐานระดับคณะ');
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
  } else if (input.level === 'CURRICULUM') {
    if (!input.facultyId || !input.curriculumId) {
      throw new MasterDataValidationError(
        'กรุณาเลือกคณะและหลักสูตรสำหรับหลักฐานระดับหลักสูตร'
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

  const documentName = input.documentName.trim().slice(0, 250);
  if (!documentName) {
    throw new MasterDataValidationError('กรุณาระบุชื่อเอกสารหลักฐาน');
  }

  const evidenceId = generateStableId('EVD');
  const versionId = generateStableId('VER');
  const rawCode = (input.evidenceCode ?? '').trim().toUpperCase();
  const evidenceCode =
    rawCode && /^[a-zA-Z0-9_-]{1,48}$/.test(rawCode)
      ? rawCode
      : `EVD-${yearDoc.academicYearId}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;

  // 5. Upload real binary file to Authenticated Evidence Vault (/api/evidence/upload)
  const uploaded = await uploadEvidenceBinaryWithProgress({
    file: input.file,
    academicYearId: yearDoc.academicYearId,
    level: input.level,
    evidenceId,
    versionId,
    onProgress: input.onProgress,
    signal: input.signal,
  });

  // 6. Write parent evidence_documents metadata (NEVER stores binary!)
  const docRef = doc(firestore, 'evidence_documents', evidenceId);
  const verRef = doc(firestore, 'evidence_versions', versionId);

  try {
    await setDoc(docRef, {
      evidenceId,
      evidenceCode,
      documentName,
      documentDescription: input.documentDescription.trim().slice(0, 1000),
      categoryId: input.categoryId,
      academicYearId: yearDoc.academicYearId,
      academicYearBE: yearDoc.year,
      level: input.level,
      facultyId,
      curriculumId,
      ownerId: actor.uid,
      ownerEmail: actor.email,
      currentVersionId: versionId,
      currentVersionNumber: '1.0',
      currentFileName: input.file.name.trim().slice(0, 240),
      currentFileExtension: uploaded.fileExtension,
      currentMimeType: uploaded.mimeType,
      currentFileSize: uploaded.fileSize,
      currentStoragePath: uploaded.storagePath,
      documentDate: input.documentDate.trim().slice(0, 20),
      note: input.note.trim().slice(0, 500),
      status: 'Draft',
      submittedBy: null,
      submittedByEmail: null,
      submittedAt: null,
      reviewedBy: null,
      reviewedByEmail: null,
      reviewedAt: null,
      returnReason: null,
      createdBy: actor.uid,
      createdByEmail: actor.email,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });

    await setDoc(verRef, {
      versionId,
      evidenceId,
      academicYearId: yearDoc.academicYearId,
      level: input.level,
      facultyId,
      curriculumId,
      versionNumber: '1.0',
      fileName: input.file.name.trim().slice(0, 240),
      fileExtension: uploaded.fileExtension,
      mimeType: uploaded.mimeType,
      fileSize: uploaded.fileSize,
      storagePath: uploaded.storagePath,
      checksum: uploaded.checksum,
      changeNote: (input.changeNote?.trim() || 'อัปโหลดครั้งแรก (Version 1.0)').slice(
        0,
        500
      ),
      uploadedBy: actor.uid,
      uploadedByEmail: actor.email,
      uploadedAt: serverTimestamp(),
      isCurrent: true,
      status: 'active',
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `evidence_documents/${evidenceId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId,
    action: 'UPLOAD',
    newData: {
      evidenceCode,
      documentName,
      versionNumber: '1.0',
      fileName: input.file.name,
      fileSize: uploaded.fileSize,
      level: input.level,
    },
  });

  const [createdDocSnap, createdVerSnap] = await Promise.all([
    getDoc(docRef),
    getDoc(verRef),
  ]);
  return {
    doc: createdDocSnap.data() as EvidenceDocumentDoc,
    version: createdVerSnap.data() as EvidenceVersionDoc,
  };
}

// ==================== EDIT METADATA ====================

export async function updateEvidenceMetadata(
  actor: UserProfile,
  evidenceId: string,
  input: {
    evidenceCode: string;
    documentName: string;
    documentDescription: string;
    categoryId: string;
    documentDate: string;
    note: string;
  }
): Promise<void> {
  const firestore = requireDb();
  const docRef = doc(firestore, 'evidence_documents', evidenceId);
  const currentSnap = await getDoc(docRef);
  if (!currentSnap.exists()) {
    throw new MasterDataValidationError('ไม่พบเอกสารหลักฐานที่ต้องการแก้ไข');
  }
  const current = currentSnap.data() as EvidenceDocumentDoc;
  await assertYearOpenForEvidence(current.academicYearId);

  const evidenceCode = input.evidenceCode.trim().toUpperCase();
  const documentName = input.documentName.trim().slice(0, 250);
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(evidenceCode)) {
    throw new MasterDataValidationError('รหัสหลักฐานไม่ถูกต้อง (ใช้ตัวอักษรภาษาอังกฤษ ตัวเลข - หรือ _)');
  }
  if (!documentName) {
    throw new MasterDataValidationError('กรุณาระบุชื่อเอกสารหลักฐาน');
  }

  try {
    await updateDoc(docRef, {
      evidenceCode,
      documentName,
      documentDescription: input.documentDescription.trim().slice(0, 1000),
      categoryId: input.categoryId,
      documentDate: input.documentDate.trim().slice(0, 20),
      note: input.note.trim().slice(0, 500),
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId,
    action: 'EDIT_METADATA',
    previousData: {
      evidenceCode: current.evidenceCode,
      documentName: current.documentName,
      categoryId: current.categoryId,
      documentDate: current.documentDate,
    },
    newData: {
      evidenceCode,
      documentName,
      categoryId: input.categoryId,
      documentDate: input.documentDate.trim(),
    },
  });
}

// ==================== DOCUMENT VERSION CONTROL ====================

export async function listVersionsForEvidence(
  evidenceId: string
): Promise<EvidenceVersionDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(
        collection(firestore, 'evidence_versions'),
        where('evidenceId', '==', evidenceId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => d.data() as EvidenceVersionDoc)
      .sort((a, b) => (b.uploadedAt?.toMillis() ?? 0) - (a.uploadedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_versions');
  }
}

export async function uploadNewEvidenceVersion(
  actor: UserProfile,
  params: {
    evidenceDoc: EvidenceDocumentDoc;
    file: File;
    changeNote: string;
    systemConfig?: EvidenceSystemConfigDoc | null;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  }
): Promise<EvidenceVersionDoc> {
  const firestore = requireDb();
  const { evidenceDoc } = params;

  await assertYearOpenForEvidence(evidenceDoc.academicYearId);

  const fileCheck = validateEvidenceFileClient(params.file, params.systemConfig);
  if (!fileCheck.valid) {
    throw new MasterDataValidationError(fileCheck.errorTh);
  }

  const changeNote = params.changeNote.trim().slice(0, 500);
  if (changeNote.length < 2) {
    throw new MasterDataValidationError(
      'กรุณาระบุหมายเหตุหรือเหตุผลการอัปโหลดเวอร์ชันใหม่ (อย่างน้อย 2 ตัวอักษร)'
    );
  }

  const existingVersions = await listVersionsForEvidence(evidenceDoc.evidenceId);
  const nextVersionNumber = computeNextVersionNumber(existingVersions);
  const newVersionId = generateStableId('VER');

  // Upload new binary to new unique path — NEVER overwrites previous versions
  const uploaded = await uploadEvidenceBinaryWithProgress({
    file: params.file,
    academicYearId: evidenceDoc.academicYearId,
    level: evidenceDoc.level,
    evidenceId: evidenceDoc.evidenceId,
    versionId: newVersionId,
    onProgress: params.onProgress,
    signal: params.signal,
  });

  const newVerRef = doc(firestore, 'evidence_versions', newVersionId);
  try {
    // 1. Create new immutable version doc
    await setDoc(newVerRef, {
      versionId: newVersionId,
      evidenceId: evidenceDoc.evidenceId,
      academicYearId: evidenceDoc.academicYearId,
      level: evidenceDoc.level,
      facultyId: evidenceDoc.facultyId,
      curriculumId: evidenceDoc.curriculumId,
      versionNumber: nextVersionNumber,
      fileName: params.file.name.trim().slice(0, 240),
      fileExtension: uploaded.fileExtension,
      mimeType: uploaded.mimeType,
      fileSize: uploaded.fileSize,
      storagePath: uploaded.storagePath,
      checksum: uploaded.checksum,
      changeNote,
      uploadedBy: actor.uid,
      uploadedByEmail: actor.email,
      uploadedAt: serverTimestamp(),
      isCurrent: true,
      status: 'active',
    });

    // 2. Demote previous current versions (NEVER deletes them!)
    for (const oldVer of existingVersions) {
      if (oldVer.isCurrent) {
        await updateDoc(doc(firestore, 'evidence_versions', oldVer.versionId), {
          isCurrent: false,
          status: 'archived',
        });
      }
    }

    // 3. Advance parent evidence_documents current version pointer
    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      currentVersionId: newVersionId,
      currentVersionNumber: nextVersionNumber,
      currentFileName: params.file.name.trim().slice(0, 240),
      currentFileExtension: uploaded.fileExtension,
      currentMimeType: uploaded.mimeType,
      currentFileSize: uploaded.fileSize,
      currentStoragePath: uploaded.storagePath,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `evidence_versions/${newVersionId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'UPLOAD_VERSION',
    previousData: {
      currentVersionId: evidenceDoc.currentVersionId,
      currentVersionNumber: evidenceDoc.currentVersionNumber,
      currentFileName: evidenceDoc.currentFileName,
    },
    newData: {
      currentVersionId: newVersionId,
      currentVersionNumber: nextVersionNumber,
      currentFileName: params.file.name,
      fileSize: uploaded.fileSize,
    },
    reason: changeNote,
  });

  const createdSnap = await getDoc(newVerRef);
  return createdSnap.data() as EvidenceVersionDoc;
}

export async function setCurrentEvidenceVersion(
  actor: UserProfile,
  evidenceDoc: EvidenceDocumentDoc,
  targetVersion: EvidenceVersionDoc,
  reason: string
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(evidenceDoc.academicYearId);

  const cleanReason = reason.trim().slice(0, 500) || `สลับเวอร์ชันที่ใช้งานเป็น ${targetVersion.versionNumber}`;
  const allVersions = await listVersionsForEvidence(evidenceDoc.evidenceId);

  try {
    for (const v of allVersions) {
      const shouldBeCurrent = v.versionId === targetVersion.versionId;
      if (v.isCurrent !== shouldBeCurrent) {
        await updateDoc(doc(firestore, 'evidence_versions', v.versionId), {
          isCurrent: shouldBeCurrent,
          status: shouldBeCurrent ? 'active' : 'archived',
        });
      }
    }

    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      currentVersionId: targetVersion.versionId,
      currentVersionNumber: targetVersion.versionNumber,
      currentFileName: targetVersion.fileName,
      currentFileExtension: targetVersion.fileExtension,
      currentMimeType: targetVersion.mimeType,
      currentFileSize: targetVersion.fileSize,
      currentStoragePath: targetVersion.storagePath,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceDoc.evidenceId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'SET_CURRENT_VERSION',
    previousData: {
      currentVersionId: evidenceDoc.currentVersionId,
      currentVersionNumber: evidenceDoc.currentVersionNumber,
    },
    newData: {
      currentVersionId: targetVersion.versionId,
      currentVersionNumber: targetVersion.versionNumber,
    },
    reason: cleanReason,
  });
}

// ==================== AUTHENTICATED DOWNLOAD HELPER ====================

export async function downloadAuthenticatedEvidenceVersion(
  actor: UserProfile,
  evidenceId: string,
  versionId: string,
  versionNumber: string,
  fileName: string
): Promise<void> {
  const { blob } = await fetchProtectedEvidenceBlob({
    evidenceId,
    versionId,
    disposition: 'attachment',
  });
  triggerBlobDownload(blob, fileName);
  void logEvidenceDownload(actor, evidenceId, versionId, versionNumber, 'download');
}

// ==================== EVIDENCE LINKING (INDICATORS & PERFORMANCE) ====================

export async function listScopedEvidenceIndicatorLinks(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<EvidenceIndicatorLinkDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'evidence_indicator_links'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'evidence_indicator_links'), limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as EvidenceIndicatorLinkDoc);
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'evidence_indicator_links'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as EvidenceIndicatorLinkDoc);
      return params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows;
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'evidence_indicator_links'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as EvidenceIndicatorLinkDoc);
    return params.academicYearId
      ? rows.filter((r) => r.academicYearId === params.academicYearId)
      : rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_indicator_links');
  }
}

export async function listScopedEvidencePerformanceLinks(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<EvidencePerformanceLinkDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'evidence_performance_links'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'evidence_performance_links'), limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as EvidencePerformanceLinkDoc);
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'evidence_performance_links'),
          where('facultyId', 'in', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as EvidencePerformanceLinkDoc);
      return params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows;
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'evidence_performance_links'),
        where('curriculumId', 'in', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as EvidencePerformanceLinkDoc);
    return params.academicYearId
      ? rows.filter((r) => r.academicYearId === params.academicYearId)
      : rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_performance_links');
  }
}

export async function linkEvidenceToIndicator(
  actor: UserProfile,
  params: {
    evidenceDoc: EvidenceDocumentDoc;
    indicator: IndicatorDoc;
    targetLevel: IndicatorOrgLevel;
    targetFacultyId: string | null;
    targetCurriculumId: string | null;
    confirmCrossLevel?: boolean;
  }
): Promise<EvidenceIndicatorLinkDoc> {
  const firestore = requireDb();
  const { evidenceDoc, indicator, targetLevel, targetFacultyId, targetCurriculumId } =
    params;

  await assertYearOpenForEvidence(evidenceDoc.academicYearId);

  if (evidenceDoc.status === 'Inactive') {
    throw new MasterDataValidationError(
      'เอกสารหลักฐานนี้ถูกปิดใช้งานอยู่ ไม่สามารถเชื่อมโยงกับตัวชี้วัดได้'
    );
  }
  if (!indicator.applicableLevels.includes(targetLevel)) {
    throw new MasterDataValidationError(
      `ตัวชี้วัด "${indicator.indicatorCode}" ไม่ได้เปิดใช้งานสำหรับระดับ ${targetLevel}`
    );
  }

  // Enforce Cross-Level Rule (Section 5.3)
  const isCrossLevel = evidenceDoc.level !== targetLevel;
  if (isCrossLevel) {
    if (evidenceDoc.level !== 'UNIVERSITY') {
      throw new MasterDataValidationError(
        'อนุญาตให้เชื่อมโยงข้ามระดับได้เฉพาะหลักฐานระดับมหาวิทยาลัย (University) ที่นำไปใช้ประกอบระดับคณะหรือหลักสูตรเท่านั้น'
      );
    }
    if (!params.confirmCrossLevel) {
      throw new MasterDataValidationError(
        'กรุณายืนยันความเกี่ยวข้องของการใช้เอกสารระดับมหาวิทยาลัยประกอบข้อมูลข้ามระดับ (ระบบจะไม่เปลี่ยนระดับเจ้าของเอกสารเดิม)'
      );
    }
  } else {
    if (
      targetLevel === 'FACULTY' &&
      evidenceDoc.facultyId !== targetFacultyId
    ) {
      throw new MasterDataValidationError(
        'ไม่สามารถเชื่อมโยงเอกสารระดับคณะข้ามคณะได้'
      );
    }
    if (
      targetLevel === 'CURRICULUM' &&
      evidenceDoc.curriculumId !== targetCurriculumId
    ) {
      throw new MasterDataValidationError(
        'ไม่สามารถเชื่อมโยงเอกสารระดับหลักสูตรข้ามหลักสูตรได้'
      );
    }
  }

  const linkId = buildIndicatorLinkId({
    evidenceId: evidenceDoc.evidenceId,
    indicatorId: indicator.indicatorId,
    academicYearId: evidenceDoc.academicYearId,
    level: targetLevel,
    facultyId: targetLevel === 'UNIVERSITY' ? null : targetFacultyId,
    curriculumId: targetLevel === 'CURRICULUM' ? targetCurriculumId : null,
  });

  const linkRef = doc(firestore, 'evidence_indicator_links', linkId);
  const existingSnap = await getDoc(linkRef);

  if (existingSnap.exists()) {
    const prev = existingSnap.data() as EvidenceIndicatorLinkDoc;
    if (prev.status === 'active') {
      throw new MasterDataValidationError(
        `เอกสารนี้เชื่อมโยงกับตัวชี้วัด "${indicator.indicatorCode}" ในขอบเขตนี้อยู่แล้ว`
      );
    }
    // Reactivate previously unlinked link
    await updateDoc(linkRef, {
      status: 'active',
      isCrossLevel,
      linkedBy: actor.uid,
      linkedByEmail: actor.email,
      linkedAt: serverTimestamp(),
      unlinkedBy: null,
      unlinkedAt: null,
    });
  } else {
    await setDoc(linkRef, {
      linkId,
      evidenceId: evidenceDoc.evidenceId,
      indicatorId: indicator.indicatorId,
      academicYearId: evidenceDoc.academicYearId,
      level: targetLevel,
      facultyId: targetLevel === 'UNIVERSITY' ? null : targetFacultyId,
      curriculumId: targetLevel === 'CURRICULUM' ? targetCurriculumId : null,
      isCrossLevel,
      linkedBy: actor.uid,
      linkedByEmail: actor.email,
      linkedAt: serverTimestamp(),
      status: 'active',
      unlinkedBy: null,
      unlinkedAt: null,
    });
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'LINK_INDICATOR',
    newData: {
      indicatorId: indicator.indicatorId,
      indicatorCode: indicator.indicatorCode,
      targetLevel,
      isCrossLevel,
    },
  });

  const finalSnap = await getDoc(linkRef);
  return finalSnap.data() as EvidenceIndicatorLinkDoc;
}

export async function unlinkEvidenceFromIndicator(
  actor: UserProfile,
  link: EvidenceIndicatorLinkDoc
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(link.academicYearId);

  try {
    await updateDoc(doc(firestore, 'evidence_indicator_links', link.linkId), {
      status: 'unlinked',
      unlinkedBy: actor.uid,
      unlinkedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_indicator_links/${link.linkId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: link.evidenceId,
    action: 'UNLINK_INDICATOR',
    previousData: { linkId: link.linkId, indicatorId: link.indicatorId },
    reason: 'ยกเลิกการเชื่อมโยงกับตัวชี้วัดโดยไม่ลบไฟล์ต้นฉบับ',
  });
}

export async function linkEvidenceToPerformanceRecord(
  actor: UserProfile,
  params: {
    evidenceDoc: EvidenceDocumentDoc;
    record: PerformanceRecordDoc;
    confirmCrossLevel?: boolean;
  }
): Promise<EvidencePerformanceLinkDoc> {
  const firestore = requireDb();
  const { evidenceDoc, record } = params;

  await assertYearOpenForEvidence(record.academicYearId);

  if (evidenceDoc.status === 'Inactive') {
    throw new MasterDataValidationError(
      'เอกสารหลักฐานนี้ถูกปิดใช้งานอยู่ ไม่สามารถเชื่อมโยงกับผลการดำเนินงานได้'
    );
  }
  if (evidenceDoc.academicYearId !== record.academicYearId) {
    throw new MasterDataValidationError(
      `ปีการศึกษาของเอกสาร (พ.ศ. ${evidenceDoc.academicYearId}) ไม่ตรงกับผลการดำเนินงาน (พ.ศ. ${record.academicYearId})`
    );
  }

  const isCrossLevel = evidenceDoc.level !== record.level;
  if (isCrossLevel) {
    if (evidenceDoc.level !== 'UNIVERSITY') {
      throw new MasterDataValidationError(
        'อนุญาตให้เชื่อมโยงข้ามระดับได้เฉพาะหลักฐานระดับมหาวิทยาลัย (University) เท่านั้น'
      );
    }
    if (!params.confirmCrossLevel) {
      throw new MasterDataValidationError(
        'กรุณายืนยันการใช้หลักฐานระดับมหาวิทยาลัยประกอบผลการดำเนินงานข้ามระดับ (ระบบจะไม่เปลี่ยนระดับเจ้าของเอกสารเดิม)'
      );
    }
  } else {
    if (record.level === 'FACULTY' && evidenceDoc.facultyId !== record.facultyId) {
      throw new MasterDataValidationError(
        'เอกสารระดับคณะต้องสังกัดคณะเดียวกับผลการดำเนินงาน'
      );
    }
    if (
      record.level === 'CURRICULUM' &&
      evidenceDoc.curriculumId !== record.curriculumId
    ) {
      throw new MasterDataValidationError(
        'เอกสารระดับหลักสูตรต้องสังกัดหลักสูตรเดียวกับผลการดำเนินงาน'
      );
    }
  }

  const linkId = buildPerformanceLinkId(evidenceDoc.evidenceId, record.recordId);
  const linkRef = doc(firestore, 'evidence_performance_links', linkId);
  const existingSnap = await getDoc(linkRef);

  if (existingSnap.exists()) {
    const prev = existingSnap.data() as EvidencePerformanceLinkDoc;
    if (prev.status === 'active') {
      throw new MasterDataValidationError(
        'เอกสารนี้ถูกเชื่อมโยงกับรายการผลการดำเนินงานนี้อยู่แล้ว'
      );
    }
    await updateDoc(linkRef, {
      status: 'active',
      isCrossLevel,
      linkedBy: actor.uid,
      linkedByEmail: actor.email,
      linkedAt: serverTimestamp(),
      unlinkedBy: null,
      unlinkedAt: null,
    });
  } else {
    await setDoc(linkRef, {
      linkId,
      evidenceId: evidenceDoc.evidenceId,
      recordId: record.recordId,
      academicYearId: record.academicYearId,
      level: record.level,
      facultyId: record.facultyId,
      curriculumId: record.curriculumId,
      indicatorId: record.indicatorId,
      isCrossLevel,
      linkedBy: actor.uid,
      linkedByEmail: actor.email,
      linkedAt: serverTimestamp(),
      status: 'active',
      unlinkedBy: null,
      unlinkedAt: null,
    });
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'LINK_PERFORMANCE',
    newData: {
      recordId: record.recordId,
      indicatorId: record.indicatorId,
      level: record.level,
      isCrossLevel,
    },
  });

  const finalSnap = await getDoc(linkRef);
  return finalSnap.data() as EvidencePerformanceLinkDoc;
}

export async function unlinkEvidenceFromPerformanceRecord(
  actor: UserProfile,
  link: EvidencePerformanceLinkDoc
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(link.academicYearId);

  try {
    await updateDoc(doc(firestore, 'evidence_performance_links', link.linkId), {
      status: 'unlinked',
      unlinkedBy: actor.uid,
      unlinkedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_performance_links/${link.linkId}`
    );
  }

  await writeEvidenceChangeLog({
    actor,
    evidenceId: link.evidenceId,
    action: 'UNLINK_PERFORMANCE',
    previousData: { linkId: link.linkId, recordId: link.recordId },
    reason: 'ยกเลิกการเชื่อมโยงกับผลการดำเนินงานโดยไม่ลบไฟล์ต้นฉบับ',
  });
}

// ==================== VERIFICATION WORKFLOW & REVIEWS ====================

async function writeEvidenceReview(params: {
  actor: UserProfile;
  evidenceDoc: EvidenceDocumentDoc;
  reviewStatus: EvidenceReviewStatus;
  comment: string;
  returnReason?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  const reviewId = generateStableId('REV');
  try {
    await setDoc(doc(firestore, 'evidence_reviews', reviewId), {
      reviewId,
      evidenceId: params.evidenceDoc.evidenceId,
      versionId: params.evidenceDoc.currentVersionId,
      versionNumber: params.evidenceDoc.currentVersionNumber,
      level: params.evidenceDoc.level,
      facultyId: params.evidenceDoc.facultyId,
      curriculumId: params.evidenceDoc.curriculumId,
      reviewStatus: params.reviewStatus,
      reviewerId: params.actor.uid,
      reviewerEmail: params.actor.email,
      reviewDate: serverTimestamp(),
      comment: params.comment.trim().slice(0, 1000),
      returnReason: params.returnReason
        ? params.returnReason.trim().slice(0, 500)
        : null,
    });
  } catch (err) {
    console.error('Failed to write evidence_reviews:', err);
  }
}

export async function submitEvidenceForVerification(
  actor: UserProfile,
  evidenceDoc: EvidenceDocumentDoc,
  comment = ''
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(evidenceDoc.academicYearId);
  if (evidenceDoc.status !== 'Draft' && evidenceDoc.status !== 'Returned') {
    throw new MasterDataValidationError(
      'สามารถส่งตรวจสอบได้เฉพาะเอกสารสถานะ Draft หรือ Returned เท่านั้น'
    );
  }

  try {
    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      status: 'Submitted',
      submittedBy: actor.uid,
      submittedByEmail: actor.email,
      submittedAt: serverTimestamp(),
      returnReason: null,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceDoc.evidenceId}`
    );
  }

  await writeEvidenceReview({
    actor,
    evidenceDoc,
    reviewStatus: 'Submitted',
    comment: comment || 'ส่งเอกสารเพื่อตรวจสอบความถูกต้อง',
  });

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'SUBMIT',
    previousData: { status: evidenceDoc.status },
    newData: { status: 'Submitted' },
    reason: comment || null,
  });
}

export async function verifyEvidenceDocument(
  actor: UserProfile,
  evidenceDoc: EvidenceDocumentDoc,
  comment = ''
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(evidenceDoc.academicYearId);
  if (evidenceDoc.status !== 'Submitted' && evidenceDoc.status !== 'Draft') {
    throw new MasterDataValidationError(
      'สามารถยืนยันตรวจสอบได้เฉพาะเอกสารที่ส่งตรวจสอบหรือฉบับร่าง'
    );
  }

  try {
    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      status: 'Verified',
      submittedBy: evidenceDoc.submittedBy ?? actor.uid,
      submittedByEmail: evidenceDoc.submittedByEmail ?? actor.email,
      submittedAt: evidenceDoc.submittedAt ?? serverTimestamp(),
      reviewedBy: actor.uid,
      reviewedByEmail: actor.email,
      reviewedAt: serverTimestamp(),
      returnReason: null,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceDoc.evidenceId}`
    );
  }

  await writeEvidenceReview({
    actor,
    evidenceDoc,
    reviewStatus: 'Verified',
    comment: comment || 'ผ่านการตรวจสอบความถูกต้องของเอกสารในระบบ',
  });

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'VERIFY',
    previousData: { status: evidenceDoc.status },
    newData: { status: 'Verified' },
    reason: comment || null,
  });
}

export async function returnEvidenceDocument(
  actor: UserProfile,
  evidenceDoc: EvidenceDocumentDoc,
  returnReason: string,
  comment = ''
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(evidenceDoc.academicYearId);
  const cleanReason = returnReason.trim();
  if (cleanReason.length < 3 || cleanReason.length > 500) {
    throw new MasterDataValidationError(
      'กรุณาระบุเหตุผลการส่งกลับแก้ไขอย่างน้อย 3 ตัวอักษร (ไม่เกิน 500 ตัวอักษร)'
    );
  }
  if (evidenceDoc.status !== 'Submitted' && evidenceDoc.status !== 'Verified') {
    throw new MasterDataValidationError(
      'สามารถส่งกลับแก้ไขได้เฉพาะเอกสารสถานะ Submitted หรือ Verified เท่านั้น'
    );
  }

  try {
    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      status: 'Returned',
      reviewedBy: actor.uid,
      reviewedByEmail: actor.email,
      reviewedAt: serverTimestamp(),
      returnReason: cleanReason,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceDoc.evidenceId}`
    );
  }

  await writeEvidenceReview({
    actor,
    evidenceDoc,
    reviewStatus: 'Returned',
    comment: comment || cleanReason,
    returnReason: cleanReason,
  });

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action: 'RETURN',
    previousData: { status: evidenceDoc.status },
    newData: { status: 'Returned', returnReason: cleanReason },
    reason: cleanReason,
  });
}

export async function setEvidenceLifecycleStatus(
  actor: UserProfile,
  evidenceDoc: EvidenceDocumentDoc,
  targetStatus: 'Archived' | 'Inactive' | 'Draft',
  reason = ''
): Promise<void> {
  const firestore = requireDb();
  await assertYearOpenForEvidence(evidenceDoc.academicYearId);

  try {
    await updateDoc(doc(firestore, 'evidence_documents', evidenceDoc.evidenceId), {
      status: targetStatus,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `evidence_documents/${evidenceDoc.evidenceId}`
    );
  }

  if (targetStatus === 'Archived') {
    await writeEvidenceReview({
      actor,
      evidenceDoc,
      reviewStatus: 'Archived',
      comment: reason || 'จัดเก็บเป็นเอกสารอ้างอิงย้อนหลัง',
    });
  }

  const action: EvidenceChangeAction =
    targetStatus === 'Archived'
      ? 'ARCHIVE'
      : targetStatus === 'Inactive'
        ? 'DEACTIVATE'
        : 'REACTIVATE';

  await writeEvidenceChangeLog({
    actor,
    evidenceId: evidenceDoc.evidenceId,
    action,
    previousData: { status: evidenceDoc.status },
    newData: { status: targetStatus },
    reason: reason || null,
  });
}

// ==================== REVIEWS & CHANGE LOGS READERS ====================

export async function listEvidenceReviews(
  evidenceId: string
): Promise<EvidenceReviewDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(
        collection(firestore, 'evidence_reviews'),
        where('evidenceId', '==', evidenceId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => d.data() as EvidenceReviewDoc)
      .sort((a, b) => (b.reviewDate?.toMillis() ?? 0) - (a.reviewDate?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_reviews');
  }
}

export async function listEvidenceChangeLogs(
  evidenceId?: string
): Promise<EvidenceChangeLogDoc[]> {
  const firestore = requireDb();
  try {
    const q = evidenceId
      ? query(
          collection(firestore, 'evidence_change_logs'),
          where('evidenceId', '==', evidenceId),
          limit(100)
        )
      : query(
          collection(firestore, 'evidence_change_logs'),
          orderBy('changedAt', 'desc'),
          limit(120)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          logId: String(raw.logId ?? d.id),
          evidenceId: String(raw.evidenceId ?? ''),
          action: raw.action as EvidenceChangeAction,
          previousData:
            typeof raw.previousData === 'string' ? raw.previousData : null,
          newData: typeof raw.newData === 'string' ? raw.newData : null,
          changedBy: String(raw.changedBy ?? ''),
          changedByEmail: String(raw.changedByEmail ?? ''),
          changedAt: (raw.changedAt as Timestamp | null) ?? null,
          reason: typeof raw.reason === 'string' ? raw.reason : null,
        };
      })
      .sort((a, b) => (b.changedAt?.toMillis() ?? 0) - (a.changedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evidence_change_logs');
  }
}

// ==================== EVIDENCE COMPLETENESS EVALUATOR ====================

/**
 * Evaluates Evidence Completeness for a Performance Record.
 * Strict Rules (Module 6 Section 9):
 * 1. Counts ONLY active linked non-Inactive evidence documents (never counts Inactive docs).
 * 2. Distinguishes Verified vs Pending vs Available vs Missing vs Not Required.
 * 3. NEVER assumes every indicator requires evidence (defaults to OPTIONAL).
 * 4. NEVER generates a combined quality score from evidence count.
 */
export function evaluateEvidenceCompleteness(params: {
  linkedDocs: EvidenceDocumentDoc[];
  requirementPolicy?: EvidenceRequirementPolicy;
}): {
  status: EvidenceCompletenessStatus;
  activeCount: number;
  verifiedCount: number;
  pendingCount: number;
} {
  const activeDocs = params.linkedDocs.filter((d) => d.status !== 'Inactive');
  const activeCount = activeDocs.length;
  const verifiedCount = activeDocs.filter(
    (d) => d.status === 'Verified' || d.status === 'Archived'
  ).length;
  const pendingCount = activeDocs.filter(
    (d) =>
      d.status === 'Draft' ||
      d.status === 'Submitted' ||
      d.status === 'Returned'
  ).length;

  if (activeCount === 0) {
    if (params.requirementPolicy === 'NOT_REQUIRED') {
      return {
        status: 'Not Required',
        activeCount: 0,
        verifiedCount: 0,
        pendingCount: 0,
      };
    }
    return {
      status: 'Evidence Missing',
      activeCount: 0,
      verifiedCount: 0,
      pendingCount: 0,
    };
  }

  if (verifiedCount > 0 && pendingCount === 0) {
    return {
      status: 'Evidence Verified',
      activeCount,
      verifiedCount,
      pendingCount,
    };
  }

  if (pendingCount > 0 && verifiedCount === 0) {
    return {
      status: 'Evidence Pending',
      activeCount,
      verifiedCount,
      pendingCount,
    };
  }

  return {
    status: 'Evidence Available',
    activeCount,
    verifiedCount,
    pendingCount,
  };
}
