// Lembrete de treino: horário e dias no Supabase (tabela "lembretes") e autorização do
// aparelho para receber notificação (Web Push, tabela "push_inscricoes").

import { supabase } from '../supabase';
import { ehIOS, instalado } from '../pwa/instalar';

export { descreverDias } from './dias';

/** Chave pública das notificações (a privada fica só no Supabase). */
export const CHAVE_PUBLICA_PUSH = 'BF3SZ6wXIcZbPZUDFiSMX8pIpytjAXcGn9l5QMbswagiHAT92fYH4w7K33Ai4kq0hUTjNi7mhU80zq6H_wGw2u0';

export interface Lembrete {
  /** Lembrete de treino ligado. */
  ativo: boolean;
  /** "19:00" */
  hora: string;
  /** 0 = domingo … 6 = sábado */
  dias: number[];
  /** Avisar quando o professor manda exercício novo (aluno de turma). */
  exercicios: boolean;
  /** Aluno: mensalidade perto do vencimento. Professor: alunos com mensalidade vencida. */
  mensalidade: boolean;
  /** Já existe configuração salva para a conta. */
  salvo: boolean;
}

export const LEMBRETE_PADRAO: Lembrete = { ativo: false, hora: '19:00', dias: [1, 2, 3, 4, 5], exercicios: true, mensalidade: true, salvo: false };

export async function lerLembrete(contaId: string): Promise<Lembrete> {
  const { data } = await supabase.from('lembretes').select('*').eq('conta_id', contaId).maybeSingle();
  if (!data) return { ...LEMBRETE_PADRAO };
  return {
    ativo: data.ativo,
    hora: String(data.hora).slice(0, 5),
    dias: data.dias as number[],
    // Antes da migração de avisos as colunas não existem: vale o padrão (ligado).
    exercicios: data.avisar_exercicios ?? true,
    mensalidade: data.avisar_mensalidade ?? true,
    salvo: true,
  };
}

export async function salvarLembrete(l: Lembrete): Promise<void> {
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  const { error } = await supabase.rpc('salvar_lembrete', {
    p_ativo: l.ativo,
    p_hora: l.hora,
    p_dias: l.dias,
    p_fuso: fuso,
    p_exercicios: l.exercicios,
    p_mensalidade: l.mensalidade,
  });
  if (error) throw new Error(error.code === 'P0001' ? error.message : 'Não consegui salvar o lembrete. Verifique a internet.');
}

export type Suporte =
  | { ok: true }
  | { ok: false; motivo: 'instalar-ios' | 'negado' | 'sem-suporte' | 'desenvolvimento'; texto: string };

/** Este aparelho consegue receber notificação? (e o que fazer se não consegue) */
export async function suporteNotificacao(): Promise<Suporte> {
  if (ehIOS() && !instalado()) {
    return { ok: false, motivo: 'instalar-ios', texto: 'No iPhone, os lembretes só funcionam com o app instalado. Instale e abra o Voz em Curso pelo ícone na tela.' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { ok: false, motivo: 'sem-suporte', texto: 'Este navegador não recebe notificações. No celular, use o Chrome (Android) ou o app instalado (iPhone).' };
  }
  if (!import.meta.env.PROD) {
    return { ok: false, motivo: 'desenvolvimento', texto: 'As notificações só funcionam no site publicado (vozemcurso.com.br).' };
  }
  if (Notification.permission === 'denied') {
    return { ok: false, motivo: 'negado', texto: 'As notificações estão bloqueadas para o Voz em Curso. Libere nas configurações do celular (ou do navegador) e tente de novo.' };
  }
  return { ok: true };
}

function chaveEmBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Pede a permissão (se ainda não tem) e registra este aparelho no Supabase. */
export async function ativarNotificacoes(): Promise<void> {
  const suporte = await suporteNotificacao();
  if (!suporte.ok) throw new Error(suporte.texto);
  const permissao = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permissao !== 'granted') throw new Error('Sem a permissão de notificação não dá para lembrar você. Se mudar de ideia, libere nas configurações e tente de novo.');
  const registro = await navigator.serviceWorker.ready;
  const inscricao =
    (await registro.pushManager.getSubscription()) ??
    (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(CHAVE_PUBLICA_PUSH) }));
  const json = inscricao.toJSON();
  const { error } = await supabase.rpc('registrar_push', {
    p_endpoint: inscricao.endpoint,
    p_p256dh: json.keys?.p256dh ?? '',
    p_auth: json.keys?.auth ?? '',
    p_aparelho: navigator.userAgent,
  });
  if (error) throw new Error('Não consegui registrar este aparelho. Verifique a internet e tente de novo.');
}

/** Mostra uma notificação de exemplo agora (sem passar pelo servidor). */
export async function notificacaoDeTeste(): Promise<void> {
  const registro = await navigator.serviceWorker.ready;
  await registro.showNotification('Hora do treino! 🎤', {
    body: 'É assim que o lembrete vai aparecer no horário que você escolheu.',
    icon: '/icone-192.png',
    badge: '/icone-192.png',
    tag: 'lembrete-teste',
    data: { url: '/app/' },
  });
}

/** Este aparelho já está autorizado e inscrito para receber notificações? */
export async function aparelhoInscrito(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  const registro = await navigator.serviceWorker.getRegistration();
  return !!(await registro?.pushManager.getSubscription());
}
