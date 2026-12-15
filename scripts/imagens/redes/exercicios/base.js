// Base dos vídeos de exercício: utilidades de animação, a figura de perfil, o rosto de frente,
// anotações, partículas, ondas, a tela final e o som sintetizado (Web Audio offline).
// Cada vídeo define window.quadro(t), V.conteudo (fim do conteúdo, antes da tela final) e V.montarSom.
// ?app=1: versão para os alunos dentro do app, sem a tela final de divulgação. ?t=12: um instante parado.
/* eslint-disable */
const V = (window.V = {});
const busca = new URLSearchParams(location.search);
V.APP = busca.has('app');
V.$ = (id) => document.getElementById(id);
V.lim = (x) => Math.max(0, Math.min(1, x));
V.suave = (x) => { x = V.lim(x); return x * x * (3 - 2 * x); };
V.entre = (t, a, b) => V.suave((t - a) / (b - a));
V.cena = (t, a, b) => Math.min(V.entre(t, a, a + 0.4), 1 - V.entre(t, b - 0.4, b));
V.mix = (a, b, k) => a + (b - a) * k;
V.sorte = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const NS = 'http://www.w3.org/2000/svg';
V.novo = (tag, pai, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); pai.appendChild(e); return e; };
V.html = (s) => { const d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstElementChild; };

// ---------- Figura de perfil (corpo inteiro: viewBox 0 0 400 1000) ----------
V.INTEIRO = { x: 60, y: 330, s: 1.5 };
V.MEIO = { x: -92, y: 400, s: 2.2 };
V.tela = (q, x, y) => [q.x + q.s * x, q.y + q.s * y];
const PELE = '#E8B48F', PELE2 = '#D9A07C', LABIO = '#C9666A', ESCURO = '#3A1D25';

