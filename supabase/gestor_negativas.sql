-- ZenSpy: negativa que bloqueia palavra ou busca que vendeu (ideia 119). O Script v28 do Google Ads manda, por
-- campanha de pesquisa ativa, as negativas da campanha e das listas compartilhadas ligadas a ela; a função
-- zenspy-gestor guarda na gestor_dias com rel = 'neg' (txt = negativa, corresp = "E|C", "P|L", "B|C"...).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_comissao.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs','tit','apa','val','neg'));
