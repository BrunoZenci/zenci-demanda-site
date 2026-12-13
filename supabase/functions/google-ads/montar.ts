// Monta as operacoes do googleAds:mutate que criam a campanha do kit PAUSADA, numa chamada so (tudo ou nada).
// Arquivo sem imports pra rodar igual no Deno (Edge Function) e no Node (teste: node --experimental-strip-types teste.ts).
//
// Conferido na documentacao da Google Ads API (dez/2026, versao v26):
//  - nomes temporarios negativos (customers/X/campaigns/-2) ligam os recursos criados na mesma chamada;
//  - Maximizar cliques = target_spend com cpc_bid_ceiling_micros; CPA desejado = maximize_conversions.target_cpa_micros;
//  - contains_eu_political_advertising: opcional na v26 fora da UE, obrigatorio pra Irlanda. Vai sempre declarado.

export const VERSAO_API = "v26";

// GEOs Tier 1 do ZenSpy (state.js ALVOS) -> geoTargetConstants do Google
export const GEO: Record<string, number> = { US: 2840, GB: 2826, CA: 2124, AU: 2036, NZ: 2554, IE: 2372 };
const INGLES = 1000; // languageConstants/1000

export type Pedido = {
  conta: string;            // customer id, so digitos
  nome: string;             // nome do produto
  pais: string;             // US, GB...
  kws: string[];            // palavras do kit (vao em exata e frase)
  negs: string[];           // negativas de campanha (ampla)
  titulos: string[];        // ate 15, cada um ate 30
  descricoes: string[];     // ate 4, cada uma ate 90
  url: string;              // pagina de review (https)
  orcamento: number;        // por dia, na moeda da conta
  lance: "cliques" | "cpa";
  cpcMax?: number;          // limite de CPC no Maximizar cliques (moeda da conta)
  cpa?: number;             // meta do CPA desejado (moeda da conta)
};

