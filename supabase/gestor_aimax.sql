-- ZenSpy: desligar o AI Max na conta (ideia 97). Quando a faixa da conta mostra que o AI Max gasta sem vender ou vende
-- acima da comissão (ideia 95, Script v25), o botão "🤖 Desligar o AI Max" vira ação tipo 'desfazer' com o item
-- 'sem_aimax', uma campanha por ação e sem outro item junto. O Script v25 desliga o AI Max para Pesquisa nessa campanha
-- (e, se estiverem ligadas, a personalização de texto e a expansão de URL, que o Google pede desligar junto).
-- Só libera o valor novo; não cria tabela nem coluna, não apaga nada. Pode rodar mais de uma vez.
-- Roda depois de supabase/gestor_horario.sql.
alter table public.gestor_acoes drop constraint if exists gestor_acoes_desfazer_itens;
alter table public.gestor_acoes add constraint gestor_acoes_desfazer_itens
  check (tipo <> 'desfazer' or (jsonb_array_length(campanhas) = 1 and jsonb_array_length(itens) between 1 and 4
    and itens <@ '["parceiros","display","palavras","presenca","sem_celular","sem_pc","sem_tablet","sem_madrugada","sem_manha","sem_tarde","sem_noite","sem_aimax"]'::jsonb
    and (not itens ? 'sem_aimax' or jsonb_array_length(itens) = 1)));
