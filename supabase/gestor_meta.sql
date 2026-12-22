-- ZenSpy: meta de CPA automática (ideia 80). Quando a campanha já vende dentro da comissão, o assinante liga na faixa
-- da conta a meta automática da campanha. A partir daí, o Script v15 da conta dele (SO_LER = false), 1x por dia:
--  - campanha em cliques, CPC manual ou Maximizar conversões sem meta, com 5+ vendas em 30 dias e custo por venda
--    abaixo da comissão: põe a meta de CPA no custo por venda dos 30 dias (o que a ajuda do Google recomenda);
--  - campanha com meta: no máximo 1x a cada 7 dias, baixa 10% rumo à meta final (60% da comissão) quando os 7 últimos
--    dias venderam perto da meta, sobe 20% (até a meta final) quando sobra margem com 30+ vendas, e nunca deixa a meta
--    passar da comissão. Meta mudada à mão no Google Ads é respeitada: ele segue a partir dela.
-- Nunca mexe em estratégia de portfólio, em ROAS ou em campanha pausada. O freio de prejuízo segue valendo.
-- Cada assinante vê, liga (só como "armado") e desliga (apaga) as próprias metas; só a função (service role) grava o
-- que o script fez. Uma meta automática por campanha. Guarda só campanha, valores e datas.
-- Pode rodar mais de uma vez. Roda depois do gestor_acelerador.sql.

create table if not exists public.gestor_metas (
  id           bigint generated always as identity primary key,
  email        text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em    timestamptz not null default now(),
  produto      text not null check (char_length(produto) between 1 and 120),
  campanha     text not null check (char_length(campanha) between 1 and 255),
  empate       numeric(12,2) not null check (empate > 0 and empate <= 1000000),
  alvo         numeric(12,2) not null check (alvo > 0 and alvo <= 1000000),
  moeda        text not null check (moeda ~ '^[A-Z]{3}$'),
  desde        date not null default current_date,
  estado       text not null default 'armado' check (estado = 'armado'),
  meta_atual   numeric(12,2),
  ultimo_em    date,
  mudancas     integer not null default 0 check (mudancas >= 0),
  conferido_em timestamptz,
  resposta     text not null default '' check (char_length(resposta) <= 300),
  constraint gestor_metas_alvo_abaixo check (alvo < empate)
);
create unique index if not exists gestor_metas_uma_por_campanha on public.gestor_metas (email, campanha);
create index if not exists gestor_metas_email on public.gestor_metas (email);

alter table public.gestor_metas enable row level security;
revoke all on public.gestor_metas from anon, authenticated;
grant select, delete on public.gestor_metas to authenticated;
-- o assinante só escolhe produto, campanha, empate (comissão), meta final e moeda; o resto vem do padrão ou da função
grant insert (produto, campanha, empate, alvo, moeda) on public.gestor_metas to authenticated;
grant all on public.gestor_metas to service_role;
drop policy if exists "cliente ve suas metas" on public.gestor_metas;
create policy "cliente ve suas metas" on public.gestor_metas for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente liga meta" on public.gestor_metas;
create policy "cliente liga meta" on public.gestor_metas for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'armado' and desde = current_date
    and meta_atual is null and ultimo_em is null and mudancas = 0 and conferido_em is null and resposta = '' and (select public.e_cliente()));
drop policy if exists "cliente desliga meta" on public.gestor_metas;
create policy "cliente desliga meta" on public.gestor_metas for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
