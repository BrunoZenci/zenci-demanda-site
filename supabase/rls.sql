-- ZenSpy: o que falta no banco para a compra liberar o acesso sozinha (webhook da Kiwify).
--
-- ATENCAO: as travas de acesso (RLS) ja estao aplicadas e documentadas no repositorio do robo,
-- em supabase/schema.sql (v9 a v11): cliente ativo + nao vencido + aparelho valido (limite de 2),
-- conferido uma vez por consulta. NAO recrie as policies com outra funcao: isso desliga o limite
-- de aparelhos. Este arquivo so adiciona o que o webhook precisa. Pode rodar mais de uma vez.

-- 1) avisos ja processados (a Kiwify reenvia; o mesmo pedido+evento so vale uma vez). Sem acesso pelo site.
create table if not exists public.kiwify_eventos (
  order_id    text not null,
  evento      text not null,
  email       text,
  recebido_em timestamptz not null default now(),
  primary key (order_id, evento)
);
alter table public.kiwify_eventos add column if not exists email text;
alter table public.kiwify_eventos enable row level security;   -- sem policy = so a service role
revoke all on public.kiwify_eventos from anon, authenticated;

-- 2) plano do cliente (preenchido pelo webhook; ajuda no suporte)
alter table public.clientes add column if not exists plano text;

-- 3) pedidos: o e-mail vem do token de login, nao do navegador
alter table public.pedidos alter column email set default lower(auth.jwt() ->> 'email');

-- 4) procura mes a mes (ultimos 12 meses do Google Ads): base do "escalando / em queda" no dossie.
--    O robo preenche; o site le "mensal" junto da lista. Mesmo bloco do v13 em supabase/schema.sql do robo.
alter table public.produtos add column if not exists mensal jsonb;
alter table public.produtos add column if not exists mensal_paises jsonb;
