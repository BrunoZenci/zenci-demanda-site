-- ZenSpy: negativa que bloqueia palavra ou busca que vendeu (ideia 119). O Script v28 do Google Ads manda, por
-- campanha de pesquisa ativa, as negativas da campanha e das listas compartilhadas ligadas a ela; a função
-- zenspy-gestor guarda na gestor_dias com rel = 'neg' (txt = negativa, corresp = "E|C", "P|L", "B|C"...).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Ideia 120: o Script v28 também manda quantos sitelinks, frases de destaque e snippets cada campanha usa (rel 'rec',
-- txt = 'sl'/'co'/'sn'/'pr', imp = quantos) e aplica a ação nova tipo 'recurso' (frases de destaque que faltam,
-- itens "CO|texto", até 6; ou, ideia 121, o preço dos pacotes, itens "PR|título|descrição|preço", de 3 a 6;
-- uma campanha por ação).
-- Roda depois de supabase/gestor_comissao.sql e de supabase/gestor_trocatitulo.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net','qs','tit','apa','val','neg','rec'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_tipo_check;
alter table public.gestor_acoes add constraint gestor_acoes_tipo_check
  check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento','desfazer','palavra','titulo','recurso'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_recurso_itens;
alter table public.gestor_acoes add constraint gestor_acoes_recurso_itens
  check (tipo <> 'recurso' or (jsonb_array_length(itens) between 1 and 6 and jsonb_array_length(campanhas) = 1));
