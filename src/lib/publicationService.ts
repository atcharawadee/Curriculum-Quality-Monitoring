import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  assertAcademicYearWritable,
  MasterDataValidationError,
  validateCode,
} from './masterDataService';
import { CLOSED_YEAR_ERROR_TH } from './performanceService';
import type { UserProfile } from '../types/auth';
import type { EntityStatus } from '../types/indicatorTarget';
import {
  SEED_PUBLICATION_CATEGORIES,
  type AcademicPublicationDoc,
  type PublicationCategoryDoc,
} from '../types/analytics';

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

/**
 * Builds a deterministic canonical deduplication key so identical academic works
 * (matching DOI or matching normalized Title + Academic Year) are never double-counted.
 */
export function buildPublicationCanonicalKey(
  academicYearId: string,
  title: string,
  doiOrReference?: string
): string {
  const cleanDoi = (doiOrReference ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .replace(/\s+/g, '');

  if (cleanDoi.length >= 4) {
    return `DOI:${academicYearId}:${cleanDoi}`.slice(0, 200);
  }

  const normalizedTitle = title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

  return `TITLE:${academicYearId}:${normalizedTitle || 'untitled'}`.slice(0, 200);
}

// ==================== PUBLICATION CATEGORIES (DYNAMIC MASTER) ====================

export async function listPublicationCategories(): Promise<PublicationCategoryDoc[]> {
  const firestore = requireDb();
  try {
    const snap = await getDocs(
      query(collection(firestore, 'publication_categories'), limit(200))
    );
    return snap.docs
      .map((d) => d.data() as PublicationCategoryDoc)
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.categoryName.localeCompare(b.categoryName, 'th')
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publication_categories');
  }
}

export async function seedDefaultPublicationCategories(
  actor: UserProfile
): Promise<PublicationCategoryDoc[]> {
  const firestore = requireDb();
  const existing = await listPublicationCategories();
  const existingCodes = new Set(existing.map((c) => c.categoryCode.toUpperCase()));
  const created: PublicationCategoryDoc[] = [];

  for (const item of SEED_PUBLICATION_CATEGORIES) {
    if (existingCodes.has(item.categoryCode.toUpperCase())) continue;
    const categoryId = generateStableId('PCAT');
    const ref = doc(firestore, 'publication_categories', categoryId);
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
        created.push(snap.data() as PublicationCategoryDoc);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `publication_categories/${categoryId}`
      );
    }
  }

  return created;
}

