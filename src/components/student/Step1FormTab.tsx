import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  Loader2,
  Lock,
  Printer,
  RotateCcw,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  APPLY_TYPES_M1,
  APPLY_TYPES_M4,
  DocTypeOption,
  LevelOption,
  PREFIX_OPTIONS,
  SCHOOL_INFO,
  StudentRecord,
  TRACK_OPTIONS_M1,
  TRACK_OPTIONS_M4,
  UploadedFileMeta,
} from '../../types';
import {
  compressImageWithCanvas,
  formatThaiDateOnly,
  formatThaiDateTime,
  formatThaiID,
  isValidThaiIDForApp,
  sanitizeDigits,
} from '../../utils';
import { SchoolEmblem } from '../SchoolImages';
import { StepStatusBadge } from '../StatusBadge';

export const Step1FormTab: React.FC = () => {
  const {
    configFlags,
    submitStep1,
    getStudentById,
    prefillNationalId,
    setPrefillNationalId,
    jumpToStudentTabWithId,
  } = useMockStore();

  const [nationalId, setNationalId] = useState(prefillNationalId || '');
  const [prefix, setPrefix] = useState('นาย');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('ชาย');
  const [level, setLevel] = useState<LevelOption>('ม.4');
  const [applyType, setApplyType] = useState(APPLY_TYPES_M4[0]);
  const [trackChoice, setTrackChoice] = useState(TRACK_OPTIONS_M4[0]);
  const [phone, setPhone] = useState('');
  const [prevSchool, setPrevSchool] = useState('');
  const [gpax, setGpax] = useState('');
  const [docType, setDocType] = useState<DocTypeOption>('ปพ.1');
  const [consentPDPA, setConsentPDPA] = useState(false);

  const [photoMeta, setPhotoMeta] = useState<UploadedFileMeta | undefined>();
  const [docMeta, setDocMeta] = useState<UploadedFileMeta | undefined>();
  const [specialDocMeta, setSpecialDocMeta] = useState<UploadedFileMeta | undefined>();
  const [compressingField, setCompressingField] = useState<string | null>(null);

  const [pdpaModalOpen, setPdpaModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<StudentRecord | null>(null);
  const [isRevisionMode, setIsRevisionMode] = useState(false);

  const loadExistingIntoForm = (id: string) => {
    const clean = sanitizeDigits(id, 13);
    const existing = getStudentById(clean);
    if (!existing) {
      setIsRevisionMode(false);
      return;
    }
    setNationalId(existing.NationalID);
    setPrefix(existing.Prefix);
    setFirstName(existing.FirstName);
    setLastName(existing.LastName);
    setBirthDate(existing.BirthDate);
    setGender(existing.Gender);
    setLevel(existing.Level);
    setApplyType(existing.ApplyType);
    setTrackChoice(existing.TrackChoice);
    setPhone(existing.Phone);
    setPrevSchool(existing.PrevSchool);
    setGpax(existing.GPAX);
    setDocType(existing.DocType);
    setConsentPDPA(existing.ConsentPDPA);
    setPhotoMeta(existing.PhotoMeta);
    setDocMeta(existing.DocMeta);
    setSpecialDocMeta(existing.SpecialDocMeta);
    setIsRevisionMode(true);
  };

  useEffect(() => {
    if (prefillNationalId) {
      setNationalId(prefillNationalId);
      loadExistingIntoForm(prefillNationalId);
      setPrefillNationalId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId]);

  const handleLevelChange = (nextLevel: LevelOption) => {
    setLevel(nextLevel);
    if (nextLevel === 'ม.1') {
      setApplyType(APPLY_TYPES_M1[0]);
      setTrackChoice(TRACK_OPTIONS_M1[0]);
    } else {
      setApplyType(APPLY_TYPES_M4[0]);
      setTrackChoice(TRACK_OPTIONS_M4[0]);
    }
  };

  const handleFileChange = async (
    field: 'photo' | 'doc' | 'special',
    file: File | undefined
  ) => {
    if (!file) return;
    setCompressingField(field);
    setErrorMsg(null);
    try {
      const result = await compressImageWithCanvas(file, 960, 0.72);
      const meta: UploadedFileMeta = {
        ...result,
        uploadedAt: new Date().toISOString(),
      };
      if (field === 'photo') setPhotoMeta(meta);
      if (field === 'doc') setDocMeta(meta);
      if (field === 'special') setSpecialDocMeta(meta);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลไฟล์ได้');
    } finally {
      setCompressingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidThaiIDForApp(nationalId)) {
      setErrorMsg('เลขประจำตัวประชาชนไม่ผ่านการตรวจสอบ Checksum 13 หลัก');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('กรุณากรอกชื่อและนามสกุลให้ครบถ้วน');
      return;
    }
    if (!consentPDPA) {
      setErrorMsg('กรุณาติ๊กยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนส่งใบสมัคร');
      return;
    }

    setSubmitting(true);
    const res = await submitStep1({
      NationalID: nationalId,
      Prefix: prefix,
      FirstName: firstName,
      LastName: lastName,
      BirthDate: birthDate,
      Gender: gender,
      Level: level,
      ApplyType: applyType,
      TrackChoice: trackChoice,
      Phone: phone,
      PrevSchool: prevSchool,
      GPAX: gpax,
      DocType: docType,
      PhotoMeta: photoMeta,
      DocMeta: docMeta,
      SpecialDocMeta: specialDocMeta,
      ConsentPDPA: consentPDPA,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setErrorMsg(res.message || 'ส่งข้อมูลไม่สำเร็จ');
      return;
    }

    setSubmittedRecord(res.data);
  };

  const resetForNew = () => {
    setSubmittedRecord(null);
    setNationalId('');
    setFirstName('');
    setLastName('');
    setBirthDate('');
    setPhone('');
    setPrevSchool('');
    setGpax('');
    setConsentPDPA(false);
    setPhotoMeta(undefined);
    setDocMeta(undefined);
    setSpecialDocMeta(undefined);
    setIsRevisionMode(false);
    setErrorMsg(null);
  };

  const existingRecord =
    nationalId.length === 13 ? getStudentById(nationalId) : undefined;

  // Closed state when IS_OPEN_STEP1 = false
  if (!configFlags.IS_OPEN_STEP1) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center animate-soft-enter">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          ปิดรับสมัครนักเรียนในขั้นตอนที่ 1 แล้ว
        </h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
          ขณะนี้ระบบปิดรับส่งใบสมัครใหม่และแก้ไขเอกสารขั้นที่ 1 สามารถตรวจสอบสถานะการสมัครหรือเปิดสวิตช์{' '}
          <span className="font-mono text-xs text-slate-700">IS_OPEN_STEP1</span> ในแถบ Dev Control เพื่อทดสอบฟอร์ม
        </p>
      </div>
    );
  }

  // Printable Confirmation Slip after submit
  if (submittedRecord) {
    return (
      <div className="space-y-4 animate-soft-enter">
        <div className="no-print bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">ส่งใบสมัครเรียบร้อยแล้ว</p>
              <p className="text-xs opacity-90">
                สถานะถูกตั้งเป็น &ldquo;รอตรวจสอบ&rdquo; กรุณาบันทึกหรือสั่งพิมพ์ใบยืนยันการสมัครนี้เก็บไว้เป็นหลักฐาน
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#0F213D] text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์ใบยืนยันการสมัคร</span>
            </button>
            <button
              type="button"
              onClick={() => jumpToStudentTabWithId('status', submittedRecord.NationalID)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors"
            >
              <span>ตรวจสอบสถานะ</span>
            </button>
            <button
              type="button"
              onClick={resetForNew}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-600 hover:bg-emerald-100/60 text-xs font-medium transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>กรอกใบใหม่</span>
            </button>
          </div>
        </div>

        {/* Printable Slip Body */}
        <article className="print-slip bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 max-w-3xl mx-auto">
          <div className="flex items-center justify-between gap-4 pb-5 border-b-2 border-[#162D50]">
            <div className="flex items-center gap-3.5">
              <SchoolEmblem className="w-14 h-14 border border-slate-200" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#162D50]">
                  ใบยืนยันการสมัครเรียนออนไลน์
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {SCHOOL_INFO.name} · ปีการศึกษา {SCHOOL_INFO.academicYear}
                </p>
                <p className="text-xs text-slate-500">{SCHOOL_INFO.affiliation}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-slate-500">เลขที่ใบสมัคร</p>
              <p className="text-base sm:text-lg font-mono font-semibold text-[#162D50] tabular-nums">
                {submittedRecord.ApplicationNo}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500">ชื่อ - นามสกุล ผู้สมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submittedRecord.Prefix}
                {submittedRecord.FirstName} {submittedRecord.LastName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เลขประจำตัวประชาชน</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatThaiID(submittedRecord.NationalID)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ระดับชั้นที่สมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                มัธยมศึกษาปีที่ {submittedRecord.Level === 'ม.1' ? '1' : '4'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ประเภทการสมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{submittedRecord.ApplyType}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">แผนการเรียนที่เลือก</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{submittedRecord.TrackChoice}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">วันเดือนปีเกิด</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {formatThaiDateOnly(submittedRecord.BirthDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">โรงเรียนเดิม</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submittedRecord.PrevSchool || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ผลการเรียนเฉลี่ยสะสม (GPAX)</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.GPAX || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เบอร์โทรศัพท์ติดต่อ</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.Phone || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เอกสารประกอบที่ใช้</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{submittedRecord.DocType}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">สถานะเอกสารขั้นที่ 1</dt>
              <dd className="mt-1">
                <StepStatusBadge status={submittedRecord.Status_S1} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">วันเวลาที่ส่งใบสมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatThaiDateTime(submittedRecord.SubmittedAt_S1)}
              </dd>
            </div>
          </dl>

          <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-3 text-xs text-slate-500">
            <p>ยืนยันความยินยอมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA) เรียบร้อยแล้ว</p>
            <p className="font-mono">action: submitStep1</p>
          </div>
        </article>
      </div>
    );
  }

  const applyOptions = level === 'ม.1' ? APPLY_TYPES_M1 : APPLY_TYPES_M4;
  const trackOptions = level === 'ม.1' ? TRACK_OPTIONS_M1 : TRACK_OPTIONS_M4;

  return (
    <div className="space-y-6 animate-soft-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#9A741B] mb-1">ขั้นที่ 1 จาก 3 · submitStep1</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
            รับสมัครและแนบเอกสารเบื้องต้น
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            กรอกข้อมูลส่วนตัวและอัปโหลดไฟล์เอกสาร (ระบบบีบอัดรูปภาพอัตโนมัติด้วย Canvas ก่อนส่ง)
          </p>
        </div>
        {isRevisionMode && existingRecord && (
          <StepStatusBadge status={existingRecord.Status_S1} />
        )}
      </div>

      {/* Revision Alert Banner */}
      {isRevisionMode && existingRecord?.Status_S1 === 'ต้องแก้ไขเอกสาร' && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">โหมดส่งแก้ไขเอกสารขั้นที่ 1</p>
            <p className="mt-0.5">
              หมายเหตุจากครู: <span className="font-medium">{existingRecord.Remark_S1}</span>
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-2.5 text-rose-900 text-sm"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Applicant Info */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            ข้อมูลผู้สมัคร
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เลขประจำตัวประชาชน (NationalID) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={13}
                required
                value={nationalId}
                onChange={(e) => {
                  const val = sanitizeDigits(e.target.value, 13);
                  setNationalId(val);
                  if (val.length === 13 && getStudentById(val)) {
                    loadExistingIntoForm(val);
                  } else if (val.length < 13 && isRevisionMode) {
                    setIsRevisionMode(false);
                  }
                }}
                placeholder="13 หลัก"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                คำนำหน้า (Prefix) <span className="text-rose-600">*</span>
              </label>
              <select
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              >
                {PREFIX_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เพศ (Gender) <span className="text-rose-600">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              >
                <option value="ชาย">ชาย</option>
                <option value="หญิง">หญิง</option>
                <option value="ไม่ระบุ">ไม่ระบุ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ชื่อ (FirstName) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="ชื่อจริงภาษาไทย"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                นามสกุล (LastName) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="นามสกุลภาษาไทย"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                วันเกิด (BirthDate) <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เบอร์โทรศัพท์ (Phone) <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                โรงเรียนเดิม (PrevSchool) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={prevSchool}
                onChange={(e) => setPrevSchool(e.target.value)}
                placeholder="ระบุชื่อโรงเรียนเดิม"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เกรดเฉลี่ยสะสม (GPAX) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4"
                required
                value={gpax}
                onChange={(e) => setGpax(e.target.value)}
                placeholder="เช่น 3.50"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Application Program */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            ระดับชั้นและประเภทการสมัคร
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ระดับชั้น (Level)
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['ม.1', 'ม.4'] as LevelOption[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => handleLevelChange(lv)}
                    className={`rounded-md text-sm font-medium transition-colors ${
                      level === lv
                        ? 'bg-white text-[#162D50] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ประเภทการสมัคร (ApplyType)
              </label>
              <select
                value={applyType}
                onChange={(e) => setApplyType(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              >
                {applyOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                แผนการเรียน (TrackChoice)
              </label>
              <select
                value={trackChoice}
                onChange={(e) => setTrackChoice(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#162D50]/20 focus:border-[#162D50]"
              >
                {trackOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เอกสารผลการเรียน (DocType)
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['ปพ.1', 'ปพ.7'] as DocTypeOption[]).map((dt) => (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => setDocType(dt)}
                    className={`rounded-md text-sm font-medium transition-colors ${
                      docType === dt
                        ? 'bg-white text-[#162D50] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: File Uploads with Canvas compression */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              อัปโหลดรูปถ่ายและเอกสารประกอบ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              รองรับ JPG, PNG, WebP หรือ PDF · ไฟล์รูปภาพจะถูกบีบอัดด้วย HTML5 Canvas อัตโนมัติก่อนบันทึก
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FileUploadBox
              label="รูปถ่ายหน้าตรง (PhotoURL)"
              hint="ชุดนักเรียน พื้นหลังสุภาพ"
              meta={photoMeta}
              busy={compressingField === 'photo'}
              onPick={(f) => void handleFileChange('photo', f)}
              onClear={() => setPhotoMeta(undefined)}
              accept="image/*"
            />
            <FileUploadBox
              label={`เอกสาร ${docType} (DocURL)`}
              hint={docType === 'ปพ.1' ? 'ระเบียนแสดงผลการเรียน' : 'ใบรับรองความเป็นนักเรียน'}
              meta={docMeta}
              busy={compressingField === 'doc'}
              onPick={(f) => void handleFileChange('doc', f)}
              onClear={() => setDocMeta(undefined)}
              accept="image/*,application/pdf"
            />
            <FileUploadBox
              label="เอกสารเฉพาะประเภท (ไม่บังคับ)"
              hint="เช่น เกียรติบัตรความสามารถพิเศษ"
              meta={specialDocMeta}
              busy={compressingField === 'special'}
              onPick={(f) => void handleFileChange('special', f)}
              onClear={() => setSpecialDocMeta(undefined)}
              accept="image/*,application/pdf"
            />
          </div>
        </section>

        {/* PDPA & Submit */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <input
              id="pdpa-consent-s1"
              type="checkbox"
              checked={consentPDPA}
              onChange={(e) => setConsentPDPA(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#162D50] focus:ring-[#162D50]"
            />
            <div className="text-sm text-slate-700 leading-relaxed">
              <label htmlFor="pdpa-consent-s1" className="cursor-pointer">
                ข้าพเจ้ายินยอมให้โรงเรียนขาณุวิทยาเก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคลเพื่อวัตถุประสงค์ในการรับสมัครนักเรียนและการจัดการศึกษาตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)
              </label>{' '}
              <button
                type="button"
                onClick={() => setPdpaModalOpen(true)}
                className="text-[#162D50] font-medium underline underline-offset-4 hover:opacity-80 whitespace-nowrap"
              >
                อ่านรายละเอียด PDPA
              </button>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {isRevisionMode
                ? 'การส่งซ้ำจะเปลี่ยนสถานะขั้นที่ 1 กลับเป็น "รอตรวจสอบ" ทันที'
                : 'หลังส่งใบสมัครสำเร็จ สามารถสั่งพิมพ์ใบยืนยันการสมัครได้ทันที'}
            </p>
            <button
              type="submit"
              disabled={submitting || compressingField !== null}
              className="h-12 px-7 rounded-xl bg-[#162D50] hover:bg-[#0F213D] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังส่งใบสมัคร...</span>
                </>
              ) : (
                <span>{isRevisionMode ? 'ส่งแก้ไขเอกสารขั้นที่ 1' : 'ยืนยันส่งใบสมัครขั้นที่ 1'}</span>
              )}
            </button>
          </div>
        </section>
      </form>

      {/* PDPA Detail Modal */}
      {pdpaModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdpa-modal-title"
        >
          <div className="animate-soft-enter bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 id="pdpa-modal-title" className="text-base font-semibold text-[#162D50]">
                คำชี้แจงนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
              </h3>
              <button
                type="button"
                onClick={() => setPdpaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="ปิดหน้าต่าง PDPA"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-600 leading-relaxed max-h-[65vh] overflow-y-auto">
              <p>
                <strong className="text-slate-900">1. วัตถุประสงค์:</strong>{' '}
                โรงเรียนขาณุวิทยาเก็บรวบรวมข้อมูลผู้สมัคร เอกสารการศึกษา และข้อมูลติดต่อ เพื่อตรวจสอบคุณสมบัติ คัดเลือก จัดห้องเรียน และรายงานข้อมูลทางการศึกษา
              </p>
              <p>
                <strong className="text-slate-900">2. การเปิดเผยบนหน้าตรวจสอบสถานะ:</strong>{' '}
                ชื่อและนามสกุลของผู้สมัครจะถูกปิดบังบางส่วน (Masking) เช่น &ldquo;ด.ช. ก**** ใจ***&rdquo; เพื่อคุ้มครองความเป็นส่วนตัว
              </p>
              <p>
                <strong className="text-slate-900">3. ข้อมูลอ่อนไหว:</strong>{' '}
                ข้อมูลสุขภาพ ศาสนา และกรุ๊ปเลือดจะแยกขอความยินยอมต่างหากในขั้นตอนที่ 2 (มอบตัวนักเรียน)
              </p>
              <p>
                <strong className="text-slate-900">4. สิทธิของเจ้าของข้อมูล:</strong>{' '}
                ผู้สมัครหรือผู้ปกครองสามารถขอเข้าถึง แก้ไข หรือตรวจสอบข้อมูลของตนได้ที่กลุ่มบริหารวิชาการ โรงเรียนขาณุวิทยา
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConsentPDPA(true);
                  setPdpaModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#0F213D] text-white text-sm font-medium"
              >
                รับทราบและยินยอม
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface FileUploadBoxProps {
  label: string;
  hint: string;
  meta?: UploadedFileMeta;
  busy: boolean;
  accept: string;
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}

const FileUploadBox: React.FC<FileUploadBoxProps> = ({
  label,
  hint,
  meta,
  busy,
  accept,
  onPick,
  onClear,
}) => {
  return (
    <div className="border border-dashed border-slate-300 rounded-xl p-4 flex flex-col justify-between bg-slate-50/60 hover:bg-slate-50 transition-colors">
      <div>
        <p className="text-xs font-semibold text-slate-800">{label}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
      </div>

      {busy ? (
        <div className="mt-4 py-4 flex items-center justify-center gap-2 text-xs text-[#162D50]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>กำลังบีบอัดรูปด้วย Canvas...</span>
        </div>
      ) : meta ? (
        <div className="mt-3 space-y-2">
          {meta.dataUrl.startsWith('data:image/') ? (
            <img
              src={meta.dataUrl}
              alt={meta.fileName}
              className="w-full h-28 object-cover rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="w-full h-20 rounded-lg border border-slate-200 bg-white flex flex-col items-center justify-center text-slate-500">
              <FileImage className="w-5 h-5 mb-1" />
              <span className="text-[11px] px-2 truncate max-w-full">{meta.fileName}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="truncate font-mono">
              {meta.originalSizeKB && meta.compressedSizeKB
                ? `${meta.originalSizeKB}KB → ${meta.compressedSizeKB}KB`
                : meta.fileName}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="text-rose-600 hover:underline shrink-0"
            >
              ลบไฟล์
            </button>
          </div>
        </div>
      ) : (
        <label className="mt-4 inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:border-[#162D50] hover:text-[#162D50] cursor-pointer transition-colors">
          <Upload className="w-3.5 h-3.5" />
          <span>เลือกไฟล์</span>
          <input
            type="file"
            accept={accept}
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
