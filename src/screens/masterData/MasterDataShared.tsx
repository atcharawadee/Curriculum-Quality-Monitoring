import {
  CheckCircle2,
  History,
  Lock,
  PauseCircle,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type {
  AcademicYearDoc,
  AcademicYearStatus,
  MasterAuditLogDoc,
} from '../../types/masterData';

export function AcademicYearStatusBadge({
  status,
}: {
  status: AcademicYearStatus;
}) {
  if (status === 'Closed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 whitespace-nowrap">
        <Lock aria-hidden="true" className="h-3.5 w-3.5 text-slate-600" />
        <span>Closed (ปิดปีการศึกษาแล้ว)</span>
      </span>
    );
  }
  if (status === 'Reopened') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 whitespace-nowrap">
        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5 text-amber-700" />
        <span>Reopened (เปิดใช้งานใหม่)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900 whitespace-nowrap">
      <Unlock aria-hidden="true" className="h-3.5 w-3.5 text-teal-700" />
      <span>Open (เปิดใช้งาน)</span>
    </span>
  );
}

export function ActiveStatusBadge({ isActive }: { isActive: boolean }) {
  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
        <span>Active (ใช้งาน)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
      <PauseCircle aria-hidden="true" className="h-3.5 w-3.5 text-slate-500" />
      <span>Inactive (ปิดใช้งาน)</span>
    </span>
  );
}

export function ClosedYearLockBanner({ yearDoc }: { yearDoc: AcademicYearDoc }) {
  if (yearDoc.status !== 'Closed') return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-300 bg-slate-100/90 px-4 py-3 text-sm text-slate-800"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
          <Lock aria-hidden="true" className="h-4 w-4" />
        </div>
        <div>
          <p className="font-semibold text-slate-900">
            ปีการศึกษา พ.ศ. {yearDoc.academicYearId} อยู่ในสถานะปิดทั้งปี (Whole-Year Closed)
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            ระบบล็อกการเพิ่ม แก้ไข หรือเปลี่ยนสถานะคณะ หลักสูตร ข้อมูลอาจารย์ประจำปี และการกำหนดอาจารย์เข้าหลักสูตรสำหรับปีนี้ทั้งระบบ
            หากจำเป็นต้องแก้ไข กรุณาไปที่เมนู <span className="font-semibold text-slate-800">Academic Year Management</span> เพื่อเปิดปีการศึกษาใหม่ (Reopen) พร้อมระบุเหตุผล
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

const AUDIT_ACTION_BADGE_MAP: Record<string, { label: string; className: string }> = {
  CREATE: {
    label: 'CREATE',
    className: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  UPDATE: {
    label: 'UPDATE',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  DEACTIVATE: {
    label: 'DEACTIVATE',
    className: 'border-slate-300 bg-slate-100 text-slate-700',
  },
  REACTIVATE: {
    label: 'REACTIVATE',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  CLOSE_YEAR: {
    label: 'CLOSE YEAR',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  REOPEN_YEAR: {
    label: 'REOPEN YEAR',
    className: 'border-amber-200 bg-amber-50 text-amber-900',
  },
};

export function AuditLogListPanel({
  logs,
  emptyMessage = 'ยังไม่มีประวัติการเปลี่ยนแปลงในรายการนี้',
}: {
  logs: MasterAuditLogDoc[];
  emptyMessage?: string;
}) {
  if (logs.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
      {logs.map((log) => {
        const badge = AUDIT_ACTION_BADGE_MAP[log.action] ?? {
          label: log.action,
          className: 'border-slate-200 bg-slate-50 text-slate-700',
        };
        return (
          <div key={log.id} className="px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                >
                  <History aria-hidden="true" className="h-3 w-3" />
                  {badge.label}
                </span>
                <span className="font-medium text-slate-900">{log.summary}</span>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {formatThaiDateTime(log.createdAt)}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
              <span>ผู้ดำเนินการ: {log.actorEmail || log.actorUid}</span>
              {log.academicYearId && (
                <span className="tabular-nums">ปีการศึกษา {log.academicYearId}</span>
              )}
              {log.reason && (
                <span className="font-medium text-amber-800">
                  เหตุผล: {log.reason}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
