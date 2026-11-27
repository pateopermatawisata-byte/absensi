import React from 'react';
import type { SummaryColumnKey } from '../../config/constants';
import type { CompanyInfo, EmployeeReportRow } from '../../types/attendance';
import { getSelectedSummaryColumns } from '../../utils/report.util';
import { CompanyBrand } from '../ui/CompanyBrand';

interface AttendanceMatrixTableProps {
  company: CompanyInfo;
  periodLabel: string;
  dateRange: string[];
  rows: EmployeeReportRow[];
  summarySelection: Record<SummaryColumnKey, boolean>;
}

export const AttendanceMatrixTable: React.FC<AttendanceMatrixTableProps> = ({
  company,
  periodLabel,
  dateRange,
  rows,
  summarySelection,
}) => {
  const activeSummaryCols = getSelectedSummaryColumns(summarySelection);

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="flex flex-col justify-between gap-2 border-b border-neutral-200 px-5 py-4 sm:flex-row sm:items-center">
        <CompanyBrand
          companyName={company.company_name}
          logoUrl={company.logo_url}
          subtitle={company.address ?? 'Attendance Report'}
        />
        <div className="text-xs text-neutral-600 sm:text-right tabular-nums">
          <div className="font-semibold text-neutral-900">Attendance Report</div>
          <div>Period: {periodLabel}</div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs tabular-nums">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-700">
              <th rowSpan={2} className="border-r border-neutral-200 px-3 py-2 font-semibold">
                NIK
              </th>
              <th rowSpan={2} className="min-w-[150px] border-r border-neutral-200 px-3 py-2 font-semibold">
                Nama Pekerja
              </th>
              <th rowSpan={2} className="border-r border-neutral-200 px-3 py-2 font-semibold">
                Jabatan
              </th>
              <th rowSpan={2} className="border-r border-neutral-200 px-3 py-2 font-semibold">
                Department
              </th>
              {dateRange.map((d) => (
                <th
                  key={d}
                  colSpan={2}
                  className="border-r border-neutral-200 px-2 py-1.5 text-center font-semibold"
                >
                  {Number(d.slice(8, 10))}
                </th>
              ))}
              {activeSummaryCols.map((col) => (
                <th
                  key={col.key}
                  rowSpan={2}
                  className="border-l border-neutral-200 bg-neutral-100/70 px-2.5 py-2 text-center font-semibold"
                >
                  {col.label}
                </th>
              ))}
            </tr>
            <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] text-neutral-500">
              {dateRange.map((d) => (
                <React.Fragment key={`${d}-sub`}>
                  <th className="border-r border-neutral-200 px-1.5 py-1 text-center font-medium">
                    In
                  </th>
                  <th className="border-r border-neutral-200 px-1.5 py-1 text-center font-medium">
                    Out
                  </th>
                </React.Fragment>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-neutral-200 text-neutral-800">
            {rows.map((row) => (
              <tr key={row.employee.id}>
                <td className="border-r border-neutral-200 px-3 py-2">
                  {row.employee.employee_code ?? '-'}
                </td>
                <td className="border-r border-neutral-200 px-3 py-2 font-medium">
                  {row.employee.full_name}
                </td>
                <td className="border-r border-neutral-200 px-3 py-2">{row.employee.position}</td>
                <td className="border-r border-neutral-200 px-3 py-2">
                  {row.employee.department_name ?? '-'}
                </td>
                {dateRange.map((d) => {
                  const cell = row.days[d] ?? {
                    inTime: '-',
                    outTime: '-',
                    isRemote: false,
                    isLate: false,
                  };
                  return (
                    <React.Fragment key={`${row.employee.id}-${d}`}>
                      <td
                        className={`border-r border-neutral-200 px-1.5 py-2 text-center ${
                          cell.isLate ? 'font-semibold text-amber-700' : ''
                        }`}
                      >
                        {cell.inTime}
                      </td>
                      <td className="border-r border-neutral-200 px-1.5 py-2 text-center">
                        {cell.outTime}
                      </td>
                    </React.Fragment>
                  );
                })}
                {activeSummaryCols.map((col) => (
                  <td
                    key={`${row.employee.id}-${col.key}`}
                    className="border-l border-neutral-200 bg-neutral-50/50 px-2.5 py-2 text-center font-semibold"
                  >
                    {row.summary[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};