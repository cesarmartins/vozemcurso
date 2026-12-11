# Lembrete de treino (notificações)

Como funciona: o aluno escolhe horário e dias no Treino → o app registra o aparelho (tabela
`push_inscricoes`) → a cada 15 minutos o banco (pg_cron) chama esta função → ela pega quem tem
lembrete naquele horário e ainda não treinou (`lembretes_a_enviar()`) e manda a notificação.

## Configuração (uma vez)

1. **Banco:** SQL Editor → colar `supabase/migracoes/2026-12-04-lembretes.sql` → Run.
2. **Função:** Edge Functions → *Deploy a new function* → *Via Editor* → nome `lembretes` →
   apagar o exemplo, colar `supabase/functions/lembretes/index.ts` → *Deploy function*.
   O "Verify JWT" pode ficar ligado: o agendamento manda a chave pública (publishable) no cabeçalho
   e a função só trabalha com o CRON_SECRET correto.
3. **Segredos:** Edge Functions → *Secrets* → adicionar os 3 valores do arquivo `segredos-lembrete.env`
   (na raiz do projeto, fora do GitHub): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`.
4. **Agendamento:** SQL Editor → colar `segredos-agendar-lembretes.sql` (raiz do projeto, fora do GitHub) → Run.

## Teste manual

Manda "Teste do Voz em Curso" para todos os aparelhos de uma conta:

```bash
curl -X POST https://saywzauwvkfgeggbhhqf.supabase.co/functions/v1/lembretes \
  -H "apikey: sb_publishable_k7Joj35rmrwggYrsucdDaA_cTjp7esX" \
  -H "Authorization: Bearer sb_publishable_k7Joj35rmrwggYrsucdDaA_cTjp7esX" \
  -H "x-cron-secret: $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"teste":"email@da.conta"}'
```

Resposta: `{"enviados":1,"removidos":0,"falhas":[]}`.

## Trocar as chaves

Se a chave privada vazar: gere um par novo (o app usa a pública em `src/lembretes/lembrete.ts`),
atualize os segredos e publique o app. Os aparelhos precisam ativar o lembrete de novo.

## Avisos (exercício novo e mensalidade) — 2026-12-11

1. Rodar `supabase/migracoes/2026-12-11-notificacoes-e-metricas.sql` no SQL Editor (também muda o agendamento para 5 em 5 minutos).
2. Atualizar o código da função `lembretes` no editor do Supabase com o `index.ts` novo e clicar em *Deploy*.

A função agora manda, a cada rodada: os lembretes de treino (com a sequência de dias) e os avisos da fila `avisos`
(exercício novo do professor, mensalidade do aluno e resumo de mensalidades em atraso do professor), entre 8h e 22h.
