-- ZenSpy: Gestor de tráfego automático. O Script do Google Ads que o assinante cola na própria conta manda,
-- 1x por dia, os números dos últimos 14 dias (palavra/termo, campanha, dia, impressões, cliques, custo e
-- conversões; por campanha também status, orçamento e parcela de impressões) pra função zenspy-gestor, que grava
-- aqui. O painel e o Piloto leem estas linhas e dão a ordem do dia de cada produto sem subir .csv.
-- rel: kw (palavra), termo (termo de pesquisa), camp (campanha: txt='campanha', estado=status),
--      env (uma linha por dia que o Script mandou: txt='script', corresp=versão, cliques=linhas recebidas),
--      pol (anúncios reprovados ou limitados agora: corresp=status, txt=tópicos da política, cliques=quantos),
--      mud (o que o Google mudou sozinho: dia da mudança, corresp=quem, txt=recurso|operação|campos, cliques=quantas).
-- Guarda só números de anúncio. Nada de senha, e-mail de login, cartão ou dado de cliente final.
-- Cada assinante vê só as próprias linhas; só a função (service role) grava. Linhas com mais de 60 dias
-- são apagadas pela própria função. Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção).

create table if not exists public.gestor_dias (
  email   text not null,
  rel     text not null check (rel in ('kw','termo','camp','env','pol','mud')),
  dia     date not null,
  campanha text not null default '' check (char_length(campanha) <= 255),
  txt     text not null check (char_length(txt) between 1 and 200),
  corresp text not null default '' check (char_length(corresp) <= 30),
  cliques integer not null default 0 check (cliques >= 0),
  custo   numeric(14,2) not null default 0 check (custo >= 0),
  conv    numeric(12,2) not null default 0 check (conv >= 0),
  imp     integer not null default 0 check (imp >= 0),
  orc       numeric(14,2) check (orc >= 0),                       -- camp: orçamento diário na moeda da conta
  parc      numeric(5,4) check (parc between 0 and 1),            -- camp: parcela de impressões de pesquisa
  perd_orc  numeric(5,4) check (perd_orc between 0 and 1),        -- camp: parcela perdida por orçamento
  perd_rank numeric(5,4) check (perd_rank between 0 and 1),       -- camp: parcela perdida por classificação
  estado  text not null default '' check (char_length(estado) <= 20), -- camp: ENABLED, PAUSED...
  moeda   text not null default '' check (char_length(moeda) <= 3),
  em      timestamptz not null default now(),
  primary key (email, rel, dia, campanha, txt, corresp)
);
-- se a tabela já existia da primeira versão (só kw e termo), completa sem apagar nada
alter table public.gestor_dias add column if not exists imp integer not null default 0 check (imp >= 0);
alter table public.gestor_dias add column if not exists orc numeric(14,2) check (orc >= 0);
alter table public.gestor_dias add column if not exists parc numeric(5,4) check (parc between 0 and 1);
alter table public.gestor_dias add column if not exists perd_orc numeric(5,4) check (perd_orc between 0 and 1);
alter table public.gestor_dias add column if not exists perd_rank numeric(5,4) check (perd_rank between 0 and 1);
alter table public.gestor_dias add column if not exists estado text not null default '' check (char_length(estado) <= 20);
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud'));
create index if not exists gestor_dias_email_dia on public.gestor_dias (email, dia);

alter table public.gestor_dias enable row level security;
revoke all on public.gestor_dias from anon, authenticated;
grant select on public.gestor_dias to authenticated;
grant all on public.gestor_dias to service_role;
drop policy if exists "cliente ve seus numeros" on public.gestor_dias;
create policy "cliente ve seus numeros" on public.gestor_dias for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
