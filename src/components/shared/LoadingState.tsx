export interface LoadingStateProps {
  label?: string;
  rows?: number;
}

export function LoadingState({
  label = 'กำลังโหลดโครงร่างข้อมูลตัวอย่าง...',
  rows = 4,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-6"
    >
      <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs font-medium text-blue-900">
        <span>{label}</span>
        <span className="text-blue-700">UI Loading State Preview</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-20 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3"
            >
              <div className="h-4 w-2/5 rounded bg-slate-200" />
              <div className="h-4 w-1/5 rounded bg-slate-100" />
              <div className="h-4 w-1/6 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