const limpa = (v: unknown) => String(v ?? "").replace(/[\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();
const micros = (v: number) => String(Math.round(v * 100) * 10_000); // centavos inteiros -> micros

// Palavra-chave aceita pelo Google: ate 80 caracteres e 10 palavras, sem os simbolos que ele recusa.
const kwOk = (k: string) => k.length > 0 && k.length <= 80 && k.split(" ").length <= 10 && !/[!@%^*()=<>,;?{}\[\]~`|\\"]/.test(k);

// Confere tudo antes de gastar uma chamada na API. Devolve o pedido limpo ou a frase do erro, em portugues.
export function validar(p: Partial<Pedido>): { ok: true; pedido: Pedido } | { ok: false; erro: string } {
  const conta = limpa(p.conta).replace(/-/g, "");
  if (!/^\d{10}$/.test(conta)) return { ok: false, erro: "Escolhe a conta do Google Ads." };
  const pais = limpa(p.pais).toUpperCase();
  if (!GEO[pais]) return { ok: false, erro: "Escolhe um país da lista." };
  const nome = limpa(p.nome).slice(0, 80);
  if (!nome) return { ok: false, erro: "Falta o produto." };
  const url = limpa(p.url);
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url) || url.length > 2048) return { ok: false, erro: "A URL da página de review precisa começar com https://." };
  const orcamento = Number(p.orcamento);
  if (!(orcamento >= 1 && orcamento <= 1000)) return { ok: false, erro: "O orçamento por dia precisa ficar entre 1 e 1.000." };
  const lance = p.lance === "cpa" ? "cpa" : "cliques";
  const cpcMax = p.cpcMax == null || p.cpcMax === ("" as unknown) ? undefined : Number(p.cpcMax);
  if (cpcMax !== undefined && !(cpcMax >= 0.01 && cpcMax <= 100)) return { ok: false, erro: "O limite de CPC precisa ficar entre 0,01 e 100." };
  const cpa = p.cpa == null ? undefined : Number(p.cpa);
  if (lance === "cpa" && !(cpa && cpa >= 1 && cpa <= 2000)) return { ok: false, erro: "No CPA desejado, coloca a meta (entre 1 e 2.000)." };
  const vistas = new Set<string>();
  const kws = (p.kws || []).map((k) => limpa(k).toLowerCase()).filter((k) => kwOk(k) && !vistas.has(k) && vistas.add(k)).slice(0, 50);
  if (!kws.length) return { ok: false, erro: "O kit ainda não tem palavras-chave pra esse produto." };
  const vn = new Set<string>();
  const negs = (p.negs || []).map((k) => limpa(k).toLowerCase()).filter((k) => kwOk(k) && !vn.has(k) && vn.add(k)).slice(0, 100);
  const vt = new Set<string>();
  const titulos = (p.titulos || []).map(limpa).filter((t) => t && t.length <= 30 && !vt.has(t.toLowerCase()) && vt.add(t.toLowerCase())).slice(0, 15);
  const vd = new Set<string>();
  const descricoes = (p.descricoes || []).map(limpa).filter((d) => d && d.length <= 90 && !vd.has(d.toLowerCase()) && vd.add(d.toLowerCase())).slice(0, 4);
  if (titulos.length < 3 || descricoes.length < 2) return { ok: false, erro: "O anúncio precisa de pelo menos 3 títulos e 2 descrições." };
  return { ok: true, pedido: { conta, nome, pais, kws, negs, titulos, descricoes, url, orcamento, lance, cpcMax, cpa } };
}

export function nomeCampanha(p: Pedido, quando = new Date()) {
  const dia = quando.toISOString().slice(0, 10);
  return `ZenSpy · ${p.nome} · ${p.pais} · ${dia}`.slice(0, 255);
}

// Operacoes na ordem que o Google exige: orcamento -> campanha -> criterios -> grupo -> palavras -> anuncio.
export function montarOperacoes(p: Pedido, quando = new Date()) {
  const c = `customers/${p.conta}`;
  const orc = `${c}/campaignBudgets/-1`, camp = `${c}/campaigns/-2`, grupo = `${c}/adGroups/-3`;
  const nome = nomeCampanha(p, quando);
  const lance = p.lance === "cpa"
    ? { maximizeConversions: { targetCpaMicros: micros(p.cpa!) } }
    : { targetSpend: p.cpcMax ? { cpcBidCeilingMicros: micros(p.cpcMax) } : {} };
  const ops: unknown[] = [
    { campaignBudgetOperation: { create: { resourceName: orc, name: `${nome} · orçamento`, amountMicros: micros(p.orcamento), deliveryMethod: "STANDARD", explicitlyShared: false } } },
    { campaignOperation: { create: {
      resourceName: camp, name: nome, status: "PAUSED", advertisingChannelType: "SEARCH", campaignBudget: orc,
      networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false },
      geoTargetTypeSetting: { positiveGeoTargetType: "PRESENCE", negativeGeoTargetType: "PRESENCE" },
      containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
      ...lance,
    } } },
    { campaignCriterionOperation: { create: { campaign: camp, location: { geoTargetConstant: `geoTargetConstants/${GEO[p.pais]}` } } } },
    { campaignCriterionOperation: { create: { campaign: camp, language: { languageConstant: `languageConstants/${INGLES}` } } } },
    ...p.negs.map((k) => ({ campaignCriterionOperation: { create: { campaign: camp, negative: true, keyword: { text: k, matchType: "BROAD" } } } })),
    { adGroupOperation: { create: { resourceName: grupo, campaign: camp, name: `${p.nome} review`.slice(0, 255), status: "ENABLED", type: "SEARCH_STANDARD" } } },
    ...p.kws.flatMap((k) => (["EXACT", "PHRASE"] as const).map((m) => ({ adGroupCriterionOperation: { create: { adGroup: grupo, status: "ENABLED", keyword: { text: k, matchType: m } } } }))),
    { adGroupAdOperation: { create: { adGroup: grupo, status: "ENABLED", ad: {
      finalUrls: [p.url],
      responsiveSearchAd: { headlines: p.titulos.map((text) => ({ text })), descriptions: p.descricoes.map((text) => ({ text })), path1: "review" },
    } } } },
  ];
  return { nome, ops };
}

// Resumo pra pessoa conferir antes de mandar (o mesmo texto na demonstracao e no envio de verdade).
export function resumo(p: Pedido) {
  return { palavras: p.kws.length, variacoes: p.kws.length * 2, negativas: p.negs.length, titulos: p.titulos.length, descricoes: p.descricoes.length };
}

// Erro da API -> frase em portugues. Os codigos vem em error.details[].errors[].errorCode.
export function erroLegivel(corpo: unknown): string {
  const e = (corpo as { error?: { message?: string; details?: { errors?: { errorCode?: Record<string, string>; message?: string }[] }[] } })?.error;
  const lista = (e?.details || []).flatMap((d) => d.errors || []);
  const cod = lista.map((x) => Object.values(x.errorCode || {})[0]).filter(Boolean);
  if (cod.includes("DEVELOPER_TOKEN_NOT_APPROVED")) return "O token do ZenSpy ainda está no acesso de teste: só sobe em conta de teste do Google Ads por enquanto.";
  if (cod.includes("DEVELOPER_TOKEN_PROHIBITED") || cod.includes("DEVELOPER_TOKEN_INVALID")) return "O token de desenvolvedor do ZenSpy não foi aceito pelo Google.";
  if (cod.includes("USER_PERMISSION_DENIED")) return "Essa conta não deixou criar campanha com o teu login. Confere se você é administrador ou padrão nela.";
  if (cod.includes("CUSTOMER_NOT_ENABLED")) return "Essa conta do Google Ads está desativada ou ainda não terminou o cadastro.";
  if (cod.includes("RESOURCE_EXHAUSTED") || cod.includes("RESOURCE_TEMPORARILY_EXHAUSTED")) return "O limite diário de uso da API acabou. Tenta de novo amanhã.";
  if (lista.some((x) => x.errorCode?.policyFindingError)) return "O Google barrou algum texto do anúncio pela política de saúde. Troca o título ou a descrição marcada e tenta de novo.";
  const msg = lista[0]?.message || e?.message || "";
  return msg ? `O Google recusou: ${msg}` : "O Google não respondeu como esperado. Tenta de novo em alguns minutos.";
}
