// Atalho pro Centro de Transparência de Anúncios do Google (adstransparency.google.com): público e grátis.
// Pra cada site que anuncia o produto, abre a busca do Google por aquele domínio: lá aparecem todos os
// anúncios que ele roda (de qualquer produto) e quando cada um foi exibido pela última vez. Só um link:
// o ZenSpy não raspa nada de lá.
const REG=['US','GB','CA','AU','NZ','IE'];

// domínio limpo (sem protocolo, www, caminho ou porta); '' se não parece um domínio
export function dominioLimpo(dom){
  const d=String(dom||'').trim().toLowerCase().replace(/^[a-z]+:\/\//,'').replace(/^www\./,'').split(/[/?#:\s]/)[0];
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d)?d:'';
}
// país da busca: EUA quando o site anuncia lá, senão o primeiro país Tier 1 onde ele apareceu
export function regiaoDe(ps){
  const L=[...(ps||[])].map(c=>String(c||'').toUpperCase());
  return L.includes('US')?'US':(L.find(c=>REG.includes(c))||'anywhere');
}
export function linkTransp(dom,ps){
  const d=dominioLimpo(dom);if(!d)return '';
  return `https://adstransparency.google.com/?region=${regiaoDe(ps)}&domain=${encodeURIComponent(d)}`;
}
export const ESPIAO_TIT='Abre o Centro de Transparência de Anúncios do Google, que é público e grátis: mostra todos os anúncios que esse site roda e quando cada um foi exibido pela última vez.';
export const ESPIAO_DICA='🔎 Em cada anunciante tem o link “todos os anúncios dele no Google”. Abre o Centro de Transparência de Anúncios do Google, que é público e grátis: lá aparece tudo o que aquele site anuncia, de qualquer produto, e quando cada anúncio foi exibido pela última vez. Site que anuncia vários produtos parecidos e segue exibindo os mesmos anúncios há semanas costuma ser afiliado que está lucrando: vale olhar a página e o ângulo dele.';
