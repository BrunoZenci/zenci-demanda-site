-- ZenSpy: índice de qualidade lido sozinho. O Script v21 do Google Ads lê a nota (1 a 10) e as 3 partes (CTR
-- esperada, relevância do anúncio, experiência na página) de cada palavra ativa que gastou nos últimos 30 dias, com o
-- custo, os cliques e as vendas; a função zenspy-gestor guarda na gestor_dias com rel = 'qs' (txt = palavra,
-- corresp = "nota|ctr relevância página", 1 abaixo da média, 2 na média, 3 acima, 0 sem dado).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_redes.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs'));
