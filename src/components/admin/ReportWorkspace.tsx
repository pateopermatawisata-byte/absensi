import React, { useEffect, useState } from 'react';
import { DEFAULT_SUMMARY_SELECTION, type SummaryColumnKey } from '../../config/constants';
import type {
  CompanyInfo,
  DepartmentItem,
  EmployeeProfile,
  EmployeeReportRow,
} from '../../types/attendance';
import { getCurrentEmployeeProfile } from '../../services/auth.service';
import { getCompanyAndOffice } from '../../services/company.service';
import {
  fetchReportSourceData,
  loadSummaryPreferences,
  saveSummaryPreferences,
} from '../../services/report.service';
import { buildAttendanceReportRows } from '../../utils/report.util';
import { buildGoogleSheetPayload } from '../../utils/google-sheet.util';
import { SummarySelectionBox } from '../ui/SummarySelectionBox';
import { AttendanceMatrixTable } from './AttendanceMatrixTable';

export const ReportWorkspace: React.FC = () => {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = `${today.slice(0, 8)}01`;

  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [company, setCompany] = useState<CompanyInfo>({
    id: '',
    company_name: 'Perusahaan',
    address: null,
    logo_url: null,
    default_timezone: 'Asia/Makassar',
  });
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [departmentId, setDepartmentId] = useState('');
  const [summarySelection, setSummarySelection] = useState<Record<SummaryColumnKey, boolean>>({
    ...DEFAULT_SUMMARY_SELECTION,
  });
  const [dateRange, setDateRange] = useState<string[]>([]);
  const [rows, setRows] = useState<EmployeeReportRow[]>([]);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const generateReport = async (
    sDate = startDate,
    eDate = endDate,
    deptId = departmentId,
    tz = company.default_timezone
  ) => {
    const { employees, logs } = await fetchReportSourceData({
      startDate: sDate,
      endDate: eDate,
      departmentId: deptId || undefined,
    });
    const built = buildAttendanceReportRows({
      employees,
      logs,
      startDate: sDate,
      endDate: eDate,
      timeZone: tz,
    });
    setDateRange(built.dateRange);
    setRows(built.rows);
  };

  useEffect(() => {
    (async () => {
      try {
        const [p, { company: comp, departments: depts }] = await Promise.all([
          getCurrentEmployeeProfile(),
          getCompanyAndOffice(),
        ]);
        setProfile(p);
        const tz = comp?.default_timezone || 'Asia/Makassar';
        if (comp) setCompany(comp);
        setDepartments(depts);

        if (p) {
          const prefs = await loadSummaryPreferences(p.id);
          setSummarySelection(prefs);
        }

        await generateReport(firstOfMonth, today, '', tz);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data laporan.');
      }
    })();
  }, []);

  const handleSummaryChange = async (next: Record<SummaryColumnKey, boolean>) => {
    setSummarySelection(next);
    if (profile) {
      await saveSummaryPreferences(profile.id, next);
    }
  };

  const handleExportGoogleSheet = async () => {
    setExportStatus(null);
    const periodLabel = `${startDate} - ${endDate}`;
    const payload = buildGoogleSheetPayload({
      company,
      periodLabel,
      dateRange,
      rows,
      summarySelection,
    });

    const res = await fetch('/api/reports/export-sheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setExportStatus(json.error ?? 'Gagal membuat Google Sheet.');
      return;
    }
    setExportStatus(json.spreadsheetUrl ?? 'Google Sheet berhasil dibuat.');
  };

  return (
    <div className="space-y-4">
      {loadError && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {loadError}
        </p>
      )}
      <div className="no-print space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-[11px] font-medium text-neutral-600">Periode Mulai</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-neutral-600">Periode Selesai</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-neutral-600">Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            >
              <option value="">Semua Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => generateReport()}
              className="w-full rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Terapkan
            </button>
          </div>
        </div>

        <SummarySelectionBox selected={summarySelection} onChange={handleSummaryChange} />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800"
            >
              Print / Simpan PDF
            </button>
            <button
              type="button"
              onClick={handleExportGoogleSheet}
              className="rounded-xl border border-neutral-900 bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Export ke Google Sheet
            </button>
          </div>
          {exportStatus && (
            <span className="text-xs font-medium text-neutral-700">{exportStatus}</span>
          )}
        </div>
      </div>

      <AttendanceMatrixTable
        company={company}
        periodLabel={`${startDate} - ${endDate}`}
        dateRange={dateRange}
        rows={rows}
        summarySelection={summarySelection}
      />
    </div>
  );
};