// "Procura firme": as sugestoes embaixo da busca. Produto com procura alta e estavel nos ultimos 6 meses
// (media de 2.000+ buscas/mes de comprador, variacao de ate 20% e o ultimo mes sem cair abaixo de 85% da media:
// sem pico nem queda), com espaco pra anunciar
// (Vale testar ou Com cautela), liberado pro Google e fora do Top 3. Um por nicho, pra variar.
// Nome generico fica de fora com a mesma regra da vitrine: se "nome review", "buy nome" etc. somam menos de 5%
// da busca do nome sozinho, o Google esta misturando o nome com outra coisa ("Advanced", "The Coach"...).
import {S,ALVOS} from './state.js';
import {proibeGoogle} from './stats.js?v=14';
import {nomeKw} from './kit.js?v=54';
import {nichoDe} from './nicho.js';

const generico = new Map();   // id do produto -> true/false (checado uma vez por coleta)
// O resultado fica guardado no navegador ate a proxima coleta: no reload as sugestoes saem junto com o resto
// da tela, sem esperar o banco (antes a linha aparecia ~1 s depois e empurrava o Top 3 pra baixo).
const CACHE = 'zs_generico';
let cacheDe = null;
function lerCache(){
  if (cacheDe === S.ultima) return;
  cacheDe = S.ultima;
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || 'null');
    if (c && c.c === S.ultima) for (const [id, v] of Object.entries(c.g || {})) if (!generico.has(+id)) generico.set(+id, !!v);
  } catch (e) {}
}
function gravarCache(){
  try { localStorage.setItem(CACHE, JSON.stringify({c: S.ultima, g: Object.fromEntries([...generico].map(([k, v]) => [k, v ? 1 : 0]))})) } catch (e) {}
}
// nome feito so de ingrediente/formato ("Dopamine Patches", "NAD+ Patches") e categoria, nao marca
const CATEGORIA = new Set(`patch patches gummies gummy drops drop capsules caps tablets pills powder tea coffee oil serum cream spray
  supplement supplements formula complex support nad nmn dopamine magnesium collagen creatine berberine ashwagandha turmeric
  probiotic probiotics prebiotic keto glp-1 glp1 glp shilajit colostrum melatonin cbd hemp mushroom mushrooms vitamin zinc
  omega protein fiber electrolyte electrolytes peptide peptides retinol biotin lymphatic drainage apple cider vinegar acv sea moss`.split(/\s+/));
const soCategoria = n => { const p = nomeKw(n).split(' ').filter(Boolean); return p.length > 0 && p.every(w => CATEGORIA.has(w)) };
let vez = 0;

export function procuraEstavel(m){
  const t = m && m.mensal;
  if (!t || !Array.isArray(t.v) || t.v.length < 6) return null;
  const v = t.v.slice(-6).map(x => Math.max(0, +x || 0));
  const media = v.reduce((a, b) => a + b, 0) / v.length;
  if (media < 2000) return null;
  const dp = Math.sqrt(v.reduce((a, x) => a + (x - media) ** 2, 0) / v.length);
  return dp / media <= .2 && v[5] >= media * .85 ? media : null;
}

async function checarGenericos(cand){
  lerCache();
  const faltam = cand.map(x => x.m.id).filter(id => id && !generico.has(id));
  if (!faltam.length) return true;
  const {data, error} = await S.sb.from('palavras').select('produto_id,palavra,volume').in('produto_id', faltam).in('pais', ALVOS);
  if (error) return false;
  const kw = Object.fromEntries(cand.map(x => [x.m.id, nomeKw(x.n)])), base = {}, mods = {};
  for (const p of data || []) {
    const v = +p.volume || 0;
    if (p.palavra === kw[p.produto_id]) base[p.produto_id] = (base[p.produto_id] || 0) + v;
    else mods[p.produto_id] = (mods[p.produto_id] || 0) + v;
  }
  for (const id of faltam) { const b = base[id] || 0; generico.set(id, b >= 1000 && (mods[id] || 0) < b * .05) }
  gravarCache();
  return true;
}

// L = linhas() (ja recortadas por tipo e nicho). Devolve ate 3 produtos; [] se nao der pra checar os nomes.
export async function procuraFirme(L){
  const minha = ++vez, fora = new Set(S.podio || []);
  const cand = L.filter(x => (x.m.tipo || 'nutra') === 'nutra' && !x.m.nome_confuso && !proibeGoogle(x.m) && x.s.best &&
      (x.v[0] === 'g' || x.v[0] === 'y') && !fora.has(x.n))
    .map(x => ({...x, media: procuraEstavel(x.m)})).filter(x => x.media).sort((a, b) => b.media - a.media).slice(0, 12);
  if (!S.demo && S.sb && cand.length && !(await checarGenericos(cand).catch(() => false))) return [];
  if (minha !== vez) return null;   // outra renderizacao comecou depois desta
  const out = [], nichos = new Set();
  for (const x of cand) {
    if (generico.get(x.m.id) || soCategoria(x.n)) continue;
    const ni = nichoDe(x.n, x.m);
    if (ni !== 'outros' && nichos.has(ni)) continue;
    nichos.add(ni); out.push(x);
    if (out.length === 3) break;
  }
  return out;
}
