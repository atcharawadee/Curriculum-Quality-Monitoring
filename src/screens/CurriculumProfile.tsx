import { useState } from 'react';
import {
  Award,
  BookMarked,
  GraduationCap,
  Users,
} from 'lucide-react';
import {
  DEMO_DATA_BANNER_TEXT,
  INDICATORS,
  getCurriculumById,
  getCurriculumYearProfile,
  getFacultyById,
  getIndicatorById,
} from '../data/demoData';
import type {
  AcademicYearBE,
  DataSourceProvenanceItem,
  IndicatorMeasurement,
  MetricFieldValue,
  StatusCountBreakdown,
} from '../types/curriculum';
import {
  HistoricalTrendChart,
  type TrendPoint,
} from '../components/charts/HistoricalTrendChart';
import { AcademicYearSelect } from '../components/shared/AcademicYearSelect';
import { ActualTargetDisplay } from '../components/shared/ActualTargetDisplay';
import { CurriculumSelect } from '../components/shared/CurriculumSelect';
import { DataSourceNote } from '../components/shared/DataSourceNote';
import { EmptyState } from '../components/shared/EmptyState';
import { IndicatorSelect } from '../components/shared/IndicatorSelect';
import {
  ResponsiveDataTable,
  type DataTableColumn,
} from '../components/shared/ResponsiveDataTable';
import { StatusBadge } from '../components/shared/StatusBadge';
import { StatusSummaryPanel } from '../components/shared/StatusSummaryPanel';
import { SummaryMetric } from '../components/shared/SummaryMetric';

export interface CurriculumProfileProps {
  selectedYear: AcademicYearBE;
  onYearChange: (year: AcademicYearBE) => void;
  selectedCurriculumId: string;
  onCurriculumChange: (curriculumId: string) => void;
  allowedCurriculumIds?: string[];
}

type ProfileTabId =
  | 'overview'
  | 'faculty-students'
  | 'indicators'
  | 'trend'
  | 'sources';

const PROFILE_TABS: Array<{ id: ProfileTabId; labelTh: string; labelEn: string }> = [
  { id: 'overview', labelTh: 'ภาพรวม', labelEn: 'Overview' },
  { id: 'faculty-students', labelTh: 'อาจารย์และนักศึกษา', labelEn: 'Faculty & Students' },
  { id: 'indicators', labelTh: 'ตัวชี้วัดคุณภาพ', labelEn: 'Quality Indicators' },
  { id: 'trend', labelTh: 'แนวโน้มย้อนหลัง', labelEn: 'Performance Trend' },
  { id: 'sources', labelTh: 'แหล่งที่มาข้อมูล', labelEn: 'Data Sources' },
];

const NUMERIC_INDICATORS = INDICATORS.filter(
  (ind) => ind.dataType !== 'quality_level'
);

const TREND_YEARS: AcademicYearBE[] = [2567, 2568, 2569];

function renderMetricFieldText(field: MetricFieldValue, unitTh: string): string {
  if (field.status === 'zero') return `0 ${unitTh}`;
  if (field.status === 'missing') return 'ขาดข้อมูล';
  if (field.status === 'pending') return 'รอดำเนินการ';
  if (field.status === 'not_applicable') return 'ไม่เกี่ยวข้อง';
  if (field.value === null) return '—';
  return `${field.value.toLocaleString('th-TH')} ${unitTh}`;
}

