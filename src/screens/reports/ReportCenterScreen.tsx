import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  GitCompare,
  GraduationCap,
  History,
  Landmark,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { loadAnalyticsDataset } from '../../lib/analyticsService';
import { getSystemSettings } from '../../lib/adminService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import {
  createDefaultReportFilters,
  downloadPrintableReportHtml,
  exportReportToExcel,
  generateReportDocument,
  getAllowedReportTemplates,
  listScopedExportHistory,
  recordReportExportHistory,
  triggerReportPdfPrint,
} from '../../lib/reportingService';
import type { AnalyticsDataset } from '../../types/analytics';
import type { ResolvedUserScope, UserProfile as AuthenticatedUser } from '../../types/auth';
import type {
  GeneratedReportDocument,
  PageOrientation,
  ReportExportHistoryDoc,
  ReportFilterState,
  ReportTemplateId,
  SystemSettingsDoc,
} from '../../types/module8';
import { ReportFilterBar } from './ReportFilterBar';
import { ReportPreviewView } from './ReportPreviewView';

interface ReportCenterScreenProps {
  user: AuthenticatedUser;
  scope: ResolvedUserScope;
  onNavigateToEvidence?: () => void;
}

const TEMPLATE_ICONS: Record<ReportTemplateId, React.ReactNode> = {
  'university-executive': <Landmark className="w-5 h-5" />,
  'faculty-performance': <Building2 className="w-5 h-5" />,
  'curriculum-performance': <GraduationCap className="w-5 h-5" />,
  comparative: <GitCompare className="w-5 h-5" />,
  'research-publication': <BookOpen className="w-5 h-5" />,
  'evidence-completeness': <FolderCheck className="w-5 h-5" />,
  historical: <History className="w-5 h-5" />,
};

