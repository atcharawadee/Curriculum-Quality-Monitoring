import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  History,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { CURRICULA, FACULTIES } from '../data/demoData';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  listCurriculumMasters,
  listFacultyMasters,
} from '../lib/masterDataService';
import {
  ROLE_DESCRIPTIONS_TH,
  ROLE_LABELS_TH,
  VALID_ROLES,
  isValidStableId,
} from '../lib/rbac';
import type {
  AppRole,
  AuditActionType,
  AuditLogEntry,
  UserProfile,
} from '../types/auth';
import { EmptyState } from '../components/shared/EmptyState';
import { LoadingState } from '../components/shared/LoadingState';
import {
  ResponsiveDataTable,
  type DataTableColumn,
} from '../components/shared/ResponsiveDataTable';

export interface SystemAdministrationProps {
  currentAdmin: UserProfile;
}

type AdminTabId = 'users' | 'audit';

interface UserFormState {
  mode: 'create' | 'edit';
  uid: string;
  email: string;
  displayName: string;
  role: AppRole;
  facultyIds: string[];
  curriculumIds: string[];
  isActive: boolean;
}

const INITIAL_FORM_STATE: UserFormState = {
  mode: 'create',
  uid: '',
  email: '',
  displayName: '',
  role: 'facultyExecutive',
  facultyIds: [],
  curriculumIds: [],
  isActive: true,
};

