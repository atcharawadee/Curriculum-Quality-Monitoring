import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Gauge,
  Layers,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  getDefaultFormulaForMethod,
  validateFormulaSyntax,
} from '../../lib/formulaEngine';
import {
  createIndicator,
  createIndicatorCategory,
  createIndicatorUnit,
  listIndicatorCategories,
  listIndicators,
  listIndicatorUnits,
  toggleIndicatorStatus,
  updateIndicator,
} from '../../lib/indicatorTargetService';
import { extractErrorMessageTh } from '../../lib/masterDataService';
import type { ResolvedUserScope, UserProfile } from '../../types/auth';
import {
  BUILT_IN_DATA_TYPES,
  CALCULATION_METHOD_OPTIONS,
  DEFAULT_INDICATOR_CATEGORIES,
  DEFAULT_INDICATOR_UNITS,
  EVALUATION_DIRECTION_OPTIONS,
  ORG_LEVEL_LABELS_TH,
  type CalculationMethod,
  type EvaluationDirection,
  type IndicatorCategoryDoc,
  type IndicatorDoc,
  type IndicatorOrgLevel,
  type IndicatorUnitDoc,
} from '../../types/indicatorTarget';
import { ActiveStatusBadge } from '../masterData/MasterDataShared';
import { IndicatorDetailView } from './IndicatorDetailView';

export interface IndicatorManagementProps {
  currentUser: UserProfile;
  userScope: ResolvedUserScope;
}

const CUSTOM_DATATYPE_KEY = '__CUSTOM_DATATYPE__';

