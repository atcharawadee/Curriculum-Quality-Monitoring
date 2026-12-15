import * as XLSX from 'xlsx';
import {
  evaluateIndicatorStatus,
  formatTargetValueDisplay,
} from './formulaEngine';
import type {
  IndicatorDoc,
  IndicatorOrgLevel,
  IndicatorTargetDoc,
  TargetValueType,
} from '../types/indicatorTarget';
import type {
  AcademicYearDoc,
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../types/masterData';
import {
  SYSTEM_IMPORT_FIELDS,
  type ColumnMappingRecord,
  type ExcelImportMode,
  type ParsedExcelRow,
  type PerformanceEvaluationStatus,
  type PerformanceRecordDoc,
  type PerformanceReportingPeriodDoc,
  type ReportingPeriodType,
  type ValidatedExcelRow,
} from '../types/performance';

/**
 * Deterministic Performance Record ID ensuring zero duplicates per:
 * (Academic Year, Level, Faculty, Curriculum, Indicator, Reporting Period).
 */
export function buildDeterministicPerformanceRecordId(params: {
  academicYearId: string;
  level: IndicatorOrgLevel;
  facultyId: string | null;
  curriculumId: string | null;
  indicatorId: string;
  reportingPeriodId?: string | null;
}): string {
  const periodSegment = params.reportingPeriodId?.trim() || 'ANNUAL';
  if (params.level === 'UNIVERSITY') {
    return `PERF_${params.academicYearId}_UNIVERSITY_${params.indicatorId}_${periodSegment}`;
  }
  if (params.level === 'FACULTY') {
    return `PERF_${params.academicYearId}_FACULTY_${params.facultyId}_${params.indicatorId}_${periodSegment}`;
  }
  return `PERF_${params.academicYearId}_CURRICULUM_${params.facultyId}_${params.curriculumId}_${params.indicatorId}_${periodSegment}`;
}

/**
 * Strictly validates and parses Actual Performance Value against Indicator Data Type.
 * NEVER silently coerces malformed text into numbers or booleans.
 */
export function parseAndValidateActualValue(
  rawInput: string | boolean,
  dataType: string
): { valid: true; value: TargetValueType } | { valid: false; errorTh: string } {
  if (dataType === 'Boolean') {
    if (typeof rawInput === 'boolean') return { valid: true, value: rawInput };
    const normalized = String(rawInput).trim().toLowerCase();
    if (normalized === 'true' || normalized === 'ใช่' || normalized === 'yes') {
      return { valid: true, value: true };
    }
    if (
      normalized === 'false' ||
      normalized === 'ไม่ใช่' ||
      normalized === 'no'
    ) {
      return { valid: true, value: false };
    }
    return {
      valid: false,
      errorTh:
        'ตัวชี้วัดประเภท Boolean ต้องระบุเป็น "ใช่ (true)" หรือ "ไม่ใช่ (false)" เท่านั้น (ไม่แปลงค่าอัตโนมัติ)',
    };
  }

  const str = String(rawInput).trim();
  if (!str) {
    return {
      valid: false,
      errorTh: 'กรุณาระบุค่าผลการดำเนินงานจริง (ห้ามเป็นค่าว่าง)',
    };
  }

  if (dataType === 'Text') {
    if (str.length > 500) {
      return {
        valid: false,
        errorTh: 'ข้อความผลการดำเนินงานต้องไม่เกิน 500 ตัวอักษร',
      };
    }
    return { valid: true, value: str };
  }

  const numericTypes = new Set([
    'Number',
    'Decimal',
    'Percentage',
    'Currency',
    'Count',
  ]);

  if (numericTypes.has(dataType)) {
    // Reject strings containing commas or units mixed with numbers (no silent coercion!)
    if (!/^-?\d+(\.\d+)?$/.test(str)) {
      return {
        valid: false,
        errorTh: `ค่า "${str}" ไม่ใช่รูปแบบตัวเลขที่ถูกต้องสำหรับประเภทข้อมูล ${dataType} (ห้ามมีอักษรหรือสัญลักษณ์ปน)`,
      };
    }
    const parsed = Number(str);
    if (!Number.isFinite(parsed)) {
      return {
        valid: false,
        errorTh: `ค่า "${str}" ไม่อยู่ในขอบเขตตัวเลขที่รองรับ`,
      };
    }
    if (dataType === 'Number' && !Number.isInteger(parsed)) {
      return {
        valid: false,
        errorTh: 'ประเภทข้อมูล Number ต้องเป็นจำนวนเต็ม (ห้ามมีจุดทศนิยม)',
      };
    }
    if (dataType === 'Count' && (!Number.isInteger(parsed) || parsed < 0)) {
      return {
        valid: false,
        errorTh: 'ประเภทข้อมูล Count ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป',
      };
    }
    if (dataType === 'Percentage' && (parsed < 0 || parsed > 100)) {
      return {
        valid: false,
        errorTh: 'ประเภทข้อมูล Percentage ต้องอยู่ระหว่าง 0 ถึง 100 เท่านั้น',
      };
    }
    if (dataType === 'Currency' && parsed < 0) {
      return {
        valid: false,
        errorTh: 'ประเภทข้อมูล Currency ต้องเป็นจำนวนเงินที่ไม่ติดลบ (≥ 0)',
      };
    }
    return { valid: true, value: parsed };
  }

  // Custom extensible dataType
  if (str.length > 500) {
    return { valid: false, errorTh: 'ค่าข้อมูลต้องไม่เกิน 500 ตัวอักษร' };
  }
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    return { valid: true, value: Number(str) };
  }
  return { valid: true, value: str };
}

