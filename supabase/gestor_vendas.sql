-- ZenSpy: vendas voltam sozinhas pro Google Ads. A venda acontece na rede de afiliados (BuyGoods, ClickBank…)
-- e o Google Ads não vê; sem conversão o lance não aprende e o Piloto não sabe qual palavra vende.
-- Dois caminhos guardam a venda aqui (só o clique do anúncio, a hora, o valor da comissão e a moeda; nada do
-- comprador):
--   1. postback: a rede chama o endereço secreto do assinante (zenspy-gestor/venda/<zsv_...>) a cada venda;
--   2. arquivo: o assinante escolhe o relatório da rede na Ponte de conversões e manda as vendas daqui.
-- Na próxima execução do Script v5 da conta dele, a função zenspy-gestor entrega as vendas "nova" ("enviada") e o
-- Script sobe tudo como conversão off-line na ação "ZenSpy - Compra" (AdsApp.bulkUploads().forOfflineConversions()).
-- Cada assinante vê as próprias vendas, manda do arquivo (só como "nova") e apaga enquanto "nova".
-- O endereço de postback guarda só o hash; criar outro troca o antigo (o antigo para de valer).
-- Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção).

create table if not exists public.gestor_postback (
  email     text primary key,
  hash      text not null unique check (char_length(hash) = 64),
  fim       text not null default '',
  criado_em timestamptz not null default now(),
  usado_em  timestamptz
);
alter table public.gestor_postback enable row level security;
revoke all on public.gestor_postback from anon, authenticated;
grant select (email, fim, criado_em, usado_em) on public.gestor_postback to authenticated;
grant delete on public.gestor_postback to authenticated;
grant all on public.gestor_postback to service_role;
drop policy if exists "cliente ve seu postback" on public.gestor_postback;
create policy "cliente ve seu postback" on public.gestor_postback for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente apaga seu postback" on public.gestor_postback;
create policy "cliente apaga seu postback" on public.gestor_postback for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

-- cria (ou troca) o endereço secreto e devolve ele UMA vez; no banco fica só o hash
create or replace function public.criar_postback()
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  tok text;
begin
  if mail = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  tok := 'zsv_' || encode(gen_random_bytes(24), 'hex');
  insert into public.gestor_postback (email, hash, fim) values (mail, encode(digest(tok, 'sha256'), 'hex'), right(tok, 4))
  on conflict (email) do update set hash = excluded.hash, fim = excluded.fim, criado_em = now(), usado_em = null;
  return tok;
end $$;
revoke all on function public.criar_postback() from public, anon;
grant execute on function public.criar_postback() to authenticated;

create table if not exists public.gestor_vendas (
  id         bigint generated always as identity primary key,
  email      text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em  timestamptz not null default now(),
  origem     text not null default 'arquivo' check (origem in ('arquivo','postback')),
  clique     text not null check (clique ~ '^[A-Za-z0-9_-]{20,256}$'),
  hora       timestamptz not null,
  valor      numeric(12,2) check (valor is null or (valor >= 0 and valor <= 100000)),
  moeda      text not null default 'USD' check (moeda ~ '^[A-Z]{3}$'),
  pedido     text not null default '' check (char_length(pedido) <= 100),
  estado     text not null default 'nova' check (estado in ('nova','enviada','subiu','falhou')),
  enviado_em timestamptz,
  resposta   text not null default '' check (char_length(resposta) <= 300)
);
-- a mesma venda não entra duas vezes (a rede repete o postback; o mesmo relatório escolhido de novo)
create unique index if not exists gestor_vendas_unica on public.gestor_vendas (email, clique, hora);
create unique index if not exists gestor_vendas_pedido on public.gestor_vendas (email, pedido) where pedido <> '';
create index if not exists gestor_vendas_email_estado on public.gestor_vendas (email, estado);

alter table public.gestor_vendas enable row level security;
revoke all on public.gestor_vendas from anon, authenticated;
grant select, delete on public.gestor_vendas to authenticated;
grant insert (clique, hora, valor, moeda, pedido) on public.gestor_vendas to authenticated;
grant all on public.gestor_vendas to service_role;
drop policy if exists "cliente ve suas vendas" on public.gestor_vendas;
create policy "cliente ve suas vendas" on public.gestor_vendas for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente manda vendas do arquivo" on public.gestor_vendas;
create policy "cliente manda vendas do arquivo" on public.gestor_vendas for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and origem = 'arquivo' and estado = 'nova'
    and enviado_em is null and resposta = '' and hora > now() - interval '90 days' and hora < now() + interval '1 day'
    and (select public.e_cliente()));
drop policy if exists "cliente apaga venda nova" on public.gestor_vendas;
create policy "cliente apaga venda nova" on public.gestor_vendas for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'nova');
