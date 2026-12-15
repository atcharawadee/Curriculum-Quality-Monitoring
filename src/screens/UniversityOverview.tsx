import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  GraduationCap,
  Users,
} from 'lucide-react';
import {
  DEMO_DATA_BANNER_TEXT,
  FACULTIES,
  INDICATORS,
  UNIVERSITY_YEAR_SUMMARIES,
  getFacultyById,
  getFacultyYearSummary,
  getIndicatorById,
} from '../data/demoData';
import type {
  AcademicYearBE,
  IndicatorMeasurement,
} from '../types/curriculum';
import { HistoricalTrendChart, type TrendPoint } from '../components/charts/HistoricalTrendChart';
import { AcademicYearSelect } from '../components/shared/AcademicYearSelect';
import { ActualTargetDisplay } from '../components/shared/ActualTargetDisplay';
import { DataSourceNote } from '../components/shared/DataSourceNote';
import { FacultySelect } from '../components/shared/FacultySelect';
import { IndicatorSelect } from '../components/shared/IndicatorSelect';
import {
  ResponsiveDataTable,
  type DataTableColumn,
} from '../components/shared/ResponsiveDataTable';
import { StatusBadge } from '../components/shared/StatusBadge';
import { StatusSummaryPanel } from '../components/shared/StatusSummaryPanel';
import { SummaryMetric } from '../components/shared/SummaryMetric';

export interface UniversityOverviewProps {
  selectedYear: AcademicYearBE;
  onYearChange: (year: AcademicYearBE) => void;
  selectedFacultyFilter: string;
  onFacultyFilterChange: (facultyId: string) => void;
  onNavigateToFaculty: (facultyId: string) => void;
}

const NUMERIC_INDICATORS = INDICATORS.filter(
  (ind) => ind.dataType !== 'quality_level'
);

const TREND_YEARS: AcademicYearBE[] = [2567, 2568, 2569];

