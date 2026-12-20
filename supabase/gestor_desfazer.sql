-- ZenSpy: desfazer o que o Google mudou sozinho. O assinante aprova no painel (↩️ Desfazer na faixa "O Google mexeu
-- sozinho") e a ação fica na gestor_acoes como tipo 'desfazer': uma campanha e o que voltar (parceiros de pesquisa,
-- rede de Display, palavras que a recomendação aplicada sozinha criou nos últimos 14 dias). Só o Script v10 recebe.
-- Não apaga nada; pode rodar mais de uma vez. Roda depois do gestor_limpeza.sql.
alter table public.gestor_acoes drop constraint if exists gestor_acoes_tipo_check;
alter table public.gestor_acoes add constraint gestor_acoes_tipo_check
  check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento','desfazer'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_desfazer_itens;
alter table public.gestor_acoes add constraint gestor_acoes_desfazer_itens
  check (tipo <> 'desfazer' or (jsonb_array_length(campanhas) = 1 and jsonb_array_length(itens) between 1 and 3
    and itens <@ '["parceiros","display","palavras"]'::jsonb));
