import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MinusCircle,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AdmissionResultStatus, StepStatus } from '../types';

export const StepStatusBadge: React.FC<{ status: StepStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const base = compact
    ? 'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap px-2 py-0.5 rounded'
    : 'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap px-2.5 py-1 rounded-md border';

  switch (status) {
    case 'ผ่านการตรวจสอบ':
      return (
        <span
          className={`${base} bg-emerald-50 text-emerald-800 ${compact ? '' : 'border-emerald-200'}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'รอตรวจสอบ':
      return (
        <span
          className={`${base} bg-amber-50 text-amber-800 ${compact ? '' : 'border-amber-200'}`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'ต้องแก้ไขเอกสาร':
      return (
        <span
          className={`${base} bg-rose-50 text-rose-800 ${compact ? '' : 'border-rose-200'}`}
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'ยังไม่ได้ดำเนินการ':
    default:
      return (
        <span
          className={`${base} bg-slate-100 text-slate-600 ${compact ? '' : 'border-slate-200'}`}
        >
          <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
  }
};

export const AdmissionResultBadge: React.FC<{
  result: AdmissionResultStatus;
  compact?: boolean;
}> = ({ result, compact = false }) => {
  const base = compact
    ? 'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap px-2 py-0.5 rounded'
    : 'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap px-2.5 py-1 rounded-md border';

  switch (result) {
    case 'ผ่านการคัดเลือก (ตัวจริง)':
      return (
        <span
          className={`${base} bg-emerald-50 text-emerald-800 ${compact ? '' : 'border-emerald-200'}`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{result}</span>
        </span>
      );
    case 'ตัวสำรอง':
      return (
        <span
          className={`${base} bg-amber-50 text-amber-800 ${compact ? '' : 'border-amber-200'}`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{result}</span>
        </span>
      );
    case 'ไม่ผ่านการคัดเลือก':
      return (
        <span
          className={`${base} bg-rose-50 text-rose-800 ${compact ? '' : 'border-rose-200'}`}
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{result}</span>
        </span>
      );
    case 'รอประกาศผล':
    default:
      return (
        <span
          className={`${base} bg-slate-100 text-slate-600 ${compact ? '' : 'border-slate-200'}`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{result}</span>
        </span>
      );
  }
};
