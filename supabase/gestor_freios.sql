-- ZenSpy: freio automático de prejuízo. O assinante põe no Piloto quanto aceita perder num produto (trava) e liga o
-- freio na faixa da conta: a partir daquele dia, o Script v6 da conta dele (SO_LER = false), a cada execução, soma o
-- gasto das campanhas do produto desde o dia do freio e tira as vendas × comissão. Quando o prejuízo chega na trava,
-- pausa essas campanhas sozinho, sem esperar ninguém abrir o painel, e avisa aqui ("disparou"). Com o script de hora
-- em hora, o freio olha a conta de hora em hora. Pausar dá pra desfazer no Google Ads; o freio não liga nada de volta.
-- Cada assinante vê, liga (só como "armado") e desliga (apaga) os próprios freios; só a função (service role) muda o
-- estado depois. Um freio armado por produto. Guarda só campanha, valores e datas, nada de senha ou cartão.
-- Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção). Rodar depois de gestor_vendas.sql.

create table if not exists public.gestor_freios (
  id           bigint generated always as identity primary key,
  email        text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em    timestamptz not null default now(),
  produto      text not null check (char_length(produto) between 1 and 120),
  campanhas    text[] not null check (cardinality(campanhas) between 1 and 20),
  limite       numeric(12,2) not null check (limite > 0 and limite <= 1000000),
  comissao     numeric(12,2) not null check (comissao >= 0 and comissao <= 1000000),
  moeda        text not null check (moeda ~ '^[A-Z]{3}$'),
  desde        date not null default current_date,
  estado       text not null default 'armado' check (estado in ('armado','disparou')),
  perda        numeric(12,2),
  conferido_em timestamptz,
  disparou_em  timestamptz,
  resposta     text not null default '' check (char_length(resposta) <= 300)
);
create unique index if not exists gestor_freios_um_por_produto on public.gestor_freios (email, produto) where estado = 'armado';
create index if not exists gestor_freios_email_estado on public.gestor_freios (email, estado);

alter table public.gestor_freios enable row level security;
revoke all on public.gestor_freios from anon, authenticated;
grant select, delete on public.gestor_freios to authenticated;
-- o assinante só escolhe produto, campanhas e valores; email, datas e estado vêm do padrão da tabela
grant insert (produto, campanhas, limite, comissao, moeda) on public.gestor_freios to authenticated;
grant all on public.gestor_freios to service_role;
drop policy if exists "cliente ve seus freios" on public.gestor_freios;
create policy "cliente ve seus freios" on public.gestor_freios for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente liga freio" on public.gestor_freios;
create policy "cliente liga freio" on public.gestor_freios for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'armado' and desde = current_date
    and perda is null and conferido_em is null and disparou_em is null and resposta = '' and (select public.e_cliente()));
drop policy if exists "cliente desliga freio" on public.gestor_freios;
create policy "cliente desliga freio" on public.gestor_freios for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
