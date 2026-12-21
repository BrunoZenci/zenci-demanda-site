-- ZenSpy: Piloto automático em modo aprovação. O assinante aprova no painel uma ordem do dia (pausar
-- campanha, pausar palavra, pôr negativa, mexer no lance ou subir o orçamento) e ela fica aqui como "aprovada".
-- Na próxima execução do Script do Google Ads dele, a função zenspy-gestor entrega as aprovadas (estado
-- "enviada"), o Script aplica na conta com as travas dele e devolve o resultado ("aplicada" ou "falhou").
-- Aprovada que não sai em 3 dias vira "vencida" (os números mudaram). Nada aqui roda sem o clique do assinante.
-- Cada assinante vê, cria (só como "aprovada") e cancela (só enquanto "aprovada") as próprias linhas; só a
-- função (service role) muda o estado depois. Guarda só nomes de campanha e palavra, nada de senha ou cartão.
-- Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção).

create table if not exists public.gestor_acoes (
  id          bigint generated always as identity primary key,
  email       text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  criado_em   timestamptz not null default now(),
  produto     text not null check (char_length(produto) between 1 and 120),
  tipo        text not null check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento','desfazer','palavra')),
  campanhas   jsonb not null check (jsonb_typeof(campanhas) = 'array' and jsonb_array_length(campanhas) between 1 and 20),
  itens       jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) <= 20),
  pct         numeric(4,3) check (pct between -0.5 and 0.2),
  de          numeric(14,2) check (de >= 0),
  texto       text not null default '' check (char_length(texto) <= 300),
  estado      text not null default 'aprovada' check (estado in ('aprovada','enviada','aplicada','falhou','vencida')),
  enviado_em  timestamptz,
  aplicado_em timestamptz,
  resposta    text not null default '' check (char_length(resposta) <= 300),
  check (tipo <> 'orcamento' or (pct > 0 and de > 0)),
  check (tipo <> 'lance' or pct is not null),
  check (tipo not in ('pausar_kw','negativa','lance') or jsonb_array_length(itens) >= 1)
);
create index if not exists gestor_acoes_email_estado on public.gestor_acoes (email, estado);

alter table public.gestor_acoes enable row level security;
revoke all on public.gestor_acoes from anon, authenticated;
grant select, delete on public.gestor_acoes to authenticated;
-- o assinante só escolhe o que aprova; email, datas e estado vêm do padrão da tabela
grant insert (produto, tipo, campanhas, itens, pct, de, texto) on public.gestor_acoes to authenticated;
grant all on public.gestor_acoes to service_role;
drop policy if exists "cliente ve suas acoes" on public.gestor_acoes;
create policy "cliente ve suas acoes" on public.gestor_acoes for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
drop policy if exists "cliente aprova acao" on public.gestor_acoes;
create policy "cliente aprova acao" on public.gestor_acoes for insert to authenticated
  with check (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'aprovada'
    and enviado_em is null and aplicado_em is null and resposta = '' and (select public.e_cliente()));
drop policy if exists "cliente cancela acao aprovada" on public.gestor_acoes;
create policy "cliente cancela acao aprovada" on public.gestor_acoes for delete to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and estado = 'aprovada');