V.figura = function () {
  const svg = V.html(`<svg class="figura" viewBox="0 0 400 1000" width="400" height="1000">
  <path d="M198 585 L214 760 L202 940" stroke="#1F3B4D" stroke-width="66" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <rect x="168" y="936" width="104" height="40" rx="18" fill="#22303A"/>
  <rect x="182" y="190" width="38" height="80" fill="${PELE2}"/>
  <path class="f-tronco" fill="#2BB3A6"/>
  <path d="M166 578 L240 578 L242 606 L164 606 Z" fill="#1F3B4D"/>
  <g class="f-braco-baixo">
    <path d="M204 292 L208 430 L218 545" stroke="${PELE}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M204 292 L207 380" stroke="#26A196" stroke-width="48" stroke-linecap="round" fill="none"/>
    <circle cx="219" cy="556" r="23" fill="${PELE}"/>
  </g>
  <g class="f-braco-garrafa" display="none">
    <path d="M204 292 L214 412 L284 470" stroke="${PELE}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M204 292 L209 372" stroke="#26A196" stroke-width="48" stroke-linecap="round" fill="none"/>
  </g>
  <g class="f-braco-livre" display="none">
    <path class="f-bl-braco" stroke="${PELE}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path class="f-bl-manga" stroke="#26A196" stroke-width="48" stroke-linecap="round" fill="none"/>
    <circle class="f-bl-mao" r="23" fill="${PELE}"/>
  </g>
  <g class="f-cabeca">
  <path fill="${PELE}" d="M205 62 C245 60 268 88 266 118 L270 132 C284 146 284 152 270 156 C268 164 270 170 268 176 C266 186 268 190 262 196 C258 210 246 216 230 214 C214 212 205 208 196 200 C168 196 142 172 140 136 C138 92 165 62 205 62 Z"/>
  <path fill="#3A2A22" d="M140 140 C135 84 172 54 214 56 C248 58 268 80 268 106 C250 98 226 94 206 100 C196 118 186 150 182 178 C164 174 146 162 140 140 Z"/>
  <ellipse cx="198" cy="148" rx="10" ry="16" fill="${PELE2}"/>
  <circle cx="240" cy="124" r="5" fill="#1B2A33"/>
  <path class="f-olho-fechado" d="M234 125 Q240 129 246 125" stroke="#1B2A33" stroke-width="3.5" stroke-linecap="round" fill="none" display="none"/>
  <path d="M232 110 Q242 106 252 110" stroke="#3A2A22" stroke-width="4" stroke-linecap="round" fill="none"/>
  <g class="f-boca" data-tipo="fechada"><path d="M256 181 Q262 183 268 181" stroke="#9C4F4F" stroke-width="3.5" stroke-linecap="round" fill="none"/></g>
  <g class="f-boca" data-tipo="sss" display="none"><path d="M255 178 Q263 176 269 178 Q263 186 255 184 Z" fill="${ESCURO}"/></g>
  <g class="f-boca" data-tipo="u" display="none"><ellipse cx="270" cy="181" rx="6" ry="8" fill="${LABIO}"/><ellipse cx="273" cy="181" rx="2.5" ry="3.5" fill="${ESCURO}"/></g>
  <g class="f-boca" data-tipo="canudo" display="none">
    <path d="M271 180 L352 168" stroke="#7D8B96" stroke-width="10" stroke-linecap="round"/>
    <path d="M271 180 L352 168" stroke="#EEF4F7" stroke-width="7" stroke-linecap="round"/>
    <path d="M285 178 L293 177 M305 175 L313 174 M325 172 L333 171" stroke="#33C2B4" stroke-width="7"/>
    <ellipse cx="270" cy="181" rx="6" ry="9" fill="${LABIO}"/>
  </g>
  <g class="f-boca" data-tipo="tubo" display="none"><ellipse cx="270" cy="181" rx="6" ry="9" fill="${LABIO}"/></g>
  <g class="f-boca" data-tipo="brrr" display="none"><g class="f-labios"><ellipse cx="270" cy="176" rx="7" ry="5" fill="${LABIO}"/><ellipse cx="270" cy="186" rx="7" ry="5" fill="${LABIO}"/></g></g>
  <g class="f-boca" data-tipo="bocejo" display="none"><path d="M252 176 Q266 172 270 178 L268 206 Q258 212 250 204 Z" fill="${ESCURO}"/><path d="M252 202 Q259 196 267 202 L266 206 Q258 211 251 204 Z" fill="#E06A78"/></g>
  </g>
  <g class="f-garrafa" display="none">
    <path d="M304 330 L332 330 L332 372 C352 380 354 396 354 410 L354 572 Q354 586 340 586 L296 586 Q282 586 282 572 L282 410 C282 396 284 380 304 372 Z" fill="#9FD9E8" fill-opacity=".16" stroke="#BFE6F0" stroke-width="3"/>
    <path class="f-agua" d="M284 410 L352 410 L352 572 Q352 584 340 584 L296 584 Q284 584 284 572 Z" fill="#33A3C2" fill-opacity=".45"/>
    <path d="M272 181 C318 186 320 250 318 330 L318 448" stroke="#CFE8F0" stroke-width="8" stroke-linecap="round" fill="none" stroke-opacity=".9"/>
    <g class="f-bolhas"></g>
  </g>
  <circle class="f-mao-garrafa" cx="290" cy="474" r="23" fill="${PELE}" display="none"/>
  <line class="f-prumo" x1="196" y1="146" x2="200" y2="958" stroke="#4FD3C6" stroke-width="2.5" stroke-dasharray="7 9" opacity="0"/>
</svg>`);
  document.body.appendChild(svg);
  const q = (s) => svg.querySelector(s);
  const bolhas = Array.from({ length: 16 }, () => V.novo('circle', q('.f-bolhas'), { fill: '#E8F8FC', 'fill-opacity': '.8' }));
  return {
    el: svg,
    enquadrar(k) { svg.style.transform = `translate(${k.x}px,${k.y}px) scale(${k.s})`; },
    tronco(e) {
      q('.f-tronco').setAttribute('d', `M175 255 C160 265 ${155 - 8 * e} 330 ${158 - 12 * e} 400 C${160 - 6 * e} 470 170 520 168 590 L238 590 ` +
        `C${245 + 22 * e} 560 ${244 + 38 * e} 500 ${242 + 34 * e} 460 C${240 + 26 * e} 420 ${252 + 18 * e} 400 ${252 + 12 * e} 350 ` +
        `C${252 + 5 * e} 300 245 265 228 255 Z`);
    },
    boca(tipo) { svg.querySelectorAll('.f-boca').forEach((g) => g.setAttribute('display', g.dataset.tipo === tipo ? 'inline' : 'none')); },
    olhosFechados(s) { q('.f-olho-fechado').setAttribute('display', s ? 'inline' : 'none'); },
    garrafa(s) {
      q('.f-garrafa').setAttribute('display', s ? 'inline' : 'none');
      q('.f-mao-garrafa').setAttribute('display', s ? 'inline' : 'none');
      q('.f-braco-garrafa').setAttribute('display', s ? 'inline' : 'none');
      q('.f-braco-baixo').setAttribute('display', s ? 'none' : 'inline');
    },
    /** Bolhas saindo da ponta do tubo (forca 0–1). */
    bolhas(t, forca) {
      bolhas.forEach((c, i) => {
        const u = (t * 2.2 + i / bolhas.length) % 1;
        c.setAttribute('cx', 318 + (V.sorte(i) - 0.5) * 22 * u + Math.sin(t * 9 + i) * 2);
        c.setAttribute('cy', 446 - u * 34);
        c.setAttribute('r', 2.5 + 3 * V.sorte(i + 7));
        c.setAttribute('opacity', forca * (u < 0.92 ? 1 : 0));
      });
    },
    labiosVibrando(t, forca) { q('.f-labios').setAttribute('transform', `translate(${Math.sin(t * 2 * Math.PI * 9) * 1.4 * forca} 0)`); },
    prumo(o) { q('.f-prumo').setAttribute('opacity', o); },
    /** Braço em outra posição: cotovelo e mão em coordenadas da figura. Sem argumentos, volta ao braço caído. */
    braco(cotovelo, mao) {
      const livre = !!cotovelo;
      q('.f-braco-livre').setAttribute('display', livre ? 'inline' : 'none');
      q('.f-braco-baixo').setAttribute('display', livre ? 'none' : 'inline');
      if (!livre) return;
      const meio = [204 + (cotovelo[0] - 204) * 0.62, 292 + (cotovelo[1] - 292) * 0.62];
      q('.f-bl-braco').setAttribute('d', `M204 292 L${cotovelo[0]} ${cotovelo[1]} L${mao[0]} ${mao[1]}`);
      q('.f-bl-manga').setAttribute('d', `M204 292 L${meio[0]} ${meio[1]}`);
      q('.f-bl-mao').setAttribute('cx', mao[0]); q('.f-bl-mao').setAttribute('cy', mao[1]);
    },
    /** Inclina a cabeça (graus; positivo = queixo para baixo), girando no pescoço. */
    cabeca(graus) { q('.f-cabeca').setAttribute('transform', `rotate(${graus} 205 205)`); },
  };
};

