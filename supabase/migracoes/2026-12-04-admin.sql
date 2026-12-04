-- Painel do administrador (dono do Voz em Curso).
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar → Run.
-- Depois, para virar admin, rode (trocando pelo e-mail da SUA conta no app):
--   insert into public.admins (conta_id) select id from public.contas where email = 'seu-email@exemplo.com';

-- Quem é admin. Sem políticas de acesso: ninguém lê ou altera pela API, só pelo SQL Editor.
create table if not exists public.admins (
  conta_id uuid primary key references public.contas (id) on delete cascade
);
alter table public.admins enable row level security;

-- Mensalidades que as contas pagam para o Voz em Curso (controle manual do admin, por enquanto).
-- valor = o que foi cobrado naquele mês (ex.: R$ 9,90 × alunos do professor).
create table if not exists public.cobrancas (
  id        uuid primary key default gen_random_uuid(),
  conta_id  uuid not null references public.contas (id) on delete cascade,
  mes       date not null check (extract(day from mes) = 1),
  valor     numeric(10, 2) not null check (valor >= 0),
  pago_em   timestamptz not null default now(),
  unique (conta_id, mes)
);
alter table public.cobrancas enable row level security;
-- Cada conta pode ver as próprias mensalidades pagas (para uma futura tela "Minha assinatura").
drop policy if exists cobrancas_dono on public.cobrancas;
create policy cobrancas_dono on public.cobrancas for select using (conta_id = auth.uid());

create or replace function public.sou_admin() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from admins where conta_id = auth.uid()) $$;

create or replace function public.exigir_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where conta_id = auth.uid()) then
    raise exception 'Acesso restrito ao administrador.' using errcode = 'P0001';
  end if;
end $$;

-- Todas as contas, com último acesso e atividade dos últimos 7 dias.
create or replace function public.admin_contas()
returns table (
  id uuid, tipo text, nome text, email text, professor_id uuid, criado_em timestamptz,
  ultimo_acesso timestamptz, praticas_7d int, dias_treino_7d int, ultima_atividade timestamptz
)
language plpgsql stable security definer set search_path = public, auth as $$
#variable_conflict use_column
begin
  perform exigir_admin();
  return query
  select c.id, c.tipo, c.nome, c.email, c.professor_id, c.criado_em,
         u.last_sign_in_at,
         (select count(*)::int from resultados r where r.aluno_id = c.id and r.criado_em > now() - interval '7 days'),
         (select count(distinct t.dia)::int from treinos t where t.aluno_id = c.id and t.dia > current_date - 7),
         greatest(
           (select max(r.criado_em) from resultados r where r.aluno_id = c.id),
           (select max(t.feito_em) from treinos t where t.aluno_id = c.id),
           u.last_sign_in_at
         )
  from contas c
  left join auth.users u on u.id = c.id
  order by c.criado_em desc;
end $$;

-- Convites pendentes por professor.
create or replace function public.admin_convites()
returns table (professor_id uuid, total int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform exigir_admin();
  return query select v.professor_id, count(*)::int from convites v group by v.professor_id;
end $$;

create or replace function public.admin_cobrancas()
returns setof public.cobrancas
language plpgsql stable security definer set search_path = public as $$
begin
  perform exigir_admin();
  return query select * from cobrancas order by mes desc;
end $$;

create or replace function public.admin_marcar_cobranca(p_conta uuid, p_mes date, p_valor numeric)
returns public.cobrancas
language plpgsql security definer set search_path = public as $$
declare linha cobrancas;
begin
  perform exigir_admin();
  insert into cobrancas (conta_id, mes, valor) values (p_conta, date_trunc('month', p_mes)::date, p_valor)
  on conflict (conta_id, mes) do update set valor = excluded.valor
  returning * into linha;
  return linha;
end $$;

create or replace function public.admin_desmarcar_cobranca(cobranca uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exigir_admin();
  delete from cobrancas where id = cobranca;
end $$;

-- Só quem está logado pode chamar (e as funções ainda conferem se é admin).
revoke execute on function public.exigir_admin(), public.admin_contas(), public.admin_convites(), public.admin_cobrancas(),
  public.admin_marcar_cobranca(uuid, date, numeric), public.admin_desmarcar_cobranca(uuid) from public, anon;
grant execute on function public.admin_contas(), public.admin_convites(), public.admin_cobrancas(),
  public.admin_marcar_cobranca(uuid, date, numeric), public.admin_desmarcar_cobranca(uuid), public.sou_admin() to authenticated;
