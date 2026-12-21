-- ZenSpy: termo que vendeu vira palavra (ideia 78). O assinante aprova no painel ("➕ Termos que venderam" na faixa
-- da conta) e a ação fica na gestor_acoes como tipo 'palavra': os termos de pesquisa que venderam dentro da meta e
-- ainda não são palavra-chave. O Script v12 põe cada um em [exata] no grupo de anúncios onde ele mais vendeu.
-- Só troca a regra do tipo: nenhum dado muda ou some; pode rodar mais de uma vez. Roda depois do gestor_desfazer.sql.
alter table public.gestor_acoes drop constraint if exists gestor_acoes_tipo_check;
alter table public.gestor_acoes add constraint gestor_acoes_tipo_check
  check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento','desfazer','palavra'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_palavra_itens;
alter table public.gestor_acoes add constraint gestor_acoes_palavra_itens
  check (tipo <> 'palavra' or jsonb_array_length(itens) between 1 and 10);
