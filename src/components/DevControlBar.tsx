import React, { useState } from 'react';
import {
  RotateCcw,
  Shield,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { useMockStore } from '../mockStore';
import { SystemConfigFlags, USE_MOCK_DATA } from '../types';

const FLAG_LABELS: Array<{ key: keyof SystemConfigFlags; label: string; desc: string }> = [
  { key: 'IS_OPEN_STEP1', label: 'IS_OPEN_STEP1', desc: 'เปิดรับสมัครขั้นที่ 1 (หลัก)' },
  { key: 'IS_OPEN_STEP1_M1', label: 'IS_OPEN_STEP1_M1', desc: 'ม.1 รอบทั่วไป' },
  { key: 'IS_OPEN_STEP1_M4_QUOTA', label: 'IS_OPEN_STEP1_M4_QUOTA', desc: 'ม.4 รอบโควตา' },
  { key: 'IS_OPEN_STEP1_M4_GENERAL', label: 'IS_OPEN_STEP1_M4_GENERAL', desc: 'ม.4 รอบทั่วไป' },
  { key: 'IS_OPEN_STEP2', label: 'IS_OPEN_STEP2', desc: 'เปิดบันทึกข้อมูลมอบตัวขั้นที่ 2' },
  { key: 'IS_OPEN_STEP3', label: 'IS_OPEN_STEP3', desc: 'เปิดส่งเอกสารเพิ่มเติมขั้นที่ 3' },
  { key: 'IS_OPEN_RESULT', label: 'IS_OPEN_RESULT', desc: 'เปิดประกาศผลการคัดเลือก' },
];

export const DevControlBar: React.FC = () => {
  const {
    configFlags,
    toggleConfigFlag,
    viewMode,
    setViewMode,
    resetMockData,
  } = useMockStore();
  const [open, setOpen] = useState(false);

  if (!USE_MOCK_DATA) return null;

  return (
    <div className="no-print fixed bottom-20 right-3 md:bottom-4 md:right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="animate-soft-enter w-72 sm:w-80 bg-white border border-slate-300 rounded-xl shadow-xl overflow-hidden text-slate-900">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#4B236E] text-white">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#E9DAF5]" />
              <span className="text-sm font-medium truncate">Dev Control (โหมดจำลอง)</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-white/15 transition-colors"
              aria-label="ปิดแผง Dev Control"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-3.5">
            {/* Switch between student index.html and admin admin.html */}
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5">สลับมุมมองหน้าจอ</p>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('student')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'student'
                      ? 'bg-white text-[#4B236E] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>ฝั่งนักเรียน (index.html)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('admin')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'admin'
                      ? 'bg-white text-[#4B236E] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>ฝั่งแอดมิน (admin.html)</span>
                </button>
              </div>
            </div>

            {/* Config Flag Switches */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-medium text-slate-500">สวิตช์จำลองระบบ</p>
              {FLAG_LABELS.map(({ key, label, desc }) => {
                const active = configFlags[key];
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 py-1"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium text-slate-800 truncate">
                        {label}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => toggleConfigFlag(key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B236E] ${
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

            {/* Reset button & quick reference */}
            <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-slate-400">USE_MOCK_DATA = true</span>
              <button
                type="button"
                onClick={resetMockData}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#4B236E] px-2 py-1 rounded hover:bg-slate-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>รีเซ็ตข้อมูล</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#4B236E] text-white text-xs font-medium shadow-lg hover:bg-[#361752] active:scale-[0.98] transition-all border border-white/15 whitespace-nowrap"
        aria-expanded={open}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[#E9DAF5] shrink-0" />
        <span>Dev Control</span>
        <span className="text-white/60">·</span>
        <span className="text-[#E9DAF5]">
          {viewMode === 'student' ? 'นักเรียน' : 'แอดมิน'}
        </span>
      </button>
    </div>
  );
};
