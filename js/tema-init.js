// Aplica o tema salvo antes da pintura, pra nao piscar. Fica fora do HTML por causa da CSP.
try{if(localStorage.getItem("zs_tema")==="claro")document.documentElement.dataset.tema="claro"}catch(e){}
// Quem ja entrou (sessao salva ou voltando do link do e-mail) ve o painel "abrindo o radar" desde o primeiro quadro,
// e nao a pagina de venda piscando enquanto a conta e conferida. Se a conta nao passar, o auth.js volta pra venda.
(function(){try{
  var ok=/(^#|&)access_token=/.test(location.hash)||/[?&]code=/.test(location.search);
  for(var i=0;!ok&&i<localStorage.length;i++)ok=/^sb-.+-auth-token$/.test(localStorage.key(i)||"");
  if(ok&&location.hash!=="#demo")document.documentElement.classList.add("entrando","carregando");
}catch(e){}})();
