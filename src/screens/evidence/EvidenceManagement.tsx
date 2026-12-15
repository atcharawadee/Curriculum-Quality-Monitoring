import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  Files,
  FolderCog,
  FolderOpen,
  Link2Off,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  downloadAuthenticatedEvidenceVersion,
  getEvidenceSystemConfig,
  listEvidenceCategories,
  listIndicatorEvidenceRequirements,
  listScopedEvidenceDocuments,
  listScopedEvidenceIndicatorLinks,
  listScopedEvidencePerformanceLinks,
} from '../../lib/evidenceService';
import { formatFileSize } from '../../lib/evidenceStorageClient';
import {
  listIndicators,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
} from '../../lib/indicatorTargetService';
import {
  formatThaiDateTime,
  listAcademicYears,
} from '../../lib/masterDataService';
import { listScopedPerformanceRecords } from '../../lib/performanceService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorDoc,
  type IndicatorOrgLevel,
} from '../../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import type { PerformanceRecordDoc } from '../../types/performance';
import {
  DEFAULT_EVIDENCE_CONFIG,
  EVIDENCE_STATUS_LABELS_TH,
  type EvidenceCategoryDoc,
  type EvidenceDocumentDoc,
  type EvidenceIndicatorLinkDoc,
  type EvidenceIndicatorRequirementDoc,
  type EvidencePerformanceLinkDoc,
  type EvidenceStatus,
  type EvidenceSystemConfigDoc,
} from '../../types/evidence';
import {
  ClosedYearEvidenceBanner,
  EvidenceStatusBadge,
  FileTypeIconBadge,
} from './EvidenceBadges';
import { EvidenceCategoryConfigModal } from './EvidenceCategoryConfigModal';
import { EvidenceDetailModal } from './EvidenceDetailModal';
import { EvidenceUploadModal } from './EvidenceUploadModal';

export interface EvidenceManagementProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
}

const PAGE_SIZE = 15;

