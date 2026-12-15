import { Calendar } from 'lucide-react';
import { ACADEMIC_YEARS } from '../../data/demoData';
import type { AcademicYearBE } from '../../types/curriculum';

export interface AcademicYearSelectProps {
  value: AcademicYearBE;
  onChange: (year: AcademicYearBE) => void;
  id?: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function AcademicYearSelect({
  value,
  onChange,
  id = 'academic-year-select',
  label = 'ปีการศึกษา (พ.ศ.)',
  compact = false,
  className = '',
}: AcademicYearSelectProps) {
  return (
    <div className={`flex ${compact ? 'items-center gap-2' : 'flex-col gap-1.5'} ${className}`}>
      <label
        htmlFor={id}
        className={
          compact
            ? 'sr-only'
            : 'text-xs font-medium text-slate-600 whitespace-nowrap'
        }
      >
        {label}
      </label>
      <div className="relative inline-flex items-center">
        <Calendar
          aria-hidden="true"
          className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500"
        />
        <select
          id={id}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(Number(e.target.value) as AcademicYearBE)}
          className="min-h-[40px] w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 focus:border-blue-600 focus:outline-none tabular-nums"
        >
          {ACADEMIC_YEARS.map((item) => (
            <option key={item.year} value={item.year}>
              {item.labelTh}
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 text-xs text-slate-500"
        >
          ▾
        </span>
      </div>
    </div>
  );
}
