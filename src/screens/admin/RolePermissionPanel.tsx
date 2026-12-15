import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Save, ShieldCheck } from 'lucide-react';
import {
  ALL_ADMIN_PERMISSIONS,
  listRolePermissions,
  saveRolePermission,
} from '../../lib/adminService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { UserProfile as AuthenticatedUser } from '../../types/auth';
import type { AdminPermissionKey, RolePermissionDoc } from '../../types/module8';

interface RolePermissionPanelProps {
  currentUser: AuthenticatedUser;
}

export const RolePermissionPanel: React.FC<RolePermissionPanelProps> = ({
  currentUser,
}) => {
  const [roles, setRoles] = useState<RolePermissionDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listRolePermissions();
      setRoles(list);
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดตารางบทบาทและสิทธิ์การใช้งานได้',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const togglePermission = (roleId: string, perm: AdminPermissionKey) => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.roleId !== roleId) return r;
        const exists = r.permissions.includes(perm);
        const nextPerms = exists
          ? r.permissions.filter((p) => p !== perm)
          : [...r.permissions, perm];
        return { ...r, permissions: nextPerms };
      })
    );
  };

  const handleFieldChange = (
    roleId: string,
    field: 'displayNameTH' | 'description',
    value: string
  ) => {
    setRoles((prev) =>
      prev.map((r) => (r.roleId === roleId ? { ...r, [field]: value } : r))
    );
  };

  const handleSaveRole = async (role: RolePermissionDoc) => {
    setSavingRoleId(role.roleId);
    setMessage(null);
    try {
      await saveRolePermission(currentUser, {
        roleId: role.roleId,
        displayNameTH: role.displayNameTH,
        displayNameEN: role.displayNameEN,
        description: role.description,
        scopeType: role.scopeType,
        permissions: role.permissions,
        isActive: role.isActive,
      });
      await loadRoles();
      setMessage({
        type: 'success',
        text: `บันทึกสิทธิ์ของบทบาท "${role.displayNameTH}" สำเร็จและบันทึกลง Audit Log แล้ว`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกสิทธิ์บทบาทได้',
      });
    } finally {
      setSavingRoleId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-xs">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        กำลังโหลดโครงสร้างบทบาทและสิทธิ์...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            การจัดการบทบาทและตารางสิทธิ์ (Role & Permission Matrix — RBAC)
          </h2>
        </div>
        <p className="text-xs text-slate-600">
          กำหนดสิทธิ์การทำงานทั้ง 13 หมวดหมู่ให้กับบทบาทหลักของระบบ (เชื่อมโยงกับ Firestore Security Rules และ RBAC Route Guards โดยตรง; บทบาท Admin จะสงวนสิทธิ์บริหารจัดการหลักเสมอเพื่อป้องกันการล็อกระบบ)
        </p>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      <div className="space-y-4">
        {roles.map((role) => (
          <div
            key={role.roleId}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-1.5 flex-1 min-w-[260px]">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-mono">
                    {role.roleId}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-medium">
                    Scope: {role.scopeType}
                  </span>
                  {role.updatedAt && (
                    <span className="text-[11px] text-slate-400">
                      อัปเดตล่าสุด: {formatThaiDateTime(role.updatedAt)} โดย {role.updatedByEmail}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={role.displayNameTH}
                  onChange={(e) =>
                    handleFieldChange(role.roleId, 'displayNameTH', e.target.value)
                  }
                  className="w-full max-w-md rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={role.description}
                  onChange={(e) =>
                    handleFieldChange(role.roleId, 'description', e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={savingRoleId === role.roleId}
                onClick={() => void handleSaveRole(role)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {savingRoleId === role.roleId ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                บันทึกสิทธิ์บทบาทนี้
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ALL_ADMIN_PERMISSIONS.map((perm) => {
                const checked = role.permissions.includes(perm.key);
                const lockedOnAdmin =
                  role.roleId === 'admin' &&
                  (perm.key === 'View' ||
                    perm.key === 'ManageUsers' ||
                    perm.key === 'ManageConfiguration' ||
                    perm.key === 'ManageAcademicYears' ||
                    perm.key === 'ViewAuditLogs');

                return (
                  <label
                    key={perm.key}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs transition-colors ${
                      checked
                        ? 'bg-indigo-50/60 border-indigo-200'
                        : 'bg-slate-50/50 border-slate-200'
                    } ${lockedOnAdmin ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={lockedOnAdmin}
                      onChange={() => togglePermission(role.roleId, perm.key)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="font-semibold text-slate-800">{perm.labelTH}</div>
                      <div className="text-[11px] text-slate-500">{perm.descriptionTH}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
