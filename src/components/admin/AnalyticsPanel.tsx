import React, { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  APPLY_TYPES_M1,
  APPLY_TYPES_M4,
  LevelOption,
  NO_TRACK_LABEL,
  SCHOOL_INFO,
  StudentRecord,
  TRACK_OPTIONS_M1,
  TRACK_OPTIONS_M4,
} from '../../types';

interface AnalyticsPanelProps {
  students: StudentRecord[];
  onJumpToList?: (filter: { level?: string; track?: string }) => void;
}

interface GroupStat {
  label: string;
  total: number;
  pending: number;
  verified: number;
  revision: number;
  admitted: number;
  inStep2: number;
}

function summarizeGroup(label: string, list: StudentRecord[]): GroupStat {
  return {
    label,
    total: list.length,
    pending: list.filter((s) => s.Status_S1 === 'รอตรวจสอบ').length,
    verified: list.filter((s) => s.Status_S1 === 'ผ่านการตรวจสอบ').length,
    revision: list.filter((s) => s.Status_S1 === 'ต้องแก้ไขเอกสาร').length,
    admitted: list.filter((s) => s.AdmissionResult === 'ผ่านการคัดเลือก (ตัวจริง)').length,
    inStep2: list.filter((s) => Boolean(s.SubmittedAt_S2)).length,
  };
}

function buildOrderedGroups(
  list: StudentRecord[],
  field: 'ApplyType' | 'TrackChoice',
  orderedKeys: string[]
): GroupStat[] {
  const buckets = new Map<string, StudentRecord[]>();
  orderedKeys.forEach((k) => buckets.set(k, []));
  list.forEach((s) => {
    const key = (s[field] || '').trim() || 'ไม่ระบุ';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(s);
  });
  return Array.from(buckets.entries()).map(([label, items]) => summarizeGroup(label, items));
}

