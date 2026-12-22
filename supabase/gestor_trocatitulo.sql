-- ZenSpy: título fraco trocado na conta (ideia 90). O assinante aprova no painel ("✍️ Trocar na conta" no aviso de
-- textos que o Google quase não mostra) e a ação fica na gestor_acoes como tipo 'titulo': cada item é
-- "id do anúncio|H ou D|texto que sai|texto que entra", no máximo 3. O Script v23 troca só esses textos soltos no
-- anúncio responsivo; o resto do anúncio fica igual.
-- Só troca a regra do tipo: nenhum dado muda ou some; pode rodar mais de uma vez. Roda depois do gestor_palavra.sql.
alter table public.gestor_acoes drop constraint if exists gestor_acoes_tipo_check;
alter table public.gestor_acoes add constraint gestor_acoes_tipo_check
  check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento','desfazer','palavra','titulo'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_titulo_itens;
alter table public.gestor_acoes add constraint gestor_acoes_titulo_itens
  check (tipo <> 'titulo' or (jsonb_array_length(itens) between 1 and 3 and jsonb_array_length(campanhas) = 1));
