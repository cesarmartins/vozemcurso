// Chamadas do painel do administrador. Tudo passa por funções do banco que conferem se
// quem chamou está na tabela "admins" (supabase/migracoes/2026-12-04-admin.sql).

import { supabase } from '../supabase';
import type { Cobranca, ContaAdmin, DiaDeUso } from './metricas';

interface LinhaConta {
  id: string;
  tipo: 'professor' | 'aluno';
  nome: string;
  email: string;
  professor_id: string | null;
  criado_em: string;
  ultimo_acesso: string | null;
  praticas_7d: number;
  dias_treino_7d: number;
  ultima_atividade: string | null;
  // Colunas novas (migração 2026-12-11); antes dela vêm vazias.
  dias_treino_30d?: number;
  sequencia?: number;
  notificacoes?: boolean;
  aparelhos?: number;
}
interface LinhaCobranca {
  id: string;
  conta_id: string;
  mes: string;
  valor: number | string;
  pago_em: string;
}

const data = (s: string | null) => (s ? Date.parse(s) : null);
const cobranca = (l: LinhaCobranca): Cobranca => ({ id: l.id, contaId: l.conta_id, mes: l.mes.slice(0, 7), valor: Number(l.valor), pagoEm: Date.parse(l.pago_em) });

/** A conta logada é administradora? (false também se a função ainda não existir no banco) */
export async function souAdmin(): Promise<boolean> {
  const { data: sim, error } = await supabase.rpc('sou_admin');
  return !error && sim === true;
}

export async function carregarPainel(): Promise<{ contas: ContaAdmin[]; convites: Map<string, number>; cobrancas: Cobranca[]; atividade: DiaDeUso[] }> {
  const [contas, convites, cobrancas, atividade] = await Promise.all([
    supabase.rpc('admin_contas'),
    supabase.rpc('admin_convites'),
    supabase.rpc('admin_cobrancas'),
    supabase.rpc('admin_atividade'),
  ]);
  for (const r of [contas, convites, cobrancas]) if (r.error) throw new Error(r.error.message.includes('restrito') ? 'Acesso restrito ao administrador.' : 'Não consegui carregar o painel. Verifique a internet.');
  return {
    contas: (contas.data as LinhaConta[]).map((l) => ({
      id: l.id,
      tipo: l.tipo,
      nome: l.nome,
      email: l.email,
      professorId: l.professor_id,
      criadoEm: Date.parse(l.criado_em),
      ultimoAcesso: data(l.ultimo_acesso),
      praticas7d: l.praticas_7d,
      diasTreino7d: l.dias_treino_7d,
      ultimaAtividade: data(l.ultima_atividade),
      diasTreino30d: l.dias_treino_30d ?? 0,
      sequencia: l.sequencia ?? 0,
      notificacoes: l.notificacoes ?? false,
      aparelhos: l.aparelhos ?? 0,
    })),
    convites: new Map((convites.data as { professor_id: string; total: number }[]).map((c) => [c.professor_id, c.total])),
    cobrancas: (cobrancas.data as LinhaCobranca[]).map(cobranca),
    // Sem a migração de métricas, o gráfico de uso diário só fica vazio.
    atividade: atividade.error ? [] : (atividade.data as DiaDeUso[]),
  };
}

export async function marcarCobranca(contaId: string, mes: string, valor: number): Promise<void> {
  const { error } = await supabase.rpc('admin_marcar_cobranca', { p_conta: contaId, p_mes: `${mes}-01`, p_valor: valor });
  if (error) throw new Error('Não consegui marcar o pagamento.');
}

export async function desmarcarCobranca(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_desmarcar_cobranca', { cobranca: id });
  if (error) throw new Error('Não consegui desfazer o pagamento.');
}
