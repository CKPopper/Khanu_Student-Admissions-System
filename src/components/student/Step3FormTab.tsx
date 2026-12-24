import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  Loader2,
  Lock,
  ShieldAlert,
  Unlock,
  Upload,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import { ApiErrorCode, StudentRecord, UploadedFileMeta, USE_MOCK_DATA } from '../../types';
import {
  compressImageWithCanvas,
  formatThaiID,
  isValidThaiIDForApp,
  sanitizeDigits,
} from '../../utils';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

export const Step3FormTab: React.FC = () => {
  const {
    configFlags,
    checkStatus,
    getStudentById,
    submitStep3,
    prefillNationalId,
    setPrefillNationalId,
    jumpToStudentTabWithId,
  } = useMockStore();

  const [lookupId, setLookupId] = useState(prefillNationalId || '');
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<{ code: ApiErrorCode; message: string } | null>(null);
  const [unlockedStudent, setUnlockedStudent] = useState<StudentRecord | null>(null);

  const [porPor1FullMeta, setPorPor1FullMeta] = useState<UploadedFileMeta | undefined>();
  const [houseRegMeta, setHouseRegMeta] = useState<UploadedFileMeta | undefined>();
  const [idCardMeta, setIdCardMeta] = useState<UploadedFileMeta | undefined>();
  const [otherDocMeta, setOtherDocMeta] = useState<UploadedFileMeta | undefined>();
  const [busySlot, setBusySlot] = useState<string | null>(null);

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
          Nationality: '',
          Religion: '',
          BloodGroup: '',
          MedicalAllergy: '',
          ConsentSensitive: false,
          HouseNo: '',
          Moo: '',
          Road: '',
          SubDistrict: '',
          District: '',
          Province: '',
          PostalCode: '',
          FatherName: '',
          FatherID: '',
          FatherOccupation: '',
          FatherPhone: '',
          MotherName: '',
          MotherID: '',
          MotherOccupation: '',
          MotherPhone: '',
          GuardianRelation: '',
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
          message: `ไม่สามารถเข้าใช้งานขั้นที่ 3 ได้ เนื่องจากผลคัดเลือกคือ "${record.AdmissionResult}" (เปิดเฉพาะตัวจริงเท่านั้น)`,
        });
        return;
      }
      setUnlockedStudent(record);
      setPorPor1FullMeta(undefined);
      setHouseRegMeta(undefined);
      setIdCardMeta(undefined);
      setOtherDocMeta(undefined);
    })();
  };

  useEffect(() => {
    if (prefillNationalId) {
      setLookupId(prefillNationalId);
      setPrefillNationalId('');
      if (configFlags.IS_OPEN_STEP3) {
        verifyEligibility(prefillNationalId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId]);

  const handlePickFile = async (
    slot: 'pp1' | 'house' | 'idcard' | 'other',
    file: File | undefined
  ) => {
    if (!file) return;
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
      if (slot === 'other') setOtherDocMeta(meta);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลไฟล์ได้');
    } finally {
      setBusySlot(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedStudent) return;

    const hasAnyNewFile = Boolean(
      porPor1FullMeta || houseRegMeta || idCardMeta || otherDocMeta
    );
    const hasAnyExistingFile = Boolean(
      unlockedStudent.PorPor1FullURL ||
        unlockedStudent.HouseRegURL ||
        unlockedStudent.IDCardURL ||
        unlockedStudent.OtherDocURL
    );

    if (!hasAnyNewFile && !hasAnyExistingFile) {
      setSubmitError('กรุณาอัปโหลดไฟล์เอกสารอย่างน้อย 1 รายการก่อนส่งข้อมูล');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    const res = await submitStep3({
      NationalID: unlockedStudent.NationalID,
      PorPor1FullMeta: porPor1FullMeta,
      HouseRegMeta: houseRegMeta,
      IDCardMeta: idCardMeta,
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
          เปิดสวิตช์ <span className="font-mono text-xs text-slate-700">IS_OPEN_STEP3</span> ในแถบ Dev Control เพื่อทดสอบฟอร์มนี้
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <p className="text-xs font-medium text-[#9A741B] mb-1">ขั้นที่ 3 จาก 3 · submitStep3</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          ส่งหลักฐานเอกสารเพิ่มเติม
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          สามารถเว้นว่างช่องที่ไม่ต้องการเปลี่ยนได้ หากเป็นการอัปโหลดแก้ไขเฉพาะบางไฟล์
        </p>
      </div>

      {/* Gatekeeper */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <label
          htmlFor="step3-national-id"
          className="block text-sm font-medium text-slate-800"
        >
          ยืนยันสิทธิ์ด้วยเลขประจำตัวประชาชน 13 หลักก่อนอัปโหลดเอกสาร
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="step3-national-id"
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

      {gateError && (
        <div
          role="alert"
          className="animate-soft-enter rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">
              ไม่สามารถเปิดฟอร์มอัปโหลดได้{' '}
              <span className="font-mono text-xs px-1.5 py-0.5 bg-rose-100 rounded text-rose-800">
                {gateError.code}
              </span>
            </p>
            <p>{gateError.message}</p>
          </div>
        </div>
      )}

      {savedRecord && (
        <div className="animate-soft-enter rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-900">
          <div className="flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">ส่งเอกสารเพิ่มเติมขั้นที่ 3 เรียบร้อยแล้ว</p>
              <p className="text-xs opacity-90">
                ระบบเก็บไฟล์เดิมไว้ครบถ้วนและอัปเดตเฉพาะไฟล์ใหม่ที่แนบ สถานะเปลี่ยนเป็น &ldquo;รอตรวจสอบ&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => jumpToStudentTabWithId('status', savedRecord.NationalID)}
            className="px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#0F213D] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            กลับหน้าตรวจสอบสถานะ
          </button>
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

          {unlockedStudent.Status_S3 === 'ต้องแก้ไขเอกสาร' && unlockedStudent.Remark_S3 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                <strong>หมายเหตุจากครู (Remark_S3):</strong> {unlockedStudent.Remark_S3}
              </span>
            </div>
          )}

          {submitError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
              {submitError}
            </div>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Step3FileSlot
              title="1. ปพ.1 ฉบับสมบูรณ์ (PorPor1FullURL)"
              subtitle="สำเนาระเบียนแสดงผลการเรียนด้านหน้า-หลัง (เว้นว่างได้หากส่งแก้ไขเฉพาะไฟล์อื่น)"
              existingUrl={unlockedStudent.PorPor1FullURL}
              newMeta={porPor1FullMeta}
              busy={busySlot === 'pp1'}
              onPick={(f) => void handlePickFile('pp1', f)}
              onClear={() => setPorPor1FullMeta(undefined)}
            />
            <Step3FileSlot
              title="2. สำเนาทะเบียนบ้าน (HouseRegURL)"
              subtitle="หน้าที่มีชื่อนักเรียน บิดา มารดา พร้อมรับรองสำเนาถูกต้อง"
              existingUrl={unlockedStudent.HouseRegURL}
              newMeta={houseRegMeta}
              busy={busySlot === 'house'}
              onPick={(f) => void handlePickFile('house', f)}
              onClear={() => setHouseRegMeta(undefined)}
            />
            <Step3FileSlot
              title="3. สำเนาบัตรประจำตัวประชาชน (IDCardURL)"
              subtitle="บัตรประจำตัวประชาชนนักเรียน (ด้านหน้า)"
              existingUrl={unlockedStudent.IDCardURL}
              newMeta={idCardMeta}
              busy={busySlot === 'idcard'}
              onPick={(f) => void handlePickFile('idcard', f)}
              onClear={() => setIdCardMeta(undefined)}
            />
            <Step3FileSlot
              title="4. เอกสารอื่นๆ (OtherDocURL)"
              subtitle="ใบเปลี่ยนชื่อ-สกุล หรือหลักฐานเพิ่มเติม (ไม่บังคับ)"
              existingUrl={unlockedStudent.OtherDocURL}
              newMeta={otherDocMeta}
              busy={busySlot === 'other'}
              onPick={(f) => void handlePickFile('other', f)}
              onClear={() => setOtherDocMeta(undefined)}
            />
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || busySlot !== null}
              className="h-12 px-8 rounded-xl bg-[#162D50] hover:bg-[#0F213D] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังส่งเอกสาร...</span>
                </>
              ) : (
                <span>ส่งหลักฐานเอกสารขั้นที่ 3</span>
              )}
            </button>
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
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}

const Step3FileSlot: React.FC<Step3FileSlotProps> = ({
  title,
  subtitle,
  existingUrl,
  newMeta,
  busy,
  onPick,
  onClear,
}) => {
  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        {existingUrl && !newMeta && (
          <p className="mt-2 text-xs text-emerald-700 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>มีไฟล์เดิมในระบบแล้ว (เว้นว่างเพื่อใช้ไฟล์เดิม)</span>
          </p>
        )}
      </div>

      {busy ? (
        <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#162D50]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>กำลังบีบอัดด้วย Canvas...</span>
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
      ) : (
        <label className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:border-[#162D50] hover:text-[#162D50] cursor-pointer transition-colors">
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