export function CurriculumProfile({
  selectedYear,
  onYearChange,
  selectedCurriculumId,
  onCurriculumChange,
  allowedCurriculumIds,
}: CurriculumProfileProps) {
  const [activeTab, setActiveTab] = useState<ProfileTabId>('overview');
  const [trendIndicatorId, setTrendIndicatorId] = useState<string>('IND-01');

  const isCurriculumPermitted =
    !allowedCurriculumIds || allowedCurriculumIds.includes(selectedCurriculumId);

  const curriculum = isCurriculumPermitted
    ? getCurriculumById(selectedCurriculumId)
    : undefined;
  const faculty = curriculum ? getFacultyById(curriculum.facultyId) : undefined;
  const profile = isCurriculumPermitted
    ? getCurriculumYearProfile(selectedCurriculumId, selectedYear)
    : undefined;

  const selectedTrendIndicator =
    getIndicatorById(trendIndicatorId) ?? NUMERIC_INDICATORS[0];

  const statusBreakdown: StatusCountBreakdown = {
    available: 0,
    zero: 0,
    missing: 0,
    pending: 0,
    not_applicable: 0,
  };
  profile?.indicatorMeasurements.forEach((m) => {
    statusBreakdown[m.status] += 1;
  });

  const trendPoints: TrendPoint[] = TREND_YEARS.map((yr) => {
    const yearProfile = getCurriculumYearProfile(selectedCurriculumId, yr);
    const m = yearProfile?.indicatorMeasurements.find(
      (item) => item.indicatorId === selectedTrendIndicator.id
    );
    return {
      year: yr,
      actual: typeof m?.actual === 'number' ? m.actual : null,
      target: typeof m?.target === 'number' ? m.target : null,
      status: m?.status ?? 'missing',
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
      header: 'ชื่อตัวชี้วัดคุณภาพ',
      render: (row) => {
        const ind = getIndicatorById(row.indicatorId);
        return (
          <div className="min-w-[210px]">
            <p className="font-medium text-slate-900">{ind?.nameTh ?? row.indicatorId}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {ind?.categoryTh} · หน่วย: {ind?.unitTh}
            </p>
            {row.noteTh && (
              <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {row.noteTh}</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'actual-target',
      header: 'ค่าจริงเทียบเป้าหมายระดับหลักสูตร',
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
      key: 'source',
      header: 'แหล่งข้อมูลตัวอย่าง',
      render: (row) => (
        <div className="text-xs text-slate-600">
          <p>{row.sourceLabelTh}</p>
          <p className="mt-0.5 text-slate-400 tabular-nums">{row.updatedAtTh}</p>
        </div>
      ),
    },
  ];

  const sourceColumns: DataTableColumn<DataSourceProvenanceItem>[] = [
    {
      key: 'category',
      header: 'หมวดหมู่ข้อมูล',
      render: (row) => <span className="font-medium text-slate-900">{row.categoryTh}</span>,
    },
    {
      key: 'file',
      header: 'ไฟล์ / แหล่งข้อมูลตัวอย่าง',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700">{row.demoSourceFile}</span>
      ),
    },
    {
      key: 'mode',
      header: 'รูปแบบนำเข้า (Demo)',
      render: (row) => <span className="text-xs text-slate-600">{row.importModeTh}</span>,
    },
    {
      key: 'updated',
      header: 'วันที่อัปเดตตัวอย่าง',
      render: (row) => <span className="text-xs text-slate-600 tabular-nums">{row.updatedAtTh}</span>,
    },
    {
      key: 'status',
      header: 'สถานะ',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'note',
      header: 'คำอธิบาย',
      render: (row) => <span className="text-xs text-slate-600">{row.noteTh}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Selectors */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            ข้อมูลคุณภาพหลักสูตร
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            ตรวจสอบข้อมูลพื้นฐาน ตัวชี้วัด แนวโน้มย้อนหลัง และแหล่งที่มาของหลักสูตรรายปีการศึกษา (ข้อมูลตัวอย่าง)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <CurriculumSelect
            id="profile-curriculum-select"
            value={selectedCurriculumId}
            onChange={onCurriculumChange}
            allowedCurriculumIds={allowedCurriculumIds}
            className="md:col-span-8"
          />
          <AcademicYearSelect
            id="profile-academic-year"
            value={selectedYear}
            onChange={onYearChange}
            className="md:col-span-4"
          />
        </div>
      </div>

      {/* Curriculum Identity Banner */}
      {curriculum && (
        <section
          aria-label="ข้อมูลระบุตัวตนหลักสูตร"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-mono font-semibold text-blue-800">
                  {curriculum.code}
                </span>
                <span aria-hidden="true">·</span>
                <span>{curriculum.degreeLevelTh}</span>
                <span aria-hidden="true">·</span>
                <span>{faculty?.nameTh}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700 tabular-nums">
                  ปีการศึกษา {selectedYear}
                </span>
              </div>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                {curriculum.nameTh}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">{curriculum.nameEn}</p>
            </div>

            <div className="shrink-0 text-xs text-slate-600 lg:text-right">
              <p className="font-medium text-slate-700">{curriculum.statusNoteTh}</p>
              <p className="mt-1 text-slate-500 tabular-nums">
                อัปเดตข้อมูลตัวอย่าง: {profile?.lastUpdatedTh ?? '—'}
              </p>
            </div>
          </div>

          {/* 5 Accessible Tabs */}
          <div
            role="tablist"
            aria-label="หมวดหมู่ข้อมูลคุณภาพหลักสูตร"
            className="mt-5 flex items-center gap-1 overflow-x-auto border-t border-slate-200 pt-3"
          >
            {PROFILE_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.labelTh}</span>
                  <span className="ml-1.5 hidden text-xs font-normal opacity-75 md:inline">
                    ({tab.labelEn})
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {!profile ? (
        <EmptyState
          title="ไม่พบชุดข้อมูลตัวอย่างสำหรับหลักสูตรและปีการศึกษาที่เลือก"
          description="กรุณาเลือกหลักสูตรหรือปีการศึกษาอื่นจากตัวกรองด้านบน"
        />
      ) : (
        <div
          role="tabpanel"
          id={`panel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
          className="space-y-6"
        >
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SummaryMetric
                  label="จำนวนอาจารย์ประจำหลักสูตร"
                  value={profile.instructorsTotal.value}
                  unit="คน"
                  status={profile.instructorsTotal.status}
                  caption={profile.instructorsTotal.noteTh ?? `ข้อมูลตัวอย่าง ปีการศึกษา ${selectedYear}`}
                  icon={<Users className="h-4 w-4" />}
                  accent="blue"
                />
                <SummaryMetric
                  label="จำนวนนักศึกษาทั้งหมด"
                  value={profile.studentsTotal.value}
                  unit="คน"
                  status={profile.studentsTotal.status}
                  caption={profile.studentsTotal.noteTh ?? `ข้อมูลตัวอย่าง ปีการศึกษา ${selectedYear}`}
                  icon={<GraduationCap className="h-4 w-4" />}
                  accent="teal"
                />
                <SummaryMetric
                  label="อาจารย์คุณวุฒิปริญญาเอก"
                  value={profile.doctoralInstructors.value}
                  unit="คน"
                  status={profile.doctoralInstructors.status}
                  caption="ไม่ระบุรายชื่อบุคคล (Demo)"
                  icon={<BookMarked className="h-4 w-4" />}
                  accent="blue"
                />
                <SummaryMetric
                  label="อาจารย์ดำรงตำแหน่งทางวิชาการ"
                  value={profile.academicPositionInstructors.value}
                  unit="คน"
                  status={profile.academicPositionInstructors.status}
                  caption="รวมตำแหน่ง ผศ. / รศ. / ศ. (Demo)"
                  icon={<Award className="h-4 w-4" />}
                  accent="teal"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="space-y-4 xl:col-span-8">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">
                        สรุปตัวชี้วัดสำคัญประจำปีการศึกษา {selectedYear}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setActiveTab('indicators')}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        ดูตารางตัวชี้วัดทั้งหมด
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      ค่า 0 ที่ตรวจสอบแล้วจะแสดงเป็น &ldquo;ค่าเป็น 0&rdquo; แยกจาก &ldquo;ขาดข้อมูล&rdquo; อย่างชัดเจน
                    </p>

                    <div className="mt-4 divide-y divide-slate-100">
                      {profile.indicatorMeasurements.map((m) => {
                        const ind = getIndicatorById(m.indicatorId);
                        return (
                          <div
                            key={m.indicatorId}
                            className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-medium text-blue-800">
                                  {m.indicatorId}
                                </span>
                                <span className="text-sm font-medium text-slate-900">
                                  {ind?.nameTh}
                                </span>
                              </div>
                              {m.noteTh && (
                                <p className="mt-0.5 text-xs text-slate-500">{m.noteTh}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 shrink-0">
                              <ActualTargetDisplay
                                actual={m.actual}
                                target={m.target}
                                unitTh={ind?.unitTh}
                                status={m.status}
                                layout="inline"
                              />
                              <StatusBadge status={m.status} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <aside className="space-y-6 xl:col-span-4">
                  <StatusSummaryPanel
                    title="สถานะข้อมูลตัวชี้วัดของหลักสูตร"
                    subtitle={`ปีการศึกษา ${selectedYear} (ข้อมูลตัวอย่าง)`}
                    counts={statusBreakdown}
                    unitLabel="ตัวชี้วัด"
                  />
                  <DataSourceNote
                    title={DEMO_DATA_BANNER_TEXT}
                    lastUpdatedTh={profile.lastUpdatedTh}
                    additionalNote="หากเป้าหมายระดับหลักสูตรไม่ได้กำหนดไว้ ระบบจะแสดง 'ไม่ระบุเป้าหมาย' และไม่ดึงค่าจากระดับคณะหรือมหาวิทยาลัยมาแทน"
                  />
                </aside>
              </div>
            </div>
          )}

          {/* TAB 2: FACULTY & STUDENTS */}
          {activeTab === 'faculty-students' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Academic Position Breakdown */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <h4 className="text-sm font-semibold text-slate-900">
                    โครงสร้างตำแหน่งทางวิชาการของอาจารย์ (ข้อมูลตัวอย่าง)
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    แสดงจำนวนรวมตามกลุ่มตำแหน่งเท่านั้น ไม่มีข้อมูลส่วนบุคคลหรือรายชื่ออาจารย์
                  </p>

                  <dl className="mt-4 divide-y divide-slate-100 text-sm">
                    {[
                      { label: 'ศาสตราจารย์ (ศ.)', field: profile.academicPositionBreakdown.professor },
                      { label: 'รองศาสตราจารย์ (รศ.)', field: profile.academicPositionBreakdown.associateProfessor },
                      { label: 'ผู้ช่วยศาสตราจารย์ (ผศ.)', field: profile.academicPositionBreakdown.assistantProfessor },
                      { label: 'อาจารย์ (อ.)', field: profile.academicPositionBreakdown.lecturer },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <dt className="font-medium text-slate-800">{row.label}</dt>
                          {row.field.noteTh && (
                            <p className="mt-0.5 text-xs text-slate-500">{row.field.noteTh}</p>
                          )}
                        </div>
                        <dd className="flex items-center gap-2.5 tabular-nums">
                          <span className="font-semibold text-slate-900">
                            {renderMetricFieldText(row.field, 'คน')}
                          </span>
                          <StatusBadge status={row.field.status} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>

                {/* Student Breakdown */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <h4 className="text-sm font-semibold text-slate-900">
                    โครงสร้างนักศึกษาประจำปีการศึกษา {selectedYear} (ข้อมูลตัวอย่าง)
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    จำแนกกลุ่มนักศึกษาและแยกความต่างระหว่างค่าเป็น 0 กับข้อมูลที่รอตรวจทาน/ไม่เกี่ยวข้อง
                  </p>

                  <dl className="mt-4 divide-y divide-slate-100 text-sm">
                    {[
                      { label: 'นักศึกษาแรกเข้า (ชั้นปีที่ 1)', field: profile.studentBreakdown.firstYear },
                      { label: 'นักศึกษาชั้นปีต่อเนื่อง', field: profile.studentBreakdown.continuing },
                      { label: 'กลุ่มคาดว่าจะสำเร็จการศึกษา', field: profile.studentBreakdown.graduatingCohort },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <dt className="font-medium text-slate-800">{row.label}</dt>
                          {row.field.noteTh && (
                            <p className="mt-0.5 text-xs text-slate-500">{row.field.noteTh}</p>
                          )}
                        </div>
                        <dd className="flex items-center gap-2.5 tabular-nums">
                          <span className="font-semibold text-slate-900">
                            {renderMetricFieldText(row.field, 'คน')}
                          </span>
                          <StatusBadge status={row.field.status} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>

              {/* Publications Breakdown */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <h4 className="text-sm font-semibold text-slate-900">
                  ผลงานทางวิชาการและงานวิจัยของอาจารย์แยกตามประเภท (ข้อมูลตัวอย่าง)
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  สังเกตความแตกต่างระหว่าง &ldquo;0 เรื่อง (ค่าเป็น 0)&rdquo; กับ &ldquo;ขาดข้อมูล&rdquo;, &ldquo;รอดำเนินการ&rdquo; และ &ldquo;ไม่เกี่ยวข้อง&rdquo;
                </p>

                <div className="mt-4 divide-y divide-slate-100 text-sm">
                  {profile.publications.map((pub) => (
                    <div
                      key={pub.categoryTh}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{pub.categoryTh}</p>
                        {pub.count.noteTh && (
                          <p className="mt-0.5 text-xs text-slate-500">{pub.count.noteTh}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {renderMetricFieldText(pub.count, 'เรื่อง')}
                        </span>
                        <StatusBadge status={pub.count.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <DataSourceNote compact lastUpdatedTh={profile.lastUpdatedTh} />
            </div>
          )}

          {/* TAB 3: QUALITY INDICATORS */}
          {activeTab === 'indicators' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-base font-semibold text-slate-900">
                    รายการตัวชี้วัดคุณภาพทั้งหมด — ปีการศึกษา {selectedYear}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    แสดงค่าจริงและเป้าหมายระดับหลักสูตรแบบแยกส่วน (ข้อมูลตัวอย่างเท่านั้น)
                  </p>
                </div>
              </div>

              <ResponsiveDataTable
                columns={indicatorColumns}
                data={profile.indicatorMeasurements}
                rowKey={(row) => row.indicatorId}
                caption="ตารางตัวชี้วัดคุณภาพของหลักสูตร"
              />

              <DataSourceNote compact lastUpdatedTh={profile.lastUpdatedTh} />
            </div>
          )}

          {/* TAB 4: PERFORMANCE TREND */}
          {activeTab === 'trend' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h4 className="text-base font-semibold text-slate-900">
                    แนวโน้มผลการดำเนินงานย้อนหลัง (พ.ศ. 2567–2569)
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    เปรียบเทียบค่าจริงกับเป้าหมายระดับหลักสูตรในแต่ละปีการศึกษา (ปีที่ไม่มีข้อมูลจะไม่ถูกแปลงเป็น 0)
                  </p>
                </div>
                <IndicatorSelect
                  id="profile-trend-indicator"
                  label="เลือกตัวชี้วัด"
                  indicators={NUMERIC_INDICATORS}
                  value={trendIndicatorId}
                  onChange={setTrendIndicatorId}
                  className="w-full sm:w-80"
                />
              </div>

              <HistoricalTrendChart
                title={`${selectedTrendIndicator.code} · ${selectedTrendIndicator.nameTh}`}
                subtitle={`${curriculum?.code} — ${curriculum?.nameTh} (ข้อมูลตัวอย่าง)`}
                unitTh={selectedTrendIndicator.unitTh}
                points={trendPoints}
                maxReference={selectedTrendIndicator.chartMaxReference}
              />

              {/* Multi-year breakdown table */}
              <ResponsiveDataTable
                columns={[
                  {
                    key: 'year',
                    header: 'ปีการศึกษา',
                    render: (row) => (
                      <span className="font-medium text-slate-900 tabular-nums">
                        ปีการศึกษา {row.year}
                      </span>
                    ),
                  },
                  {
                    key: 'actual-target',
                    header: 'ค่าจริง / เป้าหมายระดับหลักสูตร',
                    render: (row) => (
                      <ActualTargetDisplay
                        actual={row.actual}
                        target={row.target}
                        unitTh={selectedTrendIndicator.unitTh}
                        status={row.status}
                        layout="inline"
                      />
                    ),
                  },
                  {
                    key: 'status',
                    header: 'สถานะข้อมูล',
                    render: (row) => <StatusBadge status={row.status} showEnglish />,
                  },
                ]}
                data={trendPoints}
                rowKey={(row) => String(row.year)}
                caption="ตารางแนวโน้มตัวชี้วัดรายปีการศึกษา"
              />
            </div>
          )}

          {/* TAB 5: DATA SOURCES */}
          {activeTab === 'sources' && (
            <div className="space-y-4">
              <DataSourceNote
                title={DEMO_DATA_BANNER_TEXT}
                sourceSummary="ตารางด้านล่างแสดงตัวอย่างโครงสร้างการบันทึกแหล่งที่มาข้อมูล (Data Provenance) เพื่อให้ผู้บริหารตรวจสอบได้ว่าข้อมูลแต่ละหมวดหมู่มาจากไฟล์ใดและอัปเดตล่าสุดเมื่อใด"
                lastUpdatedTh={profile.lastUpdatedTh}
              />

              <ResponsiveDataTable
                columns={sourceColumns}
                data={profile.dataSources}
                rowKey={(row) => row.id}
                caption="ตารางแหล่งที่มาและความสดใหม่ของข้อมูลตัวอย่าง"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
