-- Banco do Voz em Curso (Supabase / PostgreSQL).
-- Como usar: no Supabase, abra SQL Editor → New query, cole este arquivo inteiro e clique em Run.
-- Roda uma vez, num projeto novo. Se der erro, nada é gravado (tudo roda numa transação só).
--
-- Regra principal (multi-professor):
--   * cada professor vê e edita só a própria turma e a própria biblioteca;
--   * o aluno de turma vê só os exercícios do professor dele e as próprias práticas;
--   * o aluno independente vê e edita só o que é dele.
-- Quem garante isso é o próprio banco (Row Level Security), não o site.

-- ---------- Contas ----------
-- O login (e-mail e senha) fica em auth.users, do Supabase. Aqui ficam os dados do perfil.
create table public.contas (
  id            uuid primary key references auth.users (id) on delete cascade,
  tipo          text not null check (tipo in ('professor', 'aluno')),
  nome          text not null check (length(trim(nome)) > 0),
  email         text not null unique,
  professor_id  uuid references public.contas (id) on delete set null,
  codigo_turma  text unique,
  voz           text not null default '',
  objetivo      text not null default '',
  -- Assinatura: 'professor', 'aluno' (independente) ou null (aluno de turma, incluído no plano do professor).
  plano         text check (plano in ('professor', 'aluno', 'escola')),
  plano_ativo_ate timestamptz,
  criado_em     timestamptz not null default now(),
  check (tipo = 'aluno' or professor_id is null),
  check (tipo = 'professor' or codigo_turma is null)
);
create index on public.contas (professor_id);

-- Alunos que o professor cadastrou e que ainda não criaram a conta (ou não aceitaram).
create table public.convites (
  id            uuid primary key default gen_random_uuid(),
  professor_id  uuid not null references public.contas (id) on delete cascade,
  nome          text not null,
  email         text not null,
  criado_em     timestamptz not null default now(),
  unique (professor_id, email)
);
create index on public.convites (email);

-- ---------- Exercícios ----------
-- O áudio fica no Storage (bucket "exercicios", caminho <dono_id>/<id>.<ext>); aqui só o caminho.
create table public.exercicios (
  id            uuid primary key default gen_random_uuid(),
  dono_id       uuid not null references public.contas (id) on delete cascade,
  nome          text not null,
  categoria     text not null check (categoria in ('aquecimento','vibracao','respiracao','diccao','aparelhos','pre-show','pos-show','outros')),
  equipamento   text not null default '',
  audio_path    text not null,
  arquivo_nome  text not null,
  -- O professor (ou o aluno independente) mandou para a rotina de treino.
  na_rotina     boolean not null default false,
  criado_em     timestamptz not null default now()
);
create index on public.exercicios (dono_id);

-- ---------- Práticas ----------
create table public.resultados (
  id            bigint generated always as identity primary key,
  aluno_id      uuid not null references public.contas (id) on delete cascade,
  -- uuid de um exercício da biblioteca, ou 'padrao:<id>' para os exercícios padrão Voz em Curso.
  exercicio_id  text not null,
  acertos       int not null check (acertos >= 0),
  avaliadas     int not null check (avaliadas > 0 and acertos <= avaliadas),
  desvio_medio  real not null,
  criado_em     timestamptz not null default now()
);
create index on public.resultados (exercicio_id, aluno_id);

-- ---------- Ficha do aluno e agenda ----------
-- O aluno é identificado pelo e-mail: vale para quem já tem conta e para quem só foi convidado.
create table public.fichas (
  professor_id  uuid not null references public.contas (id) on delete cascade,
  aluno_email   text not null,
  telefone      text not null default '',
  observacoes   text not null default '',
  -- Dia do mês em que o aluno paga a mensalidade (null = não definido).
  dia_pagamento smallint check (dia_pagamento between 1 and 31),
  primary key (professor_id, aluno_email)
);

-- Mensalidades pagas (controle simples do professor: marcou, está pago). mes = dia 1 do mês.
create table public.pagamentos (
  id            uuid primary key default gen_random_uuid(),
  professor_id  uuid not null references public.contas (id) on delete cascade,
  aluno_email   text not null,
  mes           date not null check (extract(day from mes) = 1),
  pago_em       timestamptz not null default now(),
  unique (professor_id, aluno_email, mes)
);

