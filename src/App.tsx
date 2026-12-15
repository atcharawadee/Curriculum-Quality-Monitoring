import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { AccessDeniedScreen } from './components/auth/AccessDeniedScreen';
import { LoginScreen } from './components/auth/LoginScreen';
import { AppShell } from './components/layout/AppShell';
import { useAuth } from './context/AuthContext';
import {
  ROLE_LABELS_TH,
  parseRouteFromUrl,
  updateBrowserUrl,
  validateRouteAgainstScope,
} from './lib/rbac';
import {
  ModulePreviewScreen,
  type PreviewModuleId,
} from './screens/ModulePreviewScreen';
import {
  AdminControlCenter,
  type AdminControlTab,
} from './screens/admin/AdminControlCenter';
import { ReportCenterScreen } from './screens/reports/ReportCenterScreen';
import { AnalyticsReportsHub } from './screens/analytics/AnalyticsReportsHub';
import { ComparativeAnalyticsScreen } from './screens/analytics/ComparativeAnalyticsScreen';
import { CurriculumAnalyticsDashboard } from './screens/analytics/CurriculumAnalyticsDashboard';
import { FacultyAnalyticsDashboard } from './screens/analytics/FacultyAnalyticsDashboard';
import { UniversityAnalyticsDashboard } from './screens/analytics/UniversityAnalyticsDashboard';
import { EvidenceManagement } from './screens/evidence/EvidenceManagement';
import { IndicatorManagement } from './screens/indicators/IndicatorManagement';
import { TargetManagement } from './screens/indicators/TargetManagement';
import { AcademicYearManagement } from './screens/masterData/AcademicYearManagement';
import { CurriculumManagement } from './screens/masterData/CurriculumManagement';
import { FacultyManagement } from './screens/masterData/FacultyManagement';
import { InstructorManagement } from './screens/masterData/InstructorManagement';
import { ExcelImportCenter } from './screens/performance/ExcelImportCenter';
import { PerformanceManagement } from './screens/performance/PerformanceManagement';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type DrilldownEntry,
} from './types/analytics';
import type { RouteDenyReason } from './types/auth';
import type {
  AcademicYearBE,
  DemoViewState,
  NavigationSectionId,
} from './types/curriculum';

