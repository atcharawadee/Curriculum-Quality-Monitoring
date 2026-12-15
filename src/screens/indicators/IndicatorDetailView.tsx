import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  FlaskConical,
  History,
  MinusCircle,
  Pencil,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';
import {
  computeCalculationPreview,
  evaluateIndicatorStatus,
  formatTargetValueDisplay,
  parseAndValidateTargetValue,
  validateFormulaSyntax,
} from '../../lib/formulaEngine';
import {
  listIndicatorChangeLogs,
  listScopedCurriculumYearRecords,
  listScopedFacultyYearRecords,
  listScopedIndicatorTargets,
} from '../../lib/indicatorTargetService';
import { formatThaiDateTime } from '../../lib/masterDataService';
import type { ResolvedUserScope } from '../../types/auth';
import {
  CALCULATION_METHOD_OPTIONS,
  EVALUATION_DIRECTION_OPTIONS,
  EVALUATION_STATUS_LABELS_TH,
  ORG_LEVEL_LABELS_TH,
  type IndicatorChangeLogDoc,
  type IndicatorDoc,
  type IndicatorOrgLevel,
  type IndicatorTargetDoc,
} from '../../types/indicatorTarget';
import type {
  CurriculumYearRecordDoc,
  FacultyYearRecordDoc,
} from '../../types/masterData';
import { ActiveStatusBadge } from '../masterData/MasterDataShared';

export interface IndicatorDetailViewProps {
  indicator: IndicatorDoc;
  userScope: ResolvedUserScope;
  onBack: () => void;
  onEdit?: (indicator: IndicatorDoc) => void;
}

