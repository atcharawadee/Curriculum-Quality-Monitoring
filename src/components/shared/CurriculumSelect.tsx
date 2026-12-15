import { BookOpen } from 'lucide-react';
import { CURRICULA, FACULTIES } from '../../data/demoData';

export interface CurriculumSelectProps {
  value: string;
  onChange: (curriculumId: string) => void;
  facultyIdFilter?: string;
  allowedCurriculumIds?: string[];
  id?: string;
  label?: string;
  className?: string;
}

export function CurriculumSelect({
  value,
  onChange,
  facultyIdFilter,
  allowedCurriculumIds,
  id = 'curriculum-select',
  label = 'หลักสูตร',
  className = '',
}: CurriculumSelectProps) {
  const facultiesToRender = facultyIdFilter
    ? FACULTIES.filter((f) => f.id === facultyIdFilter)
    : FACULTIES;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium text-slate-600 whitespace-nowrap">
        {label}
      </label>
      <div className="relative inline-flex items-center">
        <BookOpen
          aria-hidden="true"
          className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500"
        />
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[40px] w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 focus:border-blue-600 focus:outline-none"
        >
          {facultiesToRender.map((faculty) => {
            const facultyCurricula = CURRICULA.filter(
              (c) =>
                c.facultyId === faculty.id &&
                (!allowedCurriculumIds || allowedCurriculumIds.includes(c.id))
            );
            if (facultyCurricula.length === 0) return null;
            return (
              <optgroup key={faculty.id} label={`${faculty.code} — ${faculty.nameTh}`}>
                {facultyCurricula.map((curriculum) => (
                  <option key={curriculum.id} value={curriculum.id}>
                    {curriculum.code} · {curriculum.nameTh}
                  </option>
                ))}
              </optgroup>
            );
          })}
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
