import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import { CsvResultRow } from '../../types';
import { downloadSampleResultCSV, parseResultsCSV } from '../../utils';

export const CsvImportPanel: React.FC = () => {
  const { students, adminImportResults } = useMockStore();
  const [previewRows, setPreviewRows] = useState<CsvResultRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    updatedCount: number;
    skippedCount: number;
  } | null>(null);

  const existingIDs = useMemo(
    () => new Set(students.map((s) => s.NationalID)),
    [students]
  );

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    setParseError(null);
    setImportSummary(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseResultsCSV(text, existingIDs);
      if (parsed.error) {
        setPreviewRows([]);
        setParseError(parsed.error);
        return;
      }
      setPreviewRows(parsed.rows);
    } catch {
      setPreviewRows([]);
      setParseError('ไม่สามารถอ่านไฟล์ CSV ได้');
    }
  };

  const validCount = previewRows.filter((r) => r.isValidId && r.existsInSystem).length;
  const invalidCount = previewRows.length - validCount;

  const handleConfirmImport = async () => {
    if (validCount === 0) return;
    setImporting(true);
    const res = await adminImportResults(previewRows);
    setImporting(false);
    if (res.ok && res.data) {
      setImportSummary(res.data);
      setPreviewRows([]);
      setFileName('');
    } else {
      setParseError(res.message || 'นำเข้าข้อมูลไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-5 animate-soft-enter">
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              นำเข้าผลการคัดเลือกด้วยไฟล์ CSV (adminImportResults)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              ระบบจะแสดงตาราง Preview เพื่อตรวจสอบ Checksum เลขบัตรประชาชน 13 หลักและจับคู่กับรายชื่อผู้สมัครก่อนยืนยันนำเข้า
            </p>
          </div>
          <button
            type="button"
            onClick={downloadSampleResultCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลด CSV ตัวอย่าง</span>
          </button>
        </div>

        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 bg-slate-50 hover:bg-slate-100/70 hover:border-[#4B236E]/50 cursor-pointer transition-colors text-center">
          <FileSpreadsheet className="w-8 h-8 text-[#4B236E] mb-2" />
          <p className="text-sm font-medium text-slate-800">
            {fileName ? `ไฟล์ที่เลือก: ${fileName}` : 'คลิกเพื่อเลือกไฟล์ CSV (.csv)'}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            คอลัมน์: NationalID, AdmissionResult, AssignedTrack, AssignedRoom, ReserveRank, ConfirmDeadline
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              void handleFilePick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>

        {parseError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{parseError}</span>
          </div>
        )}

        {importSummary && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">นำเข้าผลการคัดเลือกสำเร็จ</p>
              <p className="text-xs mt-0.5">
                อัปเดตข้อมูลสำเร็จ {importSummary.updatedCount} รายการ · ข้ามรายการที่ไม่ผ่านการตรวจสอบ {importSummary.skippedCount} รายการ (บันทึกใน Admin_Logs แล้ว)
              </p>
            </div>
          </div>
        )}
      </section>

      {previewRows.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                ตารางตรวจสอบก่อนนำเข้า ({previewRows.length} แถว)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                พร้อมนำเข้า <strong className="text-emerald-700">{validCount}</strong> แถว · ไม่ผ่าน/ไม่พบข้อมูล <strong className="text-rose-700">{invalidCount}</strong> แถว
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewRows([]);
                  setFileName('');
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={validCount === 0 || importing}
                onClick={() => void handleConfirmImport()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-xs sm:text-sm font-medium"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังนำเข้า...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>ยืนยันนำเข้า {validCount} รายการ</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">แถว</th>
                  <th className="py-3 px-4 whitespace-nowrap">NationalID</th>
                  <th className="py-3 px-4 whitespace-nowrap">AdmissionResult</th>
                  <th className="py-3 px-4 whitespace-nowrap">แผน / ห้อง</th>
                  <th className="py-3 px-4 whitespace-nowrap">สำรอง</th>
                  <th className="py-3 px-4 whitespace-nowrap">ConfirmDeadline</th>
                  <th className="py-3 px-4 whitespace-nowrap">ผลการตรวจสอบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row) => {
                  const ok = row.isValidId && row.existsInSystem;
                  return (
                    <tr
                      key={`${row.rowNumber}-${row.NationalID}`}
                      className={ok ? 'bg-white' : 'bg-rose-50/40'}
                    >
                      <td className="py-3 px-4 tabular-nums text-slate-500">{row.rowNumber}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                        {row.NationalID}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{row.AdmissionResult}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                        {row.AssignedTrack || '-'} / {row.AssignedRoom || '-'}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {row.ReserveRank || '-'}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {row.ConfirmDeadline || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {ok ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{row.validationMessage}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{row.validationMessage}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
