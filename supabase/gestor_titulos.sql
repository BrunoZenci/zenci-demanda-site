-- ZenSpy: títulos fracos lidos sozinhos. O Script v22 do Google Ads lê quantas vezes o Google mostrou cada título e
-- descrição dos anúncios responsivos ativos nos últimos 30 dias (os 8 anúncios que mais apareceram); a função
-- zenspy-gestor guarda na gestor_dias com rel = 'tit' (txt = texto, corresp = "id do anúncio|H ou D|1 se fixado",
-- imp = impressões).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_qualidade.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs','tit'));
