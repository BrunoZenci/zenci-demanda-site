-- ZenSpy: negativas da comunidade (ideia 101). O assinante que aceita compartilha, de forma anônima, as
-- negativas de frase que o ZenSpy já aplicou na conta dele (Limpeza de termos, ideia 74: palavra solta que
-- gastou sem vender em 2+ termos). Quem vai testar o mesmo produto recebe no kit as palavras que 3+ assinantes
-- diferentes já pagaram clique pra descobrir, e elas entram no arquivo do Editor e na campanha direto na conta.
-- Vai só: produto e a palavra (1 ou 2 palavras, só letras, sem número, sem o nome do produto). Nada de e-mail,
-- conta do Google Ads, termo de pesquisa inteiro, custo ou campanha. O banco não confia no site: a função lê as
-- próprias ações aplicadas do assinante (gestor_acoes), não recebe palavra de fora. Cada linha leva o mesmo
-- código anônimo da comunidade (contrib_atual, supabase/comunidade.sql). Desligado por padrão; dá pra tirar tudo.
-- Ideia 102, no mesmo aceite: os termos de pesquisa que venderam dentro da meta e o ZenSpy pôs como palavra
-- (ideia 78, gestor_acoes tipo 'palavra' aplicada). Quem vai testar o produto recebe as buscas que venderam pra
-- 3+ assinantes diferentes. Só o termo (até 6 palavras, letras e números), sem custo, venda ou campanha.
-- Roda depois do comunidade.sql, do gestor_acoes.sql e do gestor_palavra.sql. Pode rodar mais de uma vez.
-- Não apaga nada que já existe.

create table if not exists public.negativas_comunidade (
  contrib    text   not null,
  produto_id bigint not null references public.produtos(id) on delete cascade,
  palavra    text   not null check (palavra ~ '^[a-z][a-z''&-]{1,19}( [a-z][a-z''&-]{1,19})?$'),
  em         date   not null default current_date,
  primary key (contrib, produto_id, palavra)
);
alter table public.negativas_comunidade enable row level security;   -- sem policy: ninguém lê direto pelo site
revoke all on public.negativas_comunidade from anon, authenticated;

create table if not exists public.palavras_comunidade (
  contrib    text   not null,
  produto_id bigint not null references public.produtos(id) on delete cascade,
  termo      text   not null check (termo ~ '^[a-z0-9][a-z0-9''&-]*( [a-z0-9''&-]+){0,5}$' and char_length(termo) between 3 and 80),
  em         date   not null default current_date,
  primary key (contrib, produto_id, termo)
);
alter table public.palavras_comunidade enable row level security;
revoke all on public.palavras_comunidade from anon, authenticated;

-- compartilha (ou atualiza) as negativas de frase aplicadas nos últimos 90 dias; devolve quantas entraram
create or replace function public.compartilhar_negativas()
returns int language plpgsql security definer
set search_path = public, extensions as $$
declare
  e text := lower(coalesce(auth.jwt() ->> 'email', ''));
  c text;
  n int;
