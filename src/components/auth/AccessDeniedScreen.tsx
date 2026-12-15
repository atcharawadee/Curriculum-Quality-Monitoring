import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { AuthGateStatus } from '../../types/auth';

export interface AccessDeniedScreenProps {
  status: Extract<
    AuthGateStatus,
    'notAllowlisted' | 'inactive' | 'invalidRoleOrScope' | 'configurationError'
  >;
  userEmail?: string | null;
  userUid?: string | null;
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const STATUS_COPY: Record<
  AccessDeniedScreenProps['status'],
  {
    badgeTh: string;
    titleTh: string;
    descriptionTh: string;
    guidanceTh: string;
    tone: 'rose' | 'amber';
  }
> = {
  notAllowlisted: {
    badgeTh: 'Access Denied · Not Allowlisted',
    titleTh: 'บัญชีนี้ยังไม่ได้รับอนุญาตให้เข้าใช้งานระบบ',
    descriptionTh:
      'ท่านยืนยันตัวตนด้วย Google Account สำเร็จแล้ว แต่ยังไม่มีรายการสิทธิ์ (Allowlist) ของบัญชีนี้ในฐานข้อมูลผู้ใช้งานของระบบ',
    guidanceTh:
      'หากท่านเป็นผู้ใช้งานที่ได้รับมอบหมาย กรุณาส่งอีเมลและรหัส UID ด้านล่างให้ผู้ดูแลระบบเพื่อเพิ่มสิทธิ์และกำหนดบทบาทใน Firestore Collection "users"',
    tone: 'rose',
  },
  inactive: {
    badgeTh: 'Access Denied · Inactive Account',
    titleTh: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
    descriptionTh:
      'บัญชีผู้ใช้งานของท่านมีอยู่ในระบบ แต่ปัจจุบันถูกตั้งสถานะเป็นไม่เปิดใช้งาน (Inactive) จึงไม่สามารถเข้าถึงข้อมูลได้',
    guidanceTh:
      'กรุณาติดต่อผู้ดูแลระบบเพื่อตรวจสอบสถานะและเปิดใช้งานบัญชีของท่านอีกครั้ง',
    tone: 'rose',
  },
  invalidRoleOrScope: {
    badgeTh: 'Access Denied · Invalid Profile',
    titleTh: 'ไม่พบข้อมูลสิทธิ์การใช้งานที่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบ',
    descriptionTh:
      'ข้อมูลบทบาท (Role) หรือขอบเขตคณะ/หลักสูตร (Data Scope) ของบัญชีนี้ไม่ครบถ้วนหรือไม่ถูกต้องตามข้อกำหนดความปลอดภัย ระบบจึงปฏิเสธการเข้าถึงโดยอัตโนมัติ',
    guidanceTh:
      'กรุณาแจ้งผู้ดูแลระบบให้ตรวจสอบค่า role, facultyIds และ curriculumIds ของเอกสารบัญชีในระบบ',
    tone: 'amber',
  },
  configurationError: {
    badgeTh: 'System Configuration Error',
    titleTh: 'ระบบยืนยันตัวตนยังตั้งค่าไม่สมบูรณ์ กรุณาติดต่อผู้ดูแลระบบ',
    descriptionTh:
      'ไม่สามารถเชื่อมต่อบริการยืนยันตัวตนหรือฐานข้อมูล Firestore ได้ในขณะนี้',
    guidanceTh:
      'กรุณาตรวจสอบค่าตั้งค่า Firebase Configuration, Google Sign-In, Authorized Domains และ Firestore Security Rules',
    tone: 'amber',
  },
};

export function AccessDeniedScreen({
  status,
  userEmail,
  userUid,
  onSignOut,
  onRefresh,
}: AccessDeniedScreenProps) {
  const [copiedUid, setCopiedUid] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const copy = STATUS_COPY[status];
  const isConfigError = status === 'configurationError';

  const handleCopyUid = async () => {
    if (!userUid || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(userUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <section
        role="alert"
        aria-labelledby="access-denied-heading"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:p-8"
      >
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              copy.tone === 'rose'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            {isConfigError ? (
              <Wrench className="h-5 w-5" />
            ) : copy.tone === 'rose' ? (
              <ShieldAlert className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">
              {copy.badgeTh}
            </p>
            <h1
              id="access-denied-heading"
              className="mt-1 text-lg font-bold tracking-tight text-slate-900"
            >
              {copy.titleTh}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          {copy.descriptionTh}
        </p>

        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          {copy.guidanceTh}
        </p>

        {/* Signed-in identity info (no tokens, no credentials, no other users' data) */}
        {(userEmail || userUid) && (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <p className="font-semibold text-slate-700">
              ข้อมูลบัญชีที่กำลังเข้าสู่ระบบ (สำหรับแจ้งผู้ดูแลระบบ)
            </p>
            <dl className="mt-2.5 space-y-2">
              {userEmail && (
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <dt className="text-slate-500">อีเมล Google:</dt>
                  <dd className="font-medium text-slate-900">{userEmail}</dd>
                </div>
              )}
              {userUid && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="text-slate-500">Firebase UID:</dt>
                  <dd className="flex items-center gap-2">
                    <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-800 border border-slate-200">
                      {userUid}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyUid()}
                      className="inline-flex min-h-[28px] items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      {copiedUid ? (
                        <>
                          <Check aria-hidden="true" className="h-3 w-3 text-teal-700" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy aria-hidden="true" className="h-3 w-3" />
                          <span>คัดลอก UID</span>
                        </>
                      )}
                    </button>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
          {!isConfigError && (
            <button
              type="button"
              onClick={() => void handleRefreshClick()}
              disabled={isRefreshing}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>ตรวจสอบสิทธิ์อีกครั้ง</span>
            </button>
          )}

          {userUid && (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              <span>ออกจากระบบ</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
