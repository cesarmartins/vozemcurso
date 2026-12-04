// Mensalidade do aluno (controle simples do professor): dia do pagamento e meses pagos.
// Mês sempre no formato "AAAA-MM".

export interface Pagamento {
  id: string;
  professorId: string;
  alunoEmail: string;
  /** Mês de referência, "2026-12". */
  mes: string;
  /** Quando o professor marcou como pago. */
  pagoEm: number;
}

export type Situacao = 'pago' | 'a-vencer' | 'vence-hoje' | 'atrasado' | 'sem-dia';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** "2026-12" a partir de uma data (no fuso do aparelho). */
export function mesDe(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}`;
}

/** Soma (ou subtrai) meses: somarMeses("2026-01", -1) = "2025-12". */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  return mesDe(new Date(a, m - 1 + n, 1));
}

/** "dezembro de 2026" */
export function nomeMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

/** Data de vencimento no mês. Dia 31 em fevereiro vira o último dia do mês. */
export function vencimento(mes: string, dia: number): Date {
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  return new Date(a, m - 1, Math.min(dia, ultimo));
}

export function pagamentoDoMes(pagamentos: readonly Pagamento[], alunoEmail: string, mes: string): Pagamento | undefined {
  return pagamentos.find((p) => p.alunoEmail === alunoEmail && p.mes === mes);
}

/** Situação da mensalidade do mês. Sem dia de pagamento definido, só dá para saber se pagou. */
export function situacao(dia: number | null, pago: boolean, mes: string, hoje: Date): Situacao {
  if (pago) return 'pago';
  if (!dia) return 'sem-dia';
  const v = vencimento(mes, dia);
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (h < v) return 'a-vencer';
  if (h.getTime() === v.getTime()) return 'vence-hoje';
  return 'atrasado';
}

export const TEXTO_SITUACAO: Record<Situacao, string> = {
  pago: 'Pago',
  'a-vencer': 'A vencer',
  'vence-hoje': 'Vence hoje',
  atrasado: 'Atrasado',
  'sem-dia': 'Não pago',
};
