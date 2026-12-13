// Oferta que pede aprovação do gerente: a rede lista, mas só libera o link depois que o gerente aprova.
// Vem da Everflow (campo visibility: require_approval ou private), guardado pelo robô em ofertas[].visibilidade.
// Produto que não aparece na vitrine aberta das plataformas costuma estar aqui: tem que pedir pro gerente.
import {S} from './state.js';
import {ofertas,ads} from './stats.js?v=14';

export const APROV_TIT='A rede só libera o link dessa oferta depois que o teu gerente aprovar. Pede acesso antes de montar a campanha.';
export const pedeAprov=o=>!!o&&(/require_approval|private|aprova/i.test(String(o.visibilidade||''))||o.privada===true);
// plataformas do produto em que a oferta pede aprovação
export const aprovEm=m=>ofertas(m||{}).filter(pedeAprov).map(o=>o.plataforma).filter(Boolean);
export const temAprov=m=>aprovEm(m).length>0;

// Fora dos catálogos: tem anunciante rodando o nome no Google, mas o produto não está em nenhuma plataforma
// aberta que o robô lê (só entrou por lista interna ou pedido de cliente). Costuma ser oferta privada,
// que o gerente da rede ou o produtor libera a pedido.
export const SEM_CATALOGO=/^(lista|pedido de cliente)$/i;
export const FORA_TIT='Tem anunciante rodando esse nome, mas o ZenSpy não achou o produto em nenhuma plataforma aberta. Costuma ser oferta privada: pede pro teu gerente ou procura o produtor.';
export const foraCat=n=>{const m=S.meta[n];if(!m)return false;
  const cat=ofertas(m).some(o=>o&&o.plataforma&&!SEM_CATALOGO.test(o.plataforma))||(m.plataforma&&!SEM_CATALOGO.test(m.plataforma));
  const a=ads(n);return !cat&&a!=null&&a>0};