export async function createPublicationCategory(
  actor: UserProfile,
  input: {
    categoryCode: string;
    categoryName: string;
    categoryNameEn?: string;
    description?: string;
    sortOrder?: number;
  }
): Promise<PublicationCategoryDoc> {
  const firestore = requireDb();
  const categoryCode = validateCode(input.categoryCode, 'รหัสหมวดหมู่ผลงาน');
  const categoryName = input.categoryName.trim().slice(0, 150);
  const categoryNameEn = (input.categoryNameEn ?? '').trim().slice(0, 150);
  const description = (input.description ?? '').trim().slice(0, 500);

  if (!categoryName) {
    throw new MasterDataValidationError('กรุณาระบุชื่อหมวดหมู่ผลงานวิชาการ');
  }

  const existing = await listPublicationCategories();
  if (
    existing.some(
      (c) =>
        c.categoryCode.toUpperCase() === categoryCode.toUpperCase() ||
        c.categoryName.toLowerCase() === categoryName.toLowerCase()
    )
  ) {
    throw new MasterDataValidationError(
      `รหัสหรือชื่อหมวดหมู่ผลงาน "${categoryCode} / ${categoryName}" มีอยู่ในระบบแล้ว`
    );
  }

  const categoryId = generateStableId('PCAT');
  const sortOrder = Math.max(
    0,
    Math.min(9999, Math.floor(input.sortOrder ?? existing.length + 1))
  );
  const ref = doc(firestore, 'publication_categories', categoryId);

  try {
    await setDoc(ref, {
      categoryId,
      categoryCode,
      categoryName,
      categoryNameEn,
      description,
      sortOrder,
      status: 'active',
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return snap.data() as PublicationCategoryDoc;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `publication_categories/${categoryId}`
    );
  }
}

export async function updatePublicationCategory(
  actor: UserProfile,
  categoryId: string,
  input: {
    categoryCode?: string;
    categoryName?: string;
    categoryNameEn?: string;
    description?: string;
    sortOrder?: number;
    status?: EntityStatus;
  }
): Promise<void> {
  const firestore = requireDb();
  const ref = doc(firestore, 'publication_categories', categoryId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบหมวดหมู่ผลงานวิชาการที่ระบุ');
  }
  const current = snap.data() as PublicationCategoryDoc;

  const nextCode =
    input.categoryCode !== undefined
      ? validateCode(input.categoryCode, 'รหัสหมวดหมู่ผลงาน')
      : current.categoryCode;
  const nextName =
    input.categoryName !== undefined
      ? input.categoryName.trim().slice(0, 150)
      : current.categoryName;

  if (!nextName) {
    throw new MasterDataValidationError('ชื่อหมวดหมู่ผลงานวิชาการห้ามเป็นค่าว่าง');
  }

  const nextNameEn =
    input.categoryNameEn !== undefined
      ? input.categoryNameEn.trim().slice(0, 150)
      : current.categoryNameEn;
  const nextDescription =
    input.description !== undefined
      ? input.description.trim().slice(0, 500)
      : current.description;
  const nextSortOrder =
    input.sortOrder !== undefined
      ? Math.max(0, Math.min(9999, Math.floor(input.sortOrder)))
      : current.sortOrder;
  const nextStatus: EntityStatus = input.status ?? current.status;

  try {
    await updateDoc(ref, {
      categoryCode: nextCode,
      categoryName: nextName,
      categoryNameEn: nextNameEn,
      description: nextDescription,
      sortOrder: nextSortOrder,
      status: nextStatus,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `publication_categories/${categoryId}`
    );
  }
}

// ==================== ACADEMIC PUBLICATIONS (DEDUPLICATED & SCOPED) ====================

export async function listScopedPublications(params: {
  role: 'admin' | 'universityExecutive' | 'facultyExecutive' | 'curriculumExecutive';
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  academicYearId?: string;
}): Promise<AcademicPublicationDoc[]> {
  const firestore = requireDb();
  try {
    if (params.role === 'admin' || params.role === 'universityExecutive') {
      const q = params.academicYearId
        ? query(
            collection(firestore, 'academic_publications'),
            where('academicYearId', '==', params.academicYearId),
            limit(500)
          )
        : query(collection(firestore, 'academic_publications'), limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as AcademicPublicationDoc);
    }

    if (params.role === 'facultyExecutive') {
      const facSlice = params.allowedFacultyIds.slice(0, 10);
      if (facSlice.length === 0) return [];
      const snap = await getDocs(
        query(
          collection(firestore, 'academic_publications'),
          where('facultyIds', 'array-contains-any', facSlice),
          limit(500)
        )
      );
      const rows = snap.docs.map((d) => d.data() as AcademicPublicationDoc);
      return params.academicYearId
        ? rows.filter((r) => r.academicYearId === params.academicYearId)
        : rows;
    }

    const curSlice = params.allowedCurriculumIds.slice(0, 10);
    if (curSlice.length === 0) return [];
    const snap = await getDocs(
      query(
        collection(firestore, 'academic_publications'),
        where('curriculumIds', 'array-contains-any', curSlice),
        limit(500)
      )
    );
    const rows = snap.docs.map((d) => d.data() as AcademicPublicationDoc);
    return params.academicYearId
      ? rows.filter((r) => r.academicYearId === params.academicYearId)
      : rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'academic_publications');
  }
}

export interface UpsertAcademicPublicationInput {
  title: string;
  categoryId: string;
  academicYearId: string;
  facultyIds: string[];
  curriculumIds: string[];
  authors: string;
  venue?: string;
  doiOrReference?: string;
  status?: EntityStatus;
}

export async function createAcademicPublication(
  actor: UserProfile,
  input: UpsertAcademicPublicationInput
): Promise<AcademicPublicationDoc> {
  if (actor.role !== 'admin') {
    throw new MasterDataValidationError(
      'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเพิ่มรายการผลงานวิชาการได้'
    );
  }
  const firestore = requireDb();

  let yearDoc;
  try {
    yearDoc = await assertAcademicYearWritable(input.academicYearId);
  } catch {
    throw new MasterDataValidationError(CLOSED_YEAR_ERROR_TH);
  }

  const title = input.title.trim().slice(0, 400);
  if (title.length < 2) {
    throw new MasterDataValidationError('กรุณาระบุชื่อผลงานวิชาการอย่างน้อย 2 ตัวอักษร');
  }

  const authors = input.authors.trim().slice(0, 500);
  if (!authors) {
    throw new MasterDataValidationError('กรุณาระบุชื่อผู้แต่ง / คณะผู้วิจัย');
  }

  const facultyIds = Array.from(
    new Set(input.facultyIds.map((f) => f.trim()).filter(Boolean))
  ).slice(0, 10);
  if (facultyIds.length === 0) {
    throw new MasterDataValidationError(
      'กรุณาเลือกคณะที่เกี่ยวข้องกับผลงานอย่างน้อย 1 คณะ'
    );
  }

  const curriculumIds = Array.from(
    new Set(input.curriculumIds.map((c) => c.trim()).filter(Boolean))
  ).slice(0, 10);

  const venue = (input.venue ?? '').trim().slice(0, 300);
  const doiOrReference = (input.doiOrReference ?? '').trim().slice(0, 200);
  const canonicalKey = buildPublicationCanonicalKey(
    input.academicYearId,
    title,
    doiOrReference
  );

  // Deduplication check across the same Academic Year
  const existingYearPubs = await listScopedPublications({
    role: 'admin',
    allowedFacultyIds: [],
    allowedCurriculumIds: [],
    academicYearId: input.academicYearId,
  });

  const duplicate = existingYearPubs.find(
    (p) => p.status === 'active' && p.canonicalKey === canonicalKey
  );
  if (duplicate) {
    throw new MasterDataValidationError(
      `พบผลงานซ้ำในปีการศึกษา ${yearDoc.year} ("${duplicate.title}") — ระบบป้องกันการนับซ้ำ หากเป็นผลงานร่วมหลายคณะ/หลักสูตร กรุณาแก้ไขรายการเดิมเพื่อเพิ่มคณะหรือหลักสูตรร่วมแทนการสร้างซ้ำ`
    );
  }

  const publicationId = generateStableId('PUB');
  const ref = doc(firestore, 'academic_publications', publicationId);

  try {
    await setDoc(ref, {
      publicationId,
      canonicalKey,
      title,
      categoryId: input.categoryId,
      academicYearId: input.academicYearId,
      academicYearBE: yearDoc.year,
      facultyIds,
      curriculumIds,
      authors,
      venue,
      doiOrReference,
      status: input.status ?? 'active',
      createdBy: actor.uid,
      createdByEmail: actor.email,
      createdAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return snap.data() as AcademicPublicationDoc;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `academic_publications/${publicationId}`
    );
  }
}

export async function updateAcademicPublication(
  actor: UserProfile,
  publicationId: string,
  input: Partial<Omit<UpsertAcademicPublicationInput, 'academicYearId'>>
): Promise<void> {
  if (actor.role !== 'admin') {
    throw new MasterDataValidationError(
      'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขรายการผลงานวิชาการได้'
    );
  }
  const firestore = requireDb();
  const ref = doc(firestore, 'academic_publications', publicationId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new MasterDataValidationError('ไม่พบรายการผลงานวิชาการที่ระบุ');
  }
  const current = snap.data() as AcademicPublicationDoc;

  try {
    await assertAcademicYearWritable(current.academicYearId);
  } catch {
    throw new MasterDataValidationError(CLOSED_YEAR_ERROR_TH);
  }

  const nextTitle =
    input.title !== undefined ? input.title.trim().slice(0, 400) : current.title;
  if (nextTitle.length < 2) {
    throw new MasterDataValidationError('ชื่อผลงานวิชาการต้องมีอย่างน้อย 2 ตัวอักษร');
  }

  const nextAuthors =
    input.authors !== undefined
      ? input.authors.trim().slice(0, 500)
      : current.authors;
  if (!nextAuthors) {
    throw new MasterDataValidationError('กรุณาระบุชื่อผู้แต่ง / คณะผู้วิจัย');
  }

  const nextFacultyIds =
    input.facultyIds !== undefined
      ? Array.from(new Set(input.facultyIds.map((f) => f.trim()).filter(Boolean))).slice(
          0,
          10
        )
      : current.facultyIds;

  if (nextFacultyIds.length === 0) {
    throw new MasterDataValidationError(
      'กรุณาเลือกคณะที่เกี่ยวข้องกับผลงานอย่างน้อย 1 คณะ'
    );
  }

  const nextCurriculumIds =
    input.curriculumIds !== undefined
      ? Array.from(
          new Set(input.curriculumIds.map((c) => c.trim()).filter(Boolean))
        ).slice(0, 10)
      : current.curriculumIds;

  const nextVenue =
    input.venue !== undefined ? input.venue.trim().slice(0, 300) : current.venue;
  const nextDoi =
    input.doiOrReference !== undefined
      ? input.doiOrReference.trim().slice(0, 200)
      : current.doiOrReference;
  const nextCategoryId = input.categoryId ?? current.categoryId;
  const nextStatus: EntityStatus = input.status ?? current.status;
  const nextCanonicalKey = buildPublicationCanonicalKey(
    current.academicYearId,
    nextTitle,
    nextDoi
  );

  // Deduplication check excluding self
  if (nextStatus === 'active') {
    const existingYearPubs = await listScopedPublications({
      role: 'admin',
      allowedFacultyIds: [],
      allowedCurriculumIds: [],
      academicYearId: current.academicYearId,
    });
    const duplicate = existingYearPubs.find(
      (p) =>
        p.publicationId !== publicationId &&
        p.status === 'active' &&
        p.canonicalKey === nextCanonicalKey
    );
    if (duplicate) {
      throw new MasterDataValidationError(
        `พบผลงานซ้ำในปีการศึกษา ${current.academicYearBE} ("${duplicate.title}")`
      );
    }
  }

  try {
    await updateDoc(ref, {
      canonicalKey: nextCanonicalKey,
      title: nextTitle,
      categoryId: nextCategoryId,
      facultyIds: nextFacultyIds,
      curriculumIds: nextCurriculumIds,
      authors: nextAuthors,
      venue: nextVenue,
      doiOrReference: nextDoi,
      status: nextStatus,
      updatedBy: actor.uid,
      updatedByEmail: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `academic_publications/${publicationId}`
    );
  }
}
