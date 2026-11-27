import { createClient } from '@supabase/supabase-js';
import type { UserRole } from '../../../src/config/constants';

interface PagesEnv {
  PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: PagesEnv;
}

interface CreateEmployeeBody {
  email: string;
  password?: string;
  fullName: string;
  employeeCode?: string | null;
  position: string;
  departmentId?: string | null;
  officeId?: string | null;
  role: UserRole;
  isRemoteAllowed: boolean;
}

const jsonResponse = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  try {
    const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
    if (!env.PUBLIC_SUPABASE_URL || !secretKey) {
      return jsonResponse(
        { error: 'Konfigurasi Supabase belum diisi di Cloudflare Pages.' },
        500
      );
    }

    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ error: 'Token tidak ditemukan. Silakan login terlebih dahulu.' }, 401);
    }

    const adminClient = createClient(env.PUBLIC_SUPABASE_URL, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user: caller },
      error: authErr,
    } = await adminClient.auth.getUser(token);

    if (authErr || !caller) {
      return jsonResponse(
        { error: authErr?.message ?? 'Sesi tidak valid. Silakan login ulang.' },
        401
      );
    }

    const { data: callerProfile, error: profileErr } = await adminClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', caller.id)
      .single();

    if (profileErr) {
      return jsonResponse({ error: `Gagal membaca profil admin: ${profileErr.message}` }, 403);
    }

    if (callerProfile.role !== 'admin_user' || !callerProfile.is_active) {
      return jsonResponse(
        {
          error: `Hanya Admin User yang diizinkan mendaftarkan pekerja. (role: ${callerProfile.role}, is_active: ${String(callerProfile.is_active)})`,
        },
        403
      );
    }

    const body = (await request.json()) as CreateEmployeeBody;
    const email = body.email?.trim().toLowerCase();
    const password = body.password?.trim() || 'Pekerja123!';
    const fullName = body.fullName?.trim();
    const position = body.position?.trim();

    if (!email || !fullName || !position) {
      return jsonResponse(
        { error: 'Email, nama lengkap, dan jabatan wajib diisi.' },
        400
      );
    }

    const { data: createdAuth, error: createAuthErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createAuthErr || !createdAuth.user) {
      return jsonResponse(
        { error: createAuthErr?.message ?? 'Gagal membuat akun auth pekerja.' },
        400
      );
    }

    const { data: created, error: createProfileErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: createdAuth.user.id,
          email,
          employee_code: body.employeeCode?.trim() || null,
          full_name: fullName,
          position,
          department_id: body.departmentId || null,
          office_id: body.officeId || null,
          role: body.role ?? 'employee',
          is_remote_allowed: Boolean(body.isRemoteAllowed),
          is_active: true,
          webauthn_registered: false,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (createProfileErr) {
      return jsonResponse({ error: createProfileErr.message }, 400);
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller.id,
      action: 'CREATE_EMPLOYEE',
      target_user_id: createdAuth.user.id,
      metadata: { email, position, role: body.role ?? 'employee' },
    });

    return jsonResponse({ data: created }, 201);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Server error.' }, 500);
  }
};
