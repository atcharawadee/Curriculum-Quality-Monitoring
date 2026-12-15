import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { auth, db } from './firebase';
import { formatThaiDateTime } from './masterDataService';
import type { UserProfile as AuthenticatedUser } from '../types/auth';

function requireDb(): Firestore {
  if (!db) {
    throw new Error('ระบบยังไม่ได้เชื่อมต่อ Cloud Firestore');
  }
  return db;
}
import type {
  AdminPermissionKey,
  BackupHistoryDoc,
  BackupSnapshotPayload,
  DataIntegrityFinding,
  DataIntegrityReport,
  PreClosureValidationSummary,
  RolePermissionDoc,
  StorageInventoryFileItem,
  SystemHealthSnapshot,
  SystemSettingsDoc,
  UnifiedAuditLogItem,
} from '../types/module8';

// ==================== CONSTANTS & DEFAULTS ====================

export const ALL_ADMIN_PERMISSIONS: Array<{
  key: AdminPermissionKey;
  labelTH: string;
  descriptionTH: string;
}> = [
  { key: 'View', labelTH: 'ดูข้อมูล (View)', descriptionTH: 'เข้าถึงแดชบอร์ดและตารางข้อมูลตามขอบเขตสิทธิ์' },
  { key: 'Create', labelTH: 'สร้างรายการ (Create)', descriptionTH: 'เพิ่มข้อมูลหลัก ตัวชี้วัด ผลดำเนินงาน หรือหลักฐาน' },
  { key: 'Edit', labelTH: 'แก้ไขข้อมูล (Edit)', descriptionTH: 'ปรับปรุงข้อมูลในปีการศึกษาที่เปิดใช้งาน' },
  { key: 'Delete', labelTH: 'ปิดใช้งาน/ลบเชิงตรรกะ (Deactivate)', descriptionTH: 'ปิดใช้งานรายการโดยไม่ลบข้อมูลประวัติ' },
  { key: 'Submit', labelTH: 'ส่งตรวจสอบ (Submit)', descriptionTH: 'ส่งผลดำเนินงานหรือเอกสารหลักฐานเพื่อรอตรวจสอบ' },
  { key: 'Verify', labelTH: 'ตรวจสอบยืนยัน (Verify)', descriptionTH: 'ตรวจรับรองความถูกต้องของเอกสารหลักฐานและข้อมูล' },
  { key: 'Return', labelTH: 'ส่งคืนแก้ไข (Return)', descriptionTH: 'ส่งคืนรายการพร้อมเหตุผลเพื่อให้แก้ไข' },
  { key: 'Approve', labelTH: 'อนุมัติขั้นสุดท้าย (Approve)', descriptionTH: 'อนุมัติสถานะข้อมูลและรับรองการปิดรอบรายงาน' },
  { key: 'Export', labelTH: 'ส่งออกรายงาน (Export)', descriptionTH: 'ส่งออกรายงาน Excel และ PDF ตามขอบเขตสิทธิ์' },
  { key: 'ManageUsers', labelTH: 'จัดการผู้ใช้งาน (Manage Users)', descriptionTH: 'เพิ่ม แก้ไข เปิด/ปิดสิทธิ์ผู้ใช้งานในระบบ' },
  { key: 'ManageConfiguration', labelTH: 'ตั้งค่าระบบ (Manage Config)', descriptionTH: 'แก้ไขตั้งค่าระบบ บทบาท และหมวดหมู่ข้อมูลหลัก' },
  { key: 'ManageAcademicYears', labelTH: 'บริหารปีการศึกษา (Academic Years)', descriptionTH: 'สร้าง ปิดปีการศึกษา และเปิดปีการศึกษาใหม่พร้อมเหตุผล' },
  { key: 'ViewAuditLogs', labelTH: 'ดูบันทึกตรวจสอบ (Audit Logs)', descriptionTH: 'ตรวจสอบประวัติการเปลี่ยนแปลงและส่งออก Audit Log' },
];

export const DEFAULT_SYSTEM_SETTINGS: Omit<
  SystemSettingsDoc,
  'updatedBy' | 'updatedByEmail' | 'updatedAt'
> = {
  settingId: 'default',
  systemName: 'Curriculum Quality Monitoring System',
  systemDescription:
    'ระบบติดตามและประเมินคุณภาพหลักสูตรระดับมหาวิทยาลัย คณะ และหลักสูตร',
  universityName: 'มหาวิทยาลัย (Curriculum Quality Monitoring)',
  universityNameEn: 'University Academic Quality Assurance',
  defaultLanguage: 'th',
  dateFormat: 'D MMM BBBB',
  academicYearFormat: 'BE_YYYY',
  timeZone: 'Asia/Bangkok',
  defaultReportFormat: 'EXCEL',
  defaultPageOrientation: 'landscape',
  reportHeaderText: 'รายงานติดตามคุณภาพการศึกษาภายใน (Internal Quality Monitoring)',
  reportFooterText: 'ข้อมูลอ้างอิงจากฐานข้อมูลจริงของระบบ Curriculum Quality Monitoring',
  universityLogoUrl: '',
  defaultReportingPeriod: 'ANNUAL',
  exportFileNamePattern: 'CQM_{REPORT}_{YEAR}_{DATE}',
  notifyOnSubmit: true,
  notifyOnVerify: true,
  notifyOnReturn: true,
  notifyOnYearClosure: true,
  notifyAdminAlerts: true,
  requireReasonOnReopen: true,
  requireDuplicateCheck: true,
};

export const DEFAULT_ROLE_PERMISSIONS: Array<
  Omit<RolePermissionDoc, 'updatedBy' | 'updatedByEmail' | 'updatedAt'>
