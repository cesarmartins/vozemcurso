// App instalável (PWA): registra o service worker e cuida dos botões "Instalar o app"
// (qualquer elemento com o atributo data-instalar, no site e no app).
// Android/computador: usa o pedido de instalação do navegador. iPhone: mostra o passo a passo,
// porque o Safari só instala pelo menu Compartilhar.

interface PedidoInstalacao extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pedido: PedidoInstalacao | null = null;

/** O app está aberto já instalado (tela cheia, pelo ícone)? */
export const instalado = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Registra o service worker (só no site publicado: no desenvolvimento ele guardaria código velho). */
export async function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  if (!import.meta.env.PROD) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

function atualizarBotoes() {
  const mostrar = !instalado();
  document.querySelectorAll<HTMLElement>('[data-instalar]:not([data-instalar-manual]), [data-instalar-card]').forEach((b) => (b.hidden = !mostrar));
}

function passosDoAparelho(): { titulo: string; passos: string[]; obs?: string } {
  const ua = navigator.userAgent;
  if (ehIOS()) {
    const foraDoSafari = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    return {
      titulo: 'Instalar no iPhone',
      passos: [
        foraDoSafari ? 'Abra vozemcurso.com.br/app no <b>Safari</b>.' : 'Aqui no Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima, na barra de baixo).',
        'Role as opções e toque em <b>Adicionar à Tela de Início</b>.',
        'Toque em <b>Adicionar</b>. O ícone do Voz em Curso aparece na tela do celular.',
      ],
      obs: 'Abra sempre pelo ícone: é assim que os lembretes de treino funcionam no iPhone.',
    };
  }
  if (/android/i.test(ua)) {
    return {
      titulo: 'Instalar no Android',
      passos: [
        'No Chrome, toque no menu <b>⋮</b> (três pontinhos, no canto de cima).',
        'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.',
        'Confirme. O ícone do Voz em Curso aparece junto com os outros apps.',
      ],
    };
  }
  return {
    titulo: 'Instalar no computador',
    passos: [
      'No Chrome ou no Edge, clique no ícone de <b>instalar</b> no fim da barra de endereço (um monitor com uma seta).',
      'Ou abra o menu <b>⋮</b> e escolha <b>Instalar Voz em Curso</b>.',
    ],
    obs: 'No celular fica ainda melhor: abra vozemcurso.com.br/app nele.',
  };
}

/** Janela com o passo a passo de instalação do aparelho atual. */
export function mostrarComoInstalar() {
  const { titulo, passos, obs } = passosDoAparelho();
  const janela = document.createElement('dialog');
  janela.className = 'instalar-dialog';
  janela.innerHTML = `
    <form method="dialog">
      <div class="instalar-topo"><img src="/icone-192.png" alt="" width="48" height="48"><div><h2>${titulo}</h2><p>Use o Voz em Curso como um aplicativo, com ícone na tela e em tela cheia. É grátis.</p></div></div>
      <ol>${passos.map((p) => `<li>${p}</li>`).join('')}</ol>
      ${obs ? `<p class="instalar-obs">${obs}</p>` : ''}
      <button class="btn primary" value="ok">Entendi</button>
    </form>`;
  janela.addEventListener('close', () => janela.remove());
  janela.addEventListener('click', (e) => {
    if (e.target === janela) janela.close();
  });
  document.body.append(janela);
  janela.showModal();
}

/** Liga os botões [data-instalar] e registra o service worker. */
export function iniciarInstalacao() {
  void registrarServiceWorker();
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // guardamos para mostrar quando a pessoa clicar no nosso botão
    pedido = e as PedidoInstalacao;
    atualizarBotoes();
  });
  window.addEventListener('appinstalled', () => {
    pedido = null;
    atualizarBotoes();
  });
  document.addEventListener('click', async (e) => {
    const botao = (e.target as Element).closest('[data-instalar]');
    if (!botao) return;
    e.preventDefault();
    if (pedido) {
      const p = pedido;
      pedido = null;
      await p.prompt();
      await p.userChoice.catch(() => null);
      atualizarBotoes();
    } else {
      mostrarComoInstalar();
    }
  });
  atualizarBotoes();
}
