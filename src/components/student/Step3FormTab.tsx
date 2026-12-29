import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileImage,
  Loader2,
  Lock,
  ShieldAlert,
  Unlock,
  Upload,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import { ApiErrorCode, StudentRecord, UploadedFileMeta } from '../../types';
import {
  compressImageWithCanvas,
  formatBirthDateBEInput,
  formatThaiID,
  isValidThaiIDForApp,
  normalizeBirthDateToBE,
  sanitizePersonID,
  validateTotalUploadSize,
} from '../../utils';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

export const Step3FormTab: React.FC = () => {
  const {
    configFlags,
    verifyStudentAccess,
    submitStep3,
    prefillNationalId,
    setPrefillNationalId,
    prefillBirthDateBE,
    setPrefillBirthDateBE,
    jumpToStudentTabWithId,
  } = useMockStore();

  const [lookupId, setLookupId] = useState(prefillNationalId || '');
  const [birthDateBE, setBirthDateBE] = useState(prefillBirthDateBE || '');
  const [showDob, setShowDob] = useState(false);
  const [verifiedDobBE, setVerifiedDobBE] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<{ code: ApiErrorCode; message: string } | null>(null);
  const [unlockedStudent, setUnlockedStudent] = useState<StudentRecord | null>(null);

  const [porPor1FullMeta, setPorPor1FullMeta] = useState<UploadedFileMeta | undefined>();
  const [houseRegMeta, setHouseRegMeta] = useState<UploadedFileMeta | undefined>();
  const [idCardMeta, setIdCardMeta] = useState<UploadedFileMeta | undefined>();
  const [guardianHouseRegMeta, setGuardianHouseRegMeta] = useState<UploadedFileMeta | undefined>();
  const [otherDocMeta, setOtherDocMeta] = useState<UploadedFileMeta | undefined>();
  const [busySlot, setBusySlot] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<StudentRecord | null>(null);

  const verifyEligibility = (targetId: string, targetDobBE: string) => {
    setVerifying(true);
    setGateError(null);
    setSavedRecord(null);
    setSubmitError(null);

    const clean = sanitizePersonID(targetId, 13);
    const normalizedDob = normalizeBirthDateToBE(targetDobBE);

    void (async () => {
      if (!isValidThaiIDForApp(clean)) {
        setVerifying(false);
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        setGateError({
          code: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
        });
        return;
      }

      if (!normalizedDob) {
        setVerifying(false);
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        setGateError({
          code: 'INVALID_DOB',
          message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554',
        });
        return;
      }

      const res = await verifyStudentAccess(clean, normalizedDob);
      setVerifying(false);

      if (!res.ok || !res.data) {
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        setGateError({
          code: res.error || 'NOT_FOUND',
          message: res.message || 'ไม่สามารถยืนยันตัวตนได้ กรุณาตรวจสอบข้อมูลอีกครั้ง',
        });
        return;
      }

      setUnlockedStudent(res.data);
      setVerifiedDobBE(normalizedDob);
      setPorPor1FullMeta(undefined);
      setHouseRegMeta(undefined);
      setIdCardMeta(undefined);
      setGuardianHouseRegMeta(undefined);
      setOtherDocMeta(undefined);
    })();
  };

  useEffect(() => {
    if (prefillNationalId || prefillBirthDateBE) {
      const nextId = prefillNationalId || lookupId;
      const nextDob = prefillBirthDateBE || birthDateBE;
      if (prefillNationalId) {
        setLookupId(prefillNationalId);
        setPrefillNationalId('');
      }
      if (prefillBirthDateBE) {
        setBirthDateBE(prefillBirthDateBE);
        setPrefillBirthDateBE('');
      }
      if (nextId && nextDob && configFlags.IS_OPEN_STEP3) {
        verifyEligibility(nextId, nextDob);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId, prefillBirthDateBE]);

  const handlePickFile = async (
    slot: 'pp1' | 'house' | 'idcard' | 'guardianHouse' | 'other',
    file: File | undefined
  ) => {
    if (!file || unlockedStudent?.Status_S3 === 'ผ่านการตรวจสอบ') return;
    setBusySlot(slot);
    setSubmitError(null);
    try {
      const compressed = await compressImageWithCanvas(file, 1000, 0.72);
      const meta: UploadedFileMeta = {
        ...compressed,
        uploadedAt: new Date().toISOString(),
      };
      if (slot === 'pp1') setPorPor1FullMeta(meta);
      if (slot === 'house') setHouseRegMeta(meta);
      if (slot === 'idcard') setIdCardMeta(meta);
      if (slot === 'guardianHouse') setGuardianHouseRegMeta(meta);
      if (slot === 'other') setOtherDocMeta(meta);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลไฟล์ได้');
    } finally {
      setBusySlot(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedStudent || !verifiedDobBE) return;
    if (unlockedStudent.Status_S3 === 'ผ่านการตรวจสอบ') {
      setSubmitError('เอกสารขั้นที่ 3 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้');
      return;
    }

    const hasAnyNewFile = Boolean(
      porPor1FullMeta || houseRegMeta || idCardMeta || guardianHouseRegMeta || otherDocMeta
    );
    const hasAnyExistingFile = Boolean(
      unlockedStudent.PorPor1FullURL ||
        unlockedStudent.HouseRegURL ||
        unlockedStudent.IDCardURL ||
        unlockedStudent.GuardianHouseRegURL ||
        unlockedStudent.OtherDocURL
    );

    if (!hasAnyNewFile && !hasAnyExistingFile) {
      setSubmitError('กรุณาอัปโหลดไฟล์เอกสารบังคับให้ครบทั้ง 3 รายการก่อนส่งข้อมูล');
      return;
    }

    const missingRequired: string[] = [];
    if (!porPor1FullMeta && !unlockedStudent.PorPor1FullURL) {
      missingRequired.push('1. ปพ.1 สำเร็จการศึกษา');
    }
    if (!houseRegMeta && !unlockedStudent.HouseRegURL) {
      missingRequired.push('2. ทะเบียนบ้านบิดา');
    }
    if (!idCardMeta && !unlockedStudent.IDCardURL) {
      missingRequired.push('3. ทะเบียนบ้านมารดา');
    }
    if (missingRequired.length > 0) {
      setSubmitError(`กรุณาอัปโหลดเอกสารบังคับให้ครบถ้วน: ${missingRequired.join(', ')}`);
      return;
    }

    if (hasAnyNewFile) {
      const sizeCheck = validateTotalUploadSize(
        [porPor1FullMeta, houseRegMeta, idCardMeta, guardianHouseRegMeta, otherDocMeta],
        7
      );
      if (!sizeCheck.ok) {
        setSubmitError(sizeCheck.message || 'ขนาดไฟล์รวมกันเกิน 7 MB กรุณาลดขนาดไฟล์ก่อนส่ง');
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);
    const res = await submitStep3({
      NationalID: unlockedStudent.NationalID,
      BirthDateBE: verifiedDobBE,
      PorPor1FullMeta: porPor1FullMeta,
      HouseRegMeta: houseRegMeta,
      IDCardMeta: idCardMeta,
      GuardianHouseRegMeta: guardianHouseRegMeta,
      OtherDocMeta: otherDocMeta,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setSubmitError(res.message || 'ส่งเอกสารไม่สำเร็จ');
      return;
    }

    setSavedRecord(res.data);
    setUnlockedStudent(res.data);
    setPorPor1FullMeta(undefined);
    setHouseRegMeta(undefined);
    setIdCardMeta(undefined);
    setGuardianHouseRegMeta(undefined);
    setOtherDocMeta(undefined);
  };

  if (!configFlags.IS_OPEN_STEP3) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center animate-soft-enter">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          ปิดรับส่งหลักฐานเอกสารเพิ่มเติม (ขั้นที่ 3) แล้ว
        </h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
          หากมีข้อสงสัยหรือจำเป็นต้องส่งเอกสารเพิ่มเติม กรุณาติดต่อฝ่ายรับสมัครโรงเรียนขาณุวิทยา
        </p>
      </div>
    );
  }

  const activeRecord = savedRecord || unlockedStudent;
  const isLocked = unlockedStudent?.Status_S3 === 'ผ่านการตรวจสอบ';
  const hasSubmittedStep3 = Boolean(
    savedRecord ||
      (unlockedStudent &&
        (unlockedStudent.SubmittedAt_S3 || unlockedStudent.Status_S3 !== 'ยังไม่ได้ดำเนินการ'))
  );
  const step2Submitted = Boolean(
    activeRecord &&
      (activeRecord.SubmittedAt_S2 || activeRecord.Status_S2 !== 'ยังไม่ได้ดำเนินการ')
  );
  const allVerified = Boolean(
    activeRecord &&
      activeRecord.Status_S2 === 'ผ่านการตรวจสอบ' &&
      activeRecord.Status_S3 === 'ผ่านการตรวจสอบ'
  );
  const allSubmittedWaiting = Boolean(
    activeRecord &&
      step2Submitted &&
      hasSubmittedStep3 &&
      !allVerified &&
      activeRecord.Status_S2 !== 'ต้องแก้ไขเอกสาร' &&
      activeRecord.Status_S3 !== 'ต้องแก้ไขเอกสาร'
  );
  const step2Editable = Boolean(
    activeRecord && activeRecord.Status_S2 !== 'ผ่านการตรวจสอบ'
  );

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <p className="text-xs font-medium text-[#7C4BA6] mb-1">ขั้นที่ 3 จาก 3</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          ส่งหลักฐานเอกสารเพิ่มเติม
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          สามารถเว้นว่างช่องที่ไม่ต้องการเปลี่ยนได้ และแก้ไขหรืออัปโหลดไฟล์ใหม่ได้จนกว่าเจ้าหน้าที่จะตรวจสอบเสร็จสิ้น
        </p>
      </div>

      {/* Gatekeeper */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-slate-800">
            ยืนยันตัวตนก่อนอัปโหลดหรือแก้ไขเอกสารเพิ่มเติม
          </h2>
          <p className="text-xs text-slate-500">
            กรอกเลขประจำตัวประชาชน 13 หลัก และวัน/เดือน/ปีเกิด (พ.ศ.) ที่ใช้ตอนสมัครเรียน (เช่น 14052554)
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyEligibility(lookupId, birthDateBE);
          }}
          className="grid grid-cols-1 md:grid-cols-[1fr_240px_auto] gap-3 items-end"
        >
          <div>
            <label
              htmlFor="step3-national-id"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              เลขประจำตัวประชาชน / รหัส G-Code / ผู้ไม่มีสัญชาติ 00+11หลัก
            </label>
            <input
              id="step3-national-id"
              type="text"
              maxLength={13}
              value={lookupId}
              onChange={(e) => setLookupId(sanitizePersonID(e.target.value, 13))}
              placeholder="เช่น 1100400123456 หรือ G123456789012"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>
          <div>
            <label
              htmlFor="step3-dob-be"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              วัน/เดือน/ปีเกิด (พ.ศ.)
            </label>
            <div className="relative">
              <input
                id="step3-dob-be"
                type={showDob ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={10}
                autoComplete="off"
                value={birthDateBE}
                onChange={(e) => setBirthDateBE(formatBirthDateBEInput(e.target.value))}
                placeholder="วว/ดด/ปปปป"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <button
                type="button"
                onClick={() => setShowDob((v) => !v)}
                aria-label={showDob ? 'ซ่อนวันเกิด' : 'แสดงวันเกิด'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                {showDob ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={verifying}
            className="h-11 px-6 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {verifying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Unlock className="w-4 h-4" />
            )}
            <span>ตรวจสอบสิทธิ์</span>
          </button>
        </form>
      </section>

      {gateError && (
        <div
          role="alert"
          className="animate-soft-enter rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">ไม่สามารถเปิดฟอร์มอัปโหลดได้</p>
            <p>{gateError.message}</p>
          </div>
        </div>
      )}

      {/* Save Success / All Done Banner */}
      {savedRecord && (
        <div className="animate-soft-enter rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-base font-semibold">
                {allVerified
                  ? 'ดำเนินการและผ่านการตรวจสอบครบทุกขั้นตอนแล้ว'
                  : allSubmittedWaiting
                  ? 'ดำเนินการเสร็จสิ้น รอตรวจสอบจากเจ้าหน้าที่'
                  : 'ส่งเอกสารเพิ่มเติมขั้นที่ 3 เรียบร้อยแล้ว'}
              </p>
              <p className="text-xs sm:text-sm opacity-90">
                {allVerified
                  ? 'เจ้าหน้าที่ได้ตรวจสอบข้อมูลและเอกสารของคุณครบถ้วนเรียบร้อยแล้ว'
                  : allSubmittedWaiting
                  ? 'ระบบบันทึกข้อมูลมอบตัวและเอกสารเพิ่มเติมของคุณครบถ้วนแล้ว สามารถกลับมาแก้ไขได้จนกว่าเจ้าหน้าที่จะตรวจสอบเสร็จสิ้น'
                  : 'กรุณาตรวจสอบและบันทึกข้อมูลในขั้นที่ 2 ให้ครบถ้วน เพื่อให้เจ้าหน้าที่ดำเนินการตรวจสอบได้'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {(!step2Submitted || step2Editable) && (
              <button
                type="button"
                onClick={() =>
                  jumpToStudentTabWithId('step2', savedRecord.NationalID, verifiedDobBE)
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-emerald-100/60 text-emerald-900 border border-emerald-300 text-xs sm:text-sm font-medium whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{step2Submitted ? 'กลับไปแก้ไขขั้นที่ 2' : 'ไปกรอกข้อมูลขั้นที่ 2'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => jumpToStudentTabWithId('status', savedRecord.NationalID)}
              className="px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              กลับหน้าตรวจสอบสถานะ
            </button>
          </div>
        </div>
      )}

      {unlockedStudent && (
        <form onSubmit={handleSubmit} className="space-y-6 animate-soft-enter">
          <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                ผู้มีสิทธิ์ส่งเอกสาร ·{' '}
                <span className="font-mono tabular-nums">
                  {formatThaiID(unlockedStudent.NationalID)}
                </span>
              </p>
              <p className="text-base font-semibold text-slate-900">
                {unlockedStudent.Prefix}
                {unlockedStudent.FirstName} {unlockedStudent.LastName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AdmissionResultBadge result={unlockedStudent.AdmissionResult} compact />
              <StepStatusBadge status={unlockedStudent.Status_S3} compact />
            </div>
          </div>

          {!savedRecord && allVerified && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>ดำเนินการและผ่านการตรวจสอบครบทุกขั้นตอนแล้ว</span>
            </div>
          )}

          {!savedRecord && allSubmittedWaiting && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 text-sm text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>
                <strong>ดำเนินการเสร็จสิ้น รอตรวจสอบจากเจ้าหน้าที่</strong> — หากต้องการเปลี่ยนไฟล์เอกสารสามารถอัปโหลดแทนที่และกดบันทึกแก้ไขได้ก่อนเจ้าหน้าที่ตรวจสอบเสร็จสิ้น
              </span>
            </div>
          )}

          {isLocked && !allVerified && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900 flex items-start gap-2.5">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>
                เอกสารขั้นที่ 3 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขหรืออัปโหลดเพิ่มเติมได้
              </span>
            </div>
          )}

          {unlockedStudent.Status_S3 === 'ต้องแก้ไขเอกสาร' && unlockedStudent.Remark_S3 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                <strong>หมายเหตุจากเจ้าหน้าที่:</strong> {unlockedStudent.Remark_S3}
              </span>
            </div>
          )}

          {submitError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
              {submitError}
            </div>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                แนะนำถ่ายรูปจากมือถือ (ย่ออัตโนมัติ) หรือ PDF ไม่เกิน 2 MB/ไฟล์ (รวมไม่เกิน 7 MB — ทยอยส่งทีละไฟล์ได้)
              </p>
              {(() => {
                const sizeInfo = validateTotalUploadSize(
                  [porPor1FullMeta, houseRegMeta, idCardMeta, guardianHouseRegMeta, otherDocMeta],
                  7
                );
                if (sizeInfo.totalMB <= 0) return null;
                return (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg border shrink-0 ${
                      sizeInfo.ok
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700 font-semibold'
                    }`}
                  >
                    ขนาดไฟล์ใหม่รวม {sizeInfo.totalMB.toFixed(2)} / 7.00 MB
                  </span>
                );
              })()}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Step3FileSlot
              title="1. ปพ.1 สำเร็จการศึกษา (บังคับ)"
              subtitle="สำเนาระเบียนแสดงผลการเรียนด้านหน้า-หลัง (เว้นว่างได้หากส่งแก้ไขเฉพาะไฟล์อื่น)"
              existingUrl={unlockedStudent.PorPor1FullURL}
              newMeta={porPor1FullMeta}
              busy={busySlot === 'pp1'}
              disabled={isLocked}
              onPick={(f) => void handlePickFile('pp1', f)}
              onClear={() => setPorPor1FullMeta(undefined)}
            />
            <Step3FileSlot
              title="2. ทะเบียนบ้านบิดา (บังคับ)"
              subtitle="หน้าที่มีชื่อบิดาชัดเจน พร้อมรับรองสำเนาถูกต้อง"
              existingUrl={unlockedStudent.HouseRegURL}
              newMeta={houseRegMeta}
              busy={busySlot === 'house'}
              disabled={isLocked}
              onPick={(f) => void handlePickFile('house', f)}
              onClear={() => setHouseRegMeta(undefined)}
            />
            <Step3FileSlot
              title="3. ทะเบียนบ้านมารดา (บังคับ)"
              subtitle="หน้าที่มีชื่อมารดาชัดเจน พร้อมรับรองสำเนาถูกต้อง"
              existingUrl={unlockedStudent.IDCardURL}
              newMeta={idCardMeta}
              busy={busySlot === 'idcard'}
              disabled={isLocked}
              onPick={(f) => void handlePickFile('idcard', f)}
              onClear={() => setIdCardMeta(undefined)}
            />
            <Step3FileSlot
              title="4. ทะเบียนบ้านผู้ปกครอง (กรณีผู้ปกครองไม่ใช่ บิดา-มารดา)"
              subtitle="หน้าที่มีชื่อผู้ปกครองชัดเจน แนบเฉพาะกรณีผู้ปกครองไม่ใช่บิดาหรือมารดา"
              existingUrl={unlockedStudent.GuardianHouseRegURL || ''}
              newMeta={guardianHouseRegMeta}
              busy={busySlot === 'guardianHouse'}
              disabled={isLocked}
              onPick={(f) => void handlePickFile('guardianHouse', f)}
              onClear={() => setGuardianHouseRegMeta(undefined)}
            />
            <Step3FileSlot
              title="5. เอกสารอื่นๆ"
              subtitle="ใบเปลี่ยนชื่อ-สกุล หรือหลักฐานเพิ่มเติม (ไม่บังคับ)"
              existingUrl={unlockedStudent.OtherDocURL}
              newMeta={otherDocMeta}
              busy={busySlot === 'other'}
              disabled={isLocked}
              onPick={(f) => void handlePickFile('other', f)}
              onClear={() => setOtherDocMeta(undefined)}
            />
            </div>
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                jumpToStudentTabWithId('step2', unlockedStudent.NationalID, verifiedDobBE)
              }
              className="h-12 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{step2Editable ? 'กลับไปดู/แก้ไขขั้นที่ 2' : 'กลับไปดูข้อมูลขั้นที่ 2'}</span>
            </button>

            {!isLocked && (
              <button
                type="submit"
                disabled={submitting || busySlot !== null}
                className="h-12 px-8 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังส่งเอกสาร...</span>
                  </>
                ) : (
                  <span>
                    {hasSubmittedStep3
                      ? 'บันทึกการแก้ไขเอกสารขั้นที่ 3'
                      : 'ส่งหลักฐานเอกสารขั้นที่ 3'}
                  </span>
                )}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

interface Step3FileSlotProps {
  title: string;
  subtitle: string;
  existingUrl: string;
  newMeta?: UploadedFileMeta;
  busy: boolean;
  disabled?: boolean;
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}

const Step3FileSlot: React.FC<Step3FileSlotProps> = ({
  title,
  subtitle,
  existingUrl,
  newMeta,
  busy,
  disabled = false,
  onPick,
  onClear,
}) => {
  const isViewableHttpUrl = /^https?:\/\//i.test(existingUrl);

  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        {existingUrl && !newMeta && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>มีไฟล์ที่ส่งไว้แล้ว</span>
            </span>
            {isViewableHttpUrl && (
              <a
                href={existingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4B236E] hover:underline inline-flex items-center gap-1 font-medium"
              >
                <span>ดูไฟล์ที่ส่งไว้</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </div>

      {busy ? (
        <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#4B236E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>กำลังเตรียมไฟล์...</span>
        </div>
      ) : newMeta ? (
        <div className="space-y-2">
          {newMeta.dataUrl.startsWith('data:image/') ? (
            <img
              src={newMeta.dataUrl}
              alt={newMeta.fileName}
              className="w-full h-28 object-cover rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="w-full h-20 rounded-lg border border-slate-200 bg-white flex flex-col items-center justify-center text-slate-500">
              <FileImage className="w-5 h-5 mb-1" />
              <span className="text-xs px-2 truncate max-w-full">{newMeta.fileName}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono truncate">
              {newMeta.originalSizeKB && newMeta.compressedSizeKB
                ? `ไฟล์ใหม่: ${newMeta.originalSizeKB}KB → ${newMeta.compressedSizeKB}KB`
                : newMeta.fileName}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="text-rose-600 hover:underline shrink-0"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      ) : disabled ? (
        <div className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-500">
          <Lock className="w-3.5 h-3.5" />
          <span>ล็อกการแก้ไขแล้ว</span>
        </div>
      ) : (
        <label className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:border-[#4B236E] hover:text-[#4B236E] cursor-pointer transition-colors">
          <Upload className="w-3.5 h-3.5" />
          <span>{existingUrl ? 'อัปโหลดไฟล์ใหม่แทนที่' : 'เลือกไฟล์อัปโหลด'}</span>
          <input
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => {
              onPick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      )}
    </div>
  );
};

