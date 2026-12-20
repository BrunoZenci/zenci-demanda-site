-- ZenSpy: campanha direto na conta em um toque. No kit do produto, o assinante confere o que vai subir (campanha de
-- pesquisa PAUSADA, palavras, negativas, anúncio, sitelinks, frases de destaque, orçamento e lance na moeda da conta)
-- e aprova. O plano fica aqui como "aprovada"; na próxima execução do Script v4 da conta dele, a função
-- zenspy-gestor confere o plano de novo e entrega ("enviada"), o Script cria tudo de uma vez (tudo ou nada) e
-- devolve o resultado ("criada" ou "falhou"). Aprovada que não sai em 3 dias vira "vencida".
-- Cada assinante vê, cria (só como "aprovada") e cancela (só enquanto "aprovada") as próprias linhas; só a
-- função (service role) muda o estado depois. Guarda só o plano da campanha, nada de senha ou cartão.
-- Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção).

create table if not exists public.gestor_campanhas (
  id          bigint generated always as identity primary key,
  email       text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em   timestamptz not null default now(),
  produto     text not null check (char_length(produto) between 1 and 120),
  nome        text not null check (char_length(nome) between 1 and 120),
  plano       jsonb not null check (jsonb_typeof(plano) = 'object' and octet_length(plano::text) <= 30000),
  estado      text not null default 'aprovada' check (estado in ('aprovada','enviada','criada','falhou','vencida')),
  enviado_em  timestamptz,
  aplicado_em timestamptz,
  resposta    text not null default '' check (char_length(resposta) <= 300)
);
create index if not exists gestor_campanhas_email_estado on public.gestor_campanhas (email, estado);

alter table public.gestor_campanhas enable row level security;
revoke all on public.gestor_campanhas from anon, authenticated;
grant select, delete on public.gestor_campanhas to authenticated;
-- o assinante só escolhe o que aprova; email, datas e estado vêm do padrão da tabela
grant insert (produto, nome, plano) on public.gestor_campanhas to authenticated;
grant all on public.gestor_campanhas to service_role;
drop policy if exists "cliente ve suas campanhas" on public.gestor_campanhas;
create policy "cliente ve suas campanhas" on public.gestor_campanhas for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente aprova campanha" on public.gestor_campanhas;
create policy "cliente aprova campanha" on public.gestor_campanhas for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'aprovada'
    and enviado_em is null and aplicado_em is null and resposta = '' and (select public.e_cliente()));
drop policy if exists "cliente cancela campanha aprovada" on public.gestor_campanhas;
create policy "cliente cancela campanha aprovada" on public.gestor_campanhas for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'aprovada');
