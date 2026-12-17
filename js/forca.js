// Força do anúncio: confere os títulos e descrições do kit pelos pontos que o Google usa pra dar a nota
// "Força do anúncio" (Ad strength) do anúncio responsivo de pesquisa: quantidade, textos distintos e
// palavra-chave nos títulos. É uma conferência antes de subir, não a nota do Google, que só aparece na conta.
const norm=x=>String(x||'').toLowerCase().replace(/\s+/g,' ').trim();
// pontos: [chave, passou?, texto]. n = nome do produto, T = títulos, D = descrições
export function forcaAnuncio(n,T,D){
  T=(T||[]).filter(Boolean);D=(D||[]).filter(Boolean);
  const nm=norm(n),dT=new Set(T.map(norm)).size,dD=new Set(D.map(norm)).size;
  const U=[...new Set(T.map(norm))],comNome=U.filter(x=>nm&&x.includes(nm)).length,semNome=U.length-comNome;
  const P=[
    ['tit',dT>=15,dT>=15?'15 títulos diferentes, o máximo que o anúncio aceita.':`${dT} títulos diferentes. O Google costuma pedir mais: o anúncio aceita até 15.${nm.length>18?' Nome comprido deixa menos títulos caberem nos 30 caracteres.':''}`],
    ['desc',dD>=4,dD>=4?'4 descrições diferentes.':`${dD} descrições diferentes. O anúncio aceita até 4.`],
    ['nome',comNome>=3,comNome>=3?`O nome do produto aparece em ${comNome} títulos.`:`O nome do produto aparece em só ${comNome} título${comNome===1?'':'s'}. Põe em pelo menos 3: é a palavra que a pessoa buscou.`],
    ['var',semNome>=3,semNome>=3?`${semNome} títulos falam de outra coisa (preço, reembolso, prós e contras), o que dá variedade.`:`${semNome?`Só ${semNome} título${semNome===1?' fala':'s falam'} de outra coisa.`:'Todos os títulos repetem o nome.'} Põe uns 3 sobre preço, reembolso ou prós e contras, pra variar.`]];
  const ok=P.filter(p=>p[1]).length;
  return {ok,tot:P.length,P,nivel:ok===P.length?'boa':ok>=P.length-1?'quase':'fraca'};
}
const ROT={boa:'tudo no ponto',quase:'falta pouco',fraca:'dá pra melhorar'};
export function caixaForca(n,T,D,esc){
  const F=forcaAnuncio(n,T,D);
  return `<div class="kbox forca" id="kForca"><h4>💪 Força do anúncio <span class="fnv ${F.nivel}">${F.ok} de ${F.tot} · ${ROT[F.nivel]}</span></h4>
   <p>O Google dá uma nota pro anúncio (Força do anúncio) pela quantidade de títulos e descrições, por serem diferentes entre si e por terem a palavra buscada. Esta é a conferência dos textos daqui antes de subir. A nota de verdade aparece na tua conta depois que o anúncio entra.</p>
   <ul class="fchk">${F.P.map(([k,b,txt])=>`<li class="${b?'ok':'falta'}" data-f="${k}">${b?'✓':'⚠'} ${esc(txt)}</li>`).join('')}</ul>
   <p class="cnote">Deixa os títulos soltos (sem fixar em posição) pra o Google testar as combinações: cada título fixado baixa um pouco a nota. A exceção é conta nova: o endereço do teu site fixo no título 1 mostra quem anuncia e o Google recomenda isso pra não limitar o anúncio. A nota cai um pouco e vale a troca.</p></div>`;
}
// uma linha pra "Da frase à campanha": a nota e só o que falta (o que passou fica de fora)
export function linhaForca(n,T,D,esc){
  const F=forcaAnuncio(n,T,D),falta=F.P.filter(p=>!p[1]);
  return `<p class="frfor ${F.nivel}" id="frFor">💪 Força do anúncio: ${F.ok} de ${F.tot} · ${ROT[F.nivel]}${falta.length?'':', na conferência do ZenSpy (a nota de verdade aparece na tua conta)'}.</p>`
   +(falta.length?`<ul class="frforf">${falta.map(p=>`<li>⚠ ${esc(p[2])}</li>`).join('')}</ul>`:'');
}
