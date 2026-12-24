import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  ADMISSION_RESULT_OPTIONS,
  SCHOOL_INFO,
  STEP_STATUS_OPTIONS,
  StudentRecord,
  SystemConfigFlags,
  TRACK_OPTIONS_M1,
  TRACK_OPTIONS_M4,
  USE_MOCK_DATA,
} from '../../types';
import {
  exportStudentsToCSV,
  formatThaiDateTime,
  formatThaiID,
} from '../../utils';
import { SchoolEmblem } from '../SchoolImages';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';
import { AdminLogsPanel } from './AdminLogsPanel';
import { CsvImportPanel } from './CsvImportPanel';
import { StudentReviewModal } from './StudentReviewModal';

type AdminTab = 'students' | 'import' | 'logs';

export const AdminPortal: React.FC = () => {
  const {
    adminToken,
    adminUser,
    failedLoginAttempts,
    maxLoginAttempts,
    adminLogin,
    adminLogout,
    adminGetAll,
    adminUpdateStudent,
    configFlags,
    toggleConfigFlag,
    students,
    setViewMode,
    resetMockData,
  } = useMockStore();

  const [refreshing, setRefreshing] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<{ code?: string; message: string } | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [trackFilter, setTrackFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [resultFilter, setResultFilter] = useState<string>('ALL');

  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    if (!adminToken || USE_MOCK_DATA) return;
    let active = true;
    setRefreshing(true);
    void adminGetAll().finally(() => {
      if (active) setRefreshing(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const handleRefreshFromGas = async () => {
    setRefreshing(true);
    const res = await adminGetAll();
    setRefreshing(false);
    if (res.ok) {
      showToast('ดึงข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว');
    } else if (res.message) {
      showToast(res.message);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const res = await adminLogin(username, password);
    setLoggingIn(false);

    if (!res.ok) {
      setLoginError({
        code: res.error,
        message: res.message || 'เข้าสู่ระบบไม่สำเร็จ',
      });
      return;
    }
    setPassword('');
  };

  const handleLogout = async () => {
    await adminLogout();
    setEditingStudent(null);
    setActiveTab('students');
  };

  const handleSaveStudent = async (
    nationalId: string,
    partial: Partial<StudentRecord>
  ): Promise<boolean> => {
    const res = await adminUpdateStudent(nationalId, partial);
    if (res.ok) {
      showToast(`บันทึกการแก้ไข ${formatThaiID(nationalId)} และลงประวัติ Admin_Logs แล้ว`);
      return true;
    }
    return false;
  };

  const kpis = useMemo(() => {
    const total = students.length;
    const pendingReview = students.filter(
      (s) =>
        s.Status_S1 === 'รอตรวจสอบ' ||
        s.Status_S2 === 'รอตรวจสอบ' ||
        s.Status_S3 === 'รอตรวจสอบ'
    ).length;
    const needsRevision = students.filter(
      (s) =>
        s.Status_S1 === 'ต้องแก้ไขเอกสาร' ||
        s.Status_S2 === 'ต้องแก้ไขเอกสาร' ||
        s.Status_S3 === 'ต้องแก้ไขเอกสาร'
    ).length;
    const admitted = students.filter(
      (s) => s.AdmissionResult === 'ผ่านการคัดเลือก (ตัวจริง)'
    ).length;
    return { total, pendingReview, needsRevision, admitted };
  }, [students]);

  const allTrackOptions = useMemo(
    () => Array.from(new Set([...TRACK_OPTIONS_M1, ...TRACK_OPTIONS_M4])),
    []
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digitsOnly = q.replace(/\D/g, '');
    return students.filter((s) => {
      if (levelFilter !== 'ALL' && s.Level !== levelFilter) return false;
      if (trackFilter !== 'ALL' && s.TrackChoice !== trackFilter) return false;
      if (
        statusFilter !== 'ALL' &&
        s.Status_S1 !== statusFilter &&
        s.Status_S2 !== statusFilter &&
        s.Status_S3 !== statusFilter
      ) {
        return false;
      }
      if (resultFilter !== 'ALL' && s.AdmissionResult !== resultFilter) return false;
      if (q) {
        const fullName = `${s.Prefix}${s.FirstName} ${s.LastName}`.toLowerCase();
        const matchName = fullName.includes(q);
        const matchAppNo = s.ApplicationNo.toLowerCase().includes(q);
        const matchId = digitsOnly.length > 0 && s.NationalID.includes(digitsOnly);
        if (!matchName && !matchAppNo && !matchId) return false;
      }
      return true;
    });
  }, [students, searchQuery, levelFilter, trackFilter, statusFilter, resultFilter]);

  // 1. Login Screen
  if (!adminToken) {
    const isLocked = failedLoginAttempts >= maxLoginAttempts;
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm animate-soft-enter space-y-6">
          <div className="flex flex-col items-center text-center">
            <SchoolEmblem className="w-16 h-16 border border-slate-200 mb-3" />
            <h1 className="text-xl font-semibold text-[#162D50]">
              ระบบจัดการรับสมัครสำหรับเจ้าหน้าที่
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {SCHOOL_INFO.name} · หน้าจอผู้ดูแลระบบ (admin.html)
            </p>
          </div>

          {loginError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-900 flex items-start gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                {loginError.code && (
                  <span className="font-mono text-[11px] font-semibold bg-rose-100 px-1.5 py-0.5 rounded mr-1.5">
                    {loginError.code}
                  </span>
                )}
                <span>{loginError.message}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-medium text-slate-700 mb-1.5">
                ชื่อผู้ใช้ (Username)
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                disabled={isLocked}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสผ่าน (Password)
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                disabled={isLocked}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn || isLocked}
              className="w-full h-11 rounded-xl bg-[#162D50] hover:bg-[#0F213D] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังตรวจสอบ...</span>
                </>
              ) : isLocked ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>ระงับชั่วคราว (RATE_LIMITED)</span>
                </>
              ) : (
                <span>เข้าสู่ระบบ (adminLogin)</span>
              )}
            </button>
          </form>

          {USE_MOCK_DATA && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span>
                  บัญชีทดสอบ: <strong className="font-mono text-slate-900">admin</strong> /{' '}
                  <strong className="font-mono text-slate-900">1234</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUsername('admin');
                    setPassword('1234');
                  }}
                  disabled={isLocked}
                  className="text-[#162D50] font-medium hover:underline disabled:opacity-40"
                >
                  กรอกอัตโนมัติ
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                กรอกผิด {failedLoginAttempts}/{maxLoginAttempts} ครั้ง (ผิดครบ 5 ครั้งระบบจะแจ้ง RATE_LIMITED)
              </p>
              {isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    resetMockData();
                    setLoginError(null);
                  }}
                  className="text-[#162D50] font-medium underline underline-offset-2"
                >
                  ปลดล็อกโหมดจำลอง (รีเซ็ตตัวนับ)
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setViewMode('student')}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-[#162D50] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับไปหน้าฝั่งนักเรียน (index.html)</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. Authenticated Admin Console
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolEmblem className="w-9 h-9 border border-slate-200" />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-semibold text-[#162D50] truncate">
                {SCHOOL_INFO.name}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                ระบบบริหารการรับสมัคร · ผู้ใช้ <span className="font-mono">{adminUser}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('student')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ฝั่งนักเรียน</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
        {/* Toast feedback */}
        {toastMsg && (
          <div className="animate-soft-enter rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* KPI Summary Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs text-slate-500">ผู้สมัครทั้งหมด</p>
            <p className="text-2xl sm:text-3xl font-semibold text-slate-900 mt-1 tabular-nums">
              {kpis.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {USE_MOCK_DATA ? 'รายการในระบบจำลอง' : 'รายการใน Google Sheets'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('students');
              setStatusFilter('รอตรวจสอบ');
            }}
            className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-4 sm:p-5 transition-colors"
          >
            <p className="text-xs text-amber-700 font-medium">รอตรวจสอบเอกสาร</p>
            <p className="text-2xl sm:text-3xl font-semibold text-amber-800 mt-1 tabular-nums">
              {kpis.pendingReview}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">คลิกเพื่อกรองทันที</p>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('students');
              setStatusFilter('ต้องแก้ไขเอกสาร');
            }}
            className="text-left bg-white border border-slate-200 hover:border-rose-300 rounded-xl p-4 sm:p-5 transition-colors"
          >
            <p className="text-xs text-rose-700 font-medium">ต้องแก้ไขเอกสาร</p>
            <p className="text-2xl sm:text-3xl font-semibold text-rose-800 mt-1 tabular-nums">
              {kpis.needsRevision}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">รอนักเรียนส่งไฟล์ใหม่</p>
          </button>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs text-emerald-700 font-medium">ผ่านคัดเลือก (ตัวจริง)</p>
            <p className="text-2xl sm:text-3xl font-semibold text-emerald-800 mt-1 tabular-nums">
              {kpis.admitted}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">ปลดล็อกขั้นที่ 2–3 แล้ว</p>
          </div>
        </section>

        {/* Live Config Controls (shown when connected to GAS) */}
        {!USE_MOCK_DATA && (
          <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#162D50]">ควบคุมระบบเปิด-ปิด (ชีต Config):</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  { key: 'IS_OPEN_STEP1', label: 'ขั้นที่ 1' },
                  { key: 'IS_OPEN_STEP2', label: 'ขั้นที่ 2' },
                  { key: 'IS_OPEN_STEP3', label: 'ขั้นที่ 3' },
                  { key: 'IS_OPEN_RESULT', label: 'ประกาศผล' },
                ] as Array<{ key: keyof SystemConfigFlags; label: string }>
              ).map(({ key, label }) => {
                const active = configFlags[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleConfigFlag(key)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-slate-100 border-slate-200 text-slate-500'
                    }`}
                  >
                    <span>{label}: {active ? 'เปิด' : 'ปิด'}</span>
                  </button>
                );
              })}
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefreshFromGas()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>
          </section>
        )}

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {[
              { id: 'students' as AdminTab, label: 'รายชื่อผู้สมัคร (adminGetAll)', icon: Users },
              { id: 'import' as AdminTab, label: 'นำเข้าผล CSV', icon: FileSpreadsheet },
              { id: 'logs' as AdminTab, label: 'ประวัติการแก้ไข (Admin_Logs)', icon: History },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#162D50] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'students' && (
            <button
              type="button"
              onClick={() => exportStudentsToCSV(filteredStudents)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#0F213D] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV (UTF-8 BOM)</span>
            </button>
          )}
        </div>

        {/* Tab 1: Students Dashboard & Table */}
        {activeTab === 'students' && (
          <section className="space-y-4 animate-soft-enter">
            {/* Search & Filters */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-4 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อ, นามสกุล, เลขบัตร หรือเลขใบสมัคร"
                    className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
                  />
                </div>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="lg:col-span-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="ALL">ทุกระดับชั้น</option>
                  <option value="ม.1">ม.1</option>
                  <option value="ม.4">ม.4</option>
                </select>
                <select
                  value={trackFilter}
                  onChange={(e) => setTrackFilter(e.target.value)}
                  className="lg:col-span-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="ALL">ทุกแผนการเรียน</option>
                  {allTrackOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="lg:col-span-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="ALL">ทุกสถานะเอกสาร</option>
                  {STEP_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  value={resultFilter}
                  onChange={(e) => setResultFilter(e.target.value)}
                  className="lg:col-span-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="ALL">ทุกผลคัดเลือก</option>
                  {ADMISSION_RESULT_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setStatusFilter(statusFilter === 'รอตรวจสอบ' ? 'ALL' : 'รอตรวจสอบ')
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                      statusFilter === 'รอตรวจสอบ'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>กรองด่วน: รอตรวจสอบ</span>
                  </button>
                  {(searchQuery ||
                    levelFilter !== 'ALL' ||
                    trackFilter !== 'ALL' ||
                    statusFilter !== 'ALL' ||
                    resultFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setLevelFilter('ALL');
                        setTrackFilter('ALL');
                        setStatusFilter('ALL');
                        setResultFilter('ALL');
                      }}
                      className="text-slate-600 hover:text-[#162D50] underline underline-offset-2 px-2 py-1"
                    >
                      ล้างตัวกรอง
                    </button>
                  )}
                </div>
                <span className="text-slate-500 tabular-nums">
                  แสดง {filteredStudents.length} จาก {students.length} รายการ
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              {filteredStudents.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  ไม่พบข้อมูลผู้สมัครที่ตรงกับเงื่อนไขการค้นหา
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                      <tr>
                        <th className="py-3 px-4 whitespace-nowrap">เลขใบสมัคร / เลขบัตร</th>
                        <th className="py-3 px-4 whitespace-nowrap">ชื่อ - นามสกุล</th>
                        <th className="py-3 px-4 whitespace-nowrap">ชั้น / แผน</th>
                        <th className="py-3 px-4 whitespace-nowrap">ขั้น 1</th>
                        <th className="py-3 px-4 whitespace-nowrap">ขั้น 2</th>
                        <th className="py-3 px-4 whitespace-nowrap">ขั้น 3</th>
                        <th className="py-3 px-4 whitespace-nowrap">ผลคัดเลือก / ห้อง</th>
                        <th className="py-3 px-4 whitespace-nowrap text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((student) => (
                        <tr key={student.NationalID} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-mono text-xs font-semibold text-[#162D50] tabular-nums">
                              {student.ApplicationNo}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {student.NationalID}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-900">
                              {student.Prefix}
                              {student.FirstName} {student.LastName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {student.PrevSchool || '-'} · GPAX {student.GPAX || '-'}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="text-slate-900 font-medium">{student.Level}</p>
                            <p className="text-xs text-slate-500">{student.TrackChoice}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StepStatusBadge status={student.Status_S1} compact />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StepStatusBadge status={student.Status_S2} compact />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StepStatusBadge status={student.Status_S3} compact />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="space-y-1">
                              <AdmissionResultBadge result={student.AdmissionResult} compact />
                              {(student.AssignedRoom || student.ReserveRank) && (
                                <p className="text-[11px] text-slate-500 tabular-nums">
                                  {student.AssignedRoom ? `ห้อง ${student.AssignedRoom}` : ''}
                                  {student.AssignedRoom && student.ReserveRank ? ' · ' : ''}
                                  {student.ReserveRank ? `สำรอง #${student.ReserveRank}` : ''}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={() => setEditingStudent(student)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-[#162D50] hover:text-white hover:border-[#162D50] text-xs font-medium text-slate-700 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>ตรวจ / แก้ไข</span>
                            </button>
                            <p className="text-[10px] text-slate-400 mt-1 tabular-nums">
                              {formatThaiDateTime(student.UpdatedAt)}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 2: Import CSV */}
        {activeTab === 'import' && <CsvImportPanel />}

        {/* Tab 3: Admin Logs */}
        {activeTab === 'logs' && <AdminLogsPanel />}
      </main>

      {editingStudent && (
        <StudentReviewModal
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSave={handleSaveStudent}
        />
      )}
    </div>
  );
};
