import React, { useCallback, useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import {
  exportUnifiedAuditLogsToExcel,
  listUnifiedAuditLogs,
  type UnifiedAuditLogFilter,
} from '../../lib/adminService';
import type { UnifiedAuditLogItem } from '../../types/module8';

export const UnifiedAuditLogPanel: React.FC = () => {
  const [filters, setFilters] = useState<UnifiedAuditLogFilter>({
    module: 'ALL',
    search: '',
    academicYearId: 'ALL',
    fromDate: '',
    toDate: '',
  });
  const [logs, setLogs] = useState<UnifiedAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<UnifiedAuditLogItem | null>(
    null
  );
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listUnifiedAuditLogs(filters);
      setLogs(items);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExport = () => {
    const fileName = exportUnifiedAuditLogsToExcel(logs);
    setExportNotice(`ส่งออกบันทึกตรวจสอบ (${logs.length} รายการ) เป็นไฟล์ "${fileName}" เรียบร้อยแล้ว`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                บันทึกประวัติการตรวจสอบรวมทุกโมดูล (Unified Immutable Audit Logs)
              </h2>
              <p className="text-xs text-slate-500">
                รวมบันทึกจาก auditLogs (M2/M3/M8), indicator_change_logs (M4), performance_change_logs (M5), และ evidence_change_logs (M6) — ห้ามแก้ไขหรือลบย้อนหลัง
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              ส่งออก Excel ({logs.length})
            </button>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรช
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {exportNotice}
          </div>
        )}

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="ค้นหาด้วยอีเมล, action, รหัสรายการ, เหตุผล..."
              value={filters.search ?? ''}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={filters.module ?? 'ALL'}
            onChange={(e) =>
              setFilters({
                ...filters,
                module: e.target.value as UnifiedAuditLogFilter['module'],
              })
            }
            className="rounded-lg border border-slate-200 px-3 py-2 bg-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">ทุกโมดูล (4 คอลเลกชัน)</option>
            <option value="auditLogs">RBAC / ข้อมูลหลัก / ระบบ (M2/M3/M8)</option>
            <option value="indicator_change_logs">ตัวชี้วัดและค่าเป้าหมาย (M4)</option>
            <option value="performance_change_logs">ผลการดำเนินงาน (M5)</option>
            <option value="evidence_change_logs">เอกสารหลักฐาน (M6)</option>
          </select>

          <input
            type="date"
            value={filters.fromDate ?? ''}
            onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
            className="rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            title="ตั้งแต่วันที่"
          />

          <input
            type="date"
            value={filters.toDate ?? ''}
            onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
            className="rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            title="ถึงวันที่"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            กำลังรวบรวมบันทึกตรวจสอบจากทุกโมดูล...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-500">
            ไม่พบบันทึกตรวจสอบตามเงื่อนไขที่ค้นหา
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">วัน-เวลา</th>
                  <th className="px-3 py-2.5 font-semibold">โมดูล</th>
                  <th className="px-3 py-2.5 font-semibold">การกระทำ</th>
                  <th className="px-3 py-2.5 font-semibold">ผู้ดำเนินการ</th>
                  <th className="px-3 py-2.5 font-semibold">สรุปรายละเอียด</th>
                  <th className="px-3 py-2.5 font-semibold">รหัสรายการ / ปี</th>
                  <th className="px-3 py-2.5 font-semibold text-right">ดูค่าเดิม/ใหม่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.slice(0, 200).map((log) => (
                  <tr
                    key={`${log.sourceCollection}-${log.id}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                      {log.timestampDisplay}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {log.moduleLabel}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[11px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{log.actorEmail}</td>
                    <td className="px-3 py-2.5 text-slate-800 max-w-md">
                      <div>{log.summary}</div>
                      {log.reason && (
                        <div className="text-[11px] text-amber-700 mt-0.5">
                          เหตุผล: {log.reason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                      <div>{log.entityId || '—'}</div>
                      {log.academicYearId && <div>พ.ศ. {log.academicYearId}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="text-indigo-700 hover:underline font-medium cursor-pointer"
                      >
                        รายละเอียด
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Log Detail Panel */}
      {selectedLog && (
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-700 pb-2.5">
            <div>
              <span className="font-mono text-indigo-300">{selectedLog.action}</span> ·{' '}
              <span>{selectedLog.sourceCollection}/{selectedLog.id}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedLog(null)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              ปิด
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-slate-800/80 rounded-xl p-3">
              <div className="text-slate-400 font-semibold mb-1">ค่าเดิม (Old Value)</div>
              <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-amber-200">
                {selectedLog.oldValue || '—'}
              </pre>
            </div>
            <div className="bg-slate-800/80 rounded-xl p-3">
              <div className="text-slate-400 font-semibold mb-1">ค่าใหม่ (New Value)</div>
              <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-emerald-200">
                {selectedLog.newValue || '—'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
