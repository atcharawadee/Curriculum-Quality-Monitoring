import { useCallback, useEffect, useState } from 'react';
import { BookMarked, FolderOpen, Scale } from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { LoadingState } from '../../components/shared/LoadingState';
import { loadAnalyticsDataset } from '../../lib/analyticsService';
import { extractErrorMessageTh } from '../../lib/masterDataService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import type { NavigationSectionId } from '../../types/curriculum';
import type {
  AnalyticsDataset,
  AnalyticsFilterState,
} from '../../types/analytics';
import { EvidenceAnalyticsPanel } from './EvidenceAnalyticsPanel';
import { GlobalAnalyticsFilterBar } from './GlobalAnalyticsFilterBar';
import { PerformanceGapAnalyticsPanel } from './PerformanceGapAnalyticsPanel';
import { PublicationAnalyticsPanel } from './PublicationAnalyticsPanel';

type DeepAnalyticsTab = 'publications' | 'evidence' | 'gap';

export interface AnalyticsReportsHubProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
  filters: AnalyticsFilterState;
  onFiltersChange: (next: AnalyticsFilterState) => void;
  onNavigateToSection: (section: NavigationSectionId) => void;
}

export function AnalyticsReportsHub({
  currentUser,
  userScope,
  filters,
  onFiltersChange,
  onNavigateToSection,
}: AnalyticsReportsHubProps) {
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DeepAnalyticsTab>('publications');

  const fetchDataset = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const data = await loadAnalyticsDataset(userScope, { forceRefresh });
        setDataset(data);
        if (!filters.academicYearId && data.academicYears.length > 0) {
          onFiltersChange({
            ...filters,
            academicYearId: data.academicYears[0].academicYearId,
          });
        }
      } catch (err) {
        setErrorMsg(
          extractErrorMessageTh(
            err,
            'ไม่สามารถโหลดข้อมูลสำหรับศูนย์วิเคราะห์เชิงลึกจาก Firestore ได้'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userScope, filters, onFiltersChange]
  );

  useEffect(() => {
    void fetchDataset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userScope.role]);

  if (loading) {
    return (
      <LoadingState label="กำลังโหลดข้อมูลการวิเคราะห์ผลงาน หลักฐาน และส่วนต่างเป้าหมายจาก Firestore..." />
    );
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดข้อมูลการวิเคราะห์เชิงลึกได้"
        description={errorMsg}
        onRetry={() => void fetchDataset(true)}
      />
    );
  }

  if (!dataset || dataset.academicYears.length === 0) {
    return (
      <EmptyState
        title="ยังไม่มีข้อมูลปีการศึกษาในระบบฐานข้อมูล"
        description="กรุณาสร้างปีการศึกษาใน Module 3 เพื่อใช้งานระบบวิเคราะห์ข้อมูลเชิงลึก"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Global Filter Bar */}
      <GlobalAnalyticsFilterBar
        dataset={dataset}
        userScope={userScope}
        filters={filters}
        onChange={onFiltersChange}
        onRefresh={() => void fetchDataset(true)}
        isRefreshing={refreshing}
        contextLevel="ALL"
      />

      {/* Deep Analytics Tabs */}
      <div
        role="tablist"
        aria-label="หมวดการวิเคราะห์เชิงลึก"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {(
          [
            {
              id: 'publications',
              label: 'งานวิจัยและผลงานวิชาการ (Publications)',
              Icon: BookMarked,
            },
            {
              id: 'evidence',
              label: 'เอกสารและหลักฐานประกอบ (Evidence Analytics)',
              Icon: FolderOpen,
            },
            {
              id: 'gap',
              label: 'ส่วนต่างเป้าหมายและความครบถ้วน (Gap & Completeness)',
              Icon: Scale,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.Icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 ${active ? 'text-blue-700' : 'text-slate-500'}`}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Panel */}
      {activeTab === 'publications' && (
        <PublicationAnalyticsPanel
          dataset={dataset}
          currentUser={currentUser}
          userScope={userScope}
          filters={filters}
          onDatasetRefresh={() => fetchDataset(true)}
        />
      )}

      {activeTab === 'evidence' && (
        <EvidenceAnalyticsPanel
          dataset={dataset}
          currentUser={currentUser}
          userScope={userScope}
          filters={filters}
          onNavigateToSection={onNavigateToSection}
          onDatasetRefresh={() => fetchDataset(true)}
        />
      )}

      {activeTab === 'gap' && (
        <PerformanceGapAnalyticsPanel
          dataset={dataset}
          currentUser={currentUser}
          userScope={userScope}
          filters={filters}
          onNavigateToSection={onNavigateToSection}
          onDatasetRefresh={() => fetchDataset(true)}
        />
      )}
    </div>
  );
}
