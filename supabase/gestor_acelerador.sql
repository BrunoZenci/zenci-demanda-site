-- ZenSpy: acelerador automático (ideia 79). Quando a ordem do dia diz "pode escalar", o assinante liga o acelerador da
-- campanha na faixa da conta, com um teto de orçamento diário. A partir daí, o Script v13 da conta dele (SO_LER = false),
-- 1x por dia, sobe o orçamento da campanha em até 20% (10% em conta nova) quando o custo por venda ficou dentro da meta
-- em cada um dos 3 últimos dias completos, a campanha perde busca por orçamento e o último aumento foi há 3+ dias.
-- Nunca passa do teto, nunca ativa campanha pausada, nunca mexe em orçamento compartilhado e nunca baixa nada.
-- Só liga com o freio de prejuízo armado no produto (o painel cuida disso): o freio continua valendo do jeito que está.
-- Cada assinante vê, liga (só como "armado") e desliga (apaga) os próprios aceleradores; só a função (service role)
-- grava o que o script fez. Um acelerador armado por campanha. Guarda só campanha, valores e datas.
-- Pode rodar mais de uma vez. Roda depois do gestor_freios.sql.

create table if not exists public.gestor_aceleradores (
  id           bigint generated always as identity primary key,
  email        text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em    timestamptz not null default now(),
  produto      text not null check (char_length(produto) between 1 and 120),
  campanha     text not null check (char_length(campanha) between 1 and 255),
  meta         numeric(12,2) not null check (meta > 0 and meta <= 1000000),
  teto         numeric(12,2) not null check (teto > 0 and teto <= 1000000),
  passo        numeric(4,2) not null default 0.2 check (passo in (0.1, 0.2)),
  moeda        text not null check (moeda ~ '^[A-Z]{3}$'),
  desde        date not null default current_date,
  estado       text not null default 'armado' check (estado = 'armado'),
  ultimo_em    date,
  orcamento    numeric(12,2),
  subidas      integer not null default 0 check (subidas >= 0),
  conferido_em timestamptz,
  resposta     text not null default '' check (char_length(resposta) <= 300)
);
create unique index if not exists gestor_aceleradores_um_por_campanha on public.gestor_aceleradores (email, campanha);
create index if not exists gestor_aceleradores_email on public.gestor_aceleradores (email);

alter table public.gestor_aceleradores enable row level security;
revoke all on public.gestor_aceleradores from anon, authenticated;
grant select, delete on public.gestor_aceleradores to authenticated;
-- o assinante só escolhe produto, campanha, meta, teto e passo; o resto vem do padrão da tabela ou da função
grant insert (produto, campanha, meta, teto, passo, moeda) on public.gestor_aceleradores to authenticated;
grant all on public.gestor_aceleradores to service_role;
drop policy if exists "cliente ve seus aceleradores" on public.gestor_aceleradores;
create policy "cliente ve seus aceleradores" on public.gestor_aceleradores for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente liga acelerador" on public.gestor_aceleradores;
create policy "cliente liga acelerador" on public.gestor_aceleradores for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'armado' and desde = current_date
    and ultimo_em is null and orcamento is null and subidas = 0 and conferido_em is null and resposta = '' and (select public.e_cliente()));
drop policy if exists "cliente desliga acelerador" on public.gestor_aceleradores;
create policy "cliente desliga acelerador" on public.gestor_aceleradores for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