export function UniversityOverview({
  selectedYear,
  onYearChange,
  selectedFacultyFilter,
  onFacultyFilterChange,
  onNavigateToFaculty,
}: UniversityOverviewProps) {
  const [trendIndicatorId, setTrendIndicatorId] = useState<string>('IND-01');

  const isAllFaculties = selectedFacultyFilter === 'ALL';
  const univSummary = UNIVERSITY_YEAR_SUMMARIES[selectedYear];
  const focusedFaculty = !isAllFaculties
    ? getFacultyById(selectedFacultyFilter)
    : undefined;
  const focusedFacultySummary = !isAllFaculties
    ? getFacultyYearSummary(selectedFacultyFilter, selectedYear)
    : undefined;

  const activeMeasurements: IndicatorMeasurement[] =
    focusedFacultySummary?.indicatorMeasurements ?? univSummary.indicatorMeasurements;

  const activeStatusSummary =
    focusedFacultySummary?.statusSummary ?? univSummary.statusSummary;

  const activeIndependentNote =
    focusedFacultySummary?.independentFigureNoteTh ??
    univSummary.independentFigureNoteTh;

  const activeLastUpdated =
    focusedFacultySummary?.lastUpdatedTh ?? univSummary.lastUpdatedTh;

  const selectedTrendIndicator =
    getIndicatorById(trendIndicatorId) ?? NUMERIC_INDICATORS[0];

  const trendPoints: TrendPoint[] = TREND_YEARS.map((yr) => {
    const sourceList = isAllFaculties
      ? UNIVERSITY_YEAR_SUMMARIES[yr].indicatorMeasurements
      : getFacultyYearSummary(selectedFacultyFilter, yr)?.indicatorMeasurements ?? [];
    const found = sourceList.find((m) => m.indicatorId === selectedTrendIndicator.id);
    return {
      year: yr,
      actual: typeof found?.actual === 'number' ? found.actual : null,
      target: typeof found?.target === 'number' ? found.target : null,
      status: found?.status ?? 'missing',
    };
  });

  const indicatorColumns: DataTableColumn<IndicatorMeasurement>[] = [
    {
      key: 'code',
      header: 'รหัสตัวชี้วัด',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-blue-800 whitespace-nowrap">
          {row.indicatorId}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'ชื่อตัวชี้วัดคุณภาพ (ข้อมูลตัวอย่าง)',
      render: (row) => {
        const ind = getIndicatorById(row.indicatorId);
        return (
          <div className="min-w-[200px]">
            <p className="font-medium text-slate-900">{ind?.nameTh ?? row.indicatorId}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {ind?.categoryTh} · หน่วย: {ind?.unitTh}
            </p>
          </div>
        );
      },
    },
    {
      key: 'actual-target',
      header: 'ค่าจริงเทียบเป้าหมาย',
      render: (row) => {
        const ind = getIndicatorById(row.indicatorId);
        return (
          <ActualTargetDisplay
            actual={row.actual}
            target={row.target}
            unitTh={ind?.unitTh}
            status={row.status}
          />
        );
      },
    },
    {
      key: 'status',
      header: 'สถานะข้อมูล',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'updated',
      header: 'แหล่งข้อมูลตัวอย่าง',
      render: (row) => (
        <div className="text-xs text-slate-600">
          <p className="max-w-[180px] truncate" title={row.sourceLabelTh}>
            {row.sourceLabelTh}
          </p>
          <p className="mt-0.5 text-slate-400 tabular-nums">{row.updatedAtTh}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            ภาพรวมคุณภาพหลักสูตรระดับมหาวิทยาลัย
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isAllFaculties
              ? `แสดงข้อมูลตัวอย่างระดับมหาวิทยาลัย ประจำปีการศึกษา ${selectedYear} (ตัวเลขสรุปอิสระ ไม่ได้คำนวณรวมจากระดับหลักสูตร)`
              : `กำลังโฟกัสบริบทตัวอย่างของ ${focusedFaculty?.nameTh} ประจำปีการศึกษา ${selectedYear}`}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <AcademicYearSelect
            id="univ-academic-year"
            value={selectedYear}
            onChange={onYearChange}
            className="w-full sm:w-48"
          />
          <FacultySelect
            id="univ-faculty-filter"
            label="ขอบเขตคณะ"
            value={selectedFacultyFilter}
            onChange={onFacultyFilterChange}
            includeAllOption
            className="w-full sm:w-72"
          />
        </div>
      </div>

      {/* Independent Sample Notice when focused on a single faculty */}
      {!isAllFaculties && focusedFaculty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-sm text-blue-950">
          <p className="text-xs sm:text-sm">
            กำลังแสดงข้อมูลตัวอย่างระดับคณะของ{' '}
            <span className="font-semibold">{focusedFaculty.nameTh}</span>{' '}
            ภายใต้หน้าภาพรวมมหาวิทยาลัย
          </p>
          <button
            type="button"
            onClick={() => onNavigateToFaculty(focusedFaculty.id)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <span>เปิดหน้าภาพรวมระดับคณะ</span>
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4 Compact Summary Metrics */}
      <section aria-label="ตัวเลขสรุปสำคัญ (ข้อมูลตัวอย่าง)">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryMetric
            label="จำนวนคณะ (ข้อมูลตัวอย่างอิสระ)"
            value={isAllFaculties ? univSummary.facultyCount : 1}
            unit="คณะ"
            caption={
              isAllFaculties
                ? 'คณะตัวอย่างทั้งหมดในระบบ'
                : focusedFaculty?.shortNameTh ?? 'คณะที่เลือก'
            }
            icon={<Building2 className="h-4 w-4" />}
            accent="blue"
          />
          <SummaryMetric
            label="จำนวนหลักสูตร (ข้อมูลตัวอย่างอิสระ)"
            value={
              focusedFacultySummary?.curriculumCount ?? univSummary.curriculumCount
            }
            unit="หลักสูตร"
            caption={`ปีการศึกษา ${selectedYear} (ไม่คำนวณรวมอัตโนมัติ)`}
            icon={<BookOpen className="h-4 w-4" />}
            accent="teal"
          />
          <SummaryMetric
            label="จำนวนอาจารย์ (ข้อมูลตัวอย่างอิสระ)"
            value={
              focusedFacultySummary?.instructorCount ?? univSummary.instructorCount
            }
            unit="คน"
            caption="ค่าตัวอย่างระดับองค์กร (ไม่ระบุตัวบุคคล)"
            icon={<Users className="h-4 w-4" />}
            accent="blue"
          />
          <SummaryMetric
            label="จำนวนนักศึกษา (ข้อมูลตัวอย่างอิสระ)"
            value={
              focusedFacultySummary?.studentCount ?? univSummary.studentCount
            }
            unit="คน"
            caption={`ข้อมูลตัวอย่างประจำปีการศึกษา ${selectedYear}`}
            icon={<GraduationCap className="h-4 w-4" />}
            accent="teal"
          />
        </div>
      </section>

      {/* Asymmetric Two-Column Executive Workspace (PlushPlan-inspired proportion) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Main Left Column */}
        <div className="space-y-6 xl:col-span-8">
          {/* Actual vs Target Overview Table */}
          <section aria-label="ภาพรวมค่าจริงเทียบเป้าหมาย">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  ภาพรวมค่าจริงเทียบเป้าหมาย (
                  {isAllFaculties ? 'ระดับมหาวิทยาลัย' : focusedFaculty?.shortNameTh} · ปีการศึกษา{' '}
                  {selectedYear})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  แสดงค่าจริงและเป้าหมายของระดับเดียวกันแบบแยกส่วน ไม่ใช้สูตรคำนวณกลางและไม่จัดอันดับ
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500">
                ข้อมูลตัวอย่าง · {activeMeasurements.length} ตัวชี้วัด
              </span>
            </div>

            <ResponsiveDataTable
              columns={indicatorColumns}
              data={activeMeasurements}
              rowKey={(row) => row.indicatorId}
              caption="ตารางภาพรวมตัวชี้วัดค่าจริงเทียบเป้าหมาย (ข้อมูลตัวอย่าง)"
            />
          </section>

          {/* Historical Trend Section */}
          <section aria-label="แนวโน้มข้อมูลย้อนหลัง">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  แนวโน้มย้อนหลังรายปีการศึกษา (พ.ศ. 2567–2569)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  เลือกตัวชี้วัดเชิงตัวเลขเพื่อดูแนวโน้มตัวอย่างข้ามปีการศึกษา
                </p>
              </div>
              <IndicatorSelect
                id="univ-trend-indicator"
                label="ตัวชี้วัดสำหรับกราฟแนวโน้ม"
                indicators={NUMERIC_INDICATORS}
                value={trendIndicatorId}
                onChange={setTrendIndicatorId}
                className="w-full sm:w-80"
              />
            </div>

            <HistoricalTrendChart
              title={`${selectedTrendIndicator.code} · ${selectedTrendIndicator.nameTh}`}
              subtitle={
                isAllFaculties
                  ? 'ข้อมูลตัวอย่างอิสระระดับมหาวิทยาลัย (ไม่เชื่อมต่อฐานข้อมูลจริง)'
                  : `ข้อมูลตัวอย่างอิสระระดับคณะ: ${focusedFaculty?.nameTh}`
              }
              unitTh={selectedTrendIndicator.unitTh}
              points={trendPoints}
              maxReference={selectedTrendIndicator.chartMaxReference}
            />
          </section>
        </div>

        {/* Right Summary Rail */}
        <aside className="space-y-6 xl:col-span-4">
          <StatusSummaryPanel
            title="สรุปสถานะความครบถ้วนของข้อมูลตัวชี้วัด"
            subtitle={`จำแนกสถานะอย่างชัดเจน 5 ประเภท ประจำปีการศึกษา ${selectedYear} (ข้อมูลตัวอย่าง)`}
            counts={activeStatusSummary}
            unitLabel="รายการ"
          />

          {/* Faculty Completeness Bars (PlushPlan "Projects Progress" structural adaptation) */}
          <section
            aria-label="ความคืบหน้าการรายงานข้อมูลรายคณะ (ข้อมูลตัวอย่าง)"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                ความคืบหน้าการส่งข้อมูลรายคณะ
              </h3>
              <span className="text-xs text-slate-500">Demo</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              ร้อยละตัวอย่างของรายการข้อมูลที่ยืนยันแล้ว ประจำปีการศึกษา {selectedYear} (ไม่แสดงคะแนนคุณภาพหรือการจัดอันดับ)
            </p>

            <div className="mt-4 space-y-4">
              {univSummary.facultyCompletenessPreview.map((item) => {
                const faculty = FACULTIES.find((f) => f.id === item.facultyId);
                if (!faculty) return null;
                const isSelected = selectedFacultyFilter === faculty.id;

                return (
                  <div key={faculty.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onNavigateToFaculty(faculty.id)}
                        className="truncate text-left font-medium text-slate-800 underline-offset-2 hover:text-blue-700 hover:underline"
                      >
                        {faculty.shortNameTh}
                      </button>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                        {item.reportedPercent}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          isSelected ? 'bg-blue-700' : 'bg-teal-600'
                        }`}
                        style={{ width: `${item.reportedPercent}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">{item.labelTh}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <DataSourceNote
            title={DEMO_DATA_BANNER_TEXT}
            lastUpdatedTh={activeLastUpdated}
            additionalNote={activeIndependentNote}
          />
        </aside>
      </div>
    </div>
  );
}
