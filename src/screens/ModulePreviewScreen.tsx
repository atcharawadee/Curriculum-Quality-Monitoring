import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { DataSourceNote } from '../components/shared/DataSourceNote';

export type PreviewModuleId = 'reports' | 'data-management' | 'system-admin';

export interface ModulePreviewScreenProps {
  moduleId: PreviewModuleId;
  onReturnToOverview: () => void;
}

interface PreviewConfig {
  titleTh: string;
  titleEn: string;
  plannedModule: string;
  summaryTh: string;
  plannedFeatures: string[];
  disabledActions: string[];
  Icon: typeof FileSpreadsheet;
}

const PREVIEW_CONFIGS: Record<PreviewModuleId, PreviewConfig> = {
  reports: {
    titleTh: 'รายงานและการวิเคราะห์',
    titleEn: 'Reports & Analytics',
    plannedModule: 'Module 7 — Comparison & Reports',
    summaryTh:
      'หน้านี้เป็นโครงร่างนำทาง (UI Preview) สำหรับโมดูลรายงานผู้บริหาร การส่งออกเอกสาร PDF/Excel ตามแนวทางที่ได้รับอนุมัติ และรายงานความครบถ้วนของข้อมูล ยังไม่เปิดใช้งานใน Module 1',
    plannedFeatures: [
      'รายงานสรุปคุณภาพหลักสูตรรายปีการศึกษา (ระดับมหาวิทยาลัย คณะ และหลักสูตร)',
      'รายงานเปรียบเทียบ 2–5 หลักสูตรพร้อมตารางรายละเอียดและแหล่งที่มาข้อมูล',
      'ส่งออกไฟล์ PDF / Excel ตามรูปแบบที่ผ่านการยืนยันขอบเขต (Open Decision O-07)',
      'รายงานตรวจสอบความครบถ้วนของข้อมูล (Data Quality & Missing Data Report)',
    ],
    disabledActions: ['ส่งออกรายงาน PDF (UI Preview)', 'ดาวน์โหลดไฟล์ Excel (UI Preview)'],
    Icon: FileSpreadsheet,
  },
  'data-management': {
    titleTh: 'จัดการและนำเข้าข้อมูล',
    titleEn: 'Data Management & Import Center',
    plannedModule: 'Modules 3–5 — Master Data, Indicators & Data Import Center',
    summaryTh:
      'หน้านี้เป็นโครงร่างนำทาง (UI Preview) สำหรับศูนย์นำเข้าไฟล์ Excel/CSV การจัดการข้อมูลหลัก (คณะ หลักสูตร อาจารย์) และการกำหนดตัวชี้วัดพร้อมเป้าหมายแยกแต่ละระดับ ยังไม่มีการเชื่อมต่อฐานข้อมูลหรือการนำเข้าไฟล์จริงใน Module 1',
    plannedFeatures: [
      'ศูนย์นำเข้าข้อมูลรองรับทั้งไฟล์ Excel หลายชีต (Single Workbook) และหลายไฟล์แยกหมวดหมู่',
      'ขั้นตอนการจับคู่คอลัมน์ ตรวจสอบความถูกต้อง แสดงตัวอย่างก่อนบันทึก และดาวน์โหลดรายงานข้อผิดพลาด',
      'จัดการข้อมูลหลักของปีการศึกษา (เปิด/ปิด/เปิดใหม่ทั้งปีการศึกษา) คณะ และหลักสูตรด้วยรหัสคงที่',
      'กำหนดตัวชี้วัดแบบไดนามิกและเป้าหมายอิสระระดับมหาวิทยาลัย คณะ และหลักสูตร',
    ],
    disabledActions: [
      'อัปโหลดไฟล์ Excel / CSV (UI Preview)',
      'เพิ่มตัวชี้วัดคุณภาพใหม่ (UI Preview)',
    ],
    Icon: CalendarClock,
  },
  'system-admin': {
    titleTh: 'ตั้งค่าและสิทธิ์ผู้ใช้งาน',
    titleEn: 'System Administration',
    plannedModule: 'Modules 2–4 & 8 — Authentication, RBAC & Audit Logs',
    summaryTh:
      'หน้านี้เป็นโครงร่างนำทาง (UI Preview) สำหรับการจัดการรายชื่อผู้ใช้ที่ได้รับอนุญาต (Allowlist) บทบาท 4 ระดับ ขอบเขตข้อมูล และบันทึกการตรวจสอบ (Audit Logs) ยังไม่มีการเปิดใช้งาน Firebase Authentication หรือ Security Rules ใน Module 1',
    plannedFeatures: [
      'จัดการ Allowlist ผู้ใช้งานผ่าน Google Sign-In (Firebase Authentication)',
      'กำหนดบทบาท 4 ระดับ: University Executive, Faculty Executive, Curriculum Executive และ Admin',
      'กำหนดขอบเขตคณะ/หลักสูตรที่แต่ละผู้ใช้มีสิทธิ์เข้าถึง พร้อมบังคับใช้ด้วย Firestore Security Rules',
      'บันทึกประวัติการปิด/เปิดปีการศึกษาและการเปลี่ยนแปลงสำคัญในระบบ (Audit Trail)',
    ],
    disabledActions: [
      'เพิ่มผู้ใช้งานใน Allowlist (UI Preview)',
      'จัดการสถานะปีการศึกษา (UI Preview)',
    ],
    Icon: ShieldCheck,
  },
};

export function ModulePreviewScreen({
  moduleId,
  onReturnToOverview,
}: ModulePreviewScreenProps) {
  const config = PREVIEW_CONFIGS[moduleId];
  const Icon = config.Icon;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600"
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-blue-700">
                UI Preview · กำหนดพัฒนาใน {config.plannedModule}
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                {config.titleTh} ({config.titleEn})
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                {config.summaryTh}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onReturnToOverview}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>กลับสู่หน้าหลักตามสิทธิ์ของท่าน</span>
          </button>
        </div>

        {/* Planned Capabilities List */}
        <div className="mt-6 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-semibold text-slate-900">
            ขอบเขตความสามารถที่วางแผนไว้ตาม Project Blueprint
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {config.plannedFeatures.map((feature, index) => (
              <li
                key={index}
                className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 text-sm text-slate-700"
              >
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Explicitly Disabled Preview Controls */}
        <div className="mt-6 border-t border-slate-200 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                การดำเนินการที่ยังไม่เปิดใช้งานใน Module 1
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                ปุ่มด้านล่างถูกปิดการใช้งานอย่างชัดเจนเพื่อไม่ให้เกิดความเข้าใจผิดว่าระบบเชื่อมต่อฐานข้อมูลหรือส่งออกไฟล์ได้แล้ว
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {config.disabledActions.map((label) => (
                <button
                  key={label}
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex min-h-[40px] cursor-not-allowed items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <DataSourceNote
        compact
        additionalNote="Module 1 ครอบคลุมเฉพาะโครงสร้างพื้นฐาน UI และหน้าจอผู้บริหาร 4 หน้าหลักด้วยข้อมูลตัวอย่างเท่านั้น"
      />
    </div>
  );
}
