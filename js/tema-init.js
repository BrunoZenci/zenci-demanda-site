// Aplica o tema salvo antes da pintura, pra nao piscar. Fica fora do HTML por causa da CSP.
try{if(localStorage.getItem("zs_tema")==="claro")document.documentElement.dataset.tema="claro"}catch(e){}
