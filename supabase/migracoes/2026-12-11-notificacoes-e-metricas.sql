-- Avisos por notificação (além do lembrete de treino):
--   * aluno: exercício novo do professor; mensalidade vencendo (2 dias antes e no dia);
--   * professor: alunos com a mensalidade vencida ontem e não marcada como paga;
--   * lembrete de treino passa a citar a sequência de dias seguidos.
-- Os avisos entram na fila "avisos" e a Edge Function "lembretes" manda (a cada 5 minutos).
-- Rodar no SQL Editor do Supabase. Pode rodar de novo sem problema.

-- ---------- Preferências ----------
alter table public.lembretes add column if not exists avisar_exercicios boolean not null default true;
alter table public.lembretes add column if not exists avisar_mensalidade boolean not null default true;

drop function if exists public.salvar_lembrete(boolean, time, smallint[], text);
create or replace function public.salvar_lembrete(
  p_ativo boolean, p_hora time, p_dias smallint[], p_fuso text,
  p_exercicios boolean default true, p_mensalidade boolean default true
)
returns public.lembretes
language plpgsql security definer set search_path = public as $$
declare linha lembretes; f text := p_fuso;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = 'P0001'; end if;
  if not exists (select 1 from pg_timezone_names where name = f) then f := 'America/Sao_Paulo'; end if;
  if p_dias is null or cardinality(p_dias) = 0 then raise exception 'Escolha pelo menos um dia.' using errcode = 'P0001'; end if;
  insert into lembretes (conta_id, ativo, hora, dias, fuso, avisar_exercicios, avisar_mensalidade)
  values (auth.uid(), p_ativo, p_hora, p_dias, f, coalesce(p_exercicios, true), coalesce(p_mensalidade, true))
  on conflict (conta_id) do update
    set ativo = excluded.ativo, hora = excluded.hora, dias = excluded.dias, fuso = excluded.fuso,
        avisar_exercicios = excluded.avisar_exercicios, avisar_mensalidade = excluded.avisar_mensalidade,
        atualizado_em = now()
  returning * into linha;
  return linha;
end $$;
revoke execute on function public.salvar_lembrete(boolean, time, smallint[], text, boolean, boolean) from public, anon;
grant execute on function public.salvar_lembrete(boolean, time, smallint[], text, boolean, boolean) to authenticated;

-- ---------- Fila de avisos ----------
create table if not exists public.avisos (
  id          bigint generated always as identity primary key,
  conta_id    uuid not null references public.contas (id) on delete cascade,
  tipo        text not null check (tipo in ('exercicio', 'mensalidade-aluno', 'mensalidade-professor')),
  -- Evita aviso repetido: id do exercício, "2026-12:antes", "2026-12:dia" ou o dia do resumo do professor.
  chave       text not null,
  titulo      text not null,
  corpo       text not null,
  url         text not null default '/app/',
  criado_em   timestamptz not null default now(),
  enviado_em  timestamptz,
  unique (conta_id, tipo, chave)
);
create index if not exists avisos_pendentes on public.avisos (criado_em) where enviado_em is null;
-- Só o banco e a função de envio mexem aqui (nenhuma política = ninguém lê pelo site).
alter table public.avisos enable row level security;

-- ---------- Funções de apoio ----------
-- Vencimento no mês: dia 31 em fevereiro vira o último dia do mês (igual ao app).
create or replace function public.vencimento_em(p_mes date, p_dia int) returns date
language sql immutable as $$
  select (date_trunc('month', p_mes)::date
          + (least(p_dia, extract(day from date_trunc('month', p_mes) + interval '1 month - 1 day')::int) - 1))
$$;

-- Dias seguidos com treino concluído, contando até p_hoje (ou até ontem, se p_hoje ainda não treinou).
create or replace function public.sequencia_de(p_aluno uuid, p_hoje date) returns int
language sql stable set search_path = public as $$
  with d as (
    select t.dia, (row_number() over (order by t.dia desc) - 1)::int as rn
      from treinos_concluidos t
     where t.aluno_id = p_aluno and t.dia <= p_hoje and t.dia > p_hoje - 400
  ), base as (
    select case when exists (select 1 from d where d.dia = p_hoje) then p_hoje else p_hoje - 1 end as dia
  )
  select count(*)::int from d, base where d.dia = base.dia - d.rn
