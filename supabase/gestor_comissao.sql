-- ZenSpy: comissão de verdade de cada produto (ideia 115). O Script v27 do Google Ads lê, por campanha, as vendas e
-- o valor da ação "ZenSpy - Compra" nos últimos 30 dias; a função zenspy-gestor guarda na gestor_dias com
-- rel = 'val' (txt 'compra', conv = vendas, custo = valor das vendas na moeda da conta).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_aparece.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs','tit','apa','val'));
