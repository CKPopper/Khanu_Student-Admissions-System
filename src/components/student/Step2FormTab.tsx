import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  ApiErrorCode,
  BLOOD_GROUP_OPTIONS,
  GUARDIAN_RELATION_OPTIONS,
  RELIGION_OPTIONS,
  StudentRecord,
} from '../../types';
import {
  formatBirthDateBEInput,
  formatThaiID,
  isValidThaiIDForApp,
  normalizeBirthDateToBE,
  sanitizeDigits,
} from '../../utils';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

export const Step2FormTab: React.FC = () => {
  const {
    configFlags,
    verifyStudentAccess,
    submitStep2,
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

  // Form fields
  const [nameEN, setNameEN] = useState('');
  const [nationality, setNationality] = useState('ไทย');
  const [religion, setReligion] = useState('พุทธ');
  const [bloodGroup, setBloodGroup] = useState('ไม่ทราบ');
  const [medicalAllergy, setMedicalAllergy] = useState('');
  const [consentSensitive, setConsentSensitive] = useState(false);

  const [houseNo, setHouseNo] = useState('');
  const [moo, setMoo] = useState('');
  const [road, setRoad] = useState('');
  const [subDistrict, setSubDistrict] = useState('');
  const [district, setDistrict] = useState('ขาณุวรลักษบุรี');
  const [province, setProvince] = useState('กำแพงเพชร');
  const [postalCode, setPostalCode] = useState('62130');

  const [fatherName, setFatherName] = useState('');
  const [fatherID, setFatherID] = useState('');
  const [fatherOccupation, setFatherOccupation] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');

  const [motherName, setMotherName] = useState('');
  const [motherID, setMotherID] = useState('');
  const [motherOccupation, setMotherOccupation] = useState('');
  const [motherPhone, setMotherPhone] = useState('');

  const [guardianRelation, setGuardianRelation] = useState('บิดา');
  const [guardianName, setGuardianName] = useState('');
  const [guardianID, setGuardianID] = useState('');
  const [guardianOccupation, setGuardianOccupation] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<StudentRecord | null>(null);

  const hydrateFormFromRecord = (record: StudentRecord) => {
    setNameEN(record.NameEN || '');
    setNationality(record.Nationality || 'ไทย');
    setReligion(record.Religion || 'พุทธ');
    setBloodGroup(record.BloodGroup || 'ไม่ทราบ');
    setMedicalAllergy(record.MedicalAllergy || '');
    setConsentSensitive(record.ConsentSensitive);
    setHouseNo(record.HouseNo || '');
    setMoo(record.Moo || '');
    setRoad(record.Road || '');
    setSubDistrict(record.SubDistrict || '');
    setDistrict(record.District || 'ขาณุวรลักษบุรี');
    setProvince(record.Province || 'กำแพงเพชร');
    setPostalCode(record.PostalCode || '62130');
    setFatherName(record.FatherName || '');
    setFatherID(record.FatherID || '');
    setFatherOccupation(record.FatherOccupation || '');
    setFatherPhone(record.FatherPhone || '');
    setMotherName(record.MotherName || '');
    setMotherID(record.MotherID || '');
    setMotherOccupation(record.MotherOccupation || '');
    setMotherPhone(record.MotherPhone || '');
    setGuardianRelation(record.GuardianRelation || 'บิดา');
    setGuardianName(record.GuardianName || '');
    setGuardianID(record.GuardianID || '');
    setGuardianOccupation(record.GuardianOccupation || '');
    setGuardianPhone(record.GuardianPhone || '');
  };

  const verifyEligibility = (targetId: string, targetDobBE: string) => {
    setVerifying(true);
    setGateError(null);
    setSavedRecord(null);
    setSubmitError(null);

    const clean = sanitizeDigits(targetId, 13);
    const normalizedDob = normalizeBirthDateToBE(targetDobBE);

    void (async () => {
      if (!isValidThaiIDForApp(clean)) {
        setVerifying(false);
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        setGateError({
          code: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง กรุณาตรวจสอบให้ครบ 13 หลัก',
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
      hydrateFormFromRecord(res.data);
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
      if (nextId && nextDob && configFlags.IS_OPEN_STEP2) {
        verifyEligibility(nextId, nextDob);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId, prefillBirthDateBE]);

  const copyParentToGuardian = (who: 'father' | 'mother') => {
    if (who === 'father') {
      setGuardianRelation('บิดา');
      setGuardianName(fatherName);
      setGuardianID(fatherID);
      setGuardianOccupation(fatherOccupation);
      setGuardianPhone(fatherPhone);
    } else {
      setGuardianRelation('มารดา');
      setGuardianName(motherName);
      setGuardianID(motherID);
      setGuardianOccupation(motherOccupation);
      setGuardianPhone(motherPhone);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedStudent || !verifiedDobBE) return;
    if (unlockedStudent.Status_S2 === 'ผ่านการตรวจสอบ') {
      setSubmitError('ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้');
      return;
    }

    setSubmitError(null);
    setSubmitting(true);

    const res = await submitStep2({
      NationalID: unlockedStudent.NationalID,
      BirthDateBE: verifiedDobBE,
      NameEN: nameEN,
      Nationality: nationality,
      Religion: religion,
      BloodGroup: bloodGroup,
      MedicalAllergy: medicalAllergy,
      ConsentSensitive: consentSensitive,
      HouseNo: houseNo,
      Moo: moo,
      Road: road,
      SubDistrict: subDistrict,
      District: district,
      Province: province,
      PostalCode: postalCode,
      FatherName: fatherName,
      FatherID: fatherID,
      FatherOccupation: fatherOccupation,
      FatherPhone: fatherPhone,
      MotherName: motherName,
      MotherID: motherID,
      MotherOccupation: motherOccupation,
      MotherPhone: motherPhone,
      GuardianRelation: guardianRelation,
      GuardianName: guardianName,
      GuardianID: guardianID,
      GuardianOccupation: guardianOccupation,
      GuardianPhone: guardianPhone,
    });

    setSubmitting(false);
    if (!res.ok || !res.data) {
      setSubmitError(res.message || 'บันทึกข้อมูลไม่สำเร็จ');
      return;
    }
    setSavedRecord(res.data);
    setUnlockedStudent(res.data);
  };

  const handleGoToStep3 = () => {
    if (!unlockedStudent) return;
    jumpToStudentTabWithId('step3', unlockedStudent.NationalID, verifiedDobBE);
  };

  if (!configFlags.IS_OPEN_STEP2) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center animate-soft-enter">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          ปิดรับบันทึกข้อมูลมอบตัว (ขั้นที่ 2) แล้ว
        </h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
          หากมีข้อสงสัยหรือจำเป็นต้องแก้ไขข้อมูล กรุณาติดต่อฝ่ายรับสมัครโรงเรียนขาณุวิทยา
        </p>
      </div>
    );
  }

  const isLocked = unlockedStudent?.Status_S2 === 'ผ่านการตรวจสอบ';
  const hasSubmittedStep2 = Boolean(
    savedRecord ||
      (unlockedStudent &&
        (unlockedStudent.SubmittedAt_S2 || unlockedStudent.Status_S2 !== 'ยังไม่ได้ดำเนินการ'))
  );
  const canProceedToStep3 = Boolean(hasSubmittedStep2 || isLocked);

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <p className="text-xs font-medium text-[#7C4BA6] mb-1">ขั้นที่ 2 จาก 3</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          บันทึกข้อมูลมอบตัว
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          สำหรับผู้สมัครที่ผ่านขั้นที่ 1 และมีผลคัดเลือกเป็น &ldquo;ผ่านการคัดเลือก (ตัวจริง)&rdquo; สามารถเข้ากลับมาแก้ไขข้อมูลได้จนกว่าเจ้าหน้าที่จะตรวจสอบเสร็จสิ้น
        </p>
      </div>

      {/* Step 2 Gatekeeper */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-slate-800">
            ยืนยันตัวตนก่อนเปิดหรือแก้ไขข้อมูลมอบตัว
          </h2>
          <p className="text-xs text-slate-500">
            กรอกเลขประจำตัวประชาชน 13 หลัก และวัน/เดือน/ปีเกิด (พ.ศ.) ที่ใช้ตอนสมัครเรียน (เช่น 14/05/2554)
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
              htmlFor="step2-national-id"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              เลขประจำตัวประชาชน 13 หลัก
            </label>
            <input
              id="step2-national-id"
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={lookupId}
              onChange={(e) => setLookupId(sanitizeDigits(e.target.value, 13))}
              placeholder="กรอกเลขบัตรประชาชน 13 หลัก"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>
          <div>
            <label
              htmlFor="step2-dob-be"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              วัน/เดือน/ปีเกิด (พ.ศ.)
            </label>
            <div className="relative">
              <input
                id="step2-dob-be"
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

      {/* Gatekeeper Error Banner */}
      {gateError && (
        <div
          role="alert"
          className="animate-soft-enter rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">ไม่สามารถเปิดฟอร์มได้</p>
            <p>{gateError.message}</p>
          </div>
        </div>
      )}

      {/* Save Success */}
      {savedRecord && (
        <div className="animate-soft-enter rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-900">
          <div className="flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">บันทึกข้อมูลมอบตัวขั้นที่ 2 เรียบร้อยแล้ว</p>
              <p className="text-xs opacity-90">
                สถานะขั้นที่ 2 เปลี่ยนเป็น &ldquo;รอตรวจสอบ&rdquo; กรุณาดำเนินการขั้นที่ 3 ต่อเพื่อส่งเอกสารเพิ่มเติม
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGoToStep3}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            <span>ไปขั้นที่ 3 (ส่งเอกสารเพิ่มเติม)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unlocked Form */}
      {unlockedStudent && (
        <form onSubmit={handleSubmit} className="space-y-6 animate-soft-enter">
          {/* Student Header Summary */}
          <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                ผู้มีสิทธิ์มอบตัว ·{' '}
                <span className="font-mono tabular-nums">
                  {formatThaiID(unlockedStudent.NationalID)}
                </span>
              </p>
              <p className="text-base font-semibold text-slate-900">
                {unlockedStudent.Prefix}
                {unlockedStudent.FirstName} {unlockedStudent.LastName}
                <span className="font-normal text-sm text-slate-600 ml-2">
                  ({unlockedStudent.AssignedTrack || unlockedStudent.TrackChoice} ·{' '}
                  {unlockedStudent.AssignedRoom || unlockedStudent.Level})
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AdmissionResultBadge result={unlockedStudent.AdmissionResult} compact />
              <StepStatusBadge status={unlockedStudent.Status_S2} compact />
            </div>
          </div>

          {isLocked ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900 flex items-start gap-2.5">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <span>
                ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้ (แสดงผลแบบอ่านอย่างเดียว)
              </span>
            </div>
          ) : (
            unlockedStudent.Status_S2 === 'รอตรวจสอบ' && (
              <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 text-sm text-amber-900 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  คุณส่งข้อมูลขั้นที่ 2 แล้ว (อยู่ระหว่างรอตรวจสอบ) หากพบจุดที่ต้องแก้ไขสามารถปรับปรุงและกดบันทึกซ้ำได้ก่อนเจ้าหน้าที่ยืนยันผล
                </span>
              </div>
            )
          )}

          {unlockedStudent.Status_S2 === 'ต้องแก้ไขเอกสาร' && unlockedStudent.Remark_S2 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                <strong>หมายเหตุจากเจ้าหน้าที่:</strong> {unlockedStudent.Remark_S2}
              </span>
            </div>
          )}

          {submitError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
              {submitError}
            </div>
          )}

          <fieldset disabled={isLocked} className="space-y-6 disabled:opacity-80">
            {/* General Info */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                ข้อมูลนักเรียนเพิ่มเติม
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ชื่อ-นามสกุล ภาษาอังกฤษ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nameEN}
                    onChange={(e) => setNameEN(e.target.value)}
                    placeholder="เช่น Mr. Kittipong Jaiman"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    สัญชาติ
                  </label>
                  <input
                    type="text"
                    required
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                  />
                </div>
              </div>

              {/* Sensitive Data Section (Split Consent) */}
              <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      ส่วนข้อมูลส่วนบุคคลอ่อนไหว (ศาสนา กรุ๊ปเลือด และประวัติแพ้ยา/อาหาร)
                    </h3>
                    <p className="text-xs text-slate-500">
                      แยกขอความยินยอมต่างหากตามมาตรา 26 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-sm text-slate-700 bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentSensitive}
                    onChange={(e) => setConsentSensitive(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#4B236E] focus:ring-[#4B236E]"
                  />
                  <span>
                    ข้าพเจ้ายินยอมให้โรงเรียนเก็บรวบรวมข้อมูลศาสนา กรุ๊ปเลือด และข้อมูลสุขภาพเพื่อดูแลความปลอดภัยและจัดกิจกรรมของนักเรียน
                  </span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ศาสนา
                    </label>
                    <select
                      value={religion}
                      disabled={!consentSensitive || isLocked}
                      onChange={(e) => setReligion(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm"
                    >
                      {RELIGION_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      กรุ๊ปเลือด
                    </label>
                    <select
                      value={bloodGroup}
                      disabled={!consentSensitive || isLocked}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm"
                    >
                      {BLOOD_GROUP_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ประวัติแพ้ยา / อาหาร
                    </label>
                    <input
                      type="text"
                      disabled={!consentSensitive || isLocked}
                      value={medicalAllergy}
                      onChange={(e) => setMedicalAllergy(e.target.value)}
                      placeholder="ไม่มี หรือระบุรายละเอียด"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Address (DMC Split Fields) */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                ที่อยู่ตามทะเบียนบ้าน
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">บ้านเลขที่</label>
                  <input
                    type="text"
                    required
                    value={houseNo}
                    onChange={(e) => setHouseNo(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">หมู่ที่</label>
                  <input
                    type="text"
                    value={moo}
                    onChange={(e) => setMoo(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-2 lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">ถนน / ซอย</label>
                  <input
                    type="text"
                    value={road}
                    onChange={(e) => setRoad(e.target.value)}
                    placeholder="ระบุหรือเว้นว่าง"
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                </div>
                <div className="col-span-2 lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">ตำบล / แขวง</label>
                  <input
                    type="text"
                    required
                    value={subDistrict}
                    onChange={(e) => setSubDistrict(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">อำเภอ / เขต</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">จังหวัด</label>
                  <input
                    type="text"
                    required
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">รหัสไปรษณีย์</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(sanitizeDigits(e.target.value, 5))}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
            </section>

            {/* Father, Mother, Guardian */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
              <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                ข้อมูลบิดา - มารดา - ผู้ปกครอง
              </h2>

              {/* Father */}
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-800">ข้อมูลบิดา</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <input
                    type="text"
                    placeholder="ชื่อ-นามสกุล บิดา"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="เลขบัตรประชาชน 13 หลัก"
                    value={fatherID}
                    onChange={(e) => setFatherID(sanitizeDigits(e.target.value, 13))}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder="อาชีพ"
                    value={fatherOccupation}
                    onChange={(e) => setFatherOccupation(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="เบอร์โทรศัพท์"
                    value={fatherPhone}
                    onChange={(e) => setFatherPhone(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Mother */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <p className="text-sm font-medium text-slate-800">ข้อมูลมารดา</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <input
                    type="text"
                    placeholder="ชื่อ-นามสกุล มารดา"
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="เลขบัตรประชาชน 13 หลัก"
                    value={motherID}
                    onChange={(e) => setMotherID(sanitizeDigits(e.target.value, 13))}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder="อาชีพ"
                    value={motherOccupation}
                    onChange={(e) => setMotherOccupation(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="เบอร์โทรศัพท์"
                    value={motherPhone}
                    onChange={(e) => setMotherPhone(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Guardian */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-800">ข้อมูลผู้ปกครองที่ดูแลนักเรียน</p>
                  {!isLocked && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => copyParentToGuardian('father')}
                        className="text-xs px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                      >
                        คัดลอกข้อมูลบิดา
                      </button>
                      <button
                        type="button"
                        onClick={() => copyParentToGuardian('mother')}
                        className="text-xs px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                      >
                        คัดลอกข้อมูลมารดา
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  <select
                    value={guardianRelation}
                    onChange={(e) => setGuardianRelation(e.target.value)}
                    className="h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 text-sm"
                  >
                    {GUARDIAN_RELATION_OPTIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="ชื่อ-นามสกุล ผู้ปกครอง"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={13}
                    placeholder="เลขบัตรประชาชน 13 หลัก"
                    value={guardianID}
                    onChange={(e) => setGuardianID(sanitizeDigits(e.target.value, 13))}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder="อาชีพ"
                    value={guardianOccupation}
                    onChange={(e) => setGuardianOccupation(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="เบอร์โทรศัพท์ติดต่อได้"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="h-11 px-3.5 rounded-lg border border-slate-300 disabled:bg-slate-50 text-sm tabular-nums"
                  />
                </div>
              </div>
            </section>
          </fieldset>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
            {!isLocked && (
              <button
                type="submit"
                disabled={submitting}
                className="h-12 px-8 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังบันทึกข้อมูล...</span>
                  </>
                ) : (
                  <span>
                    {hasSubmittedStep2
                      ? 'บันทึกการแก้ไขข้อมูลขั้นที่ 2'
                      : 'บันทึกข้อมูลมอบตัวขั้นที่ 2'}
                  </span>
                )}
              </button>
            )}

            {canProceedToStep3 && (
              <button
                type="button"
                onClick={handleGoToStep3}
                className={`h-12 px-7 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  isLocked
                    ? 'bg-[#4B236E] hover:bg-[#361752] text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <span>ไปขั้นที่ 3 (ส่งเอกสารเพิ่มเติม)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

