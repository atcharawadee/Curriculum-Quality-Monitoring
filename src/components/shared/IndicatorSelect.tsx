import { SlidersHorizontal } from 'lucide-react';
import { INDICATORS } from '../../data/demoData';
import type { IndicatorDefinition } from '../../types/curriculum';

export interface IndicatorSelectProps {
  value: string;
  onChange: (indicatorId: string) => void;
  indicators?: IndicatorDefinition[];
  id?: string;
  label?: string;
  className?: string;
}

export function IndicatorSelect({
  value,
  onChange,
  indicators = INDICATORS,
  id = 'indicator-select',
  label = 'ตัวชี้วัดคุณภาพ',
  className = '',
}: IndicatorSelectProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium text-slate-600 whitespace-nowrap">
        {label}
      </label>
      <div className="relative inline-flex items-center">
        <SlidersHorizontal
          aria-hidden="true"
          className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500"
        />
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[40px] w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 focus:border-blue-600 focus:outline-none"
        >
          {indicators.map((ind) => (
            <option key={ind.id} value={ind.id}>
              {ind.code} · {ind.nameTh} ({ind.unitTh})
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