export function IndicatorManagement({
  currentUser,
  userScope,
}: IndicatorManagementProps) {
  const isAdmin = userScope.role === 'admin';

  const [indicators, setIndicators] = useState<IndicatorDoc[]>([]);
  const [storedCategories, setStoredCategories] = useState<
    IndicatorCategoryDoc[]
  >([]);
  const [storedUnits, setStoredUnits] = useState<IndicatorUnitDoc[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters & Grouping
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dataTypeFilter, setDataTypeFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | IndicatorOrgLevel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>(
    'all'
  );
  const [groupByCategory, setGroupByCategory] = useState(false);

  // Detail View State
  const [viewingIndicator, setViewingIndicator] = useState<IndicatorDoc | null>(
    null
  );

  // Add / Edit Indicator Modal State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingIndicator, setEditingIndicator] = useState<IndicatorDoc | null>(
    null
  );

  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategoryId, setFormCategoryId] = useState(
    DEFAULT_INDICATOR_CATEGORIES[0].categoryId
  );
  const [formDataTypeSelect, setFormDataTypeSelect] = useState<string>('Count');
  const [formDataTypeCustom, setFormDataTypeCustom] = useState('');
  const [formUnitId, setFormUnitId] = useState(DEFAULT_INDICATOR_UNITS[0].unitId);
  const [formCalcMethod, setFormCalcMethod] =
    useState<CalculationMethod>('Count');
  const [formFormula, setFormFormula] = useState('COUNT(items)');
  const [formNumeratorLabel, setFormNumeratorLabel] = useState('');
  const [formDenominatorLabel, setFormDenominatorLabel] = useState('');
  const [formDirection, setFormDirection] =
    useState<EvaluationDirection>('HIGHER_IS_BETTER');
  const [formLevels, setFormLevels] = useState<IndicatorOrgLevel[]>([
    'UNIVERSITY',
    'FACULTY',
    'CURRICULUM',
  ]);
  const [formSortOrder, setFormSortOrder] = useState('1');

  // Inline quick-add Category & Unit
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showQuickAddCategory, setShowQuickAddCategory] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [showQuickAddUnit, setShowQuickAddUnit] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [indList, catList, unitList] = await Promise.all([
        listIndicators(),
        listIndicatorCategories(),
        listIndicatorUnits(),
      ]);
      setIndicators(indList);
      setStoredCategories(catList);
      setStoredUnits(unitList);
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถโหลดข้อมูลตัวชี้วัดได้ กรุณาลองใหม่อีกครั้ง')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Merge default Thai categories & units with Firestore custom records (deduplicated by name)
  const mergedCategories = useMemo(() => {
    const list: Array<{ categoryId: string; name: string }> = [
      ...DEFAULT_INDICATOR_CATEGORIES.map((c) => ({
        categoryId: c.categoryId,
        name: c.name,
      })),
    ];
    for (const sc of storedCategories) {
      if (!list.some((item) => item.name === sc.name)) {
        list.push({ categoryId: sc.categoryId, name: sc.name });
      }
    }
    return list;
  }, [storedCategories]);

  const mergedUnits = useMemo(() => {
    const list: Array<{ unitId: string; name: string }> = [
      ...DEFAULT_INDICATOR_UNITS.map((u) => ({
        unitId: u.unitId,
        name: u.name,
      })),
    ];
    for (const su of storedUnits) {
      if (!list.some((item) => item.name === su.name)) {
        list.push({ unitId: su.unitId, name: su.name });
      }
    }
    return list;
  }, [storedUnits]);

  const availableDataTypes = useMemo(() => {
    const set = new Set<string>(BUILT_IN_DATA_TYPES.map((d) => d.value));
    for (const ind of indicators) {
      if (ind.dataType) set.add(ind.dataType);
    }
    return Array.from(set);
  }, [indicators]);

  const filteredIndicators = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return indicators.filter((ind) => {
      if (categoryFilter !== 'ALL' && ind.category !== categoryFilter) {
        return false;
      }
      if (dataTypeFilter !== 'ALL' && ind.dataType !== dataTypeFilter) {
        return false;
      }
      if (
        levelFilter !== 'ALL' &&
        !ind.applicableLevels.includes(levelFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && ind.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ind.indicatorCode.toLowerCase().includes(q) ||
        ind.indicatorName.toLowerCase().includes(q) ||
        ind.indicatorNameEn.toLowerCase().includes(q) ||
        ind.category.toLowerCase().includes(q)
      );
    });
  }, [
    indicators,
    searchQuery,
    categoryFilter,
    dataTypeFilter,
    levelFilter,
    statusFilter,
  ]);

  const groupedIndicators = useMemo(() => {
    const map = new Map<string, IndicatorDoc[]>();
    for (const ind of filteredIndicators) {
      const key = ind.category || 'ไม่ระบุหมวดหมู่';
      if (!map.has(key)) map.set(key, []);
      map.get(key)?.push(ind);
    }
    return Array.from(map.entries());
  }, [filteredIndicators]);

  const formulaLiveCheck = useMemo(() => {
    if (formCalcMethod !== 'CustomFormula') return null;
    return validateFormulaSyntax(formFormula);
  }, [formCalcMethod, formFormula]);

  const openCreateModal = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingIndicator(null);
    setFormCode('');
    setFormName('');
    setFormNameEn('');
    setFormDescription('');
    setFormCategoryId(mergedCategories[0]?.categoryId ?? '');
    setFormDataTypeSelect('Count');
    setFormDataTypeCustom('');
    setFormUnitId(mergedUnits[0]?.unitId ?? '');
    setFormCalcMethod('Count');
    setFormFormula(getDefaultFormulaForMethod('Count'));
    setFormNumeratorLabel('');
    setFormDenominatorLabel('');
    setFormDirection('HIGHER_IS_BETTER');
    setFormLevels(['UNIVERSITY', 'FACULTY', 'CURRICULUM']);
    setFormSortOrder(String(indicators.length + 1));
    setShowQuickAddCategory(false);
    setShowQuickAddUnit(false);
    setShowFormModal(true);
  };

  const openEditModal = (ind: IndicatorDoc) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setViewingIndicator(null);
    setEditingIndicator(ind);
    setFormCode(ind.indicatorCode);
    setFormName(ind.indicatorName);
    setFormNameEn(ind.indicatorNameEn);
    setFormDescription(ind.description);

    const matchedCat = mergedCategories.find(
      (c) => c.categoryId === ind.categoryId || c.name === ind.category
    );
    setFormCategoryId(matchedCat?.categoryId ?? mergedCategories[0]?.categoryId ?? '');

    if (BUILT_IN_DATA_TYPES.some((d) => d.value === ind.dataType)) {
      setFormDataTypeSelect(ind.dataType);
      setFormDataTypeCustom('');
    } else {
      setFormDataTypeSelect(CUSTOM_DATATYPE_KEY);
      setFormDataTypeCustom(ind.dataType);
    }

    const matchedUnit = mergedUnits.find(
      (u) => u.unitId === ind.unitId || u.name === ind.unit
    );
    setFormUnitId(matchedUnit?.unitId ?? mergedUnits[0]?.unitId ?? '');
    setFormCalcMethod(ind.calculationMethod);
    setFormFormula(ind.formula);
    setFormNumeratorLabel(ind.numeratorLabel);
    setFormDenominatorLabel(ind.denominatorLabel);
    setFormDirection(ind.direction);
    setFormLevels([...ind.applicableLevels]);
    setFormSortOrder(String(ind.sortOrder));
    setShowQuickAddCategory(false);
    setShowQuickAddUnit(false);
    setShowFormModal(true);
  };

  const toggleLevelCheckbox = (lvl: IndicatorOrgLevel) => {
    setFormLevels((prev) =>
      prev.includes(lvl) ? prev.filter((item) => item !== lvl) : [...prev, lvl]
    );
  };

  const handleQuickCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await createIndicatorCategory(currentUser, {
        name: newCategoryName.trim(),
      });
      setStoredCategories((prev) => [...prev, created]);
      setFormCategoryId(created.categoryId);
      setNewCategoryName('');
      setShowQuickAddCategory(false);
    } catch (err) {
      setErrorMessage(extractErrorMessageTh(err, 'ไม่สามารถเพิ่มหมวดหมู่ใหม่ได้'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickCreateUnit = async () => {
    if (!newUnitName.trim()) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await createIndicatorUnit(currentUser, {
        name: newUnitName.trim(),
      });
      setStoredUnits((prev) => [...prev, created]);
      setFormUnitId(created.unitId);
      setNewUnitName('');
      setShowQuickAddUnit(false);
    } catch (err) {
      setErrorMessage(extractErrorMessageTh(err, 'ไม่สามารถเพิ่มหน่วยนับใหม่ได้'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitIndicator = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const selectedCat = mergedCategories.find(
        (c) => c.categoryId === formCategoryId
      );
      const selectedUnit = mergedUnits.find((u) => u.unitId === formUnitId);
      const resolvedDataType =
        formDataTypeSelect === CUSTOM_DATATYPE_KEY
          ? formDataTypeCustom.trim()
          : formDataTypeSelect;

      const payload = {
        indicatorCode: formCode,
        indicatorName: formName,
        indicatorNameEn: formNameEn,
        description: formDescription,
        categoryId: selectedCat?.categoryId ?? 'CAT_GENERAL',
        category: selectedCat?.name ?? 'ทั่วไป',
        dataType: resolvedDataType,
        unitId: selectedUnit?.unitId ?? 'UNIT_CUSTOM',
        unit: selectedUnit?.name ?? 'หน่วย',
        calculationMethod: formCalcMethod,
        formula: formFormula,
        numeratorLabel: formNumeratorLabel,
        denominatorLabel: formDenominatorLabel,
        direction: formDirection,
        applicableLevels: formLevels,
        sortOrder: Number(formSortOrder) || 0,
      };

      if (!editingIndicator) {
        await createIndicator(currentUser, payload);
        setSuccessMessage(
          `สร้างตัวชี้วัดใหม่ "${payload.indicatorName.trim()}" เรียบร้อยแล้ว`
        );
      } else {
        await updateIndicator(currentUser, editingIndicator.indicatorId, payload);
        setSuccessMessage(
          `บันทึกการแก้ไขตัวชี้วัด "${payload.indicatorName.trim()}" เรียบร้อยแล้ว (Stable ID คงเดิม)`
        );
      }
      setShowFormModal(false);
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถบันทึกข้อมูลตัวชี้วัดได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (ind: IndicatorDoc) => {
    if (!isAdmin) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const nextStatus = ind.status === 'active' ? 'inactive' : 'active';
    try {
      await toggleIndicatorStatus(currentUser, ind.indicatorId, nextStatus);
      setSuccessMessage(
        `${nextStatus === 'active' ? 'เปิดใช้งาน' : 'ปิดใช้งาน (Soft Delete)'} ตัวชี้วัด ${ind.indicatorCode} เรียบร้อยแล้ว (ข้อมูลย้อนหลังยังคงเดิม)`
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        extractErrorMessageTh(err, 'ไม่สามารถเปลี่ยนสถานะตัวชี้วัดได้')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (viewingIndicator) {
    return (
      <IndicatorDetailView
        indicator={viewingIndicator}
        userScope={userScope}
        onBack={() => setViewingIndicator(null)}
        onEdit={isAdmin ? openEditModal : undefined}
      />
    );
  }

  const renderIndicatorRow = (ind: IndicatorDoc) => (
    <tr
      key={ind.indicatorId}
      className="transition-colors hover:bg-slate-50/70"
    >
      <td className="px-4 py-3.5 text-center font-semibold text-slate-600 tabular-nums">
        {ind.sortOrder}
      </td>
      <td className="px-4 py-3.5">
        <span className="font-mono text-xs font-semibold text-blue-900">
          {ind.indicatorCode}
        </span>
        <p className="font-mono text-[10px] text-slate-400">
          {ind.indicatorId}
        </p>
      </td>
      <td className="px-4 py-3.5">
        <p className="font-medium text-slate-900">{ind.indicatorName}</p>
        {ind.indicatorNameEn && (
          <p className="text-xs text-slate-500">{ind.indicatorNameEn}</p>
        )}
      </td>
      <td className="px-4 py-3.5 text-xs text-slate-700">{ind.category}</td>
      <td className="px-4 py-3.5 text-xs">
        <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
          {ind.dataType}
        </span>
      </td>
      <td className="px-4 py-3.5 text-xs text-slate-700">{ind.unit}</td>
      <td className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1">
          {ind.applicableLevels.map((lvl) => (
            <span
              key={lvl}
              className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-900"
            >
              {lvl === 'UNIVERSITY'
                ? 'มหาวิทยาลัย'
                : lvl === 'FACULTY'
                  ? 'คณะ'
                  : 'หลักสูตร'}
            </span>
          ))}
        </div>
      </td>
      <td className="px-4 py-3.5">
        <ActiveStatusBadge isActive={ind.status === 'active'} />
      </td>
      <td className="px-4 py-3.5">
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setViewingIndicator(ind)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Eye aria-hidden="true" className="h-3.5 w-3.5" />
            <span>ดูรายละเอียด</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(ind)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                <span>แก้ไข</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleToggleStatus(ind)}
                className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                  ind.status === 'active'
                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <Power aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{ind.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</span>
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            <Gauge aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการตัวชี้วัดคุณภาพหลักสูตร (Indicator Management)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              กำหนดตัวชี้วัดแบบยืดหยุ่นด้วย Stable ID รองรับ Data Type, หน่วยนับ, สูตรคำนวณปลอดภัย, ทิศทางประเมิน และระดับการใช้งาน (มหาวิทยาลัย / คณะ / หลักสูตร)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setGroupByCategory((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              groupByCategory
                ? 'border-teal-300 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{groupByCategory ? 'แสดงแบบจัดกลุ่มหมวดหมู่' : 'จัดกลุ่มตามหมวดหมู่'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>รีเฟรช</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>เพิ่มตัวชี้วัด</span>
            </button>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
          โหมดอ่านอย่างเดียว (Read-Only): ท่านสามารถดูรายการตัวชี้วัด สูตรคำนวณ และเกณฑ์การประเมินได้ การเพิ่ม/แก้ไข/ปิดใช้งานจำกัดเฉพาะผู้ดูแลระบบ (Admin)
        </div>
      )}

      {/* Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหารหัส / ชื่อตัวชี้วัด..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="กรองตามหมวดหมู่"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
        >
          <option value="ALL">ทุกหมวดหมู่</option>
          {mergedCategories.map((c) => (
            <option key={c.categoryId} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="กรองตามประเภทข้อมูล"
          value={dataTypeFilter}
          onChange={(e) => setDataTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
        >
          <option value="ALL">ทุกประเภทข้อมูล</option>
          {availableDataTypes.map((dt) => (
            <option key={dt} value={dt}>
              {dt}
            </option>
          ))}
        </select>

        <select
          aria-label="กรองตามระดับการใช้งาน"
          value={levelFilter}
          onChange={(e) =>
            setLevelFilter(e.target.value as 'ALL' | IndicatorOrgLevel)
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
        >
          <option value="ALL">ทุกระดับการใช้งาน</option>
          <option value="UNIVERSITY">ระดับมหาวิทยาลัย (University)</option>
          <option value="FACULTY">ระดับคณะ (Faculty)</option>
          <option value="CURRICULUM">ระดับหลักสูตร (Curriculum)</option>
        </select>

        <select
          aria-label="กรองตามสถานะ"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
        >
          <option value="all">ทุกสถานะ</option>
          <option value="active">Active (ใช้งาน)</option>
          <option value="inactive">Inactive (ปิดใช้งาน)</option>
        </select>
      </div>

      {/* Data Table (Flat or Grouped by Category) */}
      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
          กำลังโหลดรายการตัวชี้วัดจาก Firestore...
        </div>
      ) : filteredIndicators.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
          ยังไม่มีรายการตัวชี้วัดที่ตรงตามเงื่อนไข
          {isAdmin && ' — คลิกปุ่ม "+ เพิ่มตัวชี้วัด" เพื่อสร้างตัวชี้วัดรายการแรก'}
        </div>
      ) : !groupByCategory ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              รายการตัวชี้วัดทั้งหมด ({filteredIndicators.length} รายการ)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-center">ลำดับ</th>
                  <th className="px-4 py-3">รหัสตัวชี้วัด</th>
                  <th className="px-4 py-3">ชื่อตัวชี้วัด</th>
                  <th className="px-4 py-3">หมวดหมู่</th>
                  <th className="px-4 py-3">ประเภทข้อมูล</th>
                  <th className="px-4 py-3">หน่วยนับ</th>
                  <th className="px-4 py-3">ระดับการใช้งาน</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredIndicators.map(renderIndicatorRow)}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {groupedIndicators.map(([categoryName, list]) => (
            <section
              key={categoryName}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-5 py-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {categoryName}
                </h3>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {list.length} ตัวชี้วัด
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 text-center">ลำดับ</th>
                      <th className="px-4 py-2.5">รหัสตัวชี้วัด</th>
                      <th className="px-4 py-2.5">ชื่อตัวชี้วัด</th>
                      <th className="px-4 py-2.5">หมวดหมู่</th>
                      <th className="px-4 py-2.5">ประเภทข้อมูล</th>
                      <th className="px-4 py-2.5">หน่วยนับ</th>
                      <th className="px-4 py-2.5">ระดับการใช้งาน</th>
                      <th className="px-4 py-2.5">สถานะ</th>
                      <th className="px-4 py-2.5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {list.map(renderIndicatorRow)}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT INDICATOR ==================== */}
      {showFormModal && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingIndicator ? 'แก้ไขตัวชี้วัด' : 'เพิ่มตัวชี้วัดใหม่'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingIndicator
                    ? `แก้ไขตัวชี้วัด ${editingIndicator.indicatorCode}`
                    : 'เพิ่มตัวชี้วัดใหม่'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingIndicator
                    ? `Stable ID: ${editingIndicator.indicatorId} (รหัสอ้างอิงภายในจะไม่เปลี่ยนแปลง)`
                    : 'ระบบจะสร้าง Stable ID อัตโนมัติ (ไม่ใช้ชื่อหรือรหัสเป็น Document ID)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitIndicator(e)}
              className="mt-4 space-y-5"
            >
              {/* Row 1: Code, SortOrder, Category */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสตัวชี้วัด (Indicator Code) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="เช่น KPI-RES-01"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ลำดับการแสดงผล (Sort Order)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      หมวดหมู่ตัวชี้วัด <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddCategory((v) => !v)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      + หมวดหมู่ใหม่
                    </button>
                  </div>
                  <select
                    required
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {mergedCategories.map((c) => (
                      <option key={c.categoryId} value={c.categoryId}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {showQuickAddCategory && (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="ชื่อหมวดหมู่ใหม่..."
                        className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleQuickCreateCategory()}
                        className="rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        เพิ่ม
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Names */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อตัวชี้วัด (ภาษาไทย) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="เช่น จำนวนผลงานวิจัยและงานสร้างสรรค์"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อตัวชี้วัด (ภาษาอังกฤษ - ถ้ามี)
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={formNameEn}
                    onChange={(e) => setFormNameEn(e.target.value)}
                    placeholder="e.g. Number of Research Publications"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Row 3: Data Type & Unit */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ประเภทข้อมูล (Data Type) <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formDataTypeSelect}
                    onChange={(e) => setFormDataTypeSelect(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {BUILT_IN_DATA_TYPES.map((dt) => (
                      <option key={dt.value} value={dt.value}>
                        {dt.labelTh}
                      </option>
                    ))}
                    <option value={CUSTOM_DATATYPE_KEY}>
                      อื่น ๆ (ระบุประเภทข้อมูลเพิ่มเติม)
                    </option>
                  </select>
                  {formDataTypeSelect === CUSTOM_DATATYPE_KEY && (
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={formDataTypeCustom}
                      onChange={(e) => setFormDataTypeCustom(e.target.value)}
                      placeholder="ระบุชื่อประเภทข้อมูลใหม่..."
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      หน่วยนับ (Unit) <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddUnit((v) => !v)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      + หน่วยนับใหม่
                    </button>
                  </div>
                  <select
                    required
                    value={formUnitId}
                    onChange={(e) => setFormUnitId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {mergedUnits.map((u) => (
                      <option key={u.unitId} value={u.unitId}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  {showQuickAddUnit && (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        value={newUnitName}
                        onChange={(e) => setNewUnitName(e.target.value)}
                        placeholder="ชื่อหน่วยนับใหม่..."
                        className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleQuickCreateUnit()}
                        className="rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        เพิ่ม
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 4: Applicable Levels (Explicit Multi-Select, Never Inferred) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold text-slate-800">
                  ระดับการใช้งานตัวชี้วัด (Applicable Levels){' '}
                  <span className="text-rose-600">*</span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  เลือกอย่างน้อย 1 ระดับ (สามารถเลือกได้มากกว่าหนึ่งระดับ และระบบจะไม่คาดเดาระดับจากชื่อตัวชี้วัด)
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {(
                    ['UNIVERSITY', 'FACULTY', 'CURRICULUM'] as IndicatorOrgLevel[]
                  ).map((lvl) => {
                    const checked = formLevels.includes(lvl);
                    return (
                      <label
                        key={lvl}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLevelCheckbox(lvl)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-700"
                        />
                        <span>{ORG_LEVEL_LABELS_TH[lvl]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Row 5: Calculation Method, Safe Formula & Evaluation Direction */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    วิธีคำนวณ (Calculation Method){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formCalcMethod}
                    onChange={(e) => {
                      const next = e.target.value as CalculationMethod;
                      setFormCalcMethod(next);
                      setFormFormula(getDefaultFormulaForMethod(next));
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {CALCULATION_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.labelTh}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    ทิศทางการประเมินผล (Evaluation Direction){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formDirection}
                    onChange={(e) =>
                      setFormDirection(e.target.value as EvaluationDirection)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {EVALUATION_DIRECTION_OPTIONS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.labelTh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Numerator / Denominator for Percentage or Ratio */}
              {(formCalcMethod === 'Percentage' ||
                formCalcMethod === 'Ratio') && (
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      ตัวตั้ง (Numerator) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      value={formNumeratorLabel}
                      onChange={(e) => setFormNumeratorLabel(e.target.value)}
                      placeholder="เช่น จำนวนบัณฑิตที่ได้งานทำ"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      ตัวหาร (Denominator) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={150}
                      value={formDenominatorLabel}
                      onChange={(e) => setFormDenominatorLabel(e.target.value)}
                      placeholder="เช่น จำนวนบัณฑิตที่ตอบแบบสำรวจทั้งหมด"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Formula Field */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  สูตรคำนวณ (Safe Formula Engine — ไม่อนุญาตให้รัน JavaScript)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={formFormula}
                  onChange={(e) => setFormFormula(e.target.value)}
                  placeholder="เช่น (numerator / denominator) * 100 หรือ ROUND(SUM(a, b) / total * 100, 2)"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
                {formCalcMethod === 'CustomFormula' && formulaLiveCheck && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${
                      formulaLiveCheck.valid
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {formulaLiveCheck.valid
                      ? `สูตรถูกต้องปลอดภัย (ตัวแปรที่ตรวจพบ: ${formulaLiveCheck.variables.join(', ') || 'ไม่มี'})`
                      : formulaLiveCheck.errorTh}
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  คำอธิบายและเกณฑ์นิยามเพิ่มเติม
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    formLevels.length === 0 ||
                    (formCalcMethod === 'CustomFormula' &&
                      Boolean(formulaLiveCheck && !formulaLiveCheck.valid))
                  }
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'กำลังบันทึก...'
                    : editingIndicator
                      ? 'บันทึกการแก้ไขตัวชี้วัด'
                      : 'สร้างตัวชี้วัดใหม่'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
