// Sequência de treino dos alunos da turma, para o professor acompanhar (lê "treinos_concluidos",
// que o banco já libera para o professor dos alunos).

import { supabase } from '../supabase';
import { dataLocal, diaMenos, naSemana, recorde, sequencia } from './rotina';

export interface TreinoDoAluno {
  sequencia: number;
  recorde: number;
  naSemana: number;
  /** Último dia com treino concluído ("2026-12-10"), ou null. */
  ultimo: string | null;
}

/** Mapa aluno_id → resumo do treino. Sem internet ou sem dados, devolve um mapa vazio. */
export async function treinosDaTurma(alunoIds: string[]): Promise<Map<string, TreinoDoAluno>> {
  const mapa = new Map<string, TreinoDoAluno>();
  if (!alunoIds.length) return mapa;
  const hoje = dataLocal(new Date());
  const { data, error } = await supabase.from('treinos_concluidos').select('aluno_id, dia').in('aluno_id', alunoIds).gte('dia', diaMenos(hoje, 400));
  if (error || !data) return mapa;
  const porAluno = new Map<string, string[]>();
  for (const l of data as { aluno_id: string; dia: string }[]) {
    const dias = porAluno.get(l.aluno_id) ?? [];
    dias.push(l.dia);
    porAluno.set(l.aluno_id, dias);
  }
  for (const [id, dias] of porAluno) {
    mapa.set(id, { sequencia: sequencia(dias, hoje), recorde: recorde(dias), naSemana: naSemana(dias, hoje), ultimo: [...dias].sort().pop() ?? null });
  }
  return mapa;
}