/**
 * Same-Scope Evaluation:
 * Compares Actual ONLY against the matching Same-Scope Target.
 * If Target is missing -> returns 'Target Not Set' (never borrows from another level).
 */
export function evaluatePerformanceAgainstSameScopeTarget(params: {
  indicator: IndicatorDoc;
  level: IndicatorOrgLevel;
  actualValue: TargetValueType | null | undefined;
  sameScopeTarget: IndicatorTargetDoc | null | undefined;
}): PerformanceEvaluationStatus {
  if (!params.indicator.applicableLevels.includes(params.level)) {
    return 'Not Applicable';
  }
  if (!params.sameScopeTarget || params.sameScopeTarget.status !== 'active') {
    return 'Target Not Set';
  }
  if (
    params.actualValue === null ||
    params.actualValue === undefined ||
    params.actualValue === ''
  ) {
    return 'Pending';
  }

  return evaluateIndicatorStatus({
    actual: params.actualValue,
    target: params.sameScopeTarget.targetValue,
    direction: params.indicator.direction,
    isApplicable: true,
  });
}

// ==================== EXCEL WORKBOOK PARSING ====================

export interface LoadedWorkbookInfo {
  fileName: string;
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}

export async function parseExcelWorkbookFile(
  file: File
): Promise<LoadedWorkbookInfo> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
    throw new Error('รองรับเฉพาะไฟล์ Excel นามสกุล .xlsx หรือ .xls เท่านั้น');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('ไม่พบ Worksheet ภายในไฟล์ Excel ที่อัปโหลด');
  }

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    workbook,
  };
}

export interface ExtractedWorksheetData {
  headers: string[];
  rows: ParsedExcelRow[];
}

export function extractWorksheetRows(
  workbook: XLSX.WorkBook,
  sheetName: string
): ExtractedWorksheetData {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`ไม่พบ Worksheet "${sheetName}" ในไฟล์`);
  }

  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (aoa.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = aoa[0] as unknown[];
  const headers: string[] = [];
  const usedNames = new Map<string, number>();

  for (let i = 0; i < rawHeaders.length; i++) {
    const base = String(rawHeaders[i] ?? '').trim() || `Column_${i + 1}`;
    const count = usedNames.get(base) ?? 0;
    usedNames.set(base, count + 1);
    headers.push(count === 0 ? base : `${base}_${count + 1}`);
  }

  const rows: ParsedExcelRow[] = [];
  for (let r = 1; r < aoa.length; r++) {
    const arr = aoa[r] as unknown[];
    const raw: Record<string, string> = {};
    let hasAnyNonEmpty = false;
    for (let c = 0; c < headers.length; c++) {
      const cellVal = String(arr[c] ?? '').trim();
      raw[headers[c]] = cellVal;
      if (cellVal !== '') hasAnyNonEmpty = true;
    }
    if (hasAnyNonEmpty) {
      rows.push({
        rowNumber: r + 1, // 1-indexed Excel row number (header is row 1)
        raw,
      });
    }
  }

  return { headers, rows };
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s\-()/]+/g, '');
}

/**
 * Automatically maps Excel headers (Thai or English) to System Fields.
 */
