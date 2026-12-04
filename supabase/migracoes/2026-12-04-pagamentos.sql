-- Mensalidades: dia do pagamento na ficha do aluno e histórico de meses pagos.
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar → Run.
-- (O schema.sql já inclui isto, para quem for criar o banco do zero.)

alter table public.fichas add column if not exists dia_pagamento smallint check (dia_pagamento between 1 and 31);

create table if not exists public.pagamentos (
  id            uuid primary key default gen_random_uuid(),
  professor_id  uuid not null references public.contas (id) on delete cascade,
  aluno_email   text not null,
  mes           date not null check (extract(day from mes) = 1),
  pago_em       timestamptz not null default now(),
  unique (professor_id, aluno_email, mes)
);

alter table public.pagamentos enable row level security;
drop policy if exists pagamentos_professor on public.pagamentos;
create policy pagamentos_professor on public.pagamentos for all
  using (professor_id = auth.uid()) with check (professor_id = auth.uid());
