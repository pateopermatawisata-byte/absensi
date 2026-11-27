import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import type { UserRole } from '../../../config/constants';

const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY =
  import.meta.env.SUPABASE_SECRET_KEY ??
  import.meta.env.SUPABASE_SERVICE_ROLE_KEY;

export const POST: APIRoute = async ({ request }) => {
  try {
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({
          error: 'Konfigurasi PUBLIC_SUPABASE_URL atau SUPABASE_SECRET_KEY belum diisi di .env.',
        }),
        { status: 500 }
      );
    }

    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Token tidak ditemukan. Silakan login terlebih dahulu.' }),
        { status: 401 }
      );
    }

    const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user: caller },
      error: authErr,
    } = await adminClient.auth.getUser(token);

    if (authErr || !caller) {
      return new Response(
        JSON.stringify({ error: authErr?.message ?? 'Sesi tidak valid. Silakan login ulang.' }),
        { status: 401 }
      );
    }

    const { data: callerProfile, error: profileErr } = await adminClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', caller.id)
      .single();

    if (profileErr) {
      return new Response(
        JSON.stringify({ error: `Gagal membaca profil admin: ${profileErr.message}` }),
        { status: 403 }
      );
    }

    if (callerProfile?.role !== 'admin_user' || !callerProfile?.is_active) {
      return new Response(
        JSON.stringify({
          error: `Hanya Admin User yang diizinkan mendaftarkan pekerja. (role: ${callerProfile?.role ?? 'null'}, is_active: ${String(callerProfile?.is_active)})`,
        }),
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      email: string;
      password?: string;
      fullName: string;
      employeeCode?: string | null;
      position: string;
      departmentId?: string | null;
      officeId?: string | null;
      role: UserRole;
      isRemoteAllowed: boolean;
    };

    const email = body.email?.trim().toLowerCase();
    const password = body.password?.trim() || 'Pekerja123!';
    const fullName = body.fullName?.trim();
    const position = body.position?.trim();

    if (!email || !fullName || !position) {
      return new Response(
        JSON.stringify({ error: 'Email, nama lengkap, dan jabatan wajib diisi.' }),
        { status: 400 }
      );
    }

    const { data: createdAuth, error: createAuthErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createAuthErr || !createdAuth.user) {
      return new Response(
        JSON.stringify({ error: createAuthErr?.message ?? 'Gagal membuat akun auth pekerja.' }),
        { status: 400 }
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
      return new Response(JSON.stringify({ error: createProfileErr.message }), { status: 400 });
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller.id,
      action: 'CREATE_EMPLOYEE',
      target_user_id: createdAuth.user.id,
      metadata: { email, position, role: body.role ?? 'employee' },
    });

    return new Response(JSON.stringify({ data: created }), { status: 201 });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Server error.' }),
      { status: 500 }
    );
  }
};