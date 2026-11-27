import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SUMMARY_SELECTION } from '../config/constants.ts';
import { buildAttendanceReportRows, getSelectedSummaryColumns } from './report.util.ts';

test('rentang tanggal menghasilkan hari berurutan dan ringkasan akurat', () => {
  const { dateRange, rows } = buildAttendanceReportRows({
    employees: [
      {
        id: 'u1',
        employee_code: 'EMP-01',
        full_name: 'Budi Santoso',
        email: 'budi@example.com',
        position: 'Accounting',
        department_id: 'd1',
        department_name: 'Accounting',
        office_id: 'o1',
        role: 'employee',
        is_remote_allowed: false,
        is_active: true,
        webauthn_registered: true,
      },
    ],
    logs: [
      {
        id: 'l1',
        user_id: 'u1',
        work_date: '2026-11-02',
        clock_in_at: '2026-11-02T01:00:00.000Z',
        clock_out_at: '2026-11-02T09:00:00.000Z',
        in_distance_m: 12,
        out_distance_m: 15,
        is_remote_in: false,
        is_remote_out: false,
        is_late: true,
        verification_method: 'webauthn_passkey',
      },
    ],
    startDate: '2026-11-01',
    endDate: '2026-11-03',
    timeZone: 'Asia/Makassar',
  });

  assert.deepEqual(dateRange, ['2026-11-01', '2026-11-02', '2026-11-03']);
  assert.equal(rows[0].summary.hadir, 1);
  assert.equal(rows[0].summary.terlambat, 1);
  assert.equal(rows[0].summary.alpha, 2);
  assert.equal(rows[0].summary.total_jam, '8.0j');

  const cols = getSelectedSummaryColumns({
    ...DEFAULT_SUMMARY_SELECTION,
    alpha: false,
    remote: false,
  });
  assert.equal(cols.some((c) => c.key === 'alpha'), false);
  assert.equal(cols.some((c) => c.key === 'remote'), false);
});