export function autoDetectColumnMapping(headers: string[]): ColumnMappingRecord {
  const mapping: ColumnMappingRecord = {};
  const normalizedHeaders = headers.map((h) => ({
    original: h,
    norm: normalizeHeaderKey(h),
  }));

  for (const field of SYSTEM_IMPORT_FIELDS) {
    const matched = normalizedHeaders.find((h) =>
      field.autoMatchAliases.some(
        (alias) => normalizeHeaderKey(alias) === h.norm
      )
    );
    if (matched) {
      mapping[field.key] = matched.original;
    }
  }

  return mapping;
}

export function getMissingRequiredMappingFields(
  mapping: ColumnMappingRecord,
  mode: ExcelImportMode,
  separateLevel: IndicatorOrgLevel
): Array<{ key: string; labelTh: string }> {
  const missing: Array<{ key: string; labelTh: string }> = [];
  for (const field of SYSTEM_IMPORT_FIELDS) {
    const isReq =
      mode === 'COMBINED'
        ? field.requiredInCombined
        : field.requiredInSeparate(separateLevel);
    if (isReq && !mapping[field.key]) {
      missing.push({ key: field.key, labelTh: field.labelTh });
    }
  }
  return missing;
}

function normalizeOrgLevelInput(raw: string): IndicatorOrgLevel | null {
  const v = raw.trim().toLowerCase();
  if (
    v === 'university' ||
    v === 'มหาวิทยาลัย' ||
    v === 'ระดับมหาวิทยาลัย' ||
    v === 'univ'
  ) {
    return 'UNIVERSITY';
  }
  if (v === 'faculty' || v === 'คณะ' || v === 'ระดับคณะ' || v === 'fac') {
    return 'FACULTY';
  }
  if (
    v === 'curriculum' ||
    v === 'หลักสูตร' ||
    v === 'ระดับหลักสูตร' ||
    v === 'cur'
  ) {
    return 'CURRICULUM';
  }
  return null;
}

function isEmptyPlaceholder(val: string): boolean {
  const t = val.trim();
  return t === '' || t === '-' || t === '—' || t.toLowerCase() === 'n/a';
}

// ==================== FULL EXCEL ROW VALIDATION ENGINE ====================

export interface ValidateExcelRowsParams {
  rows: ParsedExcelRow[];
  mapping: ColumnMappingRecord;
  mode: ExcelImportMode;
  separateLevel: IndicatorOrgLevel;
  selectedYearDoc: AcademicYearDoc;
  indicators: IndicatorDoc[];
  facultyRecords: FacultyYearRecordDoc[];
  curriculumRecords: CurriculumYearRecordDoc[];
  existingTargets: IndicatorTargetDoc[];
  existingPerformanceRecords: PerformanceRecordDoc[];
  reportingPeriods: PerformanceReportingPeriodDoc[];
  defaultReportingPeriodId: string | null;
}