$$;

-- Fuso da conta (o do lembrete; sem lembrete, horário de Brasília).
create or replace function public.fuso_de(p_conta uuid) returns text
language sql stable security definer set search_path = public as
  $$ select coalesce((select fuso from lembretes where conta_id = p_conta), 'America/Sao_Paulo') $$;

-- ---------- Exercício novo: avisa os alunos da turma ----------
create or replace function public.avisar_exercicio_novo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  prof contas;
  rotina boolean := new.na_rotina;
begin
  if tg_op = 'UPDATE' and not (new.na_rotina and not old.na_rotina) then return new; end if;
  select * into prof from contas where id = new.dono_id;
  if prof.tipo is distinct from 'professor' then return new; end if;
  insert into avisos (conta_id, tipo, chave, titulo, corpo, url)
  select a.id, 'exercicio', new.id::text,
         case when rotina then 'Exercício novo na sua rotina 🎶' else 'Exercício novo do professor 🎶' end,
         split_part(prof.nome, ' ', 1) || ' mandou "' || new.nome || '".'
           || case when rotina then ' Ele já está no seu treino de hoje.' else ' Veja na Biblioteca.' end,
         case when rotina then '/app/#treino' else '/app/#biblioteca' end
    from contas a
   where a.professor_id = prof.id and a.tipo = 'aluno'
  on conflict (conta_id, tipo, chave) do update
    set titulo = excluded.titulo, corpo = excluded.corpo, url = excluded.url
    where avisos.enviado_em is null;
  return new;
end $$;

drop trigger if exists exercicio_novo_avisa on public.exercicios;
create trigger exercicio_novo_avisa after insert or update of na_rotina on public.exercicios
  for each row execute function public.avisar_exercicio_novo();

-- ---------- Mensalidade: cria os avisos do dia (a partir das 9h no fuso de cada um) ----------
create or replace function public.gerar_avisos_mensalidade() returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Aluno: 2 dias antes e no dia do vencimento, se o professor ainda não marcou como pago.
  -- (O "2 dias antes" de um vencimento no dia 1 cai no mês anterior, por isso olha o mês de hoje + 2.)
  insert into avisos (conta_id, tipo, chave, titulo, corpo)
  select a.id, 'mensalidade-aluno',
         to_char(v.venc, 'YYYY-MM') || ':' || v.quando,
         case when v.quando = 'dia' then 'Mensalidade vence hoje' else 'Mensalidade vence em 2 dias' end,
         'A mensalidade das aulas com ' || split_part(p.nome, ' ', 1) || ' vence '
           || case when v.quando = 'dia' then 'hoje' else 'dia ' || to_char(v.venc, 'DD/MM') end
           || '. Se já pagou, pode ignorar este aviso.'
    from fichas f
    join contas p on p.id = f.professor_id
    join contas a on a.email = f.aluno_email and a.professor_id = f.professor_id
    cross join lateral (select (now() at time zone fuso_de(a.id)) as agora) t
    cross join lateral (values
      ('dia', vencimento_em(t.agora::date, f.dia_pagamento), t.agora::date),
      ('antes', vencimento_em(t.agora::date + 2, f.dia_pagamento), t.agora::date + 2)
    ) as v (quando, venc, alvo)
   where f.dia_pagamento is not null
     and t.agora::time >= time '09:00'
     and v.venc = v.alvo
     and not exists (select 1 from pagamentos g where g.professor_id = f.professor_id and g.aluno_email = f.aluno_email
                        and g.mes = date_trunc('month', v.venc)::date)
  on conflict (conta_id, tipo, chave) do nothing;

  -- Professor: um resumo por dia com quem venceu ontem e não está marcado como pago.
  insert into avisos (conta_id, tipo, chave, titulo, corpo, url)
  select r.professor_id, 'mensalidade-professor', r.hoje::text,
         case when r.n = 1 then 'Mensalidade em aberto' else r.n || ' mensalidades em aberto' end,
         case when r.n = 1 then r.nomes || ' não está com a mensalidade marcada como paga (venceu ontem).'
              else 'Venceram ontem e não estão marcadas como pagas: ' || r.nomes || '.' end,
         '/app/#painel'
    from (
      select f.professor_id, x.hoje, count(*)::int as n,
             string_agg(split_part(coalesce(a.nome, v.nome, f.aluno_email), ' ', 1), ', ' order by coalesce(a.nome, v.nome)) as nomes
        from fichas f
        cross join lateral (select (now() at time zone fuso_de(f.professor_id)) as agora) t
        cross join lateral (select t.agora::date as hoje) x
        left join contas a on a.email = f.aluno_email and a.professor_id = f.professor_id
        left join convites v on v.email = f.aluno_email and v.professor_id = f.professor_id
       where f.dia_pagamento is not null
         and t.agora::time >= time '09:00'
         and (a.id is not null or v.id is not null)
         and vencimento_em(x.hoje - 1, f.dia_pagamento) = x.hoje - 1
         and not exists (select 1 from pagamentos g where g.professor_id = f.professor_id and g.aluno_email = f.aluno_email
                            and g.mes = date_trunc('month', x.hoje - 1)::date)
       group by f.professor_id, x.hoje
    ) r
  on conflict (conta_id, tipo, chave) do nothing;
