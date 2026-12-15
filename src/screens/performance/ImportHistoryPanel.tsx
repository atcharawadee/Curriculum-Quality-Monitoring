import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  History,
  Loader2,
  RefreshCw,
  Search,
  SkipForward,
  X,
  XCircle,
} from 'lucide-react';
import { formatThaiDateTime } from '../../lib/masterDataService';
import {
  listImportBatches,
  listImportRowsByBatch,
} from '../../lib/performanceService';
import { ORG_LEVEL_LABELS_TH } from '../../types/indicatorTarget';
import type {
  ImportBatchStatus,
  ImportCommitRowStatus,
  PerformanceImportBatchDoc,
  PerformanceImportRowDoc,
  ValidationRowStatus,
} from '../../types/performance';

export interface ImportHistoryPanelProps {
  refreshTrigger?: number;
  highlightBatchId?: string | null;
}

function BatchStatusBadge({ status }: { status: ImportBatchStatus }) {
  if (status === 'COMMITTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
        <span>นำเข้าสำเร็จ (COMMITTED)</span>
      </span>
    );
  }
  if (status === 'PARTIAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
        <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 text-amber-600" />
        <span>นำเข้าบางส่วน (PARTIAL)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
      <XCircle aria-hidden="true" className="h-3.5 w-3.5 text-rose-600" />
      <span>ล้มเหลว (FAILED)</span>
    </span>
  );
}

function ValidationBadge({ status }: { status: ValidationRowStatus }) {
  if (status === 'Valid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 aria-hidden="true" className="h-3 w-3 text-emerald-600" />
        <span>Valid</span>
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
        <AlertTriangle aria-hidden="true" className="h-3 w-3 text-amber-600" />
        <span>Warning</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
      <XCircle aria-hidden="true" className="h-3 w-3 text-rose-600" />
      <span>Invalid</span>
    </span>
  );
}

function CommitRowStatusBadge({ status }: { status: ImportCommitRowStatus }) {
  if (status === 'IMPORTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900 whitespace-nowrap">
        <CheckCircle2 aria-hidden="true" className="h-3 w-3 text-teal-700" />
        <span>นำเข้าแล้ว</span>
      </span>
    );
  }
  if (status === 'SKIPPED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
        <SkipForward aria-hidden="true" className="h-3 w-3 text-slate-500" />
        <span>ข้าม</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
      <XCircle aria-hidden="true" className="h-3 w-3 text-rose-600" />
      <span>ล้มเหลว</span>
    </span>
  );
}

