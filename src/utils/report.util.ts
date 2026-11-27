import { SUMMARY_COLUMNS, type SummaryColumnKey } from '../config/constants.ts';
import type {
  DailyAttendanceRecord,
  EmployeeProfile,
  EmployeeReportRow,
} from '../types/attendance';
import { buildDateRange, calculateWorkedHours, formatTimeInTimezone } from './date.util.ts';

export function buildAttendanceReportRows(params: {
  employees: EmployeeProfile[];
  logs: DailyAttendanceRecord[];
  startDate: string;
  endDate: string;
  timeZone: string;
  excludeWeekendsForAlpha?: boolean;
}): { dateRange: string[]; rows: EmployeeReportRow[] } {
  const dateRange = buildDateRange(params.startDate, params.endDate);

  const logLookup = new Map<string, DailyAttendanceRecord>();
  for (const log of params.logs) {
    logLookup.set(`${log.user_id}:${log.work_date}`, log);
  }

  const rows: EmployeeReportRow[] = params.employees.map((employee) => {
    let hadir = 0;
    let terlambat = 0;
    let remote = 0;
    let alpha = 0;
    let totalHours = 0;

    const days: EmployeeReportRow['days'] = {};

    for (const dateStr of dateRange) {
      const record = logLookup.get(`${employee.id}:${dateStr}`);
      if (record?.clock_in_at) {
        hadir += 1;
        if (record.is_late) terlambat += 1;
        if (record.is_remote_in || record.is_remote_out) remote += 1;
        totalHours += calculateWorkedHours(record.clock_in_at, record.clock_out_at);

        days[dateStr] = {
          inTime: formatTimeInTimezone(record.clock_in_at, params.timeZone),
          outTime: formatTimeInTimezone(record.clock_out_at, params.timeZone),
          isRemote: record.is_remote_in || record.is_remote_out,
          isLate: record.is_late,
        };
      } else {
        days[dateStr] = {
          inTime: '-',
          outTime: '-',
          isRemote: false,
          isLate: false,
        };

        const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        if (!params.excludeWeekendsForAlpha || !isWeekend) {
          alpha += 1;
        }
      }
    }

    const summary: Record<SummaryColumnKey, number | string> = {
      hadir,
      terlambat,
      remote,
      alpha,
      total_jam: `${totalHours.toFixed(1)}j`,
    };

    return { employee, days, summary };
  });

  return { dateRange, rows };
}

export function getSelectedSummaryColumns(selection: Record<SummaryColumnKey, boolean>) {
  return SUMMARY_COLUMNS.filter((col) => Boolean(selection[col.key]));
}