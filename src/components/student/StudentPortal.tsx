import React from 'react';
import {
  ClipboardCheck,
  FilePlus2,
  FolderUp,
  Search,
  Shield,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import { SCHOOL_INFO, StudentTab } from '../../types';
import { SchoolEmblem } from '../SchoolImages';
import { StatusCheckTab } from './StatusCheckTab';
import { Step1FormTab } from './Step1FormTab';
import { Step2FormTab } from './Step2FormTab';
import { Step3FormTab } from './Step3FormTab';

const TABS: Array<{
  id: StudentTab;
  shortLabel: string;
  desktopLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'status', shortLabel: 'ตรวจสถานะ', desktopLabel: 'ตรวจสอบสถานะ', icon: Search },
  { id: 'step1', shortLabel: 'ขั้นที่ 1', desktopLabel: '1. รับสมัครเบื้องต้น', icon: FilePlus2 },
  { id: 'step2', shortLabel: 'ขั้นที่ 2', desktopLabel: '2. ข้อมูลมอบตัว', icon: ClipboardCheck },
  { id: 'step3', shortLabel: 'ขั้นที่ 3', desktopLabel: '3. ส่งเอกสารเพิ่ม', icon: FolderUp },
];

export const StudentPortal: React.FC = () => {
  const { studentTab, setStudentTab, setViewMode } = useMockStore();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Header Bar (3-zone contract) */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => setStudentTab('status')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#162D50] rounded-lg"
          >
            <SchoolEmblem className="w-8 h-8 sm:w-9 sm:h-9 border border-slate-200" />
            <span className="text-base sm:text-lg font-semibold tracking-tight text-[#162D50] whitespace-nowrap">
              {SCHOOL_INFO.name}
            </span>
          </button>

          {/* Zone 2: Desktop single-line nav tabs */}
          <nav
            className="hidden md:flex items-center gap-1 lg:gap-2 overflow-x-auto"
            aria-label="ขั้นตอนการรับสมัคร"
          >
            {TABS.map((tab) => {
              const active = studentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStudentTab(tab.id)}
                  className={`relative px-3 py-2 text-sm font-medium whitespace-nowrap shrink-0 rounded-md transition-colors ${
                    active
                      ? 'text-[#162D50] bg-slate-100/90'
                      : 'text-slate-600 hover:text-[#162D50] hover:bg-slate-50'
                  }`}
                >
                  {tab.desktopLabel}
                  {active && (
                    <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-[#B88E28] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single utility action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-medium text-[#162D50] border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>สำหรับเจ้าหน้าที่</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:py-8">
        {studentTab === 'status' && <StatusCheckTab />}
        {studentTab === 'step1' && <Step1FormTab />}
        {studentTab === 'step2' && <Step2FormTab />}
        {studentTab === 'step3' && <Step3FormTab />}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-auto pb-20 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {SCHOOL_INFO.academicYear} {SCHOOL_INFO.name} · {SCHOOL_INFO.district}
          </p>
          <p className="tabular-nums">
            {SCHOOL_INFO.affiliation} · โทร {SCHOOL_INFO.phone}
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation) */}
      <nav
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="เมนูนำทางมือถือ"
      >
        <div className="grid grid-cols-4 h-16">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = studentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStudentTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[#162D50]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-normal'}`}>
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
