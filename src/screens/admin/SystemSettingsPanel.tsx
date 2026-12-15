import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Cpu,
  Database,
  FileText,
  Globe,
  Loader2,
  PlugZap,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_SETTINGS,
  getSystemSettings,
  saveSystemSettings,
} from '../../lib/adminService';
import {
  getPrivateAIStatus,
  savePrivateAIConfig,
  testPrivateAIConnection,
  type PrivateAIConnectivityResult,
  type PrivateAIStatusSnapshot,
} from '../../lib/aiClient';
import {
  getEvidenceSystemConfig,
  saveEvidenceSystemConfig,
} from '../../lib/evidenceService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { UserProfile as AuthenticatedUser } from '../../types/auth';
import type { SystemSettingsDoc } from '../../types/module8';

interface SystemSettingsPanelProps {
  currentUser: AuthenticatedUser;
}

export const SystemSettingsPanel: React.FC<SystemSettingsPanelProps> = ({
  currentUser,
}) => {
  const [form, setForm] = useState<
    Omit<SystemSettingsDoc, 'settingId' | 'updatedBy' | 'updatedByEmail' | 'updatedAt'>
  >(DEFAULT_SYSTEM_SETTINGS);
  const [lastUpdatedText, setLastUpdatedText] = useState<string>('—');
  const [allowedExtensionsText, setAllowedExtensionsText] = useState(
    '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.txt,.csv'
  );
  const [maxFileSizeMB, setMaxFileSizeMB] = useState<number>(25);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Bangkok University Private AI API (Non-secret settings only; API key stays strictly server-side)
  const [aiStatus, setAiStatus] = useState<PrivateAIStatusSnapshot | null>(null);
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [aiBaseUrl, setAiBaseUrl] = useState<string>('https://model.bu.ac.th/v1');
  const [aiModel, setAiModel] = useState<string>('bu-nai/gemma-4-31b-it');
  const [aiTimeoutMs, setAiTimeoutMs] = useState<number>(30000);
  const [aiSaving, setAiSaving] = useState<boolean>(false);
  const [aiTesting, setAiTesting] = useState<boolean>(false);
  const [aiMessage, setAiMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [aiTestResult, setAiTestResult] = useState<PrivateAIConnectivityResult | null>(
    null
  );

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [sys, evCfg, privateAi] = await Promise.all([
        getSystemSettings(),
        getEvidenceSystemConfig().catch(() => null),
        getPrivateAIStatus().catch(() => null),
      ]);
      if (privateAi) {
        setAiStatus(privateAi);
        setAiEnabled(privateAi.enabled);
        setAiBaseUrl(privateAi.baseUrl);
        setAiModel(privateAi.model);
        setAiTimeoutMs(privateAi.timeoutMs);
      }
      setForm({
        systemName: sys.systemName,
        systemDescription: sys.systemDescription,
        universityName: sys.universityName,
        universityNameEn: sys.universityNameEn,
        defaultLanguage: sys.defaultLanguage,
        dateFormat: sys.dateFormat,
        academicYearFormat: 'BE_YYYY',
        timeZone: sys.timeZone,
        defaultReportFormat: sys.defaultReportFormat,
        defaultPageOrientation: sys.defaultPageOrientation,
        reportHeaderText: sys.reportHeaderText,
        reportFooterText: sys.reportFooterText,
        universityLogoUrl: sys.universityLogoUrl,
        defaultReportingPeriod: sys.defaultReportingPeriod,
        exportFileNamePattern: sys.exportFileNamePattern,
        notifyOnSubmit: sys.notifyOnSubmit,
        notifyOnVerify: sys.notifyOnVerify,
        notifyOnReturn: sys.notifyOnReturn,
        notifyOnYearClosure: sys.notifyOnYearClosure,
        notifyAdminAlerts: sys.notifyAdminAlerts,
        requireReasonOnReopen: sys.requireReasonOnReopen,
        requireDuplicateCheck: sys.requireDuplicateCheck,
      });
      setLastUpdatedText(
        sys.updatedAt
          ? `${formatThaiDateTime(sys.updatedAt)} โดย ${sys.updatedByEmail}`
          : 'ค่าเริ่มต้นของระบบ'
      );
      if (evCfg) {
        setAllowedExtensionsText(evCfg.allowedExtensions.join(','));
        setMaxFileSizeMB(evCfg.maxFileSizeMB);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถโหลดการตั้งค่าระบบได้',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await saveSystemSettings(currentUser, form);

      // Bridge evidence upload configuration directly to existing Module 6 evidence_system_config
      const parsedExts = allowedExtensionsText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.startsWith('.') && s.length >= 2);
      if (maxFileSizeMB < 1 || maxFileSizeMB > 50) {
        throw new Error('ขนาดไฟล์สูงสุดสำหรับเอกสารหลักฐานต้องอยู่ระหว่าง 1 ถึง 50 MB');
      }
      if (parsedExts.length > 0) {
        await saveEvidenceSystemConfig(currentUser, {
          allowedExtensions: parsedExts,
          maxFileSizeMB: Math.floor(maxFileSizeMB),
        });
      }

      await loadSettings();
      setMessage({
        type: 'success',
        text: 'บันทึกการตั้งค่าระบบทั้งหมดลงฐานข้อมูลและ Audit Log เรียบร้อยแล้ว',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าระบบได้',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivateAI = async () => {
    setAiSaving(true);
    setAiMessage(null);
    try {
      const saved = await savePrivateAIConfig({
        enabled: aiEnabled,
        baseUrl: aiBaseUrl.trim(),
        model: aiModel.trim(),
        timeoutMs: aiTimeoutMs,
      });
      setAiStatus(saved);
      setAiBaseUrl(saved.baseUrl);
      setAiModel(saved.model);
      setAiTimeoutMs(saved.timeoutMs);
      setAiMessage({
        type: 'success',
        text: 'บันทึกการตั้งค่า Bangkok University Private AI API (เฉพาะค่าที่ไม่ใช่ความลับ) เรียบร้อยแล้ว',
      });
    } catch (err) {
      setAiMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถบันทึกการตั้งค่า Private AI API ได้',
      });
    } finally {
      setAiSaving(false);
    }
  };

  const handleTestPrivateAI = async () => {
    setAiTesting(true);
    setAiTestResult(null);
    setAiMessage(null);
    try {
      const res = await testPrivateAIConnection();
      setAiTestResult(res);
    } catch (err) {
      setAiMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถทดสอบการเชื่อมต่อ Private AI API ได้',
      });
    } finally {
      setAiTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-xs">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        กำลังโหลดการตั้งค่าระบบ...
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            การตั้งค่าระบบกลาง (System Settings)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            อัปเดตล่าสุด: {lastUpdatedText}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          บันทึกการตั้งค่าทั้งหมด
        </button>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* 1. General Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <Globe className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            1. การตั้งค่าทั่วไป (General Settings)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">ชื่อระบบ</label>
            <input
              type="text"
              required
              value={form.systemName}
              onChange={(e) => setForm({ ...form, systemName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ชื่อมหาวิทยาลัย (ภาษาไทย)
            </label>
            <input
              type="text"
              required
              value={form.universityName}
              onChange={(e) => setForm({ ...form, universityName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ชื่อมหาวิทยาลัย (English)
            </label>
            <input
              type="text"
              value={form.universityNameEn}
              onChange={(e) => setForm({ ...form, universityNameEn: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">คำอธิบายระบบ</label>
            <input
              type="text"
              value={form.systemDescription}
              onChange={(e) =>
                setForm({ ...form, systemDescription: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">ภาษาหลัก</label>
            <select
              value={form.defaultLanguage}
              onChange={(e) =>
                setForm({ ...form, defaultLanguage: e.target.value as 'th' | 'en' })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            >
              <option value="th">ภาษาไทย (TH)</option>
              <option value="en">English (EN)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              รูปแบบวันที่ & ปีการศึกษา (พ.ศ.)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.dateFormat}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dateFormat: e.target.value as SystemSettingsDoc['dateFormat'],
                  })
                }
                className="rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              >
                <option value="D MMM BBBB">D MMM BBBB (พ.ศ.)</option>
                <option value="DD/MM/BBBB">DD/MM/BBBB (พ.ศ.)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
              <input
                type="text"
                value={form.timeZone}
                onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
                placeholder="Asia/Bangkok"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Reporting Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <FileText className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            2. การตั้งค่ารายงานและการส่งออก (Reporting Settings)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              รูปแบบไฟล์ส่งออกเริ่มต้น
            </label>
            <select
              value={form.defaultReportFormat}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultReportFormat: e.target.value as 'EXCEL' | 'PDF',
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            >
              <option value="EXCEL">Excel (.xlsx)</option>
              <option value="PDF">PDF (A4 Print)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              แนวกระดาษ A4 เริ่มต้น
            </label>
            <select
              value={form.defaultPageOrientation}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultPageOrientation: e.target.value as 'portrait' | 'landscape',
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            >
              <option value="landscape">แนวนอน (Landscape — เหมาะกับตารางกว้าง)</option>
              <option value="portrait">แนวตั้ง (Portrait)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ข้อความหัวกระดาษรายงาน (Report Header)
            </label>
            <input
              type="text"
              value={form.reportHeaderText}
              onChange={(e) =>
                setForm({ ...form, reportHeaderText: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ข้อความท้ายกระดาษรายงาน (Report Footer)
            </label>
            <input
              type="text"
              value={form.reportFooterText}
              onChange={(e) =>
                setForm({ ...form, reportFooterText: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              รูปแบบตั้งชื่อไฟล์ส่งออก (รองรับ {'{REPORT}'}, {'{YEAR}'}, {'{DATE}'})
            </label>
            <input
              type="text"
              required
              value={form.exportFileNamePattern}
              onChange={(e) =>
                setForm({ ...form, exportFileNamePattern: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              URL โลโก้มหาวิทยาลัย (ไม่บังคับ)
            </label>
            <input
              type="url"
              value={form.universityLogoUrl}
              onChange={(e) =>
                setForm({ ...form, universityLogoUrl: e.target.value })
              }
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 3. Data & Upload Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <Database className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            3. การตั้งค่าข้อมูลและไฟล์หลักฐาน (Data & Evidence Settings)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              นามสกุลไฟล์หลักฐานที่อนุญาต (เชื่อมโยงกับ Module 6)
            </label>
            <input
              type="text"
              value={allowedExtensionsText}
              onChange={(e) => setAllowedExtensionsText(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ขนาดไฟล์อัปโหลดสูงสุด (MB — สูงสุด 50 MB)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={maxFileSizeMB}
              onChange={(e) => setMaxFileSizeMB(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireReasonOnReopen}
              onChange={(e) =>
                setForm({ ...form, requireReasonOnReopen: e.target.checked })
              }
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>บังคับระบุเหตุผลทุกครั้งเมื่อเปิดปีการศึกษาใหม่ (Reopen Reason Policy)</span>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireDuplicateCheck}
              onChange={(e) =>
                setForm({ ...form, requireDuplicateCheck: e.target.checked })
              }
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>เปิดใช้การตรวจสอบผลงานตีพิมพ์ซ้ำซ้อนอัตโนมัติ (Duplicate Review)</span>
          </label>
        </div>
      </section>

      {/* 4. Notification Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <Bell className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            4. การตั้งค่าการแจ้งเตือน (Notification Preferences)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { key: 'notifyOnSubmit' as const, label: 'แจ้งเตือนเมื่อมีการส่งตรวจสอบผล/หลักฐาน' },
            { key: 'notifyOnVerify' as const, label: 'แจ้งเตือนเมื่อตรวจสอบและอนุมัติแล้ว' },
            { key: 'notifyOnReturn' as const, label: 'แจ้งเตือนเมื่อมีการส่งคืนแก้ไข (Returned)' },
            { key: 'notifyOnYearClosure' as const, label: 'แจ้งเตือนการปิด/เปิดปีการศึกษาใหม่' },
            { key: 'notifyAdminAlerts' as const, label: 'แจ้งเตือนเหตุการณ์สำคัญสำหรับผู้ดูแลระบบ' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={form[item.key]}
                onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span className="text-slate-700">{item.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* 5. Bangkok University Private AI API Settings (Non-Secret Admin Controls) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              5. การตั้งค่า Bangkok University Private AI API (Backend-Only)
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium ${
                aiStatus?.apiKeyConfigured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {aiStatus?.apiKeyConfigured
                ? 'BU_AI_API_KEY: ตั้งค่าแล้วบนเซิร์ฟเวอร์'
                : 'BU_AI_API_KEY: ยังไม่ได้ตั้งค่าบนเซิร์ฟเวอร์'}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          การเรียกใช้งาน AI ทั้งหมดทำงานผ่าน Backend Proxy ไปยัง Bangkok University Private AI API
          เท่านั้น ไม่มีการสลับไปผู้ให้บริการ AI สาธารณะโดยอัตโนมัติ และห้ามส่งหรือกรอก API Key
          ผ่านเบราว์เซอร์ (ต้องตั้งค่า <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">BU_AI_API_KEY</code> ใน Environment Variables หรือ Secret Manager ของเซิร์ฟเวอร์)
        </p>

        {aiMessage && (
          <div
            className={`flex items-center gap-2 p-3 rounded-xl border text-xs ${
              aiMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {aiMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{aiMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Private AI Base URL (อนุญาตเฉพาะโฮสต์ของมหาวิทยาลัย)
            </label>
            <input
              type="url"
              value={aiBaseUrl}
              onChange={(e) => setAiBaseUrl(e.target.value)}
              placeholder="https://model.bu.ac.th/v1"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              โมเดลเริ่มต้น (Default Model)
            </label>
            <input
              type="text"
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="bu-nai/gemma-4-31b-it"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ระยะเวลาหมดเวลาเชื่อมต่อ (Timeout ms: 5,000 – 120,000)
            </label>
            <input
              type="number"
              min={5000}
              max={120000}
              step={1000}
              value={aiTimeoutMs}
              onChange={(e) => setAiTimeoutMs(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer self-end">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span className="text-slate-700">
              เปิดใช้งานผู้ช่วยวิเคราะห์ฉบับร่างด้วย BU Private AI (Review-before-use เท่านั้น)
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={aiSaving}
            onClick={() => void handleSavePrivateAI()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {aiSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            บันทึกการตั้งค่า Private AI
          </button>
          <button
            type="button"
            disabled={aiTesting}
            onClick={() => void handleTestPrivateAI()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            {aiTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            ) : (
              <PlugZap className="w-3.5 h-3.5 text-indigo-600" />
            )}
            ทดสอบการเชื่อมต่อ Private AI
          </button>
        </div>

        {aiTestResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
              aiTestResult.connected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="font-semibold flex items-center gap-1.5">
              {aiTestResult.connected ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              )}
              <span>
                สถานะ: {aiTestResult.status} ({aiTestResult.latencyMs} ms)
              </span>
            </div>
            <p>{aiTestResult.messageTh}</p>
            <p className="text-[11px] font-mono opacity-80">
              Endpoint: {aiTestResult.endpoint} | Model: {aiTestResult.model}
              {aiTestResult.errorCode ? ` | Code: ${aiTestResult.errorCode}` : ''}
            </p>
          </div>
        )}
      </section>
    </form>
  );
};