> = [
  {
    roleId: 'admin',
    displayNameTH: 'ผู้ดูแลระบบ (System Administrator)',
    displayNameEN: 'System Administrator',
    description:
      'สิทธิ์บริหารจัดการครบทุกโมดูล ทั้งข้อมูลหลัก ตัวชี้วัด การบันทึกผล หลักฐาน รายงาน และการตั้งค่าระบบ',
    scopeType: 'ALL',
    permissions: [
      'View',
      'Create',
      'Edit',
      'Delete',
      'Submit',
      'Verify',
      'Return',
      'Approve',
      'Export',
      'ManageUsers',
      'ManageConfiguration',
      'ManageAcademicYears',
      'ViewAuditLogs',
    ],
    isActive: true,
  },
  {
    roleId: 'universityExecutive',
    displayNameTH: 'ผู้บริหารระดับมหาวิทยาลัย (University Executive)',
    displayNameEN: 'University Executive',
    description:
      'เข้าถึงแดชบอร์ด วิเคราะห์เปรียบเทียบ และส่งออกรายงานระดับมหาวิทยาลัย คณะ และหลักสูตร (อ่านอย่างเดียว)',
    scopeType: 'UNIVERSITY',
    permissions: ['View', 'Export'],
    isActive: true,
  },
  {
    roleId: 'facultyExecutive',
    displayNameTH: 'ผู้บริหารระดับคณะ (Faculty Executive)',
    displayNameEN: 'Faculty Executive',
    description:
      'เข้าถึงข้อมูล วิเคราะห์ และส่งออกรายงานเฉพาะคณะที่ได้รับมอบหมายและหลักสูตรในสังกัดเท่านั้น',
    scopeType: 'FACULTY',
    permissions: ['View', 'Export'],
    isActive: true,
  },
  {
    roleId: 'curriculumExecutive',
    displayNameTH: 'ผู้บริหารระดับหลักสูตร (Curriculum Executive)',
    displayNameEN: 'Curriculum Executive',
    description:
      'เข้าถึงข้อมูลและส่งออกรายงานเฉพาะหลักสูตรที่ได้รับมอบหมายเท่านั้น',
    scopeType: 'CURRICULUM',
    permissions: ['View', 'Export'],
    isActive: true,
  },
];

// ==================== CRYPTO / AUDIT HELPERS ====================

async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function getBearerToken(): Promise<string> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('กรุณาเข้าสู่ระบบใหม่ก่อนดำเนินการ (ไม่พบเซสชัน Firebase Auth)');
  }
  return currentUser.getIdToken();
}