export function ImportHistoryPanel({
  refreshTrigger = 0,
  highlightBatchId = null,
}: ImportHistoryPanelProps) {
  const [batches, setBatches] = useState<PerformanceImportBatchDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ImportBatchStatus>('ALL');

  // Detail modal state
  const [selectedBatch, setSelectedBatch] =
    useState<PerformanceImportBatchDoc | null>(null);
  const [batchRows, setBatchRows] = useState<PerformanceImportRowDoc[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState<string | null>(null);
  const [rowCommitFilter, setRowCommitFilter] = useState<
    'ALL' | ImportCommitRowStatus
  >('ALL');
  const [rowSearch, setRowSearch] = useState('');

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listImportBatches();
      setBatches(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดประวัติการนำเข้าข้อมูลได้'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches, refreshTrigger]);

  const openBatchDetail = async (batch: PerformanceImportBatchDoc) => {
    setSelectedBatch(batch);
    setRowCommitFilter('ALL');
    setRowSearch('');
    setRowsLoading(true);
    setRowsError(null);
    setBatchRows([]);
    try {
      const rows = await listImportRowsByBatch(batch.batchId);
      setBatchRows(rows);
    } catch (err) {
      setRowsError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดรายละเอียดแถวข้อมูลของ Batch นี้ได้'
      );
    } finally {
      setRowsLoading(false);
    }
  };

  const filteredBatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== 'ALL' && b.importStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.batchId.toLowerCase().includes(q) ||
        b.fileName.toLowerCase().includes(q) ||
        b.worksheetName.toLowerCase().includes(q) ||
        b.academicYearId.toLowerCase().includes(q) ||
        b.importedByEmail.toLowerCase().includes(q)
      );
    });
  }, [batches, searchTerm, statusFilter]);

  const filteredModalRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    return batchRows.filter((r) => {
      if (rowCommitFilter !== 'ALL' && r.commitStatus !== rowCommitFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.rowNumber).includes(q) ||
        (r.mappedData.indicatorCode ?? '').toLowerCase().includes(q) ||
        (r.mappedData.facultyCode ?? '').toLowerCase().includes(q) ||
        (r.mappedData.curriculumCode ?? '').toLowerCase().includes(q) ||
        (r.performanceRecordId ?? '').toLowerCase().includes(q) ||
        r.validationErrors.some((e) => e.toLowerCase().includes(q)) ||
        r.validationWarnings.some((w) => w.toLowerCase().includes(q))
      );
    });
  }, [batchRows, rowCommitFilter, rowSearch]);

  const formatTargetLevel = (batch: PerformanceImportBatchDoc) => {
    if (batch.importMode === 'COMBINED' || batch.targetLevel === 'ALL') {
      return 'Combined (ทุกระดับ)';
    }
    return `Separate · ${ORG_LEVEL_LABELS_TH[batch.targetLevel]}`;
  };

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <History aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              ประวัติการนำเข้าไฟล์ Excel (Import History &amp; Audit Log)
            </h2>
            <p className="text-xs text-slate-500">
              บันทึกทุกรายการนำเข้าจาก Firestore Collection{' '}
              <span className="font-mono text-[11px] text-slate-700">
                performance_import_batches
              </span>{' '}
              และรายละเอียดรายแถวใน{' '}
              <span className="font-mono text-[11px] text-slate-700">
                performance_import_rows
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหา Batch ID, ชื่อไฟล์, ผู้นำเข้า..."
              className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            aria-label="กรองตามสถานะการนำเข้า"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | ImportBatchStatus)
            }
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="ALL">ทุกสถานะ Batch</option>
            <option value="COMMITTED">นำเข้าสำเร็จ (COMMITTED)</option>
            <option value="PARTIAL">นำเข้าบางส่วน (PARTIAL)</option>
            <option value="FAILED">ล้มเหลว (FAILED)</option>
          </select>

          <button
            type="button"
            onClick={() => void loadBatches()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-blue-700" />
            <span>กำลังโหลดประวัติการนำเข้าข้อมูล...</span>
          </div>
        ) : filteredBatches.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FileSpreadsheet
              aria-hidden="true"
              className="mx-auto h-10 w-10 text-slate-300"
            />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              ยังไม่มีประวัติการนำเข้าไฟล์ Excel
            </p>
            <p className="mt-1 text-xs text-slate-500">
              เมื่อผู้ดูแลระบบยืนยันการนำเข้าข้อมูลผ่าน Excel Import Center ประวัติ Batch และรายละเอียดรายแถวจะถูกบันทึกไว้ที่นี่
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Batch ID &amp; ไฟล์ต้นทาง
                  </th>
                  <th scope="col" className="px-4 py-3">
                    ปีการศึกษา
                  </th>
                  <th scope="col" className="px-4 py-3">
                    รูปแบบ / ระดับ
                  </th>
                  <th scope="col" className="px-4 py-3">
                    ผู้นำเข้า / เวลา
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    ทั้งหมด
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    นำเข้าสำเร็จ
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    ข้าม/ล้มเหลว
                  </th>
                  <th scope="col" className="px-4 py-3">
                    สถานะ
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    ตรวจสอบรายแถว
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredBatches.map((batch) => {
                  const isHighlighted = highlightBatchId === batch.batchId;
                  return (
                    <tr
                      key={batch.batchId}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        isHighlighted ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] font-semibold text-blue-800">
                          {batch.batchId}
                        </p>
                        <p className="mt-0.5 max-w-[240px] truncate font-medium text-slate-900">
                          {batch.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Worksheet: {batch.worksheetName}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                        พ.ศ. {batch.academicYearId}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {formatTargetLevel(batch)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">
                          {batch.importedByEmail}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {formatThaiDateTime(batch.importedAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-800 tabular-nums">
                        {batch.totalRows}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                        {batch.importedRows}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-700 tabular-nums">
                        {batch.failedRows}
                      </td>
                      <td className="px-4 py-3">
                        <BatchStatusBadge status={batch.importStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void openBatchDetail(batch)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 whitespace-nowrap"
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>ดูรายละเอียดแถว</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Batch Row Inspector Modal */}
      {selectedBatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`รายละเอียด Batch ${selectedBatch.batchId}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-800">
                    {selectedBatch.batchId}
                  </span>
                  <BatchStatusBadge status={selectedBatch.importStatus} />
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {selectedBatch.fileName}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (Sheet: {selectedBatch.worksheetName} · ปีการศึกษา พ.ศ.{' '}
                    {selectedBatch.academicYearId})
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  ผู้นำเข้า: {selectedBatch.importedByEmail} · เมื่อ{' '}
                  {formatThaiDateTime(selectedBatch.importedAt)} ·{' '}
                  {formatTargetLevel(selectedBatch)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBatch(null)}
                aria-label="ปิดหน้าต่างรายละเอียด"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal KPI Strip + Row Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="rounded-md bg-slate-100 px-2.5 py-1 font-semibold text-slate-800 tabular-nums">
                  ทั้งหมด: {selectedBatch.totalRows}
                </span>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 tabular-nums">
                  นำเข้าสำเร็จ: {selectedBatch.importedRows}
                </span>
                <span className="rounded-md bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 tabular-nums">
                  Valid: {selectedBatch.validRows} · Warning:{' '}
                  {selectedBatch.warningRows}
                </span>
                <span className="rounded-md bg-rose-50 px-2.5 py-1 font-semibold text-rose-800 tabular-nums">
                  Invalid: {selectedBatch.invalidRows}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={rowSearch}
                    onChange={(e) => setRowSearch(e.target.value)}
                    placeholder="ค้นหาแถว, รหัสตัวชี้วัด, ข้อผิดพลาด..."
                    className="h-8 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="กรองตามผลการบันทึก"
                  value={rowCommitFilter}
                  onChange={(e) =>
                    setRowCommitFilter(
                      e.target.value as 'ALL' | ImportCommitRowStatus
                    )
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">ทุกสถานะแถว</option>
                  <option value="IMPORTED">นำเข้าแล้ว (IMPORTED)</option>
                  <option value="SKIPPED">ข้าม (SKIPPED)</option>
                  <option value="FAILED">ล้มเหลว (FAILED)</option>
                </select>
              </div>
            </div>

            {/* Modal Rows Table */}
            <div className="flex-1 overflow-auto p-6">
              {rowsLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2
                    aria-hidden="true"
                    className="h-5 w-5 animate-spin text-blue-700"
                  />
                  <span>กำลังโหลดรายละเอียดรายแถว...</span>
                </div>
              ) : rowsError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                  {rowsError}
                </div>
              ) : filteredModalRows.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  ไม่พบรายการแถวที่ตรงกับเงื่อนไขการค้นหา
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">แถว</th>
                        <th className="px-3 py-2.5">ระดับ / หน่วยงาน</th>
                        <th className="px-3 py-2.5">รหัสตัวชี้วัด</th>
                        <th className="px-3 py-2.5">ค่าจริง (Actual)</th>
                        <th className="px-3 py-2.5">Validation</th>
                        <th className="px-3 py-2.5">ผลการนำเข้า</th>
                        <th className="px-3 py-2.5">Record ID / หมายเหตุข้อผิดพลาด</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredModalRows.map((row) => (
                        <tr key={row.importRowId} className="align-top hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 tabular-nums">
                            #{row.rowNumber}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-800">
                              {row.mappedData.level || '—'}
                            </p>
                            {(row.mappedData.facultyCode ||
                              row.mappedData.curriculumCode) && (
                              <p className="text-[11px] text-slate-500">
                                {[
                                  row.mappedData.facultyCode,
                                  row.mappedData.curriculumCode,
                                ]
                                  .filter(Boolean)
                                  .join(' / ')}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-medium text-slate-800">
                            {row.mappedData.indicatorCode || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900 tabular-nums">
                            {row.mappedData.actualValue || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <ValidationBadge status={row.validationStatus} />
                          </td>
                          <td className="px-3 py-2.5">
                            <CommitRowStatusBadge status={row.commitStatus} />
                          </td>
                          <td className="px-3 py-2.5">
                            {row.performanceRecordId && (
                              <p className="font-mono text-[11px] text-teal-800">
                                {row.performanceRecordId}
                              </p>
                            )}
                            {row.validationErrors.length > 0 && (
                              <ul className="mt-1 space-y-0.5 text-[11px] text-rose-700">
                                {row.validationErrors.map((err, idx) => (
                                  <li key={idx}>• {err}</li>
                                ))}
                              </ul>
                            )}
                            {row.validationWarnings.length > 0 && (
                              <ul className="mt-1 space-y-0.5 text-[11px] text-amber-800">
                                {row.validationWarnings.map((warn, idx) => (
                                  <li key={idx}>• {warn}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
              <button
                type="button"
                onClick={() => setSelectedBatch(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
