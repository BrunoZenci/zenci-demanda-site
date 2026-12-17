// Por que não vendi?: quando o relatório do Piloto tem gasto e nenhuma venda, uma conferência em ordem do que
// costuma travar a primeira venda do afiliado novo, com o que os números do relatório já mostram.
// Fonte da ordem: dúvida comum em fórum ("tem clique e não tem venda, o que olho?", blackhatworld 20783126):
// esperar dado suficiente, conferir o rastreio, os termos de pesquisa, o anúncio, a página e as configurações.
// Só lê o que o Piloto já leu (nada sai do navegador). Não mexe na tela: dá pra testar fora.
import {nomeKw,intencao} from './kit.js?v=17';
import {CPA_PCT} from './plano.js?v=14';

const pct=x=>Math.round(x*100)+'%';
const us=v=>'US$ '+(Math.round(v*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2});

// {kws, ter, tot:{custo,cliques,vendas,impr}, com, temConv, chk, neg (negativasDe), am (aiMax), n}
// -> {prov: texto do mais provável, itens:[{s:'olha'|'cedo'|'ok'|'?', t}]}
export function porQueNaoVendi({kws=[],ter=[],tot,com,temConv=true,chk=0,neg=[],am={custo:0},n=''}){
  const meta=com*CPA_PCT,I=[];
  // 1. dado suficiente
  if(tot.custo<meta)I.push({s:'cedo',k:'cedo',t:`Ainda é cedo: gastou ${us(tot.custo)}, menos que o custo de 1 venda na meta (${us(meta)}). Mesmo campanha boa costuma estar sem venda nesse ponto.`});
  else if(tot.custo<2*meta)I.push({s:'cedo',k:'cedo',t:`Gastou ${us(tot.custo)}, menos de 2 metas de ${us(meta)}. Ficar sem venda ainda está dentro do normal.`});
  else I.push({s:'ok',k:'cedo',t:`Já gastou ${us(tot.custo)}, mais de 2 metas: era pra ter aparecido venda.`});
  // 2. a venda volta pro Google?
  I.push(temConv
    ?{s:'?',k:'ponte',t:'Se a rede mostra venda e aqui aparece 0, a venda não voltou pro Google. Confere a ação "Venda afiliado" (importação de cliques), a Marcação automática ligada e testa a ponte no passo 2: o botão de compra tem que levar o código de teste.'}
    :{s:'olha',k:'ponte',t:'O relatório veio sem a coluna Conversões. Liga ela na tela Palavras-chave antes de baixar: sem ela, o ZenSpy não vê venda nenhuma.'});
  // 3. antes ou depois do carrinho
  if(chk>0)I.push({s:chk>=5?'olha':'?',k:'carrinho',t:`${chk} ${chk===1?'pessoa chegou':'pessoas chegaram'} no checkout e ninguém comprou. O problema está depois do clique na página: confere preço, frete e se o checkout é o da tua comissão.`});
  else if(tot.cliques>=30)I.push({s:'?',k:'carrinho',t:'Põe os checkouts no campo acima (da rede ou do FlowSpy). Com 0 checkout, o problema está antes do carrinho: abre o teu link de afiliado no celular e vê se cai na oferta certa.'});
  // 4. gasto em busca errada
  if(ter.length){
    const tc=ter.reduce((a,t)=>a+t.custo,0),fora=neg.reduce((a,t)=>a+t.custo,0)+(am.custo||0);
    const sh=tc>0?fora/tc:0;
    I.push(sh>=.25
      ?{s:'olha',k:'termos',t:`${pct(sh)} do gasto foi em buscas de quem já comprou, que não citam o produto ou que vieram do AI Max. Põe as negativas abaixo e desliga o AI Max.`}
      :{s:'ok',k:'termos',t:`Os termos de pesquisa estão no alvo: só ${pct(sh)} do gasto foi em busca fora do produto.`});
  }else I.push({s:'?',k:'termos',t:'Sobe também o relatório de Termos de pesquisa: é nele que aparece se o dinheiro foi pra busca errada.'});
  // 5. intenção das palavras que gastaram
  const base=kws.length?kws:ter,puro=nomeKw(n),bc=base.reduce((a,k)=>a+k.custo,0);
  if(bc>0&&puro){
    const cur=base.filter(k=>{const it=intencao(k.txt,puro);return it&&(it[0]==='i'||it[0]==='n')}).reduce((a,k)=>a+k.custo,0)/bc;
    if(cur>=.6)I.push({s:'olha',k:'intencao',t:`${pct(cur)} do gasto foi em palavra só com o nome ou de curiosidade (ingredientes, o que é). Quem compra costuma buscar review, price, buy: passa a verba pra essas.`});
  }
  // 6. o anúncio é clicado?
  const impr=tot.impr||0;
  if(impr>=500){
    const ctr=tot.cliques/impr;
    I.push(ctr<.03
      ?{s:'olha',k:'ctr',t:`CTR de ${(ctr*100).toFixed(1).replace('.',',')}%: pouca gente clica no anúncio, baixo pra busca com o nome do produto. Confere a Força do anúncio no kit e abre um título com o nome + Review.`}
      :{s:'ok',k:'ctr',t:`CTR de ${(ctr*100).toFixed(1).replace('.',',')}%: o anúncio é clicado.`});
  }
  // 7. a página segura?
  const pg=kws.filter(k=>k.pag===1);
  if(pg.length){const sh=bc>0?pg.reduce((a,k)=>a+k.custo,0)/bc:0;
    I.push({s:sh>=.3?'olha':'?',k:'pagina',t:`O Google marcou a experiência na página abaixo da média em ${pg.length} ${pg.length===1?'palavra':'palavras'} (${pct(sh)} do gasto). Passa a página no radar e confere se ela abre rápido no celular.`})}
  // 8. o que o relatório não mostra
  I.push({s:'?',k:'config',t:'Confere nas configurações da campanha: só Rede de Pesquisa do Google (sem parceiros e sem Display) e local por presença. O relatório de palavras não mostra isso.'});
  const o=I.find(x=>x.s==='olha');
  const prov=o?o.t.split(/(?<=\.)\s/)[0]:I[0].s==='cedo'?'ainda é cedo pra cobrar venda.':'nada no relatório aponta um culpado. Confere a ponte e o teu link primeiro.';
  const low=t=>/^[A-ZÀ-Ú][a-zà-ú]/.test(t)?t[0].toLowerCase()+t.slice(1):t;
  return{prov:low(prov),itens:I};
}

const IC={olha:'⚠',cedo:'⏳',ok:'✅','?':'❓'};
export function naoVendiH(R,esc){
  return`<div class="pnv"><p><b>🔎 Por que não vendi?</b> O mais provável: ${esc(R.prov)}</p><ol>${R.itens.map(x=>`<li class="${x.s==='?'?'q':x.s}"><span>${IC[x.s]}</span> ${esc(x.t)}</li>`).join('')}</ol><p class="cnote">Na ordem em que vale conferir. ❓ é o que o relatório não mostra: só você vê.</p></div>`;
}
