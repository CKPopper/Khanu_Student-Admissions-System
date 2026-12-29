import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  ADMISSION_RESULT_OPTIONS,
  getRankedTracks,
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
import { AnalyticsPanel } from './AnalyticsPanel';
import { CsvImportPanel } from './CsvImportPanel';
import { StaffManagementPanel } from './StaffManagementPanel';
import { StudentReviewModal } from './StudentReviewModal';

type AdminTab = 'analytics' | 'students' | 'import' | 'staff' | 'logs';

export const AdminPortal: React.FC = () => {
  const {
    adminToken,
    adminUser,
    adminRole,
    failedLoginAttempts,
    maxLoginAttempts,
    adminLogin,
    adminLogout,
    adminGetAll,
    adminUpdateStudent,
    configFlags,
    adminUpdateConfigFlags,
    students,
    setViewMode,
    resetMockData,
  } = useMockStore();

  const isSuperAdmin = adminRole === 'superadmin';
  const [refreshing, setRefreshing] = useState(false);

  const [draftConfig, setDraftConfig] = useState<SystemConfigFlags>(configFlags);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const changedConfigKeys = useMemo(() => {
    const keys = Object.keys(configFlags) as Array<keyof SystemConfigFlags>;
    return keys.filter((k) => draftConfig[k] !== configFlags[k]);
  }, [draftConfig, configFlags]);
  const hasConfigChanges = changedConfigKeys.length > 0;

  useEffect(() => {
    setDraftConfig(configFlags);
  }, [configFlags]);

  const handleToggleDraftConfig = (key: keyof SystemConfigFlags) => {
    setConfigFeedback(null);
    setDraftConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCancelDraftConfig = () => {
    setDraftConfig(configFlags);
    setConfigFeedback(null);
  };

  const handleSaveConfig = async () => {
    if (!hasConfigChanges || savingConfig) return;
    const updates: Partial<SystemConfigFlags> = {};
    for (const k of changedConfigKeys) {
      updates[k] = draftConfig[k];
    }
    setSavingConfig(true);
    setConfigFeedback(null);
    const res = await adminUpdateConfigFlags(updates);
    setSavingConfig(false);

    if (res.ok && res.data) {
      setDraftConfig(res.data);
      setConfigFeedback({
        type: 'success',
        message: 'บันทึกการตั้งค่าเรียบร้อยแล้ว',
      });
      showToast('บันทึกการตั้งค่าเรียบร้อยแล้ว');
    } else {
      setConfigFeedback({
        type: 'error',
        message: res.message || 'บันทึกการตั้งค่าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      });
    }
  };

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    setShowPassword(false);
  };

  useEffect(() => {
    if (!isSuperAdmin && (activeTab === 'import' || activeTab === 'staff')) {
      setActiveTab('students');
    }
  }, [isSuperAdmin, activeTab]);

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
      if (
        trackFilter !== 'ALL' &&
        s.TrackChoice !== trackFilter &&
        s.TrackChoice2 !== trackFilter &&
        s.TrackChoice3 !== trackFilter &&
        s.TrackChoice4 !== trackFilter
      ) {
        return false;
      }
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
            <SchoolEmblem className="w-20 h-20 mb-3" />
            <h1 className="text-xl font-semibold text-[#4B236E]">
              ระบบจัดการรับสมัครสำหรับเจ้าหน้าที่
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {SCHOOL_INFO.name} · หน้าจอผู้ดูแลระบบ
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
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isLocked}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#4B236E]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn || isLocked}
              className="w-full h-11 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังตรวจสอบ...</span>
                </>
              ) : isLocked ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>ระงับชั่วคราว</span>
                </>
              ) : (
                <span>เข้าสู่ระบบ</span>
              )}
            </button>
          </form>

          {USE_MOCK_DATA && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-2">
              <p className="text-[11px] font-medium text-slate-700">โหมดจำลองสำหรับทดสอบสิทธิ์:</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Super Admin: <strong className="font-mono text-slate-900">admin</strong> /{' '}
                  <strong className="font-mono text-slate-900">1234</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUsername('admin');
                    setPassword('1234');
                  }}
                  disabled={isLocked}
                  className="text-[#4B236E] font-medium hover:underline disabled:opacity-40"
                >
                  กรอกอัตโนมัติ
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Staff: <strong className="font-mono text-slate-900">staff01</strong> /{' '}
                  <strong className="font-mono text-slate-900">1234</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUsername('staff01');
                    setPassword('1234');
                  }}
                  disabled={isLocked}
                  className="text-[#4B236E] font-medium hover:underline disabled:opacity-40"
                >
                  กรอกอัตโนมัติ
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                กรอกผิด {failedLoginAttempts}/{maxLoginAttempts} ครั้ง (ผิดครบ 5 ครั้งระบบจะระงับชั่วคราว)
              </p>
              {isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    resetMockData();
                    setLoginError(null);
                  }}
                  className="text-[#4B236E] font-medium underline underline-offset-2"
                >
                  ปลดล็อกโหมดจำลอง (รีเซ็ตตัวนับ)
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setViewMode('student')}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-[#4B236E] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับไปหน้าฝั่งนักเรียน</span>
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
            <SchoolEmblem className="w-10 h-10" />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-semibold text-[#4B236E] truncate">
                {SCHOOL_INFO.name}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                ระบบบริหารการรับสมัคร · <span className="font-mono text-slate-700">{adminUser}</span> ·{' '}
                <span className={isSuperAdmin ? 'text-[#4B236E] font-medium' : 'text-slate-600'}>
                  {isSuperAdmin ? 'ผู้ดูแลระบบหลัก' : 'เจ้าหน้าที่ทั่วไป (Staff)'}
                </span>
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

        {/* Live Config Controls (Super Admin only when connected to GAS) */}
        {!USE_MOCK_DATA && isSuperAdmin && (
          <section className="no-print bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F5F0FA] text-[#4B236E] flex items-center justify-center shrink-0 mt-0.5">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    ควบคุมการเปิด-ปิดระบบรับสมัคร
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ปรับสวิตช์ได้ตามต้องการ แล้วกด &ldquo;บันทึกการตั้งค่า&rdquo; ครั้งเดียวเพื่อลดโหลดระบบ
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={refreshing || savingConfig}
                onClick={() => void handleRefreshFromGas()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>

            {/* ขั้นที่ 1: แยกสวิตช์หลัก + ระดับชั้น/รอบ */}
            <div
              className={`rounded-xl border p-3.5 sm:p-4 space-y-3 transition-colors ${
                draftConfig.IS_OPEN_STEP1 !== configFlags.IS_OPEN_STEP1
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    ขั้นที่ 1 · รับสมัคร และแนบเอกสาร (สวิตช์หลัก)
                    {draftConfig.IS_OPEN_STEP1 !== configFlags.IS_OPEN_STEP1 && (
                      <span className="ml-2 text-[11px] font-medium text-amber-700">
                        (ยังไม่บันทึก)
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    เปิด/ปิดการรับสมัครขั้นที่ 1 ทั้งระบบ หากปิดจะระงับทุกระดับชั้นและทุกรอบด้านล่างทันที
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-medium hidden sm:inline ${
                      draftConfig.IS_OPEN_STEP1 ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {draftConfig.IS_OPEN_STEP1 ? 'เปิดรับอยู่' : 'ปิดรับแล้ว'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draftConfig.IS_OPEN_STEP1}
                    aria-label="เปิดหรือปิดรับสมัครขั้นที่ 1 ทั้งระบบ"
                    disabled={savingConfig}
                    onClick={() => handleToggleDraftConfig('IS_OPEN_STEP1')}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B236E] disabled:opacity-60 disabled:cursor-not-allowed ${
                      draftConfig.IS_OPEN_STEP1 ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        draftConfig.IS_OPEN_STEP1 ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-3 border-t border-slate-200/80">
                {(
                  [
                    {
                      key: 'IS_OPEN_STEP1_M1',
                      label: 'ม.1 · รอบทั่วไป',
                      desc: 'เปิดรับสมัครชั้น ม.1 (คำนวณในเขต/นอกเขตจากที่อยู่อัตโนมัติ)',
                    },
                    {
                      key: 'IS_OPEN_STEP1_M4_QUOTA',
                      label: 'ม.4 · รอบโควตา',
                      desc: 'เปิดรับสมัครชั้น ม.4 ประเภทโควตา (ไม่ต้องอัปโหลดไฟล์)',
                    },
                    {
                      key: 'IS_OPEN_STEP1_M4_GENERAL',
                      label: 'ม.4 · รอบทั่วไป',
                      desc: 'เปิดรับสมัครชั้น ม.4 รอบทั่วไป (เลือกแผนการเรียน 4 อันดับ)',
                    },
                  ] as Array<{ key: keyof SystemConfigFlags; label: string; desc: string }>
                ).map(({ key, label, desc }) => {
                  const masterOpen = draftConfig.IS_OPEN_STEP1;
                  const active = draftConfig[key];
                  const effectiveOpen = masterOpen && active;
                  const isDirty = draftConfig[key] !== configFlags[key];
                  return (
                    <div
                      key={key}
                      className={`rounded-lg border p-3 flex items-start justify-between gap-3 transition-colors ${
                        !masterOpen
                          ? 'bg-slate-100/80 border-slate-200 opacity-65'
                          : isDirty
                          ? 'bg-amber-50/50 border-amber-300'
                          : active
                          ? 'bg-white border-emerald-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {label}
                          {isDirty && (
                            <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                              *
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          {desc}
                        </p>
                        <p
                          className={`text-[11px] font-medium mt-1.5 ${
                            !masterOpen
                              ? 'text-slate-500'
                              : isDirty
                              ? 'text-amber-700'
                              : active
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {!masterOpen
                            ? 'ปิดตามสวิตช์หลักขั้นที่ 1'
                            : isDirty
                            ? active
                              ? 'เปลี่ยนเป็นเปิด (รอบันทึก)'
                              : 'เปลี่ยนเป็นปิด (รอบันทึก)'
                            : active
                            ? 'เปิดรับสมัคร'
                            : 'ปิดรับสมัคร'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={effectiveOpen}
                        aria-label={`เปิดหรือปิด ${label}`}
                        disabled={!masterOpen || savingConfig}
                        onClick={() => handleToggleDraftConfig(key)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B236E] disabled:cursor-not-allowed mt-0.5 ${
                          effectiveOpen ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            effectiveOpen ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ขั้นที่ 2, ขั้นที่ 3, ประกาศผล */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    key: 'IS_OPEN_STEP2',
                    label: 'ขั้นที่ 2 · ข้อมูลมอบตัว',
                    desc: 'เปิดให้ผู้ผ่านคัดเลือกกรอกประวัติ DMC และข้อมูลผู้ปกครอง',
                  },
                  {
                    key: 'IS_OPEN_STEP3',
                    label: 'ขั้นที่ 3 · ส่งเอกสารมอบตัว',
                    desc: 'เปิดให้อัปโหลด ปพ.1 สำเร็จการศึกษา และสำเนาทะเบียนบ้าน',
                  },
                  {
                    key: 'IS_OPEN_RESULT',
                    label: 'ประกาศผลการคัดเลือก',
                    desc: 'เปิดแสดงผลคัดเลือก แผนการเรียน และห้องเรียนในหน้าตรวจสถานะ',
                  },
                ] as Array<{ key: keyof SystemConfigFlags; label: string; desc: string }>
              ).map(({ key, label, desc }) => {
                const active = draftConfig[key];
                const isDirty = draftConfig[key] !== configFlags[key];
                return (
                  <div
                    key={key}
                    className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 transition-colors ${
                      isDirty
                        ? 'bg-amber-50/50 border-amber-300'
                        : active
                        ? 'bg-white border-emerald-200'
                        : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900">
                        {label}
                        {isDirty && (
                          <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                            *
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
                      <p
                        className={`text-[11px] font-medium mt-1.5 ${
                          isDirty
                            ? 'text-amber-700'
                            : active
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {isDirty
                          ? active
                            ? 'เปลี่ยนเป็นเปิด (รอบันทึก)'
                            : 'เปลี่ยนเป็นปิด (รอบันทึก)'
                          : active
                          ? 'เปิดใช้งาน'
                          : 'ปิดใช้งาน'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      aria-label={`เปิดหรือปิด ${label}`}
                      disabled={savingConfig}
                      onClick={() => handleToggleDraftConfig(key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B236E] disabled:opacity-60 disabled:cursor-not-allowed mt-0.5 ${
                        active ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Footer: Status feedback + Save / Cancel buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/80">
              <div className="text-xs flex items-center gap-1.5 min-h-[20px]">
                {savingConfig ? (
                  <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4B236E]" />
                    <span>กำลังบันทึกการตั้งค่าลง Google Sheets...</span>
                  </span>
                ) : configFeedback?.type === 'success' ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{configFeedback.message}</span>
                  </span>
                ) : configFeedback?.type === 'error' ? (
                  <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{configFeedback.message}</span>
                  </span>
                ) : hasConfigChanges ? (
                  <span className="text-amber-700 font-medium">
                    มีการเปลี่ยนแปลง {changedConfigKeys.length} รายการ (ยังไม่ได้บันทึก)
                  </span>
                ) : (
                  <span className="text-slate-500">
                    สถานะตรงกับระบบล่าสุดแล้ว · เปลี่ยนสวิตช์แล้วกด &ldquo;บันทึกการตั้งค่า&rdquo;
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasConfigChanges && !savingConfig && (
                  <button
                    type="button"
                    onClick={handleCancelDraftConfig}
                    className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
                  >
                    ยกเลิก
                  </button>
                )}
                <button
                  type="button"
                  disabled={!hasConfigChanges || savingConfig}
                  onClick={() => void handleSaveConfig()}
                  className="h-9 px-4 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed"
                >
                  {savingConfig ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>บันทึกการตั้งค่า</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Staff Refresh Bar (no open-close controls) */}
        {!USE_MOCK_DATA && !isSuperAdmin && (
          <div className="no-print flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
            <span>
              สิทธิ์เจ้าหน้าที่ทั่วไป (Staff) — สามารถตรวจเอกสาร แก้ไขข้อมูล และดูสารสนเทศได้
            </span>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefreshFromGas()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700 disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>
          </div>
        )}

        {/* Sub-navigation Tabs */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {[
              { id: 'analytics' as AdminTab, label: 'สารสนเทศ', icon: BarChart3, superOnly: false },
              { id: 'students' as AdminTab, label: 'รายชื่อผู้สมัคร', icon: Users, superOnly: false },
              { id: 'import' as AdminTab, label: 'นำเข้าผล CSV', icon: FileSpreadsheet, superOnly: true },
              { id: 'staff' as AdminTab, label: 'สมัคร Staff', icon: UserPlus, superOnly: true },
              { id: 'logs' as AdminTab, label: 'ประวัติการทำงาน', icon: History, superOnly: false },
            ]
              .filter((tab) => !tab.superOnly || isSuperAdmin)
              .map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white text-[#4B236E] shadow-xs'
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Export รายชื่อ CSV</span>
            </button>
          )}
        </div>

        {/* Tab 0: Analytics Summary */}
        {activeTab === 'analytics' && (
          <AnalyticsPanel
            students={students}
            onJumpToList={({ level, track }) => {
              if (level) setLevelFilter(level);
              if (track) setTrackFilter(track);
              setActiveTab('students');
            }}
          />
        )}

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
                    className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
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
                      className="text-slate-600 hover:text-[#4B236E] underline underline-offset-2 px-2 py-1"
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
                            <p className="font-mono text-xs font-semibold text-[#4B236E] tabular-nums">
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
                            <p className="text-slate-900 font-medium">
                              {student.Level} · {student.ApplyType}
                            </p>
                            <p className="text-xs text-slate-500">
                              {(() => {
                                const ranks = getRankedTracks(student);
                                if (ranks.length === 0) return student.TrackChoice || '-';
                                if (ranks.length === 1) return ranks[0];
                                return `อันดับ 1: ${ranks[0]} (+${ranks.length - 1})`;
                              })()}
                            </p>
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
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-[#4B236E] hover:text-white hover:border-[#4B236E] text-xs font-medium text-slate-700 transition-colors"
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

        {/* Tab 2: Import CSV (Super Admin only) */}
        {activeTab === 'import' && isSuperAdmin && <CsvImportPanel />}

        {/* Tab 3: Staff Management (Super Admin only) */}
        {activeTab === 'staff' && isSuperAdmin && (
          <StaffManagementPanel onToast={showToast} />
        )}

        {/* Tab 4: Admin Logs */}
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
