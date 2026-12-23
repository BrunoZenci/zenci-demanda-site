-- ZenSpy: onde quem escala acabou de entrar (ideia 104, js/veteranos.js).
-- Lê só a tabela anuncios (o que o robô já guarda a cada coleta) e devolve, por produto, os sites que entraram na
-- última coleta do produto e que já pagam clique há 14+ dias em OUTRO produto e seguem no ar.
-- Mesma regra do site: "no ar" = visto até 3 dias antes da última coleta do produto; loja genérica (no ar em 12+
-- produtos) fica de fora. Roda como quem chama (security invoker): vale a mesma política de leitura da tabela
-- anuncios (só assinante). Não grava nada. Pode rodar mais de uma vez. Custo zero (Supabase grátis).

create or replace function public.veteranos_entraram()
returns table (produto_id bigint, pais text, dominio text, desde date, veterano_de int, dias_veterano int)
language sql stable security invoker
set search_path = public as $$
  with a as (
    select an.produto_id, an.pais, lower(trim(an.dominio)) as dominio, an.data
    from public.anuncios an
    where an.data > current_date - 150 and coalesce(trim(an.dominio), '') <> ''
  ),
  ult as (select a.produto_id, max(a.data) as u from a group by a.produto_id),
  pd as (
    select a.dominio, a.produto_id, min(a.data) as prim, max(a.data) as ultd,
           string_agg(distinct trim(a.pais), ',' order by trim(a.pais)) as paises
    from a group by a.dominio, a.produto_id
  ),
  noar as (
    select pd.*, ult.u from pd join ult using (produto_id)
    where pd.ultd >= ult.u - 3
  ),
  lojas as (select noar.dominio from noar group by noar.dominio having count(*) >= 12),
  vet as (
    select noar.dominio, noar.produto_id, (noar.ultd - noar.prim) as span from noar
    where noar.ultd - noar.prim >= 14 and noar.dominio not in (select dominio from lojas)
  )
  select n.produto_id, n.paises, n.dominio, n.prim,
         count(v.produto_id)::int, max(v.span)::int
  from noar n
  join vet v on v.dominio = n.dominio and v.produto_id <> n.produto_id
  where n.prim >= n.u - 3
  group by n.produto_id, n.paises, n.dominio, n.prim
  order by n.prim desc
  limit 300;
$$;
revoke all on function public.veteranos_entraram() from public, anon;
grant execute on function public.veteranos_entraram() to authenticated, service_role;
