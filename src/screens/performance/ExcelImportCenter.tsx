import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  History,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  XCircle,
  BookOpen,
} from 'lucide-react';
import {
  listIndicators,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
  listScopedIndicatorTargets,
} from '../../lib/indicatorTargetService';
import {
  listAcademicYears,
  MasterDataValidationError,
} from '../../lib/masterDataService';
import {
  autoDetectColumnMapping,
  downloadSampleExcelTemplate,
  downloadValidationErrorReport,
  extractWorksheetRows,
  getMissingRequiredMappingFields,
  parseExcelWorkbookFile,
  validateMappedExcelRows,
  type LoadedWorkbookInfo,
} from '../../lib/performanceExcelEngine';
import {
  CLOSED_YEAR_ERROR_TH,
  commitValidatedExcelImport,
  deleteImportTemplate,
  listImportTemplates,
  listReportingPeriods,
  listScopedPerformanceRecords,
  saveImportTemplate,
  type CommitExcelImportResult,
} from '../../lib/performanceService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import {
  ORG_LEVEL_LABELS_TH,
  type IndicatorDoc,
  type IndicatorOrgLevel,
  type IndicatorTargetDoc,
} from '../../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import {
  REPORTING_PERIOD_TYPE_LABELS_TH,
  SYSTEM_IMPORT_FIELDS,
  type ColumnMappingRecord,
  type ExcelImportMode,
  type ImportTargetLevel,
  type ParsedExcelRow,
  type PerformanceImportTemplateDoc,
  type PerformanceRecordDoc,
  type PerformanceReportingPeriodDoc,
  type SystemImportFieldKey,
  type ValidatedExcelRow,
  type ValidationRowStatus,
} from '../../types/performance';
import { AcademicYearStatusBadge } from '../masterData/MasterDataShared';
import {
  ClosedYearPerformanceBanner,
  EvaluationStatusBadge,
} from './PerformanceBadges';
import { ImportHistoryPanel } from './ImportHistoryPanel';

export interface ExcelImportCenterProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
}

type CenterSubTab = 'wizard' | 'history';

/**
 * Maps the 10 required Module 5 Excel Import steps into clean interactive stages:
 * Stage 1 -> Steps 1 & 2 (Select Academic Year + Select Import Mode & Optional Period)
 * Stage 2 -> Steps 3 & 4 (Upload Excel File + Select Worksheet)
 * Stage 3 -> Step 5 (Column Mapping & Reusable Templates)
 * Stage 4 -> Steps 6 & 7 (Data Preview + Data Validation)
 * Stage 5 -> Step 8 (Import Confirmation — ZERO DB writes before user confirms)
 * Stage 6 -> Steps 9 & 10 (Commit Import Progress + Import Summary)
 */
type WizardStage = 1 | 2 | 3 | 4 | 5 | 6;

const TEN_STEP_LABELS = [
  { step: 1, stage: 1 as WizardStage, label: '1. ปีการศึกษา' },
  { step: 2, stage: 1 as WizardStage, label: '2. โหมดนำเข้า' },
  { step: 3, stage: 2 as WizardStage, label: '3. อัปโหลด Excel' },
  { step: 4, stage: 2 as WizardStage, label: '4. เลือก Worksheet' },
  { step: 5, stage: 3 as WizardStage, label: '5. จับคู่คอลัมน์' },
  { step: 6, stage: 4 as WizardStage, label: '6. ตัวอย่างข้อมูล' },
  { step: 7, stage: 4 as WizardStage, label: '7. ตรวจสอบข้อมูล' },
  { step: 8, stage: 5 as WizardStage, label: '8. ยืนยันการนำเข้า' },
  { step: 9, stage: 6 as WizardStage, label: '9. บันทึกข้อมูล' },
  { step: 10, stage: 6 as WizardStage, label: '10. สรุปผล' },
];

