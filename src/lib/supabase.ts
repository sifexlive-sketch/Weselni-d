import { createClient } from '@supabase/supabase-js';
import type { AppNotification } from '../types';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://ziljgfllqaaedbqtqjgk.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'Sb_publishable_CKY2QWI-CKtEORMDNF1BsA_7p74zcrk';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: 'implicit',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    /does not exist|schema cache/i.test(error.message ?? '')
  );
}

export async function uploadIdentityDocument(
  userId: string,
  file: File,
  kind: string
): Promise<{ path: string | null; error: string | null }> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    return { path: null, error: 'يُسمح فقط بملفات JPG أو PNG أو WEBP أو PDF.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { path: null, error: 'حجم الملف يجب ألا يتجاوز 5 ميجابايت.' };
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${userId}/${kind}-${Date.now()}-${safeName}`;
  const { error } = await supabase.storage
    .from('identity-documents')
    .upload(filePath, file, { upsert: false, contentType: file.type });

  if (error) {
    return { path: null, error: error.message };
  }
  return { path: filePath, error: null };
}

export async function pushNotification(params: {
  user_id: string;
  title: string;
  body: string;
  kind: AppNotification['kind'];
}): Promise<void> {
  if (!params.user_id) return;
  try {
    await supabase.from('delevi_notifications').insert({
      user_id: params.user_id,
      title: params.title,
      body: params.body,
      kind: params.kind,
    });
  } catch {
    // Non-blocking notification insert
  }
}
