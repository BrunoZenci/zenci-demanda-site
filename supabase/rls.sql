-- ZenSpy: travas de acesso no banco. REVISE antes de rodar (SQL Editor do Supabase).
-- Eu nao vi o schema real: confirme nomes de tabelas/colunas e rode primeiro num projeto de teste.
-- Objetivo: so le dado quem esta logado E esta em "clientes" com ativo = true e nao vencido.

-- 1) clientes: e-mail, ativo e validade (o webhook da Kiwify escreve aqui)
alter table clientes add column if not exists expira_em timestamptz;
alter table clientes add column if not exists criado_em timestamptz default now();
-- o upsert do webhook (onConflict: email) precisa de UNIQUE em email; o webhook grava em minusculas
update clientes set email = lower(email) where email <> lower(email);
do $ begin
  if not exists (select 1 from pg_constraint where conname = 'clientes_email_key') then
    alter table clientes add constraint clientes_email_key unique (email);
  end if;
end $;

-- 2) funcao unica de autorizacao (security definer pra nao depender do RLS da propria clientes)
create or replace function public.eh_cliente_ativo()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.clientes c
    where lower(c.email) = lower(auth.jwt() ->> 'email')
      and c.ativo
      and (c.expira_em is null or c.expira_em > now())
  );
$$;
revoke all on function public.eh_cliente_ativo() from public, anon;
grant execute on function public.eh_cliente_ativo() to authenticated;

-- 3) clientes: cada um ve so a propria linha; ninguem escreve pelo app (so a service role)
alter table clientes enable row level security;
drop policy if exists "cliente ve a propria linha" on clientes;
create policy "cliente ve a propria linha" on clientes for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));
revoke all on clientes from anon;
revoke insert, update, delete on clientes from authenticated;

-- 4) dados de leitura: so cliente ativo
do $$
declare t text;
begin
  foreach t in array array['produtos','placar','tendencia','palavras','anuncios'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "so cliente ativo" on %I', t);
    execute format('create policy "so cliente ativo" on %I for select to authenticated using (public.eh_cliente_ativo())', t);
    execute format('revoke all on %I from anon', t);
    execute format('revoke insert, update, delete on %I from authenticated', t);
  end loop;
end $$;
-- Obs: se "placar"/"tendencia" forem VIEWs, as policies acima nao valem pra elas.
-- Nesse caso crie-as com (security_invoker = true) pra herdarem o RLS das tabelas de baixo.

-- 5) favoritos: cada cliente ativo mexe so nos seus (coluna user_id preenchida pelo banco)
alter table favoritos add column if not exists user_id uuid default auth.uid();
alter table favoritos enable row level security;
drop policy if exists "favoritos proprios" on favoritos;
create policy "favoritos proprios" on favoritos for all to authenticated
  using (user_id = auth.uid() and public.eh_cliente_ativo())
  with check (user_id = auth.uid() and public.eh_cliente_ativo());
revoke all on favoritos from anon;
-- (linhas antigas sem user_id: preencha antes, ex.: update favoritos set user_id = ... )

-- 6) pedidos: o e-mail vem do token, nao do navegador; limite de tamanho do termo
alter table pedidos alter column email set default (auth.jwt() ->> 'email');
alter table pedidos enable row level security;
drop policy if exists "pedir como cliente" on pedidos;
create policy "pedir como cliente" on pedidos for insert to authenticated
  with check (public.eh_cliente_ativo() and char_length(termo) between 1 and 80
              and lower(coalesce(email, auth.jwt() ->> 'email')) = lower(auth.jwt() ->> 'email'));
revoke all on pedidos from anon;

-- 7) controle de eventos ja processados do webhook (idempotencia). Sem acesso pelo app.
create table if not exists kiwify_eventos (
  order_id text not null,
  evento   text not null,
  recebido_em timestamptz default now(),
  primary key (order_id, evento)
);
alter table kiwify_eventos enable row level security;  -- sem policy = so a service role

-- TESTES (rode e confira):
--  a) curl "<url>/rest/v1/produtos?select=*" -H "apikey: <anon>"          -> vazio ou 401
--  b) logado com e-mail que NAO esta em clientes                           -> vazio
--  c) logado como cliente ativo                                            -> dados
--  d) update clientes set ativo=false ...; recarregar como esse usuario    -> vazio
