// Piloto automático (modo sugestão): a parte da função piloto-ads que não fala com a rede.
// Arquivo sem imports pra rodar igual no Deno (Edge Function) e no Node (teste:
// node --experimental-strip-types supabase/functions/piloto-ads/ops.test.ts).
//
// 1. consultas(): as 3 consultas GAQL só de leitura de UMA campanha (palavras, termos de pesquisa, campanha).
// 2. lerRespostas(): transforma a resposta do Google no formato que o Piloto do teste do site já lê
//    ({txt, tipo, cliques, custo, vendas}), com custo em unidades da moeda da conta (micros / 1e6).
// 3. montarAcoes(): transforma as ações que o assinante escolheu no site em operações do googleAds:mutate,
//    conferindo cada uma contra o que acabou de ser lido da conta. O site manda só o tipo e o alvo; quem
//    monta o resourceName e o valor é aqui, nunca o navegador.
//
// Limites (os mesmos do texto do pedido de acesso ao Google):
//  - só campanhas que o ZenSpy criou pra essa pessoa (a função confere em ads_campanhas antes de chamar aqui);
//  - orçamento sobe no máximo 20% por vez e nunca passa do teto que a pessoa pôs; desce até a metade;
//  - pausar só o que está ativo; nada é ativado, removido nem criado além de negativas;
//  - no máximo 25 operações por vez.

export const VERSAO_API = "v26";
export const MAX_OPS = 25;
export const SOBE_MAX = 0.2;

const digitos = (v: unknown) => /^\d{1,20}$/.test(String(v ?? "")) ? String(v) : "";
const dataOk = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// desde/ate: AAAA-MM-DD (o site manda; a função limita a 30 dias)
export function consultas(campanha: string, desde: string, ate: string) {
  const c = digitos(campanha);
  if (!c || !dataOk(desde) || !dataOk(ate)) throw new Error("PARAMS");
  const per = `segments.date BETWEEN '${desde}' AND '${ate}'`;
  return {
    kw: `SELECT ad_group.id, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE campaign.id = ${c} AND ${per}`,
    termo: `SELECT search_term_view.search_term, segments.search_term_match_type, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE campaign.id = ${c} AND ${per}`,
    camp: `SELECT campaign.id, campaign.name, campaign.status, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared, customer.currency_code FROM campaign WHERE campaign.id = ${c}`,
  };
}

// Estado de agora, sem métricas (pro "aplicar"): com métricas e data, o Google só devolve a palavra que teve
// impressão no período, e uma palavra ativa sem impressão hoje sumiria da conferência.
export function consultasEstado(campanha: string) {
  const c = digitos(campanha);
  if (!c) throw new Error("PARAMS");
  return {
    kw: `SELECT ad_group.id, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status FROM ad_group_criterion WHERE campaign.id = ${c} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE`,
    camp: consultas(c, "2000-01-01", "2000-01-01").camp,
  };
}

const TIPO: Record<string, string> = { EXACT: "Exact", PHRASE: "Phrase", BROAD: "Broad", NEAR_EXACT: "Exact", NEAR_PHRASE: "Phrase" };
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

export type Linha = { txt: string; tipo: string; cliques: number; custo: number; vendas: number; id?: string; ativa?: boolean };
export type Campanha = { id: string; nome: string; status: string; orcamento: string; orcamentoMicros: number; compartilhado: boolean; moeda: string };

// res: { kw: [results], termo: [results], camp: [results] } (results do googleAds:search)
// deno-lint-ignore no-explicit-any
export function lerRespostas(res: { kw?: any[]; termo?: any[]; camp?: any[] }) {
  const c = (res.camp || [])[0];
  if (!c) throw new Error("SEM_CAMPANHA");
  const camp: Campanha = {
    id: String(c.campaign?.id ?? ""), nome: String(c.campaign?.name ?? ""), status: String(c.campaign?.status ?? ""),
    orcamento: String(c.campaignBudget?.resourceName ?? ""), orcamentoMicros: num(c.campaignBudget?.amountMicros),
    compartilhado: !!c.campaignBudget?.explicitlyShared, moeda: String(c.customer?.currencyCode ?? ""),
  };
  // segments.date fica só no WHERE: sem ele no SELECT, o Google devolve o período já somado.
  const kw: Linha[] = (res.kw || []).map((r) => ({
    txt: String(r.adGroupCriterion?.keyword?.text ?? ""),
    tipo: TIPO[r.adGroupCriterion?.keyword?.matchType] || "",
    cliques: num(r.metrics?.clicks), custo: num(r.metrics?.costMicros) / 1e6, vendas: num(r.metrics?.conversions),
    id: `${r.adGroup?.id ?? ""}~${r.adGroupCriterion?.criterionId ?? ""}`,
    ativa: r.adGroupCriterion?.status === "ENABLED",
  })).filter((l) => l.txt);
  const termo: Linha[] = (res.termo || []).map((r) => ({
    txt: String(r.searchTermView?.searchTerm ?? ""),
    tipo: TIPO[String(r.segments?.searchTermMatchType ?? "")] || "",
    cliques: num(r.metrics?.clicks), custo: num(r.metrics?.costMicros) / 1e6, vendas: num(r.metrics?.conversions),
  })).filter((l) => l.txt);
  return { camp, kw, termo };
}

