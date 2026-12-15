-- Login do ZenSpy no app de IA (OAuth do Supabase Auth). Rodar SO COM O SIM DO BRUNO, junto com:
--  1) Authentication > OAuth Server: ligar, Authorization Path = /autorizar.html, ligar o registro dinamico
--     (o Claude e o ChatGPT se cadastram sozinhos; a tela do ZenSpy mostra o nome do app e pra onde volta).
--  2) publicar a funcao zenspy-ia nova (Verify JWT segue DESLIGADO) e trocar iaLogin pra true no config.js.
-- Sem custo: o OAuth Server esta em todos os planos; quem entra pelo app conta como o mesmo usuario (MAU).
--
-- Por que este SQL: o login do app de IA cria uma sessao no Supabase Auth (auth.sessions com oauth_client_id).
-- Sem isto, o limite de 2 aparelhos apagaria a sessao do app (e o Claude perderia o acesso a cada login
-- novo no celular) ou o app ocuparia a vaga de um aparelho. O app de IA nao conta como aparelho.
create or replace function public.limitar_aparelhos()
returns boolean language plpgsql security definer
set search_path = public, auth as $$
declare
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  uid uuid := auth.uid();
  lim int;
begin
  if sid is null or uid is null then return false; end if;
  if not exists (select 1 from auth.sessions where id = sid and user_id = uid) then return false; end if;
  select coalesce(max(c.aparelhos), 2) into lim from public.clientes c
   where lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''));
  -- fica a sessao atual + as (lim - 1) outras usadas mais recentemente; sessoes de app de IA nao contam
  delete from auth.sessions s
   where s.user_id = uid and s.id <> sid and s.oauth_client_id is null
     and s.id not in (select x.id from auth.sessions x
                       where x.user_id = uid and x.id <> sid and x.oauth_client_id is null
                       order by coalesce(x.refreshed_at, x.updated_at, x.created_at) desc
                       limit greatest(lim - 1, 0));
  return true;
end $$;

revoke all on function public.limitar_aparelhos() from public, anon;
grant execute on function public.limitar_aparelhos() to authenticated;