export function IndicatorDetailView({
  indicator,
  userScope,
  onBack,
  onEdit,
}: IndicatorDetailViewProps) {
  const isAdmin = userScope.role === 'admin';

  const [targets, setTargets] = useState<IndicatorTargetDoc[]>([]);
  const [changeLogs, setChangeLogs] = useState<IndicatorChangeLogDoc[]>([]);
  const [faculties, setFaculties] = useState<FacultyYearRecordDoc[]>([]);
  const [curricula, setCurricula] = useState<CurriculumYearRecordDoc[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Interactive Safe Formula & Evaluation Criteria Simulator (in-memory only, zero DB writes)
  const [simNumerator, setSimNumerator] = useState('42');
  const [simDenominator, setSimDenominator] = useState('50');
  const [simSampleTarget, setSimSampleTarget] = useState(
    indicator.dataType === 'Boolean'
      ? 'true'
      : indicator.dataType === 'Text'
        ? 'ผ่านเกณฑ์'
        : '80'
  );
  const [simSampleActual, setSimSampleActual] = useState(
    indicator.dataType === 'Boolean'
      ? 'true'
      : indicator.dataType === 'Text'
        ? 'ผ่านเกณฑ์'
        : '84'
  );
  const [simVarValues, setSimVarValues] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setIsLoading(true);
      try {
        const [scopedTargets, facList, curList, logs] = await Promise.all([
          listScopedIndicatorTargets({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
          }),
          listScopedFacultyYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
          }),
          listScopedCurriculumYearRecords({
            role: userScope.role,
            allowedFacultyIds: userScope.allowedFacultyIds,
            allowedCurriculumIds: userScope.allowedCurriculumIds,
          }),
          isAdmin
            ? listIndicatorChangeLogs({ indicatorId: indicator.indicatorId })
            : Promise.resolve([]),
        ]);
        if (!active) return;
        setTargets(
          scopedTargets
            .filter((t) => t.indicatorId === indicator.indicatorId)
            .sort((a, b) => b.academicYearBE - a.academicYearBE)
        );
        setFaculties(facList);
        setCurricula(curList);
        setChangeLogs(logs);
      } catch {
        // Non-blocking secondary metadata load
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadDetail();
    return () => {
      active = false;
    };
  }, [indicator.indicatorId, userScope, isAdmin]);

  const facultyLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of faculties) {
      map.set(`${f.facultyId}_${f.academicYearId}`, `${f.facultyCode} — ${f.facultyNameTH}`);
      if (!map.has(f.facultyId)) map.set(f.facultyId, `${f.facultyCode} — ${f.facultyNameTH}`);
    }
    return map;
  }, [faculties]);

  const curriculumLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of curricula) {
      map.set(`${c.curriculumId}_${c.academicYearId}`, `${c.curriculumCode} — ${c.curriculumNameTH}`);
      if (!map.has(c.curriculumId)) {
        map.set(c.curriculumId, `${c.curriculumCode} — ${c.curriculumNameTH}`);
      }
    }
    return map;
  }, [curricula]);

  const directionInfo =
    EVALUATION_DIRECTION_OPTIONS.find((d) => d.value === indicator.direction) ??
    EVALUATION_DIRECTION_OPTIONS[0];

  const calcInfo =
    CALCULATION_METHOD_OPTIONS.find(
      (c) => c.value === indicator.calculationMethod
    ) ?? CALCULATION_METHOD_OPTIONS[0];

  const formulaVars = useMemo(() => {
    if (indicator.calculationMethod !== 'CustomFormula') return [];
    const parsed = validateFormulaSyntax(indicator.formula);
    return parsed.variables;
  }, [indicator.calculationMethod, indicator.formula]);

  const formulaPreview = useMemo(() => {
    if (
      indicator.calculationMethod === 'Percentage' ||
      indicator.calculationMethod === 'Ratio'
    ) {
      return computeCalculationPreview({
        method: indicator.calculationMethod,
        numerator: Number(simNumerator),
        denominator: Number(simDenominator),
      });
    }
    if (indicator.calculationMethod === 'CustomFormula') {
      const numericVars: Record<string, number> = {};
      for (const v of formulaVars) {
        numericVars[v] = Number(simVarValues[v] ?? '10');
      }
      return computeCalculationPreview({
        method: 'CustomFormula',
        formula: indicator.formula,
        variables: numericVars,
      });
    }
    return null;
  }, [
    indicator.calculationMethod,
    indicator.formula,
    simNumerator,
    simDenominator,
    formulaVars,
    simVarValues,
  ]);

  const evaluationPreview = useMemo(() => {
    const t = parseAndValidateTargetValue(simSampleTarget, indicator.dataType);
    const a = parseAndValidateTargetValue(simSampleActual, indicator.dataType);
    if (!t.valid || !a.valid) return 'Pending' as const;
    return evaluateIndicatorStatus({
      actual: a.value,
      target: t.value,
      direction: indicator.direction,
    });
  }, [simSampleTarget, simSampleActual, indicator.dataType, indicator.direction]);

  const targetsByLevel = useMemo(() => {
    const groups: Record<IndicatorOrgLevel, IndicatorTargetDoc[]> = {
      UNIVERSITY: [],
      FACULTY: [],
      CURRICULUM: [],
    };
    for (const t of targets) {
      groups[t.level].push(t);
    }
    return groups;
  }, [targets]);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            aria-label="กลับไปยังรายการตัวชี้วัด"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-blue-800">
                {indicator.indicatorCode}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Stable ID: {indicator.indicatorId}
              </span>
              <ActiveStatusBadge isActive={indicator.status === 'active'} />
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              {indicator.indicatorName}
            </h2>
            {indicator.indicatorNameEn && (
              <p className="text-xs text-slate-500">{indicator.indicatorNameEn}</p>
            )}
          </div>
        </div>

        {isAdmin && onEdit && (
          <button
            type="button"
            onClick={() => onEdit(indicator)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
            <span>แก้ไขตัวชี้วัด</span>
          </button>
        )}
      </div>

      {/* General Info + Formula & Evaluation Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General Specification */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h3 className="text-sm font-bold text-slate-900">
            ข้อมูลทั่วไปและขอบเขตการใช้งาน
          </h3>

          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
              <dt className="text-slate-500">หมวดหมู่ตัวชี้วัด</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {indicator.category}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
              <dt className="text-slate-500">ประเภทข้อมูล / หน่วยนับ</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {indicator.dataType} · {indicator.unit}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
              <dt className="text-slate-500">ลำดับการแสดงผล (Sort Order)</dt>
              <dd className="mt-1 font-semibold text-slate-900 tabular-nums">
                {indicator.sortOrder}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
              <dt className="text-slate-500">แก้ไขล่าสุด</dt>
              <dd className="mt-1 font-medium text-slate-800 tabular-nums">
                {formatThaiDateTime(indicator.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700">
              ระดับองค์กรที่รองรับ (Applicable Levels)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(['UNIVERSITY', 'FACULTY', 'CURRICULUM'] as IndicatorOrgLevel[]).map(
                (lvl) => {
                  const enabled = indicator.applicableLevels.includes(lvl);
                  return (
                    <span
                      key={lvl}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                        enabled
                          ? 'border-teal-200 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-slate-50 text-slate-400 line-through'
                      }`}
                    >
                      {enabled ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                      ) : (
                        <MinusCircle className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      <span>{ORG_LEVEL_LABELS_TH[lvl]}</span>
                    </span>
                  );
                }
              )}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700">คำอธิบายตัวชี้วัด</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {indicator.description || 'ไม่มีคำอธิบายเพิ่มเติม'}
            </p>
          </div>
        </section>

        {/* Calculation Method & Evaluation Criteria */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2">
            <Calculator aria-hidden="true" className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">
              วิธีคำนวณ สูตรคำนวณ และเกณฑ์การประเมิน
            </h3>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">วิธีคำนวณ (Calculation Method)</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {calcInfo.labelTh}
              </p>
              <p className="mt-1 font-mono text-[11px] text-blue-900">
                สูตร: {indicator.formula || '—'}
              </p>
              {(indicator.numeratorLabel || indicator.denominatorLabel) && (
                <div className="mt-2 grid grid-cols-1 gap-1.5 border-t border-slate-200 pt-2 sm:grid-cols-2">
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-800">ตัวตั้ง:</span>{' '}
                    {indicator.numeratorLabel || '—'}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-800">ตัวหาร:</span>{' '}
                    {indicator.denominatorLabel || '—'}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">ทิศทางการประเมินผล (Evaluation Direction)</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {directionInfo.labelTh}
              </p>
              <p className="mt-0.5 text-slate-600">{directionInfo.ruleTh}</p>
            </div>

            {/* Safe Formula & Evaluation Interactive Tester */}
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5">
              <div className="flex items-center gap-1.5 font-semibold text-blue-900">
                <FlaskConical aria-hidden="true" className="h-3.5 w-3.5" />
                <span>ทดสอบสูตรคำนวณและเกณฑ์การประเมิน (Safe Formula Engine)</span>
              </div>

              {(indicator.calculationMethod === 'Percentage' ||
                indicator.calculationMethod === 'Ratio') && (
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600">
                      ตัวตั้ง ({indicator.numeratorLabel || 'numerator'})
                    </label>
                    <input
                      type="number"
                      value={simNumerator}
                      onChange={(e) => setSimNumerator(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600">
                      ตัวหาร ({indicator.denominatorLabel || 'denominator'})
                    </label>
                    <input
                      type="number"
                      value={simDenominator}
                      onChange={(e) => setSimDenominator(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                  </div>
                </div>
              )}

              {indicator.calculationMethod === 'CustomFormula' &&
                formulaVars.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {formulaVars.map((v) => (
                      <div key={v}>
                        <label className="block font-mono text-[11px] text-slate-600">
                          {v}
                        </label>
                        <input
                          type="number"
                          value={simVarValues[v] ?? '10'}
                          onChange={(e) =>
                            setSimVarValues((prev) => ({
                              ...prev,
                              [v]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                )}

              {formulaPreview && (
                <div className="mt-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                  {formulaPreview.ok ? (
                    <span className="font-semibold text-teal-800 tabular-nums">
                      ผลคำนวณจากสูตร: {formulaPreview.value} {indicator.unit}
                    </span>
                  ) : (
                    <span className="font-semibold text-rose-700">
                      {formulaPreview.errorTh}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-blue-200/70 pt-2.5">
                <div>
                  <label className="block text-[11px] text-slate-600">
                    จำลองค่าเป้าหมาย (Target)
                  </label>
                  {indicator.dataType === 'Boolean' ? (
                    <select
                      value={simSampleTarget}
                      onChange={(e) => setSimSampleTarget(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="true">ใช่ (true)</option>
                      <option value="false">ไม่ใช่ (false)</option>
                    </select>
                  ) : (
                    <input
                      type={indicator.dataType === 'Text' ? 'text' : 'number'}
                      value={simSampleTarget}
                      onChange={(e) => setSimSampleTarget(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600">
                    จำลองค่าจริง (Actual)
                  </label>
                  {indicator.dataType === 'Boolean' ? (
                    <select
                      value={simSampleActual}
                      onChange={(e) => setSimSampleActual(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="true">ใช่ (true)</option>
                      <option value="false">ไม่ใช่ (false)</option>
                    </select>
                  ) : (
                    <input
                      type={indicator.dataType === 'Text' ? 'text' : 'number'}
                      value={simSampleActual}
                      onChange={(e) => setSimSampleActual(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                    />
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between rounded bg-white px-2.5 py-1.5 text-xs">
                <span className="text-slate-600">ผลการประเมิน:</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    evaluationPreview === 'Achieved'
                      ? 'text-emerald-700'
                      : evaluationPreview === 'Not Achieved'
                        ? 'text-rose-700'
                        : 'text-slate-600'
                  }`}
                >
                  {evaluationPreview === 'Achieved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : evaluationPreview === 'Not Achieved' ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{EVALUATION_STATUS_LABELS_TH[evaluationPreview]}</span>
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Independent Targets Across 3 Organizational Levels */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target aria-hidden="true" className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              ค่าเป้าหมายที่กำหนดในแต่ละระดับองค์กร (Independent Targets)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            แต่ละระดับกำหนดแยกเป็นอิสระ ไม่สืบทอดอัตโนมัติ
          </span>
        </div>

        {isLoading ? (
          <p className="mt-4 text-xs text-slate-500">กำลังโหลดข้อมูลค่าเป้าหมาย...</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(['UNIVERSITY', 'FACULTY', 'CURRICULUM'] as IndicatorOrgLevel[]).map(
              (lvl) => {
                const isApplicable = indicator.applicableLevels.includes(lvl);
                const list = targetsByLevel[lvl];
                return (
                  <div
                    key={lvl}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900">
                        {ORG_LEVEL_LABELS_TH[lvl]}
                      </h4>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {list.length} รายการ
                      </span>
                    </div>

                    {!isApplicable ? (
                      <p className="mt-3 text-xs text-slate-400">
                        Not Applicable — ตัวชี้วัดนี้ไม่ได้เปิดใช้ในระดับนี้
                      </p>
                    ) : list.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">
                        ยังไม่มีการกำหนดค่าเป้าหมายในระดับนี้
                      </p>
                    ) : (
                      <ul className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                        {list.map((t) => (
                          <li key={t.targetId} className="px-3 py-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-800 tabular-nums">
                                พ.ศ. {t.academicYearId}
                              </span>
                              <span className="font-bold text-blue-800 tabular-nums">
                                {formatTargetValueDisplay(
                                  t.targetValue,
                                  indicator.dataType,
                                  t.unitName
                                )}
                              </span>
                            </div>
                            {t.facultyId && (
                              <p className="mt-0.5 truncate text-[11px] text-slate-600">
                                {facultyLookup.get(
                                  `${t.facultyId}_${t.academicYearId}`
                                ) ?? t.facultyId}
                              </p>
                            )}
                            {t.curriculumId && (
                              <p className="truncate text-[11px] text-slate-500">
                                {curriculumLookup.get(
                                  `${t.curriculumId}_${t.academicYearId}`
                                ) ?? t.curriculumId}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      {/* Change History (Admin Only) */}
      {isAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mb-3 flex items-center gap-2">
            <History aria-hidden="true" className="h-4 w-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-900">
              ประวัติการแก้ไขตัวชี้วัดและค่าเป้าหมาย (Change History)
            </h3>
          </div>
          {changeLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
              ยังไม่มีประวัติการเปลี่ยนแปลงสำหรับตัวชี้วัดนี้
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {changeLogs.map((log) => (
                <div key={log.id} className="px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {log.action}
                      </span>
                      <span className="font-medium text-slate-900">
                        {log.summary}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatThaiDateTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    ผู้ดำเนินการ: {log.actorEmail}
                    {log.academicYearId ? ` · ปีการศึกษา ${log.academicYearId}` : ''}
                    {log.level ? ` · ระดับ ${log.level}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
