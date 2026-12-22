-- ZenSpy: rede que só gasta. O Script v20 do Google Ads lê o custo, os cliques e as vendas dos últimos 30 dias por
-- campanha de pesquisa ativa e rede (busca do Google, parceiros de pesquisa, Display) e se parceiros e Display seguem
-- ligados; a função zenspy-gestor guarda na gestor_dias com rel = 'net' (txt = BUSCA, PARC ou DISP; corresp = 'P'
-- quando os parceiros estão ligados, 'D' quando a Display está, 'PD' os dois).
-- O botão "📡 Tirar os parceiros" (ou a Display) vira ação tipo 'desfazer' com o item 'parceiros' ou 'display', que a
-- tabela já aceita desde o gestor_desfazer.sql (o Script desliga a rede na campanha).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_rastreio.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras','net'));
