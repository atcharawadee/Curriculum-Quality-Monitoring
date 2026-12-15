import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Database,
  DatabaseBackup,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Target,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS_TH } from '../../lib/rbac';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type {
  AcademicYearBE,
  DemoViewState,
  NavigationSectionId,
} from '../../types/curriculum';
import { AcademicYearSelect } from '../shared/AcademicYearSelect';

export interface NavItemConfig {
  id: NavigationSectionId;
  labelEn: string;
  labelTh: string;
  pageTitle: string;
  pageDescription: string;
  group: 'executive' | 'indicators' | 'performance' | 'evidence' | 'masterData' | 'admin' | 'preview';
  previewTag?: string;
  Icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'university',
    labelEn: 'University Dashboard',
    labelTh: 'แดชบอร์ดระดับมหาวิทยาลัย',
    pageTitle: 'แดชบอร์ดและวิเคราะห์ผลระดับมหาวิทยาลัย',
    pageDescription: 'ติดตามผลการดำเนินงานตัวชี้วัดระดับมหาวิทยาลัย แนวโน้มข้ามปี และภาพรวมรายคณะ (Firestore Live)',
    group: 'executive',
    Icon: LayoutDashboard,
  },
  {
    id: 'faculty',
    labelEn: 'Faculty Dashboard',
    labelTh: 'แดชบอร์ดระดับคณะ',
    pageTitle: 'แดชบอร์ดและวิเคราะห์ผลระดับคณะ',
    pageDescription: 'วิเคราะห์ตัวชี้วัดระดับคณะ แนวโน้ม และผลการดำเนินงานหลักสูตรในสังกัดตามสิทธิ์ (Firestore Live)',
    group: 'executive',
    Icon: Building2,
  },
  {
    id: 'curriculum',
    labelEn: 'Curriculum Dashboard',
    labelTh: 'แดชบอร์ดระดับหลักสูตร',
    pageTitle: 'แดชบอร์ดและวิเคราะห์ผลระดับหลักสูตร',
    pageDescription: 'ติดตามค่าเป้าหมาย ผลจริง ส่วนต่าง แนวโน้มหลายปี และหลักฐานประกอบระดับหลักสูตร (Firestore Live)',
    group: 'executive',
    Icon: BookOpen,
  },
  {
    id: 'comparison',
    labelEn: 'Comparative Analytics',
    labelTh: 'เปรียบเทียบคุณภาพหลักสูตร',
    pageTitle: 'วิเคราะห์เปรียบเทียบหลายหลักสูตร (Comparative Analytics)',
    pageDescription: 'เปรียบเทียบหลักสูตรในคณะเดียวกันหรือข้ามคณะ แยกค่าเป้าหมายอิสระพร้อม Heatmap และแนวโน้ม (Firestore Live)',
    group: 'executive',
    Icon: GitCompareArrows,
  },
  {
    id: 'reports',
    labelEn: 'Deep Analytics & Reports',
    labelTh: 'วิเคราะห์ผลงาน หลักฐาน และ Gap',
    pageTitle: 'ศูนย์วิเคราะห์ผลงานวิชาการ หลักฐาน และส่วนต่างเป้าหมาย',
    pageDescription: 'วิเคราะห์ผลงานวิจัย/ตีพิมพ์ไม่นับซ้ำ ความครบถ้วนหลักฐาน Module 6 และ Performance Gap (Firestore Live)',
    group: 'executive',
    Icon: BarChart3,
  },
  {
    id: 'report-center',
    labelEn: 'Report Center & Export',
    labelTh: 'ศูนย์รายงาน Excel / PDF',
    pageTitle: 'ศูนย์รายงานและการส่งออก (Report Center & Export Management)',
    pageDescription: 'สร้าง พรีวิว และส่งออกรายงานมาตรฐาน 7 ประเภทเป็น Excel และ A4 PDF ภาษาไทยตามสิทธิ์ RBAC',
    group: 'executive',
    Icon: FileText,
  },
  {
    id: 'indicator-management',
    labelEn: 'Indicator Management',
    labelTh: 'จัดการตัวชี้วัด',
    pageTitle: 'จัดการตัวชี้วัดคุณภาพ (Indicator Management)',
    pageDescription: 'บริหารจัดการตัวชี้วัด ประเภทข้อมูล หน่วยนับ สูตรคำนวณ และเกณฑ์ประเมิน 3 ระดับ (Firestore)',
    group: 'indicators',
    Icon: Gauge,
  },
  {
    id: 'target-management',
    labelEn: 'Target Management',
    labelTh: 'กำหนดค่าเป้าหมาย',
    pageTitle: 'กำหนดค่าเป้าหมาย 3 ระดับ (Independent Target Management)',
    pageDescription: 'กำหนดค่าเป้าหมายแยกอิสระระดับมหาวิทยาลัย คณะ และหลักสูตรตามปีการศึกษา (Firestore)',
    group: 'indicators',
    Icon: Target,
  },
  {
    id: 'performance-recording',
    labelEn: 'Performance Recording',
    labelTh: 'บันทึกผลการดำเนินงาน',
    pageTitle: 'บันทึกและติดตามผลการดำเนินงานจริง (Performance Recording)',
    pageDescription: 'บันทึกผลการดำเนินงานจริง 3 ระดับ ตรวจเทียบ Same-Scope Target และจัดการ Workflow (Firestore)',
    group: 'performance',
    Icon: ClipboardCheck,
  },
  {
    id: 'excel-import',
    labelEn: 'Excel Import Center',
    labelTh: 'นำเข้าข้อมูลจาก Excel',
    pageTitle: 'ศูนย์นำเข้าข้อมูลผลการดำเนินงานจาก Excel (Excel Import Center)',
    pageDescription: 'นำเข้าไฟล์ Combined / Separate Excel ครบ 10 ขั้นตอน พร้อม Mapping Template และ Import History',
    group: 'performance',
    Icon: FileSpreadsheet,
  },
  {
    id: 'evidence-management',
    labelEn: 'Evidence & Documents',
    labelTh: 'คลังเอกสารหลักฐาน',
    pageTitle: 'จัดการเอกสารและหลักฐานประกอบ (Evidence & Document Management)',
    pageDescription: 'จัดเก็บ ควบคุมเวอร์ชัน เชื่อมโยงตัวชี้วัดและผลการดำเนินงาน พร้อมระบบตรวจสอบความถูกต้อง (Firestore)',
    group: 'evidence',
    Icon: FolderOpen,
  },
  {
    id: 'master-years',
    labelEn: 'Academic Year Management',
    labelTh: 'จัดการปีการศึกษา (พ.ศ.)',
    pageTitle: 'จัดการปีการศึกษา (Academic Year Management)',
    pageDescription: 'สร้าง ปิดทั้งปี (Whole-Year Closure) และเปิดปีการศึกษาใหม่พร้อมเหตุผล (Firestore)',
    group: 'masterData',
    Icon: CalendarDays,
  },
  {
    id: 'master-faculties',
    labelEn: 'Faculty Management',
    labelTh: 'จัดการข้อมูลคณะ',
    pageTitle: 'จัดการข้อมูลคณะ (Faculty Management)',
    pageDescription: 'บริหารจัดการข้อมูลคณะแยกตามปีการศึกษาด้วย Stable ID และ Soft Delete',
    group: 'masterData',
    Icon: Building2,
  },
  {
    id: 'master-curricula',
    labelEn: 'Curriculum Management',
    labelTh: 'จัดการข้อมูลหลักสูตร',
    pageTitle: 'จัดการข้อมูลหลักสูตร (Curriculum Management)',
    pageDescription: 'บริหารจัดการหลักสูตรแยกตามปีการศึกษา รองรับเปลี่ยนชื่อ/ย้ายคณะโดยไม่กระทบปีเก่า',
    group: 'masterData',
    Icon: BookOpen,
  },
  {
    id: 'master-instructors',
    labelEn: 'Instructor Management',
    labelTh: 'จัดการข้อมูลอาจารย์',
    pageTitle: 'จัดการข้อมูลอาจารย์ (Instructor Management)',
    pageDescription: 'ฐานข้อมูลกลางอาจารย์ ประวัติรายปี และการผูกอาจารย์เข้าหลักสูตรแบบ Many-to-Many',
    group: 'masterData',
    Icon: Users,
  },
  {
    id: 'system-admin',
    labelEn: 'User Management',
    labelTh: 'จัดการผู้ใช้งานและสิทธิ์',
    pageTitle: 'จัดการบัญชีผู้ใช้งาน (System Administration)',
    pageDescription: 'จัดการบัญชีผู้ใช้งาน บทบาท ขอบเขตสิทธิ์ และประวัติการใช้งาน (Firestore RBAC)',
    group: 'admin',
    Icon: Users,
  },
  {
    id: 'admin-roles',
    labelEn: 'Roles & Permissions',
    labelTh: 'กำหนดบทบาทและสิทธิ์',
    pageTitle: 'จัดการบทบาทและตารางสิทธิ์ (Role & Permission Matrix)',
    pageDescription: 'กำหนดสิทธิ์การทำงาน 13 หมวดหมู่ให้กับแต่ละบทบาทในระบบ RBAC',
    group: 'admin',
    Icon: ShieldCheck,
  },
  {
    id: 'admin-settings',
    labelEn: 'System Settings',
    labelTh: 'ตั้งค่าระบบและรายงาน',
    pageTitle: 'การตั้งค่าระบบกลาง (System Settings)',
    pageDescription: 'ตั้งค่าข้อมูลสถาบัน รูปแบบรายงาน Excel/PDF นโยบายไฟล์หลักฐาน และการแจ้งเตือน',
    group: 'admin',
    Icon: Settings,
  },
  {
    id: 'admin-audit',
    labelEn: 'Audit Logs',
    labelTh: 'บันทึกตรวจสอบรวม',
    pageTitle: 'บันทึกตรวจสอบรวมทุกโมดูล (Unified Audit Logs)',
    pageDescription: 'ค้นหา ตรวจสอบ และส่งออกประวัติการเปลี่ยนแปลงแบบแก้ไขไม่ได้ทุกโมดูล',
    group: 'admin',
    Icon: FileSearch,
  },
  {
    id: 'admin-backup',
    labelEn: 'Backup & Restore',
    labelTh: 'สำรองและกู้คืนข้อมูล',
    pageTitle: 'สำรองข้อมูลจริงและกู้คืนแบบควบคุม (Backup & Restore)',
    pageDescription: 'สร้างไฟล์สำรองข้อมูลจริงพร้อม SHA-256 Checksum ตรวจสอบคลังไฟล์ และกู้คืนแบบควบคุม',
    group: 'admin',
    Icon: DatabaseBackup,
  },
  {
    id: 'admin-health',
    labelEn: 'System Health',
    labelTh: 'สุขภาพและความสมบูรณ์ระบบ',
    pageTitle: 'สถานะสุขภาพระบบและตรวจสอบความสมบูรณ์ข้อมูล (System Health)',
    pageDescription: 'ตรวจสอบสถานะเซิร์ฟเวอร์ การเชื่อมต่อฐานข้อมูล คลังไฟล์จริง และความสอดคล้องของข้อมูล',
    group: 'admin',
    Icon: Activity,
  },
];

