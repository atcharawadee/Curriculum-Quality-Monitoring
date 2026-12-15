import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckSquare,
  GraduationCap,
  Users,
} from 'lucide-react';
import {
  CURRICULA,
  DEMO_DATA_BANNER_TEXT,
  INDICATORS,
  getCurriculumYearProfile,
  getFacultyById,
  getFacultyYearSummary,
  getIndicatorById,
} from '../data/demoData';
import type {
  AcademicYearBE,
  CurriculumRecord,
  IndicatorMeasurement,
} from '../types/curriculum';
import {
  HorizontalComparisonChart,
  type ComparisonBarItem,
} from '../components/charts/HorizontalComparisonChart';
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

export interface FacultyOverviewProps {
  selectedYear: AcademicYearBE;
  onYearChange: (year: AcademicYearBE) => void;
  selectedFacultyId: string;
  onFacultyChange: (facultyId: string) => void;
  onSelectCurriculum: (curriculumId: string) => void;
  allowedFacultyIds?: string[];
  allowedCurriculumIds?: string[];
}

interface CurriculumIndicatorRow {
  curriculum: CurriculumRecord;
  measurement: IndicatorMeasurement;
}

export function FacultyOverview({
  selectedYear,
  onYearChange,
  selectedFacultyId,
  onFacultyChange,
  onSelectCurriculum,
  allowedFacultyIds,
  allowedCurriculumIds,
}: FacultyOverviewProps) {
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string>('IND-01');

  const isFacultyPermitted =
    !allowedFacultyIds || allowedFacultyIds.includes(selectedFacultyId);

  const faculty = isFacultyPermitted ? getFacultyById(selectedFacultyId) : undefined;
  const facultySummary = isFacultyPermitted
    ? getFacultyYearSummary(selectedFacultyId, selectedYear)
    : undefined;
  const indicator = getIndicatorById(selectedIndicatorId) ?? INDICATORS[0];

  const facultyCurricula = isFacultyPermitted
    ? CURRICULA.filter(
        (c) =>
          c.facultyId === selectedFacultyId &&
          (!allowedCurriculumIds || allowedCurriculumIds.includes(c.id))
      )
    : [];

  const curriculumRows: CurriculumIndicatorRow[] = facultyCurricula.map(
    (curriculum) => {
      const profile = getCurriculumYearProfile(curriculum.id, selectedYear);
      const measurement = profile?.indicatorMeasurements.find(
        (m) => m.indicatorId === indicator.id
      ) ?? {
        indicatorId: indicator.id,
        actual: null,
        target: null,
        status: 'missing',
        sourceLabelTh: 'ไม่มีข้อมูลตัวอย่าง',
        updatedAtTh: '—',
      };
      return { curriculum, measurement };
    }
  );

  const facultyLevelMeasurement = facultySummary?.indicatorMeasurements.find(
    (m) => m.indicatorId === indicator.id
  );

  const chartItems: ComparisonBarItem[] = curriculumRows.map((row) => ({
    id: row.curriculum.id,
    code: row.curriculum.code,
    label: row.curriculum.nameTh,
    sublabel: `${row.curriculum.degreeLevelTh} · ${row.curriculum.statusNoteTh}`,
    actual: row.measurement.actual,
    target: row.measurement.target,
    status: row.measurement.status,
  }));

  const tableColumns: DataTableColumn<CurriculumIndicatorRow>[] = [
    {
      key: 'code',
      header: 'รหัสหลักสูตร',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-blue-800 whitespace-nowrap">
          {row.curriculum.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'ชื่อหลักสูตร (ข้อมูลตัวอย่าง)',
      render: (row) => (
        <div className="min-w-[210px]">
          <p className="font-medium text-slate-900">{row.curriculum.nameTh}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {row.curriculum.degreeLevelTh} · {row.curriculum.nameEn}
          </p>
        </div>
      ),
    },
    {
      key: 'indicator-value',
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
      key: 'action',
      header: 'โปรไฟล์',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => onSelectCurriculum(row.curriculum.id)}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 transition-colors hover:border-blue-300 hover:bg-blue-50 whitespace-nowrap"
        >
          <span>ดูรายละเอียด</span>
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            ภาพรวมคุณภาพหลักสูตรระดับคณะ
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {faculty?.nameTh} ({faculty?.code}) · ปีการศึกษา {selectedYear} · ข้อมูลตัวอย่างทั้งหมดเป็นค่าจำลอง
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <FacultySelect
            id="fac-overview-faculty"
            value={selectedFacultyId}
            onChange={onFacultyChange}
            allowedFacultyIds={allowedFacultyIds}
          />
          <AcademicYearSelect
            id="fac-overview-year"
            value={selectedYear}
            onChange={onYearChange}
          />
          <IndicatorSelect
            id="fac-overview-indicator"
            label="ตัวชี้วัดที่แสดงในตารางและกราฟ"
            value={selectedIndicatorId}
            onChange={setSelectedIndicatorId}
          />
        </div>
      </div>

      {/* Faculty Independent Summary Metrics */}
      <section aria-label="ตัวเลขสรุประดับคณะ (ข้อมูลตัวอย่างอิสระ)">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryMetric
            label="จำนวนหลักสูตรในคณะ (ตัวอย่างอิสระ)"
            value={facultySummary?.curriculumCount ?? 0}
            unit="หลักสูตร"
            caption={`ปีการศึกษา ${selectedYear} · Demo data`}
            icon={<BookOpen className="h-4 w-4" />}
            accent="blue"
          />
          <SummaryMetric
            label="จำนวนอาจารย์ในคณะ (ตัวอย่างอิสระ)"
            value={facultySummary?.instructorCount ?? 0}
            unit="คน"
            caption="ไม่ได้คำนวณรวมจากระดับหลักสูตร"
            icon={<Users className="h-4 w-4" />}
            accent="teal"
          />
          <SummaryMetric
            label="จำนวนนักศึกษาในคณะ (ตัวอย่างอิสระ)"
            value={facultySummary?.studentCount ?? 0}
            unit="คน"
            caption="ตัวเลขจำลองระดับคณะ"
            icon={<GraduationCap className="h-4 w-4" />}
            accent="blue"
          />
          <SummaryMetric
            label="ตัวชี้วัดระดับคณะที่มีข้อมูลครบ"
            value={
              facultySummary
                ? `${facultySummary.completeIndicatorsCount} / ${facultySummary.totalIndicatorsCount}`
                : '—'
            }
            unit="ตัวชี้วัด"
            caption="สถานะข้อมูลตัวอย่างระดับคณะ"
            icon={<CheckSquare className="h-4 w-4" />}
            accent="teal"
          />
        </div>
      </section>

      {/* Asymmetric Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          {/* Curricula Table */}
          <section aria-label="รายชื่อหลักสูตรในคณะ">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  รายชื่อหลักสูตรและผลการดำเนินงานตามตัวชี้วัด {indicator.code}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {indicator.nameTh} · เป้าหมายแต่ละหลักสูตรเป็นอิสระ ไม่สืบทอดจากระดับคณะโดยอัตโนมัติ
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                ทั้งหมด {curriculumRows.length} หลักสูตร (Demo)
              </span>
            </div>

            <ResponsiveDataTable
              columns={tableColumns}
              data={curriculumRows}
              rowKey={(row) => row.curriculum.id}
              caption="ตารางแสดงหลักสูตรในคณะพร้อมค่าตัวชี้วัดตัวอย่างและสถานะข้อมูล"
            />
          </section>

          {/* Compact Visual Comparison Chart */}
          <section aria-label="แผนภูมิเปรียบเทียบหลักสูตรในคณะ">
            <HorizontalComparisonChart
              title={`การเปรียบเทียบเชิงภาพในคณะ — ${indicator.code}: ${indicator.nameTh}`}
              subtitle={`ปีการศึกษา ${selectedYear} · ข้อมูลตัวอย่างเท่านั้น (ค่าเป็น 0 แยกจากขาดข้อมูลอย่างชัดเจน)`}
              unitTh={indicator.unitTh}
              items={chartItems}
              maxReference={indicator.chartMaxReference}
              isQualitative={indicator.dataType === 'quality_level'}
            />
          </section>
        </div>

        {/* Right Summary Panel */}
        <aside className="space-y-6 xl:col-span-4">
          {/* Independent Faculty-Level Target Box */}
          <section
            aria-label="เป้าหมายและค่าจริงระดับคณะ"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ข้อมูลระดับคณะสำหรับ {indicator.code}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{indicator.nameTh}</p>
              </div>
              {facultyLevelMeasurement && (
                <StatusBadge status={facultyLevelMeasurement.status} />
              )}
            </div>

            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              {facultyLevelMeasurement ? (
                <ActualTargetDisplay
                  actual={facultyLevelMeasurement.actual}
                  target={facultyLevelMeasurement.target}
                  unitTh={indicator.unitTh}
                  status={facultyLevelMeasurement.status}
                />
              ) : (
                <p className="text-xs text-slate-500">ไม่มีข้อมูลตัวอย่างระดับคณะ</p>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              เป้าหมายระดับคณะเป็นอิสระจากเป้าหมายระดับหลักสูตร และค่าจริงระดับคณะในหน้านี้เป็นค่าตัวอย่างอิสระ ไม่ใช่ผลรวมหรือค่าเฉลี่ยของตารางด้านซ้าย
            </p>
          </section>

          {facultySummary && (
            <StatusSummaryPanel
              title="สถานะข้อมูลตัวชี้วัดของคณะ"
              subtitle={`สรุปสถานะตัวอย่าง 5 ประเภท ประจำปีการศึกษา ${selectedYear}`}
              counts={facultySummary.statusSummary}
              unitLabel="รายการ"
            />
          )}

          <DataSourceNote
            title={DEMO_DATA_BANNER_TEXT}
            lastUpdatedTh={facultySummary?.lastUpdatedTh}
            additionalNote={facultySummary?.independentFigureNoteTh}
          />
        </aside>
      </div>
    </div>
  );
}