end $$;

-- ---------- Envio: devolve os avisos prontos (e marca como enviados) ----------
-- Só entre 8h e 21h59 no fuso de cada um. Exercício espera 2 minutos (o professor pode mudar de ideia)
-- e é descartado se foi apagado. Vários exercícios de uma vez viram um aviso só.
create or replace function public.avisos_a_enviar()
returns table (conta_id uuid, tipo text, titulo text, corpo text, url text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform gerar_avisos_mensalidade();

  update avisos a set enviado_em = now()
   where a.enviado_em is null and a.tipo = 'exercicio'
     and not exists (select 1 from exercicios e where e.id::text = a.chave);
  -- Aviso velho que não saiu (ex.: aparelho desligado do horário) não vale mais.
  update avisos a set enviado_em = now() where a.enviado_em is null and a.criado_em < now() - interval '2 days';

  return query
  with prontos as (
    update avisos a set enviado_em = now()
      from contas c
      left join lembretes l on l.conta_id = c.id
     where a.conta_id = c.id
       and a.enviado_em is null
       and (a.tipo <> 'exercicio' or a.criado_em < now() - interval '2 minutes')
       and extract(hour from now() at time zone coalesce(l.fuso, 'America/Sao_Paulo')) between 8 and 21
    returning a.conta_id, a.tipo, a.titulo, a.corpo, a.url,
              case when a.tipo = 'exercicio' then coalesce(l.avisar_exercicios, true) else coalesce(l.avisar_mensalidade, true) end as quer
  ), juntos as (
    select p.conta_id, p.tipo, count(*)::int as n, min(p.titulo) as titulo, min(p.corpo) as corpo, min(p.url) as url
      from prontos p where p.quer
     group by p.conta_id, p.tipo
  )
  select j.conta_id, j.tipo,
         case when j.tipo = 'exercicio' and j.n > 1 then 'Exercícios novos do professor 🎶' else j.titulo end,
         case when j.tipo = 'exercicio' and j.n > 1 then j.n || ' exercícios novos para você treinar. Veja na Biblioteca.' else j.corpo end,
         j.url, s.endpoint, s.p256dh, s.auth
    from juntos j
    join push_inscricoes s on s.conta_id = j.conta_id;
end $$;

-- ---------- Lembrete de treino com a sequência ----------
drop function if exists public.lembretes_a_enviar();
create or replace function public.lembretes_a_enviar()
returns table (conta_id uuid, nome text, feitos int, sequencia int, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  return query
  with devidos as (
    update lembretes l
       set ultimo_envio = (now() at time zone l.fuso)::date
     where l.ativo
       and extract(dow from (now() at time zone l.fuso))::smallint = any (l.dias)
       and (now() at time zone l.fuso)::time - l.hora >= interval '0'
       and (now() at time zone l.fuso)::time - l.hora < interval '1 hour'
       and l.ultimo_envio is distinct from (now() at time zone l.fuso)::date
       and not exists (
         select 1 from treinos_concluidos t
          where t.aluno_id = l.conta_id and t.dia = (now() at time zone l.fuso)::date
       )
    returning l.conta_id, l.fuso
  )
  select d.conta_id, c.nome,
         (select count(*)::int from treinos t
           where t.aluno_id = d.conta_id and t.dia = (now() at time zone d.fuso)::date and t.estado = 'feito'),
         sequencia_de(d.conta_id, (now() at time zone d.fuso)::date),
         p.endpoint, p.p256dh, p.auth
    from devidos d
    join contas c on c.id = d.conta_id
    join push_inscricoes p on p.conta_id = d.conta_id;
end $$;

revoke execute on function public.lembretes_a_enviar(), public.avisos_a_enviar(), public.gerar_avisos_mensalidade(),
  public.fuso_de(uuid) from public, anon, authenticated;
grant execute on function public.lembretes_a_enviar(), public.avisos_a_enviar() to service_role;

-- ---------- Agendamento: de 15 em 15 para 5 em 5 minutos (exercício novo chega mais rápido) ----------
select cron.alter_job(jobid, schedule := '*/5 * * * *') from cron.job where jobname = 'lembretes-treino';

-- ---------- Métricas do painel do administrador ----------
-- admin_contas ganha: dias de treino em 30 dias, sequência atual, notificações ligadas e aparelhos com o app.
drop function if exists public.admin_contas();
create or replace function public.admin_contas()
returns table (
  id uuid, tipo text, nome text, email text, professor_id uuid, criado_em timestamptz,
  ultimo_acesso timestamptz, praticas_7d int, dias_treino_7d int, ultima_atividade timestamptz,
  dias_treino_30d int, sequencia int, notificacoes boolean, aparelhos int
)
language plpgsql stable security definer set search_path = public, auth as $$
#variable_conflict use_column
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform exigir_admin();
  return query
  select c.id, c.tipo, c.nome, c.email, c.professor_id, c.criado_em,
         u.last_sign_in_at,
         (select count(*)::int from resultados r where r.aluno_id = c.id and r.criado_em > now() - interval '7 days'),
         (select count(distinct t.dia)::int from treinos t where t.aluno_id = c.id and t.dia > hoje - 7),
         greatest(
           (select max(r.criado_em) from resultados r where r.aluno_id = c.id),
           (select max(t.feito_em) from treinos t where t.aluno_id = c.id),
           u.last_sign_in_at
         ),
         (select count(distinct t.dia)::int from treinos t where t.aluno_id = c.id and t.dia > hoje - 30),
         sequencia_de(c.id, hoje),
         coalesce((select l.ativo or l.avisar_exercicios or l.avisar_mensalidade from lembretes l where l.conta_id = c.id), false)
           and exists (select 1 from push_inscricoes p where p.conta_id = c.id),
         (select count(*)::int from push_inscricoes p where p.conta_id = c.id)
  from contas c
  left join auth.users u on u.id = c.id
  order by c.criado_em desc;
end $$;

-- Uso por dia nos últimos 30 dias (horário de Brasília): contas ativas, treinos concluídos e práticas.
create or replace function public.admin_atividade()
returns table (dia date, ativos int, treinos int, praticas int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform exigir_admin();
  return query
  with dias as (select generate_series(hoje - 29, hoje, interval '1 day')::date as dia),
  uso as (
    select r.aluno_id as conta, (r.criado_em at time zone 'America/Sao_Paulo')::date as dia from resultados r
     where r.criado_em > now() - interval '31 days'
    union
    select t.aluno_id, t.dia from treinos t where t.dia > hoje - 31
  )
  select d.dia,
         (select count(distinct u.conta)::int from uso u where u.dia = d.dia),
         (select count(*)::int from treinos_concluidos c where c.dia = d.dia),
         (select count(*)::int from resultados r where (r.criado_em at time zone 'America/Sao_Paulo')::date = d.dia)
    from dias d
   order by d.dia;
end $$;

revoke execute on function public.admin_contas(), public.admin_atividade() from public, anon;
grant execute on function public.admin_contas(), public.admin_atividade() to authenticated;
