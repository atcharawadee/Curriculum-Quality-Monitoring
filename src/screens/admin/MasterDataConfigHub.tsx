import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  getMasterDataHubCounts,
  getPreClosureValidationSummary,
} from '../../lib/adminService';
import { listAcademicYears } from '../../lib/masterDataService';
import type { NavigationSectionId } from '../../types/curriculum';
import type { AcademicYearDoc } from '../../types/masterData';
import type { PreClosureValidationSummary } from '../../types/module8';

interface MasterDataConfigHubProps {
  onNavigate: (sectionId: NavigationSectionId) => void;
}

const MASTER_DATA_CARDS: Array<{
  key: string;
  titleTH: string;
  collectionName: string;
  targetSection: NavigationSectionId;
  moduleTag: string;
}> = [
  {
    key: 'academicYears',
    titleTH: 'ปีการศึกษา (พ.ศ.) และการปิดปี',
    collectionName: 'academicYears',
    targetSection: 'master-years',
    moduleTag: 'Module 3',
  },
  {
    key: 'faculties',
    titleTH: 'ข้อมูลหลักคณะ (Faculties)',
    collectionName: 'faculties',
    targetSection: 'master-faculties',
    moduleTag: 'Module 3',
  },
  {
    key: 'curricula',
    titleTH: 'ข้อมูลหลักหลักสูตร (Curricula)',
    collectionName: 'curricula',
    targetSection: 'master-curricula',
    moduleTag: 'Module 3',
  },
  {
    key: 'instructors',
    titleTH: 'ทะเบียนอาจารย์ประจำหลักสูตร',
    collectionName: 'instructors',
    targetSection: 'master-instructors',
    moduleTag: 'Module 3',
  },
  {
    key: 'indicators',
    titleTH: 'ตัวชี้วัดคุณภาพการศึกษา',
    collectionName: 'indicators',
    targetSection: 'indicator-management',
    moduleTag: 'Module 4',
  },
  {
    key: 'indicator_categories',
    titleTH: 'หมวดหมู่ตัวชี้วัด',
    collectionName: 'indicator_categories',
    targetSection: 'indicator-management',
    moduleTag: 'Module 4',
  },
  {
    key: 'indicator_units',
    titleTH: 'หน่วยนับตัวชี้วัด',
    collectionName: 'indicator_units',
    targetSection: 'indicator-management',
    moduleTag: 'Module 4',
  },
  {
    key: 'performance_reporting_periods',
    titleTH: 'รอบการรายงานผลดำเนินงาน',
    collectionName: 'performance_reporting_periods',
    targetSection: 'performance-recording',
    moduleTag: 'Module 5',
  },
  {
    key: 'evidence_categories',
    titleTH: 'หมวดหมู่เอกสารหลักฐาน',
    collectionName: 'evidence_categories',
    targetSection: 'evidence-management',
    moduleTag: 'Module 6',
  },
  {
    key: 'publication_categories',
    titleTH: 'ประเภทผลงานวิจัยและตีพิมพ์',
    collectionName: 'publication_categories',
    targetSection: 'reports',
    moduleTag: 'Module 7',
  },
];

