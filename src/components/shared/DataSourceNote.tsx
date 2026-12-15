import { Database, Info } from 'lucide-react';
import { DEMO_DATA_BANNER_TEXT } from '../../data/demoData';

export interface DataSourceNoteProps {
  title?: string;
  sourceSummary?: string;
  lastUpdatedTh?: string;
  additionalNote?: string;
  compact?: boolean;
}

export function DataSourceNote({
  title = DEMO_DATA_BANNER_TEXT,
  sourceSummary = 'ชุดข้อมูลจำลองภายในเครื่อง (Local Demo Dataset) สำหรับ Module 1 — Foundation & UI Design',
  lastUpdatedTh,
  additionalNote,
  compact = false,
}: DataSourceNoteProps) {
  if (compact) {
    return (
      <div
        role="note"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <Database aria-hidden="true" className="h-3.5 w-3.5 text-blue-700" />
          {title}
        </span>
        {lastUpdatedTh && (
          <>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums">อัปเดตตัวอย่าง: {lastUpdatedTh}</span>
          </>
        )}
        {additionalNote && (
          <>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{additionalNote}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="แหล่งที่มาและความสดใหม่ของข้อมูล"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-700"
        >
          <Database className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {sourceSummary}
          </p>
          {lastUpdatedTh && (
            <p className="mt-2 text-xs text-slate-500 tabular-nums">
              วันที่อัปเดตข้อมูลตัวอย่าง: <span className="font-medium text-slate-700">{lastUpdatedTh}</span>
            </p>
          )}
          {additionalNote && (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
              <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
              <span>{additionalNote}</span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
