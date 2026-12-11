import { describe, expect, it } from 'vitest';
import { cadastrosPorMes, engajamento, haQuanto, mesesAte, montarPainel, receitaPorMes, valorMensal, variacao, type Cobranca, type ContaAdmin } from './metricas';

const DIA = 86_400_000;
const agora = new Date(2026, 11, 15, 12).getTime(); // 15/12/2026
const conta = (id: string, extra: Partial<ContaAdmin> = {}): ContaAdmin => ({
  id,
  tipo: 'aluno',
  nome: id,
  email: `${id}@x.com`,
  professorId: null,
  criadoEm: agora - 60 * DIA,
  ultimoAcesso: null,
  praticas7d: 0,
  diasTreino7d: 0,
  ultimaAtividade: null,
  diasTreino30d: 0,
  sequencia: 0,
  notificacoes: false,
  aparelhos: 0,
  ...extra,
});

describe('painel do administrador', () => {
  const ana = conta('ana', { tipo: 'professor' });
  const novo = conta('novo', { tipo: 'professor', criadoEm: agora - 2 * DIA });
  const vazio = conta('vazio', { tipo: 'professor' });
  const bia = conta('bia', { professorId: 'ana', praticas7d: 3 });
  const caio = conta('caio', { professorId: 'ana', diasTreino7d: 2 });
  const duda = conta('duda', { professorId: 'ana' });
  const solo = conta('solo', { praticas7d: 1 });
  const contas = [ana, novo, vazio, bia, caio, duda, solo];

  it('valor mensal: R$ 9,90 por aluno do professor; aluno de turma não paga', () => {
    expect(valorMensal(ana, 3)).toBe(29.7);
    expect(valorMensal(bia, 0)).toBe(0);
    expect(valorMensal(solo, 0)).toBe(9.9);
  });

  it('situação e totais do mês', () => {
    const cobrancas: Cobranca[] = [{ id: 'c1', contaId: 'ana', mes: '2026-12', valor: 29.7, pagoEm: agora }];
    const { professores, independentes, resumo } = montarPainel(contas, new Map([['ana', 2]]), cobrancas, '2026-12', agora);
    const por = Object.fromEntries([...professores, ...independentes].map((l) => [l.conta.id, l]));
    expect(por.ana.situacao).toBe('pago');
    expect(por.ana.alunos).toHaveLength(3);
    expect(por.ana.convites).toBe(2);
    expect(por.ana.praticas7d).toBe(3);
    expect(por.ana.ativos7d).toBe(2);
    expect(por.novo.situacao).toBe('em-teste');
    expect(por.vazio.situacao).toBe('sem-alunos');
    expect(por.solo.situacao).toBe('pendente');
    expect(resumo).toMatchObject({ professores: 3, alunosEmTurmas: 3, independentes: 1, emTeste: 1, recebido: 29.7, pendente: 9.9, previsto: 39.6, novos30d: 1, ativos7d: 3 });
  });

  it('mês passado: conta criada depois não aparece; teste acaba conforme o mês', () => {
    const recente = conta('recente', { criadoEm: new Date(2026, 10, 28).getTime() }); // 28/11
    const { independentes: out } = montarPainel([recente], new Map(), [], '2026-10', agora);
    expect(out).toHaveLength(0);
    const { independentes: nov } = montarPainel([recente], new Map(), [], '2026-11', agora);
    expect(nov[0].situacao).toBe('em-teste'); // no fim de novembro ainda estava no teste
    const { independentes: dez } = montarPainel([recente], new Map(), [], '2026-12', agora);
    expect(dez[0].situacao).toBe('pendente');
  });

  it('há quanto tempo', () => {
    expect(haQuanto(null, agora)).toBe('nunca');
    expect(haQuanto(agora - 3600_000, agora)).toBe('hoje');
    expect(haQuanto(agora - DIA, agora)).toBe('ontem');
    expect(haQuanto(agora - 5 * DIA, agora)).toBe('há 5 dias');
    expect(haQuanto(agora - 65 * DIA, agora)).toBe('há 2 meses');
  });
});

describe('tendências e engajamento', () => {
  it('lista meses e calcula variação', () => {
    expect(mesesAte('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(variacao(120, 100)).toBe(20);
    expect(variacao(50, 100)).toBe(-50);
    expect(variacao(10, 0)).toBeNull();
  });

  it('soma receita e cadastros por mês', () => {
    const cobrancas: Cobranca[] = [
      { id: '1', contaId: 'a', mes: '2026-11', valor: 9.9, pagoEm: agora },
      { id: '2', contaId: 'b', mes: '2026-11', valor: 19.8, pagoEm: agora },
      { id: '3', contaId: 'a', mes: '2026-12', valor: 9.9, pagoEm: agora },
    ];
    expect(receitaPorMes(cobrancas, '2026-12', 3)).toEqual([
      { mes: '2026-10', valor: 0 },
      { mes: '2026-11', valor: 29.7 },
      { mes: '2026-12', valor: 9.9 },
    ]);
    const contas = [
      conta('p', { tipo: 'professor', criadoEm: new Date(2026, 11, 2).getTime() }),
      conta('a', { criadoEm: new Date(2026, 11, 3).getTime() }),
      conta('b', { criadoEm: new Date(2026, 10, 30).getTime() }),
    ];
    expect(cadastrosPorMes(contas, '2026-12', 2)).toEqual([
      { mes: '2026-11', professores: 0, alunos: 1 },
      { mes: '2026-12', professores: 1, alunos: 1 },
    ]);
  });

  it('acha quem está sumido, testes acabando e os mais dedicados', () => {
    const sumido = conta('sumido', { tipo: 'professor', ultimaAtividade: agora - 20 * DIA });
    const alunoSumido = conta('al1', { professorId: 'sumido', ultimaAtividade: agora - 30 * DIA, sequencia: 0 });
    const ativo = conta('ativo', { tipo: 'professor', ultimaAtividade: agora - 20 * DIA });
    const alunoAtivo = conta('al2', { professorId: 'ativo', ultimaAtividade: agora - DIA, sequencia: 5, diasTreino30d: 9, aparelhos: 1, notificacoes: true });
    const testando = conta('testando', { criadoEm: agora - 5 * DIA, ultimaAtividade: agora - 2 * 3600_000 });
    const solo = conta('solo', { ultimaAtividade: agora - 40 * DIA, sequencia: 2 });
    const contas = [sumido, alunoSumido, ativo, alunoAtivo, testando, solo];
    const { professores, independentes } = montarPainel(contas, new Map(), [], '2026-12', agora);
    const e = engajamento(contas, [...professores, ...independentes], agora);
    expect(e.emRisco.map((l) => l.conta.id)).toEqual(['solo', 'sumido']);
    expect(e.testesAcabando.map((l) => l.conta.id)).toEqual(['testando']);
    expect(e.maisDedicados.map((c) => c.id)).toEqual(['al2', 'solo']);
    expect(e.acessaramHoje).toBe(1);
    expect(e.acessaram7d).toBe(2);
    expect(e.acessaram30d).toBe(4);
    expect([e.comApp, e.comNotificacao, e.treinaram30d]).toEqual([1, 1, 1]);
  });
});
