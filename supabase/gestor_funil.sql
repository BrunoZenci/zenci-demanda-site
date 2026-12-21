-- ZenSpy: Funil fora do ar. O Script v11 do Google Ads abre, em toda execução, a página final de cada campanha ativa
-- e, 1x por dia, segue o link de afiliado dela até o fim; a função zenspy-gestor guarda na gestor_dias com rel = 'lnk'
-- (campanha, txt = página e host do link, corresp = estado, cliques = conferências ruins seguidas, imp e conv = códigos).
-- Só libera o valor novo no rel; não cria tabela nem coluna e não apaga nada. Pode rodar mais de uma vez.
-- Rodar depois de supabase/gestor_mudancas.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk'));
