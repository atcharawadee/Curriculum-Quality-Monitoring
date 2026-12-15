import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  Info,
  Loader2,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PrivateAIClientError,
  requestGenerateReportSummary,
  type PrivateAIResponseResult,
} from '../../lib/aiClient';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  GeneratedReportDocument,
  PageOrientation,
  SystemSettingsDoc,
} from '../../types/module8';

interface ReportPreviewViewProps {
  report: GeneratedReportDocument;
  settings: SystemSettingsDoc | null;
  orientation: PageOrientation;
  onOrientationChange: (next: PageOrientation) => void;
  onExportExcel: () => void;
  onExportPdfPrint: () => void;
  onExportPrintableHtml: () => void;
  onBack: () => void;
  exportBusy: boolean;
  onDrillDownEvidence?: () => void;
}

const KPI_TONE_CLASSES: Record<string, string> = {
  neutral: 'bg-slate-50 border-slate-200 text-slate-900',
  emerald: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
  amber: 'bg-amber-50/70 border-amber-200 text-amber-950',
  rose: 'bg-rose-50/70 border-rose-200 text-rose-950',
  indigo: 'bg-indigo-50/70 border-indigo-200 text-indigo-950',
  sky: 'bg-sky-50/70 border-sky-200 text-sky-950',
};

const EVAL_BADGE: Record<string, string> = {
  Achieved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Not Achieved': 'bg-rose-50 text-rose-700 border-rose-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'Target Not Set': 'bg-slate-100 text-slate-600 border-slate-200',
  'Not Applicable': 'bg-slate-50 text-slate-500 border-slate-200',
};

