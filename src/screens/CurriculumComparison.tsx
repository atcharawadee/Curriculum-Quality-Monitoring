import { useEffect, useMemo, useState } from 'react';
import { Check, GitCompareArrows, Info } from 'lucide-react';
import {
  CURRICULA,
  DEMO_DATA_BANNER_TEXT,
  FACULTIES,
  INDICATORS,
  getCurriculumYearProfile,
  getFacultyById,
  getIndicatorById,
} from '../data/demoData';
import type {
  AcademicYearBE,
  CurriculumRecord,
  CurriculumYearProfile,
  IndicatorMeasurement,
} from '../types/curriculum';
import {
  HorizontalComparisonChart,
  type ComparisonBarItem,
} from '../components/charts/HorizontalComparisonChart';
import { AcademicYearSelect } from '../components/shared/AcademicYearSelect';
import { ActualTargetDisplay } from '../components/shared/ActualTargetDisplay';
import { DataSourceNote } from '../components/shared/DataSourceNote';
import { EmptyState } from '../components/shared/EmptyState';
import { IndicatorSelect } from '../components/shared/IndicatorSelect';
import {
  ResponsiveDataTable,
  type DataTableColumn,
} from '../components/shared/ResponsiveDataTable';
import { StatusBadge } from '../components/shared/StatusBadge';

export interface CurriculumComparisonProps {
  selectedYear: AcademicYearBE;
  onYearChange: (year: AcademicYearBE) => void;
  allowedCurriculumIds?: string[];
}

const MIN_SELECTION = 2;
const MAX_SELECTION = 5;

interface ComparisonRow {
  curriculum: CurriculumRecord;
  facultyShortName: string;
  profile: CurriculumYearProfile | undefined;
  measurement: IndicatorMeasurement;
}