-- Aulas semanais fixas. dia: 0 = domingo … 6 = sábado.
create table public.aulas (
  id            uuid primary key default gen_random_uuid(),
  professor_id  uuid not null references public.contas (id) on delete cascade,
  aluno_email   text not null,
  dia           smallint not null check (dia between 0 and 6),
  inicio        time not null,
  duracao       smallint not null check (duracao between 15 and 240),
  modalidade    text not null default 'presencial' check (modalidade in ('presencial', 'online')),
  local         text not null default '',
  criado_em     timestamptz not null default now(),
  -- Termina até meia-noite (somar a uma hora "dá a volta" no relógio, por isso conta em minutos).
  check (extract(epoch from inicio) / 60 + duracao <= 1440)
);
create index on public.aulas (professor_id, dia);
create index on public.aulas (aluno_email);

-- O professor não pode ter duas aulas no mesmo horário.
create extension if not exists btree_gist with schema extensions;
alter table public.aulas add constraint aulas_sem_conflito exclude using gist (
  professor_id with =,
  dia with =,
  tsrange(date '2000-01-01' + inicio, date '2000-01-01' + inicio + make_interval(mins => duracao::int)) with &&
);

-- ---------- Rotina de treino ----------
-- Um registro por passo feito ou pulado em cada dia. passo: 'padrao:<id>' (exercício padrão
-- Voz em Curso), 'prof:<uuid>' (exercício da biblioteca) ou 'extra:<id>' (fora da rotina).
create table public.treinos (
  aluno_id      uuid not null references public.contas (id) on delete cascade,
  dia           date not null,
  passo         text not null,
  estado        text not null check (estado in ('feito', 'pulado')),
  feito_em      timestamptz not null default now(),
  primary key (aluno_id, dia, passo)
);
-- Dias com o treino completo (base da sequência de dias seguidos).
create table public.treinos_concluidos (
  aluno_id      uuid not null references public.contas (id) on delete cascade,
  dia           date not null,
  primary key (aluno_id, dia)
);

-- ---------- Funções auxiliares (rodam como dono do banco, sem recursão nas políticas) ----------
create function public.meu_professor() returns uuid language sql stable security definer set search_path = public as
  $$ select professor_id from contas where id = auth.uid() $$;

create function public.sou_professor_de(aluno uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from contas where id = aluno and professor_id = auth.uid()) $$;

-- Entrar numa turma pelo código (o aluno não consegue ler a tabela de professores direto).
create function public.entrar_na_turma(codigo text) returns void language plpgsql security definer set search_path = public as $$
declare prof uuid;
begin
  select id into prof from contas where tipo = 'professor' and codigo_turma = upper(regexp_replace(codigo, '[^A-Za-z0-9]', '', 'g'));
  if prof is null then raise exception 'Código da turma não encontrado. Confira com seu professor.'; end if;
  if prof = public.meu_professor() then raise exception 'Você já está nessa turma.'; end if;
  update contas set professor_id = prof where id = auth.uid() and tipo = 'aluno';
  delete from convites where email = (select email from contas where id = auth.uid());
end $$;

-- Aceitar convite feito pelo e-mail do aluno.
create function public.aceitar_convite(convite uuid) returns void language plpgsql security definer set search_path = public as $$
declare prof uuid;
begin
  select c.professor_id into prof from convites c join contas a on a.email = c.email
   where c.id = convite and a.id = auth.uid() and a.tipo = 'aluno';
  if prof is null then raise exception 'Esse convite não existe mais'; end if;
  update contas set professor_id = prof where id = auth.uid();
  delete from convites where email = (select email from contas where id = auth.uid());
end $$;

-- O professor tira um aluno da turma (a conta do aluno continua existindo, sem professor).
create function public.remover_da_turma(aluno uuid) returns void language sql security definer set search_path = public as
  $$ update contas set professor_id = null where id = aluno and professor_id = auth.uid() $$;

-- O aluno sai da turma por conta própria.
create function public.sair_da_turma() returns void language sql security definer set search_path = public as
  $$ update contas set professor_id = null where id = auth.uid() and tipo = 'aluno' $$;

-- Quando o aluno sai da turma (ou é removido), some a ficha e os horários com aquele professor.
create function public.esquecer_aluno() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.professor_id is not null and new.professor_id is distinct from old.professor_id then
    delete from fichas where professor_id = old.professor_id and aluno_email = old.email;
    delete from aulas  where professor_id = old.professor_id and aluno_email = old.email;
  end if;
  return new;
