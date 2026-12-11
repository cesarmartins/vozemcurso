// Rotina de treino, no estilo academia: primeiro os aparelhos, depois a técnica,
// depois os exercícios que o professor mandou e, no fim, o desaquecimento.

import { duracaoDe, padraoPorId, type ExercicioPadrao } from './padroes';

/** Exercício da biblioteca do professor (ou do próprio aluno independente) marcado para a rotina. */
export interface ExercicioEnviado {
  id: string;
  nome: string;
  categoria: string;
  equipamento: string;
  obterAudio: () => Promise<Blob>;
}

export type Passo =
  | { id: string; tipo: 'padrao'; bloco: Bloco; exercicio: ExercicioPadrao }
  | { id: string; tipo: 'professor'; bloco: Bloco; exercicio: ExercicioEnviado };

/** 'extra': exercício aberto fora da rotina; não conta para concluir o treino. */
export type Bloco = 'aparelhos' | 'tecnica' | 'professor' | 'final' | 'extra';

export const NOMES_BLOCO: Record<Bloco, string> = {
  aparelhos: 'Respiração e aparelhos',
  tecnica: 'Aquecimento e técnica',
  professor: 'Exercícios do professor',
  final: 'Desaquecimento',
  extra: 'Extras de hoje',
};

/** A rotina padrão Voz em Curso (cerca de 20 minutos, sem contar os exercícios do professor). */
export const ROTINA_PADRAO: { bloco: Bloco; ids: string[] }[] = [
  { bloco: 'aparelhos', ids: ['respiracao-sss', 'canudo-continuo', 'canudo-sirene', 'laxvox'] },
  { bloco: 'tecnica', ids: ['vibracao-labios', 'escala-5-notas', 'trava-linguas'] },
  { bloco: 'professor', ids: [] },
  { bloco: 'final', ids: ['bocejo-suspiro'] },
];

/** Tempo considerado para cada exercício do professor (áudio de piano), em segundos. */
export const TEMPO_EXERCICIO_PROFESSOR = 180;

export function montarRotina(enviados: ExercicioEnviado[]): Passo[] {
  const passos: Passo[] = [];
  for (const { bloco, ids } of ROTINA_PADRAO) {
    if (bloco === 'professor') {
      for (const e of enviados) passos.push({ id: `prof:${e.id}`, tipo: 'professor', bloco, exercicio: e });
      continue;
    }
    for (const id of ids) {
      const exercicio = padraoPorId.get(id);
      if (exercicio) passos.push({ id: `padrao:${id}`, tipo: 'padrao', bloco, exercicio });
    }
  }
  return passos;
}

export const duracaoPasso = (p: Passo) => (p.tipo === 'padrao' ? duracaoDe(p.exercicio) : TEMPO_EXERCICIO_PROFESSOR);

// ---------- Progresso ----------

export type Estado = 'feito' | 'pulado';

export interface Progresso {
  /** data (AAAA-MM-DD) → passo → estado */
  dias: Record<string, Record<string, Estado>>;
  /** Dias em que o treino foi concluído. */
  concluidos: string[];
}

/** "2026-11-26" no fuso do aparelho (não em UTC: o treino das 23h conta no dia certo). */
export function dataLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diaAnterior(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  return dataLocal(new Date(a, m - 1, d - 1));
}

/** Quantos dias seguidos de treino, contando até hoje (ou até ontem, se hoje ainda não treinou). */
export function sequencia(concluidos: string[], hoje: string): number {
  const dias = new Set(concluidos);
  let dia = dias.has(hoje) ? hoje : diaAnterior(hoje);
  let n = 0;
  while (dias.has(dia)) {
    n++;
    dia = diaAnterior(dia);
  }
  return n;
}

/** Treinos concluídos nos últimos 7 dias (incluindo hoje). */
export function naSemana(concluidos: string[], hoje: string): number {
  const dias = new Set(concluidos);
  let dia = hoje;
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (dias.has(dia)) n++;
    dia = diaAnterior(dia);
  }
  return n;
}

export function diaMenos(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number);
  return dataLocal(new Date(a, m - 1, d - dias));
}

// ---------- Sequência (dias seguidos) ----------

/** Metas da sequência, em dias seguidos. */
export const METAS_SEQUENCIA = [3, 7, 14, 30, 60, 100, 180, 365];

/** A maior sequência de dias seguidos de toda a história. */
export function recorde(concluidos: string[]): number {
  const dias = [...new Set(concluidos)].sort();
  let melhor = 0;
  let atual = 0;
  let anterior = '';
  for (const dia of dias) {
    atual = anterior && diaMenos(dia, 1) === anterior ? atual + 1 : 1;
    melhor = Math.max(melhor, atual);
    anterior = dia;
  }
  return melhor;
}

/** A próxima meta acima da sequência atual (ou null, se já passou de todas). */
export function proximaMeta(seq: number): number | null {
  return METAS_SEQUENCIA.find((m) => m > seq) ?? null;
}

/** A meta que acabou de ser alcançada (a sequência é exatamente uma meta), ou null. */
export function metaAlcancada(seq: number): number | null {
  return METAS_SEQUENCIA.includes(seq) ? seq : null;
}

/** Os últimos n dias (do mais antigo até hoje), dizendo se teve treino em cada um. */
export function ultimosDias(concluidos: string[], hoje: string, n: number): { dia: string; treinou: boolean }[] {
  const dias = new Set(concluidos);
  return Array.from({ length: n }, (_, i) => {
    const dia = diaMenos(hoje, n - 1 - i);
    return { dia, treinou: dias.has(dia) };
  });
}
