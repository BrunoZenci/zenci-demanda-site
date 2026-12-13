// Oferta que pede aprovação do gerente: a rede lista, mas só libera o link depois que o gerente aprova.
// Vem da Everflow (campo visibility: require_approval ou private), guardado pelo robô em ofertas[].visibilidade.
// Produto que não aparece na vitrine aberta das plataformas costuma estar aqui: tem que pedir pro gerente.
import {ofertas} from './stats.js?v=14';

export const APROV_TIT='A rede só libera o link dessa oferta depois que o teu gerente aprovar. Pede acesso antes de montar a campanha.';
export const pedeAprov=o=>!!o&&(/require_approval|private|aprova/i.test(String(o.visibilidade||''))||o.privada===true);
// plataformas do produto em que a oferta pede aprovação
export const aprovEm=m=>ofertas(m||{}).filter(pedeAprov).map(o=>o.plataforma).filter(Boolean);
export const temAprov=m=>aprovEm(m).length>0;