export function validateMappedExcelRows(
  params: ValidateExcelRowsParams
): ValidatedExcelRow[] {
  const {
    rows,
    mapping,
    mode,
    separateLevel,
    selectedYearDoc,
    indicators,
    facultyRecords,
    curriculumRecords,
    existingTargets,
    existingPerformanceRecords,
    reportingPeriods,
    defaultReportingPeriodId,
  } = params;

  // Build fast lookup maps keyed by Stable ID & Code (never by mutable display name!)
  const indicatorByCode = new Map<string, IndicatorDoc>();
  const indicatorById = new Map<string, IndicatorDoc>();
  for (const ind of indicators) {
    indicatorByCode.set(ind.indicatorCode.trim().toUpperCase(), ind);
    indicatorById.set(ind.indicatorId.trim(), ind);
  }

  const facultyById = new Map<string, FacultyYearRecordDoc>();
  const facultyByCode = new Map<string, FacultyYearRecordDoc>();
  for (const f of facultyRecords) {
    facultyById.set(f.facultyId.trim(), f);
    facultyByCode.set(f.facultyCode.trim().toUpperCase(), f);
  }

  const curriculumById = new Map<string, CurriculumYearRecordDoc>();
  const curriculumByCode = new Map<string, CurriculumYearRecordDoc>();
  for (const c of curriculumRecords) {
    curriculumById.set(c.curriculumId.trim(), c);
    curriculumByCode.set(c.curriculumCode.trim().toUpperCase(), c);
  }

  const targetMap = new Map<string, IndicatorTargetDoc>();
  for (const t of existingTargets) {
    const key = `${t.level}|${t.facultyId ?? ''}|${t.curriculumId ?? ''}|${t.indicatorId}`;
    targetMap.set(key, t);
  }

  const existingRecordIdSet = new Set(
    existingPerformanceRecords.map((r) => r.recordId)
  );
  const periodMap = new Map<string, PerformanceReportingPeriodDoc>();
  for (const p of reportingPeriods) {
    periodMap.set(p.periodId, p);
    periodMap.set(p.labelTh.trim().toLowerCase(), p);
  }

  const seenRecordIdsInFile = new Map<string, number>();

  return rows.map((row): ValidatedExcelRow => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const readMapped = (key: keyof ColumnMappingRecord): string => {
      const col = mapping[key];
      if (!col) return '';
      return (row.raw[col] ?? '').trim();
    };

    const rawYear = readMapped('academicYear');
    const rawLevel = readMapped('level');
    const rawFaculty = readMapped('facultyCode');
    const rawCurriculum = readMapped('curriculumCode');
    const rawIndicator = readMapped('indicatorCode');
    const rawActual = readMapped('actualValue');
    const rawUnit = readMapped('unit');
    const rawDetails = readMapped('details');
    const rawNote = readMapped('note');
    const rawPeriod = readMapped('reportingPeriod');

    const mappedData: Record<string, string> = {
      academicYear: rawYear,
      level: mode === 'SEPARATE' ? separateLevel : rawLevel,
      facultyCode: rawFaculty,
      curriculumCode: rawCurriculum,
      indicatorCode: rawIndicator,
      actualValue: rawActual,
      unit: rawUnit,
      details: rawDetails,
      note: rawNote,
      reportingPeriod: rawPeriod,
    };

    // 1. Academic Year Validation
    if (selectedYearDoc.status === 'Closed') {
      errors.push(
        `ปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId} ปิดการบันทึกข้อมูลแล้ว`
      );
    }
    const cleanYear = rawYear.replace(/^พ\.ศ\.\s*/i, '').trim();
    if (!cleanYear) {
      errors.push('ไม่พบค่าปีการศึกษาในแถวนี้');
    } else if (cleanYear !== selectedYearDoc.academicYearId) {
      errors.push(
        `ปีการศึกษาในไฟล์ (${cleanYear}) ไม่ตรงกับปีการศึกษาที่เลือกนำเข้า (พ.ศ. ${selectedYearDoc.academicYearId})`
      );
    }

    // 2. Organizational Level Validation
    let resolvedLevel: IndicatorOrgLevel | null = null;
    if (mode === 'SEPARATE') {
      resolvedLevel = separateLevel;
      if (rawLevel && !isEmptyPlaceholder(rawLevel)) {
        const parsedRowLvl = normalizeOrgLevelInput(rawLevel);
        if (parsedRowLvl && parsedRowLvl !== separateLevel) {
          errors.push(
            `โหมด Separate ระดับ ${separateLevel} แต่ไฟล์ระบุระดับ "${rawLevel}"`
          );
        }
      }
    } else {
      resolvedLevel = normalizeOrgLevelInput(rawLevel);
      if (!resolvedLevel) {
        errors.push(
          `ค่าระดับองค์กร "${rawLevel || '(ว่าง)'}" ไม่ถูกต้อง (ต้องเป็น University, Faculty หรือ Curriculum)`
        );
      }
    }

    // 3. Indicator Validation (Module 4)
    let resolvedIndicator: IndicatorDoc | null = null;
    if (!rawIndicator) {
      errors.push('ไม่พบรหัสตัวชี้วัด (Indicator Code)');
    } else {
      resolvedIndicator =
        indicatorByCode.get(rawIndicator.toUpperCase()) ??
        indicatorById.get(rawIndicator) ??
        null;
      if (!resolvedIndicator) {
        errors.push(
          `ไม่พบตัวชี้วัดรหัส "${rawIndicator}" ในฐานข้อมูล Module 4`
        );
      } else {
        if (resolvedIndicator.status !== 'active') {
          errors.push(
            `ตัวชี้วัด "${resolvedIndicator.indicatorCode}" ถูกปิดใช้งานอยู่`
          );
        }
        if (
          resolvedLevel &&
          !resolvedIndicator.applicableLevels.includes(resolvedLevel)
        ) {
          errors.push(
            `ตัวชี้วัด "${resolvedIndicator.indicatorCode}" ไม่ได้เปิดใช้งานสำหรับระดับ ${resolvedLevel}`
          );
        }
      }
    }

    // 4. Organization Validation (Module 3 — strictly by Stable ID or Code)
    let resolvedFacultyId: string | null = null;
    let facultyLabel = '—';
    let resolvedCurriculumId: string | null = null;
    let curriculumLabel = '—';

    if (resolvedLevel === 'UNIVERSITY') {
      if (!isEmptyPlaceholder(rawFaculty) || !isEmptyPlaceholder(rawCurriculum)) {
        warnings.push(
          'ระดับ University ไม่ใช้รหัสคณะ/หลักสูตร ระบบจะไม่ผูกหน่วยงานย่อย'
        );
      }
      facultyLabel = 'ระดับมหาวิทยาลัย';
    } else if (resolvedLevel === 'FACULTY') {
      if (isEmptyPlaceholder(rawFaculty)) {
        errors.push('ระดับ Faculty ต้องระบุรหัสคณะ (Faculty Code หรือ Stable ID)');
      } else {
        const facDoc =
          facultyById.get(rawFaculty) ??
          facultyByCode.get(rawFaculty.toUpperCase()) ??
          null;
        if (!facDoc) {
          errors.push(
            `ไม่พบรหัสคณะ "${rawFaculty}" ใน Master Data ของปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId} (ต้องใช้รหัสคณะหรือ Stable ID)`
          );
        } else if (!facDoc.isActive) {
          errors.push(
            `คณะ "${facDoc.facultyCode}" ถูกปิดใช้งานในปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
          );
        } else {
          resolvedFacultyId = facDoc.facultyId;
          facultyLabel = `${facDoc.facultyCode} — ${facDoc.facultyNameTH}`;
        }
      }
      if (!isEmptyPlaceholder(rawCurriculum)) {
        warnings.push('ระดับ Faculty ไม่ใช้รหัสหลักสูตร ระบบจะละเว้นคอลัมน์หลักสูตร');
      }
    } else if (resolvedLevel === 'CURRICULUM') {
      let facDoc: FacultyYearRecordDoc | null = null;
      if (isEmptyPlaceholder(rawFaculty)) {
        errors.push('ระดับ Curriculum ต้องระบุรหัสคณะ');
      } else {
        facDoc =
          facultyById.get(rawFaculty) ??
          facultyByCode.get(rawFaculty.toUpperCase()) ??
          null;
        if (!facDoc) {
          errors.push(
            `ไม่พบรหัสคณะ "${rawFaculty}" ใน Master Data ปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
          );
        } else if (!facDoc.isActive) {
          errors.push(
            `คณะ "${facDoc.facultyCode}" ถูกปิดใช้งานในปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
          );
        } else {
          resolvedFacultyId = facDoc.facultyId;
          facultyLabel = `${facDoc.facultyCode} — ${facDoc.facultyNameTH}`;
        }
      }

      if (isEmptyPlaceholder(rawCurriculum)) {
        errors.push('ระดับ Curriculum ต้องระบุรหัสหลักสูตร (Curriculum Code หรือ Stable ID)');
      } else {
        const curDoc =
          curriculumById.get(rawCurriculum) ??
          curriculumByCode.get(rawCurriculum.toUpperCase()) ??
          null;
        if (!curDoc) {
          errors.push(
            `ไม่พบรหัสหลักสูตร "${rawCurriculum}" ใน Master Data ปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
          );
        } else if (!curDoc.isActive) {
          errors.push(
            `หลักสูตร "${curDoc.curriculumCode}" ถูกปิดใช้งานในปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
          );
        } else {
          resolvedCurriculumId = curDoc.curriculumId;
          curriculumLabel = `${curDoc.curriculumCode} — ${curDoc.curriculumNameTH}`;
          if (resolvedFacultyId && curDoc.facultyId !== resolvedFacultyId) {
            errors.push(
              `หลักสูตร "${curDoc.curriculumCode}" ไม่ได้สังกัดคณะที่ระบุในปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
            );
          }
        }
      }
    }

    // 5. Actual Value & Unit Validation
    let parsedActualValue: TargetValueType | null = null;
    if (resolvedIndicator) {
      const check = parseAndValidateActualValue(
        rawActual,
        resolvedIndicator.dataType
      );
      if (!check.valid) {
        errors.push(check.errorTh);
      } else {
        parsedActualValue = check.value;
      }

      if (rawUnit && !isEmptyPlaceholder(rawUnit)) {
        const expectedUnit = resolvedIndicator.unit.trim().toLowerCase();
        const providedUnit = rawUnit.trim().toLowerCase();
        if (
          providedUnit !== expectedUnit &&
          !(resolvedIndicator.dataType === 'Percentage' && (providedUnit === '%' || providedUnit === 'ร้อยละ'))
        ) {
          warnings.push(
            `หน่วยนับในไฟล์ ("${rawUnit}") แตกต่างจากหน่วยของตัวชี้วัด ("${resolvedIndicator.unit}") — ระบบจะใช้หน่วยตามตัวชี้วัด`
          );
        }
      }
    } else if (!rawActual) {
      errors.push('ค่าผลการดำเนินงานจริง (Actual) เป็นค่าว่าง');
    }

    // 6. Reporting Period Resolution (optional)
    let resolvedPeriodId: string | null = defaultReportingPeriodId;
    let resolvedPeriodType: ReportingPeriodType | null = defaultReportingPeriodId
      ? periodMap.get(defaultReportingPeriodId)?.periodType ?? null
      : null;

    if (rawPeriod && !isEmptyPlaceholder(rawPeriod)) {
      const matchedPeriod =
        periodMap.get(rawPeriod) ?? periodMap.get(rawPeriod.toLowerCase());
      if (matchedPeriod && matchedPeriod.isActive) {
        resolvedPeriodId = matchedPeriod.periodId;
        resolvedPeriodType = matchedPeriod.periodType;
      } else {
        errors.push(
          `ไม่พบช่วงเวลารายงาน (Reporting Period) "${rawPeriod}" ในปีการศึกษา พ.ศ. ${selectedYearDoc.academicYearId}`
        );
      }
    }

    // 7. Same-Scope Target Lookup & Evaluation
    let targetValueDisplay = 'ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set)';
    let evaluationStatus: PerformanceEvaluationStatus = 'Pending';
    let deterministicRecordId: string | null = null;

    if (resolvedIndicator && resolvedLevel) {
      const orgReady =
        resolvedLevel === 'UNIVERSITY' ||
        (resolvedLevel === 'FACULTY' && Boolean(resolvedFacultyId)) ||
        (resolvedLevel === 'CURRICULUM' &&
          Boolean(resolvedFacultyId) &&
          Boolean(resolvedCurriculumId));

      if (orgReady) {
        deterministicRecordId = buildDeterministicPerformanceRecordId({
          academicYearId: selectedYearDoc.academicYearId,
          level: resolvedLevel,
          facultyId: resolvedFacultyId,
          curriculumId: resolvedCurriculumId,
          indicatorId: resolvedIndicator.indicatorId,
          reportingPeriodId: resolvedPeriodId,
        });

        // 8. Duplicate Validation (Firestore + within-file)
        if (existingRecordIdSet.has(deterministicRecordId)) {
          errors.push(
            'พบข้อมูลผลการดำเนินงานซ้ำในฐานข้อมูลแล้ว (ระบบไม่อนุญาตให้เขียนทับอัตโนมัติ กรุณาแก้ไขผ่านหน้า Manual Entry)'
          );
        } else if (seenRecordIdsInFile.has(deterministicRecordId)) {
          const prevRow = seenRecordIdsInFile.get(deterministicRecordId);
          errors.push(
            `พบรายการซ้ำภายในไฟล์ Excel เดียวกัน (ซ้ำกับแถวที่ ${prevRow})`
          );
        } else {
          seenRecordIdsInFile.set(deterministicRecordId, row.rowNumber);
        }

        const targetKey = `${resolvedLevel}|${resolvedFacultyId ?? ''}|${resolvedCurriculumId ?? ''}|${resolvedIndicator.indicatorId}`;
        const sameScopeTarget = targetMap.get(targetKey) ?? null;

        if (sameScopeTarget && sameScopeTarget.status === 'active') {
          targetValueDisplay = formatTargetValueDisplay(
            sameScopeTarget.targetValue,
            resolvedIndicator.dataType,
            sameScopeTarget.unitName
          );
        } else {
          warnings.push(
            'ยังไม่ได้กำหนดค่าเป้าหมาย (Target Not Set) สำหรับระดับและหน่วยงานนี้ — บันทึกได้แต่ยังไม่ตัดสินผลบรรลุเป้าหมาย'
          );
        }

        evaluationStatus = evaluatePerformanceAgainstSameScopeTarget({
          indicator: resolvedIndicator,
          level: resolvedLevel,
          actualValue: parsedActualValue,
          sameScopeTarget,
        });
      }
    }

    const validationStatus =
      errors.length > 0 ? 'Invalid' : warnings.length > 0 ? 'Warning' : 'Valid';

    return {
      rowNumber: row.rowNumber,
      rawData: row.raw,
      mappedData,
      validationStatus,
      errors,
      warnings,
      academicYearId: selectedYearDoc.academicYearId,
      level: resolvedLevel,
      facultyId: resolvedFacultyId,
      facultyLabel,
      curriculumId: resolvedCurriculumId,
      curriculumLabel,
      indicatorId: resolvedIndicator?.indicatorId ?? null,
      indicatorCode: resolvedIndicator?.indicatorCode ?? rawIndicator,
      indicatorName: resolvedIndicator?.indicatorName ?? '—',
      dataType: resolvedIndicator?.dataType ?? '—',
      unitId: resolvedIndicator?.unitId ?? '',
      unitName: resolvedIndicator?.unit ?? rawUnit,
      parsedActualValue,
      details: rawDetails.slice(0, 1000),
      note: rawNote.slice(0, 500),
      reportingPeriodId: resolvedPeriodId,
      reportingPeriodType: resolvedPeriodType,
      targetValueDisplay,
      evaluationStatus,
      deterministicRecordId,
    };
  });
}

