// Worker do site: os arquivos estáticos (dist) são servidos direto pela Cloudflare.
// Ele só roda para /videos/* (ver run_worker_first no wrangler.jsonc): os arquivos estáticos
// sempre respondem com o arquivo inteiro, e o Safari do iPhone só toca vídeo se o servidor
// atender pedidos por partes ("Range: bytes=…", resposta 206).

export default {
  async fetch(pedido, env) {
    const resposta = await env.ASSETS.fetch(pedido);
    const faixa = pedido.headers.get('Range');
    if (resposta.status !== 200 || (pedido.method !== 'GET' && pedido.method !== 'HEAD')) return resposta;

    const cabecalhos = new Headers(resposta.headers);
    cabecalhos.set('Accept-Ranges', 'bytes');
    if (!faixa || pedido.method === 'HEAD') return new Response(resposta.body, { status: 200, headers: cabecalhos });

    const m = /^bytes=(\d*)-(\d*)$/.exec(faixa.trim());
    if (!m || (m[1] === '' && m[2] === '')) return new Response(resposta.body, { status: 200, headers: cabecalhos });

    const dados = await resposta.arrayBuffer();
    const tamanho = dados.byteLength;
    let inicio, fim;
    if (m[1] === '') {
      // "bytes=-500": os últimos 500 bytes.
      inicio = Math.max(0, tamanho - Number(m[2]));
      fim = tamanho - 1;
    } else {
      inicio = Number(m[1]);
      fim = m[2] === '' ? tamanho - 1 : Math.min(Number(m[2]), tamanho - 1);
    }
    if (inicio > fim || inicio >= tamanho) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${tamanho}` } });
    }
    cabecalhos.set('Content-Range', `bytes ${inicio}-${fim}/${tamanho}`);
    cabecalhos.set('Content-Length', String(fim - inicio + 1));
    return new Response(dados.slice(inicio, fim + 1), { status: 206, headers: cabecalhos });
  },
};