export const MasterDataConfigHub: React.FC<MasterDataConfigHubProps> = ({
  onNavigate,
}) => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [years, setYears] = useState<AcademicYearDoc[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [preClosure, setPreClosure] =
    useState<PreClosureValidationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingYear, setCheckingYear] = useState(false);

  const loadHub = useCallback(async () => {
    setLoading(true);
    try {
      const [c, ys] = await Promise.all([
        getMasterDataHubCounts(),
        listAcademicYears(),
      ]);
      setCounts(c);
      const sorted = [...ys].sort((a, b) => b.year - a.year);
      setYears(sorted);
      const openYear =
        sorted.find((y) => y.status === 'Open' || y.status === 'Reopened') ??
        sorted[0];
      if (openYear) {
        setSelectedYearId(openYear.academicYearId);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  useEffect(() => {
    if (!selectedYearId) {
      setPreClosure(null);
      return;
    }
    let cancelled = false;
    setCheckingYear(true);
    void getPreClosureValidationSummary(selectedYearId)
      .then((res) => {
        if (!cancelled) setPreClosure(res);
      })
      .finally(() => {
        if (!cancelled) setCheckingYear(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedYearId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        กำลังโหลดภาพรวมข้อมูลหลักและสถานะความพร้อมก่อนปิดปีการศึกษา...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Academic Year Pre-Closure Validation */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                ตรวจสอบความพร้อมก่อนปิดปีการศึกษา (Academic Year Pre-Closure Validation)
              </h2>
              <p className="text-xs text-slate-500">
                ตรวจสอบรายการบันทึกผลที่ยังไม่ยืนยันและเอกสารหลักฐานที่รอตรวจ ก่อนดำเนินการปิดปีการศึกษาทั้งปีใน Module 3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-indigo-500 focus:outline-none"
            >
              {years.map((y) => (
                <option key={y.academicYearId} value={y.academicYearId}>
                  ปีการศึกษา พ.ศ. {y.year} ({y.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate('master-years')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              ไปหน้าปิด/เปิดปีการศึกษา
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {checkingYear || !preClosure ? (
          <div className="py-6 text-center text-xs text-slate-500">
            กำลังตรวจสอบรายการค้างในปีการศึกษา พ.ศ. {selectedYearId}...
          </div>
        ) : (
          <div className="space-y-3">
            <div
              className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs font-medium ${
                preClosure.isReadyToClose
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {preClosure.isReadyToClose ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    ปีการศึกษา พ.ศ. {preClosure.academicYearId} ไม่มีรายการค้างส่งหรือรอตรวจสอบ พร้อมสำหรับการพิจารณาปิดปีการศึกษาทั้งปี
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    พบรายการที่ยังไม่เสร็จสมบูรณ์ในปีการศึกษา พ.ศ. {preClosure.academicYearId} กรุณาตรวจสอบรายการค้างด้านล่างก่อนปิดปีการศึกษา
                  </span>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">บันทึกผลยืนยันแล้ว (Submitted)</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {preClosure.submittedPerformanceCount} / {preClosure.totalPerformanceRecords}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">บันทึกผลค้าง (Draft / Pending / Returned)</div>
                <div className="text-lg font-bold text-amber-700 mt-0.5 tabular-nums">
                  {preClosure.draftPerformanceCount +
                    preClosure.pendingReviewPerformanceCount +
                    preClosure.returnedPerformanceCount}
                </div>
                <div className="text-[11px] text-slate-500">
                  Draft {preClosure.draftPerformanceCount} · Pending{' '}
                  {preClosure.pendingReviewPerformanceCount} · Returned{' '}
                  {preClosure.returnedPerformanceCount}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">เอกสารหลักฐานตรวจแล้ว (Verified/Archived)</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {preClosure.verifiedEvidenceCount} / {preClosure.totalEvidenceDocs}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">หลักฐานรอตรวจ / ส่งคืน / ร่าง</div>
                <div className="text-lg font-bold text-rose-700 mt-0.5 tabular-nums">
                  {preClosure.pendingVerificationEvidenceCount +
                    preClosure.returnedEvidenceCount +
                    preClosure.draftEvidenceCount}
                </div>
                <div className="text-[11px] text-slate-500">
                  รอตรวจ {preClosure.pendingVerificationEvidenceCount} · ส่งคืน{' '}
                  {preClosure.returnedEvidenceCount} · ร่าง {preClosure.draftEvidenceCount}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Master Data Configuration Hub */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                ศูนย์กลางการจัดการข้อมูลหลักและหมวดหมู่ (Master Data Configuration Hub)
              </h2>
              <p className="text-xs text-slate-500">
                เชื่อมโยงตรงไปยังคอลเลกชันข้อมูลหลักเดิมของ Module 3–7 โดยไม่สร้างตารางซ้ำซ้อน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadHub()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            อัปเดตจำนวน
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MASTER_DATA_CARDS.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={() => onNavigate(card.targetSection)}
              className="text-left p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {card.moduleTag}
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
              </div>
              <div className="text-xs font-semibold text-slate-900 mt-2">
                {card.titleTH}
              </div>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-[11px] font-mono text-slate-400">
                  {card.collectionName}
                </span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {(counts[card.key] ?? 0).toLocaleString()}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
