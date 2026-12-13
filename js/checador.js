// Checador de política do Google Ads: o afiliado cola os títulos, as descrições ou o texto da página de review
// e vê, linha por linha, o que costuma reprovar anúncio de saúde ou derrubar conta (promessa de cura, resultado
// garantido, "site oficial", aprovação da FDA, emagrecimento com prazo, falsa urgência, pontuação proibida).
// Roda só no navegador: nada do que a pessoa cola sai daqui. É uma régua de cautela, não a palavra do Google.
import {esc} from './util.js';

// [nivel, regex, motivo, como trocar]. r = costuma reprovar, a = vale revisar
export const R=[
  ['r',/\b(cures?|cured|curing|heals?|healing|treats?|treatment for|remed(?:y|ies) for|reverses?|reversing|eliminates?|cura[rs]?|curou|trata(?:mento)? (?:da|do|de)|reverte)\b/i,'Promessa de cura ou tratamento: anúncio de suplemento não pode dizer que cura, trata ou reverte doença.','Fale do que o produto é e do que tem dentro: "ingredients", "what customers report".'],
  ['r',/\b(guaranteed results?|results? guaranteed|100% (?:guaranteed|effective|results?)|works for everyone|always works|resultados? garantidos?|garantia de resultado|funciona pra todo mundo)\b/i,'Resultado garantido: promessa que o Google e as redes reprovam.','Troque por "see what customers report" ou fale da garantia de reembolso, que é permitida.'],
  ['r',/\b(fda[- ]approved|approved by (?:the )?fda|fda[- ]cleared|aprovado pela (?:fda|anvisa)|clinically proven|cientificamente comprovado|clinicamente comprovado|doctor[- ]approved|doctors? recommend(?:ed)?)\b/i,'Aval que não dá pra provar: suplemento não é aprovado pela FDA, e "comprovado" ou "médico recomenda" pede prova.','Use "ingredients studied in…" só se a página citar o estudo, ou deixe de fora.'],
  ['r',/\b(official (?:site|website|store|page)|site oficial|loja oficial|p[aá]gina oficial)\b/i,'"Site oficial" em anúncio de afiliado é se passar pelo produtor: motivo comum de reprovação e de suspensão.','Use "Where to buy", "Compare prices" ou "Read before you buy".'],
  ['r',/\b(?:lose|drop|burn|shed|perca|emagre[cç]a|elimine)\s+\d+\s*(?:lbs?|pounds?|kg|kilos?|quilos?)\b|\b(?:melts?|derrete) (?:belly )?fat\b/i,'Emagrecimento ou resultado com número e prazo: o Google trata como promessa irreal.','Fale do produto ("how it is used", "what is inside") e não do resultado.'],
  ['r',/\b(miracle|magic(?:al)? (?:pill|formula|cure)|milagr(?:e|oso|osa)|f[oó]rmula m[aá]gica)\b/i,'Milagre ou mágica: claim sensacionalista, reprova em saúde.','Tire o adjetivo e diga o fato.'],
  ['r',/\b(no side effects|zero side effects|100% safe|completely safe|risk[- ]free|sem efeitos? colaterais|100% seguro)\b/i,'Segurança absoluta: ninguém pode prometer que um suplemento não tem efeito colateral.','Troque por "side effects: what to know" ou "safety and ingredients".'],
  ['r',/\(?\+?\d[\d ().-]{8,}\d/,'Telefone no texto: o Google não aceita número de telefone no anúncio.','Use a extensão de chamada, se for o caso, e tire o número do texto.'],
  ['a',/\b(diabetes|cancer|c[aâ]ncer|alzheimer'?s?|dementia|dem[eê]ncia|covid|tinnitus|zumbido|neuropathy|neuropatia|hypertension|hipertens[aã]o|arthritis|artrite)\b/i,'Nome de doença: sozinho pode passar, mas junto de promessa vira reprovação, e a conta entra em revisão mais fácil.','Prefira o nicho sem a doença ("blood sugar support" no lugar de "diabetes").'],
  ['a',/\b(only today|today only|last chance|hurry|act now|limited time|ends (?:today|tonight)|só hoje|última chance|corra|acaba hoje)\b/i,'Urgência que pode ser falsa: se não for verdade na página do produtor, o Google trata como enganosa.','Só use com a data real da promoção na página.'],
  ['a',/(?:^|\s)(?:#1|no\.? ?1|number one|best|melhor|n[uú]mero 1)\b/i,'Superlativo ("best", "#1"): o Google pede que a página comprove a comparação.','Troque por "honest review" ou "pros and cons", ou mostre na página de onde vem o "#1".'],
  ['a',/\b(free|gr[aá]tis|de gra[cç]a)\b(?!\s+shipping|\s+frete)/i,'"Free" sem dizer o que é grátis: o Google exige que a oferta grátis esteja clara na página.','Diga o que é grátis ("free shipping") ou tire.'],
];

// tamanho: até 30 cabe em título, até 90 em descrição
const tam=t=>t.length<=30?['ok',`${t.length}/30 · cabe em título`]:t.length<=90?['ok',`${t.length}/90 · cabe em descrição`]:['x',`${t.length} caracteres · longo demais pra anúncio`];

export function checar(texto){
  return String(texto||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,120).map(l=>{
    const A=[];
    for(const[nv,rx,motivo,troca]of R){const m=rx.exec(l);if(m)A.push({nivel:nv,termo:m[0].trim(),motivo,troca})}
    if(/!/.test(l)&&l.length<=30)A.push({nivel:'r',termo:'!',motivo:'Ponto de exclamação em título: o Google não aceita.',troca:'Tire o "!". Em descrição, no máximo um.'});
    else if((l.match(/!/g)||[]).length>1)A.push({nivel:'r',termo:'!!',motivo:'Mais de um "!" no texto: o Google reprova pontuação repetida.',troca:'Deixe no máximo um.'});
    if(/([!?.,])\1/.test(l))A.push({nivel:'r',termo:l.match(/([!?.,])\1+/)[0],motivo:'Pontuação repetida: reprova por editorial.',troca:'Use um sinal só.'});
    const palavras=l.split(/\s+/).filter(w=>/[A-Za-z]{3,}/.test(w));
    if(palavras.filter(w=>w===w.toUpperCase()&&/[A-Z]{3,}/.test(w)&&!/^(FDA|USA|UK|CBD|DIY|MCT|GLP|PDF|FAQ)\b/.test(w)).length>=1&&palavras.length)
      A.push({nivel:'a',termo:'MAIÚSCULAS',motivo:'Palavra toda em maiúscula: o Google só aceita em sigla.',troca:'Escreva normal ("Review", não "REVIEW").'});
    return{linha:l,tam:tam(l),achados:A};
  });
}

export function resumo(R2){
  const r=R2.filter(x=>x.achados.some(a=>a.nivel==='r')).length,a=R2.filter(x=>!x.achados.some(a=>a.nivel==='r')&&x.achados.length).length;
  return{r,a,ok:R2.length-r-a,total:R2.length};
}

export function htmlChecagem(R2){
  if(!R2.length)return'<p>Cola os teus títulos, descrições ou trechos da página (uma frase por linha) e toca em checar.</p>';
  const s=resumo(R2);
  const top=s.r?`<p class="chk r"><b>${s.r} ${s.r===1?'linha costuma reprovar':'linhas costumam reprovar'}.</b> Ajusta antes de subir.${s.a?` E ${s.a} pra revisar.`:''}</p>`
    :s.a?`<p class="chk a"><b>Nada que costuma reprovar.</b> ${s.a} ${s.a===1?'linha pede':'linhas pedem'} uma revisada.</p>`
    :`<p class="chk ok"><b>Tudo limpo pela régua do ZenSpy.</b> O Google ainda revisa a página e o anúncio.</p>`;
  return top+`<ul class="chkl">${R2.map(x=>`<li class="${x.achados.some(a=>a.nivel==='r')?'r':x.achados.length?'a':'ok'}"><span class="chkt">${esc(x.linha)}</span><small class="${x.tam[0]}">${esc(x.tam[1])}</small>${x.achados.map(a=>`<p><b>${a.nivel==='r'?'⛔':'⚠️'} “${esc(a.termo)}”</b> ${esc(a.motivo)} <i>${esc(a.troca)}</i></p>`).join('')}</li>`).join('')}</ul>`;
}
