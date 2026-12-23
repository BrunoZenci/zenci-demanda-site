// Endereco do projeto Supabase e a chave publica (anon).
// A chave anon pode ficar publica: o banco so libera dados para clientes cadastrados.
window.ZENCI_CONFIG = {
  url: "https://ixyjsyuyheyjpumkllrf.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml4eWpzeXV5aGV5anB1bWtsbHJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3OTEwNzMsImV4cCI6MjExMTM2NzA3M30.fbJgd-ic3tDRvxu7eYFaDPDi6b6QjYSo8HpBBrXLMS0"
,
  // false = so entra quem a compra (webhook da Kiwify) ja cadastrou. Ligue depois de publicar o webhook.
  criarUsuario: false,
  // true depois que o e-mail de acesso passar a mandar o codigo de 6 digitos ({{ .Token }})
  codigoNoEmail: true,
  // Links de checkout da Kiwify. Vazio = o botao abre o WhatsApp com o plano escolhido.
  checkout: {
    mensal: "https://pay.kiwify.com.br/RVGhIe5",
    semestral: "https://pay.kiwify.com.br/CePskzc",
    anual: "https://pay.kiwify.com.br/XzEp0qt"
  },
  // Faixa dos fundadores. cupom vazio = faixa escondida.
  fundador: {
    cupom: "",
    texto: "use o cupom {cupom} no plano mensal e paga R$ 37 por mês. Só para os 50 primeiros."
  },
  // Resumo por e-mail depois de cada coleta: true depois que o envio estiver configurado (RESEND_API_KEY no robo).
  // false = o botao de ligar/desligar fica escondido.
  resumoEmail: true,
  // Acesso por IA (Claude/ChatGPT via MCP). true SO depois de rodar supabase/ia.sql e publicar a funcao zenspy-ia.
  ia: true,
  // Login do ZenSpy no app de IA (sem chave). true SO depois de ligar o OAuth Server no Supabase
  // (Authorization Path /autorizar.html, registro dinamico ligado) e publicar a funcao zenspy-ia nova.
  iaLogin: true,
  // Busca automatica do video review (funcao zenspy-video). true SO depois de publicar a funcao e por a
  // YOUTUBE_API_KEY nos segredos do Supabase. false = so o botao de procurar no YouTube (na demo aparece sempre).
  videoAuto: false,
  // Gestor de tráfego automático (Script do Google Ads -> função zenspy-gestor -> Piloto). true SÓ depois de rodar
  // supabase/gestor.sql e publicar a função zenspy-gestor (Verify JWT desligado). false = só o .csv (na demo aparece).
  gestorAuto: true,
  // Piloto automático (aplicar a ordem do dia na conta depois que o assinante aprova). true SÓ depois de rodar
  // supabase/gestor_acoes.sql e publicar a zenspy-gestor nova. false = a faixa da conta só lê.
  pilotoAuto: true,
  // Campanha direto na conta (o script v4 cria a campanha do kit, pausada, depois que o assinante aprova). true SÓ
  // depois de rodar supabase/gestor_campanhas.sql e publicar a zenspy-gestor nova. false = só o arquivo do Editor.
  campanhaAuto: true,
  // Vendas voltam sozinhas (postback da rede ou relatório -> script v5 sobe como conversão off-line). true SÓ depois
  // de rodar supabase/gestor_vendas.sql e publicar a zenspy-gestor nova. false = só o arquivo da ponte.
  vendasAuto: true,
  // Freio automático (o script v6 pausa sozinho as campanhas do produto quando o prejuízo chega na trava). true SÓ
  // depois de rodar supabase/gestor_freios.sql e publicar a zenspy-gestor nova. false = a trava só vira ordem do dia.
  freioAuto: true,
  // Acelerador automático (o script v13 sobe o orçamento sozinho, até o teto, enquanto os 3 últimos dias vendem dentro da
  // meta e a campanha perde busca por orçamento). true SÓ depois de rodar supabase/gestor_acelerador.sql e publicar a
  // zenspy-gestor nova. false = a ordem do dia segue dizendo quando escalar.
  acelAuto: true,
  // Meta de CPA automática (ideia 80): depois de supabase/gestor_meta.sql e da função zenspy-gestor com metas (Script v15).
  metaAuto: true,
  // Reprovação avisa sozinha (o script v7 manda os anúncios que o Google reprovou ou limitou; a faixa da conta mostra e
  // abre o Socorro). true SÓ depois de rodar supabase/gestor_politica.sql e publicar a zenspy-gestor nova.
  polAuto: true,
  // O Google mexeu sozinho (o script v8 manda o que recomendação automática, regra ou equipe do Google mudou na conta
  // nos últimos 14 dias; a faixa da conta mostra). true SÓ depois de rodar supabase/gestor_mudancas.sql e publicar a
  // zenspy-gestor nova.
  mudAuto: true,
  // Gente fora do país (script v17 lê onde estavam as pessoas; a faixa da conta mostra o gasto de fora e o botão troca
  // o local pra Presença). true SÓ depois de rodar supabase/gestor_forapais.sql e publicar a zenspy-gestor nova.
  geoAuto: true,
  // Horário que só gasta (script v18 lê o gasto por faixa do dia; a faixa da conta mostra a faixa sem venda e o botão põe
  // a programação de anúncios sem ela). true SÓ depois de rodar supabase/gestor_horario.sql e publicar a zenspy-gestor nova.
  horAuto: true,
  rasAuto: true,
  // Rede que só gasta (script v20 lê o gasto por rede; a faixa da conta mostra parceiros de pesquisa ou Display sem venda e o
  // botão desliga na campanha). true SÓ depois de rodar supabase/gestor_redes.sql e publicar a zenspy-gestor nova.
  netAuto: true,
  qsAuto: true,
  titAuto: true,
  // Campanha que não aparece (script v24 manda o status do Google por campanha). true SÓ depois de rodar
  // supabase/gestor_aparece.sql e publicar a zenspy-gestor com V24.
  apaAuto: true,
  funAuto: true,
  pagAuto: true,     // radar das páginas no ar (ideia 112): supabase/gestor_paginas.sql + função zenspy-gestor nova
  comAuto: true,     // comissão de verdade de cada produto (ideia 115): Script v27 (rel 'val') ou postback; supabase/gestor_comissao.sql
  // Radio ZenSpy (synthwave gerada no navegador). false = some com o botao.
  radio: true,
  // true = toca sozinho no primeiro toque na pagina, ate pra quem nunca ligou. false = so quando a pessoa liga.
  radioSozinho: false
};
