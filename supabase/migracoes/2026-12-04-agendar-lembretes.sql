-- Agenda o envio dos lembretes: a cada 15 minutos o banco chama a Edge Function "lembretes".
-- Rodar DEPOIS de publicar a função. A versão pronta, com o segredo preenchido, está no arquivo
-- segredos-agendar-lembretes.sql (fora do GitHub). Aqui fica só o modelo.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('lembretes-treino') where exists (select 1 from cron.job where jobname = 'lembretes-treino');

select cron.schedule(
  'lembretes-treino',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://saywzauwvkfgeggbhhqf.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_k7Joj35rmrwggYrsucdDaA_cTjp7esX', 'Authorization', 'Bearer sb_publishable_k7Joj35rmrwggYrsucdDaA_cTjp7esX', 'x-cron-secret', 'COLE_AQUI_O_CRON_SECRET'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