// ==================== SAMPLE TEMPLATE & ERROR REPORT EXPORTS ====================

export function downloadSampleExcelTemplate(params: {
  mode: ExcelImportMode;
  separateLevel: IndicatorOrgLevel;
  academicYearId: string;
  indicators: IndicatorDoc[];
  facultyRecords: FacultyYearRecordDoc[];
  curriculumRecords: CurriculumYearRecordDoc[];
}): void {
  const activeIndicators = params.indicators.filter((i) => i.status === 'active');
  const activeFac = params.facultyRecords.find((f) => f.isActive);
  const activeCur = params.curriculumRecords.find((c) => c.isActive);

  const pickIndFor = (lvl: IndicatorOrgLevel) =>
    activeIndicators.find((i) => i.applicableLevels.includes(lvl));

  const sampleActualFor = (ind?: IndicatorDoc) => {
    if (!ind) return 85;
    if (ind.dataType === 'Boolean') return 'true';
    if (ind.dataType === 'Text') return 'ผ่านเกณฑ์';
    if (ind.dataType === 'Percentage') return 85;
    if (ind.dataType === 'Decimal') return 3.75;
    return 15;
  };

  let sheetName = 'Combined_Performance';
  let fileName = `Template_Combined_Performance_${params.academicYearId}.xlsx`;
  const dataRows: Array<Record<string, string | number>> = [];

  if (params.mode === 'COMBINED') {
    const univInd = pickIndFor('UNIVERSITY');
    const facInd = pickIndFor('FACULTY');
    const curInd = pickIndFor('CURRICULUM');

    if (univInd) {
      dataRows.push({
        ปีการศึกษา: params.academicYearId,
        ระดับ: 'University',
        รหัสคณะ: '-',
        รหัสหลักสูตร: '-',
        รหัสตัวชี้วัด: univInd.indicatorCode,
        ผลการดำเนินงาน: sampleActualFor(univInd),
        หน่วยนับ: univInd.unit,
        รายละเอียดเพิ่มเติม: 'ตัวอย่างข้อมูลระดับมหาวิทยาลัย',
        หมายเหตุ: '',
      });
    }
    if (facInd && activeFac) {
      dataRows.push({
        ปีการศึกษา: params.academicYearId,
        ระดับ: 'Faculty',
        รหัสคณะ: activeFac.facultyCode,
        รหัสหลักสูตร: '-',
        รหัสตัวชี้วัด: facInd.indicatorCode,
        ผลการดำเนินงาน: sampleActualFor(facInd),
        หน่วยนับ: facInd.unit,
        รายละเอียดเพิ่มเติม: 'ตัวอย่างข้อมูลระดับคณะ',
        หมายเหตุ: '',
      });
    }
    if (curInd && activeCur) {
      const parentFac = params.facultyRecords.find(
        (f) => f.facultyId === activeCur.facultyId
      );
      dataRows.push({
        ปีการศึกษา: params.academicYearId,
        ระดับ: 'Curriculum',
        รหัสคณะ: parentFac?.facultyCode ?? activeCur.facultyId,
        รหัสหลักสูตร: activeCur.curriculumCode,
        รหัสตัวชี้วัด: curInd.indicatorCode,
        ผลการดำเนินงาน: sampleActualFor(curInd),
        หน่วยนับ: curInd.unit,
        รายละเอียดเพิ่มเติม: 'ตัวอย่างข้อมูลระดับหลักสูตร',
        หมายเหตุ: '',
      });
    }
    if (dataRows.length === 0) {
      dataRows.push({
        ปีการศึกษา: params.academicYearId,
        ระดับ: 'University',
        รหัสคณะ: '-',
        รหัสหลักสูตร: '-',
        รหัสตัวชี้วัด: 'IND001',
        ผลการดำเนินงาน: 85,
        หน่วยนับ: 'ร้อยละ',
        รายละเอียดเพิ่มเติม: '',
        หมายเหตุ: '',
      });
    }
  } else if (params.separateLevel === 'UNIVERSITY') {
    sheetName = 'University_Performance';
    fileName = `Template_University_Performance_${params.academicYearId}.xlsx`;
    const ind = pickIndFor('UNIVERSITY');
    dataRows.push({
      ปีการศึกษา: params.academicYearId,
      รหัสตัวชี้วัด: ind?.indicatorCode ?? 'IND001',
      ผลการดำเนินงาน: sampleActualFor(ind),
      หน่วยนับ: ind?.unit ?? 'ร้อยละ',
      รายละเอียดเพิ่มเติม: 'ตัวอย่างระดับมหาวิทยาลัย',
      หมายเหตุ: '',
    });
  } else if (params.separateLevel === 'FACULTY') {
    sheetName = 'Faculty_Performance';
    fileName = `Template_Faculty_Performance_${params.academicYearId}.xlsx`;
    const ind = pickIndFor('FACULTY');
    dataRows.push({
      ปีการศึกษา: params.academicYearId,
      รหัสคณะ: activeFac?.facultyCode ?? 'FAC01',
      รหัสตัวชี้วัด: ind?.indicatorCode ?? 'IND002',
      ผลการดำเนินงาน: sampleActualFor(ind),
      หน่วยนับ: ind?.unit ?? 'ผลงาน',
      รายละเอียดเพิ่มเติม: 'ตัวอย่างระดับคณะ',
      หมายเหตุ: '',
    });
  } else {
    sheetName = 'Curriculum_Performance';
    fileName = `Template_Curriculum_Performance_${params.academicYearId}.xlsx`;
    const ind = pickIndFor('CURRICULUM');
    const parentFac = activeCur
      ? params.facultyRecords.find((f) => f.facultyId === activeCur.facultyId)
      : activeFac;
    dataRows.push({
      ปีการศึกษา: params.academicYearId,
      รหัสคณะ: parentFac?.facultyCode ?? 'FAC01',
      รหัสหลักสูตร: activeCur?.curriculumCode ?? 'CUR01',
      รหัสตัวชี้วัด: ind?.indicatorCode ?? 'IND003',
      ผลการดำเนินงาน: sampleActualFor(ind),
      หน่วยนับ: ind?.unit ?? 'ผลงาน',
      รายละเอียดเพิ่มเติม: 'ตัวอย่างระดับหลักสูตร',
      หมายเหตุ: '',
    });
  }

  const ws = XLSX.utils.json_to_sheet(dataRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName);
}

export function downloadValidationErrorReport(
  validatedRows: ValidatedExcelRow[],
  academicYearId: string
): void {
  const reportRows = validatedRows.map((r) => ({
    แถวที่: r.rowNumber,
    สถานะการตรวจสอบ: r.validationStatus,
    ปีการศึกษา: r.mappedData.academicYear ?? '',
    ระดับ: r.mappedData.level ?? '',
    รหัสคณะ: r.mappedData.facultyCode ?? '',
    รหัสหลักสูตร: r.mappedData.curriculumCode ?? '',
    รหัสตัวชี้วัด: r.indicatorCode,
    ค่าจริง: r.mappedData.actualValue ?? '',
    ข้อผิดพลาด: r.errors.join(' | '),
    คำเตือน: r.warnings.join(' | '),
  }));

  const ws = XLSX.utils.json_to_sheet(reportRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Validation_Report');
  XLSX.writeFile(wb, `Import_Validation_Report_${academicYearId}.xlsx`);
}

export function exportPerformanceTableToExcel(
  rows: Array<Record<string, string | number>>,
  academicYearId: string
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Performance_${academicYearId}`);
  XLSX.writeFile(wb, `Performance_Records_${academicYearId}.xlsx`);
}
