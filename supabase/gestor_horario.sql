-- ZenSpy: horário que só gasta. O Script v18 do Google Ads lê o custo, os cliques e as vendas dos últimos 30 dias por
-- campanha ativa e faixa do dia (madrugada, manhã, tarde, noite, no fuso da conta) e se a campanha já tem programação
-- de anúncios; a função zenspy-gestor guarda na gestor_dias com rel = 'hor' (txt = faixa, corresp = 'agenda').
-- O botão "🕒 Tirar a madrugada" (ou manhã, tarde, noite) vira ação tipo 'desfazer' com o item sem_madrugada,
-- sem_manha, sem_tarde ou sem_noite (o Script v18 põe a programação de anúncios sem essa faixa, todos os dias).
-- Só libera os valores novos; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_forapais.sql.
alter table public.gestor_dias drop constraint if exists gestor_dias_rel_check;
alter table public.gestor_dias add constraint gestor_dias_rel_check check (rel in ('kw','termo','camp','env','pol','mud','lnk','geo','dev','hor'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_desfazer_itens;
alter table public.gestor_acoes add constraint gestor_acoes_desfazer_itens
  check (tipo <> 'desfazer' or (jsonb_array_length(campanhas) = 1 and jsonb_array_length(itens) between 1 and 4
    and itens <@ '["parceiros","display","palavras","presenca","sem_celular","sem_pc","sem_tablet","sem_madrugada","sem_manha","sem_tarde","sem_noite"]'::jsonb));
