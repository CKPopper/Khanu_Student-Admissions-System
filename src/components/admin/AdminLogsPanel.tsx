import React from 'react';
import { History } from 'lucide-react';
import { useMockStore } from '../../mockStore';
import { formatThaiDateTime } from '../../utils';

export const AdminLogsPanel: React.FC = () => {
  const { adminLogs } = useMockStore();

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-soft-enter">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#162D50]" />
          <h2 className="text-base font-semibold text-slate-900">
            ประวัติการแก้ไขข้อมูล (Admin_Logs)
          </h2>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          ทั้งหมด {adminLogs.length} รายการ
        </span>
      </div>

      {adminLogs.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          ยังไม่มีประวัติการแก้ไขข้อมูลในระบบ
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">Timestamp</th>
                <th className="py-3 px-4 whitespace-nowrap">AdminUser</th>
                <th className="py-3 px-4 whitespace-nowrap">Action</th>
                <th className="py-3 px-4 whitespace-nowrap">TargetNationalID</th>
                <th className="py-3 px-4 min-w-[260px]">ChangedFieldsSummary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminLogs.map((log, i) => (
                <tr key={`${log.Timestamp}-${i}`} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                    {formatThaiDateTime(log.Timestamp)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-xs font-medium text-slate-900">
                    {log.AdminUser}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-[#162D50]">
                    {log.Action}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-700 tabular-nums">
                    {log.TargetNationalID}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 leading-relaxed">
                    {log.ChangedFieldsSummary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