end $$;
create trigger contas_esquecer_aluno after update of professor_id on public.contas
  for each row execute function public.esquecer_aluno();

-- Exercício apagado: o histórico de práticas dele vai junto.
create function public.apagar_resultados_do_exercicio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from resultados where exercicio_id = old.id::text;
  return old;
end $$;
create trigger exercicios_apagar_resultados after delete on public.exercicios
  for each row execute function public.apagar_resultados_do_exercicio();

-- ---------- Cadastro ----------
-- Código da turma: 6 letras e números, sem os que se confundem (0/O, 1/I/L).
create function public.gerar_codigo_turma() returns text language plpgsql volatile set search_path = public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  codigo text;
begin
  loop
    codigo := '';
    for i in 1..6 loop
      codigo := codigo || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from contas where codigo_turma = codigo);
  end loop;
  return codigo;
end $$;

-- Professor dono de um código de turma (o site confere o código antes de criar a conta).
create function public.turma_por_codigo(codigo text) returns table (professor_nome text) language sql stable security definer set search_path = public as $$
  select nome from contas
   where tipo = 'professor' and codigo_turma = upper(regexp_replace(codigo, '[^A-Za-z0-9]', '', 'g'))
$$;

-- Quando alguém cria a conta (auth.users), cria o perfil em contas com os dados do formulário.
-- Aluno: entra na turma pelo código digitado ou, sem código, pelo convite feito para o e-mail dele.
create function public.criar_conta() returns trigger language plpgsql security definer set search_path = public as $$
declare
  dados jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  tipo_conta text := case when dados->>'tipo' = 'professor' then 'professor' else 'aluno' end;
  prof uuid;
