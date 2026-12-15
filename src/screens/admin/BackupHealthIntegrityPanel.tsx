import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  createRealBackupSnapshot,
  executeControlledRestore,
  fetchRealSystemHealth,
  listBackupHistory,
  runDataIntegrityCheck,
  validateRestoreSnapshot,
} from '../../lib/adminService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { UserProfile as AuthenticatedUser } from '../../types/auth';
import type {
  BackupHistoryDoc,
  BackupSnapshotPayload,
  DataIntegrityReport,
  SystemHealthSnapshot,
} from '../../types/module8';

interface BackupHealthIntegrityPanelProps {
  currentUser: AuthenticatedUser;
  initialSubView?: 'health' | 'backup';
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUptime(seconds: number | null): string {
  if (seconds === null) return 'Unavailable';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hrs} ชม. ${mins} นาที ${secs} วินาที`;
}

export const BackupHealthIntegrityPanel: React.FC<BackupHealthIntegrityPanelProps> = ({
  currentUser,
  initialSubView = 'health',
}) => {
  const [subView, setSubView] = useState<'health' | 'backup'>(initialSubView);
  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [backupHistory, setBackupHistory] = useState<BackupHistoryDoc[]>([]);
  const [integrityReport, setIntegrityReport] =
    useState<DataIntegrityReport | null>(null);

  const [loadingHealth, setLoadingHealth] = useState(true);
  const [runningIntegrity, setRunningIntegrity] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);

  // Controlled restore state
  const [restoreFileName, setRestoreFileName] = useState('');
  const [restoreValidation, setRestoreValidation] = useState<{
    valid: boolean;
    checksumMatched: boolean;
    payload: BackupSnapshotPayload | null;
    restorableDocsCount: number;
    skippedCollections: string[];
    errorMessage?: string;
  } | null>(null);
  const [restoreReason, setRestoreReason] = useState('');
  const [restoreConfirmPhrase, setRestoreConfirmPhrase] = useState('');
  const [restoring, setRestoring] = useState(false);

  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  const loadHealthAndHistory = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const [h, hist] = await Promise.all([
        fetchRealSystemHealth(),
        listBackupHistory().catch(() => []),
      ]);
      setHealth(h);
      setBackupHistory(hist);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถตรวจสอบสถานะระบบได้',
      });
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    void loadHealthAndHistory();
  }, [loadHealthAndHistory]);

  const handleRunIntegrityCheck = async () => {
    setRunningIntegrity(true);
    setBanner(null);
    try {
      const rep = await runDataIntegrityCheck(currentUser);
      setIntegrityReport(rep);
      setBanner({
        type: 'success',
        text: `ตรวจสอบความสมบูรณ์ของข้อมูลเสร็จสิ้น (HIGH: ${rep.highCount}, MEDIUM: ${rep.mediumCount}, INFO: ${rep.infoCount})`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถตรวจสอบความสมบูรณ์ของข้อมูลได้',
      });
    } finally {
      setRunningIntegrity(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBanner(null);
    try {
      const res = await createRealBackupSnapshot(currentUser);
      await loadHealthAndHistory();
      setBanner({
        type: 'success',
        text: `สร้างและดาวน์โหลดไฟล์สำรองข้อมูล "${res.fileName}" สำเร็จ (${res.totalDocuments} เอกสาร, ตรวจไฟล์หลักฐานบนดิสก์ ${res.evidenceFilesVerified} ไฟล์, SHA-256: ${res.checksum.slice(0, 14)}...)`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์สำรองข้อมูลได้',
      });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleRestoreFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFileName(file.name);
    setBanner(null);
    const text = await file.text();
    const res = await validateRestoreSnapshot(text);
    setRestoreValidation(res);
  };

  const handleExecuteRestore = async () => {
    if (!restoreValidation?.valid || !restoreValidation.payload) return;
    if (restoreConfirmPhrase.trim() !== 'RESTORE') {
      setBanner({
        type: 'error',
        text: 'กรุณาพิมพ์คำว่า RESTORE เพื่อยืนยันการกู้คืนข้อมูลแบบควบคุม',
      });
      return;
    }
    setRestoring(true);
    setBanner(null);
    try {
      const res = await executeControlledRestore({
        actor: currentUser,
        payload: restoreValidation.payload,
        fileName: restoreFileName,
        reason: restoreReason,
      });
      setRestoreConfirmPhrase('');
      setRestoreReason('');
      setRestoreValidation(null);
      await loadHealthAndHistory();
      setBanner({
        type: 'success',
        text: `ดำเนินการกู้คืนการตั้งค่าและหมวดหมู่ข้อมูลหลักสำเร็จ ${res.restoredCount} รายการ (รหัสบันทึก: ${res.backupId})`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างการกู้คืนข้อมูล',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubView('health')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
              subView === 'health'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            สุขภาพระบบ & ความสมบูรณ์ข้อมูล
          </button>
          <button
            type="button"
            onClick={() => setSubView('backup')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
              subView === 'backup'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <DatabaseBackup className="w-3.5 h-3.5" />
            สำรองข้อมูล & กู้คืนแบบควบคุม
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadHealthAndHistory()}
          disabled={loadingHealth}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
          ตรวจวัดสถานะใหม่
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* SUBVIEW 1: REAL SYSTEM HEALTH & DATA INTEGRITY */}
      {subView === 'health' && (
        <div className="space-y-5">
          {/* Real Operational Health Cards */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  สถานะการทำงานจริงของระบบ (Real System Health)
                </h2>
                <p className="text-xs text-slate-500">
                  วัดค่าจริงจาก Express Server (/api/admin/health), Firestore และคลังไฟล์หลักฐาน — ไม่มีการจำลองตัวเลข
                </p>
              </div>
              {health && (
                <span className="text-[11px] font-mono text-slate-500">
                  App v{health.appVersion} · Node {health.nodeVersion}
                </span>
              )}
            </div>

            {loadingHealth || !health ? (
              <div className="flex items-center justify-center py-10 text-xs text-slate-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                กำลังตรวจสอบการเชื่อมต่อจริง...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-slate-500 font-medium">Application Server</div>
                  <div className="text-base font-bold text-slate-900">
                    {health.serverStatus}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Uptime: {formatUptime(health.serverUptimeSeconds)}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-slate-500 font-medium">Firestore Connectivity</div>
                  <div className="text-base font-bold text-slate-900">
                    {health.firestoreStatus}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Round-trip Latency:{' '}
                    {health.firestoreLatencyMs !== null
                      ? `${health.firestoreLatencyMs} ms`
                      : 'Unavailable'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-slate-500 font-medium flex items-center gap-1">
                    <HardDrive className="w-3.5 h-3.5" />
                    Evidence File Storage
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {health.storageStatus}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    ไฟล์จริง: {health.storageFileCount ?? 'Unavailable'} ไฟล์ · ขนาดรวม:{' '}
                    {formatBytes(health.storageTotalBytes)}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-slate-500 font-medium">การสำรองข้อมูลล่าสุด</div>
                  <div className="text-base font-bold text-slate-900">
                    {health.lastBackupStatus}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    เมื่อ: {health.lastBackupAt}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-slate-500 font-medium">
                    ชุดนำเข้า Excel ที่มีข้อผิดพลาด
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {health.recentFailedImportsCount} ชุดนำเข้า
                  </div>
                  <div className="text-[11px] text-slate-600">
                    ตรวจสอบจาก performance_import_batches
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white space-y-1">
                  <div className="text-slate-500 font-medium">
                    Cloud CPU / Billing Quota
                  </div>
                  <div className="text-sm font-semibold text-slate-500">
                    Unavailable
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {health.cloudBillingQuotaMetric}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Real Data Integrity Checker */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  ตรวจสอบความสมบูรณ์และความสอดคล้องของข้อมูล (Data Integrity Check)
                </h2>
                <p className="text-xs text-slate-500">
                  สแกนฐานข้อมูลจริงเพื่อหาการอ้างอิงที่ขาดหาย (Orphaned Links), ผลงานซ้ำซ้อน, ผู้ใช้ที่ยังไม่กำหนดสิทธิ์คณะ/หลักสูตร, ตัวชี้วัดที่ยังไม่มีเป้าหมาย และรายการแก้ไขหลัง Reopen
                </p>
              </div>
              <button
                type="button"
                disabled={runningIntegrity}
                onClick={() => void handleRunIntegrityCheck()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {runningIntegrity ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                เริ่มตรวจสอบความสมบูรณ์ข้อมูล
              </button>
            </div>

            {integrityReport && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                    <div className="text-rose-700 font-medium">ระดับสูง (HIGH)</div>
                    <div className="text-lg font-bold text-rose-900">
                      {integrityReport.highCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-amber-700 font-medium">ระดับกลาง (MEDIUM)</div>
                    <div className="text-lg font-bold text-amber-900">
                      {integrityReport.mediumCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                    <div className="text-sky-700 font-medium">ข้อสังเกต (INFO)</div>
                    <div className="text-lg font-bold text-sky-900">
                      {integrityReport.infoCount}
                    </div>
                  </div>
                </div>

                {integrityReport.findings.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    ไม่พบความผิดปกติของความสมบูรณ์ข้อมูลในทั้ง 5 รายการตรวจสอบ
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 font-semibold">ระดับ</th>
                          <th className="px-3 py-2 font-semibold">หมวดตรวจสอบ</th>
                          <th className="px-3 py-2 font-semibold">รายละเอียด</th>
                          <th className="px-3 py-2 font-semibold">รหัสรายการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {integrityReport.findings.map((f) => (
                          <tr key={f.id}>
                            <td className="px-3 py-2">
                              <span
                                className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                                  f.severity === 'HIGH'
                                    ? 'bg-rose-100 text-rose-800'
                                    : f.severity === 'MEDIUM'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                {f.severity}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-800">
                              {f.category}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900">
                                {f.titleTH}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {f.detailTH}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                              {f.recordId}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUBVIEW 2: REAL BACKUP & CONTROLLED RESTORE */}
      {subView === 'backup' && (
        <div className="space-y-5">
          {/* Backup Trigger */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  สำรองข้อมูลจริงพร้อมตรวจสอบไฟล์หลักฐาน (Verified Backup Snapshot)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ส่งออกข้อมูลจริงจาก 27 คอลเลกชันใน Firestore พร้อมตรวจสอบรายการไฟล์จริงในพื้นที่จัดเก็บหลักฐานและสร้าง SHA-256 Checksum ก่อนบันทึกประวัติลง backupHistory
                </p>
              </div>
              <button
                type="button"
                disabled={creatingBackup}
                onClick={() => void handleCreateBackup()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {creatingBackup ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <DatabaseBackup className="w-4 h-4" />
                )}
                สร้างและดาวน์โหลดไฟล์สำรองข้อมูล (.json)
              </button>
            </div>
          </section>

          {/* Controlled Restore */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                ตรวจสอบและกู้คืนข้อมูลแบบควบคุม (Controlled Non-Destructive Restore)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                อัปโหลดไฟล์สำรอง (.json) เพื่อตรวจเช็ค SHA-256 Checksum — ระบบจะกู้คืนเฉพาะการตั้งค่าระบบ บทบาทสิทธิ์ และหมวดหมู่ข้อมูลหลักที่ขาดหาย โดยไม่ลบหรือทับข้อมูลผลดำเนินงาน/หลักฐาน/Audit Log ย้อนหลัง
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-4 h-4" />
                เลือกไฟล์สำรอง (.json)
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleRestoreFileUpload(e)}
                  className="hidden"
                />
              </label>
              {restoreFileName && (
                <span className="text-xs font-mono text-slate-600">
                  {restoreFileName}
                </span>
              )}
            </div>

            {restoreValidation && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-3 ${
                  restoreValidation.valid
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                {!restoreValidation.valid ? (
                  <div className="font-semibold text-rose-800">
                    ไม่สามารถใช้งานไฟล์สำรองนี้ได้: {restoreValidation.errorMessage}
                  </div>
                ) : (
                  <>
                    <div className="font-semibold text-emerald-900">
                      ผ่านการตรวจสอบ SHA-256 Checksum ถูกต้อง · พบรายการตั้งค่า/หมวดหมู่ที่พร้อมกู้คืนแบบควบคุม{' '}
                      {restoreValidation.restorableDocsCount} รายการ
                    </div>
                    <div className="text-[11px] text-slate-600">
                      สร้างเมื่อ: {restoreValidation.payload?.exportedAt} โดย{' '}
                      {restoreValidation.payload?.exportedByEmail}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="ระบุเหตุผลการกู้คืนข้อมูล (บังคับอย่างน้อย 5 ตัวอักษร)"
                        value={restoreReason}
                        onChange={(e) => setRestoreReason(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        placeholder='พิมพ์คำว่า "RESTORE" เพื่อยืนยัน'
                        value={restoreConfirmPhrase}
                        onChange={(e) => setRestoreConfirmPhrase(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void handleExecuteRestore()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      {restoring ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                      ยืนยันการกู้คืนการตั้งค่าและหมวดหมู่
                    </button>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Immutable Backup History Table */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              ประวัติการสำรองและกู้คืนข้อมูล (Immutable Backup History)
            </h2>
            {backupHistory.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                ยังไม่มีประวัติการสำรองข้อมูลในระบบ
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">วัน-เวลา</th>
                      <th className="px-3 py-2 font-semibold">ประเภท</th>
                      <th className="px-3 py-2 font-semibold">ไฟล์ / Checksum</th>
                      <th className="px-3 py-2 font-semibold text-right">เอกสาร</th>
                      <th className="px-3 py-2 font-semibold text-right">หลักฐานตรวจแล้ว / ขาด</th>
                      <th className="px-3 py-2 font-semibold">สถานะ</th>
                      <th className="px-3 py-2 font-semibold">ผู้ดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {backupHistory.map((b) => (
                      <tr key={b.backupId}>
                        <td className="px-3 py-2 whitespace-nowrap text-slate-600">
                          {formatThaiDateTime(b.performedAt)}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          {b.operationType}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-[11px] font-semibold text-slate-800">
                            {b.fileName}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            SHA-256: {b.snapshotChecksum.slice(0, 18)}...
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {b.totalDocuments.toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {b.evidenceFilesVerified} / {b.evidenceMissingCount}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                              b.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {b.performedByEmail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