begin
  if e = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  c := public.contrib_atual();
  delete from public.negativas_comunidade where em < current_date - 180;   -- palavra velha sai sozinha
  insert into public.negativas_comunidade (contrib, produto_id, palavra, em)
  select distinct c, p.id, w.palavra, current_date
  from public.gestor_acoes a
  join public.produtos p on lower(p.nome) = lower(a.produto)
  cross join lateral (select lower(trim(x)) as palavra from jsonb_array_elements_text(a.itens) x) w
  where a.email = e and a.tipo = 'negativa_frase' and a.estado = 'aplicada'
    and coalesce(a.aplicado_em, a.criado_em) > now() - interval '90 days'
    and w.palavra ~ '^[a-z][a-z''&-]{1,19}( [a-z][a-z''&-]{1,19})?$'
    and not exists (select 1 from regexp_split_to_table(lower(p.nome), '[^a-z0-9]+') t
                    where t <> '' and t = any (string_to_array(w.palavra, ' ')))
  on conflict (contrib, produto_id, palavra) do update set em = excluded.em;
  get diagnostics n = row_count;
  -- os termos que venderam e viraram palavra (ideia 102); o termo tem que citar o produto
  delete from public.palavras_comunidade where em < current_date - 180;
  insert into public.palavras_comunidade (contrib, produto_id, termo, em)
  select distinct c, p.id, w.termo, current_date
  from public.gestor_acoes a
  join public.produtos p on lower(p.nome) = lower(a.produto)
  cross join lateral (select regexp_replace(lower(trim(x)), '\s+', ' ', 'g') as termo from jsonb_array_elements_text(a.itens) x) w
  where a.email = e and a.tipo = 'palavra' and a.estado = 'aplicada'
    and coalesce(a.aplicado_em, a.criado_em) > now() - interval '90 days'
    and w.termo ~ '^[a-z0-9][a-z0-9''&-]*( [a-z0-9''&-]+){0,5}$' and char_length(w.termo) between 3 and 80
    and exists (select 1 from regexp_split_to_table(lower(p.nome), '[^a-z0-9]+') t
                where char_length(t) >= 3 and t = any (string_to_array(w.termo, ' ')))
  on conflict (contrib, produto_id, termo) do update set em = excluded.em;
  return n;
end $$;
revoke all on function public.compartilhar_negativas() from public, anon;
grant execute on function public.compartilhar_negativas() to authenticated;

-- tirar tudo que eu mandei (o consentimento pode ser retirado a qualquer hora)
create or replace function public.apagar_minhas_negativas()
returns int language plpgsql security definer
set search_path = public, extensions as $$
declare n int;
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' then return 0; end if;
  delete from public.negativas_comunidade where contrib = public.contrib_atual();
  get diagnostics n = row_count;
  delete from public.palavras_comunidade where contrib = public.contrib_atual();
  return n;
end $$;
revoke all on function public.apagar_minhas_negativas() from public, anon;
grant execute on function public.apagar_minhas_negativas() to authenticated;

-- o que a comunidade já descobriu pra um produto: palavra com 3+ assinantes diferentes nesse produto, e as
-- gerais (5+ assinantes em 2+ produtos), até 40, as mais repetidas primeiro
create or replace function public.negativas_comunidade(p_produto bigint)
returns table (palavra text, assinantes int, geral boolean)
language plpgsql stable security definer
set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.e_cliente() then return; end if;
  return query
  with prod as (
    select nc.palavra, count(distinct nc.contrib)::int as a from public.negativas_comunidade nc
    where nc.produto_id = p_produto group by nc.palavra having count(distinct nc.contrib) >= 3),
  ger as (
    select nc.palavra, count(distinct nc.contrib)::int as a from public.negativas_comunidade nc
    group by nc.palavra having count(distinct nc.contrib) >= 5 and count(distinct nc.produto_id) >= 2)
  select x.palavra, x.a, x.g from (
    select prod.palavra, prod.a, false as g from prod
    union all
    select ger.palavra, ger.a, true from ger where not exists (select 1 from prod where prod.palavra = ger.palavra)
  ) x order by x.g, x.a desc, x.palavra limit 40;
end $$;
revoke all on function public.negativas_comunidade(bigint) from public, anon;
grant execute on function public.negativas_comunidade(bigint) to authenticated, service_role;

-- as buscas que venderam pra 3+ assinantes diferentes nesse produto, até 20, as mais repetidas primeiro
create or replace function public.palavras_comunidade(p_produto bigint)
returns table (termo text, assinantes int)
language plpgsql stable security definer
set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.e_cliente() then return; end if;
  return query
  select pc.termo, count(distinct pc.contrib)::int from public.palavras_comunidade pc
  where pc.produto_id = p_produto group by pc.termo having count(distinct pc.contrib) >= 3
  order by 2 desc, 1 limit 20;
end $$;
revoke all on function public.palavras_comunidade(bigint) from public, anon;
grant execute on function public.palavras_comunidade(bigint) to authenticated, service_role;
