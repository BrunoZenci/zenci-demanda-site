-- ZenSpy: gente fora do país. O Script v17 do Google Ads lê "Onde estavam as pessoas" (user_location_view, 14 dias) e
-- manda, por campanha ativa, o gasto com quem estava fora do local escolhido; a função zenspy-gestor guarda na
-- gestor_dias com rel = 'geo' (txt 'fora' e 'tudo', corresp = tipo de local da campanha).
-- O botão "📍 Só quem está no país" vira ação tipo 'desfazer' com o item 'presenca' (o Script v17 troca o local da
-- campanha pra Presença). Aparelho que só gasta: rel = 'dev' (txt = aparelho, 30 dias) e os itens sem_celular, sem_pc,
-- sem_tablet (o Script v17 põe ajuste de lance -100% nesse aparelho). Só libera os valores novos; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_funil.sql e supabase/gestor_desfazer.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_desfazer_itens;
alter table public.gestor_acoes add constraint gestor_acoes_desfazer_itens
  check (tipo <> 'desfazer' or (jsonb_array_length(campanhas) = 1 and jsonb_array_length(itens) between 1 and 4
    and itens <@ '["parceiros","display","palavras","presenca","sem_celular","sem_pc","sem_tablet"]'::jsonb));
