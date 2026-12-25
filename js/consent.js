// Consentimento na Europa: a página de review pede o aceite antes de passar o clique do anúncio (gclid) pro
// link de afiliado e antes de liberar a tag do Google pra anúncio. Com aceite, a venda volta pelo arquivo da
// ponte com a coluna "Ad user data" = Granted, que o modelo de importação de cliques do Google Ads aceita.
// Fontes: support.google.com/google-ads/answer/7014069 (colunas Ad user data e Ad Personalisation: Granted ou
// Denied) e developers.google.com/tag-platform/security/guides/consent (consent default antes da tag do Google,
// consent update no botão de aceitar). Nada aqui é conselho jurídico: é o mínimo que o Google pede pra medir.
import {esc} from './util.js';

// Espaço Econômico Europeu + Reino Unido e Suíça, que têm regra de consentimento parecida
export const EEE=new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','UK','CH','EU']);
export const ehEuropa=cc=>EEE.has(String(cc||'').toUpperCase());

const TXC={
  en:['We use cookies and pass the ad click ID to the store link to measure which ads work. Do you agree?','Accept','Decline','Privacy'],
  es:['Usamos cookies y enviamos el identificador del clic del anuncio al enlace de la tienda para medir qué anuncios funcionan. ¿Estás de acuerdo?','Aceptar','Rechazar','Privacidad'],
  pt:['Usamos cookies e passamos o código do clique no anúncio para o link da loja, para medir quais anúncios funcionam. Você concorda?','Aceitar','Recusar','Privacidade'],
  de:['Wir verwenden Cookies und geben die Klick-ID der Anzeige an den Shop-Link weiter, um zu messen, welche Anzeigen funktionieren. Sind Sie einverstanden?','Akzeptieren','Ablehnen','Datenschutz'],
  fr:['Nous utilisons des cookies et transmettons l’identifiant du clic sur l’annonce au lien de la boutique pour mesurer quelles annonces fonctionnent. Acceptez-vous ?','Accepter','Refuser','Confidentialité'],
  it:['Usiamo cookie e passiamo l’ID del clic sull’annuncio al link del negozio per misurare quali annunci funzionano. Sei d’accordo?','Accetta','Rifiuta','Privacy']};
// holandês, sueco, dinamarquês e norueguês
TXC.nl=['We gebruiken cookies en geven de klik-ID van de advertentie door aan de link van de winkel, om te meten welke advertenties werken. Gaat u akkoord?','Accepteren','Weigeren','Privacy'];
TXC.sv=['Vi använder cookies och skickar annonsklickets ID vidare till butikens länk för att mäta vilka annonser som fungerar. Godkänner du det?','Godkänn','Avböj','Integritet'];
TXC.da=['Vi bruger cookies og sender annonceklikkets ID videre til butikkens link for at måle, hvilke annoncer der virker. Er du indforstået?','Accepter','Afvis','Privatliv'];
TXC.no=['Vi bruker informasjonskapsler og sender annonseklikkets ID videre til butikkens lenke for å måle hvilke annonser som virker. Godtar du det?','Godta','Avslå','Personvern'];

// vai logo depois do <meta charset>, antes de qualquer tag colada pelo assinante
export function headConsent(){
  return`<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('consent','default',{'ad_storage':'denied','ad_user_data':'denied','ad_personalization':'denied','analytics_storage':'denied','wait_for_update':500});
try{if(localStorage.getItem('zsck')==='1')gtag('consent','update',{'ad_storage':'granted','ad_user_data':'granted','ad_personalization':'granted','analytics_storage':'granted'})}catch(e){}</script>`;
}

// faixa no pé da página, com Aceitar e Recusar do mesmo tamanho; vai depois do script da ponte
export function bannerConsent(l){
  const [t,sim,nao,priv]=TXC[l]||TXC.en;
  return`<style>.zsck{position:fixed;left:12px;right:12px;bottom:12px;z-index:40;max-width:720px;margin:0 auto;background:#0b1b26;color:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.3);font-size:.92rem;line-height:1.45;display:flex;flex-wrap:wrap;gap:10px;align-items:center}.zsck p{margin:0;flex:1 1 320px}.zsck a{color:#fff}.zsck button{font:inherit;font-weight:700;border:2px solid #fff;border-radius:10px;padding:.55rem 1.1rem;cursor:pointer;min-width:120px}.zsck .s{background:#fff;color:#0b1b26}.zsck .n{background:transparent;color:#fff}.zsck[hidden]{display:none}</style>
<div class="zsck" id="zsck" role="dialog" aria-live="polite" aria-label="${esc(priv)}" hidden><p>${esc(t)} <a href="#privacy">${esc(priv)}</a></p><button type="button" class="n" data-ck="0">${esc(nao)}</button><button type="button" class="s" data-ck="1">${esc(sim)}</button></div>
<script>(function(){var b=document.getElementById('zsck');
function ok(){try{gtag('consent','update',{'ad_storage':'granted','ad_user_data':'granted','ad_personalization':'granted','analytics_storage':'granted'})}catch(e){}if(window.zsPonte)window.zsPonte()}
var v=null;try{v=localStorage.getItem('zsck')}catch(e){}
if(v==='1'){ok();return}if(v==='0')return;
b.hidden=false;b.addEventListener('click',function(e){var x=e.target.closest('[data-ck]');if(!x)return;var s=x.getAttribute('data-ck');
try{localStorage.setItem('zsck',s)}catch(e){}b.hidden=true;if(s==='1')ok();});})();</script>`;
}

export function campoConsent(p,on){
  return`<p class="pgck"><label><input type="checkbox" id="${p}Ck"${on?' checked':''}> Pedir consentimento antes de medir (venda na Europa)</label><small>A página abre com uma faixa de Aceitar ou Recusar. Só quem aceita leva o clique do anúncio pro link de afiliado, e a tag do Google que você colou fica no modo de consentimento até a resposta. Na ponte de conversões, marca <b>Granted</b> no consentimento. Sugerido ligado quando o país da campanha é da Europa (Espaço Econômico Europeu, Reino Unido e Suíça).</small></p>`;
}
export const lerConsent=p=>{const el=document.getElementById(p+'Ck');return!!(el&&el.checked)};