begin
  if tipo_conta = 'aluno' then
    if coalesce(dados->>'codigo_turma', '') <> '' then
      select id into prof from contas
       where tipo = 'professor' and codigo_turma = upper(regexp_replace(dados->>'codigo_turma', '[^A-Za-z0-9]', '', 'g'));
    end if;
    if prof is null then
      select professor_id into prof from convites where email = lower(new.email) order by criado_em desc limit 1;
    end if;
  end if;
  insert into contas (id, tipo, nome, email, professor_id, codigo_turma)
  values (
    new.id,
    tipo_conta,
    coalesce(nullif(trim(dados->>'nome'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    prof,
    case when tipo_conta = 'professor' then gerar_codigo_turma() end
  );
  if prof is not null then delete from convites where email = lower(new.email); end if;
  return new;
end $$;
create trigger auth_criar_conta after insert on auth.users
  for each row execute function public.criar_conta();

-- ---------- Convites (o professor não enxerga outras contas; o banco confere por ele) ----------
create function public.convidar_aluno(nome text, email text, telefone text default '') returns uuid language plpgsql security definer set search_path = public as $$
declare
  e text := lower(trim(email));
  existente contas;
  novo uuid;
begin
  if not exists (select 1 from contas where id = auth.uid() and tipo = 'professor') then raise exception 'Só professores podem convidar alunos.'; end if;
  if length(trim(nome)) = 0 then raise exception 'Informe o nome do aluno.'; end if;
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Informe um e-mail válido.'; end if;
  select * into existente from contas where contas.email = e;
  if existente.tipo = 'professor' then raise exception 'Esse e-mail é de uma conta de professor.'; end if;
  if existente.professor_id = auth.uid() then raise exception 'Esse aluno já está na sua turma.'; end if;
  if exists (select 1 from convites c where c.professor_id = auth.uid() and c.email = e) then
    raise exception 'Esse e-mail já foi convidado e está aguardando.';
  end if;
  insert into convites (professor_id, nome, email) values (auth.uid(), trim(nome), e) returning id into novo;
  if length(trim(coalesce(telefone, ''))) > 0 then
    insert into fichas (professor_id, aluno_email, telefone) values (auth.uid(), e, trim(telefone))
    on conflict (professor_id, aluno_email) do update set telefone = excluded.telefone;
  end if;
  return novo;
end $$;

-- Cancelar convite: some também a ficha e os horários, se a pessoa ainda não estiver na turma.
create function public.cancelar_convite(convite uuid) returns void language plpgsql security definer set search_path = public as $$
declare e text;
begin
  delete from convites where id = convite and professor_id = auth.uid() returning email into e;
  if e is not null and not exists (select 1 from contas where email = e and professor_id = auth.uid()) then
    delete from fichas where professor_id = auth.uid() and aluno_email = e;
    delete from aulas  where professor_id = auth.uid() and aluno_email = e;
  end if;
end $$;

-- Convites recebidos pelo aluno logado, com o nome do professor.
create function public.meus_convites() returns table (id uuid, professor_id uuid, nome text, email text, criado_em timestamptz, professor_nome text)
language sql stable security definer set search_path = public as $$
  select c.id, c.professor_id, c.nome, c.email, c.criado_em, p.nome
    from convites c
    join contas eu on eu.id = auth.uid() and eu.email = c.email
    join contas p on p.id = c.professor_id
   where c.professor_id is distinct from eu.professor_id
$$;

-- ---------- Segurança por linha ----------
alter table public.fichas     enable row level security;
alter table public.pagamentos enable row level security;
alter table public.aulas      enable row level security;
alter table public.contas     enable row level security;
alter table public.convites   enable row level security;
alter table public.exercicios enable row level security;
alter table public.resultados enable row level security;

-- Contas: cada um vê a própria; o professor vê os alunos dele; o aluno vê o professor dele.
create policy contas_ler on public.contas for select using (
  id = auth.uid() or professor_id = auth.uid() or id = public.meu_professor()
);
create policy contas_criar on public.contas for insert with check (id = auth.uid());
-- Editar o próprio perfil. Trocar de turma só pelas funções acima; plano só pelo pagamento (servidor).
create policy contas_editar on public.contas for update using (id = auth.uid())
  with check (id = auth.uid() and professor_id is not distinct from public.meu_professor());

-- Convites: o professor gerencia os dele; o aluno vê os enviados para o e-mail dele.
create policy convites_professor on public.convites for all using (professor_id = auth.uid()) with check (professor_id = auth.uid());
create policy convites_aluno on public.convites for select using (email = (select email from public.contas where id = auth.uid()));

-- Exercícios: o dono faz tudo; o aluno da turma só lê os do professor.
create policy exercicios_dono on public.exercicios for all using (dono_id = auth.uid()) with check (dono_id = auth.uid());
create policy exercicios_turma on public.exercicios for select using (dono_id = public.meu_professor());

-- Práticas: o aluno grava e lê as dele; o professor lê as dos alunos da turma.
create policy resultados_aluno on public.resultados for all using (aluno_id = auth.uid()) with check (aluno_id = auth.uid());
create policy resultados_professor on public.resultados for select using (public.sou_professor_de(aluno_id));

-- Ficha: só o professor (as anotações são privadas dele).
create policy fichas_professor on public.fichas for all using (professor_id = auth.uid()) with check (professor_id = auth.uid());
create policy pagamentos_professor on public.pagamentos for all using (professor_id = auth.uid()) with check (professor_id = auth.uid());

-- Aulas: o professor gerencia as dele; o aluno lê as próprias com o professor atual.
create policy aulas_professor on public.aulas for all using (professor_id = auth.uid()) with check (professor_id = auth.uid());
create policy aulas_aluno on public.aulas for select using (
  professor_id = public.meu_professor() and aluno_email = (select email from public.contas where id = auth.uid())
);

-- Treino: o aluno grava e lê o dele; o professor acompanha a turma.
alter table public.treinos enable row level security;
alter table public.treinos_concluidos enable row level security;
create policy treinos_aluno on public.treinos for all using (aluno_id = auth.uid()) with check (aluno_id = auth.uid());
create policy treinos_professor on public.treinos for select using (public.sou_professor_de(aluno_id));
create policy concluidos_aluno on public.treinos_concluidos for all using (aluno_id = auth.uid()) with check (aluno_id = auth.uid());
create policy concluidos_professor on public.treinos_concluidos for select using (public.sou_professor_de(aluno_id));

-- ---------- Storage (áudios) ----------
-- Pasta privada dos áudios: só entra quem as políticas abaixo deixam. Limite de 20 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit)
values ('exercicios', 'exercicios', false, 20971520)
on conflict (id) do nothing;

create policy audio_dono on storage.objects for all
  using (bucket_id = 'exercicios' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'exercicios' and (storage.foldername(name))[1] = auth.uid()::text);
create policy audio_turma on storage.objects for select
  using (bucket_id = 'exercicios' and (storage.foldername(name))[1] = public.meu_professor()::text);

-- ---------- Painel do administrador ----------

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

-- ---------- Lembrete de treino (notificações) ----------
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
