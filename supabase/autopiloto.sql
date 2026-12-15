-- ZenSpy: Piloto automático do Google Ads (modo sugestão). Rodou em produção em 15/12/2026 com o sim do Bruno (conferido: travas e permissões ok).
-- Precisa antes: schema.sql v23 do robô (ads_conexoes, ads_campanhas) e supabase/comunidade.sql (contrib_atual).
-- Pode rodar mais de uma vez.

-- 1) Uso da função piloto-ads (limite por pessoa a cada 24h e registro do que foi aplicado na conta).
--    Só a função (service role) lê e escreve.
create table if not exists public.piloto_uso (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo    text not null check (tipo in ('ler', 'aplicar')),
  ops     integer not null default 0 check (ops between 0 and 100),
  em      timestamptz not null default now()
);
create index if not exists piloto_uso_user_em on public.piloto_uso (user_id, tipo, em desc);
alter table public.piloto_uso enable row level security;
revoke all on public.piloto_uso from anon, authenticated;

-- 2) Negativas da comunidade: os termos de pesquisa que os assinantes negativaram num produto e país.
--    Só entra quem marca, a cada envio, que aceita compartilhar (desligado por padrão).
--    Vai só: produto, país e o termo (já em minúsculas). Nada de conta, custo, palavra-chave ou e-mail.
--    No lugar de quem mandou fica o mesmo código anônimo do resultado da comunidade (contrib_atual).
--    Um termo só aparece pros outros quando 3 assinantes diferentes ou mais negativaram ele.
create table if not exists public.negativas_comunidade (
  contrib    text    not null,
  produto_id bigint  not null references public.produtos(id) on delete cascade,
  pais       char(2) not null,
  termo      text    not null check (char_length(termo) between 1 and 80),
  em         date    not null default current_date,
  primary key (contrib, produto_id, pais, termo)
);
create index if not exists negativas_comunidade_prod on public.negativas_comunidade (produto_id, pais);
alter table public.negativas_comunidade enable row level security;   -- sem policy: ninguém lê direto pelo site
revoke all on public.negativas_comunidade from anon, authenticated;

create or replace function public.compartilhar_negativas(p_produto bigint, p_pais text, p_termos text[])
returns int language plpgsql security definer
set search_path = public, extensions as $$
declare t text; n int := 0;
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  if p_pais is null or p_pais !~ '^[A-Z]{2}$' then raise exception 'pais invalido'; end if;
  if not exists (select 1 from public.produtos where id = p_produto) then raise exception 'produto desconhecido'; end if;
  if p_termos is null or cardinality(p_termos) > 30 then raise exception 'no maximo 30 termos'; end if;
  foreach t in array p_termos loop
    t := lower(regexp_replace(trim(coalesce(t, '')), '\s+', ' ', 'g'));
    continue when char_length(t) < 1 or char_length(t) > 80 or array_length(regexp_split_to_array(t, ' '), 1) > 10;
    insert into public.negativas_comunidade (contrib, produto_id, pais, termo)
    values (public.contrib_atual(), p_produto, p_pais, t)
    on conflict (contrib, produto_id, pais, termo) do update set em = current_date;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.compartilhar_negativas(bigint, text, text[]) from public, anon;
grant execute on function public.compartilhar_negativas(bigint, text, text[]) to authenticated;

-- o que os outros negativaram nesse produto e país (3 assinantes ou mais, últimos 120 dias)
create or replace function public.negativas_da_comunidade(p_produto bigint, p_pais text)
returns table (termo text, assinantes int) language sql stable security definer
set search_path = public as $$
  select n.termo, count(distinct n.contrib)::int
  from public.negativas_comunidade n
  where public.e_cliente() and n.produto_id = p_produto and n.pais = p_pais and n.em > current_date - 120
  group by n.termo having count(distinct n.contrib) >= 3
  order by 2 desc, 1 limit 100;
$$;
revoke all on function public.negativas_da_comunidade(bigint, text) from public, anon;
grant execute on function public.negativas_da_comunidade(bigint, text) to authenticated;

-- tirar tudo que eu mandei
create or replace function public.apagar_minhas_negativas()
returns int language plpgsql security definer
set search_path = public as $$
declare n int;
begin
  if coalesce(auth.jwt() ->> 'email', '') = '' then return 0; end if;
  delete from public.negativas_comunidade where contrib = public.contrib_atual();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.apagar_minhas_negativas() from public, anon;
grant execute on function public.apagar_minhas_negativas() to authenticated;