// ---------- Rosto de frente (viewBox 0 0 400 480) ----------
V.rosto = function (opts = {}) {
  const svg = V.html(`<svg viewBox="0 0 400 480" width="${opts.largura ?? 400}" height="${(opts.largura ?? 400) * 1.2}" style="${opts.estilo ?? ''}">
  <ellipse cx="200" cy="200" rx="156" ry="160" fill="#3A2A22"/>
  <ellipse cx="58" cy="262" rx="20" ry="34" fill="${PELE2}"/><ellipse cx="342" cy="262" rx="20" ry="34" fill="${PELE2}"/>
  <ellipse cx="200" cy="262" rx="140" ry="178" fill="${PELE}"/>
  <g class="r-inflada" display="none" fill="${PELE}"><ellipse cx="84" cy="334" rx="52" ry="62"/><ellipse cx="316" cy="334" rx="52" ry="62"/><ellipse cx="200" cy="330" rx="118" ry="80"/>
    <ellipse cx="92" cy="330" rx="34" ry="24" fill="#F09A80" fill-opacity=".6"/><ellipse cx="308" cy="330" rx="34" ry="24" fill="#F09A80" fill-opacity=".6"/></g>
  <path d="M60 210 C60 110 120 72 200 72 C280 72 340 110 340 210 C320 150 270 128 200 132 C130 128 80 150 60 210 Z" fill="#3A2A22"/>
  <ellipse class="r-bochecha" cx="118" cy="318" rx="30" ry="18" fill="#F09A80" fill-opacity=".45"/><ellipse class="r-bochecha" cx="282" cy="318" rx="30" ry="18" fill="#F09A80" fill-opacity=".45"/>
  <g class="r-olhos"><ellipse cx="148" cy="236" rx="11" ry="12" fill="#1B2A33"/><ellipse cx="252" cy="236" rx="11" ry="12" fill="#1B2A33"/></g>
  <g class="r-olhos-fechados" display="none"><path d="M136 238 Q148 246 160 238 M240 238 Q252 246 264 238" stroke="#1B2A33" stroke-width="5" stroke-linecap="round" fill="none"/></g>
  <path d="M124 206 Q148 196 170 204 M230 204 Q252 196 276 206" stroke="#3A2A22" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M200 240 C196 266 186 286 184 300 Q200 310 216 300 C214 286 204 266 200 240" fill="${PELE2}"/>
  <g class="r-boca" data-tipo="fechada"><path d="M168 358 Q200 370 232 358" stroke="#9C4F4F" stroke-width="7" stroke-linecap="round" fill="none"/></g>
  <g class="r-boca" data-tipo="sss" display="none"><ellipse cx="200" cy="360" rx="44" ry="16" fill="${LABIO}"/><path d="M164 359 C180 354 220 354 236 359 C220 366 180 366 164 359 Z" fill="${ESCURO}"/><rect x="172" y="355" width="56" height="5" rx="2" fill="#F7F3EA"/><rect x="176" y="361" width="48" height="4" rx="2" fill="#F7F3EA"/></g>
  <g class="r-boca" data-tipo="a" display="none"><ellipse cx="200" cy="366" rx="34" ry="30" fill="${LABIO}"/><ellipse cx="200" cy="366" rx="26" ry="22" fill="${ESCURO}"/><ellipse cx="200" cy="382" rx="17" ry="8" fill="#E06A78"/></g>
  <g class="r-boca" data-tipo="entreaberta" display="none"><ellipse cx="200" cy="364" rx="30" ry="14" fill="${LABIO}"/><ellipse cx="200" cy="365" rx="22" ry="8" fill="${ESCURO}"/></g>
  <g class="r-boca" data-tipo="mmm" display="none"><path d="M164 360 Q200 352 236 360 Q200 372 164 360 Z" fill="${LABIO}"/><path d="M166 360 Q200 364 234 360" stroke="#9C4F4F" stroke-width="4" fill="none"/></g>
  <g class="r-boca" data-tipo="u" display="none"><ellipse cx="200" cy="362" rx="28" ry="26" fill="${LABIO}"/><ellipse cx="200" cy="362" rx="11" ry="10" fill="${ESCURO}"/></g>
  <g class="r-boca" data-tipo="canudo" display="none"><ellipse cx="200" cy="362" rx="27" ry="24" fill="${LABIO}"/>
    <path d="M192 360 L208 360 L268 462 L236 476 Z" fill="#EEF4F7" stroke="#9FB0BC" stroke-width="2"/>
    <path d="M206 384 L218 384 M216 406 L230 404 M228 428 L244 426" stroke="#33C2B4" stroke-width="9" stroke-linecap="butt"/>
    <ellipse cx="252" cy="469" rx="17" ry="10" fill="#C9D6DD" stroke="#9FB0BC" stroke-width="2"/><ellipse cx="252" cy="469" rx="10" ry="5" fill="#5D6D78"/>
    <ellipse cx="200" cy="360" rx="7" ry="5" fill="#C9D6DD"/></g>
  <g class="r-boca" data-tipo="brrr" display="none"><g class="r-labios"><ellipse cx="200" cy="352" rx="40" ry="13" fill="${LABIO}"/><ellipse cx="200" cy="372" rx="38" ry="13" fill="${LABIO}"/><path d="M162 362 Q200 358 238 362" stroke="#9C4F4F" stroke-width="3" fill="none"/></g>
    <g class="r-tremor" stroke="#F6B865" stroke-width="5" stroke-linecap="round" fill="none"><path d="M136 348 l-18 -8 M132 364 l-22 0 M136 380 l-18 8 M264 348 l18 -8 M268 364 l22 0 M264 380 l18 8"/></g></g>
  <g class="r-boca" data-tipo="bocejo" display="none"><ellipse cx="200" cy="378" rx="40" ry="60" fill="${LABIO}"/><ellipse cx="200" cy="378" rx="31" ry="51" fill="${ESCURO}"/><ellipse cx="200" cy="414" rx="24" ry="13" fill="#E06A78"/><path d="M194 330 Q200 352 206 330 Z" fill="#E06A78"/><rect x="180" y="328" width="40" height="7" rx="3" fill="#F7F3EA"/></g>
  <g class="r-dedos" display="none"><path d="M104 300 q-30 30 -60 120" stroke="${PELE2}" stroke-width="26" stroke-linecap="round" fill="none"/><path d="M296 300 q30 30 60 120" stroke="${PELE2}" stroke-width="26" stroke-linecap="round" fill="none"/><circle cx="106" cy="302" r="15" fill="${PELE}"/><circle cx="294" cy="302" r="15" fill="${PELE}"/></g>
</svg>`);
  const q = (s) => svg.querySelector(s);
  return {
    el: svg,
    boca(tipo) { svg.querySelectorAll('.r-boca').forEach((g) => g.setAttribute('display', g.dataset.tipo === tipo ? 'inline' : 'none')); },
    inflada(s) { q('.r-inflada').setAttribute('display', s ? 'inline' : 'none'); },
    dedos(s) { q('.r-dedos').setAttribute('display', s ? 'inline' : 'none'); },
    olhosFechados(s) { q('.r-olhos').setAttribute('display', s ? 'none' : 'inline'); q('.r-olhos-fechados').setAttribute('display', s ? 'inline' : 'none'); },
    vibrar(t, forca) {
      q('.r-labios').setAttribute('transform', `translate(${Math.sin(t * 2 * Math.PI * 9) * 3 * forca} ${Math.cos(t * 2 * Math.PI * 7) * 1.5 * forca})`);
      q('.r-tremor').setAttribute('opacity', forca * (0.5 + 0.5 * Math.sin(t * 40)));
    },
  };
};

