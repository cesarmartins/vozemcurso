// Painel do exercício "Sílabas com rolha": uma tabela de sílabas sorteada a cada vez, uma bolinha
// marcando a sílaba da vez e um clique de metrônomo; cada linha é feita com a rolha e depois sem.

import { audio } from '../audio/contexto';
import { gerarSequencia, roteiro, segundosDoRoteiro, type Batida } from '../treino/silabas';

function criar<T extends keyof HTMLElementTagNameMap>(tag: T, classe?: string, texto?: string): HTMLElementTagNameMap[T] {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto) no.textContent = texto;
  return no;
}

const PREPARO = 4;
const BPM_MIN = 50;
const BPM_MAX = 140;

export interface PainelSilabas {
  el: HTMLElement;
  parar(): void;
}

export function painelSilabas(cfg: { linhas: number; bpm: number }): PainelSilabas {
  let sequencia = gerarSequencia(cfg.linhas);
  let batidas: Batida[] = roteiro(sequencia, PREPARO);
  let bpm = cfg.bpm;
  let atual = -1; // índice da batida na tela (-1: ainda não começou)
  let rodando = false;
  let t0 = 0; // hora (no relógio do áudio) da batida `base`
  let base = 0;
  let proxima = 0; // próxima batida a agendar o clique
  let agendador = 0;
  let quadro = 0;
  let wake: WakeLockSentinel | null = null;

  const el = criar('div', 'silabas');
  const estado = criar('div', 'silabas-estado');
  estado.setAttribute('aria-live', 'polite');
  const tabela = criar('table', 'silabas-tabela');
  tabela.setAttribute('aria-label', 'Sílabas para falar no ritmo do clique');
  const corpo = criar('tbody');
  tabela.append(corpo);

  const controles = criar('div', 'silabas-controles');
  const iniciar = criar('button', 'btn primary', 'Iniciar');
  iniciar.type = 'button';
  const ritmo = criar('div', 'silabas-bpm');
  const menos = criar('button', 'btn ghost', '−');
  menos.type = 'button';
  menos.setAttribute('aria-label', 'Mais devagar');
  const valor = criar('span');
  const mais = criar('button', 'btn ghost', '+');
  mais.type = 'button';
  mais.setAttribute('aria-label', 'Mais rápido');
  ritmo.append(menos, valor, mais);
  const nova = criar('button', 'btn ghost', 'Nova sequência');
  nova.type = 'button';
  controles.append(iniciar, ritmo, nova);
  el.append(estado, tabela, controles);

  const intervalo = () => 60 / bpm;

  function montarTabela() {
    corpo.replaceChildren();
    sequencia.forEach((linha, i) => {
      const tr = criar('tr');
      const rotulo = criar('th', undefined, String(i + 1));
      rotulo.scope = 'row';
      const marcas = criar('span', 'silabas-marcas');
      marcas.append(criar('i', undefined), criar('i', undefined));
      marcas.title = 'Com rolha / sem rolha';
      rotulo.append(marcas);
      tr.append(rotulo);
      for (const s of linha) tr.append(criar('td', undefined, s));
      corpo.append(tr);
    });
  }

  function pintar() {
    const b = atual >= 0 && atual < batidas.length ? batidas[atual] : undefined;
    const fim = atual >= batidas.length;
    Array.from(corpo.rows).forEach((tr, i) => {
      const feitas = batidas.filter((x, k) => x.linha === i && x.tipo === 'falar' && k <= atual);
      const comFeita = fim || feitas.filter((x) => x.rolha).length === sequencia[i].length;
      const semFeita = fim || feitas.filter((x) => !x.rolha).length === sequencia[i].length;
      const marcas = tr.querySelectorAll('.silabas-marcas i');
      const com = marcas[0];
      const sem = marcas[1];
      com.classList.toggle('ok', comFeita);
      sem.classList.toggle('ok', semFeita);
      tr.classList.toggle('feita', comFeita && semFeita);
      tr.classList.toggle('vez', !!b && b.linha === i);
      Array.from(tr.cells).slice(1).forEach((td, c) => td.classList.toggle('atual', !!b && b.tipo === 'falar' && b.linha === i && b.coluna === c));
    });

    estado.className = 'silabas-estado';
    if (fim) {
      estado.classList.add('fim');
      estado.textContent = 'Pronto! Todas as linhas com e sem rolha.';
    } else if (!b) {
      estado.textContent = `Fale uma sílaba a cada clique. Cada linha vai duas vezes: com rolha e sem rolha. Cerca de ${Math.ceil(segundosDoRoteiro(batidas.length, bpm) / 10) * 10} s.`;
    } else if (b.tipo === 'preparar') {
      estado.classList.add('preparo');
      estado.textContent = `${b.rolha ? 'Coloque a rolha' : 'Tire a rolha'} · linha ${b.linha + 1} em ${b.falta}…`;
    } else {
      estado.classList.add(b.rolha ? 'com' : 'sem');
      estado.textContent = `${b.rolha ? 'Com rolha' : 'Sem rolha'} · linha ${b.linha + 1}`;
    }
    valor.textContent = `${bpm} bpm`;
    menos.disabled = bpm <= BPM_MIN;
    mais.disabled = bpm >= BPM_MAX;
    iniciar.textContent = rodando ? 'Pausar' : fim ? 'De novo' : atual >= 0 ? 'Continuar' : 'Iniciar';
  }

  function clique(quando: number, b: Batida) {
    const ctx = audio();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = b.tipo === 'preparar' ? 660 : b.coluna === 0 ? 1560 : 1040;
    g.gain.setValueAtTime(0.0001, quando);
    g.gain.exponentialRampToValueAtTime(b.tipo === 'preparar' ? 0.25 : 0.45, quando + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.06);
    osc.connect(g).connect(ctx.destination);
    osc.start(quando);
    osc.stop(quando + 0.07);
  }

  function agendar() {
    const ctx = audio();
    while (proxima < batidas.length) {
      const quando = t0 + (proxima - base) * intervalo();
      if (quando > ctx.currentTime + 0.12) break;
      clique(quando, batidas[proxima]);
      proxima++;
    }
  }

  function tique() {
    if (!rodando) return;
    const ctx = audio();
    const i = base + Math.floor((ctx.currentTime - t0) / intervalo());
    if (i >= batidas.length) {
      atual = batidas.length;
      parar();
      return;
    }
    if (i >= base && i !== atual) {
      atual = i;
      pintar();
    }
    quadro = requestAnimationFrame(tique);
  }

  async function comecar() {
    const ctx = audio();
    if (atual >= batidas.length) atual = -1;
    base = atual + 1;
    proxima = base;
    t0 = ctx.currentTime + 0.2;
    rodando = true;
    agendar();
    agendador = window.setInterval(agendar, 25);
    quadro = requestAnimationFrame(tique);
    pintar();
    try {
      wake = (await navigator.wakeLock?.request('screen')) ?? null;
    } catch {
      wake = null;
    }
  }

  function parar() {
    rodando = false;
    clearInterval(agendador);
    cancelAnimationFrame(quadro);
    void wake?.release().catch(() => {});
    wake = null;
    pintar();
  }

  function mudarBpm(d: number) {
    const estava = rodando;
    if (estava) parar();
    bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, bpm + d));
    if (estava) void comecar();
    else pintar();
  }

  iniciar.addEventListener('click', () => (rodando ? parar() : void comecar()));
  menos.addEventListener('click', () => mudarBpm(-10));
  mais.addEventListener('click', () => mudarBpm(10));
  nova.addEventListener('click', () => {
    parar();
    sequencia = gerarSequencia(cfg.linhas);
    batidas = roteiro(sequencia, PREPARO);
    atual = -1;
    montarTabela();
    pintar();
  });

  montarTabela();
  pintar();
  return { el, parar };
}