export function CurriculumComparison({
  selectedYear,
  onYearChange,
  allowedCurriculumIds,
}: CurriculumComparisonProps) {
  const permittedCurricula = useMemo(
    () =>
      allowedCurriculumIds
        ? CURRICULA.filter((c) => allowedCurriculumIds.includes(c.id))
        : CURRICULA,
    [allowedCurriculumIds]
  );

  const permittedFaculties = useMemo(() => {
    const facIds = new Set(permittedCurricula.map((c) => c.facultyId));
    return FACULTIES.filter((f) => facIds.has(f.id));
  }, [permittedCurricula]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    permittedCurricula.slice(0, Math.min(3, permittedCurricula.length)).map((c) => c.id)
  );
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string>('IND-01');

  useEffect(() => {
    const allowedSet = new Set(permittedCurricula.map((c) => c.id));
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => allowedSet.has(id));
      if (filtered.length > 0) return filtered;
      return permittedCurricula
        .slice(0, Math.min(3, permittedCurricula.length))
        .map((c) => c.id);
    });
  }, [permittedCurricula]);

  const indicator = getIndicatorById(selectedIndicatorId) ?? INDICATORS[0];
  const isAtMax = selectedIds.length >= MAX_SELECTION;
  const isBelowMin = selectedIds.length < MIN_SELECTION;
  const hasEnoughPermittedForCompare = permittedCurricula.length >= MIN_SELECTION;

  const toggleCurriculum = (curriculumId: string) => {
    if (!permittedCurricula.some((c) => c.id === curriculumId)) return;
    setSelectedIds((prev) => {
      if (prev.includes(curriculumId)) {
        return prev.filter((id) => id !== curriculumId);
      }
      if (prev.length >= MAX_SELECTION) {
        return prev;
      }
      return [...prev, curriculumId];
    });
  };

  const applySampleWithinScope = () => {
    setSelectedIds(
      permittedCurricula
        .slice(0, Math.min(3, permittedCurricula.length))
        .map((c) => c.id)
    );
  };

  const applySameFacultyScience = () => {
    const sciIds = permittedCurricula
      .filter((c) => c.facultyId === 'FAC-SCI')
      .slice(0, 3)
      .map((c) => c.id);
    if (sciIds.length >= MIN_SELECTION) {
      setSelectedIds(sciIds);
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const comparisonRows: ComparisonRow[] = selectedIds
    .map((id) => permittedCurricula.find((c) => c.id === id))
    .filter((c): c is CurriculumRecord => Boolean(c))
    .map((curriculum) => {
      const faculty = getFacultyById(curriculum.facultyId);
      const profile = getCurriculumYearProfile(curriculum.id, selectedYear);
      const measurement: IndicatorMeasurement = profile?.indicatorMeasurements.find(
        (m) => m.indicatorId === indicator.id
      ) ?? {
        indicatorId: indicator.id,
        actual: null,
        target: null,
        status: 'missing',
        sourceLabelTh: 'ไม่พบข้อมูลตัวอย่าง',
        updatedAtTh: '—',
      };
      return {
        curriculum,
        facultyShortName: faculty?.shortNameTh ?? curriculum.facultyId,
        profile,
        measurement,
      };
    });

  const chartItems: ComparisonBarItem[] = comparisonRows.map((row) => ({
    id: row.curriculum.id,
    code: row.curriculum.code,
    label: row.curriculum.nameTh,
    sublabel: `${row.facultyShortName} · ${row.curriculum.degreeLevelTh}`,
    actual: row.measurement.actual,
    target: row.measurement.target,
    status: row.measurement.status,
  }));

  const tableColumns: DataTableColumn<ComparisonRow>[] = [
    {
      key: 'curriculum',
      header: 'หลักสูตร (รหัสและชื่อ)',
      render: (row) => (
        <div className="min-w-[200px]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-blue-800">
              {row.curriculum.code}
            </span>
            <span className="text-xs text-slate-500">{row.curriculum.degreeLevelTh}</span>
          </div>
          <p className="mt-0.5 font-medium text-slate-900">{row.curriculum.nameTh}</p>
        </div>
      ),
    },
    {
      key: 'faculty',
      header: 'คณะ',
      render: (row) => (
        <span className="text-xs text-slate-700 whitespace-nowrap">
          {row.facultyShortName}
        </span>
      ),
    },
    {
      key: 'actual-target',
      header: `${indicator.code} (ค่าจริง / เป้าหมาย)`,
      render: (row) => (
        <ActualTargetDisplay
          actual={row.measurement.actual}
          target={row.measurement.target}
          unitTh={indicator.unitTh}
          status={row.measurement.status}
        />
      ),
    },
    {
      key: 'status',
      header: 'สถานะข้อมูล',
      render: (row) => <StatusBadge status={row.measurement.status} />,
    },
    {
      key: 'context',
      header: 'บริบทพื้นฐาน (อาจารย์ / นักศึกษา)',
      render: (row) => {
        const inst = row.profile?.instructorsTotal;
        const std = row.profile?.studentsTotal;
        const instText =
          inst?.status === 'available' && inst.value !== null
            ? `${inst.value.toLocaleString('th-TH')} คน`
            : inst?.status === 'zero'
              ? '0 คน'
              : inst?.status === 'not_applicable'
                ? 'ไม่เกี่ยวข้อง'
                : 'ขาดข้อมูล';
        const stdText =
          std?.status === 'available' && std.value !== null
            ? `${std.value.toLocaleString('th-TH')} คน`
            : std?.status === 'zero'
              ? '0 คน'
              : std?.status === 'not_applicable'
                ? 'ไม่เกี่ยวข้อง'
                : 'ขาดข้อมูล';
        return (
          <div className="text-xs text-slate-600 tabular-nums whitespace-nowrap">
            <p>อาจารย์: {instText}</p>
            <p className="mt-0.5">นักศึกษา: {stdText}</p>
          </div>
        );
      },
    },
    {
      key: 'updated',
      header: 'อัปเดตตัวอย่าง',
      render: (row) => (
        <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
          {row.measurement.updatedAtTh}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Top Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              เปรียบเทียบคุณภาพหลักสูตร
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              เลือก 2–5 หลักสูตร (ในคณะเดียวกันหรือข้ามคณะ) เพื่อเปรียบเทียบตัวชี้วัดและเป้าหมายแบบเคียงข้าง · ไม่มีการจัดอันดับหรือคำนวณคะแนนรวม
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[540px]">
            <AcademicYearSelect
              id="compare-academic-year"
              value={selectedYear}
              onChange={onYearChange}
            />
            <IndicatorSelect
              id="compare-indicator"
              label="ตัวชี้วัดที่ใช้เปรียบเทียบ"
              value={selectedIndicatorId}
              onChange={setSelectedIndicatorId}
            />
          </div>
        </div>

        {/* Multi-curriculum selection area */}
        <div className="mt-5 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                เลือกหลักสูตรที่ต้องการเปรียบเทียบ ({selectedIds.length} / {MAX_SELECTION} หลักสูตร)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                เงื่อนไขการเปรียบเทียบ: เลือกอย่างน้อย {MIN_SELECTION} หลักสูตร และสูงสุดไม่เกิน {MAX_SELECTION} หลักสูตร
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasEnoughPermittedForCompare && (
                <button
                  type="button"
                  onClick={applySampleWithinScope}
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                >
                  เลือกตัวอย่างในขอบเขต ({Math.min(3, permittedCurricula.length)} หลักสูตร)
                </button>
              )}
              {permittedCurricula.filter((c) => c.facultyId === 'FAC-SCI').length >= 2 &&
                permittedFaculties.length > 1 && (
                  <button
                    type="button"
                    onClick={applySameFacultyScience}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    ตัวอย่างในคณะวิทย์ฯ (3 หลักสูตร)
                  </button>
                )}
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedIds.length === 0}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                ล้างการเลือก
              </button>
            </div>
          </div>

          {isAtMax && (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900"
            >
              <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                เลือกครบจำนวนสูงสุด 5 หลักสูตรแล้ว — หากต้องการเลือกหลักสูตรอื่น กรุณายกเลิกการเลือกอย่างน้อย 1 หลักสูตรก่อน
              </span>
            </div>
          )}

          {/* Grouped selection grid (strictly scoped to permitted faculties/curricula) */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {permittedFaculties.map((faculty) => {
              const items = permittedCurricula.filter((c) => c.facultyId === faculty.id);
              return (
                <fieldset
                  key={faculty.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <legend className="px-1 text-xs font-semibold text-slate-700">
                    {faculty.code} · {faculty.shortNameTh}
                  </legend>
                  <div className="mt-2 space-y-2">
                    {items.map((curriculum) => {
                      const isChecked = selectedIds.includes(curriculum.id);
                      const isDisabled = !isChecked && isAtMax;

                      return (
                        <label
                          key={curriculum.id}
                          className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                            isChecked
                              ? 'border-blue-300 bg-blue-50/70 text-slate-900'
                              : isDisabled
                                ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 text-slate-400'
                                : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isDisabled}
                            onChange={() => toggleCurriculum(curriculum.id)}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isChecked
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <span className="min-w-0 leading-snug">
                            <span className="block font-mono text-[11px] font-semibold text-blue-800">
                              {curriculum.code} · {curriculum.degreeLevelTh}
                            </span>
                            <span className="mt-0.5 block font-medium text-slate-800">
                              {curriculum.nameTh}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </div>
      </div>

      {/* Comparison Results OR Min-Selection EmptyState */}
      {!hasEnoughPermittedForCompare ? (
        <EmptyState
          icon={<GitCompareArrows className="h-5 w-5" />}
          title="ขอบเขตสิทธิ์ของท่านมีหลักสูตรที่ได้รับมอบหมายน้อยกว่า 2 หลักสูตร"
          description="การเปรียบเทียบคุณภาพหลักสูตรต้องมีหลักสูตรในขอบเขตสิทธิ์อย่างน้อย 2 หลักสูตร ระบบไม่แสดงหลักสูตรนอกขอบเขตเพื่อรักษานโยบายความปลอดภัย"
        />
      ) : isBelowMin ? (
        <EmptyState
          icon={<GitCompareArrows className="h-5 w-5" />}
          title={
            selectedIds.length === 0
              ? 'ยังไม่ได้เลือกหลักสูตรสำหรับเปรียบเทียบ'
              : `เลือกไว้เพียง ${selectedIds.length} หลักสูตร — กรุณาเลือกเพิ่มอีกอย่างน้อย 1 หลักสูตร`
          }
          description="ระบบเปรียบเทียบคุณภาพหลักสูตรต้องเลือกอย่างน้อย 2 หลักสูตร และสูงสุดไม่เกิน 5 หลักสูตร เพื่อแสดงแผนภูมิและตารางเปรียบเทียบแบบเคียงข้าง"
          actionLabel={`เลือกตัวอย่างในขอบเขต (${Math.min(3, permittedCurricula.length)} หลักสูตร)`}
          onAction={applySampleWithinScope}
        />
      ) : (
        <div className="space-y-6">
          {/* Non-ranking policy banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs text-teal-950">
            <span className="font-medium">
              นโยบายการแสดงผล: แสดงค่าจริงและเป้าหมายของแต่ละหลักสูตรแบบเคียงข้างเท่านั้น ไม่มีการคำนวณคะแนนคุณภาพรวมหรือจัดอันดับหลักสูตร
            </span>
            <span className="text-teal-800 tabular-nums">
              กำลังเปรียบเทียบ {comparisonRows.length} หลักสูตร · ปีการศึกษา {selectedYear}
            </span>
          </div>

          {/* Comparison Visual Chart */}
          <HorizontalComparisonChart
            title={`เปรียบเทียบตัวชี้วัด ${indicator.code}: ${indicator.nameTh}`}
            subtitle={`ปีการศึกษา ${selectedYear} · ข้อมูลตัวอย่างเท่านั้น (แสดงเป้าหมายแยกตามหลักสูตร หรือ 'ไม่ระบุเป้าหมาย')`}
            unitTh={indicator.unitTh}
            items={chartItems}
            maxReference={indicator.chartMaxReference}
            isQualitative={indicator.dataType === 'quality_level'}
          />

          {/* Detailed Comparison Table */}
          <section aria-label="ตารางเปรียบเทียบรายละเอียดหลักสูตร">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                ตารางรายละเอียดการเปรียบเทียบ ({indicator.code} · ปีการศึกษา {selectedYear})
              </h3>
              <span className="text-xs text-slate-500">
                ข้อมูลตัวอย่าง — ไม่มีคะแนนรวมหรืออันดับ
              </span>
            </div>

            <ResponsiveDataTable
              columns={tableColumns}
              data={comparisonRows}
              rowKey={(row) => row.curriculum.id}
              caption="ตารางเปรียบเทียบคุณภาพหลักสูตรแบบเคียงข้าง"
            />
          </section>

          <DataSourceNote
            compact
            title={DEMO_DATA_BANNER_TEXT}
            additionalNote="ข้อมูลที่ใช้เปรียบเทียบเป็นชุดข้อมูลตัวอย่างภายในเครื่อง เพื่อตรวจสอบรูปแบบการแสดงผลใน Module 1"
          />
        </div>
      )}
    </div>
  );
}
