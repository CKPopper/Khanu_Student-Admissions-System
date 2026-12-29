import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  EyeOff,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  getRankedTracks,
  NO_TRACK_LABEL,
  SCHOOL_INFO,
  StatusCheckResponse,
  StepStatus,
  StudentTab,
} from '../../types';
import {
  formatThaiDateOnly,
  formatThaiDateTime,
  formatThaiID,
  sanitizePersonID,
} from '../../utils';
import { CampusBanner } from '../SchoolImages';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

export const StatusCheckTab: React.FC = () => {
  const {
    checkStatus,
    configFlags,
    jumpToStudentTabWithId,
    prefillNationalId,
    setPrefillNationalId,
  } = useMockStore();

  const [inputId, setInputId] = useState(prefillNationalId || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [result, setResult] = useState<StatusCheckResponse | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSec]);

  const runCheck = async (targetId: string) => {
    if (loading || cooldownSec > 0) return;
    const clean = sanitizePersonID(targetId, 13);
    if (clean.length !== 13) {
      setErrorCode('INVALID_ID');
      setErrorMsg('กรุณากรอกเลขประจำตัวประชาชน / รหัส G-Code / ผู้ไม่มีสัญชาติ 00+11หลัก ให้ครบ 13 ตัวอักษร');
      setResult(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setErrorCode(null);
    const res = await checkStatus(clean);
    setLoading(false);
    setCooldownSec(4);

    if (!res.ok || !res.data) {
      setResult(null);
      setErrorCode(res.error || 'NOT_FOUND');
      setErrorMsg(res.message || 'ไม่พบข้อมูลการสมัคร');
      return;
    }
    setResult(res.data);
  };

  // Re-sync displayed result whenever IS_OPEN_RESULT toggle changes or admin updates data
  useEffect(() => {
    if (result?.NationalID) {
      void (async () => {
        const res = await checkStatus(result.NationalID);
        if (res.ok && res.data) {
          setResult(res.data);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configFlags.IS_OPEN_RESULT]);

  useEffect(() => {
    if (prefillNationalId) {
      setInputId(prefillNationalId);
      setPrefillNationalId('');
    }
  }, [prefillNationalId, setPrefillNationalId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCheck(inputId);
  };

  const steps: Array<{
    stepNo: number;
    tab: StudentTab;
    title: string;
    subtitle: string;
    status: StepStatus;
    remark: string;
  }> = result
    ? [
        {
          stepNo: 1,
          tab: 'step1',
          title: 'ขั้นที่ 1 · รับสมัครและเอกสารเบื้องต้น',
          subtitle: 'ข้อมูลผู้สมัคร บัตรประชาชน ทะเบียนบ้านนักเรียน และ ปพ.1 / ปพ.7',
          status: result.Status_S1,
          remark: result.Remark_S1,
        },
        {
          stepNo: 2,
          tab: 'step2',
          title: 'ขั้นที่ 2 · บันทึกข้อมูลมอบตัว',
          subtitle: 'ข้อมูลส่วนตัว DMC ที่อยู่ และบิดา-มารดา-ผู้ปกครอง',
          status: result.Status_S2,
          remark: result.Remark_S2,
        },
        {
          stepNo: 3,
          tab: 'step3',
          title: 'ขั้นที่ 3 · ส่งหลักฐานเอกสารเพิ่มเติม',
          subtitle: 'ปพ.1 สำเร็จการศึกษา ทะเบียนบ้านบิดา-มารดา-ผู้ปกครอง และเอกสารอื่นๆ',
          status: result.Status_S3,
          remark: result.Remark_S3,
        },
      ]
    : [];

  return (
    <div className="space-y-6 animate-soft-enter">
      {/* Institutional Hero Split */}
      <section className="relative rounded-2xl overflow-hidden bg-[#4B236E] border border-[#DDD1EB]">
        <CampusBanner className="h-52 sm:h-60 opacity-85" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#361752]/92 via-[#4B236E]/68 to-[#4B236E]/15" />
        <div className="absolute inset-0 flex flex-col justify-end sm:justify-center p-5 sm:p-8 lg:p-10 text-white">
          <p className="text-xs sm:text-sm font-normal text-[#E9DAF5] mb-1">
            ปีการศึกษา {SCHOOL_INFO.academicYear} · {SCHOOL_INFO.district}
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight leading-tight max-w-2xl [text-wrap:balance]">
            ตรวจสอบสถานะการสมัครและผลการคัดเลือก
          </h1>
          <p className="mt-2 text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
            กรอกเลขประจำตัวประชาชน 13 หลัก เพื่อติดตามการตรวจสอบเอกสาร ประกาศผลคัดเลือก และกรอกข้อมูลมอบตัว
          </p>
        </div>
      </section>

      {/* Search Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <label
            htmlFor="status-national-id"
            className="block text-sm font-medium text-slate-800"
          >
            เลขประจำตัวประชาชน / รหัส G-Code / ผู้ไม่มีสัญชาติ 00+11หลัก
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                id="status-national-id"
                type="text"
                maxLength={13}
                value={inputId}
                onChange={(e) => setInputId(sanitizePersonID(e.target.value, 13))}
                placeholder="เช่น 1100400123456 หรือ G123456789012"
                className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-base font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono tabular-nums">
                {inputId.length}/13
              </span>
            </div>
            <button
              type="submit"
              disabled={loading || cooldownSec > 0}
              className="h-12 px-6 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังตรวจสอบ...</span>
                </>
              ) : cooldownSec > 0 ? (
                <span>รออีก {cooldownSec} วินาที</span>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>ตรวจสอบสถานะ</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Error / Not Found States */}
      {errorMsg && (
        <div
          role="alert"
          className={`animate-soft-enter rounded-xl border p-4 flex items-start gap-3 ${
            errorCode === 'INVALID_ID'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {errorCode === 'INVALID_ID' ? (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 text-sm">
            <p className="font-medium">
              {errorCode === 'INVALID_ID' ? 'รูปแบบเลขประจำตัวประชาชนไม่ถูกต้อง' : 'ไม่พบข้อมูลการสมัคร'}
            </p>
            <p className="opacity-90">{errorMsg}</p>
            {errorCode === 'NOT_FOUND' && (
              <button
                type="button"
                onClick={() => jumpToStudentTabWithId('step1', inputId)}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#4B236E] underline underline-offset-4 hover:opacity-80"
              >
                <span>ไปสมัครเรียนในขั้นตอนที่ 1</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Results View */}
      {result && !loading && (
        <div className="space-y-5 animate-soft-enter">
          {/* Student Summary Header (PDPA Masked) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1">
                  <span>เลขที่ใบสมัคร</span>
                  <span className="font-mono font-medium text-slate-700 tabular-nums">
                    {result.ApplicationNo}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>เลขบัตรประชาชน</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {formatThaiID(result.NationalID)}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>{result.MaskedName}</span>
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 mt-1">
                  <span>ระดับชั้น {result.Level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{result.ApplyType}</span>
                  {(() => {
                    const ranks = getRankedTracks(result);
                    if (ranks.length === 0) {
                      return (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{NO_TRACK_LABEL}</span>
                        </>
                      );
                    }
                    if (ranks.length === 1) {
                      return (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>แผนการเรียน {ranks[0]}</span>
                        </>
                      );
                    }
                    return null;
                  })()}
                </div>
                {(() => {
                  const ranks = getRankedTracks(result);
                  if (ranks.length <= 1) return null;
                  return (
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      แผนการเรียน:{' '}
                      {ranks.map((name, i) => `อันดับ ${i + 1} ${name}`).join(' · ')}
                    </p>
                  );
                })()}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 shrink-0">
                <EyeOff className="w-3.5 h-3.5" />
                <span>ปกปิดบางส่วนตาม PDPA</span>
              </div>
            </div>

            {/* Admission Result Card (Conditional on IS_OPEN_RESULT) */}
            <div className="pt-4">
              {result.IS_OPEN_RESULT && result.AdmissionResult ? (
                <div
                  className={`rounded-xl border p-4 sm:p-5 ${
                    result.AdmissionResult === 'ผ่านการคัดเลือก (ตัวจริง)'
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : result.AdmissionResult === 'ตัวสำรอง'
                      ? 'bg-amber-50/70 border-amber-200'
                      : result.AdmissionResult === 'ไม่ผ่านการคัดเลือก'
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 shrink-0">
                        {result.AdmissionResult === 'ผ่านการคัดเลือก (ตัวจริง)' && (
                          <ShieldCheck className="w-6 h-6 text-emerald-700" />
                        )}
                        {result.AdmissionResult === 'ตัวสำรอง' && (
                          <UserCheck className="w-6 h-6 text-amber-700" />
                        )}
                        {result.AdmissionResult === 'ไม่ผ่านการคัดเลือก' && (
                          <XCircle className="w-6 h-6 text-rose-700" />
                        )}
                        {result.AdmissionResult === 'รอประกาศผล' && (
                          <CalendarClock className="w-6 h-6 text-slate-500" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-slate-600 mb-1">ผลการคัดเลือก</p>
                        <AdmissionResultBadge result={result.AdmissionResult} />
                      </div>
                    </div>

                    {result.ConfirmDeadline && (
                      <div className="text-sm sm:text-right">
                        <p className="text-xs text-slate-500">กำหนดยืนยันสิทธิ์ / มอบตัว</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatThaiDateOnly(result.ConfirmDeadline)}
                        </p>
                      </div>
                    )}
                  </div>

                  {(result.AssignedTrack || result.AssignedRoom || result.ReserveRank) && (
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-200/70 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">แผนการเรียนที่ได้รับจัดสรร</dt>
                        <dd className="font-medium text-slate-900 mt-0.5">
                          {result.AssignedTrack || '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">ห้องเรียน</dt>
                        <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                          {result.AssignedRoom || '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">ลำดับสำรอง</dt>
                        <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                          {result.ReserveRank ? `ลำดับที่ ${result.ReserveRank}` : '-'}
                        </dd>
                      </div>
                    </dl>
                  )}

                  {result.AdmissionResult === 'ผ่านการคัดเลือก (ตัวจริง)' &&
                    result.Status_S1 === 'ผ่านการตรวจสอบ' && (() => {
                      const s2Submitted = result.Status_S2 !== 'ยังไม่ได้ดำเนินการ';
                      const s3Submitted = result.Status_S3 !== 'ยังไม่ได้ดำเนินการ';
                      const s2Verified = result.Status_S2 === 'ผ่านการตรวจสอบ';
                      const s3Verified = result.Status_S3 === 'ผ่านการตรวจสอบ';
                      const allDoneVerified = s2Verified && s3Verified;
                      const allSubmittedWaiting =
                        s2Submitted &&
                        s3Submitted &&
                        !allDoneVerified &&
                        result.Status_S2 !== 'ต้องแก้ไขเอกสาร' &&
                        result.Status_S3 !== 'ต้องแก้ไขเอกสาร';

                      const step2Label = s2Verified
                        ? 'ดูข้อมูลขั้นที่ 2'
                        : s2Submitted
                        ? 'ดู/แก้ไขข้อมูลขั้นที่ 2'
                        : 'ไปบันทึกข้อมูลมอบตัว (ขั้นที่ 2)';
                      const step3Label = s3Verified
                        ? 'ดูเอกสารขั้นที่ 3'
                        : s3Submitted
                        ? 'ดู/แก้ไขเอกสารขั้นที่ 3'
                        : 'ส่งหลักฐานเพิ่มเติม (ขั้นที่ 3)';

                      return (
                        <div className="mt-4 pt-3 border-t border-emerald-200/80 space-y-3">
                          {allDoneVerified ? (
                            <div className="rounded-lg bg-emerald-100/80 border border-emerald-300 px-3.5 py-2.5 flex items-start gap-2 text-emerald-950 text-xs sm:text-sm">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                              <span className="font-semibold">
                                ดำเนินการและผ่านการตรวจสอบครบทุกขั้นตอนแล้ว
                              </span>
                            </div>
                          ) : (
                            allSubmittedWaiting && (
                              <div className="rounded-lg bg-emerald-100/80 border border-emerald-300 px-3.5 py-2.5 flex items-start gap-2 text-emerald-950 text-xs sm:text-sm">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-semibold">
                                    ดำเนินการเสร็จสิ้น รอตรวจสอบจากเจ้าหน้าที่
                                  </p>
                                  <p className="text-xs opacity-90 mt-0.5">
                                    สามารถกดเข้าไปดูหรือแก้ไขข้อมูลและเอกสารได้จนกว่าเจ้าหน้าที่จะตรวจสอบเสร็จสิ้น
                                  </p>
                                </div>
                              </div>
                            )
                          )}

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => jumpToStudentTabWithId('step2', result.NationalID)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium transition-colors"
                            >
                              <span>{step2Label}</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToStudentTabWithId('step3', result.NationalID)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#4B236E] border border-slate-300 text-xs sm:text-sm font-medium transition-colors"
                            >
                              <span>{step3Label}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center gap-3 text-slate-600 text-sm">
                  <Lock className="w-5 h-5 shrink-0 text-slate-400" />
                  <span>
                    ยังไม่ถึงกำหนดประกาศผลการคัดเลือก กรุณาติดตามประกาศจากโรงเรียนขาณุวิทยา
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* 3-Step Progress Tracker */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-5">
              <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                ความคืบหน้าการดำเนินการทั้ง 3 ขั้นตอน
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                อัปเดตล่าสุด {formatThaiDateTime(result.UpdatedAt)}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {steps.map((step) => {
                const needsRevision = step.status === 'ต้องแก้ไขเอกสาร';
                const completed = step.status === 'ผ่านการตรวจสอบ';
                return (
                  <div
                    key={step.stepNo}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 tabular-nums ${
                          completed
                            ? 'bg-emerald-600 text-white'
                            : needsRevision
                            ? 'bg-rose-600 text-white'
                            : step.status === 'รอตรวจสอบ'
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {completed ? <CheckCircle2 className="w-4 h-4" /> : step.stepNo}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm sm:text-base font-medium text-slate-900">
                            {step.title}
                          </h4>
                          <StepStatusBadge status={step.status} compact />
                        </div>
                        <p className="text-xs sm:text-sm text-slate-500">{step.subtitle}</p>
                        {step.remark && (
                          <div
                            className={`mt-2 text-xs sm:text-sm rounded-lg px-3 py-2 border ${
                              needsRevision
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="font-medium">หมายเหตุจากครู: </span>
                            <span>{step.remark}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {needsRevision && (
                      <button
                        type="button"
                        onClick={() => jumpToStudentTabWithId(step.tab, result.NationalID)}
                        className="sm:self-center inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
                      >
                        <span>ไปแก้ไขเอกสารขั้นที่ {step.stepNo}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Quiet Initial Empty Info */}
      {!result && !errorMsg && !loading && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-[#4B236E] mb-1">01. รับสมัครเบื้องต้น</p>
            <p className="text-sm font-medium text-slate-900">กรอกใบสมัครและแนบ ปพ.1 / ปพ.7</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              ระบบบีบอัดไฟล์รูปภาพอัตโนมัติและออกใบยืนยันการสมัครสำหรับสั่งพิมพ์
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-[#4B236E] mb-1">02. บันทึกข้อมูลมอบตัว</p>
            <p className="text-sm font-medium text-slate-900">กรอกประวัติ DMC และผู้ปกครอง</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              เปิดให้ดำเนินการเฉพาะผู้ที่ผ่านขั้นที่ 1 และมีผลคัดเลือกเป็นตัวจริง
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-[#4B236E] mb-1">03. ส่งเอกสารเพิ่มเติม</p>
            <p className="text-sm font-medium text-slate-900">อัปโหลดหลักฐานการมอบตัว</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              ส่ง ปพ.1 สำเร็จการศึกษา ทะเบียนบ้านบิดา มารดา ผู้ปกครอง (ถ้ามี) และเอกสารอื่นๆ เพื่อจบขั้นตอนมอบตัว
            </p>
          </div>
        </section>
      )}
    </div>
  );
};
