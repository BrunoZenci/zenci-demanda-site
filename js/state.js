// Estado unico do app. Os modulos importam o mesmo objeto e mexem nos campos (nao da pra
// reatribuir um "let" importado, por isso tudo mora aqui dentro).
import {load} from './util.js';

export const NOISE_DEFAULT=['BR','IN','PH'];   // paises que contam como busca de afiliado
export const ALVOS=['US','GB','CA','AU','NZ','IE'];      // paises de comprador (GEOs Tier 1)
export const EUROPA=['DE','FR','IT','ES','NL','BE','SE','NO','DK','CH','AT','PL'];  // so volume, sem anunciantes

export const S={
  products:{},meta:{},trend:{},ultima:'',
  demo:false,email:'',sb:null,
  noise:new Set(load('zs_noise',NOISE_DEFAULT)),
  th:load('zs_th',{g:1000,y:300,n:30}),
  filtro:'all',limite:24,aberto:null,listaAtual:[],
  fav:new Set(load('zs_fav',[])),
  vista:load('zs_vista','cards'),
  fmtKw:'exata'   // formato das palavras-chave no kit: exata ou frase
};