export const ReportPreviewView: React.FC<ReportPreviewViewProps> = ({
  report,
  settings,
  orientation,
  onOrientationChange,
  onExportExcel,
  onExportPdfPrint,
  onExportPrintableHtml,
  onBack,
  exportBusy,
  onDrillDownEvidence,
}) => {
  const universityName =
    settings?.universityName || 'ระบบติดตามคุณภาพหลักสูตร (Curriculum Quality Monitoring)';
  const headerSubtitle =
    settings?.reportHeaderText || 'รายงานติดตามและประเมินคุณภาพการศึกษาภายใน';
  const footerText =
    settings?.reportFooterText ||
    'เอกสารสร้างจากฐานข้อมูลจริงของระบบ Curriculum Quality Monitoring System';

  const hasComparisonChart =
    report.primaryChartData.length > 0 &&
    report.primaryChartData.some(
      (d) => d.actual !== undefined || d.target !== undefined
    );

  // Optional on-demand Bangkok University Private AI narrative draft (read-only, never alters report numbers)
  const [aiDraft, setAiDraft] = useState<PrivateAIResponseResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<{ message: string; retryable: boolean } | null>(
    null
  );
  const [aiCopied, setAiCopied] = useState(false);

  const handleGenerateAiSummary = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiCopied(false);
    try {
      const sampleRows =
        report.performanceRows.length > 0
          ? report.performanceRows.slice(0, 20).map((r) => ({
              code: r.indicatorCode,
              name: `${r.curriculumName || r.facultyName || 'ระดับมหาวิทยาลัย'} — ${r.indicatorName}`,
              actual: r.actualDisplay,
              target: r.targetDisplay,
              status: r.evaluationStatus,
              note: r.gapDisplay,
            }))
          : report.publicationRows.length > 0
            ? report.publicationRows.slice(0, 20).map((p) => ({
                code: p.categoryName,
                name: p.title,
                note: `${p.facultyNames} (${p.academicYearBE})`,
              }))
            : report.evidenceRows.slice(0, 20).map((e) => ({
                code: e.categoryName,
                name: e.documentName,
                status: e.status,
                note: e.scopeLabel,
              }));

      const res = await requestGenerateReportSummary({
        reportTitleTh: report.titleTH,
        reportCode: report.templateNumber,
        academicYearLabel: report.academicYearLabel,
        scopeSummaryTh: report.scopeSummary,
        kpis: report.kpis.map((k) => ({
          label: k.label,
          value: k.value,
          subtext: k.sublabel,
        })),
        sampleRows,
      });
      setAiDraft(res);
    } catch (err) {
      if (err instanceof PrivateAIClientError) {
        setAiError({ message: err.message, retryable: err.retryable });
      } else {
        setAiError({
          message:
            err instanceof Error
              ? err.message
              : 'ไม่สามารถเชื่อมต่อ Bangkok University Private AI API ได้ในขณะนี้',
          retryable: true,
        });
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyAiDraft = async () => {
    if (!aiDraft) return;
    try {
      await navigator.clipboard.writeText(aiDraft.content);
      setAiCopied(true);
      setTimeout(() => setAiCopied(false), 2000);
    } catch {
      // Clipboard API may be restricted in iframe
    }
  };

  return (
    <div className="space-y-4">
      {/* Action Toolbar (Hidden when printing A4 PDF) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs print:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับไปตั้งค่ารายงาน
          </button>

          <div className="inline-flex items-center rounded-xl border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              type="button"
              onClick={() => onOrientationChange('portrait')}
              className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                orientation === 'portrait'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              A4 แนวตั้ง (Portrait)
            </button>
            <button
              type="button"
              onClick={() => onOrientationChange('landscape')}
              className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                orientation === 'landscape'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              A4 แนวนอน (Landscape)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void handleGenerateAiSummary()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-800 text-xs font-semibold cursor-pointer"
            title="ใช้ Bangkok University Private AI (bu-nai/gemma-4-31b-it) สร้างฉบับร่างบทสรุปผู้บริหารเพื่อช่วยตรวจสอบ"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            ร่างบทสรุป (BU Private AI)
          </button>
          <button
            type="button"
            disabled={exportBusy}
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            ส่งออก Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={exportBusy}
            onClick={onExportPdfPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            พิมพ์ / บันทึกเป็น PDF (A4)
          </button>
          <button
            type="button"
            disabled={exportBusy}
            onClick={onExportPrintableHtml}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
            title="ดาวน์โหลดไฟล์ HTML พร้อมจัดหน้า A4 ภาษาไทย สำหรับสั่งพิมพ์เป็น PDF แบบออฟไลน์"
          >
            <FileCode2 className="w-4 h-4 text-indigo-600" />
            <Download className="w-3.5 h-3.5" />
            ไฟล์พร้อมพิมพ์ (.html)
          </button>
        </div>
      </div>

      {/* Private AI Draft Review Panel (Hidden on print; never alters official report figures) */}
      {(aiError || aiDraft) && (
        <div className="bg-white border border-indigo-200 rounded-2xl p-4 shadow-xs space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-900">
                ฉบับร่างบทสรุปผู้บริหารจาก Bangkok University Private AI
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                ({aiDraft?.model || 'bu-nai/gemma-4-31b-it'})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {aiDraft && (
                <button
                  type="button"
                  onClick={() => void handleCopyAiDraft()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {aiCopied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ'}
                </button>
              )}
              {(aiError?.retryable || aiDraft) && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateAiSummary()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  ลองใหม่
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAiDraft(null);
                  setAiError(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดกล่องฉบับร่าง AI"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {aiError ? (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{aiError.message}</span>
            </div>
          ) : (
            aiDraft && (
              <>
                <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-line bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  {aiDraft.content}
                </div>
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                  <span>{aiDraft.disclaimerTh}</span>
                </p>
              </>
            )
          )}
        </div>
      )}

      {/* Printable A4 Executive Report Surface */}
      <article
        data-print-report="true"
        className={`bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 mx-auto print:border-0 print:rounded-none print:shadow-none print:p-0 ${
          orientation === 'portrait' ? 'max-w-4xl' : 'max-w-full'
        }`}
      >
        {/* Report Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div className="flex items-start gap-3">
            {settings?.universityLogoUrl &&
            /^(https?:\/\/|\/)/i.test(settings.universityLogoUrl.trim()) ? (
              <img
                src={settings.universityLogoUrl.trim()}
                alt="University Logo"
                className="w-12 h-12 rounded-xl object-contain border border-slate-200 bg-white p-1"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
                CQM
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-indigo-700">
                {universityName} · {headerSubtitle}
              </p>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">
                {report.titleTH}
              </h1>
              <p className="text-xs text-slate-500">
                {report.templateNumber} · {report.titleEN}
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-600 space-y-0.5">
            <div className="font-semibold text-slate-900 text-sm">
              {report.academicYearLabel}
            </div>
            <div>วันที่จัดทำ: {report.generatedAtDisplayTH}</div>
            <div>
              ผู้จัดทำ: {report.generatedByName} ({report.generatedByEmail})
            </div>
          </div>
        </header>

        {/* Scope & Active Filters Metadata */}
        <section className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-700">ขอบเขตข้อมูล (RBAC Scope): </span>
              <span className="text-slate-900">{report.scopeSummary}</span>
            </div>
            <span className="text-[11px] text-slate-500">
              รูปแบบหน้ากระดาษ: A4 {orientation === 'landscape' ? 'แนวนอน' : 'แนวตั้ง'}
            </span>
          </div>
          {report.activeFilters.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70">
              <span className="text-slate-500 font-medium mr-1">ตัวกรองที่เลือก:</span>
              {report.activeFilters.map((tag) => (
                <span
                  key={tag.key}
                  className="inline-flex items-center px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                >
                  <strong className="mr-1 font-medium">{tag.labelTH}:</strong>
                  {tag.valueTH}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Executive Summary KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {report.kpis.map((kpi, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-3.5 ${
                KPI_TONE_CLASSES[kpi.tone ?? 'neutral']
              }`}
            >
              <div className="text-[11px] font-medium opacity-80">{kpi.label}</div>
              <div className="text-xl font-bold mt-1 tabular-nums">{kpi.value}</div>
              {kpi.sublabel && (
                <div className="text-[11px] opacity-75 mt-1">{kpi.sublabel}</div>
              )}
            </div>
          ))}
        </section>

        {/* Compatibility / Duplicate / Reopen Alerts */}
        {report.compatibilityNote && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
            <div>
              <span className="font-semibold">การตรวจสอบความเข้ากันได้ของตัวชี้วัด: </span>
              {report.compatibilityNote}
            </div>
          </div>
        )}

        {report.reopenedModificationNotes.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              พบรายการที่ถูกแก้ไขภายหลังการเปิดปีการศึกษาใหม่ (Modified After Authorized Reopening) — {report.reopenedModificationNotes.length} รายการ
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {report.reopenedModificationNotes.slice(0, 8).map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {report.duplicateReviewNotes.length > 0 && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-rose-900">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              รายงานตรวจสอบรายการผลงานตีพิมพ์ที่อาจซ้ำซ้อน (Duplicate Review) — {report.duplicateReviewNotes.length} รายการ
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {report.duplicateReviewNotes.slice(0, 8).map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary Visual Chart */}
        {report.primaryChartData.length > 0 && (
          <section className="border border-slate-200 rounded-xl p-4 space-y-2 break-inside-avoid">
            <h2 className="text-sm font-semibold text-slate-900">
              {report.primaryChartTitle}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {hasComparisonChart ? (
                  <BarChart
                    data={report.primaryChartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="target"
                      name="ค่าเป้าหมาย (Target)"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="actual"
                      name="ผลดำเนินงานจริง (Actual)"
                      fill="#4f46e5"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <BarChart
                    data={report.primaryChartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="count"
                      name="จำนวนหลัก / บรรลุเป้าหมาย"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                    {report.primaryChartData.some(
                      (d) => d.secondaryCount !== undefined
                    ) && (
                      <Bar
                        dataKey="secondaryCount"
                        name="ยังไม่บรรลุเป้าหมาย"
                        fill="#f43f5e"
                        radius={[4, 4, 0, 0]}
                      />
                    )}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Historical Table */}
        {report.historicalRows.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
              ตารางสรุปข้อมูลย้อนหลังตามปีการศึกษา (Historical Summary)
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">ปี (พ.ศ.)</th>
                    <th className="px-3 py-2 font-semibold">สถานะปี</th>
                    <th className="px-3 py-2 font-semibold">โครงสร้างหน่วยงานตามปีเดิม</th>
                    <th className="px-3 py-2 font-semibold text-right">บรรลุ / ไม่บรรลุ / รอผล</th>
                    <th className="px-3 py-2 font-semibold text-right">ผลงานตีพิมพ์</th>
                    <th className="px-3 py-2 font-semibold text-right">หลักฐานตรวจแล้ว</th>
                    <th className="px-3 py-2 font-semibold text-right">แก้ไขหลัง Reopen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.historicalRows.map((h) => (
                    <tr key={h.academicYearId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        พ.ศ. {h.academicYearBE}
                      </td>
                      <td className="px-3 py-2">{h.yearStatus}</td>
                      <td className="px-3 py-2 text-slate-700">
                        {h.historicalStructureLabel}
                        {h.reopenReason !== '—' && (
                          <div className="text-[11px] text-amber-700">
                            Reopen: {h.reopenReason} ({h.reopenedAtText})
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        <span className="text-emerald-700 font-semibold">{h.achievedCount}</span>
                        {' / '}
                        <span className="text-rose-700 font-semibold">{h.notAchievedCount}</span>
                        {' / '}
                        <span className="text-amber-700">{h.pendingCount}</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {h.distinctPublicationsCount}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {h.verifiedEvidenceCount}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {h.modifiedAfterReopenCount > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                            {h.modifiedAfterReopenCount} รายการ
                          </span>
                        ) : (
                          '0'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Faculty Comparison Table */}
        {report.facultyComparisonRows.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
              ตารางเปรียบเทียบรายคณะ (Faculty Comparison — เป้าหมายแยกตามคณะ)
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">คณะ</th>
                    <th className="px-3 py-2 font-semibold text-right">หลักสูตร</th>
                    <th className="px-3 py-2 font-semibold text-right">บรรลุ / ไม่บรรลุ / รอผล</th>
                    <th className="px-3 py-2 font-semibold text-right">ค่าเป้าหมาย (ตัวชี้วัดหลัก)</th>
                    <th className="px-3 py-2 font-semibold text-right">ผลจริง (ตัวชี้วัดหลัก)</th>
                    <th className="px-3 py-2 font-semibold text-right">ผลงานตีพิมพ์</th>
                    <th className="px-3 py-2 font-semibold text-right">เอกสารหลักฐาน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.facultyComparisonRows.map((f) => (
                    <tr key={f.facultyId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2">
                        <span className="font-semibold text-slate-900">{f.facultyCode}</span>{' '}
                        <span className="text-slate-700">{f.facultyName}</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{f.curriculumCount}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        <span className="text-emerald-700 font-semibold">{f.achievedCount}</span>
                        {' / '}
                        <span className="text-rose-700 font-semibold">{f.notAchievedCount}</span>
                        {' / '}
                        <span className="text-amber-700">{f.pendingCount}</span>
                      </td>
                      <td className="px-3 py-2 text-right">{f.selectedIndicatorTargetDisplay}</td>
                      <td className="px-3 py-2 text-right font-medium text-slate-900">
                        {f.selectedIndicatorActualDisplay}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {f.distinctPublicationsCount}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{f.evidenceCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Curriculum Comparison Table */}
        {report.curriculumComparisonRows.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
              ตารางเปรียบเทียบรายหลักสูตร (Curriculum Comparison — เป้าหมายแยกเฉพาะหลักสูตร)
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">หลักสูตร</th>
                    <th className="px-3 py-2 font-semibold">คณะ</th>
                    <th className="px-3 py-2 font-semibold text-right">เป้าหมาย</th>
                    <th className="px-3 py-2 font-semibold text-right">ผลจริง</th>
                    <th className="px-3 py-2 font-semibold text-right">ส่วนต่าง</th>
                    <th className="px-3 py-2 font-semibold">สถานะประเมิน</th>
                    <th className="px-3 py-2 font-semibold text-right">หลักฐาน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.curriculumComparisonRows.map((c) => (
                    <tr key={c.curriculumId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">
                          {c.curriculumCode} · {c.curriculumName}
                        </div>
                        <div className="text-[11px] text-slate-500">{c.degreeLevel}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{c.facultyName}</td>
                      <td className="px-3 py-2 text-right">
                        {c.selectedIndicatorTargetDisplay}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {c.selectedIndicatorActualDisplay}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        {c.selectedIndicatorGapDisplay}
                      </td>
                      <td className="px-3 py-2">
                        {c.selectedIndicatorStatus ? (
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${
                              EVAL_BADGE[c.selectedIndicatorStatus] ?? ''
                            }`}
                          >
                            {c.selectedIndicatorStatus}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.evidenceCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Performance Rows Table */}
        {report.performanceRows.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
              ตารางผลการดำเนินงานเทียบค่าเป้าหมาย ({report.performanceRows.length} รายการ)
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">ปี</th>
                    <th className="px-3 py-2 font-semibold">หน่วยงาน</th>
                    <th className="px-3 py-2 font-semibold">ตัวชี้วัด</th>
                    <th className="px-3 py-2 font-semibold text-right">ค่าเป้าหมาย</th>
                    <th className="px-3 py-2 font-semibold text-right">ผลจริง</th>
                    <th className="px-3 py-2 font-semibold text-right">ส่วนต่าง</th>
                    <th className="px-3 py-2 font-semibold">สถานะประเมิน</th>
                    <th className="px-3 py-2 font-semibold">ตรวจสอบ / หลักฐาน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.performanceRows.map((row, idx) => (
                    <tr key={`${row.indicatorId}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 tabular-nums">{row.academicYearBE}</td>
                      <td className="px-3 py-2 text-slate-700">
                        {row.curriculumName
                          ? `${row.curriculumCode} ${row.curriculumName}`
                          : row.facultyName || 'ระดับมหาวิทยาลัย'}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">
                          {row.indicatorCode} · {row.indicatorName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.categoryName} · {row.reportingPeriodName}
                          {row.modifiedAfterReopen && (
                            <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                              แก้ไขหลัง Reopen
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">{row.targetDisplay}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {row.actualDisplay}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600">{row.gapDisplay}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${
                            EVAL_BADGE[row.evaluationStatus] ?? ''
                          }`}
                        >
                          {row.evaluationStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[11px] text-slate-600">
                        <div>{row.verificationStatus}</div>
                        <div>
                          หลักฐาน: {row.evidenceCompleteness} ({row.verifiedEvidenceCount}/
                          {row.linkedEvidenceCount})
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Publications Table */}
        {(report.templateId === 'research-publication' ||
          report.publicationRows.length > 0) && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
              รายการผลงานวิจัยและตีพิมพ์ทางวิชาการ ({report.publicationRows.length} ผลงานไม่ซ้ำ)
            </h2>
            {report.publicationRows.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
                ไม่พบข้อมูลผลงานวิจัย/ตีพิมพ์ตามตัวกรองที่เลือกในปีการศึกษานี้
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">ชื่อผลงาน</th>
                      <th className="px-3 py-2 font-semibold">ประเภท</th>
                      <th className="px-3 py-2 font-semibold">ผู้แต่ง</th>
                      <th className="px-3 py-2 font-semibold">คณะ / หลักสูตร</th>
                      <th className="px-3 py-2 font-semibold">สถานะตรวจซ้ำ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.publicationRows.map((p) => (
                      <tr key={p.publicationId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{p.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.venue} {p.doiOrReference ? `· ${p.doiOrReference}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-700">{p.categoryName}</td>
                        <td className="px-3 py-2 text-slate-700">{p.authors}</td>
                        <td className="px-3 py-2 text-[11px] text-slate-600">
                          <div>{p.facultyNames}</div>
                          {p.curriculumNames && <div>{p.curriculumNames}</div>}
                        </td>
                        <td className="px-3 py-2">
                          {p.duplicateFlag ? (
                            <span className="inline-flex px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-medium">
                              {p.duplicateFlag}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              ไม่ซ้ำซ้อน
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Evidence Table */}
        {(report.templateId === 'evidence-completeness' ||
          report.evidenceRows.length > 0) && (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 border-l-4 border-indigo-600 pl-2.5">
                รายการเอกสารหลักฐานประกอบการรายงาน ({report.evidenceRows.length} เอกสาร)
              </h2>
              {onDrillDownEvidence && (
                <button
                  type="button"
                  onClick={onDrillDownEvidence}
                  className="text-xs font-medium text-indigo-700 hover:underline print:hidden cursor-pointer"
                >
                  เปิดคลังเอกสารหลักฐาน (Module 6) →
                </button>
              )}
            </div>
            {report.evidenceRows.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
                ไม่พบเอกสารหลักฐานตามตัวกรองที่เลือกในปีการศึกษานี้
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">เอกสาร</th>
                      <th className="px-3 py-2 font-semibold">หมวดหมู่</th>
                      <th className="px-3 py-2 font-semibold">หน่วยงาน</th>
                      <th className="px-3 py-2 font-semibold">สถานะ</th>
                      <th className="px-3 py-2 font-semibold text-right">เชื่อมโยง (ตัวชี้วัด/ผล)</th>
                      <th className="px-3 py-2 font-semibold">อัปเดตล่าสุด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.evidenceRows.map((e) => (
                      <tr key={e.evidenceId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">
                            {e.documentName} (v{e.currentVersionNumber})
                          </div>
                          <div className="text-[11px] text-slate-500">{e.evidenceId}</div>
                        </td>
                        <td className="px-3 py-2 text-slate-700">{e.categoryName}</td>
                        <td className="px-3 py-2 text-slate-700">{e.scopeLabel}</td>
                        <td className="px-3 py-2 font-medium">{e.status}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {e.linkedIndicatorCount} / {e.linkedPerformanceCount}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-500">
                          {e.updatedAtText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Provenance, Limitations & Footer */}
        <footer className="border-t border-slate-200 pt-4 text-[11px] text-slate-600 space-y-2">
          <div>
            <span className="font-semibold text-slate-800">แหล่งข้อมูลอ้างอิง (Data Sources): </span>
            {report.dataSources.join(' • ')}
          </div>
          <div>
            <span className="font-semibold text-slate-800">หมายเหตุและข้อจำกัด (Notes & Limitations): </span>
            {report.limitations.join(' • ')}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-slate-500">
            <span>{footerText}</span>
            <span>
              พิมพ์เมื่อ {report.generatedAtDisplayTH} · โดย {report.generatedByEmail}
            </span>
          </div>
        </footer>
      </article>
    </div>
  );
};
