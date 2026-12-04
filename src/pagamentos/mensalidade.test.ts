import { describe, expect, it } from 'vitest';
import { mesDe, nomeMes, pagamentoDoMes, situacao, somarMeses, vencimento, type Pagamento } from './mensalidade';

describe('mensalidade', () => {
  it('formata e soma meses, virando o ano', () => {
    expect(mesDe(new Date(2026, 11, 4))).toBe('2026-12');
    expect(somarMeses('2026-12', 1)).toBe('2027-01');
    expect(somarMeses('2026-01', -1)).toBe('2025-12');
    expect(nomeMes('2026-03')).toBe('março de 2026');
  });

  it('vencimento no dia 31 cai no último dia de meses curtos', () => {
    expect(vencimento('2027-02', 31).getDate()).toBe(28);
    expect(vencimento('2028-02', 30).getDate()).toBe(29);
    expect(vencimento('2026-12', 10).getDate()).toBe(10);
  });

  it('calcula a situação do mês', () => {
    const hoje = new Date(2026, 11, 10, 15, 30);
    expect(situacao(10, true, '2026-12', hoje)).toBe('pago');
    expect(situacao(null, false, '2026-12', hoje)).toBe('sem-dia');
    expect(situacao(15, false, '2026-12', hoje)).toBe('a-vencer');
    expect(situacao(10, false, '2026-12', hoje)).toBe('vence-hoje');
    expect(situacao(5, false, '2026-12', hoje)).toBe('atrasado');
    expect(situacao(5, false, '2026-11', hoje)).toBe('atrasado');
    expect(situacao(5, false, '2027-01', hoje)).toBe('a-vencer');
  });

  it('acha o pagamento do aluno no mês', () => {
    const p: Pagamento[] = [
      { id: '1', professorId: 'p', alunoEmail: 'a@x.com', mes: '2026-11', pagoEm: 0 },
      { id: '2', professorId: 'p', alunoEmail: 'b@x.com', mes: '2026-12', pagoEm: 0 },
    ];
    expect(pagamentoDoMes(p, 'a@x.com', '2026-11')?.id).toBe('1');
    expect(pagamentoDoMes(p, 'a@x.com', '2026-12')).toBeUndefined();
  });
});
