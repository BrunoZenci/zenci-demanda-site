-- ZenSpy: reembolso desfaz a venda no Google Ads. Nutra tem 10%+ de reembolso; a venda que voltou continua contando
-- no Google, o lance aprende com ela e o custo por venda do Google fica melhor que o lucro real.
-- O reembolso chega pelo mesmo postback (BuyGoods manda {CONV_TYPE}) ou pelo relatório da rede lido na Ponte.
-- Aqui ele acha a venda (pelo pedido, senão pelo clique e o valor mais parecido):
--   venda ainda "nova" (não subiu) vira "reembolsada" e nunca vai pro Google;
--   venda que já subiu ganha ajuste "pedido": o Script v14 manda a retratação (RETRACT) na ação "ZenSpy - Compra".
-- Guarda só a hora do reembolso. Roda depois do gestor_vendas.sql. Pode rodar mais de uma vez. Não apaga nada.

alter table public.gestor_vendas add column if not exists reemb_em timestamptz;
alter table public.gestor_vendas add column if not exists ajuste text not null default '';
alter table public.gestor_vendas add column if not exists ajuste_em timestamptz;
alter table public.gestor_vendas add column if not exists ajuste_resp text not null default '';
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.gestor_vendas'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%estado%' and pg_get_constraintdef(oid) ilike '%subiu%' loop
    execute format('alter table public.gestor_vendas drop constraint %I', c);
  end loop;
end $$;
alter table public.gestor_vendas add constraint gestor_vendas_estado_ck
  check (estado in ('nova','enviada','subiu','falhou','reembolsada'));
alter table public.gestor_vendas drop constraint if exists gestor_vendas_ajuste_ck;
alter table public.gestor_vendas add constraint gestor_vendas_ajuste_ck
  check (ajuste in ('','pedido','enviado','retirada','falhou') and char_length(ajuste_resp) <= 300);
create index if not exists gestor_vendas_email_ajuste on public.gestor_vendas (email, ajuste) where ajuste <> '';

-- acha a venda de cada reembolso e marca. itens: [{clique, pedido, valor, hora}], até 500.
-- Só o service_role chama esta (postback); o assinante chama marcar_reembolsos, que usa o e-mail do login.
create or replace function public.marcar_reembolso_de(mail text, itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  it jsonb; v record; n_nova int := 0; n_ajuste int := 0; n_nao int := 0; n_ja int := 0;
  cl text; pe text; va numeric; ho timestamptz;
begin
  mail := lower(coalesce(mail, ''));
  if mail = '' or jsonb_typeof(itens) <> 'array' then return jsonb_build_object('erro', 'sem dados'); end if;
  for it in select * from jsonb_array_elements(itens) limit 500 loop
    cl := coalesce(it ->> 'clique', ''); pe := left(coalesce(it ->> 'pedido', ''), 100);
    va := case when coalesce(it ->> 'valor', '') ~ '^[0-9]+(\.[0-9]+)?$' then abs((it ->> 'valor')::numeric) else null end;
    begin ho := (it ->> 'hora')::timestamptz; exception when others then ho := now(); end;
    if ho is null or ho > now() + interval '1 day' then ho := now(); end if;
    if cl !~ '^[A-Za-z0-9_-]{20,256}$' then cl := ''; end if;
    if cl = '' and pe = '' then n_nao := n_nao + 1; continue; end if;
    select id, estado, reemb_em into v from public.gestor_vendas g
      where g.email = mail and g.estado <> 'reembolsada' and g.reemb_em is null and g.hora <= ho + interval '1 day'
        and ((pe <> '' and g.pedido = pe) or (cl <> '' and g.clique = cl))
      order by (pe <> '' and g.pedido = pe) desc, abs(coalesce(g.valor, 0) - coalesce(va, coalesce(g.valor, 0))) asc, g.hora desc
      limit 1;
    if not found then
      if exists (select 1 from public.gestor_vendas g where g.email = mail and g.reemb_em is not null
        and ((pe <> '' and g.pedido = pe) or (cl <> '' and g.clique = cl))) then n_ja := n_ja + 1; else n_nao := n_nao + 1; end if;
      continue;
    end if;
    if v.estado = 'nova' then
      update public.gestor_vendas set estado = 'reembolsada', reemb_em = ho, resposta = 'Reembolsada antes de subir: não foi pro Google.' where id = v.id;
      n_nova := n_nova + 1;
    elsif v.estado in ('enviada', 'subiu') then
      update public.gestor_vendas set reemb_em = ho, ajuste = 'pedido', ajuste_em = null, ajuste_resp = '' where id = v.id;
      n_ajuste := n_ajuste + 1;
    else
      update public.gestor_vendas set reemb_em = ho where id = v.id;
      n_ja := n_ja + 1;
    end if;
  end loop;
  return jsonb_build_object('fora', n_nova, 'retirar', n_ajuste, 'ja', n_ja, 'nao_achou', n_nao);
end $$;
revoke all on function public.marcar_reembolso_de(text, jsonb) from public, anon, authenticated;
grant execute on function public.marcar_reembolso_de(text, jsonb) to service_role;

create or replace function public.marcar_reembolsos(itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if mail = '' or not public.e_cliente() then raise exception 'sem acesso'; end if;
  return public.marcar_reembolso_de(mail, itens);
end $$;
revoke all on function public.marcar_reembolsos(jsonb) from public, anon;
grant execute on function public.marcar_reembolsos(jsonb) to authenticated;
