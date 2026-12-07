import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Testa a conectividade com o projeto Supabase configurado.
 */
export async function checkSupabaseConnection(): Promise<{
  connected: boolean;
  url?: string;
  error?: string;
}> {
  if (!supabase || !supabaseUrl) {
    return {
      connected: false,
      error: 'Variáveis VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não configuradas.',
    };
  }

  try {
    const { error } = await supabase.auth.getSession();
    if (error) {
      return { connected: false, url: supabaseUrl, error: error.message };
    }
    return { connected: true, url: supabaseUrl };
  } catch (err) {
    return {
      connected: false,
      url: supabaseUrl,
      error: err instanceof Error ? err.message : 'Erro desconhecido ao conectar ao Supabase.',
    };
  }
}