async function writeAdminAuditLog(params: {
  actor: AuthenticatedUser;
  action:
    | 'SETTINGS_UPDATED'
    | 'ROLE_PERMISSION_UPDATED'
    | 'BACKUP_CREATED'
    | 'RESTORE_EXECUTED'
    | 'INTEGRITY_CHECK_RUN'
    | 'USER_ROLE_ASSIGNED';
  entityType: string;
  entityId: string;
  summary: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
}): Promise<void> {
  const logId = `AUD_M8_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const payload: Record<string, unknown> = {
    action: params.action,
    actorUid: params.actor.uid,
    actorEmail: params.actor.email,
    entityType: params.entityType.slice(0, 60),
    entityId: params.entityId.slice(0, 120),
    summary: params.summary.slice(0, 295),
    createdAt: serverTimestamp(),
  };
  if (params.oldValue) payload.oldValue = params.oldValue.slice(0, 1950);
  if (params.newValue) payload.newValue = params.newValue.slice(0, 1950);
  if (params.reason) payload.reason = params.reason.slice(0, 490);
  await setDoc(doc(requireDb(), 'auditLogs', logId), payload);
}

// ==================== SYSTEM SETTINGS ====================

export async function getSystemSettings(): Promise<SystemSettingsDoc> {
  const snap = await getDoc(doc(requireDb(), 'systemSettings', 'default'));
  if (!snap.exists()) {
    return {
      ...DEFAULT_SYSTEM_SETTINGS,
      updatedBy: 'system',
      updatedByEmail: 'system@local',
      updatedAt: null,
    };
  }
  const data = snap.data() as Partial<SystemSettingsDoc>;
  return {
    ...DEFAULT_SYSTEM_SETTINGS,
    ...data,
    settingId: 'default',
    updatedBy: data.updatedBy ?? 'system',
    updatedByEmail: data.updatedByEmail ?? 'system@local',
    updatedAt: data.updatedAt ?? null,
  };
}

export async function saveSystemSettings(
  actor: AuthenticatedUser,
  next: Omit<SystemSettingsDoc, 'settingId' | 'updatedBy' | 'updatedByEmail' | 'updatedAt'>
): Promise<void> {
  if (actor.role !== 'admin') {
    throw new Error('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถบันทึกการตั้งค่าระบบได้');
  }
  const rawLogoUrl = next.universityLogoUrl.trim();
  if (
    rawLogoUrl &&
    !/^(https?:\/\/|\/)/i.test(rawLogoUrl)
  ) {
    throw new Error(
      'ลิงก์โลโก้มหาวิทยาลัยต้องขึ้นต้นด้วย https://, http:// หรือ / เท่านั้น'
    );
  }
  const existing = await getSystemSettings();
  const payload = {
    settingId: 'default',
    systemName: next.systemName.trim() || DEFAULT_SYSTEM_SETTINGS.systemName,
    systemDescription: next.systemDescription.trim(),
    universityName: next.universityName.trim() || DEFAULT_SYSTEM_SETTINGS.universityName,
    universityNameEn: next.universityNameEn.trim(),
    defaultLanguage: next.defaultLanguage,
    dateFormat: next.dateFormat,
    academicYearFormat: 'BE_YYYY' as const,
    timeZone: next.timeZone.trim() || 'Asia/Bangkok',
    defaultReportFormat: next.defaultReportFormat,
    defaultPageOrientation: next.defaultPageOrientation,
    reportHeaderText: next.reportHeaderText.trim(),
    reportFooterText: next.reportFooterText.trim(),
    universityLogoUrl: rawLogoUrl.slice(0, 500),
    defaultReportingPeriod: next.defaultReportingPeriod.trim(),
    exportFileNamePattern:
      next.exportFileNamePattern.trim() || DEFAULT_SYSTEM_SETTINGS.exportFileNamePattern,
    notifyOnSubmit: Boolean(next.notifyOnSubmit),
    notifyOnVerify: Boolean(next.notifyOnVerify),
    notifyOnReturn: Boolean(next.notifyOnReturn),
    notifyOnYearClosure: Boolean(next.notifyOnYearClosure),
    notifyAdminAlerts: Boolean(next.notifyAdminAlerts),
    requireReasonOnReopen: Boolean(next.requireReasonOnReopen),
    requireDuplicateCheck: Boolean(next.requireDuplicateCheck),
    updatedBy: actor.uid,
    updatedByEmail: actor.email,
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(requireDb(), 'systemSettings', 'default'), payload);
  await writeAdminAuditLog({
    actor,
    action: 'SETTINGS_UPDATED',
    entityType: 'systemSettings',
    entityId: 'default',
    summary: `อัปเดตการตั้งค่าระบบ (${payload.universityName})`,
    oldValue: JSON.stringify({
      universityName: existing.universityName,
      defaultReportFormat: existing.defaultReportFormat,
      defaultPageOrientation: existing.defaultPageOrientation,
    }),
    newValue: JSON.stringify({
      universityName: payload.universityName,
      defaultReportFormat: payload.defaultReportFormat,
      defaultPageOrientation: payload.defaultPageOrientation,
    }),
  });
}

// ==================== ROLE & PERMISSION MATRIX ====================

export async function listRolePermissions(): Promise<RolePermissionDoc[]> {
  const snap = await getDocs(collection(requireDb(), 'rolePermissions'));
  const storedMap = new Map<string, RolePermissionDoc>();
  for (const d of snap.docs) {
    storedMap.set(d.id, d.data() as RolePermissionDoc);
  }
  return DEFAULT_ROLE_PERMISSIONS.map((def) => {
    const existing = storedMap.get(def.roleId);
    if (existing) return existing;
    return {
      ...def,
      updatedBy: 'default',
      updatedByEmail: 'system@local',
      updatedAt: null,
    };
  });
}

export async function saveRolePermission(
  actor: AuthenticatedUser,
  roleDoc: Omit<RolePermissionDoc, 'updatedBy' | 'updatedByEmail' | 'updatedAt'>
): Promise<void> {
  if (actor.role !== 'admin') {
    throw new Error('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่แก้ไขสิทธิ์บทบาทได้');
  }
  const existingSnap = await getDoc(doc(requireDb(), 'rolePermissions', roleDoc.roleId));
  const prevPerms = existingSnap.exists()
    ? (existingSnap.data().permissions as string[]) ?? []
    : [];

  // Admin role must always retain View, ManageUsers, ManageConfiguration, ViewAuditLogs
  const normalizedPerms =
    roleDoc.roleId === 'admin'
      ? Array.from(
          new Set<AdminPermissionKey>([
            ...roleDoc.permissions,
            'View',
            'ManageUsers',
            'ManageConfiguration',
            'ManageAcademicYears',
            'ViewAuditLogs',
          ])
        )
      : Array.from(new Set(roleDoc.permissions));

  await setDoc(doc(requireDb(), 'rolePermissions', roleDoc.roleId), {
    roleId: roleDoc.roleId,
    displayNameTH: roleDoc.displayNameTH.trim(),
    displayNameEN: roleDoc.displayNameEN.trim(),
    description: roleDoc.description.trim(),
    scopeType: roleDoc.scopeType,
    permissions: normalizedPerms,
    isActive: roleDoc.roleId === 'admin' ? true : Boolean(roleDoc.isActive),
    updatedBy: actor.uid,
    updatedByEmail: actor.email,
    updatedAt: serverTimestamp(),
  });

  await writeAdminAuditLog({
    actor,
    action: 'ROLE_PERMISSION_UPDATED',
    entityType: 'rolePermissions',
    entityId: roleDoc.roleId,
    summary: `อัปเดตสิทธิ์บทบาท ${roleDoc.displayNameTH} (${normalizedPerms.length} สิทธิ์)`,
    oldValue: JSON.stringify(prevPerms),
    newValue: JSON.stringify(normalizedPerms),
  });
}

// ==================== UNIFIED AUDIT LOGS (MODULES 2–8) ====================

export interface UnifiedAuditLogFilter {
  module?:
    | 'ALL'
    | 'auditLogs'
    | 'indicator_change_logs'
    | 'performance_change_logs'
    | 'evidence_change_logs';
  search?: string;
  academicYearId?: string;
  fromDate?: string;
  toDate?: string;
}

export async function listUnifiedAuditLogs(
  filters: UnifiedAuditLogFilter = {}
): Promise<UnifiedAuditLogItem[]> {
  const targets =
    !filters.module || filters.module === 'ALL'
      ? ([
          'auditLogs',
          'indicator_change_logs',
          'performance_change_logs',
          'evidence_change_logs',
        ] as const)
      : ([filters.module] as const);

  const results = await Promise.all(
    targets.map(async (colName) => {
      try {
        const snap = await getDocs(collection(requireDb(), colName));
        return snap.docs.map((d): UnifiedAuditLogItem => {
          const data = d.data() as Record<string, unknown>;
          const ts = (data.createdAt ?? data.changedAt ?? data.timestamp) as
            | { toMillis?: () => number }
            | undefined;
          const tsMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;

          if (colName === 'auditLogs') {
            return {
              id: d.id,
              sourceCollection: colName,
              moduleLabel: 'RBAC / ข้อมูลหลัก / ระบบ',
              action: String(data.action ?? ''),
              actorUid: String(data.actorUid ?? ''),
              actorEmail: String(data.actorEmail ?? ''),
              entityType: String(data.entityType ?? 'system'),
              entityId: String(data.entityId ?? data.targetUid ?? ''),
              academicYearId: String(data.academicYearId ?? ''),
              summary: String(data.summary ?? ''),
              oldValue: String(data.oldValue ?? ''),
              newValue: String(data.newValue ?? ''),
              reason: String(data.reason ?? ''),
              timestampMs: tsMs,
              timestampDisplay: formatThaiDateTime(data.createdAt as never),
            };
          }

          if (colName === 'indicator_change_logs') {
            const m4Ts = (data.createdAt ?? data.changedAt) as never;
            return {
              id: d.id,
              sourceCollection: colName,
              moduleLabel: 'ตัวชี้วัดและค่าเป้าหมาย (M4)',
              action: String(data.action ?? ''),
              actorUid: String(data.actorUid ?? data.changedBy ?? ''),
              actorEmail: String(
                data.actorEmail ?? data.changedByEmail ?? data.actorUid ?? data.changedBy ?? ''
              ),
              entityType: String(data.entityType ?? 'indicator'),
              entityId: String(data.entityId ?? data.indicatorId ?? data.targetId ?? d.id),
              academicYearId: String(data.academicYearId ?? ''),
              summary: String(data.summary ?? data.action ?? ''),
              oldValue: String(data.oldValue ?? ''),
              newValue: String(data.newValue ?? ''),
              reason: String(data.reason ?? ''),
              timestampMs: tsMs,
              timestampDisplay: formatThaiDateTime(m4Ts),
            };
          }

          if (colName === 'performance_change_logs') {
            const recId = String(data.recordId ?? d.id);
            const act = String(data.action ?? '');
            return {
              id: d.id,
              sourceCollection: colName,
              moduleLabel: 'ผลการดำเนินงาน (M5)',
              action: act,
              actorUid: String(data.changedBy ?? ''),
              actorEmail: String(data.changedByEmail ?? data.changedBy ?? ''),
              entityType: 'performance_record',
              entityId: recId,
              academicYearId: String(data.academicYearId ?? ''),
              summary: String(
                data.summary ?? `${act} · ${recId}${data.source ? ` (${String(data.source)})` : ''}`
              ),
              oldValue: String(data.previousValue ?? data.oldValue ?? ''),
              newValue: String(data.newValue ?? ''),
              reason: String(data.reason ?? ''),
              timestampMs: tsMs,
              timestampDisplay: formatThaiDateTime(
                (data.changedAt ?? data.createdAt) as never
              ),
            };
          }

          const evId = String(data.evidenceId ?? data.entityId ?? d.id);
          const evAction = String(data.action ?? '');
          return {
            id: d.id,
            sourceCollection: 'evidence_change_logs',
            moduleLabel: 'เอกสารหลักฐาน (M6)',
            action: evAction,
            actorUid: String(data.changedBy ?? data.actorUid ?? ''),
            actorEmail: String(
              data.changedByEmail ?? data.actorEmail ?? data.changedBy ?? ''
            ),
            entityType: String(data.entityType ?? 'evidence_document'),
            entityId: evId,
            academicYearId: String(data.academicYearId ?? ''),
            summary: String(
              data.summary ?? `${evAction} · ${evId}${data.reason ? ` — ${String(data.reason)}` : ''}`
            ),
            oldValue: String(data.previousData ?? data.oldValue ?? ''),
            newValue: String(data.newData ?? data.newValue ?? ''),
            reason: String(data.reason ?? ''),
            timestampMs: tsMs,
            timestampDisplay: formatThaiDateTime(
              (data.changedAt ?? data.createdAt) as never
            ),
          };
        });
      } catch {
        return [] as UnifiedAuditLogItem[];
      }
    })
  );

  const searchLower = (filters.search ?? '').trim().toLowerCase();
  const fromMs = filters.fromDate
    ? new Date(`${filters.fromDate}T00:00:00`).getTime()
    : null;
  const toMs = filters.toDate
    ? new Date(`${filters.toDate}T23:59:59`).getTime()
    : null;

  return results
    .flat()
    .filter((item) => {
      if (
        filters.academicYearId &&
        filters.academicYearId !== 'ALL' &&
        item.academicYearId !== filters.academicYearId
      ) {
        return false;
      }
      if (fromMs && item.timestampMs > 0 && item.timestampMs < fromMs) {
        return false;
      }
      if (toMs && item.timestampMs > 0 && item.timestampMs > toMs) {
        return false;
      }
      if (searchLower) {
        const hay = `${item.action} ${item.actorEmail} ${item.entityId} ${item.entityType} ${item.summary} ${item.reason}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    })
    .sort((a, b) => b.timestampMs - a.timestampMs);
}

