import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileImage,
  FileText,
  Loader2,
  Save,
  X,
} from 'lucide-react';
import {
  ADMISSION_RESULT_OPTIONS,
  AdmissionResultStatus,
  getRankedTracks,
  LevelOption,
  NO_TRACK_LABEL,
  PREFIX_OPTIONS,
  STEP_STATUS_OPTIONS,
  StepStatus,
  StudentRecord,
  TRACK_OPTIONS_M1,
  TRACK_OPTIONS_M4,
} from '../../types';
import { formatThaiDateTime, formatThaiID, sanitizeDigits } from '../../utils';

interface StudentReviewModalProps {
  student: StudentRecord;
  onClose: () => void;
  onSave: (nationalId: string, partial: Partial<StudentRecord>) => Promise<boolean>;
}

interface DocSlot {
  key: string;
  label: string;
  url: string;
  uploaded?: boolean;
  fileName?: string;
}

export const StudentReviewModal: React.FC<StudentReviewModalProps> = ({
  student,
  onClose,
  onSave,
}) => {
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable fields (typo fixes)
  const [prefix, setPrefix] = useState(student.Prefix);
  const [firstName, setFirstName] = useState(student.FirstName);
  const [lastName, setLastName] = useState(student.LastName);
  const [level, setLevel] = useState<LevelOption>(student.Level);
  const [trackChoice, setTrackChoice] = useState(student.TrackChoice);
  const [phone, setPhone] = useState(sanitizeDigits(student.Phone || '', 10));
  const [gpax, setGpax] = useState(student.GPAX);

  // Step statuses & remarks
  const [statusS1, setStatusS1] = useState<StepStatus>(student.Status_S1);
  const [remarkS1, setRemarkS1] = useState(student.Remark_S1);
  const [statusS2, setStatusS2] = useState<StepStatus>(student.Status_S2);
  const [remarkS2, setRemarkS2] = useState(student.Remark_S2);
  const [statusS3, setStatusS3] = useState<StepStatus>(student.Status_S3);
  const [remarkS3, setRemarkS3] = useState(student.Remark_S3);

  // Admission result fields
  const [admissionResult, setAdmissionResult] = useState<AdmissionResultStatus>(
    student.AdmissionResult
  );
  const [assignedTrack, setAssignedTrack] = useState(student.AssignedTrack);
  const [assignedRoom, setAssignedRoom] = useState(student.AssignedRoom);
  const [reserveRank, setReserveRank] = useState(student.ReserveRank);
  const [confirmDeadline, setConfirmDeadline] = useState(student.ConfirmDeadline);

  const docSlots: DocSlot[] = [
    {
      key: 'PhotoURL',
      label: 'บัตรประชาชน (PhotoURL)',
      url: student.PhotoURL,
      uploaded: Boolean(student.PhotoURL),
      fileName: student.PhotoMeta?.fileName,
    },
    {
      key: 'DocURL',
      label: 'ทะเบียนบ้านนักเรียน (DocURL)',
      url: student.DocURL,
      uploaded: Boolean(student.DocURL),
      fileName: student.DocMeta?.fileName,
    },
    {
      key: 'SpecialDocURL',
      label: `เอกสาร ${student.DocType || 'ปพ.1 / ปพ.7'} (SpecialDocURL)`,
      url: student.SpecialDocURL,
      uploaded: Boolean(student.SpecialDocURL),
      fileName: student.SpecialDocMeta?.fileName,
    },
    {
      key: 'PorPor1FullURL',
      label: 'ปพ.1 สำเร็จการศึกษา (PorPor1FullURL)',
      url: student.PorPor1FullURL,
      uploaded: Boolean(student.PorPor1FullURL),
      fileName: student.PorPor1FullMeta?.fileName,
    },
    {
      key: 'HouseRegURL',
      label: 'ทะเบียนบ้านบิดา (HouseRegURL)',
      url: student.HouseRegURL,
      uploaded: Boolean(student.HouseRegURL),
      fileName: student.HouseRegMeta?.fileName,
    },
    {
      key: 'IDCardURL',
      label: 'ทะเบียนบ้านมารดา (IDCardURL)',
      url: student.IDCardURL,
      uploaded: Boolean(student.IDCardURL),
      fileName: student.IDCardMeta?.fileName,
    },
    {
      key: 'GuardianHouseRegURL',
      label: 'ทะเบียนบ้านผู้ปกครอง (GuardianHouseRegURL)',
      url: student.GuardianHouseRegURL || '',
      uploaded: Boolean(student.GuardianHouseRegURL),
      fileName: student.GuardianHouseRegMeta?.fileName,
    },
    {
      key: 'OtherDocURL',
      label: 'เอกสารอื่นๆ (OtherDocURL)',
      url: student.OtherDocURL,
      uploaded: Boolean(student.OtherDocURL),
      fileName: student.OtherDocMeta?.fileName,
    },
  ];

  const firstUploaded = docSlots.find((d) => d.uploaded) || docSlots[0];
  const [activeDocKey, setActiveDocKey] = useState(firstUploaded.key);
  const activeDoc = docSlots.find((d) => d.key === activeDocKey) || docSlots[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Build Partial Update object containing only changed fields
    const partial: Partial<StudentRecord> = {};
    if (prefix !== student.Prefix) partial.Prefix = prefix;
    if (firstName.trim() !== student.FirstName) partial.FirstName = firstName.trim();
    if (lastName.trim() !== student.LastName) partial.LastName = lastName.trim();
    if (level !== student.Level) partial.Level = level;
    if (trackChoice !== student.TrackChoice) partial.TrackChoice = trackChoice;
    const cleanPhone = sanitizeDigits(phone, 10);
    if (cleanPhone !== student.Phone) partial.Phone = cleanPhone;
    if (gpax.trim() !== student.GPAX) partial.GPAX = gpax.trim();

    if (statusS1 !== student.Status_S1) partial.Status_S1 = statusS1;
    if (remarkS1.trim() !== student.Remark_S1) partial.Remark_S1 = remarkS1.trim();
    if (statusS2 !== student.Status_S2) partial.Status_S2 = statusS2;
    if (remarkS2.trim() !== student.Remark_S2) partial.Remark_S2 = remarkS2.trim();
    if (statusS3 !== student.Status_S3) partial.Status_S3 = statusS3;
    if (remarkS3.trim() !== student.Remark_S3) partial.Remark_S3 = remarkS3.trim();

    if (admissionResult !== student.AdmissionResult) partial.AdmissionResult = admissionResult;
    if (assignedTrack.trim() !== student.AssignedTrack) partial.AssignedTrack = assignedTrack.trim();
    if (assignedRoom.trim() !== student.AssignedRoom) partial.AssignedRoom = assignedRoom.trim();
    if (reserveRank.trim() !== student.ReserveRank) partial.ReserveRank = reserveRank.trim();
    if (confirmDeadline !== student.ConfirmDeadline) partial.ConfirmDeadline = confirmDeadline;

    if (Object.keys(partial).length === 0) {
      setErrorMsg('ยังไม่มีรายการที่เปลี่ยนแปลง');
      return;
    }

    setSaving(true);
    const ok = await onSave(student.NationalID, partial);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setErrorMsg('บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  };

  const trackOptions =
    level === 'ม.1' ? TRACK_OPTIONS_M1 : [NO_TRACK_LABEL, ...TRACK_OPTIONS_M4];
  const rankedTracks = getRankedTracks(student);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="animate-soft-enter bg-white border border-slate-200 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#4B236E] text-white shrink-0">
          <div className="min-w-0">
            <h2 id="review-modal-title" className="text-base sm:text-lg font-semibold truncate">
              ตรวจเอกสารและจัดการผู้สมัคร · {student.Prefix}
              {student.FirstName} {student.LastName}
            </h2>
            <p className="text-xs text-slate-300 font-mono tabular-nums">
              {student.ApplicationNo} · {formatThaiID(student.NationalID)} · อัปเดต {formatThaiDateTime(student.UpdatedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* LEFT: Document Previewer */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50 p-4 sm:p-5 flex flex-col gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                รายการเอกสารแนบ (คลิกเพื่อเปิดดูตัวอย่าง)
              </p>
              <div className="flex flex-wrap lg:flex-col gap-1.5">
                {docSlots.map((slot) => {
                  const isActive = slot.key === activeDocKey;
                  return (
                    <button
                      key={slot.key}
                      type="button"
                      onClick={() => setActiveDocKey(slot.key)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left border transition-colors ${
                        isActive
                          ? 'bg-[#4B236E] text-white border-[#4B236E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="truncate font-medium">{slot.label}</span>
                      <span
                        className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded ${
                          slot.uploaded
                            ? isActive
                              ? 'bg-emerald-400/25 text-emerald-100'
                              : 'bg-emerald-50 text-emerald-700'
                            : isActive
                            ? 'bg-white/15 text-slate-200'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {slot.uploaded ? 'มีไฟล์' : 'ว่าง'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Simulated Preview Canvas */}
            <div className="flex-1 min-h-[220px] rounded-xl border border-slate-200 bg-white p-4 flex flex-col items-center justify-center text-center">
              {activeDoc.uploaded ? (
                activeDoc.url.startsWith('data:image/') ? (
                  <div className="w-full space-y-2">
                    <img
                      src={activeDoc.url}
                      alt={activeDoc.label}
                      className="w-full max-h-64 object-contain rounded-lg border border-slate-100 bg-slate-50"
                    />
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {activeDoc.fileName || activeDoc.key}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-w-xs">
                    <div className="w-16 h-20 mx-auto rounded-lg border-2 border-dashed border-[#4B236E]/30 bg-slate-50 flex flex-col items-center justify-center text-[#4B236E]">
                      <FileText className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{activeDoc.label}</p>
                      <p className="text-xs font-mono text-slate-500 mt-1 break-all">
                        {activeDoc.url}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ตัวอย่างเอกสารจำลองพร้อมตรวจ</span>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-slate-400 space-y-2">
                  <FileImage className="w-10 h-10 mx-auto opacity-60" />
                  <p className="text-sm font-medium text-slate-600">ยังไม่ได้อัปโหลดไฟล์นี้</p>
                  <p className="text-xs">{activeDoc.label}</p>
                </div>
              )}
            </div>

            {activeDoc.uploaded && activeDoc.url.startsWith('data:image/') && (
              <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                <ExternalLink className="w-3 h-3" />
                <span>ไฟล์ที่แสดงเป็นรูปภาพจริงที่ผ่านการบีบอัดด้วย Canvas</span>
              </p>
            )}
          </div>

          {/* RIGHT: Form Controls */}
          <form
            id="admin-review-form"
            onSubmit={handleSave}
            className="lg:col-span-7 p-4 sm:p-6 space-y-6"
          >
            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800">
                {errorMsg}
              </div>
            )}

            {/* Section A: Typo Fix */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-[#4B236E] pb-2 border-b border-slate-100">
                1. แก้ไขข้อมูลพื้นฐาน (แก้คำผิด)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">คำนำหน้า</label>
                  <select
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {PREFIX_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">ชื่อ</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">นามสกุล</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">ระดับชั้น</label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as LevelOption)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="ม.1">ม.1</option>
                    <option value="ม.4">ม.4</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">แผนที่สมัคร</label>
                  <select
                    value={trackChoice}
                    onChange={(e) => setTrackChoice(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {trackOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {rankedTracks.length > 1 && (
                    <p className="mt-1 text-[11px] text-[#4B236E] leading-relaxed">
                      อันดับที่เลือก:{' '}
                      {rankedTracks.map((name, i) => `${i + 1}.${name}`).join(' · ')}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    GPAX / เบอร์นักเรียน (ตัวเลขเท่านั้น)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={gpax}
                      onChange={(e) => setGpax(e.target.value)}
                      placeholder="GPAX"
                      className="w-full h-10 px-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(sanitizeDigits(e.target.value, 10))}
                      placeholder="เช่น 0812345678 (ไม่มี -)"
                      className="w-full h-10 px-2 rounded-lg border border-slate-300 text-xs font-mono tabular-nums placeholder:font-sans"
                    />
                  </div>
                  {student.GuardianPhone && (
                    <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                      เบอร์ผู้ปกครอง: {student.GuardianPhone}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Section B: Status S1 - S3 & Remarks */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-[#4B236E] pb-2 border-b border-slate-100">
                2. ตรวจสอบเอกสารทั้ง 3 ขั้นตอน (Status_S1–S3 & Remark_S1–S3)
              </h3>
              <div className="space-y-3">
                {[
                  {
                    label: 'ขั้นที่ 1 (รับสมัครเบื้องต้น)',
                    status: statusS1,
                    setStatus: setStatusS1,
                    remark: remarkS1,
                    setRemark: setRemarkS1,
                  },
                  {
                    label: 'ขั้นที่ 2 (ข้อมูลมอบตัว)',
                    status: statusS2,
                    setStatus: setStatusS2,
                    remark: remarkS2,
                    setRemark: setRemarkS2,
                  },
                  {
                    label: 'ขั้นที่ 3 (เอกสารเพิ่มเติม)',
                    status: statusS3,
                    setStatus: setStatusS3,
                    remark: remarkS3,
                    setRemark: setRemarkS3,
                  },
                ].map((row, idx) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start bg-slate-50 border border-slate-200 rounded-xl p-3"
                  >
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {row.label}
                      </label>
                      <select
                        value={row.status}
                        onChange={(e) => row.setStatus(e.target.value as StepStatus)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm"
                      >
                        {STEP_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-7">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        หมายเหตุครู (Remark_S{idx + 1})
                      </label>
                      <input
                        type="text"
                        value={row.remark}
                        onChange={(e) => row.setRemark(e.target.value)}
                        placeholder="เช่น ภาพเอกสารไม่ชัด กรุณาอัปโหลดใหม่"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section C: Admission Result & Room Assignment */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-[#4B236E] pb-2 border-b border-slate-100">
                3. ผลการคัดเลือกและจัดห้องเรียน
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    ผลการคัดเลือก (AdmissionResult)
                  </label>
                  <select
                    value={admissionResult}
                    onChange={(e) => setAdmissionResult(e.target.value as AdmissionResultStatus)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {ADMISSION_RESULT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    แผนที่ได้รับจัดสรร (AssignedTrack)
                  </label>
                  <input
                    type="text"
                    value={assignedTrack}
                    onChange={(e) => setAssignedTrack(e.target.value)}
                    placeholder="เช่น วิทย์-คณิต"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    ห้องเรียน (AssignedRoom)
                  </label>
                  <input
                    type="text"
                    value={assignedRoom}
                    onChange={(e) => setAssignedRoom(e.target.value)}
                    placeholder="เช่น ม.4/1"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      ลำดับสำรอง (ReserveRank)
                    </label>
                    <input
                      type="text"
                      value={reserveRank}
                      onChange={(e) => setReserveRank(e.target.value)}
                      placeholder="เช่น 3"
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      วันหมดเขต (ConfirmDeadline)
                    </label>
                    <input
                      type="date"
                      value={confirmDeadline}
                      onChange={(e) => setConfirmDeadline(e.target.value)}
                      className="w-full h-10 px-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </section>
          </form>
        </div>

        {/* Sticky Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500 hidden sm:block">
            บันทึกแบบ Partial Update และบันทึกรายการลง <span className="font-mono">Admin_Logs</span> ทันที
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="admin-review-form"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>บันทึกการแก้ไข</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
