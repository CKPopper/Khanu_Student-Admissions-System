import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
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
  USE_MOCK_DATA,
} from '../../types';
import {
  formatThaiID,
  isValidThaiIDForApp,
  sanitizeDigits,
} from '../../utils';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

export const Step2FormTab: React.FC = () => {
  const {
    configFlags,
    checkStatus,
    getStudentById,
    submitStep2,
    prefillNationalId,
    setPrefillNationalId,
    jumpToStudentTabWithId,
  } = useMockStore();

  const [lookupId, setLookupId] = useState(prefillNationalId || '');
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<{ code: ApiErrorCode; message: string } | null>(null);
  const [unlockedStudent, setUnlockedStudent] = useState<StudentRecord | null>(null);

  // Form fields (exact spec column names)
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

  const verifyEligibility = (targetId: string) => {
    setVerifying(true);
    setGateError(null);
    setSavedRecord(null);
    setSubmitError(null);

    const clean = sanitizeDigits(targetId, 13);
    void (async () => {
      if (!isValidThaiIDForApp(clean)) {
        setVerifying(false);
        setUnlockedStudent(null);
        setGateError({
          code: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้องตามสูตร Checksum 13 หลัก',
        });
        return;
      }

      let record: StudentRecord | undefined;
      if (USE_MOCK_DATA) {
        record = getStudentById(clean);
      } else {
        const res = await checkStatus(clean);
        if (!res.ok || !res.data) {
          setVerifying(false);
          setUnlockedStudent(null);
          setGateError({
            code: res.error || 'NOT_FOUND',
            message: res.message || 'ไม่พบข้อมูลการสมัครขั้นที่ 1 ในระบบ',
          });
          return;
        }
        const d = res.data;
        record = {
          NationalID: d.NationalID,
          ApplicationNo: d.ApplicationNo,
          Prefix: d.Prefix,
          FirstName: d.MaskedName,
          LastName: '',
          BirthDate: '',
          Gender: '',
          Level: d.Level,
          ApplyType: d.ApplyType,
          TrackChoice: d.TrackChoice,
          Phone: '',
          PrevSchool: '',
          GPAX: '',
          DocType: 'ปพ.1',
          PhotoURL: '',
          DocURL: '',
          SpecialDocURL: '',
          ConsentPDPA: true,
          SubmittedAt_S1: d.SubmittedAt_S1,
          Status_S1: d.Status_S1,
          Remark_S1: d.Remark_S1,
          NameEN: '',
          Nationality: 'ไทย',
          Religion: 'พุทธ',
          BloodGroup: 'ไม่ทราบ',
          MedicalAllergy: '',
          ConsentSensitive: false,
          HouseNo: '',
          Moo: '',
          Road: '',
          SubDistrict: '',
          District: 'ขาณุวรลักษบุรี',
          Province: 'กำแพงเพชร',
          PostalCode: '62130',
          FatherName: '',
          FatherID: '',
          FatherOccupation: '',
          FatherPhone: '',
          MotherName: '',
          MotherID: '',
          MotherOccupation: '',
          MotherPhone: '',
          GuardianRelation: 'บิดา',
          GuardianName: '',
          GuardianID: '',
          GuardianOccupation: '',
          GuardianPhone: '',
          SubmittedAt_S2: '',
          Status_S2: d.Status_S2,
          Remark_S2: d.Remark_S2,
          PorPor1FullURL: '',
          HouseRegURL: '',
          IDCardURL: '',
          OtherDocURL: '',
          SubmittedAt_S3: '',
          Status_S3: d.Status_S3,
          Remark_S3: d.Remark_S3,
          AdmissionResult: d.AdmissionResult || 'รอประกาศผล',
          AssignedTrack: d.AssignedTrack || '',
          AssignedRoom: d.AssignedRoom || '',
          ReserveRank: d.ReserveRank || '',
          ConfirmDeadline: d.ConfirmDeadline || '',
          UpdatedAt: d.UpdatedAt,
        };
      }

      setVerifying(false);
      if (!record) {
        setUnlockedStudent(null);
        setGateError({
          code: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลการสมัครขั้นที่ 1 สำหรับเลขประจำตัวประชาชนนี้',
        });
        return;
      }
      if (record.Status_S1 !== 'ผ่านการตรวจสอบ') {
        setUnlockedStudent(null);
        setGateError({
          code: 'STEP1_REQUIRED',
          message: `ยังไม่ผ่านการตรวจสอบเอกสารขั้นที่ 1 (สถานะปัจจุบัน: ${record.Status_S1})`,
        });
        return;
      }
      if (record.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
        setUnlockedStudent(null);
        setGateError({
          code: 'NOT_ADMITTED',
          message: `ไม่สามารถเข้าใช้งานขั้นที่ 2 ได้ เนื่องจากผลคัดเลือกคือ "${record.AdmissionResult}" (เปิดเฉพาะตัวจริงเท่านั้น)`,
        });
        return;
      }

      setUnlockedStudent(record);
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
    })();
  };

  useEffect(() => {
    if (prefillNationalId) {
      setLookupId(prefillNationalId);
      setPrefillNationalId('');
      if (configFlags.IS_OPEN_STEP2) {
        verifyEligibility(prefillNationalId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId]);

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
    if (!unlockedStudent) return;
    setSubmitError(null);
    setSubmitting(true);

    const res = await submitStep2({
      NationalID: unlockedStudent.NationalID,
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
          เปิดสวิตช์ <span className="font-mono text-xs text-slate-700">IS_OPEN_STEP2</span> ในแถบ Dev Control เพื่อทดสอบฟอร์มนี้
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <p className="text-xs font-medium text-[#9A741B] mb-1">ขั้นที่ 2 จาก 3 · submitStep2</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          บันทึกข้อมูลมอบตัว (ข้อความล้วน)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          สำหรับผู้สมัครที่ผ่านขั้นที่ 1 และมีผลคัดเลือกเป็น &ldquo;ผ่านการคัดเลือก (ตัวจริง)&rdquo; เท่านั้น
        </p>
      </div>

      {/* Step 2 Gatekeeper */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <label
          htmlFor="step2-national-id"
          className="block text-sm font-medium text-slate-800"
        >
          ยืนยันสิทธิ์ด้วยเลขประจำตัวประชาชน 13 หลักก่อนเปิดฟอร์ม
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="step2-national-id"
            type="text"
            inputMode="numeric"
            maxLength={13}
            value={lookupId}
            onChange={(e) => setLookupId(sanitizeDigits(e.target.value, 13))}
            placeholder="กรอกเลขบัตรประชาชน 13 หลัก"
            className="flex-1 h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
          />
          <button
            type="button"
            disabled={verifying}
            onClick={() => verifyEligibility(lookupId)}
            className="h-11 px-6 rounded-lg bg-[#162D50] hover:bg-[#0F213D] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {verifying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Unlock className="w-4 h-4" />
            )}
            <span>ตรวจสอบสิทธิ์</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
          <span>ทดสอบสิทธิ์:</span>
          {[
            { id: '1100400123456', note: 'ปลดล็อกได้' },
            { id: '1100400999999', note: 'STEP1_REQUIRED' },
            { id: '1100400888888', note: 'NOT_ADMITTED' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setLookupId(item.id);
                verifyEligibility(item.id);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
            >
              <span className="font-mono font-medium text-[#162D50] tabular-nums">{item.id}</span>
              <span className="text-slate-400">·</span>
              <span>{item.note}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Gatekeeper Error Banner */}
      {gateError && (
        <div
          role="alert"
          className="animate-soft-enter rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">
              ไม่สามารถเปิดฟอร์มได้{' '}
              <span className="font-mono text-xs px-1.5 py-0.5 bg-rose-100 rounded text-rose-800">
                {gateError.code}
              </span>
            </p>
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
            onClick={() => jumpToStudentTabWithId('step3', savedRecord.NationalID)}
            className="px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#0F213D] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            ไปขั้นที่ 3 (ส่งเอกสารเพิ่มเติม)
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

          {unlockedStudent.Status_S2 === 'ต้องแก้ไขเอกสาร' && unlockedStudent.Remark_S2 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                <strong>หมายเหตุจากครู (Remark_S2):</strong> {unlockedStudent.Remark_S2}
              </span>
            </div>
          )}

          {submitError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
              {submitError}
            </div>
          )}

          {/* General Info */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
              ข้อมูลนักเรียนเพิ่มเติม (DMC)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ชื่อ-นามสกุล ภาษาอังกฤษ (NameEN) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameEN}
                  onChange={(e) => setNameEN(e.target.value)}
                  placeholder="เช่น Mr. Kittipong Jaiman"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  สัญชาติ (Nationality)
                </label>
                <input
                  type="text"
                  required
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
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
                    แยกขอความยินยอมต่างหากตามมาตรา 26 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-sm text-slate-700 bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentSensitive}
                  onChange={(e) => setConsentSensitive(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#162D50] focus:ring-[#162D50]"
                />
                <span>
                  ข้าพเจ้ายินยอมให้โรงเรียนเก็บรวบรวมข้อมูลศาสนา กรุ๊ปเลือด และข้อมูลสุขภาพเพื่อดูแลความปลอดภัยและจัดกิจกรรมของนักเรียน (<span className="font-mono text-xs">ConsentSensitive</span>)
                </span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ศาสนา (Religion)
                  </label>
                  <select
                    value={religion}
                    disabled={!consentSensitive}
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
                    กรุ๊ปเลือด (BloodGroup)
                  </label>
                  <select
                    value={bloodGroup}
                    disabled={!consentSensitive}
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
                    ประวัติแพ้ยา / อาหาร (MedicalAllergy)
                  </label>
                  <input
                    type="text"
                    disabled={!consentSensitive}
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
              ที่อยู่ตามทะเบียนบ้าน (แยกฟิลด์รองรับ DMC)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">บ้านเลขที่</label>
                <input
                  type="text"
                  required
                  value={houseNo}
                  onChange={(e) => setHouseNo(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">หมู่ที่</label>
                <input
                  type="text"
                  value={moo}
                  onChange={(e) => setMoo(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
                />
              </div>
              <div className="col-span-2 lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">ถนน / ซอย</label>
                <input
                  type="text"
                  value={road}
                  onChange={(e) => setRoad(e.target.value)}
                  placeholder="ระบุหรือเว้นว่าง"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="col-span-2 lg:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">ตำบล / แขวง</label>
                <input
                  type="text"
                  required
                  value={subDistrict}
                  onChange={(e) => setSubDistrict(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">อำเภอ / เขต</label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">จังหวัด</label>
                <input
                  type="text"
                  required
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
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
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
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
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder="เลขบัตรประชาชน 13 หลัก"
                  value={fatherID}
                  onChange={(e) => setFatherID(sanitizeDigits(e.target.value, 13))}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                />
                <input
                  type="text"
                  placeholder="อาชีพ"
                  value={fatherOccupation}
                  onChange={(e) => setFatherOccupation(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="tel"
                  placeholder="เบอร์โทรศัพท์"
                  value={fatherPhone}
                  onChange={(e) => setFatherPhone(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm tabular-nums"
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
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder="เลขบัตรประชาชน 13 หลัก"
                  value={motherID}
                  onChange={(e) => setMotherID(sanitizeDigits(e.target.value, 13))}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                />
                <input
                  type="text"
                  placeholder="อาชีพ"
                  value={motherOccupation}
                  onChange={(e) => setMotherOccupation(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="tel"
                  placeholder="เบอร์โทรศัพท์"
                  value={motherPhone}
                  onChange={(e) => setMotherPhone(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                />
              </div>
            </div>

            {/* Guardian */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800">ข้อมูลผู้ปกครองที่ดูแลนักเรียน</p>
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
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <select
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm"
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
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder="เลขบัตรประชาชน 13 หลัก"
                  value={guardianID}
                  onChange={(e) => setGuardianID(sanitizeDigits(e.target.value, 13))}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                />
                <input
                  type="text"
                  placeholder="อาชีพ"
                  value={guardianOccupation}
                  onChange={(e) => setGuardianOccupation(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="เบอร์โทรศัพท์ติดต่อได้"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  className="h-11 px-3.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-12 px-8 rounded-xl bg-[#162D50] hover:bg-[#0F213D] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังบันทึกข้อมูล...</span>
                </>
              ) : (
                <span>บันทึกข้อมูลมอบตัวขั้นที่ 2</span>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
