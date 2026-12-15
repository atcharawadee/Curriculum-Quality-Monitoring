import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Download,
  Info,
  Layers,
  Loader2,
  Plus,
  Settings2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import {
  exportAnalyticsRowsToExcel,
  getPublicationAnalytics,
} from '../../lib/analyticsService';
import { extractErrorMessageTh } from '../../lib/masterDataService';
import {
  createAcademicPublication,
  createPublicationCategory,
  seedDefaultPublicationCategories,
  updatePublicationCategory,
} from '../../lib/publicationService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type {
  AnalyticsDataset,
  AnalyticsFilterState,
  PublicationCategoryDoc,
} from '../../types/analytics';
import {
  CHART_SERIES_PALETTE,
  StackedCategoryBarChart,
  StatusDonutChart,
} from './AnalyticsCharts';

export interface PublicationAnalyticsPanelProps {
  dataset: AnalyticsDataset;
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onDatasetRefresh: () => Promise<void>;
}

export function PublicationAnalyticsPanel({
  dataset,
  currentUser,
  userScope,
  filters,
  onDatasetRefresh,
}: PublicationAnalyticsPanelProps) {
  const isAdmin = userScope.role === 'admin';
  const analytics = useMemo(
    () => getPublicationAnalytics(dataset, filters),
    [dataset, filters]
  );

  const [showManageModal, setShowManageModal] = useState<'categories' | 'addPub' | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Category Form State
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Publication Form State
  const [pubTitle, setPubTitle] = useState('');
  const [pubCategoryId, setPubCategoryId] = useState('');
  const [pubAuthors, setPubAuthors] = useState('');
  const [pubVenue, setPubVenue] = useState('');
  const [pubDoi, setPubDoi] = useState('');
  const [pubFacultyIds, setPubFacultyIds] = useState<string[]>([]);
  const [pubCurriculumIds, setPubCurriculumIds] = useState<string[]>([]);

  const yearDoc = dataset.academicYears.find(
    (y) => y.academicYearId === analytics.academicYearId
  );
  const isYearClosed = yearDoc?.status === 'Closed';

  const yearFaculties = useMemo(
    () =>
      dataset.facultyYearRecords
        .filter((f) => f.academicYearId === analytics.academicYearId && f.isActive)
        .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode)),
    [dataset.facultyYearRecords, analytics.academicYearId]
  );

  const yearCurricula = useMemo(
    () =>
      dataset.curriculumYearRecords
        .filter(
          (c) =>
            c.academicYearId === analytics.academicYearId &&
            c.isActive &&
            (pubFacultyIds.length === 0 || pubFacultyIds.includes(c.facultyId))
        )
        .sort((a, b) => a.curriculumCode.localeCompare(b.curriculumCode)),
    [dataset.curriculumYearRecords, analytics.academicYearId, pubFacultyIds]
  );

  const categoryNameMap = useMemo(
    () =>
      new Map(
        dataset.publicationCategories.map((c) => [c.categoryId, c.categoryName])
      ),
    [dataset.publicationCategories]
  );

  const handleSeedCategories = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const created = await seedDefaultPublicationCategories(currentUser);
      await onDatasetRefresh();
      setFeedback({
        type: 'success',
        message:
          created.length > 0
            ? `เพิ่มหมวดหมู่ผลงานวิชาการมาตรฐานสำเร็จ ${created.length} หมวดหมู่`
            : 'หมวดหมู่ผลงานวิชาการมาตรฐานทั้ง 12 หมวดมีครบถ้วนในระบบแล้ว',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractErrorMessageTh(err, 'ไม่สามารถสร้างหมวดหมู่มาตรฐานได้'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await createPublicationCategory(currentUser, {
        categoryCode: catCode,
        categoryName: catName,
        categoryNameEn: catNameEn,
        description: catDesc,
      });
      setCatCode('');
      setCatName('');
      setCatNameEn('');
      setCatDesc('');
      await onDatasetRefresh();
      setFeedback({
        type: 'success',
        message: 'เพิ่มหมวดหมู่ผลงานวิชาการใหม่เรียบร้อยแล้ว',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractErrorMessageTh(err, 'ไม่สามารถเพิ่มหมวดหมู่ผลงานได้'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCategoryStatus = async (cat: PublicationCategoryDoc) => {
    setBusy(true);
    setFeedback(null);
    try {
      await updatePublicationCategory(currentUser, cat.categoryId, {
        status: cat.status === 'active' ? 'inactive' : 'active',
      });
      await onDatasetRefresh();
      setFeedback({
        type: 'success',
        message: `อัปเดตสถานะหมวดหมู่ "${cat.categoryName}" เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractErrorMessageTh(err, 'ไม่สามารถอัปเดตสถานะหมวดหมู่ได้'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePublication = async (e: FormEvent) => {
    e.preventDefault();
    if (!analytics.academicYearId) return;
    setBusy(true);
    setFeedback(null);
    try {
      await createAcademicPublication(currentUser, {
        title: pubTitle,
        categoryId:
          pubCategoryId || analytics.activeCategories[0]?.categoryId || '',
        academicYearId: analytics.academicYearId,
        facultyIds: pubFacultyIds,
        curriculumIds: pubCurriculumIds,
        authors: pubAuthors,
        venue: pubVenue,
        doiOrReference: pubDoi,
      });
      setPubTitle('');
      setPubAuthors('');
      setPubVenue('');
      setPubDoi('');
      setPubFacultyIds([]);
      setPubCurriculumIds([]);
      await onDatasetRefresh();
      setShowManageModal(null);
      setFeedback({
        type: 'success',
        message: 'บันทึกผลงานวิชาการ (ตรวจสอบการไม่นับซ้ำแล้ว) เรียบร้อย',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractErrorMessageTh(err, 'ไม่สามารถบันทึกผลงานวิชาการได้'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportPublications = () => {
    const rows = analytics.filteredPublications.map((p) => ({
      ปีการศึกษา: p.academicYearBE,
      รหัสผลงาน: p.publicationId,
      ชื่อผลงาน: p.title,
      ประเภทผลงาน: categoryNameMap.get(p.categoryId) ?? p.categoryId,
      ผู้แต่ง: p.authors,
      แหล่งตีพิมพ์: p.venue || '—',
      DOI_อ้างอิง: p.doiOrReference || '—',
      จำนวนคณะร่วม: p.facultyIds.length,
      จำนวนหลักสูตรร่วม: p.curriculumIds.length,
    }));
    exportAnalyticsRowsToExcel(
      rows,
      `Publication_Analytics_${yearDoc?.year ?? analytics.academicYearId}.xlsx`,
      'Publications'
    );
  };

  // Stacked Bar Data by Year
  const stackedTrendData = analytics.trendByYear.map((pt) => {
    const row: Record<string, string | number> = {
      yearLabel: `พ.ศ. ${pt.academicYearBE}`,
    };
    for (const cat of analytics.activeCategories) {
      row[cat.categoryId] = pt.byCategory[cat.categoryId] ?? 0;
    }
    return row;
  });

  const nonZeroCategories = analytics.activeCategories.filter((cat) =>
    analytics.trendByYear.some((pt) => (pt.byCategory[cat.categoryId] ?? 0) > 0)
  );

  return (
    <div className="space-y-6">
      {/* Deduplication Rule & Admin Actions */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
        <div className="flex max-w-3xl items-start gap-2.5 text-xs text-blue-950">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p className="leading-relaxed">{analytics.deduplicationRuleTh}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setShowManageModal('categories');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>จัดการประเภทผลงาน ({dataset.publicationCategories.length})</span>
              </button>
              <button
                type="button"
                disabled={isYearClosed || analytics.activeCategories.length === 0}
                onClick={() => {
                  setFeedback(null);
                  setPubCategoryId(analytics.activeCategories[0]?.categoryId ?? '');
                  setShowManageModal('addPub');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>บันทึกผลงานวิชาการ</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportPublications}
            disabled={analytics.filteredPublications.length === 0}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ส่งออก Excel</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ผลงานวิชาการรวม (ไม่นับซ้ำ)</span>
            <BookMarked className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.totalDistinctPublications}{' '}
            <span className="text-xs font-normal text-slate-500">ผลงาน</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            นับจากรหัสผลงาน (Distinct Publication ID)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ประเภทผลงานที่ใช้งานอยู่</span>
            <Layers className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.activeCategories.length}{' '}
            <span className="text-xs font-normal text-slate-500">ประเภท</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Dynamic Categories จากฐานข้อมูล Firestore
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ผลงานร่วมหลายคณะ (Co-authored)</span>
            <Users className="h-4 w-4 text-indigo-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-900 tabular-nums">
            {analytics.multiFacultyCoAuthoredCount}{' '}
            <span className="text-xs font-normal text-slate-500">ผลงาน</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            นับเพียง 1 ครั้งในยอดรวมมหาวิทยาลัย
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ผลงานร่วมหลายหลักสูตร</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-teal-900 tabular-nums">
            {analytics.multiCurriculumCoAuthoredCount}{' '}
            <span className="text-xs font-normal text-slate-500">ผลงาน</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            ไม่นับซ้ำในยอดรวมคณะและมหาวิทยาลัย
          </p>
        </div>
      </div>

      {/* Charts: Category Donut + Multi-Year Stacked Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            สัดส่วนผลงานตามประเภท (Dynamic Categories)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            แสดงเฉพาะประเภทผลงานที่มีรายการในปีการศึกษาที่เลือก
          </p>
          <div className="mt-4">
            <StatusDonutChart
              centerLabel="ผลงานรวม"
              centerValue={analytics.totalDistinctPublications}
              slices={analytics.byCategory
                .filter((c) => c.distinctCount > 0)
                .map((c, idx) => ({
                  name: c.categoryName,
                  value: c.distinctCount,
                  color: CHART_SERIES_PALETTE[idx % CHART_SERIES_PALETTE.length],
                }))}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">
            แนวโน้มผลงานวิจัยและผลงานวิชาการแยกตามปีการศึกษา
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            กราฟแท่งแบบซ้อน (Stacked Bar) แยกตามประเภทผลงาน (ไม่นับซ้ำ)
          </p>
          <div className="mt-4">
            <StackedCategoryBarChart
              data={stackedTrendData}
              xKey="yearLabel"
              categories={nonZeroCategories.map((c) => ({
                key: c.categoryId,
                label: c.categoryName,
              }))}
              unit="ผลงาน"
              height={260}
            />
          </div>
        </section>
      </div>

      {/* Curriculum Publication Comparison Table by Category */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          ตารางเปรียบเทียบผลงานวิชาการรายหลักสูตรแยกตามประเภทผลงาน
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          แสดงชื่อคณะกำกับทุกหลักสูตร พร้อมระบุจำนวนผลงานร่วมหลายหลักสูตร (Co-authored)
        </p>

        {analytics.byCurriculum.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="ยังไม่มีข้อมูลหลักสูตรหรือผลงานวิชาการในปีการศึกษานี้"
              description={
                isAdmin
                  ? 'ผู้ดูแลระบบสามารถคลิก "จัดการประเภทผลงาน" เพื่อเพิ่มหมวดหมู่มาตรฐาน 12 หมวด และบันทึกผลงานวิชาการได้ทันที'
                  : 'ยังไม่มีข้อมูลผลงานวิชาการที่บันทึกไว้ในปีการศึกษาที่เลือก'
              }
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">หลักสูตร / คณะ</th>
                  <th className="px-3 py-2.5 font-semibold text-right">
                    รวมผลงาน
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-right">
                    ผลงานร่วม
                  </th>
                  {analytics.activeCategories.slice(0, 6).map((cat) => (
                    <th
                      key={cat.categoryId}
                      className="px-3 py-2.5 font-semibold text-right"
                      title={cat.categoryName}
                    >
                      {cat.categoryCode}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {analytics.byCurriculum.map((row) => (
                  <tr key={row.curriculumId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {row.curriculumCode} · {row.curriculumName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        คณะ: {row.facultyName}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900">
                      {row.distinctCount}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-indigo-700">
                      {row.coAuthoredCount}
                    </td>
                    {analytics.activeCategories.slice(0, 6).map((cat) => (
                      <td
                        key={cat.categoryId}
                        className="px-3 py-2.5 text-right tabular-nums text-slate-700"
                      >
                        {row.byCategory[cat.categoryId] ?? 0}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Admin Modal: Manage Publication Categories */}
      {isAdmin && showManageModal === 'categories' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="จัดการประเภทผลงานวิจัยและวิชาการ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  จัดการประเภทผลงานวิจัยและวิชาการ (Dynamic Categories)
                </h3>
                <p className="text-xs text-slate-500">
                  รองรับการเพิ่ม แก้ไข หรือปิดใช้งานประเภทผลงานในอนาคตโดยไม่ต้องแก้ไขโค้ด
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManageModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs">
                <span className="text-blue-900">
                  ต้องการเริ่มต้นอย่างรวดเร็วด้วยหมวดหมู่ผลงานวิชาการมาตรฐาน 12 ประเภท?
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSeedCategories()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>สร้างหมวดหมู่มาตรฐาน 12 ประเภท</span>
                </button>
              </div>

              {/* Add Custom Category Form */}
              <form
                onSubmit={(e) => void handleCreateCategory(e)}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสหมวดหมู่ *
                  </label>
                  <input
                    required
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value)}
                    placeholder="เช่น PUB-CREATIVE"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อประเภทผลงาน (ไทย) *
                  </label>
                  <input
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="เช่น งานสร้างสรรค์ระดับนานาชาติ"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อภาษาอังกฤษ
                  </label>
                  <input
                    value={catNameEn}
                    onChange={(e) => setCatNameEn(e.target.value)}
                    placeholder="International Creative Work"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    คำอธิบาย
                  </label>
                  <input
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="รายละเอียดขอบเขตประเภทผลงาน"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>เพิ่มประเภทผลงานใหม่</span>
                  </button>
                </div>
              </form>

              {/* Category List */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 font-semibold">รหัส</th>
                      <th className="px-3 py-2 font-semibold">ชื่อประเภทผลงาน</th>
                      <th className="px-3 py-2 font-semibold">สถานะ</th>
                      <th className="px-3 py-2 font-semibold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {dataset.publicationCategories.map((cat) => (
                      <tr key={cat.categoryId}>
                        <td className="px-3 py-2 font-mono font-semibold text-blue-800">
                          {cat.categoryCode}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">
                            {cat.categoryName}
                          </div>
                          {cat.categoryNameEn && (
                            <div className="text-[11px] text-slate-500">
                              {cat.categoryNameEn}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              cat.status === 'active'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {cat.status === 'active' ? 'ใช้งานอยู่' : 'ปิดใช้งาน'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleCategoryStatus(cat)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {cat.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Modal: Add Deduplicated Academic Publication */}
      {isAdmin && showManageModal === 'addPub' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="บันทึกผลงานวิชาการใหม่"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  บันทึกผลงานวิจัย / ผลงานวิชาการ (ปีการศึกษา {yearDoc?.year})
                </h3>
                <p className="text-xs text-slate-500">
                  ระบบตรวจสอบการซ้ำซ้อนด้วย DOI / ชื่อผลงาน และรองรับผู้แต่งร่วมหลายคณะและหลายหลักสูตร
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManageModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreatePublication(e)}
              className="flex-1 space-y-4 overflow-y-auto p-5 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700">
                  ชื่อผลงานวิชาการ *
                </label>
                <input
                  required
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  placeholder="ระบุชื่อบทความ หนังสือ สิทธิบัตร หรือนวัตกรรม"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700">
                    ประเภทผลงาน *
                  </label>
                  <select
                    required
                    value={pubCategoryId}
                    onChange={(e) => setPubCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {analytics.activeCategories.map((c) => (
                      <option key={c.categoryId} value={c.categoryId}>
                        {c.categoryCode} · {c.categoryName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">
                    DOI / เลขที่อ้างอิง (ใช้ตรวจจับผลงานซ้ำ)
                  </label>
                  <input
                    value={pubDoi}
                    onChange={(e) => setPubDoi(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    placeholder="เช่น 10.1016/j.example.2026.001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700">
                    ชื่อผู้แต่ง / คณะผู้วิจัย *
                  </label>
                  <input
                    required
                    value={pubAuthors}
                    onChange={(e) => setPubAuthors(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    placeholder="เช่น รศ.ดร.สมชาย ใจดี, ผศ.ดร.สุดา รักเรียน"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">
                    วารสาร / งานประชุม / แหล่งตีพิมพ์
                  </label>
                  <input
                    value={pubVenue}
                    onChange={(e) => setPubVenue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    placeholder="ชื่อวารสารหรือสำนักพิมพ์"
                  />
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-700">
                  คณะที่เกี่ยวข้อง (เลือกได้หลายคณะกรณีผลงานร่วม) *
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {yearFaculties.map((f) => {
                    const checked = pubFacultyIds.includes(f.facultyId);
                    return (
                      <button
                        key={f.facultyId}
                        type="button"
                        onClick={() =>
                          setPubFacultyIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== f.facultyId)
                              : [...prev, f.facultyId]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 font-medium ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {f.facultyCode} · {f.facultyNameTH}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-700">
                  หลักสูตรที่เกี่ยวข้อง (เลือกได้หลายหลักสูตร)
                </p>
                <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {yearCurricula.map((c) => {
                    const checked = pubCurriculumIds.includes(c.curriculumId);
                    return (
                      <button
                        key={c.curriculumId}
                        type="button"
                        onClick={() =>
                          setPubCurriculumIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== c.curriculumId)
                              : [...prev, c.curriculumId]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 font-medium ${
                          checked
                            ? 'border-teal-600 bg-teal-50 text-teal-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {c.curriculumCode} · {c.curriculumNameTH}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowManageModal(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>บันทึกผลงาน</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
