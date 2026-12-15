import { AlertCircle, GraduationCap, Loader2, Lock, ShieldCheck } from 'lucide-react';

export interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export function LoginScreen({
  onSignIn,
  isSigningIn,
  errorMessage,
}: LoginScreenProps) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        {/* Main Academic Card */}
        <section
          aria-labelledby="login-heading"
          className="rounded-xl border border-slate-200 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:p-8"
        >
          {/* Identity Lockup */}
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-800 text-white"
            >
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1
                id="login-heading"
                className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
              >
                Curriculum Quality Monitoring
              </h1>
              <p className="text-xs font-medium text-teal-800">
                ระบบติดตามและประเมินคุณภาพหลักสูตร
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-slate-600">
            ระบบติดตามและประเมินคุณภาพหลักสูตรระดับมหาวิทยาลัย สำหรับผู้ใช้งานที่ได้รับอนุญาตเท่านั้น
          </p>

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-900"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Primary Google Sign-In Button */}
          <div className="mt-6">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={isSigningIn}
              className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSigningIn ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  <span>กำลังเข้าสู่ระบบด้วย Google...</span>
                </>
              ) : (
                <>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0 rounded-full bg-white p-0.5"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                  <span>เข้าสู่ระบบด้วย Google</span>
                </>
              )}
            </button>
          </div>

          {/* Security Policy Note */}
          <div className="mt-6 space-y-2.5 border-t border-slate-200 pt-5 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              />
              <span>
                ระบบตรวจสอบสิทธิ์จากบัญชีที่ได้รับอนุญาต (Allowlist) และบทบาทที่กำหนดในฐานข้อมูลเท่านั้น
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Lock
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
              />
              <span>
                การเข้าสู่ระบบด้วย Google สำเร็จไม่ได้มอบสิทธิ์เข้าใช้งานโดยอัตโนมัติ หากยังไม่มีสิทธิ์กรุณาติดต่อผู้ดูแลระบบ
              </span>
            </div>
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-slate-500">
          Security Level 2 · Internal University Access Control (RBAC)
        </p>
      </div>
    </div>
  );
}