function formatTimestampTh(ts: Timestamp | null | undefined): string {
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

function summarizeScopeTh(user: UserProfile): string {
  if (user.role === 'admin' || user.role === 'universityExecutive') {
    return 'ทุกคณะและทุกหลักสูตร (ALL)';
  }
  if (user.role === 'facultyExecutive') {
    return user.facultyIds.length > 0
      ? `คณะ: ${user.facultyIds.join(', ')}`
      : 'ยังไม่ได้ระบุคณะ';
  }
  return user.curriculumIds.length > 0
    ? `หลักสูตร: ${user.curriculumIds.join(', ')}`
    : 'ยังไม่ได้ระบุหลักสูตร';
}

export function SystemAdministration({
  currentAdmin,
}: SystemAdministrationProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formState, setFormState] = useState<UserFormState>(INITIAL_FORM_STATE);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [facultyOptions, setFacultyOptions] = useState<
    Array<{ id: string; code: string; nameTh: string }>
  >(FACULTIES.map((f) => ({ id: f.id, code: f.code, nameTh: f.nameTh })));
  const [curriculumOptions, setCurriculumOptions] = useState<
    Array<{ id: string; code: string; facultyId: string; nameTh: string }>
  >(
    CURRICULA.map((c) => ({
      id: c.id,
      code: c.code,
      facultyId: c.facultyId,
      nameTh: c.nameTh,
    }))
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      listFacultyMasters().catch(() => []),
      listCurriculumMasters().catch(() => []),
    ]).then(([liveFacs, liveCurs]) => {
      if (!active) return;
      if (liveFacs.length > 0) {
        const map = new Map<string, { id: string; code: string; nameTh: string }>();
        for (const f of liveFacs) {
          map.set(f.facultyId, {
            id: f.facultyId,
            code: f.facultyCode,
            nameTh: f.facultyNameTH,
          });
        }
        setFacultyOptions(Array.from(map.values()));
      }
      if (liveCurs.length > 0) {
        const map = new Map<
          string,
          { id: string; code: string; facultyId: string; nameTh: string }
        >();
        for (const c of liveCurs) {
          map.set(c.curriculumId, {
            id: c.curriculumId,
            code: c.curriculumCode,
            facultyId: c.facultyId,
            nameTh: c.curriculumNameTH,
          });
        }
        setCurriculumOptions(Array.from(map.values()));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const loadUsers = useCallback(async () => {
    if (!db) return;
    setIsLoadingUsers(true);
    setFeedback(null);
    const path = 'users';
    try {
      const q = query(collection(db, path), limit(100));
      const snap = await getDocs(q);
      const loaded: UserProfile[] = snap.docs.map((d) => {
        const data = d.data() as UserProfile;
        return {
          ...data,
          uid: data.uid ?? d.id,
          facultyIds: Array.isArray(data.facultyIds) ? data.facultyIds : [],
          curriculumIds: Array.isArray(data.curriculumIds)
            ? data.curriculumIds
            : [],
        };
      });
      loaded.sort((a, b) => a.email.localeCompare(b.email));
      setUsers(loaded);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged structurally for diagnostics
      }
      setFeedback({
        type: 'error',
        message: 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้ กรุณาตรวจสอบสิทธิ์ Admin หรือลองใหม่อีกครั้ง',
      });
    } finally {
      setIsLoadingUsers(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    if (!db) return;
    setIsLoadingAudit(true);
    const path = 'auditLogs';
    try {
      const q = query(
        collection(db, path),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const logs: AuditLogEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          action: data.action as AuditActionType,
          actorUid: String(data.actorUid ?? ''),
          actorEmail: String(data.actorEmail ?? ''),
          targetUid: String(data.targetUid ?? ''),
          summary: String(data.summary ?? ''),
          createdAt: (data.createdAt as Timestamp | null) ?? null,
        };
      });
      setAuditLogs(logs);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged structurally
      }
      setFeedback({
        type: 'error',
        message: 'ไม่สามารถโหลดประวัติการใช้งานได้ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setIsLoadingAudit(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (activeTab === 'audit') {
      void loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  const openCreateForm = () => {
    setFormState(INITIAL_FORM_STATE);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (target: UserProfile) => {
    setFormState({
      mode: 'edit',
      uid: target.uid,
      email: target.email,
      displayName: target.displayName,
      role: target.role,
      facultyIds: target.facultyIds.filter((id) => id !== 'ALL'),
      curriculumIds: target.curriculumIds.filter((id) => id !== 'ALL'),
      isActive: target.isActive,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const toggleFacultyInForm = (facultyId: string) => {
    setFormState((prev) => ({
      ...prev,
      facultyIds: prev.facultyIds.includes(facultyId)
        ? prev.facultyIds.filter((id) => id !== facultyId)
        : [...prev.facultyIds, facultyId],
    }));
  };

  const toggleCurriculumInForm = (curriculumId: string) => {
    setFormState((prev) => ({
      ...prev,
      curriculumIds: prev.curriculumIds.includes(curriculumId)
        ? prev.curriculumIds.filter((id) => id !== curriculumId)
        : [...prev.curriculumIds, curriculumId],
    }));
  };

  const writeAuditLog = async (
    action: AuditActionType,
    targetUid: string,
    summary: string
  ) => {
    if (!db) return;
    const path = 'auditLogs';
    try {
      await addDoc(collection(db, path), {
        action,
        actorUid: currentAdmin.uid,
        actorEmail: currentAdmin.email,
        targetUid,
        summary: summary.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch {
        // Non-fatal to UI after user update succeeds
      }
    }
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;

    const cleanUid = formState.uid.trim();
    const cleanEmail = formState.email.trim().toLowerCase();
    const cleanName = formState.displayName.trim();

    if (!isValidStableId(cleanUid)) {
      setFormError(
        'กรุณาระบุ Firebase UID ที่ถูกต้อง (ตัวอักษรภาษาอังกฤษ ตัวเลข ขีดกลาง หรือขีดล่าง ไม่เกิน 128 ตัวอักษร)'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      setFormError('กรุณาระบุอีเมลที่ถูกต้อง');
      return;
    }

    const duplicateEmailUser = users.find(
      (u) => u.email.trim().toLowerCase() === cleanEmail && u.uid !== cleanUid
    );
    if (duplicateEmailUser) {
      setFormError(
        `อีเมล "${cleanEmail}" ถูกใช้งานแล้วในบัญชี UID: ${duplicateEmailUser.uid} (ไม่อนุญาตให้สร้างบัญชีอีเมลซ้ำ)`
      );
      return;
    }

    if (cleanName.length < 1 || cleanName.length > 120) {
      setFormError('กรุณาระบุชื่อผู้ใช้งาน (1–120 ตัวอักษร)');
      return;
    }

    if (
      formState.role === 'facultyExecutive' &&
      formState.facultyIds.length === 0
    ) {
      setFormError('ผู้บริหารระดับคณะต้องเลือกคณะที่รับผิดชอบอย่างน้อย 1 คณะ');
      return;
    }

    if (
      formState.role === 'curriculumExecutive' &&
      formState.curriculumIds.length === 0
    ) {
      setFormError('ผู้บริหารระดับหลักสูตรต้องเลือกหลักสูตรที่รับผิดชอบอย่างน้อย 1 หลักสูตร');
      return;
    }

    const isEditingSelf =
      formState.mode === 'edit' && cleanUid === currentAdmin.uid;
    if (isEditingSelf && (formState.role !== 'admin' || !formState.isActive)) {
      setFormError('ไม่สามารถลดสิทธิ์ Admin หรือระงับบัญชีของตนเองได้');
      return;
    }

    const normalizedFacultyIds =
      formState.role === 'universityExecutive' || formState.role === 'admin'
        ? ['ALL']
        : formState.role === 'facultyExecutive'
          ? formState.facultyIds
          : [];

    const normalizedCurriculumIds =
      formState.role === 'universityExecutive' || formState.role === 'admin'
        ? ['ALL']
        : formState.role === 'curriculumExecutive'
          ? formState.curriculumIds
          : [];

    setIsSaving(true);
    setFormError(null);
    const docPath = `users/${cleanUid}`;

    try {
      if (formState.mode === 'create') {
        await setDoc(doc(db, 'users', cleanUid), {
          uid: cleanUid,
          email: cleanEmail,
          displayName: cleanName,
          photoURL: null,
          role: formState.role,
          facultyIds: normalizedFacultyIds,
          curriculumIds: normalizedCurriculumIds,
          isActive: formState.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: currentAdmin.uid,
          updatedBy: currentAdmin.uid,
        });

        await writeAuditLog(
          'USER_CREATED',
          cleanUid,
          `เพิ่มบัญชี ${cleanEmail} บทบาท ${ROLE_LABELS_TH[formState.role]}`
        );
        setFeedback({
          type: 'success',
          message: `เพิ่มบัญชีผู้ใช้งาน ${cleanEmail} เรียบร้อยแล้ว`,
        });
      } else {
        await updateDoc(doc(db, 'users', cleanUid), {
          email: cleanEmail,
          displayName: cleanName,
          role: formState.role,
          facultyIds: normalizedFacultyIds,
          curriculumIds: normalizedCurriculumIds,
          isActive: formState.isActive,
          updatedAt: serverTimestamp(),
          updatedBy: currentAdmin.uid,
        });

        await writeAuditLog(
          'USER_UPDATED',
          cleanUid,
          `อัปเดตสิทธิ์ ${cleanEmail} เป็น ${ROLE_LABELS_TH[formState.role]} (${
            formState.isActive ? 'Active' : 'Inactive'
          })`
        );
        setFeedback({
          type: 'success',
          message: `บันทึกการแก้ไขสิทธิ์ของ ${cleanEmail} เรียบร้อยแล้ว`,
        });
      }

      setIsFormOpen(false);
      await loadUsers();
      if (activeTab === 'audit') {
        await loadAuditLogs();
      }
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          formState.mode === 'create'
            ? OperationType.CREATE
            : OperationType.UPDATE,
          docPath
        );
      } catch {
        // Logged structurally
      }
      setFormError(
        'ไม่สามารถบันทึกข้อมูลบัญชีได้ กรุณาตรวจสอบความถูกต้องของข้อมูลหรือสิทธิ์ Firestore Rules'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (target: UserProfile) => {
    if (!db) return;
    if (target.uid === currentAdmin.uid) {
      setFeedback({
        type: 'error',
        message: 'ไม่สามารถระงับบัญชีผู้ดูแลระบบของตนเองได้',
      });
      return;
    }

    const nextActive = !target.isActive;
    const docPath = `users/${target.uid}`;
    setFeedback(null);

    try {
      await updateDoc(doc(db, 'users', target.uid), {
        isActive: nextActive,
        updatedAt: serverTimestamp(),
        updatedBy: currentAdmin.uid,
      });

      await writeAuditLog(
        nextActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        target.uid,
        `${nextActive ? 'เปิดใช้งาน' : 'ระงับการใช้งาน'}บัญชี ${target.email}`
      );

      setFeedback({
        type: 'success',
        message: `${
          nextActive ? 'เปิดใช้งาน' : 'ระงับการใช้งาน'
        }บัญชี ${target.email} เรียบร้อยแล้ว`,
      });
      await loadUsers();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      } catch {
        // Logged structurally
      }
      setFeedback({
        type: 'error',
        message: 'ไม่สามารถเปลี่ยนสถานะบัญชีได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  };

  const userColumns: DataTableColumn<UserProfile>[] = [
    {
      key: 'user',
      header: 'ผู้ใช้งาน (ชื่อ / อีเมล / UID)',
      render: (row) => (
        <div className="min-w-[210px]">
          <p className="font-medium text-slate-900">
            {row.displayName}
            {row.uid === currentAdmin.uid && (
              <span className="ml-2 text-xs font-normal text-blue-700">
                (บัญชีของท่าน)
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">{row.email}</p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
            UID: {row.uid}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'บทบาท (Role)',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-semibold text-slate-900">
            {ROLE_LABELS_TH[row.role]}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
            {row.role}
          </p>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'ขอบเขตข้อมูล (Stable IDs)',
      render: (row) => (
        <span className="text-xs text-slate-700">{summarizeScopeTh(row)}</span>
      ),
    },
    {
      key: 'status',
      header: 'สถานะบัญชี',
      render: (row) =>
        row.isActive ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 whitespace-nowrap">
            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Active</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 whitespace-nowrap">
            <UserX aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Inactive</span>
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'จัดการ',
      align: 'right',
      render: (row) => {
        const isSelf = row.uid === currentAdmin.uid;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEditForm(row)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              <span>แก้ไข</span>
            </button>
            <button
              type="button"
              disabled={isSelf}
              onClick={() => void handleToggleActive(row)}
              title={
                isSelf
                  ? 'ไม่สามารถระงับบัญชีของตนเองได้'
                  : row.isActive
                    ? 'ระงับการใช้งานบัญชีนี้'
                    : 'เปิดใช้งานบัญชีนี้'
              }
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              {row.isActive ? (
                <>
                  <UserX aria-hidden="true" className="h-3.5 w-3.5 text-rose-700" />
                  <span>ระงับ</span>
                </>
              ) : (
                <>
                  <UserCheck aria-hidden="true" className="h-3.5 w-3.5 text-teal-700" />
                  <span>เปิดใช้งาน</span>
                </>
              )}
            </button>
          </div>
        );
      },
    },
  ];

  const auditColumns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'time',
      header: 'วัน-เวลา',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums whitespace-nowrap">
          {formatTimestampTh(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'การดำเนินการ',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-blue-800 whitespace-nowrap">
          {row.action}
        </span>
      ),
    },
    {
      key: 'summary',
      header: 'รายละเอียด',
      render: (row) => (
        <span className="text-xs text-slate-800">{row.summary}</span>
      ),
    },
    {
      key: 'actor',
      header: 'ผู้ดำเนินการ (Admin)',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.actorEmail}</span>
      ),
    },
    {
      key: 'target',
      header: 'UID เป้าหมาย',
      render: (row) => (
        <span className="font-mono text-[11px] text-slate-500">
          {row.targetUid}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-800 border border-blue-100"
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                ตั้งค่าและสิทธิ์ผู้ใช้งาน (System Administration)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                จัดการรายชื่อบัญชีที่ได้รับอนุญาต (Firestore Collection <code className="font-mono text-xs">users</code>) กำหนดบทบาท 4 ระดับ ขอบเขตคณะ/หลักสูตรด้วยรหัสคงที่ และเปิด/ระงับบัญชี
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                activeTab === 'users' ? void loadUsers() : void loadAuditLogs()
              }
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>รีเฟรชข้อมูล</span>
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>เพิ่มบัญชีผู้ใช้งาน</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div
          role="tablist"
          aria-label="หมวดการดูแลระบบ"
          className="mt-5 flex items-center gap-1 border-t border-slate-200 pt-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-blue-50 text-blue-800'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Users aria-hidden="true" className="h-4 w-4" />
            <span>บัญชีผู้ใช้งานและสิทธิ์ ({users.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => setActiveTab('audit')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-blue-50 text-blue-800'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <History aria-hidden="true" className="h-4 w-4" />
            <span>ประวัติการจัดการสิทธิ์ (Audit Logs)</span>
          </button>
        </div>
      </div>

      {/* Operation feedback */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-teal-200 bg-teal-50 text-teal-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Create / Edit User Drawer Form */}
      {isFormOpen && (
        <section
          aria-label={
            formState.mode === 'create'
              ? 'เพิ่มบัญชีผู้ใช้งานใหม่'
              : 'แก้ไขสิทธิ์ผู้ใช้งาน'
          }
          className="rounded-xl border border-blue-200 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {formState.mode === 'create'
                  ? 'เพิ่มบัญชีผู้ใช้งานใน Allowlist (Firestore)'
                  : `แก้ไขสิทธิ์บัญชี: ${formState.email}`}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Document ID ต้องตรงกับ Firebase Authentication UID ของบัญชี Google ที่ผู้ใช้ใช้เข้าสู่ระบบ
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              aria-label="ปิดแบบฟอร์ม"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
            >
              {formError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmitForm(e)} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="admin-user-uid"
                  className="block text-xs font-medium text-slate-700"
                >
                  Firebase Authentication UID *
                </label>
                <input
                  id="admin-user-uid"
                  type="text"
                  required
                  disabled={formState.mode === 'edit'}
                  value={formState.uid}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, uid: e.target.value }))
                  }
                  placeholder="คัดลอกจาก Firebase Auth หรือหน้า Access Denied"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-user-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  อีเมล Google Account *
                </label>
                <input
                  id="admin-user-email"
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="user@university.ac.th"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-user-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  ชื่อ-นามสกุลที่แสดง *
                </label>
                <input
                  id="admin-user-name"
                  type="text"
                  required
                  value={formState.displayName}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      displayName: e.target.value,
                    }))
                  }
                  placeholder="เช่น ผศ.ดร. ตัวอย่าง ผู้บริหาร"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-user-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  บทบาทผู้ใช้งาน (Role) *
                </label>
                <select
                  id="admin-user-role"
                  value={formState.role}
                  disabled={
                    formState.mode === 'edit' &&
                    formState.uid === currentAdmin.uid
                  }
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      role: e.target.value as AppRole,
                    }))
                  }
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
                >
                  {VALID_ROLES.map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {ROLE_LABELS_TH[roleKey]} ({roleKey})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  {ROLE_DESCRIPTIONS_TH[formState.role]}
                </p>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700">
                  สถานะบัญชี (Account Status)
                </span>
                <label className="mt-1.5 flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    checked={formState.isActive}
                    disabled={
                      formState.mode === 'edit' &&
                      formState.uid === currentAdmin.uid
                    }
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>
                    {formState.isActive
                      ? 'Active — อนุญาตให้เข้าใช้งานระบบ'
                      : 'Inactive — ระงับการเข้าใช้งาน'}
                  </span>
                </label>
              </div>
            </div>

            {/* Scope Selector for Faculty Executive */}
            {formState.role === 'facultyExecutive' && (
              <fieldset className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <legend className="px-1 text-xs font-semibold text-slate-800">
                  เลือกคณะที่รับผิดชอบ (Stable Faculty IDs) *
                </legend>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {facultyOptions.map((faculty) => {
                    const checked = formState.facultyIds.includes(faculty.id);
                    return (
                      <label
                        key={faculty.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                          checked
                            ? 'border-blue-300 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFacultyInForm(faculty.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span>
                          <span className="block font-mono font-semibold text-blue-800">
                            {faculty.code}
                          </span>
                          <span className="block font-medium text-slate-800">
                            {faculty.nameTh}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* Scope Selector for Curriculum Executive */}
            {formState.role === 'curriculumExecutive' && (
              <fieldset className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <legend className="px-1 text-xs font-semibold text-slate-800">
                  เลือกหลักสูตรที่รับผิดชอบ (Stable Curriculum IDs) *
                </legend>
                <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                  {curriculumOptions.map((curriculum) => {
                    const checked = formState.curriculumIds.includes(
                      curriculum.id
                    );
                    return (
                      <label
                        key={curriculum.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                          checked
                            ? 'border-blue-300 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCurriculumInForm(curriculum.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span>
                          <span className="block font-mono font-semibold text-blue-800">
                            {curriculum.code} · {curriculum.facultyId}
                          </span>
                          <span className="block font-medium text-slate-800">
                            {curriculum.nameTh}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[40px] rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลสิทธิ์'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Active Tab Content */}
      {activeTab === 'users' ? (
        isLoadingUsers ? (
          <LoadingState label="กำลังโหลดรายชื่อบัญชีผู้ใช้งานจาก Firestore..." />
        ) : users.length === 0 ? (
          <EmptyState
            title="ยังไม่มีรายการบัญชีผู้ใช้งานใน Collection users"
            description="เพิ่มบัญชีผู้ใช้งานพร้อมกำหนดบทบาทและขอบเขตสิทธิ์ผ่านปุ่มด้านบน"
            actionLabel="เพิ่มบัญชีผู้ใช้งาน"
            onAction={openCreateForm}
          />
        ) : (
          <ResponsiveDataTable
            columns={userColumns}
            data={users}
            rowKey={(row) => row.uid}
            caption="ตารางจัดการบัญชีผู้ใช้งานและบทบาทสิทธิ์ RBAC"
          />
        )
      ) : isLoadingAudit ? (
        <LoadingState label="กำลังโหลดประวัติการจัดการสิทธิ์ (Audit Logs)..." />
      ) : auditLogs.length === 0 ? (
        <EmptyState
          title="ยังไม่มีบันทึกประวัติการจัดการสิทธิ์"
          description="เมื่อผู้ดูแลระบบเพิ่มหรือแก้ไขบัญชีผู้ใช้งาน ระบบจะบันทึกประวัติการเปลี่ยนแปลงแบบแก้ไขไม่ได้ไว้ที่นี่"
        />
      ) : (
        <ResponsiveDataTable
          columns={auditColumns}
          data={auditLogs}
          rowKey={(row) => row.id}
          caption="ตารางประวัติการจัดการบัญชีและสิทธิ์ผู้ใช้งาน"
        />
      )}

      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        การจัดการบัญชีผู้ใช้งานเชื่อมต่อกับ Firebase Authentication + Firestore RBAC และดึงรายชื่อคณะ/หลักสูตรล่าสุดจาก Master Data (Module 3) โดยการระงับบัญชีจะไม่ลบข้อมูลประวัติการทำงานย้อนหลัง
      </div>
    </div>
  );
}
