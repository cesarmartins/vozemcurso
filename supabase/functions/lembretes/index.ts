// Edge Function "lembretes": manda as notificações do Voz em Curso.
//   * lembrete de treino (horário escolhido pelo aluno, só se ainda não treinou no dia);
//   * avisos da fila "avisos": exercício novo do professor e mensalidade (aluno e professor).
// Chamada a cada 5 minutos pelo agendador do banco (pg_cron), com o cabeçalho x-cron-secret.
// Teste manual: POST com {"teste": "email@da.conta"} manda uma notificação para os aparelhos dessa conta.
//
// Segredos (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm prontos no Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

interface Aparelho {
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface Destino extends Aparelho {
  conta_id: string;
  nome: string;
  feitos?: number;
  sequencia?: number;
}

interface Aviso extends Aparelho {
  tipo: 'exercicio' | 'mensalidade-aluno' | 'mensalidade-professor';
  titulo: string;
  corpo: string;
  url: string;
}

interface Mensagem {
  titulo: string;
  corpo: string;
  url: string;
  tag: string;
}

const FRASES = [
  'Sua rotina de hoje está esperando. Bora treinar a voz? 🎤',
  'Uns minutinhos de treino hoje fazem diferença na próxima aula. 🎶',
  'Hora do treino! Comece pelo canudo e vá aquecendo. 🥤',
  'Sua voz agradece: que tal fazer a rotina agora? 🎤',
  'Treino curto, voz mais firme. Vamos? 💪',
];

function mensagem(d: Destino, hoje: Date) {
  const nome = d.nome.trim().split(/\s+/)[0] || '';
  if (d.feitos && d.feitos > 0) {
    return { titulo: `Falta pouco, ${nome}!`, corpo: 'Você já começou o treino de hoje. Que tal terminar a rotina? 🔥' };
  }
  if (d.sequencia && d.sequencia >= 2) {
    return { titulo: nome ? `${nome}, não perca a sequência!` : 'Não perca a sequência!', corpo: `São ${d.sequencia} dias seguidos de treino. Bora fazer o de hoje? 🔥` };
  }
  const frase = FRASES[(hoje.getUTCDate() + d.conta_id.charCodeAt(0)) % FRASES.length];
  return { titulo: nome ? `${nome}, hora do treino!` : 'Hora do treino!', corpo: frase };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
    return new Response('proibido', { status: 401 });
  }
  webpush.setVapidDetails('mailto:contato@vozemcurso.com.br', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const corpo = await req.json().catch(() => ({}));
  const teste = typeof corpo?.teste === 'string' ? corpo.teste : '';

  // O que mandar agora: [aparelho, mensagem].
  const envios: [Aparelho & { conta_id?: string }, Mensagem][] = [];
  if (teste) {
    const { data, error } = await sb.rpc('aparelhos_da_conta', { p_email: teste });
    if (error) return Response.json({ erro: error.message }, { status: 500 });
    for (const d of (data ?? []) as Destino[]) {
      envios.push([d, { titulo: 'Teste do Voz em Curso', corpo: 'As notificações estão funcionando neste aparelho. 🎉', url: '/app/', tag: 'teste' }]);
    }
  } else {
    const [lembretes, avisos] = await Promise.all([sb.rpc('lembretes_a_enviar'), sb.rpc('avisos_a_enviar')]);
    if (lembretes.error) return Response.json({ erro: lembretes.error.message }, { status: 500 });
    const hoje = new Date();
    for (const d of (lembretes.data ?? []) as Destino[]) envios.push([d, { ...mensagem(d, hoje), url: '/app/#treino', tag: 'lembrete-treino' }]);
    // Se a fila de avisos falhar (ex.: migração ainda não rodada), o lembrete de treino continua saindo.
    for (const a of (avisos.data ?? []) as Aviso[]) {
      envios.push([a, { titulo: a.titulo, corpo: a.corpo, url: a.url || '/app/', tag: a.tipo === 'exercicio' ? 'exercicio-novo' : 'mensalidade' }]);
    }
  }

  let enviados = 0;
  let removidos = 0;
  const falhas: string[] = [];
  for (const [d, m] of envios) {
    try {
      await webpush.sendNotification(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify(m),
        { TTL: 3 * 3600, urgency: 'normal' },
      );
      enviados++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // 404/410: o aparelho desinstalou o app ou tirou a permissão. Apaga para não tentar de novo.
      if (status === 404 || status === 410) {
        await sb.from('push_inscricoes').delete().eq('endpoint', d.endpoint);
        removidos++;
      } else falhas.push(String(status ?? (e as Error).message));
    }
  }
  return Response.json({ enviados, removidos, falhas });
});
