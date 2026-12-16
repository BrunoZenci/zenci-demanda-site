-- ZenSpy: "Minhas contas" na conta do assinante (hoje fica so no navegador; com esta tabela sincroniza entre aparelhos).
-- APLICADO em producao em 16/12/2026 com o sim do Bruno (RLS ligado, 4 politicas, conferido).
-- O site le esta tabela (js/contas.js); se ela falhar, segue so no navegador.
-- Cada assinante ve e mexe so nas proprias linhas, como na mesa de testes (public.testes).
-- Guarda so anotacoes: apelido, ID do Google Ads, status, motivo do aviso, produto, gasto e resultado.
-- Nunca guarda senha, e-mail de login, cartao, proxy ou perfil de navegador: o site recusa e o banco tambem
-- (sem e-mail e sem sequencia de 13+ digitos dentro de "dados"). Pode rodar mais de uma vez.

create table if not exists public.contas_ads (
  email  text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  id     text not null check (char_length(id) between 2 and 40),
  dados  jsonb not null check (
           pg_column_size(dados) <= 4000
           and dados::text !~* '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}'
           and dados::text !~ '([0-9][ -]?){13,19}'),
  em     timestamptz not null default now(),
  primary key (email, id)
);
alter table public.contas_ads enable row level security;
drop policy if exists "cliente ve suas contas" on public.contas_ads;
create policy "cliente ve suas contas" on public.contas_ads for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "cliente anota conta" on public.contas_ads;
create policy "cliente anota conta" on public.contas_ads for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente muda conta" on public.contas_ads;
create policy "cliente muda conta" on public.contas_ads for update to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente apaga conta" on public.contas_ads;
create policy "cliente apaga conta" on public.contas_ads for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
grant select, insert, update, delete on public.contas_ads to authenticated;
grant all on public.contas_ads to service_role;
