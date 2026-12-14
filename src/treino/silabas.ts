// Sílabas com rolha: linhas de sílabas com encontros consonantais (PRA, TRU, GRI…), sorteadas a cada vez,
// faladas no ritmo de um clique. Cada linha é feita duas vezes: com a rolha e sem a rolha.

export const GRUPOS = ['PR', 'BR', 'TR', 'DR', 'CR', 'GR', 'FR'] as const;
export const VOGAIS = ['A', 'E', 'I', 'O', 'U'] as const;

type Sorteio = () => number;

function embaralhar<T>(lista: readonly T[], sorte: Sorteio): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Uma linha com os 7 encontros, cada um uma vez, e vogais sorteadas sem repetir a da sílaba anterior. */
export function gerarLinha(sorte: Sorteio = Math.random): string[] {
  let anterior = '';
  return embaralhar(GRUPOS, sorte).map((g) => {
    const opcoes = VOGAIS.filter((v) => v !== anterior);
    anterior = opcoes[Math.floor(sorte() * opcoes.length)];
    return g + anterior;
  });
}

/** Várias linhas; uma linha nunca começa pela mesma sílaba da anterior. */
export function gerarSequencia(linhas: number, sorte: Sorteio = Math.random): string[][] {
  const r: string[][] = [];
  while (r.length < linhas) {
    const l = gerarLinha(sorte);
    if (r.length && r[r.length - 1][0] === l[0]) continue;
    r.push(l);
  }
  return r;
}

/** O que acontece em cada clique. */
export type Batida =
  | { tipo: 'preparar'; linha: number; rolha: boolean; falta: number }
  | { tipo: 'falar'; linha: number; coluna: number; rolha: boolean };

/**
 * A sequência de cliques: preparo (colocar ou tirar a rolha), a linha com rolha, preparo, a mesma linha sem rolha,
 * e assim por diante. `preparo` é quantos cliques de espera antes de cada vez.
 */
export function roteiro(sequencia: string[][], preparo = 4): Batida[] {
  const r: Batida[] = [];
  sequencia.forEach((silabas, linha) => {
    for (const rolha of [true, false]) {
      for (let k = preparo; k >= 1; k--) r.push({ tipo: 'preparar', linha, rolha, falta: k });
      silabas.forEach((_, coluna) => r.push({ tipo: 'falar', linha, coluna, rolha }));
    }
  });
  return r;
}

export const segundosDoRoteiro = (batidas: number, bpm: number) => Math.round((batidas * 60) / bpm);