// ---------- Overlay, anotações, partículas e ondas ----------
V.ov = V.html('<svg class="ov" viewBox="0 0 1080 1920"></svg>');
document.body.appendChild(V.ov);
V.notas = [];
/** Anotação com linha: aparece em `ini` dentro da janela [a, b]. alvo() devolve o ponto na tela. */
V.nota = function (janela, ini, alvo, ty, texto, detalhe, x = 610) {
  const div = document.createElement('div');
  div.className = 'nota';
  div.style.left = x + 'px';
  div.style.top = ty + 'px';
  div.innerHTML = texto + (detalhe ? `<small>${detalhe}</small>` : '');
  document.body.appendChild(div);
  const g = V.novo('g', V.ov);
  const l = V.novo('line', g, { stroke: '#4FD3C6', 'stroke-width': 3 });
  const p = V.novo('circle', g, { r: 9, fill: '#4FD3C6' });
  V.notas.push({ janela, ini, alvo, ty, x, div, g, l, p });
};
V.pintarNotas = function (t) {
  for (const n of V.notas) {
    const [a, b] = n.janela;
    const o = Math.min(V.entre(t, n.ini, n.ini + 0.4), 1 - V.entre(t, b - 0.4, b), V.entre(t, a, a + 0.4));
    n.div.style.opacity = o;
    n.g.style.opacity = o;
    n.div.style.transform = `translateX(${(1 - V.entre(t, n.ini, n.ini + 0.4)) * 30}px)`;
    const [px, py] = n.alvo();
    n.p.setAttribute('cx', px); n.p.setAttribute('cy', py);
    const ex = n.x < 540 ? n.x + 445 : n.x - 15;
    n.l.setAttribute('x1', px); n.l.setAttribute('y1', py); n.l.setAttribute('x2', ex); n.l.setAttribute('y2', n.ty + 30);
  }
};
V.particulas = (n, pai = V.ov, cor = '#BFEFEA') => Array.from({ length: n }, () => V.novo('circle', pai, { fill: cor }));
V.ondas = (n, pai = V.ov, cor = '#F6B865') => Array.from({ length: n }, () => V.novo('circle', pai, { fill: 'none', stroke: cor, 'stroke-width': 4 }));
/** Ondas de vibração saindo de (cx, cy). */
V.pintarOndas = function (lista, cx, cy, t, forca, raio = 120, vel = 1.2) {
  lista.forEach((c, i) => {
    const u = (t * vel + i / lista.length) % 1;
    c.setAttribute('cx', cx); c.setAttribute('cy', cy);
    c.setAttribute('r', 10 + u * raio);
    c.setAttribute('opacity', forca * (1 - u) * 0.9);
  });
};

