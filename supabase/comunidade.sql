-- ZenSpy: resultado real dos testes dos assinantes, somado e anonimo ("quais produtos convertem em cada pais").
-- So entra quem marca que aceita compartilhar (no piloto do teste, desligado por padrao).
-- Guarda so numeros: produto, pais, cliques, checkouts, vendas e custo em dolar. Nada de e-mail, conta do
-- Google Ads, palavras ou termos de pesquisa. Pra contar assinantes diferentes sem saber quem e quem, cada
-- linha leva um codigo = sha256(e-mail + segredo que so o banco tem); o site nunca le essa tabela, so o somatorio.
-- Um produto num pais so aparece com resultado de 5 assinantes diferentes ou mais. Pode rodar mais de uma vez.
-- Aprovado pelo Bruno em 14/12/2026.

create table if not exists public.resultados_testes (
  contrib    text   not null,
  produto_id bigint not null references public.produtos(id) on delete cascade,
  pais       char(2) not null,
  cliques    integer not null check (cliques between 1 and 1000000),
  checkouts  integer check (checkouts between 0 and 1000000),
  vendas     integer not null check (vendas between 0 and 100000),
  custo      numeric(12,2) not null check (custo between 0 and 10000000),
  em         date not null default current_date,
  primary key (contrib, produto_id, pais)              -- 1 resultado por assinante, produto e pais (o mais novo vale)
);
alter table public.resultados_testes enable row level security;   -- sem policy: ninguem le direto pelo site
revoke all on public.resultados_testes from anon, authenticated;

create table if not exists public.segredo_comunidade (
  id    int primary key default 1 check (id = 1),
  valor text not null
);
alter table public.segredo_comunidade enable row level security;
revoke all on public.segredo_comunidade from anon, authenticated;
insert into public.segredo_comunidade (valor) values (encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;

create or replace function public.contrib_atual()
returns text language sql stable security definer
set search_path = public, extensions as $$
  select encode(digest(lower(coalesce(auth.jwt() ->> 'email', '')) || (select valor from public.segredo_comunidade where id = 1), 'sha256'), 'hex');
$$;
revoke all on function public.contrib_atual() from public, anon, authenticated;

create or replace function public.compartilhar_resultado(p_produto bigint, p_pais text, p_cliques int, p_checkouts int, p_vendas int, p_custo numeric)
returns void language plpgsql security definer
set search_path = public, extensions as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  if p_pais is null or p_pais !~ '^[A-Z]{2}$' then raise exception 'pais invalido'; end if;
  if p_cliques is null or p_cliques < 1 or p_vendas is null or p_vendas < 0 or p_custo is null or p_custo < 0 then raise exception 'numeros invalidos'; end if;
  if p_vendas > p_cliques then raise exception 'mais vendas que cliques'; end if;
  if p_checkouts is not null and (p_checkouts < p_vendas or p_checkouts > p_cliques) then raise exception 'checkouts fora da faixa'; end if;
  if not exists (select 1 from public.produtos where id = p_produto) then raise exception 'produto desconhecido'; end if;
  insert into public.resultados_testes (contrib, produto_id, pais, cliques, checkouts, vendas, custo, em)
  values (public.contrib_atual(), p_produto, p_pais, p_cliques, p_checkouts, p_vendas, round(p_custo, 2), current_date)
  on conflict (contrib, produto_id, pais) do update
    set cliques = excluded.cliques, checkouts = excluded.checkouts, vendas = excluded.vendas, custo = excluded.custo, em = excluded.em;
end $$;
revoke all on function public.compartilhar_resultado(bigint, text, int, int, int, numeric) from public, anon;
grant execute on function public.compartilhar_resultado(bigint, text, int, int, int, numeric) to authenticated;

-- o que eu ja mandei (so produto e pais, pro site mostrar "você já compartilhou")
create or replace function public.meus_resultados()
returns table (produto_id bigint, pais char(2)) language sql stable security definer
set search_path = public as $$
  select r.produto_id, r.pais from public.resultados_testes r
  where coalesce(auth.jwt() ->> 'email', '') <> '' and r.contrib = public.contrib_atual();
$$;
revoke all on function public.meus_resultados() from public, anon;
grant execute on function public.meus_resultados() to authenticated;

-- tirar tudo que eu mandei (o consentimento pode ser retirado a qualquer hora)
create or replace function public.apagar_meus_resultados()
returns int language plpgsql security definer
set search_path = public as $$
declare n int;
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' then return 0; end if;
  delete from public.resultados_testes where contrib = public.contrib_atual();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.apagar_meus_resultados() from public, anon;
grant execute on function public.apagar_meus_resultados() to authenticated;

-- o somatorio: so produto/pais com 5+ assinantes; checkouts so quando 5+ deles informaram checkout
create or replace function public.resultados_comunidade()
returns table (produto_id bigint, pais char(2), assinantes int, cliques bigint, vendas bigint, custo numeric,
               com_checkout int, checkouts bigint, vendas_com_checkout bigint)
language sql stable security definer
set search_path = public as $$
  select r.produto_id, r.pais, count(*)::int, sum(r.cliques), sum(r.vendas), round(sum(r.custo), 2),
         count(r.checkouts)::int,
         case when count(r.checkouts) >= 5 then sum(r.checkouts) end,
         case when count(r.checkouts) >= 5 then sum(r.vendas) filter (where r.checkouts is not null) end
  from public.resultados_testes r
  where coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.e_cliente()
  group by r.produto_id, r.pais
  having count(distinct r.contrib) >= 5;
$$;
revoke all on function public.resultados_comunidade() from public, anon;
grant execute on function public.resultados_comunidade() to authenticated, service_role;
