import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  HelpCircle,
  Lock,
  MinusCircle,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { CLOSED_YEAR_ERROR_TH } from '../../lib/performanceService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { AcademicYearDoc } from '../../types/masterData';
import type {
  PerformanceEvaluationStatus,
  PerformanceRecordStatus,
} from '../../types/performance';

export function EvaluationStatusBadge({
  status,
}: {
  status: PerformanceEvaluationStatus;
}) {
  switch (status) {
    case 'Achieved':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
          <span>บรรลุเป้าหมาย (Achieved)</span>
        </span>
      );
    case 'Not Achieved':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
          <XCircle aria-hidden="true" className="h-3.5 w-3.5 text-rose-600" />
          <span>ไม่บรรลุเป้าหมาย (Not Achieved)</span>
        </span>
      );
    case 'Target Not Set':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
          <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 text-amber-600" />
          <span>ยังไม่ได้กำหนดเป้าหมาย</span>
        </span>
      );
    case 'Not Applicable':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
          <MinusCircle aria-hidden="true" className="h-3.5 w-3.5 text-slate-500" />
          <span>ไม่เกี่ยวข้อง (N/A)</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap">
          <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
          <span>ยังไม่บันทึกผล (Pending)</span>
        </span>
      );
  }
}

export function RecordWorkflowBadge({
  status,
}: {
  status: PerformanceRecordStatus;
}) {
  switch (status) {
    case 'Submitted':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900 whitespace-nowrap">
          <CheckCircle2 aria-hidden="true" className="h-3 w-3 text-teal-700" />
          <span>Submitted</span>
        </span>
      );
    case 'PendingReview':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800 whitespace-nowrap">
          <Clock aria-hidden="true" className="h-3 w-3 text-blue-700" />
          <span>รอตรวจสอบ</span>
        </span>
      );
    case 'Returned':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
          <RotateCcw aria-hidden="true" className="h-3 w-3 text-rose-700" />
          <span>ส่งกลับแก้ไข</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
          <FileEdit aria-hidden="true" className="h-3 w-3 text-slate-500" />
          <span>Draft</span>
        </span>
      );
  }
}

export function ClosedYearPerformanceBanner({
  yearDoc,
}: {
  yearDoc: AcademicYearDoc;
}) {
  if (yearDoc.status !== 'Closed') return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3.5 text-sm text-slate-800"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
          <Lock aria-hidden="true" className="h-4 w-4" />
        </div>
        <div>
          <p className="font-bold text-slate-900">{CLOSED_YEAR_ERROR_TH}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            ปีการศึกษา พ.ศ. {yearDoc.academicYearId} อยู่ในสถานะปิดทั้งปี (Whole-Year Closed) ระบบล็อกการเพิ่ม แก้ไข นำเข้า Excel และการเปลี่ยนสถานะข้อมูลทั้งหมด
            เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเปิดปีการศึกษาใหม่พร้อมระบุเหตุผลได้ที่เมนู{' '}
            <span className="font-semibold text-slate-800">
              Academic Year Management
            </span>
          </p>
        </div>
      </div>
      {yearDoc.closedAt && (
        <span className="text-xs text-slate-500 tabular-nums">
          ปิดเมื่อ {formatThaiDateTime(yearDoc.closedAt)}
        </span>
      )}
    </div>
  );
}

export { Send };
