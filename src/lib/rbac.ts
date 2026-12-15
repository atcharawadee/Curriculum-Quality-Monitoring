import { CURRICULA, FACULTIES } from '../data/demoData';
import type {
  AcademicYearBE,
  NavigationSectionId,
} from '../types/curriculum';
import type {
  AppRole,
  AuthGateStatus,
  ResolvedUserScope,
  RouteDenyReason,
  UserProfile,
} from '../types/auth';

export const VALID_ROLES: readonly AppRole[] = [
  'universityExecutive',
  'facultyExecutive',
  'curriculumExecutive',
  'admin',
] as const;

export const ROLE_LABELS_TH: Record<AppRole, string> = {
  universityExecutive: 'ผู้บริหารระดับมหาวิทยาลัย',
  facultyExecutive: 'ผู้บริหารระดับคณะ',
  curriculumExecutive: 'ผู้บริหารระดับหลักสูตร',
  admin: 'ผู้ดูแลระบบ',
};

export const ROLE_DESCRIPTIONS_TH: Record<AppRole, string> = {
  universityExecutive:
    'ดูภาพรวมระดับมหาวิทยาลัย ทุกคณะ ทุกหลักสูตร และเปรียบเทียบหลักสูตร (อ่านอย่างเดียว)',
  facultyExecutive:
    'ดูข้อมูลและเปรียบเทียบเฉพาะหลักสูตรภายในคณะที่ได้รับมอบหมาย (อ่านอย่างเดียว)',
  curriculumExecutive:
    'ดูข้อมูลและแนวโน้มเฉพาะหลักสูตรที่ได้รับมอบหมาย (อ่านอย่างเดียว)',
  admin:
    'จัดการบัญชีผู้ใช้งาน บทบาท ขอบเขตสิทธิ์ และเข้าถึงทุกหน้าจอในระบบ',
};

export const VALID_FACULTY_IDS = FACULTIES.map((f) => f.id);
export const VALID_CURRICULUM_IDS = CURRICULA.map((c) => c.id);

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidStableId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID_REGEX.test(value);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && VALID_ROLES.includes(value as AppRole);
}

export interface ProfileValidationResult {
  status: Extract<
    AuthGateStatus,
    'authorized' | 'inactive' | 'invalidRoleOrScope'
  >;
  profile?: UserProfile;
  scope?: ResolvedUserScope;
  reasonTh?: string;
}

/**
 * Validates a raw Firestore users/{uid} document against strict RBAC and stable-ID rules.
 * Never defaults missing roles or invalid scopes to a permissive role.
 */
