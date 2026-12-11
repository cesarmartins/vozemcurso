// Contas e cobrança do Voz em Curso, do ponto de vista do administrador.
// Professor paga R$ 9,90 por aluno da turma; aluno independente paga R$ 9,90; aluno de turma
// está incluído no plano do professor. Toda conta nova tem 7 dias grátis.

export const PRECO_POR_ALUNO = 9.9;
export const DIAS_DE_TESTE = 7;
const DIA = 86_400_000;

export interface ContaAdmin {
  id: string;
  tipo: 'professor' | 'aluno';
  nome: string;
  email: string;
  professorId: string | null;
  criadoEm: number;
  ultimoAcesso: number | null;
  /** Práticas com o afinador nos últimos 7 dias. */
  praticas7d: number;
  /** Dias com treino (rotina) nos últimos 7 dias. */
  diasTreino7d: number;
  ultimaAtividade: number | null;
  /** Dias com treino (rotina) nos últimos 30 dias. */
  diasTreino30d: number;
  /** Dias seguidos com treino concluído (até hoje ou ontem). */
  sequencia: number;
  /** Tem alguma notificação ligada e um aparelho inscrito. */
  notificacoes: boolean;
  /** Aparelhos (celular/navegador) inscritos para notificação: na prática, quem instalou o app. */
  aparelhos: number;
}

export interface Cobranca {
  id: string;
  contaId: string;
  /** "2026-12" */
  mes: string;
  valor: number;
  pagoEm: number;
}

export type SituacaoConta = 'pago' | 'em-teste' | 'pendente' | 'sem-alunos';

export interface LinhaConta {
  conta: ContaAdmin;
  /** Alunos na turma (só professores). */
  alunos: ContaAdmin[];
  convites: number;
  /** Práticas da conta (aluno) ou de toda a turma (professor) nos últimos 7 dias. */
  praticas7d: number;
  /** Alunos (ou o próprio aluno) que praticaram ou treinaram nos últimos 7 dias. */
  ativos7d: number;
  /** Valor da mensalidade do mês: o que foi pago, ou o que seria cobrado hoje. */
  valor: number;
  cobranca: Cobranca | null;
  situacao: SituacaoConta;
  fimDoTeste: number;
}

export interface Resumo {
  professores: number;
  alunosEmTurmas: number;
  independentes: number;
  emTeste: number;
  /** Soma das mensalidades do mês (pagas + pendentes). */
  previsto: number;
  recebido: number;
  pendente: number;
  novos30d: number;
  /** Contas que praticaram ou treinaram nos últimos 7 dias. */
  ativos7d: number;
}

const ativo = (c: ContaAdmin) => c.praticas7d > 0 || c.diasTreino7d > 0;

/** Primeiro instante do mês seguinte a "2026-12" (no fuso do aparelho). */
function fimDoMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 1).getTime();
}

export const fimDoTeste = (c: ContaAdmin) => c.criadoEm + DIAS_DE_TESTE * DIA;

/** Valor que a conta paga por mês hoje. Aluno de turma não paga (está no plano do professor). */
export function valorMensal(c: ContaAdmin, alunosDaTurma: number): number {
  if (c.tipo === 'professor') return Math.round(alunosDaTurma * PRECO_POR_ALUNO * 100) / 100;
  return c.professorId ? 0 : PRECO_POR_ALUNO;
}

function linha(c: ContaAdmin, alunos: ContaAdmin[], convites: number, cobrancas: readonly Cobranca[], mes: string, agora: number): LinhaConta {
  const cobranca = cobrancas.find((x) => x.contaId === c.id && x.mes === mes) ?? null;
  const valor = cobranca?.valor ?? valorMensal(c, alunos.length);
  const fim = fimDoTeste(c);
  // No mês atual, "em teste" é hoje; num mês passado, se o teste ainda não tinha acabado no fim dele.
  const referencia = Math.min(agora, fimDoMes(mes) - 1);
  let situacao: SituacaoConta;
  if (cobranca) situacao = 'pago';
  else if (referencia < fim) situacao = 'em-teste';
  else if (valor === 0) situacao = 'sem-alunos';
  else situacao = 'pendente';
  const daTurma = c.tipo === 'professor' ? alunos : [c];
  return {
    conta: c,
    alunos,
    convites,
    praticas7d: daTurma.reduce((s, a) => s + a.praticas7d, 0),
    ativos7d: daTurma.filter(ativo).length,
    valor,
    cobranca,
    situacao,
    fimDoTeste: fim,
  };
}

