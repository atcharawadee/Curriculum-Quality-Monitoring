import {
  Archive,
  CheckCircle2,
  Clock,
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Lock,
  MinusCircle,
  Presentation,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Slash,
} from 'lucide-react';
import {
  EVIDENCE_COMPLETENESS_LABELS_TH,
  EVIDENCE_STATUS_LABELS_TH,
  type EvidenceCompletenessStatus,
  type EvidenceStatus,
} from '../../types/evidence';

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  switch (status) {
    case 'Verified':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
          <ShieldCheck className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH[status]}</span>
        </span>
      );
    case 'Submitted':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
          <Send className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH[status]}</span>
        </span>
      );
    case 'Returned':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
          <RotateCcw className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH[status]}</span>
        </span>
      );
    case 'Archived':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
          <Archive className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH[status]}</span>
        </span>
      );
    case 'Inactive':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 line-through">
          <Slash className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH[status]}</span>
        </span>
      );
    case 'Draft':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
          <Clock className="h-3 w-3 shrink-0" />
          <span>{EVIDENCE_STATUS_LABELS_TH.Draft}</span>
        </span>
      );
  }
}

export function EvidenceCompletenessBadge({
  status,
  count,
  compact = false,
}: {
  status: EvidenceCompletenessStatus;
  count?: number;
  compact?: boolean;
}) {
  const countSuffix =
    typeof count === 'number' && count > 0 ? ` (${count})` : '';

  switch (status) {
    case 'Evidence Verified':
      return (
        <span
          title={EVIDENCE_COMPLETENESS_LABELS_TH[status]}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span>
            {compact ? 'Verified' : 'Evidence Verified'}
            {countSuffix}
          </span>
        </span>
      );
    case 'Evidence Pending':
      return (
        <span
          title={EVIDENCE_COMPLETENESS_LABELS_TH[status]}
          className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
        >
          <Clock className="h-3 w-3 shrink-0" />
          <span>
            {compact ? 'Pending' : 'Evidence Pending'}
            {countSuffix}
          </span>
        </span>
      );
    case 'Evidence Available':
      return (
        <span
          title={EVIDENCE_COMPLETENESS_LABELS_TH[status]}
          className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800"
        >
          <FileText className="h-3 w-3 shrink-0" />
          <span>
            {compact ? 'Available' : 'Evidence Available'}
            {countSuffix}
          </span>
        </span>
      );
    case 'Not Required':
      return (
        <span
          title={EVIDENCE_COMPLETENESS_LABELS_TH[status]}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
        >
          <MinusCircle className="h-3 w-3 shrink-0" />
          <span>{compact ? 'Not Required' : 'ไม่บังคับแนบ'}</span>
        </span>
      );
    case 'Evidence Missing':
    default:
      return (
        <span
          title={EVIDENCE_COMPLETENESS_LABELS_TH[status]}
          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
        >
          <ShieldAlert className="h-3 w-3 shrink-0" />
          <span>{compact ? 'Missing (0)' : 'Evidence Missing (0)'}</span>
        </span>
      );
  }
}

export function FileTypeIconBadge({ extension }: { extension: string }) {
  const ext = extension.toLowerCase();
  const label = ext.replace('.', '').toUpperCase() || 'FILE';

  if (ext === '.pdf') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
        <FileText className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (ext === '.xls' || ext === '.xlsx' || ext === '.csv') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
        <FileSpreadsheet className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (ext === '.doc' || ext === '.docx' || ext === '.txt') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
        <FileText className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (ext === '.ppt' || ext === '.pptx') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-orange-200 bg-orange-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-700">
        <Presentation className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-700">
        <ImageIcon className="h-3 w-3" />
        {label}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
      <File className="h-3 w-3" />
      {label}
    </span>
  );
}

export function ClosedYearEvidenceBanner({
  academicYearId,
}: {
  academicYearId: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
      <div>
        <p className="font-bold">
          ปีการศึกษา พ.ศ. {academicYearId} ปิดการใช้งานแล้ว (Closed Academic Year)
        </p>
        <p className="mt-0.5 text-amber-900">
          เอกสารหลักฐานของปีการศึกษานี้ถูกล็อกเป็นแบบอ่านอย่างเดียว (Read-Only)
          สามารถเปิดดู ดาวน์โหลด และตรวจสอบประวัติได้ แต่ไม่อนุญาตให้อัปโหลดเอกสารใหม่
          อัปโหลดเวอร์ชันใหม่ แก้ไข เชื่อมโยง หรือเปลี่ยนสถานะจนกว่าผู้ดูแลระบบจะ Reopen ปีการศึกษา
        </p>
      </div>
    </div>
  );
}