export function validateAndResolveUserProfile(
  authUid: string,
  rawData: Record<string, unknown>
): ProfileValidationResult {
  const uid = rawData.uid;
  const email = rawData.email;
  const displayName = rawData.displayName;
  const role = rawData.role;
  const isActive = rawData.isActive;
  const facultyIds = rawData.facultyIds;
  const curriculumIds = rawData.curriculumIds;

  if (
    uid !== authUid ||
    typeof email !== 'string' ||
    email.trim().length < 3 ||
    typeof displayName !== 'string' ||
    displayName.trim().length < 1 ||
    typeof isActive !== 'boolean' ||
    !isAppRole(role) ||
    !Array.isArray(facultyIds) ||
    !Array.isArray(curriculumIds)
  ) {
    return {
      status: 'invalidRoleOrScope',
      reasonTh: 'ข้อมูลบทบาทหรือโครงสร้างโปรไฟล์ในฐานข้อมูลไม่สมบูรณ์',
    };
  }

  if (!isActive) {
    return {
      status: 'inactive',
      reasonTh: 'บัญชีนี้ถูกระงับการใช้งาน',
    };
  }

  const normalizedFacultyIds = facultyIds.filter((id): id is string =>
    isValidStableId(id)
  );
  const normalizedCurriculumIds = curriculumIds.filter((id): id is string =>
    isValidStableId(id)
  );

  let scope: ResolvedUserScope | null = null;

  if (role === 'universityExecutive') {
    scope = {
      role,
      canAccessAllFaculties: true,
      canAccessAllCurricula: true,
      allowedFacultyIds: [...VALID_FACULTY_IDS],
      allowedCurriculumIds: [...VALID_CURRICULUM_IDS],
      allowedSections: [
        'university',
        'faculty',
        'curriculum',
        'comparison',
        'indicator-management',
        'target-management',
        'performance-recording',
        'evidence-management',
        'reports',
        'report-center',
      ],
      defaultSection: 'university',
      isReadOnly: true,
    };
  } else if (role === 'admin') {
    scope = {
      role,
      canAccessAllFaculties: true,
      canAccessAllCurricula: true,
      allowedFacultyIds: [...VALID_FACULTY_IDS],
      allowedCurriculumIds: [...VALID_CURRICULUM_IDS],
      allowedSections: [
        'university',
        'faculty',
        'curriculum',
        'comparison',
        'indicator-management',
        'target-management',
        'performance-recording',
        'excel-import',
        'evidence-management',
        'master-years',
        'master-faculties',
        'master-curricula',
        'master-instructors',
        'reports',
        'report-center',
        'system-admin',
        'admin-roles',
        'admin-settings',
        'admin-audit',
        'admin-backup',
        'admin-health',
      ],
      defaultSection: 'university',
      isReadOnly: false,
    };
  } else if (role === 'facultyExecutive') {
    if (
      normalizedFacultyIds.length === 0 ||
      normalizedFacultyIds.includes('ALL')
    ) {
      return {
        status: 'invalidRoleOrScope',
        reasonTh: 'ผู้บริหารระดับคณะต้องมีการระบุรหัสคณะที่รับผิดชอบอย่างน้อย 1 คณะ',
      };
    }

    const validAssignedFaculties = normalizedFacultyIds.filter(
      (id) => id !== 'ALL' && isValidStableId(id)
    );
    if (validAssignedFaculties.length === 0) {
      return {
        status: 'invalidRoleOrScope',
        reasonTh: 'ไม่พบรหัสคณะที่ถูกต้องในข้อมูลสิทธิ์ผู้ใช้งาน',
      };
    }

    const demoFacultyCurricula = CURRICULA.filter((c) =>
      validAssignedFaculties.includes(c.facultyId)
    ).map((c) => c.id);
    const allowedCurriculumIds = Array.from(
      new Set([
        ...demoFacultyCurricula,
        ...normalizedCurriculumIds.filter((id) => id !== 'ALL'),
      ])
    );

    scope = {
      role,
      canAccessAllFaculties: false,
      canAccessAllCurricula: false,
      allowedFacultyIds: validAssignedFaculties,
      allowedCurriculumIds,
      allowedSections: [
        'faculty',
        'curriculum',
        'comparison',
        'indicator-management',
        'target-management',
        'performance-recording',
        'evidence-management',
        'reports',
        'report-center',
      ],
      defaultSection: 'faculty',
      isReadOnly: true,
    };
  } else if (role === 'curriculumExecutive') {
    if (
      normalizedCurriculumIds.length === 0 ||
      normalizedCurriculumIds.includes('ALL')
    ) {
      return {
        status: 'invalidRoleOrScope',
        reasonTh: 'ผู้บริหารระดับหลักสูตรต้องมีการระบุรหัสหลักสูตรที่รับผิดชอบอย่างน้อย 1 หลักสูตร',
      };
    }

    const validAssignedCurricula = normalizedCurriculumIds.filter(
      (id) => id !== 'ALL' && isValidStableId(id)
    );
    if (validAssignedCurricula.length === 0) {
      return {
        status: 'invalidRoleOrScope',
        reasonTh: 'ไม่พบรหัสหลักสูตรที่ถูกต้องในข้อมูลสิทธิ์ผู้ใช้งาน',
      };
    }

    const relatedFaculties = Array.from(
      new Set([
        ...CURRICULA.filter((c) => validAssignedCurricula.includes(c.id)).map(
          (c) => c.facultyId
        ),
        ...normalizedFacultyIds.filter((id) => id !== 'ALL'),
      ])
    );

    scope = {
      role,
      canAccessAllFaculties: false,
      canAccessAllCurricula: false,
      allowedFacultyIds: relatedFaculties,
      allowedCurriculumIds: validAssignedCurricula,
      allowedSections: [
        'curriculum',
        'comparison',
        'indicator-management',
        'target-management',
        'performance-recording',
        'evidence-management',
        'reports',
        'report-center',
      ],
      defaultSection: 'curriculum',
      isReadOnly: true,
    };
  }

  if (!scope) {
    return {
      status: 'invalidRoleOrScope',
      reasonTh: 'ไม่สามารถกำหนดขอบเขตข้อมูลจากบทบาทที่ระบุได้',
    };
  }

  const profile: UserProfile = {
    uid,
    email: email.trim(),
    displayName: displayName.trim(),
    photoURL: typeof rawData.photoURL === 'string' ? rawData.photoURL : null,
    role,
    facultyIds: normalizedFacultyIds,
    curriculumIds: normalizedCurriculumIds,
    isActive: true,
    createdAt: rawData.createdAt as UserProfile['createdAt'],
    updatedAt: rawData.updatedAt as UserProfile['updatedAt'],
    createdBy:
      typeof rawData.createdBy === 'string' ? rawData.createdBy : undefined,
    updatedBy:
      typeof rawData.updatedBy === 'string' ? rawData.updatedBy : undefined,
  };

  return {
    status: 'authorized',
    profile,
    scope,
  };
}

// ==================== URL & ROUTE GUARD UTILITIES ====================

