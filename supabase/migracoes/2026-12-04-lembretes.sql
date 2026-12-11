-- Lembrete de treino por notificação (Web Push).
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar → Run.

-- Horário e dias do lembrete de cada conta. dias: 0 = domingo … 6 = sábado.
create table if not exists public.lembretes (
  conta_id      uuid primary key references public.contas (id) on delete cascade,
  ativo         boolean not null default true,
  hora          time not null default '19:00',
  dias          smallint[] not null default '{1,2,3,4,5}',
  fuso          text not null default 'America/Sao_Paulo',
  ultimo_envio  date,
  atualizado_em timestamptz not null default now(),
  check (dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[] and cardinality(dias) between 1 and 7)
);
alter table public.lembretes enable row level security;
drop policy if exists lembretes_dono on public.lembretes;
create policy lembretes_dono on public.lembretes for select using (conta_id = auth.uid());

-- Aparelhos autorizados a receber notificação (um por navegador/celular).
create table if not exists public.push_inscricoes (
  endpoint   text primary key,
  conta_id   uuid not null references public.contas (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  aparelho   text not null default '',
  criado_em  timestamptz not null default now()
);
create index if not exists push_inscricoes_conta on public.push_inscricoes (conta_id);
alter table public.push_inscricoes enable row level security;
drop policy if exists push_dono on public.push_inscricoes;
create policy push_dono on public.push_inscricoes for select using (conta_id = auth.uid());

-- Salvar o lembrete (confere o fuso para não quebrar o envio).
create or replace function public.salvar_lembrete(p_ativo boolean, p_hora time, p_dias smallint[], p_fuso text)
returns public.lembretes
language plpgsql security definer set search_path = public as $$
declare linha lembretes; f text := p_fuso;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = 'P0001'; end if;
  if not exists (select 1 from pg_timezone_names where name = f) then f := 'America/Sao_Paulo'; end if;
  if p_dias is null or cardinality(p_dias) = 0 then raise exception 'Escolha pelo menos um dia.' using errcode = 'P0001'; end if;
  insert into lembretes (conta_id, ativo, hora, dias, fuso)
  values (auth.uid(), p_ativo, p_hora, p_dias, f)
  on conflict (conta_id) do update
    set ativo = excluded.ativo, hora = excluded.hora, dias = excluded.dias, fuso = excluded.fuso, atualizado_em = now()
  returning * into linha;
  return linha;
end $$;

-- Guardar o aparelho. Se ele já era de outra conta (troca de login no mesmo celular), passa a ser desta.
create or replace function public.registrar_push(p_endpoint text, p_p256dh text, p_auth text, p_aparelho text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = 'P0001'; end if;
  insert into push_inscricoes (endpoint, conta_id, p256dh, auth, aparelho)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(coalesce(p_aparelho, ''), 200))
  on conflict (endpoint) do update
    set conta_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, aparelho = excluded.aparelho, criado_em = now();
end $$;

create or replace function public.remover_push(p_endpoint text)
returns void
language sql security definer set search_path = public as
  $$ delete from push_inscricoes where endpoint = p_endpoint and conta_id = auth.uid() $$;

-- Usada só pelo envio automático (Edge Function "lembretes", com a chave de serviço):
-- quem tem lembrete agora (até 1 hora depois do horário), hoje é dia escolhido, ainda não recebeu
-- hoje e não concluiu o treino do dia. Marca como enviado e devolve os aparelhos.
create or replace function public.lembretes_a_enviar()
returns table (conta_id uuid, nome text, feitos int, endpoint text, p256dh text, auth text)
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
         p.endpoint, p.p256dh, p.auth
    from devidos d
    join contas c on c.id = d.conta_id
    join push_inscricoes p on p.conta_id = d.conta_id;
end $$;

-- Teste manual: os aparelhos de uma conta (pelo e-mail), sem mexer no "já enviado hoje".
create or replace function public.aparelhos_da_conta(p_email text)
returns table (conta_id uuid, nome text, endpoint text, p256dh text, auth text)
language sql security definer set search_path = public as $$
  select c.id, c.nome, p.endpoint, p.p256dh, p.auth
    from contas c join push_inscricoes p on p.conta_id = c.id
   where c.email = lower(trim(p_email))
$$;

revoke execute on function public.lembretes_a_enviar(), public.aparelhos_da_conta(text) from public, anon, authenticated;
grant execute on function public.lembretes_a_enviar(), public.aparelhos_da_conta(text) to service_role;
revoke execute on function public.salvar_lembrete(boolean, time, smallint[], text), public.registrar_push(text, text, text, text), public.remover_push(text) from public, anon;
grant execute on function public.salvar_lembrete(boolean, time, smallint[], text), public.registrar_push(text, text, text, text), public.remover_push(text) to authenticated;
