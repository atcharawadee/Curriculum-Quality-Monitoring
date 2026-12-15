import { AlertTriangle, RotateCcw } from 'lucide-react';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'ไม่สามารถแสดงข้อมูลได้ในขณะนี้ (ตัวอย่างสถานะข้อผิดพลาด)',
  description = 'นี่คือตัวอย่างการแสดงผลเมื่อเกิดข้อผิดพลาดในการโหลดข้อมูล ในโมดูลถัดไปจะเชื่อมโยงกับการจัดการข้อผิดพลาดจากแหล่งข้อมูลจริงและสิทธิ์การเข้าถึง',
  actionLabel = 'กลับสู่โหมดแสดงผลปกติ',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
      >
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
