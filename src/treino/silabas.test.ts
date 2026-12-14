import { describe, expect, it } from 'vitest';
import { GRUPOS, gerarLinha, gerarSequencia, roteiro, segundosDoRoteiro } from './silabas';

/** Sorteio previsível para os testes. */
function semente(n: number) {
  return () => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return n / 2147483648;
  };
}

describe('sílabas com rolha', () => {
  it('cada linha usa os 7 encontros uma vez e não repete vogal seguida', () => {
    for (let s = 1; s < 200; s++) {
      const linha = gerarLinha(semente(s));
      expect(linha).toHaveLength(7);
      expect(new Set(linha.map((x) => x.slice(0, 2)))).toEqual(new Set(GRUPOS));
      for (let i = 1; i < linha.length; i++) expect(linha[i].slice(2)).not.toBe(linha[i - 1].slice(2));
    }
  });

  it('sorteia linhas diferentes a cada vez', () => {
    const a = gerarSequencia(4, semente(1)).flat().join();
    const b = gerarSequencia(4, semente(2)).flat().join();
    expect(a).not.toBe(b);
  });

  it('linhas seguidas não começam pela mesma sílaba', () => {
    for (let s = 1; s < 100; s++) {
      const seq = gerarSequencia(6, semente(s));
      for (let i = 1; i < seq.length; i++) expect(seq[i][0]).not.toBe(seq[i - 1][0]);
    }
  });

  it('roteiro: cada linha com rolha e depois sem, com preparo antes', () => {
    const seq = [
      ['PRA', 'TRU'],
      ['BRE', 'GRI'],
    ];
    const r = roteiro(seq, 2);
    expect(r).toHaveLength(2 * 2 * (2 + 2));
    expect(r.slice(0, 4)).toEqual([
      { tipo: 'preparar', linha: 0, rolha: true, falta: 2 },
      { tipo: 'preparar', linha: 0, rolha: true, falta: 1 },
      { tipo: 'falar', linha: 0, coluna: 0, rolha: true },
      { tipo: 'falar', linha: 0, coluna: 1, rolha: true },
    ]);
    expect(r[4]).toEqual({ tipo: 'preparar', linha: 0, rolha: false, falta: 2 });
    expect(r[8]).toEqual({ tipo: 'preparar', linha: 1, rolha: true, falta: 2 });
    expect(segundosDoRoteiro(88, 80)).toBe(66);
  });
});
