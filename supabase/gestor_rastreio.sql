-- ZenSpy: rastreio da venda conferido sozinho. O Script v19 do Google Ads manda se a marcação automática está ligada
-- e as ações de conversão ativas (categoria, se é principal, tipo e quanto somaram na coluna Conversões em 30 dias);
-- a função zenspy-gestor guarda na gestor_dias com rel = 'ras' e campanha = '__conta'.
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_horario.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor','ras'));