// ---------- Tela final ----------
V.telaFim = function (frase) {
  const s = V.html(`<section class="cena centro fim"><img src="../../../../public/icone-512.png" alt="">
    <div class="nome">voz <em>em curso</em></div><div class="frase">${frase}</div>
    <div class="gratis">7 dias grátis</div><div class="url">vozemcurso.com.br</div></section>`);
  document.body.appendChild(s);
  return s;
};
/** Liga a duração: na versão do app termina no fim do conteúdo; nas redes, mais 4 s de tela final. */
V.duracao = function (conteudo, frase = 'Esse e outros exercícios na sua rotina,<br>com afinador e lembrete.') {
  V.conteudo = conteudo;
  window.DURACAO = V.APP ? conteudo : conteudo + 4;
  if (V.APP) return () => {};
  const s = V.telaFim(frase);
  return (t) => {
    s.style.opacity = V.entre(t, conteudo, conteudo + 0.4);
    s.style.transform = `scale(${0.94 + 0.06 * V.entre(t, conteudo, conteudo + 0.6)})`;
  };
};
/** Opacidade da última cena: no app fica até o fim; nas redes some antes da tela final. */
V.ultima = (t, a) => (V.APP ? V.entre(t, a, a + 0.4) : V.cena(t, a, V.conteudo));

