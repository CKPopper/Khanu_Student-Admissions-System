import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';

interface StaffManagementPanelProps {
  onToast: (msg: string) => void;
}

export const StaffManagementPanel: React.FC<StaffManagementPanelProps> = ({ onToast }) => {
  const {
    adminAccounts,
    adminUser,
    adminListAdmins,
    adminCreateStaff,
    adminResetStaffPassword,
    adminDeleteStaff,
    adminChangeOwnPassword,
  } = useMockStore();

  const [loadingList, setLoadingList] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [ownCurrentPw, setOwnCurrentPw] = useState('');
  const [ownNewPw, setOwnNewPw] = useState('');
  const [ownConfirmPw, setOwnConfirmPw] = useState('');
  const [showOwnPw, setShowOwnPw] = useState(false);
  const [changingOwnPw, setChangingOwnPw] = useState(false);
  const [ownPwError, setOwnPwError] = useState<string | null>(null);
  const [ownPwSuccess, setOwnPwSuccess] = useState<string | null>(null);

  const loadList = async () => {
    setLoadingList(true);
    await adminListAdmins();
    setLoadingList(false);
  };

  useEffect(() => {
    void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const cleanUser = newUsername.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
      setFormError('ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข หรือ . _ - ความยาว 3–32 ตัว');
      return;
    }
    if (newPassword.length < 8) {
      setFormError('รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setCreating(true);
    const res = await adminCreateStaff(cleanUser, newPassword);
    setCreating(false);

    if (!res.ok) {
      setFormError(res.message || 'สร้างบัญชี Staff ไม่สำเร็จ');
      return;
    }

    setNewUsername('');
    setNewPassword('');
    setConfirmPassword('');
    setFormSuccess(`สร้างบัญชี Staff "${cleanUser}" เรียบร้อยแล้ว`);
    onToast(`เพิ่มบัญชี Staff "${cleanUser}" สำเร็จ`);
  };

  const handleResetPassword = async (username: string) => {
    if (resetPassword.length < 8) {
      setFormError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    setFormError(null);
    setResetting(true);
    const res = await adminResetStaffPassword(username, resetPassword);
    setResetting(false);
    if (!res.ok) {
      setFormError(res.message || 'รีเซ็ตรหัสผ่านไม่สำเร็จ');
      return;
    }
    setResetTarget(null);
    setResetPassword('');
    onToast(`รีเซ็ตรหัสผ่านบัญชี "${username}" เรียบร้อยแล้ว`);
  };

  const handleDelete = async (username: string) => {
    setFormError(null);
    setDeleting(true);
    const res = await adminDeleteStaff(username);
    setDeleting(false);
    if (!res.ok) {
      setFormError(res.message || 'ลบบัญชีไม่สำเร็จ');
      return;
    }
    setDeleteTarget(null);
    onToast(`ลบบัญชี Staff "${username}" เรียบร้อยแล้ว`);
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwError(null);
    setOwnPwSuccess(null);

    if (ownNewPw.length < 8) {
      setOwnPwError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (ownNewPw !== ownConfirmPw) {
      setOwnPwError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    if (ownNewPw === ownCurrentPw) {
      setOwnPwError('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน');
      return;
    }

    setChangingOwnPw(true);
    const res = await adminChangeOwnPassword(ownCurrentPw, ownNewPw);
    setChangingOwnPw(false);

    if (!res.ok) {
      setOwnPwError(res.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
      return;
    }

    setOwnCurrentPw('');
    setOwnNewPw('');
    setOwnConfirmPw('');
    setShowOwnPw(false);
    setOwnPwSuccess('เปลี่ยนรหัสผ่านผู้ดูแลระบบหลักเรียบร้อยแล้ว รหัสเดิมจะไม่สามารถใช้งานได้ทันที');
    onToast('เปลี่ยนรหัสผ่านบัญชี Super Admin สำเร็จ');
  };

  return (
    <section className="space-y-6 animate-soft-enter">
      {/* Create Staff Form */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#4B236E]">
            สมัครบัญชีเจ้าหน้าที่ทั่วไป (Staff)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            บัญชี Staff สามารถตรวจเอกสาร แก้ไขข้อมูลผู้สมัคร Export รายชื่อ และดูสารสนเทศได้ แต่จะไม่สามารถ
            <strong> เปิด-ปิดระบบ</strong>, <strong>นำเข้าผล CSV</strong> หรือ <strong>จัดการบัญชี Staff</strong> ได้
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-900 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {formSuccess && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{formSuccess}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="staff-new-username" className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อผู้ใช้ (Username)
            </label>
            <input
              id="staff-new-username"
              type="text"
              required
              autoComplete="off"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="เช่น staff02 หรือ kru.somchai"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>

          <div>
            <label htmlFor="staff-new-password" className="block text-xs font-medium text-slate-700 mb-1.5">
              รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)
            </label>
            <div className="relative">
              <input
                id="staff-new-password"
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="ตั้งรหัสผ่านสำหรับ Staff"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#4B236E]"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="staff-confirm-password" className="block text-xs font-medium text-slate-700 mb-1.5">
              ยืนยันรหัสผ่าน
            </label>
            <input
              id="staff-confirm-password"
              type={showNewPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="กรอกรหัสผ่านอีกครั้ง"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium transition-colors"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>{creating ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชี Staff'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-[#4B236E]">
              รายชื่อบัญชีเจ้าหน้าที่ทั้งหมด
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              ทั้งหมด {adminAccounts.length} บัญชี (รหัสผ่านถูกเข้ารหัสแบบ Salt + SHA-256 และไม่แสดงบนหน้าเว็บ)
            </p>
          </div>
          <button
            type="button"
            disabled={loadingList}
            onClick={() => void loadList()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4">ชื่อผู้ใช้</th>
                <th className="py-3 px-4">ระดับสิทธิ์</th>
                <th className="py-3 px-4 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminAccounts.map((acc) => {
                const isSuper = acc.Role === 'superadmin';
                const isSelf = acc.Username.toLowerCase() === (adminUser || '').toLowerCase();
                return (
                  <React.Fragment key={acc.Username}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs sm:text-sm text-slate-900">
                        {acc.Username}
                        {isSelf && (
                          <span className="ml-2 font-sans text-[11px] text-slate-500">
                            (บัญชีที่ใช้งานอยู่)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm">
                        <span
                          className={
                            isSuper
                              ? 'font-semibold text-[#4B236E]'
                              : 'text-slate-600'
                          }
                        >
                          {isSuper ? 'ผู้ดูแลระบบหลัก (Super Admin)' : 'เจ้าหน้าที่ทั่วไป (Staff)'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isSuper ? (
                          <span className="text-xs text-slate-400">
                            เปลี่ยนรหัสได้ที่กล่องด้านล่าง
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(resetTarget === acc.Username ? null : acc.Username);
                                setDeleteTarget(null);
                                setResetPassword('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#4B236E] hover:text-[#4B236E] text-xs font-medium text-slate-700"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>รีเซ็ตรหัส</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget(deleteTarget === acc.Username ? null : acc.Username);
                                setResetTarget(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-medium text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ลบ</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>

                    {resetTarget === acc.Username && (
                      <tr className="bg-[#F5F0FA]/60">
                        <td colSpan={3} className="px-4 py-3">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-end">
                            <span className="text-xs text-slate-700 sm:mr-auto">
                              ตั้งรหัสผ่านใหม่สำหรับ <strong className="font-mono">{acc.Username}</strong>
                            </span>
                            <input
                              type="password"
                              value={resetPassword}
                              onChange={(e) => setResetPassword(e.target.value)}
                              placeholder="รหัสใหม่ (อย่างน้อย 8 ตัว)"
                              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:w-56"
                            />
                            <button
                              type="button"
                              disabled={resetting}
                              onClick={() => void handleResetPassword(acc.Username)}
                              className="h-9 px-3.5 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs font-medium disabled:bg-slate-400"
                            >
                              {resetting ? 'กำลังบันทึก...' : 'บันทึกรหัสใหม่'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(null);
                                setResetPassword('');
                              }}
                              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-600"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}

                    {deleteTarget === acc.Username && (
                      <tr className="bg-rose-50/70">
                        <td colSpan={3} className="px-4 py-3">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-end">
                            <span className="text-xs text-rose-900 sm:mr-auto">
                              ยืนยันการลบบัญชี <strong className="font-mono">{acc.Username}</strong>? (ไม่สามารถกู้คืนได้)
                            </span>
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDelete(acc.Username)}
                              className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium disabled:bg-rose-300"
                            >
                              {deleting ? 'กำลังลบ...' : 'ยืนยันลบบัญชี'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(null)}
                              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-600"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Super Admin Own Password */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[#4B236E]">
            เปลี่ยนรหัสผ่านบัญชีของฉัน ({adminUser || 'admin'})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            เปลี่ยนรหัสผ่านผู้ดูแลระบบหลักได้ทันทีจากหน้านี้ โดยระบบจะเข้ารหัสใหม่แบบ Salt + SHA-256 และล้างแถวซ้ำในชีต Admins อัตโนมัติ
          </p>
        </div>

        {ownPwError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-900 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{ownPwError}</span>
          </div>
        )}

        {ownPwSuccess && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{ownPwSuccess}</span>
          </div>
        )}

        <form onSubmit={handleChangeOwnPassword} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="own-current-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              รหัสผ่านปัจจุบัน
            </label>
            <input
              id="own-current-pw"
              type={showOwnPw ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={ownCurrentPw}
              onChange={(e) => setOwnCurrentPw(e.target.value)}
              placeholder="กรอกรหัสผ่านปัจจุบัน"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>

          <div>
            <label htmlFor="own-new-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)
            </label>
            <div className="relative">
              <input
                id="own-new-pw"
                type={showOwnPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={ownNewPw}
                onChange={(e) => setOwnNewPw(e.target.value)}
                placeholder="ตั้งรหัสผ่านใหม่"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <button
                type="button"
                onClick={() => setShowOwnPw((v) => !v)}
                aria-label={showOwnPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#4B236E]"
              >
                {showOwnPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="own-confirm-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              ยืนยันรหัสผ่านใหม่
            </label>
            <input
              id="own-confirm-pw"
              type={showOwnPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={ownConfirmPw}
              onChange={(e) => setOwnConfirmPw(e.target.value)}
              placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={changingOwnPw}
              className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium transition-colors"
            >
              {changingOwnPw ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{changingOwnPw ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