export function EvidenceManagement({
  currentUser,
  userScope,
}: EvidenceManagementProps) {
  const isAdmin = userScope.role === 'admin';

  // Master & Evidence State
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('ALL');
  const [categories, setCategories] = useState<EvidenceCategoryDoc[]>([]);
  const [systemConfig, setSystemConfig] = useState<EvidenceSystemConfigDoc>({
    ...DEFAULT_EVIDENCE_CONFIG,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [indicators, setIndicators] = useState<IndicatorDoc[]>([]);
  const [requirements, setRequirements] = useState<
    EvidenceIndicatorRequirementDoc[]
  >([]);
  const [faculties, setFaculties] = useState<FacultyYearRecordDoc[]>([]);
  const [curricula, setCurricula] = useState<CurriculumYearRecordDoc[]>([]);
  const [performanceRecords, setPerformanceRecords] = useState<
    PerformanceRecordDoc[]
  >([]);

  const [documents, setDocuments] = useState<EvidenceDocumentDoc[]>([]);
  const [indicatorLinks, setIndicatorLinks] = useState<
    EvidenceIndicatorLinkDoc[]
  >([]);
  const [performanceLinks, setPerformanceLinks] = useState<
    EvidencePerformanceLinkDoc[]
  >([]);

  // Search, Filters, Sort, Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | IndicatorOrgLevel>('ALL');
  const [facultyFilter, setFacultyFilter] = useState<string>('ALL');
  const [curriculumFilter, setCurriculumFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EvidenceStatus>('ALL');
  const [indicatorFilter, setIndicatorFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<
    'updatedAt' | 'documentName' | 'evidenceCode' | 'status' | 'academicYearBE'
  >('updatedAt');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  // Loading & UI Modals
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [uploadModalMode, setUploadModalMode] = useState<
    'single' | 'bulk' | null
  >(null);
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [detailDocId, setDetailDocId] = useState<string | null>(null);

  const loadAllEvidenceData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const yearParam = selectedYearId === 'ALL' ? undefined : selectedYearId;

      const [
        yearsList,
        catList,
        cfg,
        indList,
        reqList,
        docsList,
        indLinksList,
        perfLinksList,
      ] = await Promise.all([
        listAcademicYears(),
        listEvidenceCategories(),
        getEvidenceSystemConfig(),
        listIndicators(),
        listIndicatorEvidenceRequirements(),
        listScopedEvidenceDocuments({
          role: userScope.role,
          allowedFacultyIds: userScope.allowedFacultyIds,
          allowedCurriculumIds: userScope.allowedCurriculumIds,
          academicYearId: yearParam,
        }),
        listScopedEvidenceIndicatorLinks({
          role: userScope.role,
          allowedFacultyIds: userScope.allowedFacultyIds,
          allowedCurriculumIds: userScope.allowedCurriculumIds,
          academicYearId: yearParam,
        }),
        listScopedEvidencePerformanceLinks({
          role: userScope.role,
          allowedFacultyIds: userScope.allowedFacultyIds,
          allowedCurriculumIds: userScope.allowedCurriculumIds,
          academicYearId: yearParam,
        }),
      ]);

      setAcademicYears(yearsList);
      setCategories(catList);
      setSystemConfig(cfg);
      setIndicators(indList);
      setRequirements(reqList);
      setDocuments(docsList);
      setIndicatorLinks(indLinksList);
      setPerformanceLinks(perfLinksList);

      // Load faculties, curricula, and performance records for relevant years
      const targetYearIds = yearParam
        ? [yearParam]
        : yearsList.slice(0, 5).map((y) => y.academicYearId);

      const orgResults = await Promise.all(
        targetYearIds.map(async (yrId) => {
          const [facs, curs, perfs] = await Promise.all([
            listScopedFacultyYearRecords({
              role: userScope.role,
              allowedFacultyIds: userScope.allowedFacultyIds,
              academicYearId: yrId,
            }),
            listScopedCurriculumYearRecords({
              role: userScope.role,
              allowedFacultyIds: userScope.allowedFacultyIds,
              allowedCurriculumIds: userScope.allowedCurriculumIds,
              academicYearId: yrId,
            }),
            listScopedPerformanceRecords({
              role: userScope.role,
              allowedFacultyIds: userScope.allowedFacultyIds,
              allowedCurriculumIds: userScope.allowedCurriculumIds,
              academicYearId: yrId,
            }),
          ]);
          return { facs, curs, perfs };
        })
      );

      setFaculties(orgResults.flatMap((r) => r.facs));
      setCurricula(orgResults.flatMap((r) => r.curs));
      setPerformanceRecords(orgResults.flatMap((r) => r.perfs));
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดข้อมูลคลังเอกสารหลักฐานได้'
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedYearId, userScope]);

  useEffect(() => {
    void loadAllEvidenceData();
  }, [loadAllEvidenceData]);

  // Lookup Maps
  const yearMap = useMemo(
    () => new Map(academicYears.map((y) => [y.academicYearId, y])),
    [academicYears]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c])),
    [categories]
  );
  const indicatorMap = useMemo(
    () => new Map(indicators.map((i) => [i.indicatorId, i])),
    [indicators]
  );
  const uniqueFacultyMap = useMemo(() => {
    const map = new Map<string, FacultyYearRecordDoc>();
    for (const f of faculties) {
      if (!map.has(f.facultyId)) map.set(f.facultyId, f);
    }
    return map;
  }, [faculties]);
  const uniqueCurriculumMap = useMemo(() => {
    const map = new Map<string, CurriculumYearRecordDoc>();
    for (const c of curricula) {
      if (!map.has(c.curriculumId)) map.set(c.curriculumId, c);
    }
    return map;
  }, [curricula]);

  // Active link counts per evidenceId
  const activeIndLinksByDoc = useMemo(() => {
    const map = new Map<string, EvidenceIndicatorLinkDoc[]>();
    for (const l of indicatorLinks) {
      if (l.status !== 'active') continue;
      const arr = map.get(l.evidenceId) ?? [];
      arr.push(l);
      map.set(l.evidenceId, arr);
    }
    return map;
  }, [indicatorLinks]);

  const activePerfLinksByDoc = useMemo(() => {
    const map = new Map<string, EvidencePerformanceLinkDoc[]>();
    for (const l of performanceLinks) {
      if (l.status !== 'active') continue;
      const arr = map.get(l.evidenceId) ?? [];
      arr.push(l);
      map.set(l.evidenceId, arr);
    }
    return map;
  }, [performanceLinks]);

  // Dashboard Metrics (Section 14.1 — Live Firestore counts, NO combined score!)
  const dashboardStats = useMemo(() => {
    const total = documents.length;
    const activeNonInactive = documents.filter(
      (d) => d.status !== 'Inactive'
    ).length;
    const submitted = documents.filter((d) => d.status === 'Submitted').length;
    const verified = documents.filter((d) => d.status === 'Verified').length;
    const returned = documents.filter((d) => d.status === 'Returned').length;
    const unlinked = documents.filter(
      (d) =>
        d.status !== 'Inactive' &&
        (activeIndLinksByDoc.get(d.evidenceId)?.length ?? 0) === 0
    ).length;
    return { total, activeNonInactive, submitted, verified, returned, unlinked };
  }, [documents, activeIndLinksByDoc]);

  // Filtered & Sorted Documents (Multi-Criteria Search per Section 8)
  const filteredDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const list = documents.filter((d) => {
      if (levelFilter !== 'ALL' && d.level !== levelFilter) return false;
      if (facultyFilter !== 'ALL' && d.facultyId !== facultyFilter) return false;
      if (curriculumFilter !== 'ALL' && d.curriculumId !== curriculumFilter)
        return false;
      if (categoryFilter !== 'ALL' && d.categoryId !== categoryFilter)
        return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;

      const docIndLinks = activeIndLinksByDoc.get(d.evidenceId) ?? [];
      const docPerfLinks = activePerfLinksByDoc.get(d.evidenceId) ?? [];

      if (indicatorFilter !== 'ALL') {
        const hasInd =
          docIndLinks.some((l) => l.indicatorId === indicatorFilter) ||
          docPerfLinks.some((l) => l.indicatorId === indicatorFilter);
        if (!hasInd) return false;
      }

      if (q) {
        const indMatches = docIndLinks.some((l) => {
          const ind = indicatorMap.get(l.indicatorId);
          return (
            ind?.indicatorCode.toLowerCase().includes(q) ||
            ind?.indicatorName.toLowerCase().includes(q)
          );
        });
        const perfMatches = docPerfLinks.some(
          (l) =>
            l.recordId.toLowerCase().includes(q) ||
            indicatorMap.get(l.indicatorId)?.indicatorCode.toLowerCase().includes(q)
        );
        const catName =
          categoryMap.get(d.categoryId)?.categoryName.toLowerCase() ?? '';
        const directMatch =
          d.documentName.toLowerCase().includes(q) ||
          d.evidenceCode.toLowerCase().includes(q) ||
          d.currentFileName.toLowerCase().includes(q) ||
          d.createdByEmail.toLowerCase().includes(q) ||
          d.documentDescription.toLowerCase().includes(q) ||
          catName.includes(q);

        if (!directMatch && !indMatches && !perfMatches) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'updatedAt') {
        cmp = (a.updatedAt?.toMillis() ?? 0) - (b.updatedAt?.toMillis() ?? 0);
      } else if (sortField === 'documentName') {
        cmp = a.documentName.localeCompare(b.documentName, 'th');
      } else if (sortField === 'evidenceCode') {
        cmp = a.evidenceCode.localeCompare(b.evidenceCode);
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      } else if (sortField === 'academicYearBE') {
        cmp = a.academicYearBE - b.academicYearBE;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    documents,
    levelFilter,
    facultyFilter,
    curriculumFilter,
    categoryFilter,
    statusFilter,
    indicatorFilter,
    searchTerm,
    sortField,
    sortAsc,
    activeIndLinksByDoc,
    activePerfLinksByDoc,
    indicatorMap,
    categoryMap,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    selectedYearId,
    levelFilter,
    facultyFilter,
    curriculumFilter,
    categoryFilter,
    statusFilter,
    indicatorFilter,
    searchTerm,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / PAGE_SIZE));
  const paginatedDocs = filteredDocs.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const selectedYearDoc =
    selectedYearId !== 'ALL' ? yearMap.get(selectedYearId) ?? null : null;
  const isSelectedYearClosed = selectedYearDoc?.status === 'Closed';

  const detailDoc = useMemo(
    () => documents.find((d) => d.evidenceId === detailDocId) ?? null,
    [documents, detailDocId]
  );

  const toggleSort = (
    field:
      | 'updatedAt'
      | 'documentName'
      | 'evidenceCode'
      | 'status'
      | 'academicYearBE'
  ) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field !== 'updatedAt');
    }
  };

  const handleDirectDownload = async (d: EvidenceDocumentDoc) => {
    setFeedback(null);
    try {
      await downloadAuthenticatedEvidenceVersion(
        currentUser,
        d.evidenceId,
        d.currentVersionId,
        d.currentVersionNumber,
        d.currentFileName
      );
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ได้',
      });
    }
  };

  const getEntityDisplay = (d: EvidenceDocumentDoc): string => {
    if (d.level === 'UNIVERSITY') return 'มหาวิทยาลัย';
    if (d.level === 'FACULTY') {
      const f = d.facultyId ? uniqueFacultyMap.get(d.facultyId) : null;
      return f ? f.facultyNameTH : d.facultyId ?? 'ระดับคณะ';
    }
    const c = d.curriculumId ? uniqueCurriculumMap.get(d.curriculumId) : null;
    return c ? c.curriculumNameTH : d.curriculumId ?? 'ระดับหลักสูตร';
  };

  const defaultUploadYearId =
    selectedYearId !== 'ALL'
      ? selectedYearId
      : academicYears.find((y) => y.status !== 'Closed')?.academicYearId ??
        academicYears[0]?.academicYearId ??
        '';

  return (
    <div className="space-y-5">
      {/* Page Header & Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              คลังเอกสารและหลักฐานประกอบ (Central Evidence Repository)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            จัดเก็บ ค้นหา ควบคุมเวอร์ชัน เชื่อมโยงตัวชี้วัดและผลการดำเนินงาน
            พร้อมตรวจสอบความถูกต้องของหลักฐานใน 3 ระดับ (มหาวิทยาลัย · คณะ · หลักสูตร)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAllEvidenceData()}
            disabled={isLoading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรช</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setShowConfigModal(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FolderCog className="h-3.5 w-3.5 text-slate-600" />
                <span>จัดการหมวดหมู่ &amp; ตั้งค่าไฟล์</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadModalMode('bulk')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                <Files className="h-3.5 w-3.5" />
                <span>อัปโหลดหลายไฟล์ (Bulk)</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadModalMode('single')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-800"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>+ อัปโหลดเอกสาร</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isSelectedYearClosed && selectedYearDoc && (
        <ClosedYearEvidenceBanner
          academicYearId={selectedYearDoc.academicYearId}
        />
      )}

      {/* 6 KPI Dashboard Cards (Section 14.1 — Live counts only, NO combined quality score) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-medium text-slate-500">เอกสารทั้งหมด</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {dashboardStats.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-medium text-slate-500">
            เอกสารใช้งานอยู่
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">
            {dashboardStats.activeNonInactive}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-blue-800">
              รอตรวจสอบ
            </p>
            <Send className="h-3.5 w-3.5 text-blue-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-blue-950 tabular-nums">
            {dashboardStats.submitted}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-emerald-800">
              ผ่านการตรวจสอบ
            </p>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">
            {dashboardStats.verified}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-rose-800">
              ส่งกลับแก้ไข
            </p>
            <RotateCcw className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-rose-950 tabular-nums">
            {dashboardStats.returned}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-amber-800">
              ยังไม่เชื่อมตัวชี้วัด
            </p>
            <Link2Off className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-950 tabular-nums">
            {dashboardStats.unlinked}
          </p>
        </div>
      </div>

      {/* Multi-Criteria Cross-Year Search & Filters (Section 8) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {/* Free-text search */}
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อเอกสาร, รหัสหลักฐาน, ชื่อไฟล์, รหัสตัวชี้วัด, ผู้อัปโหลด..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Academic Year (Supports ALL for cross-year historical search) */}
          <select
            aria-label="กรองตามปีการศึกษา"
            value={selectedYearId}
            onChange={(e) => setSelectedYearId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกปีการศึกษา (ค้นหาย้อนหลังข้ามปี)</option>
            {academicYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                ปีการศึกษา พ.ศ. {y.year} ({y.status})
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            aria-label="กรองตามสถานะเอกสาร"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | EvidenceStatus)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกสถานะเอกสาร</option>
            {(
              [
                'Draft',
                'Submitted',
                'Verified',
                'Returned',
                'Archived',
                'Inactive',
              ] as const
            ).map((s) => (
              <option key={s} value={s}>
                {EVIDENCE_STATUS_LABELS_TH[s]}
              </option>
            ))}
          </select>

          {/* Level Filter */}
          <select
            aria-label="กรองตามระดับ"
            value={levelFilter}
            onChange={(e) =>
              setLevelFilter(e.target.value as 'ALL' | IndicatorOrgLevel)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกระดับ (มหาวิทยาลัย / คณะ / หลักสูตร)</option>
            <option value="UNIVERSITY">{ORG_LEVEL_LABELS_TH.UNIVERSITY}</option>
            <option value="FACULTY">{ORG_LEVEL_LABELS_TH.FACULTY}</option>
            <option value="CURRICULUM">{ORG_LEVEL_LABELS_TH.CURRICULUM}</option>
          </select>

          {/* Category Filter */}
          <select
            aria-label="กรองตามหมวดหมู่"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกหมวดหมู่เอกสาร</option>
            {categories.map((c) => (
              <option key={c.categoryId} value={c.categoryId}>
                [{c.categoryCode}] {c.categoryName}
              </option>
            ))}
          </select>

          {/* Faculty Filter */}
          <select
            aria-label="กรองตามคณะ"
            value={facultyFilter}
            onChange={(e) => {
              setFacultyFilter(e.target.value);
              setCurriculumFilter('ALL');
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกคณะ</option>
            {Array.from(uniqueFacultyMap.values()).map((f) => (
              <option key={f.facultyId} value={f.facultyId}>
                {f.facultyCode} · {f.facultyNameTH}
              </option>
            ))}
          </select>

          {/* Curriculum / Indicator Filter */}
          <select
            aria-label="กรองตามตัวชี้วัด"
            value={indicatorFilter}
            onChange={(e) => setIndicatorFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">ทุกตัวชี้วัด (Indicator)</option>
            {indicators.map((ind) => (
              <option key={ind.indicatorId} value={ind.indicatorId}>
                [{ind.indicatorCode}] {ind.indicatorName}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Curriculum sub-filter when a faculty is chosen */}
        {facultyFilter !== 'ALL' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              aria-label="กรองตามหลักสูตร"
              value={curriculumFilter}
              onChange={(e) => setCurriculumFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">ทุกหลักสูตรในคณะที่เลือก</option>
              {Array.from(uniqueCurriculumMap.values())
                .filter((c) => c.facultyId === facultyFilter)
                .map((c) => (
                  <option key={c.curriculumId} value={c.curriculumId}>
                    {c.curriculumCode} · {c.curriculumNameTH}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {/* Repository Table (Section 14.2) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs">
          <p className="font-semibold text-slate-800">
            รายการเอกสารหลักฐาน ({filteredDocs.length} รายการ)
          </p>
          <span className="text-[11px] text-slate-500">
            หน้า {page} / {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('evidenceCode')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>รหัสหลักฐาน</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('documentName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>ชื่อเอกสาร &amp; ชื่อไฟล์</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5">หมวดหมู่</th>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('academicYearBE')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>ปีการศึกษา</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5">ระดับ &amp; หน่วยงาน</th>
                <th className="px-3.5 py-2.5 text-center">ตัวชี้วัด</th>
                <th className="px-3.5 py-2.5">เวอร์ชัน</th>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>สถานะ</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('updatedAt')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>อัปเดตล่าสุด</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-600" />
                    <p className="mt-2">กำลังโหลดคลังเอกสารหลักฐาน...</p>
                  </td>
                </tr>
              ) : paginatedDocs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                    <FolderOpen className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-slate-700">
                      ไม่พบเอกสารหลักฐานที่ตรงกับเงื่อนไขการค้นหา
                    </p>
                    {isAdmin && documents.length === 0 && (
                      <p className="mt-1 text-[11px]">
                        เริ่มต้นด้วยการกดปุ่ม &ldquo;จัดการหมวดหมู่ &amp; ตั้งค่าไฟล์&rdquo; เพื่อสร้างหมวดหมู่มาตรฐาน 12 รายการ จากนั้นอัปโหลดเอกสารแรกได้เลย
                      </p>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedDocs.map((d) => {
                  const indCount =
                    activeIndLinksByDoc.get(d.evidenceId)?.length ?? 0;
                  const perfCount =
                    activePerfLinksByDoc.get(d.evidenceId)?.length ?? 0;
                  const cat = categoryMap.get(d.categoryId);

                  return (
                    <tr
                      key={d.evidenceId}
                      className={`hover:bg-slate-50/80 ${
                        d.status === 'Inactive' ? 'opacity-65' : ''
                      }`}
                    >
                      <td className="px-3.5 py-2.5 align-top font-mono font-bold text-blue-800">
                        {d.evidenceCode}
                      </td>
                      <td className="max-w-xs px-3.5 py-2.5 align-top">
                        <p className="font-semibold text-slate-900">
                          {d.documentName}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <FileTypeIconBadge extension={d.currentFileExtension} />
                          <span className="truncate">{d.currentFileName}</span>
                          <span className="tabular-nums">
                            ({formatFileSize(d.currentFileSize)})
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-top text-slate-700">
                        {cat ? cat.categoryName : d.categoryId}
                      </td>
                      <td className="px-3.5 py-2.5 align-top font-semibold text-slate-800 tabular-nums">
                        พ.ศ. {d.academicYearBE}
                      </td>
                      <td className="px-3.5 py-2.5 align-top">
                        <p className="font-medium text-slate-800">
                          {ORG_LEVEL_LABELS_TH[d.level]}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {getEntityDisplay(d)}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 align-top text-center tabular-nums">
                        <span
                          title={`ตัวชี้วัด ${indCount} · ผลการดำเนินงาน ${perfCount}`}
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            indCount > 0 || perfCount > 0
                              ? 'bg-blue-50 text-blue-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {indCount} / {perfCount}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-top font-mono font-semibold text-slate-700">
                        v{d.currentVersionNumber}
                      </td>
                      <td className="px-3.5 py-2.5 align-top">
                        <EvidenceStatusBadge status={d.status} />
                      </td>
                      <td className="px-3.5 py-2.5 align-top text-[11px] text-slate-600 tabular-nums">
                        <p>{formatThaiDateTime(d.updatedAt)}</p>
                        <p className="truncate text-slate-400">
                          {d.createdByEmail}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailDocId(d.evidenceId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            <Eye className="h-3 w-3" />
                            <span>รายละเอียด</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDirectDownload(d)}
                            title="ดาวน์โหลดไฟล์เวอร์ชันปัจจุบัน"
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              ก่อนหน้า
            </button>
            <span className="text-slate-600 tabular-nums">
              หน้า {page} จาก {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              ถัดไป
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      {uploadModalMode && isAdmin && (
        <EvidenceUploadModal
          initialMode={uploadModalMode}
          academicYears={academicYears}
          defaultYearId={defaultUploadYearId}
          categories={categories}
          systemConfig={systemConfig}
          currentUser={currentUser}
          userScope={userScope}
          onClose={() => setUploadModalMode(null)}
          onCompleted={async (msg) => {
            setFeedback({ type: 'success', message: msg });
            await loadAllEvidenceData();
          }}
        />
      )}

      {showConfigModal && isAdmin && (
        <EvidenceCategoryConfigModal
          categories={categories}
          systemConfig={systemConfig}
          indicators={indicators}
          requirements={requirements}
          currentUser={currentUser}
          onClose={() => setShowConfigModal(false)}
          onSaved={async (msg) => {
            setFeedback({ type: 'success', message: msg });
            await loadAllEvidenceData();
          }}
        />
      )}

      {detailDoc && (
        <EvidenceDetailModal
          evidenceDoc={detailDoc}
          categories={categories}
          indicators={indicators}
          faculties={faculties}
          curricula={curricula}
          performanceRecords={performanceRecords}
          indicatorLinks={indicatorLinks}
          performanceLinks={performanceLinks}
          systemConfig={systemConfig}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isYearClosed={
            yearMap.get(detailDoc.academicYearId)?.status === 'Closed'
          }
          onClose={() => setDetailDocId(null)}
          onUpdated={async (msg) => {
            setFeedback({ type: 'success', message: msg });
            await loadAllEvidenceData();
          }}
        />
      )}
    </div>
  );
}
