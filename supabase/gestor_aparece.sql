-- ZenSpy: campanha que não aparece, lida sozinha (ideia 91). O Script v24 do Google Ads manda, por campanha de
-- pesquisa ativa, o status principal que o Google dá, os motivos, impressões e custo de 7 dias e quantas palavras
-- estão com volume de pesquisa baixo, abaixo do lance da primeira página ou reprovadas; a função zenspy-gestor guarda
-- na gestor_dias com rel = 'apa' (txt = motivos, corresp = "status|palavras|reprovadas").
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_titulos.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs','tit','apa'));
