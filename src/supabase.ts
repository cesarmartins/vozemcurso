import { createClient } from '@supabase/supabase-js';

// Projeto Supabase do Voz em Curso. A chave abaixo é a pública (publishable): pode ficar
// no site. Quem protege os dados são as regras de acesso do banco (supabase/schema.sql).
// NUNCA coloque aqui a chave secreta (service_role / secret).
export const SUPABASE_URL = 'https://saywzauwvkfgeggbhhqf.supabase.co';
export const SUPABASE_CHAVE_PUBLICA = 'sb_publishable_k7Joj35rmrwggYrsucdDaA_cTjp7esX';

/**
 * De onde a pessoa chegou pelos links dos e-mails (confirmar cadastro, trocar senha):
 * - nossos modelos mandam para /app/?token_hash=...&type=signup|recovery|email_change
 *   (link no nosso domínio, melhor para não cair no spam; o app confirma o código ao abrir);
 * - o padrão do Supabase volta com "#access_token=...&type=recovery" ou "#error_code=otp_expired".
 * Precisa ser lido antes de criar o cliente, que limpa o endereço depois de abrir a sessão.
 */
export const RETORNO_EMAIL = ((hash: string, busca: string) => {
  const h = new URLSearchParams(hash.replace(/^#/, ''));
  const q = new URLSearchParams(busca);
  return {
    tipo: q.get('type') ?? h.get('type') ?? '', // 'signup', 'recovery', 'email_change'...
    tokenHash: q.get('token_hash') ?? '',
    erro: h.get('error_code') ?? h.get('error') ?? '',
  };
})(typeof location === 'undefined' ? '' : location.hash, typeof location === 'undefined' ? '' : location.search);

export const supabase = createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Pasta (bucket) dos áudios dos exercícios. */
export const BUCKET_AUDIOS = 'exercicios';
