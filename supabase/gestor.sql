-- ZenSpy: Gestor de tráfego automático. O Script do Google Ads que o assinante cola na própria conta manda,
-- 1x por dia, os números dos últimos 14 dias (palavra/termo, campanha, dia, cliques, custo e conversões)
-- pra função zenspy-gestor, que grava aqui. O Piloto lê estas linhas e dá a ordem do dia sem subir .csv.
-- Guarda só números de anúncio. Nada de senha, e-mail de login, cartão ou dado de cliente final.
-- Cada assinante vê só as próprias linhas; só a função (service role) grava. Linhas com mais de 60 dias
-- são apagadas pela própria função. Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção).

create table if not exists public.gestor_dias (
  email   text not null,
  rel     text not null check (rel in ('kw','termo')),
  dia     date not null,
  campanha text not null default '' check (char_length(campanha) <= 255),
  txt     text not null check (char_length(txt) between 1 and 200),
  corresp text not null default '' check (char_length(corresp) <= 30),
  cliques integer not null default 0 check (cliques >= 0),
  custo   numeric(14,2) not null default 0 check (custo >= 0),
  conv    numeric(12,2) not null default 0 check (conv >= 0),
  moeda   text not null default '' check (char_length(moeda) <= 3),
  em      timestamptz not null default now(),
  primary key (email, rel, dia, campanha, txt, corresp)
);
create index if not exists gestor_dias_email_dia on public.gestor_dias (email, dia);

alter table public.gestor_dias enable row level security;
revoke all on public.gestor_dias from anon, authenticated;
grant select on public.gestor_dias to authenticated;
grant all on public.gestor_dias to service_role;
drop policy if exists "cliente ve seus numeros" on public.gestor_dias;
create policy "cliente ve seus numeros" on public.gestor_dias for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