export const ReportCenterScreen: React.FC<ReportCenterScreenProps> = ({
  user,
  scope,
  onNavigateToEvidence,
}) => {
  const allowedTemplates = useMemo(
    () => getAllowedReportTemplates(scope.role),
    [scope.role]
  );

  const [activeTab, setActiveTab] = useState<'builder' | 'history'>('builder');
  const [selectedTemplateId, setSelectedTemplateId] = useState<ReportTemplateId>(
    allowedTemplates[0]?.id ?? 'curriculum-performance'
  );
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [settings, setSettings] = useState<SystemSettingsDoc | null>(null);
  const [filters, setFilters] = useState<ReportFilterState | null>(null);
  const [previewReport, setPreviewReport] =
    useState<GeneratedReportDocument | null>(null);
  const [orientation, setOrientation] = useState<PageOrientation>('landscape');
  const [exportHistory, setExportHistory] = useState<ReportExportHistoryDoc[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [exportBusy, setExportBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadAll = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [ds, sysSettings, hist] = await Promise.all([
          loadAnalyticsDataset(scope, { forceRefresh }),
          getSystemSettings().catch(() => null),
          listScopedExportHistory(user).catch(() => []),
        ]);
        setDataset(ds);
        setSettings(sysSettings);
        setExportHistory(hist);
        setFilters((prev) => prev ?? createDefaultReportFilters(ds, scope));
        if (sysSettings?.defaultPageOrientation) {
          setOrientation(sysSettings.defaultPageOrientation);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลรายงานจากฐานข้อมูลได้'
        );
      } finally {
        setLoading(false);
      }
    },
    [scope, user]
  );

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const handleGeneratePreview = (templateOverride?: ReportTemplateId) => {
    if (!dataset || !filters) return;
    setErrorMsg(null);
    setStatusBanner(null);
    const tplId = templateOverride ?? selectedTemplateId;
    try {
      const doc = generateReportDocument({
        templateId: tplId,
        dataset,
        rawFilters: filters,
        user,
        scope,
        settings,
      });
      setSelectedTemplateId(tplId);
      setOrientation(doc.recommendedOrientation);
      setPreviewReport(doc);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างตัวอย่างรายงานได้'
      );
    }
  };

  const handleExportExcel = async () => {
    if (!previewReport) return;
    setExportBusy(true);
    setErrorMsg(null);
    setStatusBanner(null);
    try {
      const { fileName, rowCount } = exportReportToExcel(previewReport, settings);
      await recordReportExportHistory({
        user,
        report: previewReport,
        fileFormat: 'EXCEL',
        orientation: 'n/a',
        fileName,
        rowCount,
        status: 'COMPLETED',
      });
      const hist = await listScopedExportHistory(user).catch(() => exportHistory);
      setExportHistory(hist);
      setStatusBanner(`ส่งออกไฟล์ Excel "${fileName}" สำเร็จ (${rowCount} แถวข้อมูล) และบันทึกประวัติแล้ว`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดขณะส่งออกไฟล์ Excel'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportPdfPrint = async () => {
    if (!previewReport) return;
    setExportBusy(true);
    setErrorMsg(null);
    try {
      const fileName = `${previewReport.templateId}_${previewReport.academicYearIds.join('-') || 'ALL'}.pdf`;
      const rowCount =
        previewReport.performanceRows.length +
        previewReport.publicationRows.length +
        previewReport.evidenceRows.length +
        previewReport.historicalRows.length;
      await recordReportExportHistory({
        user,
        report: previewReport,
        fileFormat: 'PDF',
        orientation,
        fileName,
        rowCount,
        status: 'COMPLETED',
      }).catch(() => undefined);
      triggerReportPdfPrint(orientation);
      const hist = await listScopedExportHistory(user).catch(() => exportHistory);
      setExportHistory(hist);
      setStatusBanner('เปิดหน้าต่างพิมพ์ A4 ภาษาไทยเรียบร้อยแล้ว (เลือก Save as PDF เพื่อบันทึก)');
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportPrintableHtml = async () => {
    if (!previewReport) return;
    setExportBusy(true);
    setErrorMsg(null);
    try {
      const { fileName, rowCount } = downloadPrintableReportHtml(
        previewReport,
        orientation,
        settings
      );
      await recordReportExportHistory({
        user,
        report: previewReport,
        fileFormat: 'PRINT_HTML',
        orientation,
        fileName,
        rowCount,
        status: 'COMPLETED',
      });
      const hist = await listScopedExportHistory(user).catch(() => exportHistory);
      setExportHistory(hist);
      setStatusBanner(`ดาวน์โหลดเอกสารพร้อมพิมพ์ "${fileName}" สำเร็จ และบันทึกประวัติแล้ว`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดขณะสร้างเอกสารพร้อมพิมพ์'
      );
    } finally {
      setExportBusy(false);
    }
  };

  if (loading && !dataset) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">กำลังโหลดข้อมูลจริงจากฐานข้อมูลสำหรับศูนย์รายงาน...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Header (Hidden when printing A4 PDF) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            ศูนย์รายงานและการส่งออก (Report Center & Export Management)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            สร้างรายงานจากข้อมูลจริงใน Firestore พร้อมระบบพรีวิว ส่งออก Excel หลายชีต และพิมพ์ A4 PDF ภาษาไทยตามสิทธิ์ RBAC
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab('builder');
              }}
              className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                activeTab === 'builder'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              สร้างและพรีวิวรายงาน
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewReport(null);
                setActiveTab('history');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                activeTab === 'history'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              ประวัติการส่งออก ({exportHistory.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadAll(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรชข้อมูล
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 print:hidden">
          {errorMsg}
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 print:hidden">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* TAB 1: REPORT BUILDER & PREVIEW */}
      {activeTab === 'builder' && dataset && filters && (
        <>
          {previewReport ? (
            <div className="space-y-4">
              {/* Quick Template Switcher in Preview Mode */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2 print:hidden">
                <span className="text-[11px] font-medium text-slate-500 px-2">
                  สลับเทมเพลตรายงาน:
                </span>
                {allowedTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleGeneratePreview(tpl.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      previewReport.templateId === tpl.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tpl.templateNumber}: {tpl.titleTH}
                  </button>
                ))}
              </div>

              <ReportPreviewView
                report={previewReport}
                settings={settings}
                orientation={orientation}
                onOrientationChange={setOrientation}
                onExportExcel={() => void handleExportExcel()}
                onExportPdfPrint={() => void handleExportPdfPrint()}
                onExportPrintableHtml={() => void handleExportPrintableHtml()}
                onBack={() => setPreviewReport(null)}
                exportBusy={exportBusy}
                onDrillDownEvidence={onNavigateToEvidence}
              />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Step 1: Select Report Template */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    ขั้นที่ 1: เลือกประเภทรายงาน / เทมเพลตมาตรฐาน ({allowedTemplates.length} รายการตามสิทธิ์)
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {allowedTemplates.map((tpl) => {
                    const isSelected = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50/60 border-indigo-500 ring-2 ring-indigo-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {TEMPLATE_ICONS[tpl.id]}
                          </div>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {tpl.templateNumber}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 mt-3">
                          {tpl.titleTH}
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {tpl.titleEN}
                        </p>
                        <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                          {tpl.descriptionTH}
                        </p>
                        <div className="mt-3 pt-2 border-t border-slate-100 flex flex-wrap gap-1">
                          {tpl.worksheets.map((ws) => (
                            <span
                              key={ws}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600"
                            >
                              {ws}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 2: Configure 11 Filters */}
              <ReportFilterBar
                dataset={dataset}
                scope={scope}
                templateId={selectedTemplateId}
                filters={filters}
                onChange={setFilters}
                onReset={() =>
                  setFilters(createDefaultReportFilters(dataset, scope))
                }
              />

              {/* Step 3: Generate Preview CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white rounded-2xl p-5">
                <div>
                  <h3 className="text-sm font-semibold">
                    พร้อมสร้างตัวอย่างรายงานจากข้อมูลจริงในฐานข้อมูล
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    ตรวจสอบตาราง แผนภูมิ แหล่งข้อมูล และหมายเหตุก่อนส่งออกเป็น Excel (.xlsx) หรือ A4 PDF ภาษาไทย
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleGeneratePreview()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-indigo-50 text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  <Eye className="w-4 h-4 text-indigo-600" />
                  แสดงตัวอย่างรายงาน (Preview Report)
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: EXPORT HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                ประวัติการส่งออกรายงาน (Report Export History)
              </h2>
              <p className="text-xs text-slate-500">
                {user.role === 'admin'
                  ? 'ผู้ดูแลระบบสามารถตรวจสอบประวัติการส่งออกรายงานของผู้ใช้งานทุกคนได้'
                  : 'แสดงเฉพาะประวัติการส่งออกรายงานที่คุณเป็นผู้สร้าง'}
              </p>
            </div>
          </div>

          {exportHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              ยังไม่มีประวัติการส่งออกรายงานในระบบ
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">วัน-เวลาที่ส่งออก</th>
                    <th className="px-3 py-2.5 font-semibold">รายงาน / ชื่อไฟล์</th>
                    <th className="px-3 py-2.5 font-semibold">ปีการศึกษา</th>
                    <th className="px-3 py-2.5 font-semibold">ขอบเขตข้อมูล</th>
                    <th className="px-3 py-2.5 font-semibold">รูปแบบ</th>
                    <th className="px-3 py-2.5 font-semibold text-right">จำนวนแถว</th>
                    <th className="px-3 py-2.5 font-semibold">ผู้ส่งออก</th>
                    <th className="px-3 py-2.5 font-semibold">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exportHistory.map((item) => (
                    <tr key={item.exportId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {formatThaiDateTime(item.generatedAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {item.reportTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {item.fileName}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{item.academicYearId}</td>
                      <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">
                        {item.scopeSummary}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {item.fileFormat === 'EXCEL' ? (
                            <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                          ) : item.fileFormat === 'PDF' ? (
                            <Printer className="w-3 h-3 text-slate-700" />
                          ) : (
                            <FileText className="w-3 h-3 text-indigo-600" />
                          )}
                          {item.fileFormat}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {item.rowCount.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div>{item.generatedByName}</div>
                        <div className="text-[11px] text-slate-400">
                          {item.generatedByEmail}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${
                            item.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