const VALID_SECTIONS: readonly NavigationSectionId[] = [
  'university',
  'faculty',
  'curriculum',
  'comparison',
  'master-years',
  'master-faculties',
  'master-curricula',
  'master-instructors',
  'indicator-management',
  'target-management',
  'performance-recording',
  'excel-import',
  'evidence-management',
  'reports',
  'report-center',
  'data-management',
  'system-admin',
  'admin-roles',
  'admin-settings',
  'admin-audit',
  'admin-backup',
  'admin-health',
] as const;

export interface ParsedUrlRoute {
  section: NavigationSectionId | null;
  year: AcademicYearBE | null;
  facultyId: string | null;
  curriculumId: string | null;
  hasExplicitParams: boolean;
}

export function parseRouteFromUrl(search: string): ParsedUrlRoute {
  const params = new URLSearchParams(search);
  const rawSection = params.get('section');
  const rawYear = params.get('year');
  const rawFacultyId = params.get('facultyId');
  const rawCurriculumId = params.get('curriculumId');

  const section =
    rawSection && VALID_SECTIONS.includes(rawSection as NavigationSectionId)
      ? (rawSection as NavigationSectionId)
      : null;

  const parsedYearNum = rawYear ? Number(rawYear) : null;
  const year: AcademicYearBE | null =
    parsedYearNum === 2567 || parsedYearNum === 2568 || parsedYearNum === 2569
      ? parsedYearNum
      : null;

  const facultyId =
    rawFacultyId && isValidStableId(rawFacultyId) ? rawFacultyId : null;
  const curriculumId =
    rawCurriculumId && isValidStableId(rawCurriculumId) ? rawCurriculumId : null;

  return {
    section,
    year,
    facultyId,
    curriculumId,
    hasExplicitParams: Boolean(
      rawSection || rawFacultyId || rawCurriculumId
    ),
  };
}

export function validateRouteAgainstScope(
  parsed: ParsedUrlRoute,
  scope: ResolvedUserScope
): RouteDenyReason | null {
  if (parsed.section && !scope.allowedSections.includes(parsed.section)) {
    return {
      titleTh: 'ไม่มีสิทธิ์เข้าถึงหน้านี้',
      descriptionTh: `บทบาท "${ROLE_LABELS_TH[scope.role]}" ไม่มีสิทธิ์เข้าถึงส่วนที่ระบุใน URL กรุณาใช้งานเฉพาะเมนูที่ได้รับอนุญาต`,
      attemptedTarget: `section=${parsed.section}`,
    };
  }

  if (parsed.facultyId && parsed.facultyId !== 'ALL') {
    if (
      scope.role === 'curriculumExecutive' ||
      (!scope.canAccessAllFaculties &&
        !scope.allowedFacultyIds.includes(parsed.facultyId))
    ) {
      return {
        titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลคณะที่ระบุ',
        descriptionTh:
          'บัญชีของท่านไม่ได้รับมอบหมายให้เข้าถึงรหัสคณะที่ระบุใน URL ระบบปฏิเสธการเข้าถึงเพื่อคุ้มครองขอบเขตข้อมูล',
        attemptedTarget: `facultyId=${parsed.facultyId}`,
      };
    }
  }

  if (parsed.facultyId === 'ALL' && !scope.canAccessAllFaculties) {
    return {
      titleTh: 'ไม่มีสิทธิ์ดูข้อมูลระดับทุกคณะ',
      descriptionTh:
        'บทบาทของท่านสามารถดูข้อมูลได้เฉพาะขอบเขตที่ได้รับมอบหมายเท่านั้น',
      attemptedTarget: 'facultyId=ALL',
    };
  }

  if (
    parsed.curriculumId &&
    !scope.canAccessAllCurricula &&
    scope.role === 'curriculumExecutive' &&
    !scope.allowedCurriculumIds.includes(parsed.curriculumId)
  ) {
    return {
      titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลหลักสูตรที่ระบุ',
      descriptionTh:
        'บัญชีของท่านไม่ได้รับมอบหมายให้เข้าถึงรหัสหลักสูตรที่ระบุใน URL ระบบปฏิเสธการเข้าถึงตามนโยบาย RBAC',
      attemptedTarget: `curriculumId=${parsed.curriculumId}`,
    };
  }

  return null;
}

export function updateBrowserUrl(params: {
  section: NavigationSectionId;
  year: AcademicYearBE;
  facultyId?: string;
  curriculumId?: string;
}): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('section', params.section);
  url.searchParams.set('year', String(params.year));

  if (params.section === 'faculty' && params.facultyId) {
    url.searchParams.set('facultyId', params.facultyId);
    url.searchParams.delete('curriculumId');
  } else if (params.section === 'curriculum' && params.curriculumId) {
    url.searchParams.set('curriculumId', params.curriculumId);
    url.searchParams.delete('facultyId');
  } else {
    url.searchParams.delete('facultyId');
    url.searchParams.delete('curriculumId');
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, '', nextUrl);
  }
}