export default function App() {
  const {
    status,
    firebaseUser,
    profile,
    scope,
    authErrorMessage,
    isSigningIn,
    signInWithGoogle,
    signOutUser,
    refreshProfile,
  } = useAuth();

  const [activeSection, setActiveSection] =
    useState<NavigationSectionId>('university');
  const [selectedYear, setSelectedYear] = useState<AcademicYearBE>(2569);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>('');
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>('');
  const [demoViewState, setDemoViewState] = useState<DemoViewState>('normal');
  const [routeDenyReason, setRouteDenyReason] =
    useState<RouteDenyReason | null>(null);

  // Module 7 shared global filter state & Drill-down navigation history stack
  const [analyticsFilters, setAnalyticsFilters] =
    useState<AnalyticsFilterState>(DEFAULT_ANALYTICS_FILTERS);
  const [drilldownStack, setDrilldownStack] = useState<DrilldownEntry[]>([]);

  const evaluateUrlAgainstScope = useCallback(() => {
    if (!scope) return;

    const parsed = parseRouteFromUrl(window.location.search);
    const denial = validateRouteAgainstScope(parsed, scope);

    if (denial) {
      setRouteDenyReason(denial);
      return;
    }

    setRouteDenyReason(null);

    const nextYear = parsed.year ?? selectedYear;
    if (parsed.year) {
      setSelectedYear(parsed.year);
    }

    const nextSection = parsed.section ?? scope.defaultSection;
    setActiveSection(nextSection);

    const safeFacultyId =
      parsed.facultyId &&
      (scope.canAccessAllFaculties ||
        scope.allowedFacultyIds.includes(parsed.facultyId))
        ? parsed.facultyId
        : scope.allowedFacultyIds[0] ?? '';
    setSelectedFacultyId(safeFacultyId);

    const safeCurriculumId =
      parsed.curriculumId &&
      (scope.canAccessAllCurricula ||
        scope.role !== 'curriculumExecutive' ||
        scope.allowedCurriculumIds.includes(parsed.curriculumId))
        ? parsed.curriculumId
        : scope.allowedCurriculumIds[0] ?? '';
    setSelectedCurriculumId(safeCurriculumId);

    updateBrowserUrl({
      section: nextSection,
      year: nextYear,
      facultyId: nextSection === 'faculty' ? safeFacultyId : undefined,
      curriculumId: nextSection === 'curriculum' ? safeCurriculumId : undefined,
    });
  }, [scope, selectedYear]);

  // Enforce RBAC route & URL validation whenever scope loads or browser URL changes
  useEffect(() => {
    if (status !== 'authorized' || !scope) return;
    evaluateUrlAgainstScope();

    const handlePopState = () => {
      evaluateUrlAgainstScope();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [status, scope, evaluateUrlAgainstScope]);

  // ==================== AUTHENTICATION & AUTHORIZATION GATE ====================
  // Never render the Dashboard before authentication & Firestore RBAC checks complete.

  if (status === 'loading' || status === 'authenticatedPendingProfile') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="status"
          aria-live="polite"
          className="flex w-full max-w-sm flex-col items-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-800 text-white">
            <GraduationCap aria-hidden="true" className="h-6 w-6" />
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Loader2
              aria-hidden="true"
              className="h-4 w-4 animate-spin text-blue-700"
            />
            <span>
              {status === 'loading'
                ? 'กำลังตรวจสอบสถานะการเข้าสู่ระบบ...'
                : 'กำลังตรวจสอบสิทธิ์และบทบาทผู้ใช้งาน...'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Curriculum Quality Monitoring
          </p>
        </div>
      </div>
    );
  }

  if (status === 'signedOut') {
    return (
      <LoginScreen
        onSignIn={signInWithGoogle}
        isSigningIn={isSigningIn}
        errorMessage={authErrorMessage}
      />
    );
  }

  if (
    status === 'notAllowlisted' ||
    status === 'inactive' ||
    status === 'invalidRoleOrScope' ||
    status === 'configurationError' ||
    !profile ||
    !scope
  ) {
    return (
      <AccessDeniedScreen
        status={status === 'authorized' ? 'invalidRoleOrScope' : status}
        userEmail={firebaseUser?.email}
        userUid={firebaseUser?.uid}
        onSignOut={signOutUser}
        onRefresh={refreshProfile}
      />
    );
  }

  // ==================== AUTHORIZED NAVIGATION & DRILL-DOWN HANDLERS ====================

  const handleReturnToPermittedHome = () => {
    const defaultSection = scope.defaultSection;
    const safeFaculty = scope.allowedFacultyIds[0] ?? '';
    const safeCurriculum = scope.allowedCurriculumIds[0] ?? '';

    setRouteDenyReason(null);
    setDrilldownStack([]);
    setActiveSection(defaultSection);
    setSelectedFacultyId(safeFaculty);
    setSelectedCurriculumId(safeCurriculum);
    setDemoViewState('normal');

    updateBrowserUrl({
      section: defaultSection,
      year: selectedYear,
      facultyId: defaultSection === 'faculty' ? safeFaculty : undefined,
      curriculumId:
        defaultSection === 'curriculum' ? safeCurriculum : undefined,
    });
  };

  const handleSelectSection = (section: NavigationSectionId) => {
    if (!scope.allowedSections.includes(section)) {
      setRouteDenyReason({
        titleTh: 'ไม่มีสิทธิ์เข้าถึงส่วนนี้',
        descriptionTh: `บทบาท "${ROLE_LABELS_TH[scope.role]}" ไม่มีสิทธิ์เข้าถึงหน้านี้`,
        attemptedTarget: `section=${section}`,
      });
      return;
    }

    setRouteDenyReason(null);
    setDrilldownStack([]);
    setActiveSection(section);
    setDemoViewState('normal');

    const safeFaculty =
      scope.canAccessAllFaculties ||
      scope.allowedFacultyIds.includes(selectedFacultyId)
        ? selectedFacultyId
        : scope.allowedFacultyIds[0];
    const safeCurriculum =
      scope.canAccessAllCurricula ||
      scope.role !== 'curriculumExecutive' ||
      scope.allowedCurriculumIds.includes(selectedCurriculumId)
        ? selectedCurriculumId
        : scope.allowedCurriculumIds[0];

    updateBrowserUrl({
      section,
      year: selectedYear,
      facultyId: section === 'faculty' ? safeFaculty : undefined,
      curriculumId: section === 'curriculum' ? safeCurriculum : undefined,
    });
  };

  const handleYearChange = (year: AcademicYearBE) => {
    setSelectedYear(year);
    if (!routeDenyReason) {
      updateBrowserUrl({
        section: activeSection,
        year,
        facultyId: activeSection === 'faculty' ? selectedFacultyId : undefined,
        curriculumId:
          activeSection === 'curriculum' ? selectedCurriculumId : undefined,
      });
    }
  };

  const handleFacultyChange = (facultyId: string) => {
    if (
      !scope.canAccessAllFaculties &&
      !scope.allowedFacultyIds.includes(facultyId)
    ) {
      setRouteDenyReason({
        titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลคณะที่ระบุ',
        descriptionTh:
          'บัญชีของท่านไม่สามารถเข้าถึงข้อมูลคณะนอกขอบเขตที่ได้รับมอบหมาย',
        attemptedTarget: `facultyId=${facultyId}`,
      });
      return;
    }
    setRouteDenyReason(null);
    setSelectedFacultyId(facultyId);
    updateBrowserUrl({
      section: 'faculty',
      year: selectedYear,
      facultyId,
    });
  };

  const handleDrilldownToFaculty = (facultyId: string, facultyName: string) => {
    if (
      !scope.allowedSections.includes('faculty') ||
      (!scope.canAccessAllFaculties &&
        !scope.allowedFacultyIds.includes(facultyId))
    ) {
      setRouteDenyReason({
        titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลคณะที่ระบุ',
        descriptionTh: 'บทบาทของท่านไม่มีสิทธิ์เจาะลึกไปยังหน้าแดชบอร์ดคณะนี้',
        attemptedTarget: `facultyId=${facultyId}`,
      });
      return;
    }
    setDrilldownStack((prev) => [
      ...prev,
      {
        section: activeSection,
        academicYearId: analyticsFilters.academicYearId,
        facultyId: selectedFacultyId || undefined,
        curriculumId: selectedCurriculumId || undefined,
        labelTh:
          activeSection === 'university'
            ? 'แดชบอร์ดระดับมหาวิทยาลัย'
            : activeSection === 'comparison'
              ? 'เปรียบเทียบหลักสูตร'
              : `ก่อนหน้า (${facultyName})`,
      },
    ]);
    setRouteDenyReason(null);
    setSelectedFacultyId(facultyId);
    setActiveSection('faculty');
    updateBrowserUrl({
      section: 'faculty',
      year: selectedYear,
      facultyId,
    });
  };

  const handleCurriculumChange = (curriculumId: string) => {
    if (
      scope.role === 'curriculumExecutive' &&
      !scope.allowedCurriculumIds.includes(curriculumId)
    ) {
      setRouteDenyReason({
        titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลหลักสูตรที่ระบุ',
        descriptionTh:
          'บัญชีของท่านไม่สามารถเข้าถึงข้อมูลหลักสูตรนอกขอบเขตที่ได้รับมอบหมาย',
        attemptedTarget: `curriculumId=${curriculumId}`,
      });
      return;
    }
    setRouteDenyReason(null);
    setSelectedCurriculumId(curriculumId);
    updateBrowserUrl({
      section: 'curriculum',
      year: selectedYear,
      curriculumId,
    });
  };

  const handleDrilldownToCurriculum = (
    curriculumId: string,
    curriculumName: string
  ) => {
    if (
      !scope.allowedSections.includes('curriculum') ||
      (scope.role === 'curriculumExecutive' &&
        !scope.allowedCurriculumIds.includes(curriculumId))
    ) {
      setRouteDenyReason({
        titleTh: 'ไม่มีสิทธิ์เข้าถึงข้อมูลหลักสูตรที่ระบุ',
        descriptionTh:
          'บัญชีของท่านไม่สามารถเปิดดูหลักสูตรนอกขอบเขตที่ได้รับมอบหมาย',
        attemptedTarget: `curriculumId=${curriculumId}`,
      });
      return;
    }
    setDrilldownStack((prev) => [
      ...prev,
      {
        section: activeSection,
        academicYearId: analyticsFilters.academicYearId,
        facultyId: selectedFacultyId || undefined,
        curriculumId: selectedCurriculumId || undefined,
        labelTh:
          activeSection === 'faculty'
            ? 'แดชบอร์ดระดับคณะ'
            : activeSection === 'comparison'
              ? 'เปรียบเทียบหลักสูตร'
              : `ก่อนหน้า (${curriculumName})`,
      },
    ]);
    setRouteDenyReason(null);
    setSelectedCurriculumId(curriculumId);
    setActiveSection('curriculum');
    updateBrowserUrl({
      section: 'curriculum',
      year: selectedYear,
      curriculumId,
    });
  };

  const handleDrilldownBack = () => {
    if (drilldownStack.length === 0) return;
    const previous = drilldownStack[drilldownStack.length - 1];
    setDrilldownStack((prev) => prev.slice(0, -1));
    if (!scope.allowedSections.includes(previous.section)) {
      handleReturnToPermittedHome();
      return;
    }
    setRouteDenyReason(null);
    setActiveSection(previous.section);
    if (previous.facultyId) setSelectedFacultyId(previous.facultyId);
    if (previous.curriculumId) setSelectedCurriculumId(previous.curriculumId);
    updateBrowserUrl({
      section: previous.section,
      year: selectedYear,
      facultyId:
        previous.section === 'faculty' ? previous.facultyId : undefined,
      curriculumId:
        previous.section === 'curriculum' ? previous.curriculumId : undefined,
    });
  };

  const isPreviewSection = activeSection === 'data-management';
  const isMasterDataSection = activeSection.startsWith('master-');
  const isAdminSection =
    activeSection === 'system-admin' ||
    activeSection.startsWith('admin-') ||
    isMasterDataSection;
  const isIndicatorTargetSection =
    activeSection === 'indicator-management' ||
    activeSection === 'target-management';
  const isPerformanceSection =
    activeSection === 'performance-recording' ||
    activeSection === 'excel-import';
  const isEvidenceSection = activeSection === 'evidence-management';

  const renderActiveContent = () => {
    // Route / URL Tampering Denial Gate
    if (routeDenyReason) {
      return (
        <section
          role="alert"
          className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          <div className="flex items-start gap-4">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
            >
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-rose-700">
                Access Denied · Route &amp; Scope Guard
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {routeDenyReason.titleTh}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {routeDenyReason.descriptionTh}
              </p>
              <p className="mt-2 font-mono text-xs text-slate-500">
                ขอบเขตที่ร้องขอ: {routeDenyReason.attemptedTarget}
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleReturnToPermittedHome}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              <span>กลับสู่หน้าหลักตามสิทธิ์ของท่าน</span>
            </button>
          </div>
        </section>
      );
    }

    // Admin & Master Data Sections (Strictly guarded by role === 'admin')
    if (isAdminSection) {
      if (scope.role !== 'admin') {
        return null;
      }
      if (activeSection === 'master-years') {
        return <AcademicYearManagement currentAdmin={profile} />;
      }
      if (activeSection === 'master-faculties') {
        return <FacultyManagement currentAdmin={profile} />;
      }
      if (activeSection === 'master-curricula') {
        return <CurriculumManagement currentAdmin={profile} />;
      }
      if (activeSection === 'master-instructors') {
        return <InstructorManagement currentAdmin={profile} />;
      }
      const adminTabMap: Record<string, AdminControlTab> = {
        'system-admin': 'users',
        'admin-roles': 'roles',
        'admin-settings': 'settings',
        'admin-audit': 'audit',
        'admin-backup': 'backup',
        'admin-health': 'health',
      };
      return (
        <AdminControlCenter
          currentUser={profile}
          initialTab={adminTabMap[activeSection] ?? 'users'}
          onNavigate={handleSelectSection}
        />
      );
    }

    // Indicator & Target Management (Module 4)
    if (isIndicatorTargetSection) {
      if (!scope.allowedSections.includes(activeSection)) {
        return null;
      }
      if (activeSection === 'indicator-management') {
        return (
          <IndicatorManagement currentUser={profile} userScope={scope} />
        );
      }
      return <TargetManagement currentUser={profile} userScope={scope} />;
    }

    // Performance Recording & Excel Import Center (Module 5)
    if (isPerformanceSection) {
      if (!scope.allowedSections.includes(activeSection)) {
        return null;
      }
      if (activeSection === 'excel-import') {
        if (scope.role !== 'admin') {
          return null;
        }
        return <ExcelImportCenter currentUser={profile} userScope={scope} />;
      }
      return <PerformanceManagement currentUser={profile} userScope={scope} />;
    }

    // Evidence & Document Management (Module 6)
    if (isEvidenceSection) {
      if (!scope.allowedSections.includes('evidence-management')) {
        return null;
      }
      return <EvidenceManagement currentUser={profile} userScope={scope} />;
    }

    if (isPreviewSection) {
      return (
        <ModulePreviewScreen
          moduleId={activeSection as PreviewModuleId}
          onReturnToOverview={handleReturnToPermittedHome}
        />
      );
    }

    // ==================== MODULE 7: LIVE DASHBOARDS & ANALYTICS ====================

    switch (activeSection) {
      case 'university':
        if (!scope.allowedSections.includes('university')) {
          return null;
        }
        return (
          <UniversityAnalyticsDashboard
            currentUser={profile}
            userScope={scope}
            filters={analyticsFilters}
            onFiltersChange={setAnalyticsFilters}
            onDrilldownFaculty={handleDrilldownToFaculty}
            onNavigateToSection={handleSelectSection}
          />
        );
      case 'faculty':
        if (!scope.allowedSections.includes('faculty')) {
          return null;
        }
        return (
          <FacultyAnalyticsDashboard
            currentUser={profile}
            userScope={scope}
            selectedFacultyId={selectedFacultyId}
            onSelectFacultyId={handleFacultyChange}
            filters={analyticsFilters}
            onFiltersChange={setAnalyticsFilters}
            onDrilldownCurriculum={handleDrilldownToCurriculum}
            onNavigateToSection={handleSelectSection}
          />
        );
      case 'curriculum':
        return (
          <CurriculumAnalyticsDashboard
            currentUser={profile}
            userScope={scope}
            selectedCurriculumId={selectedCurriculumId}
            onSelectCurriculumId={handleCurriculumChange}
            filters={analyticsFilters}
            onFiltersChange={setAnalyticsFilters}
            onNavigateToSection={handleSelectSection}
          />
        );
      case 'comparison':
        return (
          <ComparativeAnalyticsScreen
            currentUser={profile}
            userScope={scope}
            filters={analyticsFilters}
            onFiltersChange={setAnalyticsFilters}
            onDrilldownCurriculum={handleDrilldownToCurriculum}
            onNavigateToSection={handleSelectSection}
          />
        );
      case 'reports':
        return (
          <AnalyticsReportsHub
            currentUser={profile}
            userScope={scope}
            filters={analyticsFilters}
            onFiltersChange={setAnalyticsFilters}
            onNavigateToSection={handleSelectSection}
          />
        );
      case 'report-center':
        return (
          <ReportCenterScreen
            user={profile}
            scope={scope}
            onNavigateToEvidence={() => handleSelectSection('evidence-management')}
          />
        );
    }
  };

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      selectedYear={selectedYear}
      onYearChange={handleYearChange}
      demoViewState={demoViewState}
      onDemoViewStateChange={setDemoViewState}
      showDemoStateSwitcher={false}
      userProfile={profile}
      userScope={scope}
      avatarUrl={firebaseUser?.photoURL}
      onSignOut={signOutUser}
    >
      {/* Drill-down Back Navigation & Context Trail */}
      {drilldownStack.length > 0 && !routeDenyReason && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-white px-4 py-2.5 text-xs print:hidden">
          <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
            <button
              type="button"
              onClick={handleDrilldownBack}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800 hover:bg-blue-100"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              <span>ย้อนกลับ ({drilldownStack[drilldownStack.length - 1].labelTh})</span>
            </button>
            <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
              {drilldownStack.map((item, idx) => (
                <span key={idx} className="inline-flex items-center gap-1">
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>{item.labelTh}</span>
                </span>
              ))}
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-slate-800">
                {activeSection === 'faculty'
                  ? 'ระดับคณะ'
                  : activeSection === 'curriculum'
                    ? 'ระดับหลักสูตร'
                    : activeSection}
              </span>
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            คงค่าตัวกรองที่เลือกระหว่างการ Drill-down
          </span>
        </div>
      )}

      {renderActiveContent()}
    </AppShell>
  );
}