/** Professores e alunos independentes que já existiam no mês, com a situação da mensalidade. */
export function montarPainel(
  contas: readonly ContaAdmin[],
  convitesPorProfessor: ReadonlyMap<string, number>,
  cobrancas: readonly Cobranca[],
  mes: string,
  agora: number,
): { professores: LinhaConta[]; independentes: LinhaConta[]; resumo: Resumo } {
  const existia = (c: ContaAdmin) => c.criadoEm < fimDoMes(mes);
  const professores = contas
    .filter((c) => c.tipo === 'professor' && existia(c))
    .map((p) => linha(p, contas.filter((a) => a.professorId === p.id), convitesPorProfessor.get(p.id) ?? 0, cobrancas, mes, agora));
  const independentes = contas
    .filter((c) => c.tipo === 'aluno' && !c.professorId && existia(c))
    .map((a) => linha(a, [], 0, cobrancas, mes, agora));

  const todas = [...professores, ...independentes];
  const recebido = cobrancas.filter((x) => x.mes === mes).reduce((s, x) => s + x.valor, 0);
  const pendente = todas.filter((l) => l.situacao === 'pendente').reduce((s, l) => s + l.valor, 0);
  const resumo: Resumo = {
    professores: professores.length,
    alunosEmTurmas: contas.filter((c) => c.tipo === 'aluno' && c.professorId).length,
    independentes: independentes.length,
    emTeste: todas.filter((l) => l.situacao === 'em-teste').length,
    previsto: arredondar(recebido + pendente),
    recebido: arredondar(recebido),
    pendente: arredondar(pendente),
    novos30d: contas.filter((c) => agora - c.criadoEm < 30 * DIA).length,
    ativos7d: contas.filter(ativo).length,
  };
  return { professores, independentes, resumo };
}

const arredondar = (n: number) => Math.round(n * 100) / 100;

export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** "hoje", "ontem", "há 5 dias", "há 3 meses" ou "nunca". */
export function haQuanto(quando: number | null, agora: number): string {
  if (!quando) return 'nunca';
  const dias = Math.floor((agora - quando) / DIA);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? 'há 1 mês' : `há ${meses} meses`;
}

// ---------- Tendências e engajamento ----------

export interface DiaDeUso {
  /** "2026-12-11" */
  dia: string;
  ativos: number;
  treinos: number;
  praticas: number;
}

/** Variação em % de um valor para outro (null quando não dá para comparar). */
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

/** Os últimos n meses até "mes" (do mais antigo ao mais novo). */
export function mesesAte(mes: string, n: number): string[] {
  const [a, m] = mes.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(a, m - 1 - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

/** Quanto entrou (mensalidades marcadas como pagas) em cada um dos últimos n meses. */
export function receitaPorMes(cobrancas: readonly Cobranca[], mes: string, n: number): { mes: string; valor: number }[] {
  return mesesAte(mes, n).map((m) => ({ mes: m, valor: arredondar(cobrancas.filter((c) => c.mes === m).reduce((s, c) => s + c.valor, 0)) }));
}

/** Contas criadas em cada um dos últimos n meses (no fuso do aparelho). */
export function cadastrosPorMes(contas: readonly ContaAdmin[], mes: string, n: number): { mes: string; professores: number; alunos: number }[] {
  const doMes = (c: ContaAdmin) => {
    const d = new Date(c.criadoEm);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  return mesesAte(mes, n).map((m) => {
    const doM = contas.filter((c) => doMes(c) === m);
    return { mes: m, professores: doM.filter((c) => c.tipo === 'professor').length, alunos: doM.filter((c) => c.tipo === 'aluno').length };
  });
}

export interface Engajamento {
  acessaramHoje: number;
  acessaram7d: number;
  acessaram30d: number;
  /** Contas com o app (algum aparelho inscrito para notificação). */
  comApp: number;
  comNotificacao: number;
  /** Alunos que treinaram (rotina) em pelo menos 1 dia nos últimos 30 dias. */
  treinaram30d: number;
  /** Quem paga e está sumido: passou do teste, cobra algo e ninguém (nem a turma) usa há 14+ dias. */
  emRisco: LinhaConta[];
  /** Testes grátis que acabam nos próximos 3 dias. */
  testesAcabando: LinhaConta[];
  /** Alunos com as maiores sequências de treino agora. */
  maisDedicados: ContaAdmin[];
}

export const DIAS_SEM_USO_RISCO = 14;

export function engajamento(contas: readonly ContaAdmin[], linhas: readonly LinhaConta[], agora: number): Engajamento {
  const visto = (c: ContaAdmin) => c.ultimaAtividade ?? c.ultimoAcesso;
  const desde = (dias: number) => contas.filter((c) => (visto(c) ?? 0) > agora - dias * DIA).length;
  const inicioHoje = new Date(agora);
  inicioHoje.setHours(0, 0, 0, 0);
  const ultimoUso = (l: LinhaConta) => Math.max(0, ...[l.conta, ...l.alunos].map((c) => visto(c) ?? 0));
  return {
    acessaramHoje: contas.filter((c) => (visto(c) ?? 0) >= inicioHoje.getTime()).length,
    acessaram7d: desde(7),
    acessaram30d: desde(30),
    comApp: contas.filter((c) => c.aparelhos > 0).length,
    comNotificacao: contas.filter((c) => c.notificacoes).length,
    treinaram30d: contas.filter((c) => c.tipo === 'aluno' && c.diasTreino30d > 0).length,
    emRisco: linhas
      .filter((l) => l.valor > 0 && agora >= l.fimDoTeste && ultimoUso(l) < agora - DIAS_SEM_USO_RISCO * DIA)
      .sort((a, b) => ultimoUso(a) - ultimoUso(b)),
    testesAcabando: linhas.filter((l) => l.fimDoTeste > agora && l.fimDoTeste - agora <= 3 * DIA).sort((a, b) => a.fimDoTeste - b.fimDoTeste),
    maisDedicados: contas
      .filter((c) => c.tipo === 'aluno' && c.sequencia > 0)
      .sort((a, b) => b.sequencia - a.sequencia || a.nome.localeCompare(b.nome))
      .slice(0, 5),
  };
}