// ---------- Som (Web Audio offline) ----------
const TAXA = 48000;
function ruidoBuffer(ctx, seg) {
  const b = ctx.createBuffer(1, Math.ceil(seg * TAXA), TAXA);
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) % 2147483648; d[i] = (s / 2147483648) * 2 - 1; }
  return b;
}
function envelope(ctx, g, ini, fim, vol, ataque, soltura) {
  g.gain.setValueAtTime(0, ini);
  g.gain.linearRampToValueAtTime(vol, ini + ataque);
  g.gain.setValueAtTime(vol, Math.max(ini + ataque, fim - soltura));
  g.gain.linearRampToValueAtTime(0, fim);
}
V.S = {
  /** Voz sintética: hz é número ou função do tempo (s, desde ini). forma: 'u', 'canudo', 'a', 'suspiro'. */
  voz(ctx, { ini, fim, hz, forma = 'u', volume = 0.25, vibrato = 5, cents = 18, am = null, ataque = 0.15, soltura = 0.25 }) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    if (typeof hz === 'function') {
      const n = Math.max(2, Math.ceil((fim - ini) * 50));
      osc.frequency.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => hz((i / (n - 1)) * (fim - ini))), ini, fim - ini);
    } else osc.frequency.value = hz;
    const lfo = ctx.createOscillator(); lfo.frequency.value = vibrato;
    const lg = ctx.createGain(); lg.gain.value = cents;
    lfo.connect(lg).connect(osc.detune);
    const f1 = ctx.createBiquadFilter(); f1.type = 'lowpass';
    const f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.gain.value = 8; f2.Q.value = 2;
    if (forma === 'a') { f1.frequency.value = 2600; f2.frequency.value = 800; }
    else if (forma === 'canudo') { f1.frequency.value = 700; f2.frequency.value = 320; f1.Q.value = 2; }
    else if (forma === 'suspiro') { f1.frequency.value = 1400; f2.frequency.value = 600; }
    else { f1.frequency.value = 900; f2.frequency.value = 320; }
    const g = ctx.createGain();
    envelope(ctx, g, ini, fim, volume, ataque, soltura);
    let saida = g;
    osc.connect(f1).connect(f2).connect(g);
    if (am) {
      const a = ctx.createGain(); a.gain.value = 1 - am.prof;
      const l2 = ctx.createOscillator(); l2.type = 'triangle'; l2.frequency.value = am.hz;
      const p = ctx.createGain(); p.gain.value = am.prof;
      l2.connect(p).connect(a.gain);
      g.connect(a); saida = a;
      l2.start(ini); l2.stop(fim);
    }
    saida.connect(ctx.destination);
    osc.start(ini); osc.stop(fim); lfo.start(ini); lfo.stop(fim);
  },
  ruido(ctx, { ini, fim, hp = 100, lp = 8000, volume = 0.1, ataque = 0.3, soltura = 0.4, am = null }) {
    const src = ctx.createBufferSource(); src.buffer = ruidoBuffer(ctx, fim - ini + 0.1);
    const a = ctx.createBiquadFilter(); a.type = 'highpass'; a.frequency.value = hp;
    const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp;
    const g = ctx.createGain(); envelope(ctx, g, ini, fim, volume, ataque, soltura);
    src.connect(a).connect(b).connect(g);
    let saida = g;
    if (am) {
      const m = ctx.createGain(); m.gain.value = 1 - am.prof;
      const l = ctx.createOscillator(); l.type = 'triangle'; l.frequency.value = am.hz;
      const p = ctx.createGain(); p.gain.value = am.prof;
      l.connect(p).connect(m.gain); g.connect(m); saida = m; l.start(ini); l.stop(fim);
    }
    saida.connect(ctx.destination);
    src.start(ini); src.stop(fim);
  },
  piano(ctx, t, hz, dur = 1, vol = 0.22) {
    [1, 2, 3, 4, 5].forEach((h, i) => {
      const o = ctx.createOscillator(); o.frequency.value = hz * h * (1 + 0.0007 * h * h);
      const g = ctx.createGain();
      const v = vol * [1, 0.45, 0.22, 0.1, 0.05][i];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.25, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.6);
    });
  },
  bolhas(ctx, ini, fim, porSeg = 12, vol = 0.12) {
    let k = 0;
    for (let t = ini; t < fim; t += (0.4 + V.sorte(k) * 1.2) / porSeg, k++) {
      const o = ctx.createOscillator(); const f = 350 + V.sorte(k + 99) * 700;
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.035);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (0.5 + V.sorte(k + 5) * 0.5), t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
    }
  },
  /** Acordes calmos de piano, um a cada `passo` segundos, de ini a fim. */
  calmo(ctx, ini, fim, passo = 3, vol = 0.06) {
    const ACORDES = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
    for (let t = ini, k = 0; t < fim - 1; t += passo, k++) for (const st of ACORDES[k % 4]) V.S.piano(ctx, t + st * 0.004 + 0.02, V.nota2hz(st, 261.63), passo, vol);
  },
  clique(ctx, t, hz = 880, vol = 0.2) {
    const o = ctx.createOscillator(); o.frequency.value = hz;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.08);
  },
};
V.nota2hz = (st, base = 220) => base * Math.pow(2, st / 12);
function wav(buf) {
  const n = buf.length, c = buf.numberOfChannels, dados = new DataView(new ArrayBuffer(44 + n * c * 2));
  const txt = (o, s) => [...s].forEach((ch, i) => dados.setUint8(o + i, ch.charCodeAt(0)));
  txt(0, 'RIFF'); dados.setUint32(4, 36 + n * c * 2, true); txt(8, 'WAVEfmt '); dados.setUint32(16, 16, true);
  dados.setUint16(20, 1, true); dados.setUint16(22, c, true); dados.setUint32(24, buf.sampleRate, true);
  dados.setUint32(28, buf.sampleRate * c * 2, true); dados.setUint16(32, c * 2, true); dados.setUint16(34, 16, true);
  txt(36, 'data'); dados.setUint32(40, n * c * 2, true);
  const canais = Array.from({ length: c }, (_, i) => buf.getChannelData(i));
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { dados.setInt16(o, Math.max(-1, Math.min(1, canais[k][i])) * 32767, true); o += 2; }
  const bytes = new Uint8Array(dados.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/** Chamado pelo gravador: devolve o WAV (base64) do som do vídeo. */
window.SOM = async function () {
  const ctx = new OfflineAudioContext(2, Math.ceil(window.DURACAO * TAXA), TAXA);
  if (V.montarSom) V.montarSom(ctx, V.S);
  return wav(await ctx.startRendering());
};
/** Ouvir no navegador (para ajustar): V.ouvir() */
V.ouvir = async function () {
  const ctx = new OfflineAudioContext(2, Math.ceil(window.DURACAO * TAXA), TAXA);
  V.montarSom(ctx, V.S);
  const b = await ctx.startRendering();
  const a = new AudioContext(); const s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start();
};
/** Primeiro quadro (ou ?t=): chame no fim de cada vídeo. */
V.iniciar = () => window.quadro(Number(busca.get('t') ?? 0));