// Negativa aceita pelo Google: até 80 caracteres e 10 palavras, sem os símbolos que ele recusa.
const negOk = (k: string) => k.length > 0 && k.length <= 80 && k.split(" ").length <= 10 && !/[!@%^*()=<>,;?{}\[\]~`|\\"]/.test(k);
const limpa = (v: unknown) => String(v ?? "").toLowerCase().replace(/[\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();

export type Acao =
  | { tipo: "negativa"; texto: string }
  | { tipo: "pausar"; id: string }
  | { tipo: "orcamento"; valor: number }   // novo orçamento por dia, na moeda da conta
  | { tipo: "fechar" };                    // pausa a campanha inteira (teste encerrado)

// conta: customer id (10 dígitos); lido: o retorno de lerRespostas() feito AGORA; teto: orçamento máximo
// por dia que a pessoa pôs (moeda da conta). Devolve as operações ou a frase do erro.
export function montarAcoes(conta: string, lido: ReturnType<typeof lerRespostas>, acoes: unknown, teto: number):
  { ok: true; ops: unknown[] } | { ok: false; erro: string } {
  if (!/^\d{10}$/.test(conta)) return { ok: false, erro: "Conta inválida." };
  if (!Array.isArray(acoes) || !acoes.length) return { ok: false, erro: "Escolhe pelo menos uma ação." };
  if (acoes.length > MAX_OPS) return { ok: false, erro: `No máximo ${MAX_OPS} ações por vez.` };
  const camp = `customers/${conta}/campaigns/${lido.camp.id}`;
  const ativas = new Set(lido.kw.filter((k) => k.ativa).map((k) => k.id));
  const ops: unknown[] = [];
  const vistas = new Set<string>();
  for (const a of acoes as Acao[]) {
    const t = a && (a as Acao).tipo;
    if (t === "negativa") {
      const txt = limpa((a as { texto: string }).texto);
      if (!negOk(txt)) return { ok: false, erro: `Negativa inválida: "${txt.slice(0, 40)}".` };
      if (vistas.has("n|" + txt)) continue; vistas.add("n|" + txt);
      ops.push({ campaignCriterionOperation: { create: { campaign: camp, negative: true, keyword: { text: txt, matchType: "EXACT" } } } });
    } else if (t === "pausar") {
      const id = String((a as { id: string }).id || "");
      if (!/^\d+~\d+$/.test(id)) return { ok: false, erro: "Palavra inválida." };
      if (!ativas.has(id)) return { ok: false, erro: "Essa palavra não está ativa nessa campanha (ou mudou desde a leitura). Lê de novo." };
      if (vistas.has("p|" + id)) continue; vistas.add("p|" + id);
      ops.push({ adGroupCriterionOperation: { update: { resourceName: `customers/${conta}/adGroupCriteria/${id}`, status: "PAUSED" }, updateMask: "status" } });
    } else if (t === "orcamento") {
      if (vistas.has("o")) return { ok: false, erro: "Só uma mudança de orçamento por vez." }; vistas.add("o");
      if (lido.camp.compartilhado || !lido.camp.orcamento) return { ok: false, erro: "Essa campanha usa orçamento compartilhado: muda no Google Ads." };
      const atual = lido.camp.orcamentoMicros / 1e6, v = Number((a as { valor: number }).valor);
      if (!Number.isFinite(v) || v <= 0) return { ok: false, erro: "Orçamento inválido." };
      if (v > atual * (1 + SOBE_MAX) + 0.005) return { ok: false, erro: `O orçamento sobe no máximo ${SOBE_MAX * 100}% por vez.` };
      if (!(teto > 0) || v > teto + 0.005) return { ok: false, erro: "Esse orçamento passa do teto que você pôs." };
      if (v < atual * 0.5 - 0.005) return { ok: false, erro: "O orçamento desce no máximo pela metade por vez." };
      ops.push({ campaignBudgetOperation: { update: { resourceName: lido.camp.orcamento, amountMicros: String(Math.round(v * 100) * 10_000) }, updateMask: "amount_micros" } });
    } else if (t === "fechar") {
      if (vistas.has("f")) continue; vistas.add("f");
      if (lido.camp.status !== "ENABLED") return { ok: false, erro: "A campanha já não está ativa." };
      ops.push({ campaignOperation: { update: { resourceName: camp, status: "PAUSED" }, updateMask: "status" } });
    } else return { ok: false, erro: "Ação desconhecida." };
  }
  return { ok: true, ops };
}

// O primeiro erro do Google em português simples (o resto vai pro log da função).
// deno-lint-ignore no-explicit-any
export function erroLegivel(j: any): string {
  const d = j?.error?.details?.[0]?.errors?.[0];
  const cod = d ? JSON.stringify(d.errorCode || {}) : "";
  if (/CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION|ACTION_NOT_PERMITTED/.test(cod)) return "O acesso do ZenSpy à API do Google Ads ainda não foi aprovado pra contas reais.";
  if (/USER_PERMISSION_DENIED|CUSTOMER_NOT_ENABLED/.test(cod)) return "Esse login não tem acesso a essa conta do Google Ads.";
  if (/RESOURCE_EXHAUSTED|RATE_EXCEEDED/.test(cod + (j?.error?.status || ""))) return "O Google pediu pra esperar um pouco. Tenta de novo em alguns minutos.";
  if (/DUPLICATE/.test(cod)) return "Uma dessas negativas já está na campanha.";
  return d?.message ? `O Google recusou: ${String(d.message).slice(0, 160)}` : "O Google recusou o pedido.";
}