export interface AppShellProps {
  activeSection: NavigationSectionId;
  onSelectSection: (section: NavigationSectionId) => void;
  selectedYear: AcademicYearBE;
  onYearChange: (year: AcademicYearBE) => void;
  demoViewState: DemoViewState;
  onDemoViewStateChange: (state: DemoViewState) => void;
  showDemoStateSwitcher: boolean;
  userProfile: UserProfile;
  userScope: ResolvedUserScope;
  avatarUrl?: string | null;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

const DEMO_VIEW_OPTIONS: Array<{ id: DemoViewState; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'loading', label: 'Loading' },
  { id: 'empty', label: 'Empty' },
  { id: 'error', label: 'Error' },
];

export function AppShell({
  activeSection,
  onSelectSection,
  selectedYear,
  onYearChange,
  demoViewState,
  onDemoViewStateChange,
  showDemoStateSwitcher,
  userProfile,
  userScope,
  avatarUrl,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const permittedNavItems = NAV_ITEMS.filter((item) =>
    userScope.allowedSections.includes(item.id)
  );

  const currentNav =
    permittedNavItems.find((item) => item.id === activeSection) ??
    NAV_ITEMS.find((item) => item.id === activeSection) ??
    NAV_ITEMS[0];

  const executiveItems = permittedNavItems.filter(
    (item) => item.group === 'executive'
  );
  const indicatorItems = permittedNavItems.filter(
    (item) => item.group === 'indicators'
  );
  const performanceItems = permittedNavItems.filter(
    (item) => item.group === 'performance'
  );
  const evidenceItems = permittedNavItems.filter(
    (item) => item.group === 'evidence'
  );
  const masterDataItems = permittedNavItems.filter(
    (item) => item.group === 'masterData'
  );
  const adminItems = permittedNavItems.filter((item) => item.group === 'admin');
  const previewItems = permittedNavItems.filter(
    (item) => item.group === 'preview'
  );

  const isLiveFirestoreScreen =
    activeSection === 'university' ||
    activeSection === 'faculty' ||
    activeSection === 'curriculum' ||
    activeSection === 'comparison' ||
    activeSection === 'reports' ||
    activeSection === 'report-center' ||
    activeSection === 'system-admin' ||
    activeSection.startsWith('admin-') ||
    activeSection.startsWith('master-') ||
    activeSection === 'indicator-management' ||
    activeSection === 'target-management' ||
    activeSection === 'performance-recording' ||
    activeSection === 'excel-import' ||
    activeSection === 'evidence-management';

  const resolvedPhotoUrl =
    !avatarLoadError && (avatarUrl || userProfile.photoURL)
      ? (avatarUrl || userProfile.photoURL)
      : null;

  const handleNavClick = (id: NavigationSectionId) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const handleSignOutClick = async () => {
    setIsSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Identity */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-800 text-white"
          >
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900">
              Curriculum Quality Monitoring
            </p>
            <p className="truncate text-xs text-slate-500">
              ระบบติดตามคุณภาพหลักสูตร
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="ปิดเมนูนำทาง"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role-Filtered Navigation Links */}
      <nav
        aria-label="เมนูหลักของระบบตามสิทธิ์ผู้ใช้งาน"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {executiveItems.length > 0 && (
          <div>
            <p className="px-3 text-xs font-semibold text-slate-500">
              แดชบอร์ดผู้บริหาร
            </p>
            <ul className="mt-2 space-y-1">
              {executiveItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Indicator & Target Management (Module 4: Admin full CRUD, Executives Read-Only) */}
        {indicatorItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              ตัวชี้วัดและค่าเป้าหมาย
            </p>
            <ul className="mt-2 space-y-1">
              {indicatorItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Performance Recording & Excel Import (Module 5: Admin full CRUD/Import, Executives Read-Only scoped) */}
        {performanceItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              บันทึกผลการดำเนินงาน
            </p>
            <ul className="mt-2 space-y-1">
              {performanceItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Evidence & Document Management (Module 6: Admin full CRUD/Verify, Executives Read-Only scoped) */}
        {evidenceItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              เอกสารและหลักฐานประกอบ
            </p>
            <ul className="mt-2 space-y-1">
              {evidenceItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Master Data Management Submenu (Strictly visible only for Admin role) */}
        {masterDataItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              Master Data Management
            </p>
            <ul className="mt-2 space-y-1">
              {masterDataItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Admin Section (Strictly visible only for Admin role) */}
        {adminItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              การบริหารจัดการระบบ
            </p>
            <ul className="mt-2 space-y-1">
              {adminItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-teal-50 font-semibold text-teal-900'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-teal-700' : 'text-slate-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-tight">
                          {item.labelEn}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-[11px] font-normal ${
                            isActive ? 'text-teal-800/80' : 'text-slate-500'
                          }`}
                        >
                          {item.labelTh}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Future Module Previews allowed for this role */}
        {previewItems.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 text-xs font-semibold text-slate-500">
              โมดูลถัดไป (UI Preview)
            </p>
            <ul className="mt-2 space-y-1">
              {previewItems.map((item) => {
                const Icon = item.Icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-slate-100 font-semibold text-slate-900'
                          : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-slate-400"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm leading-tight">
                            {item.labelEn}
                          </span>
                          <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 whitespace-nowrap">
                            UI Preview
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] font-normal text-slate-500">
                          {item.labelTh} · {item.previewTag}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* Role & Scope Summary Footer */}
      <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
        <p className="font-semibold text-slate-800">
          {ROLE_LABELS_TH[userProfile.role]}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {userScope.isReadOnly
            ? 'สิทธิ์อ่านข้อมูลเท่านั้น (Read-only)'
            : 'สิทธิ์ผู้ดูแลระบบ (RBAC Admin)'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 print:bg-white">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:block print:hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เมนูนำทาง"
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
        >
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-72 print:pl-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            {/* Left: Mobile trigger + Page Title & Context */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="เปิดเมนูนำทาง"
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {currentNav.pageTitle}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {currentNav.pageDescription}
                </p>
              </div>
            </div>

            {/* Right: Shared Year Selector, Sample Data Indicator, Authenticated User & Sign Out */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {!isLiveFirestoreScreen && (
                <AcademicYearSelect
                  id="header-academic-year"
                  compact
                  value={selectedYear}
                  onChange={onYearChange}
                  className="w-40 sm:w-44"
                />
              )}

              {!isLiveFirestoreScreen && (
                <span
                  title="ตัวเลขแดชบอร์ดยังเป็นข้อมูลตัวอย่าง (Module 1) ขณะที่ระบบยืนยันตัวตน (Module 2) และ Master Data (Module 3) เชื่อมต่อ Firebase จริง"
                  className="hidden min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 whitespace-nowrap md:inline-flex"
                >
                  <Database aria-hidden="true" className="h-3.5 w-3.5 text-amber-700" />
                  <span>Demo data</span>
                </span>
              )}

              {/* Authenticated User Profile Block */}
              <div className="flex min-h-[40px] items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1">
                {resolvedPhotoUrl ? (
                  <img
                    src={resolvedPhotoUrl}
                    alt={`รูปโปรไฟล์ของ ${userProfile.displayName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarLoadError(true)}
                    className="h-7 w-7 shrink-0 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800"
                  >
                    <UserCircle2 className="h-4 w-4" />
                  </div>
                )}

                <div className="hidden min-w-0 leading-tight sm:block">
                  <p className="max-w-[150px] truncate text-xs font-semibold text-slate-900">
                    {userProfile.displayName}
                  </p>
                  <p className="max-w-[150px] truncate text-[11px] text-teal-800">
                    {ROLE_LABELS_TH[userProfile.role]}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSignOutClick()}
                  disabled={isSigningOut}
                  aria-label="ออกจากระบบ"
                  className="ml-1 inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>ออกจากระบบ</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {/* Unobtrusive Demo State Preview Bar on Executive Screens */}
          {showDemoStateSwitcher && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                <span className="font-semibold text-slate-800">
                  Demo State Preview
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  สลับตรวจสอบสถานะหน้าจอ (ปีการศึกษา{' '}
                  <span className="font-medium text-slate-800 tabular-nums">
                    {selectedYear}
                  </span>
                  )
                </span>
              </div>

              <div
                role="group"
                aria-label="เลือกสถานะตัวอย่างเพื่อทดสอบการแสดงผล"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              >
                {DEMO_VIEW_OPTIONS.map((option) => {
                  const isSelected = demoViewState === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onDemoViewStateChange(option.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-white text-blue-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
