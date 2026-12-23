-- ZenSpy: radar das páginas no ar (ideia 112). O Script v26 do Google Ads já abre a página final de cada campanha
-- ativa (funil, gestor_funil.sql); quando o código da página muda, ele manda uma cópia enxuta (sem estilo, svg,
-- comentário e imagem embutida, até 150 mil letras, até 10 páginas) e a função zenspy-gestor guarda aqui, uma linha
-- por página. O painel passa a mesma régua do Radar da página (js/radar.js) e avisa o que costuma reprovar antes do
-- Google revisar. A página é a que o assinante já publica pra todo mundo; nada de senha ou cartão.
-- Cria só esta tabela; não mexe em outra e não apaga nada. Pode rodar mais de uma vez. Roda depois do gestor.sql.
create table if not exists public.gestor_paginas (
  email     text not null check (char_length(email) <= 255),
  url       text not null check (char_length(url) <= 160),
  hash      text not null check (hash ~ '^[0-9a-f]{32}$'),
  html      text not null check (char_length(html) <= 150000),
  campanhas text not null default '' check (char_length(campanhas) <= 500),
  mudou_em  timestamptz not null default now(),
  em        timestamptz not null default now(),
  primary key (email, url)
);
alter table public.gestor_paginas enable row level security;
revoke all on public.gestor_paginas from anon, authenticated;
grant select on public.gestor_paginas to authenticated;
grant all on public.gestor_paginas to service_role;
drop policy if exists "cliente ve suas paginas" on public.gestor_paginas;
create policy "cliente ve suas paginas" on public.gestor_paginas for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) and (select public.e_cliente()));
