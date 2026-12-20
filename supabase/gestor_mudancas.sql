-- ZenSpy: O Google mexeu sozinho. O Script v8 do Google Ads lê o histórico de alterações (change_event) dos últimos
-- 14 dias e manda só o que não foi o assinante (recomendação aplicada sozinha ou na aba Recomendações, regra automática,
-- equipe do Google); a função zenspy-gestor guarda na gestor_dias com rel = 'mud'
-- (dia = dia da mudança, campanha, corresp = quem, txt = recurso|operação|campos, cliques = quantas iguais).
-- Só libera o valor novo no rel; não cria tabela nem coluna. Pode rodar mais de uma vez.
-- RODAR SÓ COM O SIM DO BRUNO (banco de produção), depois de supabase/gestor_politica.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud'));
