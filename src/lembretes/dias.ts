// Texto curto dos dias da semana escolhidos para o lembrete.

const CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "todos os dias", "seg a sex", "sáb e dom", "seg, qua e sex" */
export function descreverDias(dias: readonly number[]): string {
  const d = [...new Set(dias)].sort((a, b) => a - b);
  if (d.length === 7) return 'todos os dias';
  if (d.join() === '1,2,3,4,5') return 'seg a sex';
  if (d.join() === '0,6') return 'sáb e dom';
  // Sequência seguida de 3 ou mais dias (sem passar do sábado para o domingo): "ter a sex"
  if (d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)) return `${CURTOS[d[0]]} a ${CURTOS[d[d.length - 1]]}`;
  const nomes = d.map((x) => CURTOS[x]);
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}