export function ExcelImportCenter({
  currentUser,
  userScope,
}: ExcelImportCenterProps) {
  const isAdmin = userScope.role === 'admin';

  const [activeSubTab, setActiveSubTab] = useState<CenterSubTab>('wizard');
  const [historyRefreshCount, setHistoryRefreshCount] = useState(0);
  const [lastCompletedBatchId, setLastCompletedBatchId] = useState<string | null>(
    null
  );

  // Reference data from Firestore (Modules 3, 4, 5)
  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [indicators, setIndicators] = useState<IndicatorDoc[]>([]);
  const [facultyRecords, setFacultyRecords] = useState<FacultyYearRecordDoc[]>([]);
  const [curriculumRecords, setCurriculumRecords] = useState<
    CurriculumYearRecordDoc[]
  >([]);
  const [existingTargets, setExistingTargets] = useState<IndicatorTargetDoc[]>([]);
  const [existingPerformance, setExistingPerformance] = useState<
    PerformanceRecordDoc[]
  >([]);
  const [reportingPeriods, setReportingPeriods] = useState<
    PerformanceReportingPeriodDoc[]
  >([]);
  const [templates, setTemplates] = useState<PerformanceImportTemplateDoc[]>([]);

  const [bootLoading, setBootLoading] = useState(true);
  const [yearDataLoading, setYearDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Wizard state (10-Step Workflow)
  const [stage, setStage] = useState<WizardStage>(1);
  const [importMode, setImportMode] = useState<ExcelImportMode>('COMBINED');
  const [separateLevel, setSeparateLevel] =
    useState<IndicatorOrgLevel>('UNIVERSITY');
  const [defaultPeriodId, setDefaultPeriodId] = useState<string>('');

  // File & Worksheet state (Steps 3–4)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [workbookInfo, setWorkbookInfo] = useState<LoadedWorkbookInfo | null>(
    null
  );
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<ParsedExcelRow[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [parsingFile, setParsingFile] = useState(false);

  // Column Mapping & Templates (Step 5)
  const [columnMapping, setColumnMapping] = useState<ColumnMappingRecord>({});
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [newTemplateName, setNewTemplateName] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Preview & Validation (Steps 6–7)
  const [previewOrValidationTab, setPreviewOrValidationTab] = useState<
    'preview' | 'validation'
  >('validation');
  const [validatedRows, setValidatedRows] = useState<ValidatedExcelRow[]>([]);
  const [validationFilter, setValidationFilter] = useState<
    'ALL' | ValidationRowStatus
  >('ALL');
  const [validationSearch, setValidationSearch] = useState('');

  // Confirmation & Commit (Steps 8–10)
  const [includeWarnings, setIncludeWarnings] = useState(true);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitProgress, setCommitProgress] = useState({ processed: 0, total: 0 });
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<CommitExcelImportResult | null>(
    null
  );

  // Initial load of Years, Indicators, Templates
  const loadInitialContext = useCallback(async () => {
    if (!isAdmin) return;
    setBootLoading(true);
    setLoadError(null);
    try {
      const [yearList, indList, tplList] = await Promise.all([
        listAcademicYears(),
        listIndicators(),
        listImportTemplates(),
      ]);
      setYears(yearList);
      setIndicators(indList);
      setTemplates(tplList);

      const defaultOpenYear =
        yearList.find((y) => y.status !== 'Closed') ?? yearList[0];
      if (defaultOpenYear) {
        setSelectedYearId((prev) => prev || defaultOpenYear.academicYearId);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดข้อมูลตั้งต้นสำหรับนำเข้า Excel ได้'
      );
    } finally {
      setBootLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadInitialContext();
  }, [loadInitialContext]);

  // Load Year-Scoped Master Data, Targets, Existing Performance, Periods
  const loadYearScopedData = useCallback(async () => {
    if (!isAdmin || !selectedYearId) return;
    setYearDataLoading(true);
    setLoadError(null);
    try {
      const [facs, curs, targets, perfs, periods] = await Promise.all([
        listScopedFacultyYearRecords({
          role: 'admin',
          allowedFacultyIds: [],
          academicYearId: selectedYearId,
        }),
        listScopedCurriculumYearRecords({
          role: 'admin',
          allowedFacultyIds: [],
          allowedCurriculumIds: [],
          academicYearId: selectedYearId,
        }),
        listScopedIndicatorTargets({
          role: 'admin',
          allowedFacultyIds: [],
          allowedCurriculumIds: [],
          academicYearId: selectedYearId,
        }),
        listScopedPerformanceRecords({
          role: 'admin',
          allowedFacultyIds: [],
          allowedCurriculumIds: [],
          academicYearId: selectedYearId,
        }),
        listReportingPeriods(selectedYearId),
      ]);
      setFacultyRecords(facs);
      setCurriculumRecords(curs);
      setExistingTargets(targets);
      setExistingPerformance(perfs);
      setReportingPeriods(periods);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดข้อมูลปีการศึกษาเพื่อตรวจสอบไฟล์นำเข้าได้'
      );
    } finally {
      setYearDataLoading(false);
    }
  }, [isAdmin, selectedYearId]);

  useEffect(() => {
    void loadYearScopedData();
  }, [loadYearScopedData]);

  const selectedYearDoc = useMemo(
    () => years.find((y) => y.academicYearId === selectedYearId) ?? null,
    [years, selectedYearId]
  );

  const isYearClosed = selectedYearDoc?.status === 'Closed';

  const resetWizard = () => {
    setStage(1);
    setWorkbookInfo(null);
    setSelectedSheet('');
    setHeaders([]);
    setParsedRows([]);
    setFileError(null);
    setColumnMapping({});
    setSelectedTemplateId('');
    setTemplateNotice(null);
    setValidatedRows([]);
    setValidationFilter('ALL');
    setValidationSearch('');
    setCommitProgress({ processed: 0, total: 0 });
    setCommitError(null);
    setCommitResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // ==================== FILE & WORKSHEET HANDLERS (STEPS 3–4) ====================

  const applyWorksheetSelection = useCallback(
    (wbInfo: LoadedWorkbookInfo, sheetName: string) => {
      try {
        const extracted = extractWorksheetRows(wbInfo.workbook, sheetName);
        setSelectedSheet(sheetName);
        setHeaders(extracted.headers);
        setParsedRows(extracted.rows);
        setColumnMapping(autoDetectColumnMapping(extracted.headers));
        setSelectedTemplateId('');
        setFileError(
          extracted.rows.length === 0
            ? `Worksheet "${sheetName}" ไม่มีแถวข้อมูล (พบเฉพาะส่วนหัวหรือชีตว่าง)`
            : null
        );
      } catch (err) {
        setFileError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถอ่านข้อมูลจาก Worksheet ที่เลือกได้'
        );
      }
    },
    []
  );

  const processUploadedFile = async (file: File) => {
    if (isYearClosed) {
      setFileError(CLOSED_YEAR_ERROR_TH);
      return;
    }
    setParsingFile(true);
    setFileError(null);
    try {
      const loaded = await parseExcelWorkbookFile(file);
      setWorkbookInfo(loaded);
      applyWorksheetSelection(loaded, loaded.sheetNames[0]);
    } catch (err) {
      setWorkbookInfo(null);
      setSelectedSheet('');
      setHeaders([]);
      setParsedRows([]);
      setFileError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบรูปแบบไฟล์'
      );
    } finally {
      setParsingFile(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  const handleDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  // ==================== COLUMN MAPPING & TEMPLATES (STEP 5) ====================

  const missingRequiredFields = useMemo(
    () =>
      getMissingRequiredMappingFields(columnMapping, importMode, separateLevel),
    [columnMapping, importMode, separateLevel]
  );

  const unmappedExcelHeaders = useMemo(() => {
    const mappedSet = new Set(Object.values(columnMapping).filter(Boolean));
    return headers.filter((h) => !mappedSet.has(h));
  }, [headers, columnMapping]);

  const handleMappingChange = (fieldKey: SystemImportFieldKey, colName: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev };
      if (!colName) {
        delete next[fieldKey];
      } else {
        next[fieldKey] = colName;
      }
      return next;
    });
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    setTemplateNotice(null);
    const tpl = templates.find((t) => t.templateId === templateId);
    if (!tpl) return;

    // Only apply mapped columns that exist in current worksheet headers
    const headerSet = new Set(headers);
    const nextMapping: ColumnMappingRecord = {};
    let appliedCount = 0;
    for (const [fieldKey, excelCol] of Object.entries(tpl.columnMapping)) {
      if (headerSet.has(excelCol)) {
        nextMapping[fieldKey as SystemImportFieldKey] = excelCol;
        appliedCount += 1;
      }
    }
    setColumnMapping(nextMapping);
    setTemplateNotice({
      type: 'success',
      text: `ใช้ Template "${tpl.templateName}" แล้ว (จับคู่ตรงกับหัวคอลัมน์ในไฟล์ ${appliedCount} คอลัมน์)`,
    });
  };

  const handleSaveTemplate = async () => {
    setTemplateNotice(null);
    if (!newTemplateName.trim()) {
      setTemplateNotice({
        type: 'error',
        text: 'กรุณาระบุชื่อ Mapping Template ก่อนบันทึก',
      });
      return;
    }
    setSavingTemplate(true);
    try {
      const cleanMap: Record<string, string> = {};
      for (const [k, v] of Object.entries(columnMapping)) {
        if (v) cleanMap[k] = v;
      }
      const targetLevel: ImportTargetLevel =
        importMode === 'COMBINED' ? 'ALL' : separateLevel;
      const saved = await saveImportTemplate(currentUser, {
        templateName: newTemplateName.trim(),
        importMode,
        level: targetLevel,
        columnMapping: cleanMap,
        worksheetName: selectedSheet,
      });
      setTemplates((prev) =>
        [...prev, saved].sort((a, b) =>
          a.templateName.localeCompare(b.templateName)
        )
      );
      setSelectedTemplateId(saved.templateId);
      setNewTemplateName('');
      setTemplateNotice({
        type: 'success',
        text: `บันทึก Template "${saved.templateName}" ลง Firestore สำเร็จ`,
      });
    } catch (err) {
      setTemplateNotice({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'ไม่สามารถบันทึก Mapping Template ได้',
      });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    const tpl = templates.find((t) => t.templateId === templateId);
    if (!tpl) return;
    setTemplateNotice(null);
    try {
      await deleteImportTemplate(templateId);
      setTemplates((prev) => prev.filter((t) => t.templateId !== templateId));
      if (selectedTemplateId === templateId) {
        setSelectedTemplateId('');
      }
      setTemplateNotice({
        type: 'success',
        text: `ลบ Template "${tpl.templateName}" เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setTemplateNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถลบ Template ได้',
      });
    }
  };

  // ==================== VALIDATION RUNNER (STEPS 6–7) ====================

  const runPreviewAndValidation = () => {
    if (!selectedYearDoc) return;
    const results = validateMappedExcelRows({
      rows: parsedRows,
      mapping: columnMapping,
      mode: importMode,
      separateLevel,
      selectedYearDoc,
      indicators,
      facultyRecords,
      curriculumRecords,
      existingTargets,
      existingPerformanceRecords: existingPerformance,
      reportingPeriods,
      defaultReportingPeriodId: defaultPeriodId || null,
    });
    setValidatedRows(results);
    setValidationFilter('ALL');
    setValidationSearch('');
    setPreviewOrValidationTab('validation');
    setStage(4);
  };

  const validationStats = useMemo(() => {
    const total = validatedRows.length;
    const valid = validatedRows.filter((r) => r.validationStatus === 'Valid').length;
    const warning = validatedRows.filter(
      (r) => r.validationStatus === 'Warning'
    ).length;
    const invalid = validatedRows.filter(
      (r) => r.validationStatus === 'Invalid'
    ).length;
    return { total, valid, warning, invalid };
  }, [validatedRows]);

  const filteredValidationRows = useMemo(() => {
    const q = validationSearch.trim().toLowerCase();
    return validatedRows.filter((r) => {
      if (validationFilter !== 'ALL' && r.validationStatus !== validationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.rowNumber).includes(q) ||
        r.indicatorCode.toLowerCase().includes(q) ||
        r.indicatorName.toLowerCase().includes(q) ||
        r.facultyLabel.toLowerCase().includes(q) ||
        r.curriculumLabel.toLowerCase().includes(q) ||
        r.errors.some((e) => e.toLowerCase().includes(q)) ||
        r.warnings.some((w) => w.toLowerCase().includes(q))
      );
    });
  }, [validatedRows, validationFilter, validationSearch]);

  const eligibleToCommitCount = useMemo(
    () =>
      validationStats.valid + (includeWarnings ? validationStats.warning : 0),
    [validationStats, includeWarnings]
  );

  // ==================== COMMIT IMPORT (STEPS 9–10) ====================

  const handleConfirmAndCommitImport = async () => {
    if (!selectedYearDoc || !workbookInfo || isYearClosed) return;
    setStage(6);
    setIsCommitting(true);
    setCommitError(null);
    setCommitResult(null);
    setCommitProgress({ processed: 0, total: validatedRows.length });

    try {
      const targetLevel: ImportTargetLevel =
        importMode === 'COMBINED' ? 'ALL' : separateLevel;
      const result = await commitValidatedExcelImport({
        actor: currentUser,
        academicYearDoc: selectedYearDoc,
        importMode,
        targetLevel,
        fileName: workbookInfo.fileName,
        worksheetName: selectedSheet,
        validatedRows,
        includeWarnings,
        onProgress: (processed, total) => {
          setCommitProgress({ processed, total });
        },
      });
      setCommitResult(result);
      setLastCompletedBatchId(result.batchId);
      setHistoryRefreshCount((c) => c + 1);
      // Reload existing performance records so subsequent imports catch new duplicates
      await loadYearScopedData();
    } catch (err) {
      setCommitError(
        err instanceof MasterDataValidationError || err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างการนำเข้าข้อมูลลง Firestore'
      );
    } finally {
      setIsCommitting(false);
    }
  };

  // ==================== RBAC GUARD ====================

  if (!isAdmin) {
    return (
      <section
        role="alert"
        className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-7 shadow-sm"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
            <ShieldAlert aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-rose-700">
              Access Denied · Admin Only
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              ไม่มีสิทธิ์เข้าถึงศูนย์นำเข้าข้อมูล Excel
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ฟังก์ชัน Excel Data Import Center สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin)
              เท่านั้น ผู้บริหารสามารถตรวจสอบข้อมูลผลการดำเนินงานแบบอ่านอย่างเดียวได้ที่เมนู{' '}
              <span className="font-semibold text-slate-800">
                Performance Recording
              </span>
            </p>
          </div>
        </div>
      </section>
    );
  }

  // ==================== RENDER ====================

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation (Import Wizard vs Import History) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('wizard')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'wizard'
                ? 'bg-white text-blue-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
            <span>นำเข้าไฟล์ Excel (10 ขั้นตอน)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'history'
                ? 'bg-white text-blue-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History aria-hidden="true" className="h-4 w-4" />
            <span>ประวัติการนำเข้า (Import History)</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck aria-hidden="true" className="h-4 w-4 text-teal-700" />
          <span>
            ไม่เขียนทับข้อมูลซ้ำอัตโนมัติ · ตรวจสอบก่อนบันทึก 100%
          </span>
        </div>
      </div>

      {activeSubTab === 'history' ? (
        <ImportHistoryPanel
          refreshTrigger={historyRefreshCount}
          highlightBatchId={lastCompletedBatchId}
        />
      ) : (
        <div className="space-y-5">
          {/* 10-Step Progress Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
              {TEN_STEP_LABELS.map((item) => {
                const isDone =
                  stage > item.stage ||
                  (stage === 6 && !isCommitting && Boolean(commitResult));
                const isCurrent =
                  stage === item.stage &&
                  !(stage === 6 && !isCommitting && Boolean(commitResult) && item.step === 9);
                return (
                  <div
                    key={item.step}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : isCurrent
                          ? 'border-blue-300 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                      />
                    ) : (
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums ${
                          isCurrent
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {item.step}
                      </span>
                    )}
                    <span className="truncate">{item.label.replace(/^\d+\.\s*/, '')}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {bootLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
              <Loader2
                aria-hidden="true"
                className="h-5 w-5 animate-spin text-blue-700"
              />
              <span>กำลังโหลดข้อมูล Master Data และตัวชี้วัดจาก Firestore...</span>
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="flex items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{loadError}</p>
              </div>
              <button
                type="button"
                onClick={() => void loadInitialContext()}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ลองใหม่</span>
              </button>
            </div>
          ) : (
            <>
              {/* Closed Year Global Banner */}
              {selectedYearDoc && (
                <ClosedYearPerformanceBanner yearDoc={selectedYearDoc} />
              )}

              {/* ==================== STAGE 1: STEPS 1 & 2 ==================== */}
              {stage === 1 && (
                <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      ขั้นตอนที่ 1–2: เลือกปีการศึกษาและรูปแบบการนำเข้าไฟล์ Excel
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      เลือกปีการศึกษาที่เปิดรับข้อมูลและรูปแบบไฟล์ (Combined หรือ Separate) พร้อมดาวน์โหลดไฟล์ตัวอย่างที่มีรหัส Master Data และรหัสตัวชี้วัดจริงจากระบบ
                    </p>
                  </div>

                  {/* Step 1: Select Academic Year */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <label
                      htmlFor="import-academic-year"
                      className="block text-xs font-bold text-slate-800"
                    >
                      ขั้นตอนที่ 1 · เลือกปีการศึกษา (พ.ศ.) *
                    </label>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <select
                        id="import-academic-year"
                        value={selectedYearId}
                        onChange={(e) => {
                          setSelectedYearId(e.target.value);
                          setDefaultPeriodId('');
                        }}
                        className="h-10 min-w-[240px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      >
                        {years.map((y) => (
                          <option key={y.academicYearId} value={y.academicYearId}>
                            ปีการศึกษา พ.ศ. {y.academicYearId} ({y.status})
                          </option>
                        ))}
                      </select>

                      {selectedYearDoc && (
                        <AcademicYearStatusBadge status={selectedYearDoc.status} />
                      )}

                      {yearDataLoading && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                          <span>กำลังซิงก์ข้อมูลคณะ/หลักสูตร/เป้าหมาย...</span>
                        </span>
                      )}
                    </div>

                    {selectedYearDoc && !yearDataLoading && (
                      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600">
                        <span>
                          ตัวชี้วัดใช้งาน:{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {indicators.filter((i) => i.status === 'active').length}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          คณะเปิดใช้งาน:{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {facultyRecords.filter((f) => f.isActive).length}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          หลักสูตรเปิดใช้งาน:{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {curriculumRecords.filter((c) => c.isActive).length}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          เป้าหมายปีนี้:{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {existingTargets.filter((t) => t.status === 'active').length}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          ผลการดำเนินงานที่บันทึกแล้ว:{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {existingPerformance.length}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Select Import Mode */}
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-slate-800">
                      ขั้นตอนที่ 2 · เลือกรูปแบบการนำเข้า (Import Mode) *
                    </p>
                    <div className="grid gap-4 md:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setImportMode('COMBINED')}
                        className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                          importMode === 'COMBINED'
                            ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-100'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            importMode === 'COMBINED'
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Layers aria-hidden="true" className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Combined Excel (ไฟล์เดียวรวมหลายระดับ)
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            นำเข้าข้อมูลระดับมหาวิทยาลัย คณะ และหลักสูตรพร้อมกันในไฟล์เดียว โดยระบุคอลัมน์{' '}
                            <span className="font-mono text-[11px] font-semibold">
                              ระดับ (Level)
                            </span>{' '}
                            ในแต่ละแถว
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setImportMode('SEPARATE')}
                        className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                          importMode === 'SEPARATE'
                            ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-100'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            importMode === 'SEPARATE'
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <FileSpreadsheet aria-hidden="true" className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Separate Excel (แยกไฟล์เฉพาะระดับ)
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            นำเข้าไฟล์ที่จัดทำแยกเฉพาะระดับ (University, Faculty หรือ Curriculum) ไม่จำเป็นต้องมีคอลัมน์ระดับในไฟล์
                          </p>
                        </div>
                      </button>
                    </div>

                    {importMode === 'SEPARATE' && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                        <p className="text-xs font-bold text-blue-900">
                          เลือกระดับองค์กรของไฟล์ Separate Excel *
                        </p>
                        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                          {(
                            [
                              {
                                id: 'UNIVERSITY' as IndicatorOrgLevel,
                                label: 'ระดับมหาวิทยาลัย (University)',
                                Icon: GraduationCap,
                              },
                              {
                                id: 'FACULTY' as IndicatorOrgLevel,
                                label: 'ระดับคณะ (Faculty)',
                                Icon: Building2,
                              },
                              {
                                id: 'CURRICULUM' as IndicatorOrgLevel,
                                label: 'ระดับหลักสูตร (Curriculum)',
                                Icon: BookOpen,
                              },
                            ] as const
                          ).map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setSeparateLevel(id)}
                              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                                separateLevel === id
                                  ? 'border-blue-600 bg-white text-blue-900 shadow-sm'
                                  : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white'
                              }`}
                            >
                              <Icon
                                aria-hidden="true"
                                className={`h-4 w-4 ${
                                  separateLevel === id
                                    ? 'text-blue-700'
                                    : 'text-slate-400'
                                }`}
                              />
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Optional Default Reporting Period */}
                  {reportingPeriods.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <label
                        htmlFor="import-default-period"
                        className="block text-xs font-bold text-slate-800"
                      >
                        ช่วงเวลารายงานเริ่มต้น (Reporting Period — ไม่บังคับ)
                      </label>
                      <select
                        id="import-default-period"
                        value={defaultPeriodId}
                        onChange={(e) => setDefaultPeriodId(e.target.value)}
                        className="mt-2 h-9 min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
                      >
                        <option value="">
                          รายปีการศึกษา (Annual — ค่าเริ่มต้น)
                        </option>
                        {reportingPeriods
                          .filter((p) => p.isActive)
                          .map((p) => (
                            <option key={p.periodId} value={p.periodId}>
                              {p.labelTh} ({REPORTING_PERIOD_TYPE_LABELS_TH[p.periodType]})
                            </option>
                          ))}
                      </select>
                      <p className="mt-1 text-[11px] text-slate-500">
                        หากไฟล์ Excel มีคอลัมน์ช่วงเวลารายงาน ระบบจะใช้ค่าจากไฟล์ก่อน และใช้ค่านี้เมื่อแถวไม่ได้ระบุ
                      </p>
                    </div>
                  )}

                  {/* Sample Template Download + Next Action */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      disabled={!selectedYearDoc || yearDataLoading}
                      onClick={() => {
                        if (!selectedYearDoc) return;
                        downloadSampleExcelTemplate({
                          mode: importMode,
                          separateLevel,
                          academicYearId: selectedYearDoc.academicYearId,
                          indicators,
                          facultyRecords,
                          curriculumRecords,
                        });
                      }}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100 disabled:opacity-50"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" />
                      <span>
                        ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx) ตามโหมดที่เลือก
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !selectedYearDoc || isYearClosed || yearDataLoading
                      }
                      onClick={() => setStage(2)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {isYearClosed ? (
                        <>
                          <Lock aria-hidden="true" className="h-4 w-4" />
                          <span>ปีการศึกษาปิดแล้ว (ไม่อนุญาตให้นำเข้า)</span>
                        </>
                      ) : (
                        <>
                          <span>ถัดไป: อัปโหลดไฟล์ Excel</span>
                          <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </section>
              )}

              {/* ==================== STAGE 2: STEPS 3 & 4 ==================== */}
              {stage === 2 && (
                <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        ขั้นตอนที่ 3–4: อัปโหลดไฟล์ Excel (.xlsx / .xls) และเลือก Worksheet
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        ปีการศึกษา พ.ศ. {selectedYearId} · โหมด{' '}
                        {importMode === 'COMBINED'
                          ? 'Combined Excel (ทุกระดับ)'
                          : `Separate Excel (${ORG_LEVEL_LABELS_TH[separateLevel]})`}
                      </p>
                    </div>
                  </div>

                  {/* Step 3: Drag & Drop Upload Box */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDropFile}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                      isDragging
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-slate-300 bg-slate-50/70 hover:border-blue-400'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleFileInputChange}
                      className="hidden"
                      id="excel-file-upload"
                    />
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                      {parsingFile ? (
                        <Loader2 className="h-6 w-6 animate-spin" />
                      ) : (
                        <FileUp className="h-6 w-6" />
                      )}
                    </div>
                    <p className="mt-3 text-sm font-bold text-slate-900">
                      ลากไฟล์ Excel มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      รองรับนามสกุล .xlsx และ .xls (อ่านและประมวลผลในเบราว์เซอร์ ยังไม่เขียนลงฐานข้อมูลจนกว่าจะยืนยันในขั้นตอนที่ 8)
                    </p>
                    <label
                      htmlFor="excel-file-upload"
                      className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                    >
                      <Upload aria-hidden="true" className="h-4 w-4" />
                      <span>
                        {workbookInfo ? 'เปลี่ยนไฟล์ Excel' : 'เลือกไฟล์ Excel'}
                      </span>
                    </label>
                  </div>

                  {fileError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
                    >
                      <AlertCircle
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0"
                      />
                      <p>{fileError}</p>
                    </div>
                  )}

                  {/* Step 4: Select Worksheet */}
                  {workbookInfo && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            ขั้นตอนที่ 4 · เลือก Worksheet ที่ต้องการนำเข้า
                          </p>
                          <p className="text-[11px] text-slate-500">
                            ไฟล์: <strong>{workbookInfo.fileName}</strong> · พบทั้งหมด{' '}
                            {workbookInfo.sheetNames.length} Worksheet
                          </p>
                        </div>
                        <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 tabular-nums">
                          พบ {headers.length} คอลัมน์ · {parsedRows.length} แถวข้อมูล
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {workbookInfo.sheetNames.map((sheetName) => {
                          const active = sheetName === selectedSheet;
                          return (
                            <button
                              key={sheetName}
                              type="button"
                              onClick={() =>
                                applyWorksheetSelection(workbookInfo, sheetName)
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                                active
                                  ? 'border-blue-600 bg-blue-700 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Table2 aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{sheetName}</span>
                            </button>
                          );
                        })}
                      </div>

                      {headers.length > 0 && (
                        <div className="pt-2">
                          <p className="text-[11px] font-semibold text-slate-600">
                            หัวคอลัมน์ที่ตรวจพบใน Worksheet "{selectedSheet}":
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {headers.map((h) => (
                              <span
                                key={h}
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                              >
                                {h}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Navigation */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      onClick={() => setStage(1)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>ย้อนกลับ</span>
                    </button>
                    <button
                      type="button"
                      disabled={!workbookInfo || parsedRows.length === 0 || isYearClosed}
                      onClick={() => setStage(3)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      <span>ถัดไป: จับคู่คอลัมน์ (Column Mapping)</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              )}

              {/* ==================== STAGE 3: STEP 5 (COLUMN MAPPING) ==================== */}
              {stage === 3 && (
                <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        ขั้นตอนที่ 5: จับคู่คอลัมน์ (Column Mapping &amp; Reusable Templates)
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        ระบบจับคู่หัวคอลัมน์ภาษาไทย/อังกฤษให้อัตโนมัติ ท่านสามารถปรับแก้ เลือกใช้ Template ที่บันทึกไว้ หรือบันทึกการจับคู่นี้เก็บไว้ใช้ครั้งถัดไปได้
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setColumnMapping(autoDetectColumnMapping(headers))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>ตรวจจับอัตโนมัติใหม่</span>
                    </button>
                  </div>

                  {/* Reusable Mapping Templates Bar */}
                  <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-2">
                    <div>
                      <label
                        htmlFor="load-mapping-template"
                        className="block text-xs font-bold text-slate-800"
                      >
                        โหลด Mapping Template ที่บันทึกไว้
                      </label>
                      <div className="mt-1.5 flex items-center gap-2">
                        <select
                          id="load-mapping-template"
                          value={selectedTemplateId}
                          onChange={(e) => handleApplyTemplate(e.target.value)}
                          className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                        >
                          <option value="">
                            -- เลือก Template ({templates.length} รายการ) --
                          </option>
                          {templates.map((tpl) => (
                            <option key={tpl.templateId} value={tpl.templateId}>
                              {tpl.templateName} ({tpl.importMode} / {tpl.level})
                            </option>
                          ))}
                        </select>
                        {selectedTemplateId && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleDeleteTemplate(selectedTemplateId)
                            }
                            title="ลบ Template ที่เลือก"
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>ลบ</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="save-mapping-template"
                        className="block text-xs font-bold text-slate-800"
                      >
                        บันทึกการจับคู่ปัจจุบันเป็น Template ใหม่
                      </label>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          id="save-mapping-template"
                          type="text"
                          value={newTemplateName}
                          onChange={(e) => setNewTemplateName(e.target.value)}
                          placeholder="เช่น Template ระดับหลักสูตร QA ประจำปี"
                          className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveTemplate()}
                          disabled={savingTemplate}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap"
                        >
                          {savingTemplate ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <BookmarkPlus className="h-3.5 w-3.5" />
                          )}
                          <span>บันทึก Template</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {templateNotice && (
                    <div
                      className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                        templateNotice.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                      }`}
                    >
                      {templateNotice.text}
                    </div>
                  )}

                  {/* Missing Required Fields Warning */}
                  {missingRequiredFields.length > 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
                    >
                      <AlertTriangle
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      />
                      <div>
                        <p className="font-bold">
                          ยังไม่ได้จับคู่คอลัมน์ที่จำเป็น (Required Fields)
                        </p>
                        <p className="mt-0.5">
                          กรุณาเลือกคอลัมน์สำหรับ:{' '}
                          {missingRequiredFields.map((f) => f.labelTh).join(', ')}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Column Mapping Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">ฟิลด์ระบบ (System Field)</th>
                          <th className="px-4 py-3">ความจำเป็น</th>
                          <th className="px-4 py-3">คอลัมน์ในไฟล์ Excel</th>
                          <th className="px-4 py-3">ตัวอย่างค่าจากแถวแรก</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {SYSTEM_IMPORT_FIELDS.map((field) => {
                          const isRequired =
                            importMode === 'COMBINED'
                              ? field.requiredInCombined
                              : field.requiredInSeparate(separateLevel);
                          const mappedCol = columnMapping[field.key] ?? '';
                          const sampleVal =
                            mappedCol && parsedRows[0]
                              ? parsedRows[0].raw[mappedCol] || '(ว่าง)'
                              : '—';

                          return (
                            <tr key={field.key} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900">
                                  {field.labelTh}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {field.labelEn}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                {isRequired ? (
                                  <span className="inline-flex rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                    จำเป็น (Required)
                                  </span>
                                ) : (
                                  <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                    ไม่บังคับ (Optional)
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <select
                                  aria-label={`จับคู่คอลัมน์สำหรับ ${field.labelTh}`}
                                  value={mappedCol}
                                  onChange={(e) =>
                                    handleMappingChange(field.key, e.target.value)
                                  }
                                  className={`h-9 w-full min-w-[220px] rounded-lg border px-2.5 text-xs ${
                                    isRequired && !mappedCol
                                      ? 'border-amber-400 bg-amber-50/50 text-amber-900'
                                      : 'border-slate-300 bg-white text-slate-800'
                                  }`}
                                >
                                  <option value="">-- ไม่จับคู่ (Unmapped) --</option>
                                  {headers.map((h) => (
                                    <option key={h} value={h}>
                                      {h}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                                {sampleVal}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Unmapped Excel Columns */}
                  {unmappedExcelHeaders.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        คอลัมน์ในไฟล์ Excel ที่ไม่ได้จับคู่ (จะถูกเก็บไว้ใน rawData สำหรับตรวจสอบย้อนหลัง):{' '}
                      </span>
                      <span className="font-mono text-[11px]">
                        {unmappedExcelHeaders.join(', ')}
                      </span>
                    </div>
                  )}

                  {/* Footer Navigation */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      onClick={() => setStage(2)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>ย้อนกลับ</span>
                    </button>
                    <button
                      type="button"
                      disabled={missingRequiredFields.length > 0 || isYearClosed}
                      onClick={runPreviewAndValidation}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      <span>ถัดไป: ดูตัวอย่างและตรวจสอบความถูกต้อง</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              )}

              {/* ==================== STAGE 4: STEPS 6 & 7 (PREVIEW & VALIDATION) ==================== */}
              {stage === 4 && (
                <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        ขั้นตอนที่ 6–7: ตัวอย่างข้อมูล (Data Preview) และผลการตรวจสอบความถูกต้อง (Data Validation)
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        ตรวจสอบปีการศึกษา ระดับองค์กร รหัสคณะ/หลักสูตร (Module 3) รหัสตัวชี้วัดและ Data Type (Module 4) รายการซ้ำ และเปรียบเทียบ Same-Scope Target
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadValidationErrorReport(validatedRows, selectedYearId)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" />
                      <span>ดาวน์โหลดรายงานผลการตรวจสอบ (.xlsx)</span>
                    </button>
                  </div>

                  {/* Validation Summary KPIs */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        แถวข้อมูลทั้งหมด (Total)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                        {validationStats.total}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <p className="text-xs font-medium text-emerald-800">
                        ผ่านทั้งหมด (Valid)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                        {validationStats.valid}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                      <p className="text-xs font-medium text-amber-900">
                        มีคำเตือน (Warning)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
                        {validationStats.warning}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                      <p className="text-xs font-medium text-rose-800">
                        ไม่ผ่าน/ซ้ำ (Invalid)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                        {validationStats.invalid}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Step 6 Preview vs Step 7 Validation */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setPreviewOrValidationTab('validation')}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          previewOrValidationTab === 'validation'
                            ? 'bg-white text-blue-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ขั้นตอนที่ 7 · ผลการตรวจสอบ (Validation Results)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewOrValidationTab('preview')}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          previewOrValidationTab === 'preview'
                            ? 'bg-white text-blue-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ขั้นตอนที่ 6 · ตัวอย่างข้อมูลดิบที่จับคู่แล้ว (Data Preview)
                      </button>
                    </div>

                    {previewOrValidationTab === 'validation' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                          {(
                            [
                              { id: 'ALL', label: `ทั้งหมด (${validationStats.total})` },
                              { id: 'Valid', label: `Valid (${validationStats.valid})` },
                              {
                                id: 'Warning',
                                label: `Warning (${validationStats.warning})`,
                              },
                              {
                                id: 'Invalid',
                                label: `Invalid (${validationStats.invalid})`,
                              },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setValidationFilter(tab.id)}
                              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                                validationFilter === tab.id
                                  ? 'bg-blue-700 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <div className="relative">
                          <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="text"
                            value={validationSearch}
                            onChange={(e) => setValidationSearch(e.target.value)}
                            placeholder="ค้นหาแถว, รหัสตัวชี้วัด..."
                            className="h-8 w-48 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 6: Mapped Data Preview Table */}
                  {previewOrValidationTab === 'preview' ? (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-2.5">แถวที่</th>
                            <th className="px-3 py-2.5">ปีการศึกษา</th>
                            <th className="px-3 py-2.5">ระดับ</th>
                            <th className="px-3 py-2.5">รหัสคณะ</th>
                            <th className="px-3 py-2.5">รหัสหลักสูตร</th>
                            <th className="px-3 py-2.5">รหัสตัวชี้วัด</th>
                            <th className="px-3 py-2.5">ค่าจริง (Actual)</th>
                            <th className="px-3 py-2.5">หน่วยนับ</th>
                            <th className="px-3 py-2.5">รายละเอียด / หมายเหตุ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {validatedRows.slice(0, 100).map((row) => (
                            <tr key={row.rowNumber} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 font-mono font-semibold text-slate-700 tabular-nums">
                                #{row.rowNumber}
                              </td>
                              <td className="px-3 py-2 tabular-nums">
                                {row.mappedData.academicYear || '—'}
                              </td>
                              <td className="px-3 py-2">
                                {row.mappedData.level || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px]">
                                {row.mappedData.facultyCode || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px]">
                                {row.mappedData.curriculumCode || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono font-semibold text-blue-800">
                                {row.mappedData.indicatorCode || '—'}
                              </td>
                              <td className="px-3 py-2 font-semibold tabular-nums">
                                {row.mappedData.actualValue || '—'}
                              </td>
                              <td className="px-3 py-2">
                                {row.mappedData.unit || '—'}
                              </td>
                              <td className="max-w-[220px] truncate px-3 py-2 text-slate-500">
                                {[row.mappedData.details, row.mappedData.note]
                                  .filter(Boolean)
                                  .join(' · ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {validatedRows.length > 100 && (
                        <p className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
                          แสดงตัวอย่าง 100 แถวแรกจากทั้งหมด {validatedRows.length} แถว
                        </p>
                      )}
                    </div>
                  ) : (
                    /* Step 7: Validation Results Table */
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-2.5">แถว</th>
                            <th className="px-3 py-2.5">สถานะ</th>
                            <th className="px-3 py-2.5">ระดับ / หน่วยงาน</th>
                            <th className="px-3 py-2.5">ตัวชี้วัด</th>
                            <th className="px-3 py-2.5">ค่าจริง (Actual)</th>
                            <th className="px-3 py-2.5">Same-Scope Target</th>
                            <th className="px-3 py-2.5">ประเมินเบื้องต้น</th>
                            <th className="px-3 py-2.5">ข้อผิดพลาด / คำเตือน</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {filteredValidationRows.map((row) => (
                            <tr
                              key={row.rowNumber}
                              className={`align-top ${
                                row.validationStatus === 'Invalid'
                                  ? 'bg-rose-50/30'
                                  : row.validationStatus === 'Warning'
                                    ? 'bg-amber-50/25'
                                    : ''
                              }`}
                            >
                              <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 tabular-nums">
                                #{row.rowNumber}
                              </td>
                              <td className="px-3 py-2.5">
                                {row.validationStatus === 'Valid' ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                    <span>Valid</span>
                                  </span>
                                ) : row.validationStatus === 'Warning' ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
                                    <AlertTriangle className="h-3 w-3 text-amber-600" />
                                    <span>Warning</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap">
                                    <XCircle className="h-3 w-3 text-rose-600" />
                                    <span>Invalid</span>
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <p className="font-semibold text-slate-800">
                                  {row.level
                                    ? ORG_LEVEL_LABELS_TH[row.level]
                                    : row.mappedData.level || '—'}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {row.level === 'CURRICULUM'
                                    ? `${row.facultyLabel} / ${row.curriculumLabel}`
                                    : row.facultyLabel}
                                </p>
                              </td>
                              <td className="px-3 py-2.5">
                                <p className="font-mono font-semibold text-blue-800">
                                  {row.indicatorCode || '—'}
                                </p>
                                <p className="max-w-[200px] truncate text-[11px] text-slate-600">
                                  {row.indicatorName}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                {row.parsedActualValue !== null
                                  ? `${String(row.parsedActualValue)} ${row.unitName}`
                                  : row.mappedData.actualValue || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-[11px] text-slate-700">
                                {row.targetValueDisplay}
                              </td>
                              <td className="px-3 py-2.5">
                                <EvaluationStatusBadge
                                  status={row.evaluationStatus}
                                />
                              </td>
                              <td className="min-w-[220px] px-3 py-2.5">
                                {row.errors.length === 0 &&
                                row.warnings.length === 0 ? (
                                  <span className="text-[11px] text-emerald-700">
                                    พร้อมนำเข้า
                                  </span>
                                ) : (
                                  <div className="space-y-1">
                                    {row.errors.map((err, i) => (
                                      <p
                                        key={`e-${i}`}
                                        className="text-[11px] font-medium text-rose-700"
                                      >
                                        • {err}
                                      </p>
                                    ))}
                                    {row.warnings.map((w, i) => (
                                      <p
                                        key={`w-${i}`}
                                        className="text-[11px] text-amber-800"
                                      >
                                        • {w}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Footer Navigation */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      onClick={() => setStage(3)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>ย้อนกลับไปแก้ไข Column Mapping</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        isYearClosed ||
                        (validationStats.valid === 0 &&
                          validationStats.warning === 0)
                      }
                      onClick={() => setStage(5)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      <span>ถัดไป: ยืนยันก่อนนำเข้าข้อมูล (Step 8)</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              )}

              {/* ==================== STAGE 5: STEP 8 (IMPORT CONFIRMATION) ==================== */}
              {stage === 5 && selectedYearDoc && workbookInfo && (
                <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      ขั้นตอนที่ 8: ยืนยันการนำเข้าข้อมูลลงฐานข้อมูล (Import Confirmation)
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      กรุณาตรวจสอบสรุปจำนวนรายการด้านล่างก่อนกดปุ่มยืนยัน ระบบยังไม่บันทึกข้อมูลลง Firestore จนกว่าท่านจะยืนยัน
                    </p>
                  </div>

                  {/* Safeguard Notice */}
                  <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900">
                    <ShieldCheck
                      aria-hidden="true"
                      className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"
                    />
                    <div className="space-y-1">
                      <p className="font-bold">
                        ข้อมูลยังไม่ถูกบันทึกลงฐานข้อมูลจนกว่าท่านจะกดปุ่มยืนยันการนำเข้า
                      </p>
                      <ul className="list-disc space-y-0.5 pl-4 text-blue-800">
                        <li>
                          รายการที่นำเข้าสำเร็จจะถูกสร้างด้วยสถานะเริ่มต้น{' '}
                          <strong>Draft</strong> พร้อมระบุแหล่งที่มา{' '}
                          <strong>EXCEL_IMPORT</strong> และผูก Batch ID
                        </li>
                        <li>
                          แถวที่มีสถานะ <strong>Invalid</strong> หรือพบข้อมูลซ้ำในฐานข้อมูลจะถูก{' '}
                          <strong>ข้าม (SKIPPED)</strong> โดยไม่เขียนทับข้อมูลเดิม
                        </li>
                        <li>
                          ระบบจะบันทึกประวัติทั้ง Batch และรายละเอียดทุกแถวลงใน{' '}
                          <span className="font-mono">
                            performance_import_batches
                          </span>{' '}
                          และ{' '}
                          <span className="font-mono">performance_import_rows</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Metadata Summary Grid */}
                  <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-slate-500">ปีการศึกษา</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                        พ.ศ. {selectedYearDoc.academicYearId}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">รูปแบบการนำเข้า</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {importMode === 'COMBINED'
                          ? 'Combined Excel'
                          : `Separate · ${ORG_LEVEL_LABELS_TH[separateLevel]}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">ไฟล์และ Worksheet</p>
                      <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                        {workbookInfo.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Sheet: {selectedSheet}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">จำนวนที่จะนำเข้าจริง</p>
                      <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
                        {eligibleToCommitCount} / {validationStats.total} แถว
                      </p>
                    </div>
                  </div>

                  {/* Include Warnings Option */}
                  {validationStats.warning > 0 && (
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
                      <input
                        type="checkbox"
                        checked={includeWarnings}
                        onChange={(e) => setIncludeWarnings(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-amber-400 text-blue-700 focus:ring-blue-500"
                      />
                      <div>
                        <p className="font-bold text-amber-950">
                          รวมแถวที่มีคำเตือน (Warning จำนวน {validationStats.warning}{' '}
                          แถว) ในการนำเข้าครั้งนี้
                        </p>
                        <p className="mt-0.5 text-amber-800">
                          คำเตือนส่วนใหญ่เกิดจากรายการที่ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set) ใน Module 4 ซึ่งสามารถบันทึก Actual ไว้ก่อนได้และแสดงสถานะเป็น "ยังไม่ได้กำหนดค่าเป้าหมาย"
                        </p>
                      </div>
                    </label>
                  )}

                  {/* Breakdown Counts */}
                  <div className="grid grid-cols-3 gap-3 text-center text-xs">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                      <p className="text-emerald-800">จะนำเข้า (Valid/Warning)</p>
                      <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                        {eligibleToCommitCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-slate-600">จะข้าม (Invalid/ไม่รวม Warning)</p>
                      <p className="mt-1 text-xl font-bold text-slate-700 tabular-nums">
                        {validationStats.total - eligibleToCommitCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                      <p className="text-blue-800">สถานะรายการใหม่</p>
                      <p className="mt-1 text-xl font-bold text-blue-800">Draft</p>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      onClick={() => setStage(4)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>ย้อนกลับไปตรวจสอบผล</span>
                    </button>

                    <button
                      type="button"
                      disabled={eligibleToCommitCount === 0 || isYearClosed}
                      onClick={() => void handleConfirmAndCommitImport()}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      <Save aria-hidden="true" className="h-4 w-4" />
                      <span>
                        ยืนยันและเริ่มนำเข้าข้อมูล {eligibleToCommitCount} รายการ
                      </span>
                    </button>
                  </div>
                </section>
              )}

              {/* ==================== STAGE 6: STEPS 9 & 10 (PROGRESS & SUMMARY) ==================== */}
              {stage === 6 && (
                <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  {isCommitting ? (
                    <div className="py-10 text-center">
                      <Loader2
                        aria-hidden="true"
                        className="mx-auto h-10 w-10 animate-spin text-blue-700"
                      />
                      <h2 className="mt-4 text-base font-bold text-slate-900">
                        ขั้นตอนที่ 9: กำลังนำเข้าข้อมูลลงฐานข้อมูล Firestore...
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        กรุณาอย่าปิดหน้าต่างนี้จนกว่ากระบวนการนำเข้าจะเสร็จสมบูรณ์
                      </p>

                      <div className="mx-auto mt-6 max-w-md">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 tabular-nums">
                          <span>
                            ประมวลผลแล้ว {commitProgress.processed} /{' '}
                            {commitProgress.total} แถว
                          </span>
                          <span>
                            {commitProgress.total > 0
                              ? Math.round(
                                  (commitProgress.processed / commitProgress.total) *
                                    100
                                )
                              : 0}
                            %
                          </span>
                        </div>
                        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-blue-700 transition-all duration-200"
                            style={{
                              width: `${
                                commitProgress.total > 0
                                  ? Math.round(
                                      (commitProgress.processed /
                                        commitProgress.total) *
                                        100
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : commitError ? (
                    <div className="space-y-4">
                      <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
                      >
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                          <p className="font-bold">การนำเข้าข้อมูลล้มเหลว</p>
                          <p className="mt-1 text-xs">{commitError}</p>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setStage(5)}
                          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          ย้อนกลับไปหน้ายืนยัน
                        </button>
                      </div>
                    </div>
                  ) : commitResult ? (
                    <div className="space-y-5">
                      {/* Step 10 Summary Header */}
                      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
                        <div className="flex items-start gap-3">
                          <CheckCircle2
                            aria-hidden="true"
                            className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
                          />
                          <div>
                            <h2 className="text-base font-bold text-slate-900">
                              ขั้นตอนที่ 10: สรุปผลการนำเข้าข้อมูล (Import Summary)
                            </h2>
                            <p className="mt-1 text-xs text-slate-600">
                              Batch ID:{' '}
                              <span className="font-mono font-bold text-blue-800">
                                {commitResult.batchId}
                              </span>{' '}
                              · สถานะ Batch:{' '}
                              <strong>{commitResult.importStatus}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveSubTab('history')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                          >
                            <History className="h-4 w-4" />
                            <span>ดูในประวัติการนำเข้า</span>
                          </button>
                          <button
                            type="button"
                            onClick={resetWizard}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                            <span>นำเข้าไฟล์ใหม่</span>
                          </button>
                        </div>
                      </div>

                      {/* Summary KPI Cards */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-xs text-slate-500">แถวทั้งหมด</p>
                          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                            {commitResult.totalRows}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                          <p className="text-xs text-emerald-800">นำเข้าสำเร็จ</p>
                          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                            {commitResult.importedRows}
                          </p>
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                          <p className="text-xs text-amber-900">ข้าม (Skipped)</p>
                          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
                            {commitResult.skippedRows}
                          </p>
                        </div>
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                          <p className="text-xs text-rose-800">ผิดพลาดขณะบันทึก</p>
                          <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                            {commitResult.failedRows}
                          </p>
                        </div>
                      </div>

                      {/* Row-by-Row Commit Results */}
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                          <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                            <tr>
                              <th className="px-4 py-2.5">แถวที่</th>
                              <th className="px-4 py-2.5">รหัสตัวชี้วัด</th>
                              <th className="px-4 py-2.5">สถานะ</th>
                              <th className="px-4 py-2.5">Record ID</th>
                              <th className="px-4 py-2.5">รายละเอียดผลลัพธ์</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {commitResult.rowResults.map((rr) => (
                              <tr key={rr.rowNumber} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2.5 font-mono font-semibold text-slate-700 tabular-nums">
                                  #{rr.rowNumber}
                                </td>
                                <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                                  {rr.indicatorCode || '—'}
                                </td>
                                <td className="px-4 py-2.5">
                                  {rr.commitStatus === 'IMPORTED' ? (
                                    <span className="inline-flex rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                      IMPORTED
                                    </span>
                                  ) : rr.commitStatus === 'SKIPPED' ? (
                                    <span className="inline-flex rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                      SKIPPED
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                      FAILED
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 font-mono text-[11px] text-teal-800">
                                  {rr.recordId ?? '—'}
                                </td>
                                <td className="px-4 py-2.5 text-slate-700">
                                  {rr.message}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
