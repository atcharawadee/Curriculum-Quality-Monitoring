import {
  AlertCircle,
  CheckCircle2,
  CircleSlash,
  Clock,
  MinusCircle,
} from 'lucide-react';
import type { DataStatus } from '../../types/curriculum';

export interface StatusBadgeProps {
  status: DataStatus;
  showEnglish?: boolean;
  className?: string;
}

export const STATUS_META: Record<
  DataStatus,
  {
    labelTh: string;
    labelEn: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    barColor: string;
    Icon: typeof CheckCircle2;
  }
> = {
  available: {
    labelTh: 'มีข้อมูล',
    labelEn: 'Available',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-800',
    borderClass: 'border-teal-200',
    barColor: '#0D9488',
    Icon: CheckCircle2,
  },
  zero: {
    labelTh: 'ค่าเป็น 0',
    labelEn: 'Verified Zero',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    barColor: '#0284C7',
    Icon: MinusCircle,
  },
  missing: {
    labelTh: 'ขาดข้อมูล',
    labelEn: 'Missing',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
    barColor: '#E11D48',
    Icon: AlertCircle,
  },
  pending: {
    labelTh: 'รอดำเนินการ',
    labelEn: 'Pending',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    barColor: '#D97706',
    Icon: Clock,
  },
  not_applicable: {
    labelTh: 'ไม่เกี่ยวข้อง',
    labelEn: 'N/A',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    barColor: '#64748B',
    Icon: CircleSlash,
  },
};

export function StatusBadge({
  status,
  showEnglish = false,
  className = '',
}: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.labelTh}</span>
      {showEnglish && (
        <span className="opacity-75 font-normal">({meta.labelEn})</span>
      )}
    </span>
  );
}