function pct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ students, onJumpToList }) => {
  const stats = useMemo(() => {
    const m1 = students.filter((s) => s.Level === 'ม.1');
    const m4 = students.filter((s) => s.Level === 'ม.4');

    const levelSummary: Array<{ level: LevelOption; stat: GroupStat }> = [
      { level: 'ม.1', stat: summarizeGroup('มัธยมศึกษาปีที่ 1 (ม.1)', m1) },
      { level: 'ม.4', stat: summarizeGroup('มัธยมศึกษาปีที่ 4 (ม.4)', m4) },
    ];

    const m1ByZone = buildOrderedGroups(m1, 'ApplyType', APPLY_TYPES_M1);
    const m4ByZone = buildOrderedGroups(m4, 'ApplyType', APPLY_TYPES_M4);

    const m1ByTrack = buildOrderedGroups(m1, 'TrackChoice', TRACK_OPTIONS_M1);
    const m4ByTrack = buildOrderedGroups(m4, 'TrackChoice', [
      ...TRACK_OPTIONS_M4,
      NO_TRACK_LABEL,
    ]);

    // แยกตามอำเภอ (เฉพาะผู้กรอกข้อมูลขั้นที่ 2 แล้ว)
    const districtMap = new Map<string, { m1: number; m4: number }>();
    students.forEach((s) => {
      const district = (s.District || '').trim();
      if (!district) return;
      const province = (s.Province || '').trim();
      const key = province ? `${district} (${province})` : district;
      const cur = districtMap.get(key) || { m1: 0, m4: 0 };
      if (s.Level === 'ม.1') cur.m1 += 1;
      else cur.m4 += 1;
      districtMap.set(key, cur);
    });
    const byDistrict = Array.from(districtMap.entries())
      .map(([name, c]) => ({ name, m1: c.m1, m4: c.m4, total: c.m1 + c.m4 }))
      .sort((a, b) => b.total - a.total);

    // โรงเรียนเดิม Top 10
    const schoolMap = new Map<string, { m1: number; m4: number }>();
    students.forEach((s) => {
      const school = (s.PrevSchool || '').trim() || 'ไม่ระบุโรงเรียนเดิม';
      const cur = schoolMap.get(school) || { m1: 0, m4: 0 };
      if (s.Level === 'ม.1') cur.m1 += 1;
      else cur.m4 += 1;
      schoolMap.set(school, cur);
    });
    const topSchools = Array.from(schoolMap.entries())
      .map(([name, c]) => ({ name, m1: c.m1, m4: c.m4, total: c.m1 + c.m4 }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    // สรุปเพศแยก ม.
    const countGender = (list: StudentRecord[]) => ({
      male: list.filter((s) => s.Gender === 'ชาย').length,
      female: list.filter((s) => s.Gender === 'หญิง').length,
      other: list.filter((s) => s.Gender !== 'ชาย' && s.Gender !== 'หญิง').length,
    });

    return {
      total: students.length,
      m1Count: m1.length,
      m4Count: m4.length,
      levelSummary,
      m1ByZone,
      m4ByZone,
      m1ByTrack,
      m4ByTrack,
      byDistrict,
      topSchools,
      m1Gender: countGender(m1),
      m4Gender: countGender(m4),
    };
  }, [students]);

  const handleExportSummaryCSV = () => {
    const csvRows: string[][] = [
      ['หมวดหมู่', 'ระดับชั้น', 'รายการ', 'รวม (คน)', 'รอตรวจสอบ', 'ผ่านตรวจสอบ', 'ต้องแก้ไข', 'ผ่านคัดเลือก (ตัวจริง)'],
    ];
    stats.m1ByZone.forEach((g) => {
      csvRows.push([
        'เขตพื้นที่/ประเภทการสมัคร',
        'ม.1',
        g.label,
        String(g.total),
        String(g.pending),
        String(g.verified),
        String(g.revision),
        String(g.admitted),
      ]);
    });
    stats.m4ByZone.forEach((g) => {
      csvRows.push([
        'เขตพื้นที่/ประเภทการสมัคร',
        'ม.4',
        g.label,
        String(g.total),
        String(g.pending),
        String(g.verified),
        String(g.revision),
        String(g.admitted),
      ]);
    });
    stats.m1ByTrack.forEach((g) => {
      csvRows.push([
        'แผนการเรียน',
        'ม.1',
        g.label,
        String(g.total),
        String(g.pending),
        String(g.verified),
        String(g.revision),
        String(g.admitted),
      ]);
    });
    stats.m4ByTrack.forEach((g) => {
      csvRows.push([
        'แผนการเรียน',
        'ม.4',
        g.label,
        String(g.total),
        String(g.pending),
        String(g.verified),
        String(g.revision),
        String(g.admitted),
      ]);
    });

    const escapeCell = (v: string) => {
      if (/[",\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
      return v;
    };
    const content = '\uFEFF' + csvRows.map((r) => r.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanu_admissions_summary_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderBarRows = (
    title: string,
    subtitle: string,
    groups: GroupStat[],
    totalInLevel: number,
    barColor: string
  ) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[#4B236E]">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <span className="text-xs font-medium text-slate-600 tabular-nums shrink-0">
          รวม {totalInLevel} คน
        </span>
      </div>

      <div className="space-y-3.5">
        {groups.map((g) => {
          const share = pct(g.total, totalInLevel);
          return (
            <div key={g.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="text-slate-800 font-medium truncate">{g.label}</span>
                <span className="text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                  <strong className="text-slate-900">{g.total}</strong> คน ({share}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#F5F0FA] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.max(g.total > 0 ? 3 : 0, share)}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                <span>รอตรวจ {g.pending}</span>
                <span>ผ่าน {g.verified}</span>
                {g.revision > 0 && <span className="text-rose-700">แก้ไข {g.revision}</span>}
                <span className="text-emerald-700">ตัวจริง {g.admitted}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="space-y-6 animate-soft-enter">
      {/* Header & Export */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#4B236E]">
            สารสนเทศสรุปยอดรับสมัครนักเรียน
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SCHOOL_INFO.name} · ปีการศึกษา {SCHOOL_INFO.academicYear} · คำนวณจากข้อมูลจริงทั้งหมด{' '}
            <span className="tabular-nums font-medium text-slate-700">{stats.total}</span> รายการ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์รายงาน</span>
          </button>
          <button
            type="button"
            onClick={handleExportSummaryCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            <span>Export สรุป CSV</span>
          </button>
        </div>
      </div>

      {/* Breakdown by Level (ม.1 / ม.4) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stats.levelSummary.map(({ level, stat }) => {
          const gender = level === 'ม.1' ? stats.m1Gender : stats.m4Gender;
          const share = pct(stat.total, stats.total);
          return (
            <div
              key={level}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#7C4BA6]">{stat.label}</p>
                  <p className="text-3xl sm:text-4xl font-semibold text-slate-900 mt-1 tabular-nums">
                    {stat.total}
                    <span className="text-sm font-normal text-slate-500 ml-1.5">
                      คน ({share}%)
                    </span>
                  </p>
                </div>
                {onJumpToList && (
                  <button
                    type="button"
                    onClick={() => onJumpToList({ level })}
                    className="no-print text-xs font-medium text-[#4B236E] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    ดูรายชื่อ {level}
                  </button>
                )}
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#F5F0FA] overflow-hidden">
                <div
                  className={`h-full rounded-full ${level === 'ม.1' ? 'bg-[#4B236E]' : 'bg-[#7C4BA6]'}`}
                  style={{ width: `${Math.max(stat.total > 0 ? 4 : 0, share)}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs tabular-nums">
                <div>
                  <p className="text-slate-500">รอตรวจขั้น 1</p>
                  <p className="font-semibold text-amber-800 text-sm mt-0.5">{stat.pending}</p>
                </div>
                <div>
                  <p className="text-slate-500">ผ่านขั้น 1</p>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">{stat.verified}</p>
                </div>
                <div>
                  <p className="text-slate-500">ตัวจริง</p>
                  <p className="font-semibold text-emerald-700 text-sm mt-0.5">{stat.admitted}</p>
                </div>
                <div>
                  <p className="text-slate-500">มอบตัวขั้น 2</p>
                  <p className="font-semibold text-[#4B236E] text-sm mt-0.5">{stat.inStep2}</p>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 tabular-nums">
                สัดส่วนเพศ: ชาย {gender.male} · หญิง {gender.female}
                {gender.other > 0 ? ` · ไม่ระบุ/อื่นๆ ${gender.other}` : ''}
              </p>
            </div>
          );
        })}
      </div>

      {/* Breakdown by Zone / ApplyType */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderBarRows(
          'ม.1 แยกตามเขตพื้นที่บริการ / ประเภทการสมัคร',
          'แสดงจำนวนผู้สมัครในเขต นอกเขต ความสามารถพิเศษ และโควตา',
          stats.m1ByZone,
          stats.m1Count,
          'bg-[#4B236E]'
        )}
        {renderBarRows(
          'ม.4 แยกตามประเภทการสมัคร / โควตา',
          'แสดงสัดส่วนโควตานักเรียนเดิม สอบคัดเลือก และความสามารถพิเศษ',
          stats.m4ByZone,
          stats.m4Count,
          'bg-[#7C4BA6]'
        )}
      </div>

      {/* Breakdown by Track */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderBarRows(
          'ม.1 แยกตามแผนการเรียน',
          'เทียบจำนวนผู้สมัครแต่ละแผนการเรียน',
          stats.m1ByTrack,
          stats.m1Count,
          'bg-[#4B236E]'
        )}
        {renderBarRows(
          'ม.4 แยกตามแผนการเรียน (อันดับที่ 1)',
          'รอบทั่วไปนับตามแผนอันดับที่ 1 และแยกกลุ่มโควตา (ไม่ต้องเลือกแผน)',
          stats.m4ByTrack,
          stats.m4Count,
          'bg-[#7C4BA6]'
        )}
      </div>

      {/* District (from Step 2 address) & Top Previous Schools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h3 className="text-sm sm:text-base font-semibold text-[#4B236E]">
              แยกตามอำเภอ/จังหวัด (จากที่อยู่ขั้นที่ 2)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              นับเฉพาะนักเรียนที่บันทึกข้อมูลทะเบียนบ้านในขั้นที่ 2 แล้ว
            </p>
          </div>
          {stats.byDistrict.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              ยังไม่มีข้อมูลที่อยู่จากขั้นตอนที่ 2
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">อำเภอ (จังหวัด)</th>
                    <th className="py-2.5 px-3 text-right">ม.1</th>
                    <th className="py-2.5 px-3 text-right">ม.4</th>
                    <th className="py-2.5 px-4 text-right">รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {stats.byDistrict.map((d) => (
                    <tr key={d.name}>
                      <td className="py-2.5 px-4 text-slate-800">{d.name}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{d.m1}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{d.m4}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#4B236E]">
                        {d.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h3 className="text-sm sm:text-base font-semibold text-[#4B236E]">
              โรงเรียนเดิมของผู้สมัคร (10 อันดับแรก)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ช่วยวางแผนประชาสัมพันธ์และวิเคราะห์แหล่งนักเรียนเข้าใหม่
            </p>
          </div>
          {stats.topSchools.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              ยังไม่มีข้อมูลโรงเรียนเดิม
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">โรงเรียนเดิม</th>
                    <th className="py-2.5 px-3 text-right">ม.1</th>
                    <th className="py-2.5 px-3 text-right">ม.4</th>
                    <th className="py-2.5 px-4 text-right">รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {stats.topSchools.map((sc) => (
                    <tr key={sc.name}>
                      <td className="py-2.5 px-4 text-slate-800">{sc.name}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{sc.m1}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{sc.m4}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#4B236E]">
                        {sc.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
