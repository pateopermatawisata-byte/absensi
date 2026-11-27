import { supabase } from '../lib/supabase';
import type { SummaryColumnKey } from '../config/constants';
import { SUMMARY_COLUMNS } from '../config/constants';
import type {
  CompanyInfo,
  EmployeeProfile,
  EmployeeReportRow,
} from '../types/attendance';

export interface SheetExportPayload {
  title: string;
  matrixRows: unknown[][];
  detailRows: unknown[][];
}

export function buildGoogleSheetPayload(params: {
  company: CompanyInfo;
  periodLabel: string;
  dateRange: string[];
  rows: EmployeeReportRow[];
  summarySelection: Record<SummaryColumnKey, boolean>;
}): SheetExportPayload {
  const activeSummaryColumns = SUMMARY_COLUMNS.filter(
    (column) => params.summarySelection[column.key]
  );

  const header = [
    'NIK',
    'Nama Pekerja',
    'Jabatan',
    'Department',
  ];

  for (const date of params.dateRange) {
    header.push(`${date} In`, `${date} Out`);
  }
  header.push(...activeSummaryColumns.map((column) => column.label));

  const matrixRows: unknown[][] = [
    [params.company.company_name],
    [`Periode: ${params.periodLabel}`],
    header,
  ];

  for (const row of params.rows) {
    const values: unknown[] = [
      row.employee.employee_code ?? '-',
      row.employee.full_name,
      row.employee.position,
      row.employee.department_name ?? '-',
    ];

    for (const date of params.dateRange) {
      const cell = row.days[date];
      values.push(cell?.inTime ?? '-', cell?.outTime ?? '-');
    }
    values.push(...activeSummaryColumns.map((column) => row.summary[column.key]));
    matrixRows.push(values);
  }

  const detailRows: unknown[][] = [
    ['NIK', 'Nama Pekerja', 'Tanggal', 'Jam Masuk', 'Jam Pulang', 'Terlambat', 'Remote'],
  ];

  for (const row of params.rows) {
    for (const date of params.dateRange) {
      const cell = row.days[date];
      detailRows.push([
        row.employee.employee_code ?? '-',
        row.employee.full_name,
        date,
        cell?.inTime ?? '-',
        cell?.outTime ?? '-',
        cell?.isLate ? 'Ya' : 'Tidak',
        cell?.isRemote ? 'Ya' : 'Tidak',
      ]);
    }
  }

  return {
    title: `Laporan Kehadiran ${params.company.company_name} ${params.periodLabel}`,
    matrixRows,
    detailRows,
  };
}

export async function getCurrentEmployeeProfile(): Promise<EmployeeProfile | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*, departments(name)')
    .eq('id', user.id)
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    employee_code: data.employee_code,
    full_name: data.full_name,
    email: data.email,
    position: data.position,
    department_id: data.department_id,
    department_name: data.departments?.name ?? null,
    office_id: data.office_id,
    role: data.role,
    is_remote_allowed: data.is_remote_allowed,
    is_active: data.is_active,
    webauthn_registered: data.webauthn_registered,
  };
}