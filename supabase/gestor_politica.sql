-- ZenSpy: Reprovação avisa sozinha. O Script v7 do Google Ads manda, em toda execução, os anúncios ativos que o
-- Google reprovou ou limitou, e a função zenspy-gestor guarda na gestor_dias com rel = 'pol'
-- (campanha, corresp = status de aprovação, txt = tópicos da política, cliques = quantos anúncios).
-- Só libera o valor novo no rel; não cria tabela nem coluna. Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção), depois de supabase/gestor.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol'));
