import React, { useEffect, useState } from 'react';
import type { UserRole } from '../../config/constants';
import type { DepartmentItem, EmployeeProfile, OfficeLocation } from '../../types/attendance';
import { getCompanyAndOffice } from '../../services/company.service';
import {
  createEmployeeViaApi,
  listEmployees,
  setEmployeeRemoteAllowed,
} from '../../services/employee.service';

export const EmployeeManagement: React.FC = () => {
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [office, setOffice] = useState<OfficeLocation | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [position, setPosition] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [role, setRole] = useState<UserRole>('employee');
  const [isRemoteAllowed, setIsRemoteAllowed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reload = async () => {
    setListError(null);
    setLoadingEmployees(true);
    try {
      const [emps, { office: off, departments: depts }] = await Promise.all([
        listEmployees(),
        getCompanyAndOffice(),
      ]);
      setEmployees(emps);
      setOffice(off);
      setDepartments(depts);
      if (depts[0] && !departmentId) setDepartmentId(depts[0].id);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Gagal memuat daftar pekerja.');
      return false;
    } finally {
      setLoadingEmployees(false);
    }
    return true;
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await createEmployeeViaApi({
        fullName,
        email,
        employeeCode,
        position,
        departmentId: departmentId || null,
        officeId: office?.id ?? null,
        role,
        isRemoteAllowed,
      });
      setFullName('');
      setEmail('');
      setEmployeeCode('');
      setPosition('');
      setIsRemoteAllowed(false);
      const listLoaded = await reload();
      setMessage(
        listLoaded
          ? 'Pekerja berhasil didaftarkan dan undangan dikirim.'
          : 'Pekerja berhasil didaftarkan, tetapi daftar belum dapat diperbarui.'
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal mendaftarkan pekerja.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleRemote = async (emp: EmployeeProfile) => {
    try {
      await setEmployeeRemoteAllowed(emp.id, !emp.is_remote_allowed);
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal mengubah status remote.');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-neutral-200 bg-white p-5 sm:grid-cols-3"
      >
        <div className="sm:col-span-3 text-sm font-semibold text-neutral-900">
          Daftarkan Pekerja Baru
        </div>
        <input
          type="text"
          required
          placeholder="Nama Lengkap"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        />
        <input
          type="email"
          required
          placeholder="Email Pekerja"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        />
        <input
          type="text"
          placeholder="NIK / Kode Pegawai"
          value={employeeCode}
          onChange={(e) => setEmployeeCode(e.target.value)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        />
        <input
          type="text"
          required
          placeholder="Jabatan (cth: Accounting, Reservation)"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        />
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        >
          <option value="">Tanpa Departemen</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="rounded-xl border border-neutral-300 px-3 py-2 text-xs"
        >
          <option value="employee">Role: Employee</option>
          <option value="admin_manager">Role: Admin Manager (Lihat & Print Laporan)</option>
          <option value="admin_user">Role: Admin User (Pengaturan Penuh)</option>
        </select>
        <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={isRemoteAllowed}
            onChange={(e) => setIsRemoteAllowed(e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300"
          />
          <span>Assign Absen Dari Mana Saja (Remote Allowed)</span>
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {submitting ? 'Menyimpan...' : 'Tambah Pekerja'}
        </button>
        {message && (
          <p className="rounded-xl bg-neutral-100 px-3 py-2 text-xs text-neutral-800 sm:col-span-3">
            {message}
          </p>
        )}
      </form>

      <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
              <th className="px-4 py-2.5">NIK</th>
              <th className="px-4 py-2.5">Nama Pekerja</th>
              <th className="px-4 py-2.5">Jabatan</th>
              <th className="px-4 py-2.5">Department</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Remote</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {loadingEmployees ? (
              <tr>
                <td colSpan={6} className="px-4 py-4 text-center text-neutral-500">
                  Memuat daftar pekerja...
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-4 text-center text-neutral-500">
                  Belum ada data pekerja.
                </td>
              </tr>
            ) : employees.map((emp) => (
              <tr key={emp.id}>
                <td className="px-4 py-2.5">{emp.employee_code ?? '-'}</td>
                <td className="px-4 py-2.5 font-medium text-neutral-900">{emp.full_name}</td>
                <td className="px-4 py-2.5">{emp.position}</td>
                <td className="px-4 py-2.5">{emp.department_name ?? '-'}</td>
                <td className="px-4 py-2.5">{emp.role}</td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleRemote(emp)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                      emp.is_remote_allowed
                        ? 'bg-neutral-900 text-white'
                        : 'border border-neutral-300 bg-white text-neutral-700'
                    }`}
                  >
                    {emp.is_remote_allowed ? 'Diizinkan' : 'Kantor Saja'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {listError && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {listError}
        </p>
      )}
    </div>
  );
};