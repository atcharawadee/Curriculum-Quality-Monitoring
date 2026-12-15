import React, { useMemo } from 'react';
import { Filter, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { AnalyticsDataset, AnalyticsStatusKey } from '../../types/analytics';
import type { ResolvedUserScope } from '../../types/auth';
import type { EvidenceCompletenessStatus } from '../../types/evidence';
import type { IndicatorOrgLevel } from '../../types/indicatorTarget';
import type { ReportFilterState, ReportTemplateId } from '../../types/module8';
import type { PerformanceRecordStatus } from '../../types/performance';

interface ReportFilterBarProps {
  dataset: AnalyticsDataset;
  scope: ResolvedUserScope;
  templateId: ReportTemplateId;
  filters: ReportFilterState;
  onChange: (next: ReportFilterState) => void;
  onReset: () => void;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  dataset,
  scope,
  templateId,
  filters,
  onChange,
  onReset,
}) => {
  const sortedYears = useMemo(
    () => [...dataset.academicYears].sort((a, b) => b.year - a.year),
    [dataset.academicYears]
  );

  // RBAC-scoped faculties for selected year
  const availableFaculties = useMemo(() => {
    const yearFacs = dataset.facultyYearRecords.filter(
      (f) => f.academicYearId === filters.academicYearId && f.isActive
    );
    if (scope.role === 'admin' || scope.role === 'universityExecutive') {
      return yearFacs;
    }
    return yearFacs.filter((f) => scope.allowedFacultyIds.includes(f.facultyId));
  }, [dataset.facultyYearRecords, filters.academicYearId, scope]);

  // RBAC-scoped curricula filtered by selected faculty (if any)
  const availableCurricula = useMemo(() => {
    const yearCurs = dataset.curriculumYearRecords.filter(
      (c) =>
        c.academicYearId === filters.academicYearId &&
        c.isActive &&
        (filters.facultyIds.length === 0 ||
          filters.facultyIds.includes(c.facultyId))
    );
    if (scope.role === 'admin' || scope.role === 'universityExecutive') {
      return yearCurs;
    }
    if (scope.role === 'facultyExecutive') {
      return yearCurs.filter((c) => scope.allowedFacultyIds.includes(c.facultyId));
    }
    return yearCurs.filter((c) =>
      scope.allowedCurriculumIds.includes(c.curriculumId)
    );
  }, [
    dataset.curriculumYearRecords,
    filters.academicYearId,
    filters.facultyIds,
    scope,
  ]);

  const indicatorCategories = useMemo(() => {
    const set = new Set<string>();
    for (const c of dataset.indicatorCategories) {
      if (c.isActive) set.add(c.name);
    }
    for (const i of dataset.indicators) {
      if (i.status === 'active' && i.category) set.add(i.category);
    }
    return Array.from(set).sort();
  }, [dataset.indicatorCategories, dataset.indicators]);

  const activeIndicators = useMemo(
    () =>
      dataset.indicators
        .filter(
          (i) =>
            i.status === 'active' &&
            (filters.indicatorCategory === 'ALL' ||
              i.category === filters.indicatorCategory)
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [dataset.indicators, filters.indicatorCategory]
  );

  const activePublicationCategories = useMemo(
    () =>
      dataset.publicationCategories
        .filter((c) => c.status === 'active')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [dataset.publicationCategories]
  );

  const yearPeriods = useMemo(
    () =>
      dataset.reportingPeriods.filter(
        (p) => p.academicYearId === filters.academicYearId
      ),
    [dataset.reportingPeriods, filters.academicYearId]
  );

  const allowedLevels: Array<{ value: 'ALL' | IndicatorOrgLevel; label: string }> =
    useMemo(() => {
      if (scope.role === 'admin' || scope.role === 'universityExecutive') {
        return [
          { value: 'ALL', label: 'ทุกระดับองค์กร' },
          { value: 'UNIVERSITY', label: 'ระดับมหาวิทยาลัย' },
          { value: 'FACULTY', label: 'ระดับคณะ' },
          { value: 'CURRICULUM', label: 'ระดับหลักสูตร' },
        ];
      }
      if (scope.role === 'facultyExecutive') {
        return [
          { value: 'ALL', label: 'ระดับคณะและหลักสูตรในสังกัด' },
          { value: 'FACULTY', label: 'ระดับคณะ' },
          { value: 'CURRICULUM', label: 'ระดับหลักสูตร' },
        ];
      }
      return [{ value: 'CURRICULUM', label: 'ระดับหลักสูตร' }];
    }, [scope.role]);

  const toggleComparisonYear = (yearId: string) => {
    const exists = filters.comparisonYearIds.includes(yearId);
    const next = exists
      ? filters.comparisonYearIds.filter((y) => y !== yearId)
      : [...filters.comparisonYearIds, yearId];
    onChange({ ...filters, comparisonYearIds: next });
  };

  const toggleMultiCurriculum = (curriculumId: string) => {
    const exists = filters.curriculumIds.includes(curriculumId);
    const next = exists
      ? filters.curriculumIds.filter((c) => c !== curriculumId)
      : [...filters.curriculumIds, curriculumId];
    onChange({ ...filters, curriculumIds: next });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.level !== 'ALL') count += 1;
    if (filters.facultyIds.length > 0) count += 1;
    if (filters.curriculumIds.length > 0) count += 1;
    if (filters.indicatorCategory !== 'ALL') count += 1;
    if (filters.indicatorId !== 'ALL') count += 1;
    if (filters.publicationCategoryId !== 'ALL') count += 1;
    if (filters.performanceStatus !== 'ALL') count += 1;
    if (filters.evidenceStatus !== 'ALL') count += 1;
    if (filters.reportingPeriodId !== 'ALL') count += 1;
    if (filters.verificationStatus !== 'ALL') count += 1;
    return count;
  }, [filters]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              ตัวกรองรายงาน (Report Filters)
            </h3>
            <p className="text-xs text-slate-500">
              ตัวเลือกทั้งหมดดึงจากฐานข้อมูลจริงและจำกัดตามสิทธิ์การใช้งานของคุณ ({scope.role})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 text-xs font-medium">
              <Filter className="w-3.5 h-3.5" />
              กรองอยู่ {activeFilterCount} เงื่อนไข
            </span>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            ล้างตัวกรอง (Clear Filters)
          </button>
        </div>
      </div>

      {/* Primary 11 Filters Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Academic Year (พ.ศ.) */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            1. ปีการศึกษา (พ.ศ.)
          </label>
          <select
            value={filters.academicYearId}
            onChange={(e) =>
              onChange({
                ...filters,
                academicYearId: e.target.value,
                reportingPeriodId: 'ALL',
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            {sortedYears.length === 0 && (
              <option value="">ยังไม่มีปีการศึกษาในระบบ</option>
            )}
            {sortedYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                พ.ศ. {y.year} ({y.status})
              </option>
            ))}
          </select>
        </div>

        {/* 2. Organizational Level */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            2. ระดับองค์กร (Level)
          </label>
          <select
            value={filters.level}
            onChange={(e) =>
              onChange({
                ...filters,
                level: e.target.value as 'ALL' | IndicatorOrgLevel,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            {allowedLevels.map((lv) => (
              <option key={lv.value} value={lv.value}>
                {lv.label}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Faculty */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            3. คณะ (Faculty)
          </label>
          <select
            value={filters.facultyIds[0] ?? 'ALL'}
            onChange={(e) => {
              const val = e.target.value;
              onChange({
                ...filters,
                facultyIds: val === 'ALL' ? [] : [val],
                curriculumIds: [],
              });
            }}
            disabled={scope.role === 'curriculumExecutive'}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
          >
            {(scope.role === 'admin' || scope.role === 'universityExecutive') && (
              <option value="ALL">ทุกคณะในระบบ</option>
            )}
            {availableFaculties.map((f) => (
              <option key={f.facultyId} value={f.facultyId}>
                {f.facultyCode} · {f.facultyNameTH}
              </option>
            ))}
          </select>
        </div>

        {/* 4. Curriculum */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            4. หลักสูตร (Curriculum)
          </label>
          <select
            value={
              templateId === 'comparative'
                ? 'MULTI'
                : filters.curriculumIds[0] ?? 'ALL'
            }
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'MULTI') return;
              onChange({
                ...filters,
                curriculumIds: val === 'ALL' ? [] : [val],
              });
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            {templateId === 'comparative' ? (
              <option value="MULTI">
                เลือกหลายหลักสูตรด้านล่าง ({filters.curriculumIds.length || 'อัตโนมัติ'})
              </option>
            ) : (
              <>
                {scope.role !== 'curriculumExecutive' && (
                  <option value="ALL">ทุกหลักสูตรตามสิทธิ์</option>
                )}
                {availableCurricula.map((c) => (
                  <option key={c.curriculumId} value={c.curriculumId}>
                    {c.curriculumCode} · {c.curriculumNameTH}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        {/* 5. Indicator Category */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            5. หมวดตัวชี้วัด (Indicator Category)
          </label>
          <select
            value={filters.indicatorCategory}
            onChange={(e) =>
              onChange({
                ...filters,
                indicatorCategory: e.target.value,
                indicatorId: 'ALL',
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกหมวดตัวชี้วัด</option>
            {indicatorCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* 6. Specific Indicator */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            6. ตัวชี้วัด (Indicator)
          </label>
          <select
            value={filters.indicatorId}
            onChange={(e) => onChange({ ...filters, indicatorId: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกตัวชี้วัดที่ใช้งาน</option>
            {activeIndicators.map((ind) => (
              <option key={ind.indicatorId} value={ind.indicatorId}>
                {ind.indicatorCode} · {ind.indicatorName}
              </option>
            ))}
          </select>
        </div>

        {/* 7. Publication Type */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            7. ประเภทผลงานวิชาการ (Publication Type)
          </label>
          <select
            value={filters.publicationCategoryId}
            onChange={(e) =>
              onChange({ ...filters, publicationCategoryId: e.target.value })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกประเภทผลงานตีพิมพ์</option>
            {activePublicationCategories.map((cat) => (
              <option key={cat.categoryId} value={cat.categoryId}>
                {cat.categoryCode} · {cat.categoryName}
              </option>
            ))}
          </select>
        </div>

        {/* 8. Performance Status */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            8. สถานะผลประเมิน (Performance Status)
          </label>
          <select
            value={filters.performanceStatus}
            onChange={(e) =>
              onChange({
                ...filters,
                performanceStatus: e.target.value as 'ALL' | AnalyticsStatusKey,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกสถานะผลประเมิน</option>
            <option value="Achieved">บรรลุเป้าหมาย (Achieved)</option>
            <option value="Not Achieved">ยังไม่บรรลุเป้าหมาย (Not Achieved)</option>
            <option value="Pending">รอข้อมูลผลจริง (Pending)</option>
            <option value="Target Not Set">ยังไม่กำหนดเป้าหมาย (Target Not Set)</option>
          </select>
        </div>

        {/* 9. Evidence Status */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            9. สถานะความครบถ้วนหลักฐาน (Evidence)
          </label>
          <select
            value={filters.evidenceStatus}
            onChange={(e) =>
              onChange({
                ...filters,
                evidenceStatus: e.target.value as 'ALL' | EvidenceCompletenessStatus,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกสถานะหลักฐาน</option>
            <option value="Complete">หลักฐานครบถ้วน (Complete)</option>
            <option value="PendingVerification">รอตรวจหลักฐาน (Pending)</option>
            <option value="MissingEvidence">ขาดหลักฐานบังคับ (Missing)</option>
            <option value="NotRequired">ไม่บังคับแนบหลักฐาน (Optional)</option>
          </select>
        </div>

        {/* 10. Reporting Period */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            10. รอบการรายงาน (Reporting Period)
          </label>
          <select
            value={filters.reportingPeriodId}
            onChange={(e) =>
              onChange({ ...filters, reportingPeriodId: e.target.value })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกรอบการรายงาน (ล่าสุด)</option>
            <option value="ANNUAL">รายปี (Annual)</option>
            {yearPeriods.map((p) => (
              <option key={p.periodId} value={p.periodId}>
                {p.labelTh}
              </option>
            ))}
          </select>
        </div>

        {/* 11. Verification Status */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            11. สถานะการตรวจสอบบันทึก (Verification)
          </label>
          <select
            value={filters.verificationStatus}
            onChange={(e) =>
              onChange({
                ...filters,
                verificationStatus: e.target.value as
                  | 'ALL'
                  | PerformanceRecordStatus,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกสถานะบันทึก</option>
            <option value="Submitted">ยืนยันแล้ว (Submitted)</option>
            <option value="PendingReview">รอตรวจสอบ (PendingReview)</option>
            <option value="Draft">ฉบับร่าง (Draft)</option>
            <option value="Returned">ส่งคืนแก้ไข (Returned)</option>
          </select>
        </div>
      </div>

      {/* Multi-Year Picker for Historical & Comparative Reports */}
      {(templateId === 'historical' || templateId === 'comparative') &&
        sortedYears.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-700 mb-2">
              เลือกปีการศึกษา (พ.ศ.) สำหรับเปรียบเทียบข้ามปี:
            </div>
            <div className="flex flex-wrap gap-2">
              {sortedYears.map((y) => {
                const selected = filters.comparisonYearIds.includes(
                  y.academicYearId
                );
                return (
                  <button
                    key={y.academicYearId}
                    type="button"
                    onClick={() => toggleComparisonYear(y.academicYearId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    พ.ศ. {y.year} · {y.status}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* Multi-Curriculum Picker for Comparative Reports */}
      {templateId === 'comparative' && availableCurricula.length > 0 && (
        <div className="pt-3 border-t border-slate-100">
          <div className="text-xs font-medium text-slate-700 mb-2">
            เลือกหลักสูตรเพื่อเปรียบเทียบ (ภายในคณะเดียวกันหรือข้ามคณะ — ไม่เลือก = ใช้ 8 หลักสูตรแรก):
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
            {availableCurricula.map((c) => {
              const selected = filters.curriculumIds.includes(c.curriculumId);
              return (
                <button
                  key={c.curriculumId}
                  type="button"
                  onClick={() => toggleMultiCurriculum(c.curriculumId)}
                  className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {c.curriculumCode} · {c.curriculumNameTH}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
