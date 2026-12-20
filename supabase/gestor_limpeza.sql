-- Limpeza de termos (ideia 74): a gestor_acoes passa a aceitar o tipo 'negativa_frase' (palavra solta que gastou sem
-- vender em 2+ termos). Só troca a regra do tipo: nenhum dado muda ou some. Roda depois do gestor_acoes.sql.
alter table public.gestor_acoes drop constraint if exists gestor_acoes_tipo_check;
alter table public.gestor_acoes add constraint gestor_acoes_tipo_check
  check (tipo in ('pausar_camp','pausar_kw','negativa','negativa_frase','lance','orcamento'));
alter table public.gestor_acoes drop constraint if exists gestor_acoes_frase_itens;
alter table public.gestor_acoes add constraint gestor_acoes_frase_itens
  check (tipo <> 'negativa_frase' or jsonb_array_length(itens) between 1 and 10);
