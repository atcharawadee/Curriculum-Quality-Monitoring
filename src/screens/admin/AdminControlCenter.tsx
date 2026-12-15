import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  DatabaseBackup,
  FileSearch,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { SystemAdministration } from '../SystemAdministration';
import type { UserProfile as AuthenticatedUser } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import { BackupHealthIntegrityPanel } from './BackupHealthIntegrityPanel';
import { MasterDataConfigHub } from './MasterDataConfigHub';
import { RolePermissionPanel } from './RolePermissionPanel';
import { SystemSettingsPanel } from './SystemSettingsPanel';
import { UnifiedAuditLogPanel } from './UnifiedAuditLogPanel';

export type AdminControlTab =
  | 'users'
  | 'roles'
  | 'master-hub'
  | 'settings'
  | 'audit'
  | 'backup'
  | 'health';

interface AdminControlCenterProps {
  currentUser: AuthenticatedUser;
  initialTab?: AdminControlTab;
  onNavigate: (sectionId: NavigationSectionId) => void;
}

const ADMIN_TABS: Array<{
  id: AdminControlTab;
  labelTH: string;
  icon: React.ReactNode;
}> = [
  { id: 'users', labelTH: 'จัดการผู้ใช้งาน', icon: <Users className="w-4 h-4" /> },
  { id: 'roles', labelTH: 'บทบาทและสิทธิ์', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'master-hub', labelTH: 'ปีการศึกษา & ข้อมูลหลัก', icon: <Database className="w-4 h-4" /> },
  { id: 'settings', labelTH: 'ตั้งค่าระบบ', icon: <Settings className="w-4 h-4" /> },
  { id: 'audit', labelTH: 'บันทึกตรวจสอบ (Audit)', icon: <FileSearch className="w-4 h-4" /> },
  { id: 'backup', labelTH: 'สำรองและกู้คืนข้อมูล', icon: <DatabaseBackup className="w-4 h-4" /> },
  { id: 'health', labelTH: 'สุขภาพระบบ & ความสมบูรณ์', icon: <Activity className="w-4 h-4" /> },
];

export const AdminControlCenter: React.FC<AdminControlCenterProps> = ({
  currentUser,
  initialTab = 'users',
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<AdminControlTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          การบริหารจัดการระบบ (System Administration)
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          จัดการผู้ใช้งาน บทบาทสิทธิ์ ความพร้อมปิดปีการศึกษา การตั้งค่าระบบ บันทึกตรวจสอบ การสำรองข้อมูล และสุขภาพระบบจริง
        </p>
      </div>

      {/* Admin Tab Bar */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs">
        {ADMIN_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              {tab.labelTH}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'users' && <SystemAdministration currentAdmin={currentUser} />}
      {activeTab === 'roles' && <RolePermissionPanel currentUser={currentUser} />}
      {activeTab === 'master-hub' && (
        <MasterDataConfigHub onNavigate={onNavigate} />
      )}
      {activeTab === 'settings' && (
        <SystemSettingsPanel currentUser={currentUser} />
      )}
      {activeTab === 'audit' && <UnifiedAuditLogPanel />}
      {activeTab === 'backup' && (
        <BackupHealthIntegrityPanel
          currentUser={currentUser}
          initialSubView="backup"
        />
      )}
      {activeTab === 'health' && (
        <BackupHealthIntegrityPanel
          currentUser={currentUser}
          initialSubView="health"
        />
      )}
    </div>
  );
};
