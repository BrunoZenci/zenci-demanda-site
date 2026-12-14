-- ZenSpy: acesso por IA (Claude, ChatGPT e outros apps que falam MCP).
-- O assinante cria uma chave no site; o app de IA chama a funcao zenspy-ia com essa chave no endereco.
-- A funcao so devolve o que o assinante ja ve no painel (produtos ativos, palavras e anuncios),
-- e so enquanto o cadastro dele estiver ativo e nao vencido. Pode rodar mais de uma vez.
-- RODAR SO COM O SIM DO BRUNO (banco de producao).

create table if not exists public.chaves_ia (
  id        bigserial primary key,
  hash      text not null unique,          -- sha256 da chave; a chave em si nunca fica no banco
  email     text not null,
  fim       text not null,                 -- ultimos 4 caracteres, pra pessoa reconhecer qual e qual
  criado_em timestamptz not null default now(),
  usado_em  timestamptz
);
create index if not exists chaves_ia_email on public.chaves_ia (lower(email));

alter table public.chaves_ia enable row level security;
revoke all on public.chaves_ia from anon, authenticated;
-- o site so ve as colunas de exibicao (nunca o hash) e pode apagar as proprias
grant select (id, fim, criado_em, usado_em) on public.chaves_ia to authenticated;
grant delete on public.chaves_ia to authenticated;

drop policy if exists "cliente ve suas chaves ia" on public.chaves_ia;
create policy "cliente ve suas chaves ia" on public.chaves_ia for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente apaga suas chaves ia" on public.chaves_ia;
create policy "cliente apaga suas chaves ia" on public.chaves_ia for delete to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- cria uma chave nova e devolve ela UMA vez (no banco fica so o hash). Ate 3 por assinante.
create or replace function public.criar_chave_ia()
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  chave text;
begin
  if mail = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  if (select count(*) from public.chaves_ia where lower(email) = mail) >= 3 then
    raise exception 'limite de 3 chaves: apaga uma antes de criar outra';
  end if;
  chave := 'zs_' || encode(gen_random_bytes(24), 'hex');
  insert into public.chaves_ia (hash, email, fim)
  values (encode(digest(chave, 'sha256'), 'hex'), mail, right(chave, 4));
  return chave;
end $$;
revoke all on function public.criar_chave_ia() from public, anon;
grant execute on function public.criar_chave_ia() to authenticated;
