// Service worker do Voz em Curso: deixa o app abrir rápido (e sem internet, nas telas já vistas)
// e recebe as notificações de lembrete de treino.
// Ao mudar a estratégia de cache, troque a VERSAO para apagar o cache antigo.

const VERSAO = 'v1';
const CACHE = `voz-em-curso-${VERSAO}`;

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/app/', '/manifest.webmanifest', '/icone-192.png'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('voz-em-curso-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  // Só o nosso site. Supabase (dados, login, áudios) e fontes vão direto para a rede.
  if (url.origin !== self.location.origin) return;
  // Vídeos dos exercícios: o navegador pede por partes (Range); deixa ir direto para a rede.
  if (url.pathname.startsWith('/videos/')) return;

  // Páginas: tenta a rede (versão nova); sem internet, usa a última guardada.
  if (pedido.mode === 'navigate') {
    evento.respondWith(
      fetch(pedido)
        .then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(pedido, copia));
          }
          return resp;
        })
        .catch(() => caches.match(pedido).then((r) => r || caches.match('/app/'))),
    );
    return;
  }

  // Arquivos do build (/assets/…-hash.js) nunca mudam de conteúdo: cache primeiro.
  if (url.pathname.startsWith('/assets/')) {
    evento.respondWith(
      caches.match(pedido).then(
        (r) =>
          r ||
          fetch(pedido).then((resp) => {
            if (resp.ok) {
              const copia = resp.clone();
              caches.open(CACHE).then((c) => c.put(pedido, copia));
            }
            return resp;
          }),
      ),
    );
    return;
  }

  // Ícones, imagens e áudios padrão: usa o guardado e atualiza por trás.
  evento.respondWith(
    caches.match(pedido).then((guardado) => {
      const rede = fetch(pedido)
        .then((resp) => {
          if (resp.ok && resp.status === 200) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(pedido, copia));
          }
          return resp;
        })
        .catch(() => guardado);
      return guardado || rede;
    }),
  );
});

// ---------- Notificações ----------

self.addEventListener('push', (evento) => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch {
    dados = { corpo: evento.data ? evento.data.text() : '' };
  }
  const titulo = dados.titulo || 'Voz em Curso';
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: dados.corpo || 'Hora do treino!',
      icon: '/icone-192.png',
      badge: '/icone-192.png',
      tag: dados.tag || 'lembrete-treino',
      renotify: true,
      data: { url: dados.url || '/app/' },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL((evento.notification.data && evento.notification.data.url) || '/app/', self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (j.url.startsWith(self.location.origin + '/app/') && 'focus' in j) {
          // App já aberto: traz para a frente e vai para a tela do aviso (só muda o #, não recarrega).
          return j.focus().then((f) => (f && 'navigate' in f && destino !== f.url ? f.navigate(destino) : f));
        }
      }
      return self.clients.openWindow(destino);
    }),
  );
});