export function exportUnifiedAuditLogsToExcel(items: UnifiedAuditLogItem[]): string {
  const wb = XLSX.utils.book_new();
  const rows = items.map((i) => ({
    'วัน-เวลา': i.timestampDisplay,
    โมดูล: i.moduleLabel,
    การกระทำ: i.action,
    ผู้ดำเนินการ: i.actorEmail,
    รหัสผู้ใช้: i.actorUid,
    ประเภทข้อมูล: i.entityType,
    รหัสรายการ: i.entityId,
    ปีการศึกษา: i.academicYearId,
    สรุปรายการ: i.summary,
    ค่าเดิม: i.oldValue,
    ค่าใหม่: i.newValue,
    เหตุผล: i.reason,
  }));
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ หมายเหตุ: 'ไม่พบประวัติตามตัวกรองที่เลือก' }]
  );
  ws['!cols'] = [
    { wch: 20 },
    { wch: 24 },
    { wch: 24 },
    { wch: 28 },
    { wch: 22 },
    { wch: 18 },
    { wch: 24 },
    { wch: 12 },
    { wch: 42 },
    { wch: 28 },
    { wch: 28 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Audit Logs');
  const fileName = `CQM_AuditLogs_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName, { bookType: 'xlsx', compression: true });
  return fileName;
}

// ==================== PRE-CLOSURE VALIDATION & MASTER DATA HUB ====================

export async function getPreClosureValidationSummary(
  academicYearId: string
): Promise<PreClosureValidationSummary> {
  const [perfSnap, evSnap] = await Promise.all([
    getDocs(
      query(
        collection(requireDb(), 'performance_records'),
        where('academicYearId', '==', academicYearId)
      )
    ),
    getDocs(
      query(
        collection(requireDb(), 'evidence_documents'),
        where('academicYearId', '==', academicYearId)
      )
    ),
  ]);

  let draftPerf = 0;
  let pendingPerf = 0;
  let returnedPerf = 0;
  let submittedPerf = 0;
  for (const d of perfSnap.docs) {
    const status = String(d.data().recordStatus ?? '');
    if (status === 'Draft') draftPerf += 1;
    else if (status === 'PendingReview') pendingPerf += 1;
    else if (status === 'Returned') returnedPerf += 1;
    else if (status === 'Submitted') submittedPerf += 1;
  }

  let pendingVerEv = 0;
  let returnedEv = 0;
  let draftEv = 0;
  let verifiedEv = 0;
  let activeEvTotal = 0;
  for (const d of evSnap.docs) {
    const status = String(d.data().status ?? '');
    if (status === 'Inactive') continue;
    activeEvTotal += 1;
    if (status === 'Submitted') pendingVerEv += 1;
    else if (status === 'Returned') returnedEv += 1;
    else if (status === 'Draft') draftEv += 1;
    else if (status === 'Verified' || status === 'Archived') verifiedEv += 1;
  }

  const isReadyToClose =
    draftPerf === 0 &&
    pendingPerf === 0 &&
    returnedPerf === 0 &&
    pendingVerEv === 0 &&
    returnedEv === 0 &&
    draftEv === 0;

  return {
    academicYearId,
    totalPerformanceRecords: perfSnap.size,
    draftPerformanceCount: draftPerf,
    pendingReviewPerformanceCount: pendingPerf,
    returnedPerformanceCount: returnedPerf,
    submittedPerformanceCount: submittedPerf,
    totalEvidenceDocs: activeEvTotal,
    pendingVerificationEvidenceCount: pendingVerEv,
    returnedEvidenceCount: returnedEv,
    draftEvidenceCount: draftEv,
    verifiedEvidenceCount: verifiedEv,
    isReadyToClose,
  };
}

export async function getMasterDataHubCounts(): Promise<Record<string, number>> {
  const cols = [
    'academicYears',
    'faculties',
    'curricula',
    'instructors',
    'indicators',
    'indicator_categories',
    'indicator_units',
    'evidence_categories',
    'publication_categories',
    'performance_reporting_periods',
  ];
  const entries = await Promise.all(
    cols.map(async (c) => {
      try {
        const snap = await getDocs(collection(requireDb(), c));
        return [c, snap.size] as const;
      } catch {
        return [c, 0] as const;
      }
    })
  );
  return Object.fromEntries(entries);
}

// ==================== DATA INTEGRITY CHECKER ====================

export async function runDataIntegrityCheck(
  actor: AuthenticatedUser
): Promise<DataIntegrityReport> {
  const [
    yearsSnap,
    usersSnap,
    indicatorsSnap,
    targetsSnap,
    perfSnap,
    evDocsSnap,
    evPerfLinksSnap,
    pubsSnap,
  ] = await Promise.all([
    getDocs(collection(requireDb(), 'academicYears')),
    getDocs(collection(requireDb(), 'users')),
    getDocs(collection(requireDb(), 'indicators')),
    getDocs(collection(requireDb(), 'indicator_targets')),
    getDocs(collection(requireDb(), 'performance_records')),
    getDocs(collection(requireDb(), 'evidence_documents')),
    getDocs(collection(requireDb(), 'evidence_performance_links')),
    getDocs(collection(requireDb(), 'academic_publications')),
  ]);

  const findings: DataIntegrityFinding[] = [];
  const yearMap = new Map(yearsSnap.docs.map((d) => [d.id, d.data()]));
  const evDocMap = new Map(evDocsSnap.docs.map((d) => [d.id, d.data()]));
  const perfIdSet = new Set(perfSnap.docs.map((d) => d.id));

  // Check 1: Orphaned performance records referencing non-existent academicYearId + reopened modifications
  for (const d of perfSnap.docs) {
    const data = d.data();
    const yId = String(data.academicYearId ?? '');
    const yDoc = yearMap.get(yId);
    if (!yDoc) {
      findings.push({
        id: `ORPHAN_PERF_YEAR_${d.id}`,
        severity: 'HIGH',
        category: 'Orphaned Reference',
        titleTH: 'บันทึกผลดำเนินงานอ้างอิงปีการศึกษาที่ไม่พบในระบบ',
        detailTH: `รายการ ${d.id} อ้างอิงปีการศึกษา "${yId}" ซึ่งไม่มีใน academicYears`,
        recordId: d.id,
        academicYearId: yId,
      });
    } else if (yDoc.reopenedAt && data.updatedAt) {
      const reopenedMs =
        typeof yDoc.reopenedAt.toMillis === 'function'
          ? yDoc.reopenedAt.toMillis()
          : 0;
      const updatedMs =
        typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0;
      if (reopenedMs > 0 && updatedMs > reopenedMs) {
        findings.push({
          id: `REOPEN_MOD_${d.id}`,
          severity: 'INFO',
          category: 'Reopened Year Edit',
          titleTH: 'บันทึกผลดำเนินงานที่แก้ไขหลังการเปิดปีการศึกษาใหม่ (Reopened)',
          detailTH: `รายการ ${d.id} ในปี พ.ศ. ${yId} มีการปรับปรุงหลังเปิดปีการศึกษาใหม่`,
          recordId: d.id,
          academicYearId: yId,
        });
      }
    }
  }

  // Check 2: Orphaned evidence-performance links
  for (const d of evPerfLinksSnap.docs) {
    const data = d.data();
    if (data.status !== 'active') continue;
    const evId = String(data.evidenceId ?? '');
    const recId = String(data.recordId ?? data.performanceRecordId ?? '');
    if (!evDocMap.has(evId)) {
      findings.push({
        id: `ORPHAN_EV_LINK_${d.id}`,
        severity: 'HIGH',
        category: 'Orphaned Evidence Link',
        titleTH: 'การเชื่อมโยงหลักฐานอ้างอิงเอกสารที่ไม่มีอยู่จริง',
        detailTH: `ลิงก์ ${d.id} อ้างอิง evidenceId "${evId}" ที่ไม่พบใน evidence_documents`,
        recordId: d.id,
        academicYearId: String(data.academicYearId ?? ''),
      });
    } else if (!perfIdSet.has(recId)) {
      findings.push({
        id: `ORPHAN_PERF_LINK_${d.id}`,
        severity: 'MEDIUM',
        category: 'Orphaned Performance Link',
        titleTH: 'การเชื่อมโยงหลักฐานอ้างอิงบันทึกผลดำเนินงานที่ไม่มีอยู่จริง',
        detailTH: `ลิงก์ ${d.id} อ้างอิง recordId "${recId}" ที่ไม่พบใน performance_records`,
        recordId: d.id,
        academicYearId: String(data.academicYearId ?? ''),
      });
    }
  }

  // Check 3: Duplicate publication canonical keys or DOIs
  const canonicalSeen = new Map<string, string>();
  for (const d of pubsSnap.docs) {
    const data = d.data();
    if (data.status !== 'active') continue;
    const cKey = String(data.canonicalKey ?? '').trim().toLowerCase();
    if (cKey && canonicalSeen.has(cKey)) {
      findings.push({
        id: `DUP_PUB_${d.id}`,
        severity: 'MEDIUM',
        category: 'Duplicate Publication',
        titleTH: 'พบผลงานตีพิมพ์ที่มีรหัสตรวจสอบความซ้ำ (canonicalKey) ตรงกัน',
        detailTH: `ผลงาน ${d.id} ซ้ำกับ ${canonicalSeen.get(cKey)} ("${String(data.title ?? '')}")`,
        recordId: d.id,
        academicYearId: String(data.academicYearId ?? ''),
      });
    } else if (cKey) {
      canonicalSeen.set(cKey, d.id);
    }
  }

  // Check 4: Active users with missing scope assignments or duplicate emails
  const emailSeen = new Map<string, string>();
  for (const d of usersSnap.docs) {
    const data = d.data();
    const email = String(data.email ?? '').trim().toLowerCase();
    if (email && emailSeen.has(email)) {
      findings.push({
        id: `DUP_USER_EMAIL_${d.id}`,
        severity: 'HIGH',
        category: 'Duplicate User Account',
        titleTH: 'พบบัญชีผู้ใช้งานใช้อีเมลซ้ำกัน',
        detailTH: `อีเมล "${email}" ปรากฏในเอกสารผู้ใช้ ${emailSeen.get(email)} และ ${d.id}`,
        recordId: d.id,
        academicYearId: '',
      });
    } else if (email) {
      emailSeen.set(email, d.id);
    }
    if (data.isActive) {
      const role = String(data.role ?? '');
      const facs = Array.isArray(data.facultyIds) ? data.facultyIds : [];
      const curs = Array.isArray(data.curriculumIds) ? data.curriculumIds : [];
      if (role === 'facultyExecutive' && facs.length === 0) {
        findings.push({
          id: `EMPTY_FAC_SCOPE_${d.id}`,
          severity: 'MEDIUM',
          category: 'RBAC Scope Gap',
          titleTH: 'ผู้บริหารระดับคณะยังไม่ได้กำหนดคณะที่รับผิดชอบ',
          detailTH: `บัญชี ${email} (${d.id}) มีบทบาท facultyExecutive แต่ facultyIds ว่างเปล่า`,
          recordId: d.id,
          academicYearId: '',
        });
      }
      if (role === 'curriculumExecutive' && curs.length === 0) {
        findings.push({
          id: `EMPTY_CUR_SCOPE_${d.id}`,
          severity: 'MEDIUM',
          category: 'RBAC Scope Gap',
          titleTH: 'ผู้บริหารระดับหลักสูตรยังไม่ได้กำหนดหลักสูตรที่รับผิดชอบ',
          detailTH: `บัญชี ${email} (${d.id}) มีบทบาท curriculumExecutive แต่ curriculumIds ว่างเปล่า`,
          recordId: d.id,
          academicYearId: '',
        });
      }
    }
  }

  // Check 5: Active indicators without any target in latest open year
  const latestOpenYear = yearsSnap.docs
    .map((d) => d.data())
    .filter((y) => y.status === 'Open' || y.status === 'Reopened')
    .sort((a, b) => Number(b.year ?? 0) - Number(a.year ?? 0))[0];

  if (latestOpenYear) {
    const openYearId = String(latestOpenYear.academicYearId ?? '');
    const targetIndIds = new Set(
      targetsSnap.docs
        .map((d) => d.data())
        .filter((t) => t.academicYearId === openYearId && t.status === 'active')
        .map((t) => String(t.indicatorId ?? ''))
    );
    for (const d of indicatorsSnap.docs) {
      const ind = d.data();
      if (ind.status !== 'active') continue;
      if (!targetIndIds.has(d.id)) {
        findings.push({
          id: `MISSING_TARGET_${d.id}`,
          severity: 'INFO',
          category: 'Missing Target',
          titleTH: `ตัวชี้วัดยังไม่มีค่าเป้าหมายในปีการศึกษา พ.ศ. ${openYearId}`,
          detailTH: `${String(ind.indicatorCode ?? d.id)} · ${String(ind.indicatorName ?? '')}`,
          recordId: d.id,
          academicYearId: openYearId,
        });
      }
    }
  }

  const report: DataIntegrityReport = {
    checkedAtIso: new Date().toISOString(),
    totalChecksRun: 5,
    highCount: findings.filter((f) => f.severity === 'HIGH').length,
    mediumCount: findings.filter((f) => f.severity === 'MEDIUM').length,
    infoCount: findings.filter((f) => f.severity === 'INFO').length,
    findings,
  };

  await writeAdminAuditLog({
    actor,
    action: 'INTEGRITY_CHECK_RUN',
    entityType: 'system',
    entityId: 'integrity_check',
    summary: `ตรวจสอบความสมบูรณ์ของข้อมูล (HIGH: ${report.highCount}, MEDIUM: ${report.mediumCount}, INFO: ${report.infoCount})`,
  }).catch(() => undefined);

  return report;
}

// ==================== REAL BACKUP SNAPSHOT & CONTROLLED RESTORE ====================

const BACKUP_COLLECTIONS = [
  'systemSettings',
  'rolePermissions',
  'academicYears',
  'faculties',
  'facultyYearRecords',
  'curricula',
  'curriculumYearRecords',
  'instructors',
  'instructorYearRecords',
  'instructorAssignments',
  'indicators',
  'indicator_categories',
  'indicator_units',
  'indicator_targets',
  'indicator_evaluation_rules',
  'performance_records',
  'performance_reporting_periods',
  'evidence_categories',
  'evidence_documents',
  'evidence_versions',
  'evidence_indicator_links',
  'evidence_performance_links',
  'evidence_system_config',
  'evidence_indicator_requirements',
  'publication_categories',
  'academic_publications',
  'users',
] as const;

const RESTORABLE_SAFE_COLLECTIONS = new Set<string>([
  'systemSettings',
  'rolePermissions',
  'indicator_categories',
  'indicator_units',
  'evidence_categories',
  'publication_categories',
]);

export async function listBackupHistory(): Promise<BackupHistoryDoc[]> {
  const snap = await getDocs(collection(requireDb(), 'backupHistory'));
  return snap.docs
    .map((d) => d.data() as BackupHistoryDoc)
    .sort((a, b) => {
      const aMs = a.performedAt ? a.performedAt.toMillis() : 0;
      const bMs = b.performedAt ? b.performedAt.toMillis() : 0;
      return bMs - aMs;
    });
}

export async function createRealBackupSnapshot(
  actor: AuthenticatedUser
): Promise<{
  backupId: string;
  fileName: string;
  totalDocuments: number;
  evidenceFilesVerified: number;
  evidenceMissingCount: number;
  checksum: string;
}> {
  if (actor.role !== 'admin') {
    throw new Error('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถสำรองข้อมูลได้');
  }

  const token = await getBearerToken();

  // 1. Fetch live Firestore collections
  const collectionsData: Record<
    string,
    Array<{ id: string; data: Record<string, unknown> }>
  > = {};
  let totalDocuments = 0;

  for (const colName of BACKUP_COLLECTIONS) {
    const snap = await getDocs(collection(requireDb(), colName));
    collectionsData[colName] = snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));
    totalDocuments += snap.size;
  }

  // 2. Fetch real evidence storage file inventory from server.ts
  let diskFiles: StorageInventoryFileItem[] = [];
  let storageApiAvailable = false;
  try {
    const resp = await fetch('/api/admin/storage-inventory', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const json = (await resp.json()) as { files?: StorageInventoryFileItem[] };
      diskFiles = Array.isArray(json.files) ? json.files : [];
      storageApiAvailable = true;
    }
  } catch {
    storageApiAvailable = false;
  }

  const diskPathSet = new Set(diskFiles.map((f) => f.relativePath));
  const evidenceVersions = collectionsData['evidence_versions'] ?? [];
  const missingStoragePaths: string[] = [];
  let evidenceFilesVerified = 0;

  if (storageApiAvailable) {
    for (const v of evidenceVersions) {
      const sp = String(v.data.storagePath ?? '');
      if (!sp) continue;
      if (diskPathSet.has(sp)) {
        evidenceFilesVerified += 1;
      } else {
        missingStoragePaths.push(sp);
      }
    }
  }

  const bodyWithoutChecksum = {
    schemaVersion: '1.0' as const,
    exportedAt: new Date().toISOString(),
    exportedByEmail: actor.email,
    exportedByUid: actor.uid,
    collections: collectionsData,
    evidenceInventory: {
      verifiedCount: evidenceFilesVerified,
      missingFromDiskCount: missingStoragePaths.length,
      missingStoragePaths,
      files: diskFiles,
    },
  };

  const checksum = await computeSha256Hex(JSON.stringify(bodyWithoutChecksum));
  const fullPayload: BackupSnapshotPayload = {
    ...bodyWithoutChecksum,
    snapshotChecksum: checksum,
  };

  // 3. Trigger real browser file download of verified backup bundle
  const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `CQM_Backup_${dateStamp}.json`;
  const jsonBlob = new Blob([JSON.stringify(fullPayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(jsonBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  // 4. Record verified backupHistory ONLY after export & checksum succeed
  const backupId = `BKP_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const status =
    !storageApiAvailable || missingStoragePaths.length > 0
      ? 'COMPLETED_WITH_WARNINGS'
      : 'COMPLETED';
  const notes = !storageApiAvailable
    ? 'สำรองข้อมูล Firestore สำเร็จ แต่ไม่สามารถเชื่อมต่อ API ตรวจสอบไฟล์หลักฐานบนดิสก์ได้'
    : missingStoragePaths.length > 0
      ? `สำรองข้อมูลสำเร็จ แต่พบไฟล์หลักฐานไม่ตรงกับดิสก์ ${missingStoragePaths.length} ไฟล์`
      : `สำรองข้อมูลครบ ${BACKUP_COLLECTIONS.length} คอลเลกชัน และตรวจสอบไฟล์หลักฐาน ${evidenceFilesVerified} ไฟล์ครบถ้วน`;

  await setDoc(doc(requireDb(), 'backupHistory', backupId), {
    backupId,
    operationType: 'BACKUP',
    scopeSummary: `${BACKUP_COLLECTIONS.length} Firestore collections + Evidence storage inventory`,
    collectionsIncluded: [...BACKUP_COLLECTIONS],
    totalDocuments,
    evidenceFilesVerified,
    evidenceMissingCount: missingStoragePaths.length,
    snapshotChecksum: checksum,
    fileName,
    status,
    notes,
    performedByUid: actor.uid,
    performedByEmail: actor.email,
    performedAt: serverTimestamp(),
  });

  await writeAdminAuditLog({
    actor,
    action: 'BACKUP_CREATED',
    entityType: 'backupHistory',
    entityId: backupId,
    summary: `สร้างไฟล์สำรองข้อมูลจริง ${fileName} (${totalDocuments} เอกสาร, checksum ${checksum.slice(0, 12)})`,
  });

  return {
    backupId,
    fileName,
    totalDocuments,
    evidenceFilesVerified,
    evidenceMissingCount: missingStoragePaths.length,
    checksum,
  };
}

export async function validateRestoreSnapshot(jsonText: string): Promise<{
  valid: boolean;
  checksumMatched: boolean;
  payload: BackupSnapshotPayload | null;
  restorableDocsCount: number;
  skippedCollections: string[];
  errorMessage?: string;
}> {
  try {
    const parsed = JSON.parse(jsonText) as BackupSnapshotPayload;
    if (
      !parsed ||
      parsed.schemaVersion !== '1.0' ||
      typeof parsed.snapshotChecksum !== 'string' ||
      !parsed.collections ||
      typeof parsed.collections !== 'object'
    ) {
      return {
        valid: false,
        checksumMatched: false,
        payload: null,
        restorableDocsCount: 0,
        skippedCollections: [],
        errorMessage: 'โครงสร้างไฟล์สำรองไม่ถูกต้อง (ต้องเป็น CQM Backup schemaVersion 1.0)',
      };
    }

    const { snapshotChecksum, ...bodyWithoutChecksum } = parsed;
    const recomputed = await computeSha256Hex(JSON.stringify(bodyWithoutChecksum));
    const checksumMatched = recomputed === snapshotChecksum;

    let restorableDocsCount = 0;
    const skippedCollections: string[] = [];
    for (const [colName, docs] of Object.entries(parsed.collections)) {
      if (!Array.isArray(docs)) continue;
      if (RESTORABLE_SAFE_COLLECTIONS.has(colName)) {
        restorableDocsCount += docs.length;
      } else {
        skippedCollections.push(colName);
      }
    }

    return {
      valid: checksumMatched,
      checksumMatched,
      payload: parsed,
      restorableDocsCount,
      skippedCollections,
      errorMessage: checksumMatched
        ? undefined
        : 'ค่า SHA-256 Checksum ไม่ตรงกับข้อมูลในไฟล์ (ไฟล์อาจถูกแก้ไขหรือเสียหาย)',
    };
  } catch {
    return {
      valid: false,
      checksumMatched: false,
      payload: null,
      restorableDocsCount: 0,
      skippedCollections: [],
      errorMessage: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบไฟล์สำรองข้อมูล',
    };
  }
}

export async function executeControlledRestore(params: {
  actor: AuthenticatedUser;
  payload: BackupSnapshotPayload;
  fileName: string;
  reason: string;
}): Promise<{ restoredCount: number; backupId: string }> {
  const { actor, payload, fileName, reason } = params;
  if (actor.role !== 'admin') {
    throw new Error('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถกู้คืนข้อมูลได้');
  }
  if (reason.trim().length < 5) {
    throw new Error('กรุณาระบุเหตุผลการกู้คืนข้อมูลอย่างน้อย 5 ตัวอักษร');
  }

  let restoredCount = 0;
  const restoredCols: string[] = [];

  // Controlled non-destructive restore of system configuration & taxonomy collections only
  for (const colName of Array.from(RESTORABLE_SAFE_COLLECTIONS)) {
    const docs = payload.collections[colName];
    if (!Array.isArray(docs) || docs.length === 0) continue;
    restoredCols.push(colName);

    for (const entry of docs) {
      if (!entry.id || !entry.data || typeof entry.data !== 'object') continue;
      const cleanData: Record<string, unknown> = {
        ...entry.data,
        updatedBy: actor.uid,
        updatedByEmail: actor.email,
        updatedAt: serverTimestamp(),
      };
      if (colName === 'systemSettings') {
        cleanData.settingId = entry.id;
      } else if (colName === 'rolePermissions') {
        cleanData.roleId = entry.id;
      } else {
        // Only restore taxonomy items if doc does not yet exist to remain strictly non-destructive
        const existsSnap = await getDoc(doc(requireDb(), colName, entry.id));
        if (existsSnap.exists()) continue;
        cleanData.createdBy = actor.uid;
        cleanData.createdAt = serverTimestamp();
      }

      try {
        await setDoc(doc(requireDb(), colName, entry.id), cleanData);
        restoredCount += 1;
      } catch {
        // Individual rule-rejected record is skipped without crashing whole batch
      }
    }
  }

  const backupId = `RST_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  await setDoc(doc(requireDb(), 'backupHistory', backupId), {
    backupId,
    operationType: 'RESTORE_EXECUTED',
    scopeSummary: `Controlled non-destructive restore (${restoredCols.join(', ') || 'none'})`,
    collectionsIncluded: restoredCols.length > 0 ? restoredCols : ['systemSettings'],
    totalDocuments: restoredCount,
    evidenceFilesVerified: payload.evidenceInventory?.verifiedCount ?? 0,
    evidenceMissingCount: payload.evidenceInventory?.missingFromDiskCount ?? 0,
    snapshotChecksum: payload.snapshotChecksum.slice(0, 128),
    fileName: fileName.slice(0, 195),
    status: 'COMPLETED',
    notes: `กู้คืนแบบควบคุมไม่ทับข้อมูลประวัติสำเร็จ ${restoredCount} รายการ · เหตุผล: ${reason.trim()}`.slice(
      0,
      990
    ),
    performedByUid: actor.uid,
    performedByEmail: actor.email,
    performedAt: serverTimestamp(),
  });

  await writeAdminAuditLog({
    actor,
    action: 'RESTORE_EXECUTED',
    entityType: 'backupHistory',
    entityId: backupId,
    summary: `ดำเนินการกู้คืนการตั้งค่าและข้อมูลหลักแบบควบคุมจำนวน ${restoredCount} รายการ จากไฟล์ ${fileName}`,
    reason: reason.trim(),
  });

  return { restoredCount, backupId };
}

// ==================== REAL SYSTEM HEALTH (NO FABRICATED METRICS) ====================

export async function fetchRealSystemHealth(): Promise<SystemHealthSnapshot> {
  const checkedAtIso = new Date().toISOString();
  const token = await getBearerToken();

  // 1. Measure real Firestore connectivity & latency
  let firestoreStatus: 'CONNECTED' | 'ERROR' = 'ERROR';
  let firestoreLatencyMs: number | null = null;
  try {
    const t0 = performance.now();
    await getDoc(doc(requireDb(), 'systemSettings', 'default'));
    firestoreLatencyMs = Math.round(performance.now() - t0);
    firestoreStatus = 'CONNECTED';
  } catch {
    firestoreStatus = 'ERROR';
  }

  // 2. Fetch real server health from Express /api/admin/health
  let appVersion = 'Unavailable';
  let serverStatus: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' = 'UNAVAILABLE';
  let serverUptimeSeconds: number | null = null;
  let nodeVersion = 'Unavailable';
  let storageStatus: 'AVAILABLE' | 'MISSING' | 'UNAVAILABLE' = 'UNAVAILABLE';
  let storageFileCount: number | null = null;
  let storageTotalBytes: number | null = null;

  try {
    const resp = await fetch('/api/admin/health', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        status?: string;
        appVersion?: string;
        uptimeSeconds?: number;
        nodeVersion?: string;
        storage?: {
          exists?: boolean;
          fileCount?: number;
          totalBytes?: number;
        };
      };
      appVersion = data.appVersion || 'Unavailable';
      serverStatus = data.status === 'ok' ? 'HEALTHY' : 'DEGRADED';
      serverUptimeSeconds =
        typeof data.uptimeSeconds === 'number' ? data.uptimeSeconds : null;
      nodeVersion = data.nodeVersion || 'Unavailable';
      if (data.storage) {
        storageStatus = data.storage.exists ? 'AVAILABLE' : 'MISSING';
        storageFileCount =
          typeof data.storage.fileCount === 'number'
            ? data.storage.fileCount
            : null;
        storageTotalBytes =
          typeof data.storage.totalBytes === 'number'
            ? data.storage.totalBytes
            : null;
      }
    }
  } catch {
    serverStatus = 'UNAVAILABLE';
  }

  // 3. Real failed import batches & last backup status
  let recentFailedImportsCount = 0;
  try {
    const batchSnap = await getDocs(collection(requireDb(), 'performance_import_batches'));
    recentFailedImportsCount = batchSnap.docs.filter((d) => {
      const st = String(d.data().importStatus ?? d.data().status ?? '');
      return (
        st === 'FAILED' ||
        st === 'PARTIAL' ||
        st === 'Failed' ||
        st === 'CompletedWithErrors'
      );
    }).length;
  } catch {
    recentFailedImportsCount = 0;
  }

  let lastBackupStatus = 'ยังไม่เคยสำรองข้อมูล';
  let lastBackupAt = '—';
  try {
    const history = await listBackupHistory();
    const lastBkp = history.find((h) => h.operationType === 'BACKUP');
    if (lastBkp) {
      lastBackupStatus = lastBkp.status;
      lastBackupAt = formatThaiDateTime(lastBkp.performedAt);
    }
  } catch {
    // keep default
  }

  return {
    checkedAtIso,
    appVersion,
    serverStatus,
    serverUptimeSeconds,
    nodeVersion,
    firestoreStatus,
    firestoreLatencyMs,
    storageStatus,
    storageFileCount,
    storageTotalBytes,
    recentFailedImportsCount,
    lastBackupStatus,
    lastBackupAt,
    cpuUsageMetric: 'Unavailable (ไม่พร้อมใช้งานในสภาพแวดล้อมเว็บเบราว์เซอร์)',
    cloudBillingQuotaMetric: 'Unavailable (ตรวจสอบได้จาก Google Cloud / Firebase Console)',
  };
}
