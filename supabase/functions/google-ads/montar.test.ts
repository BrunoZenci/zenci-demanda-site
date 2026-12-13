// Teste do montar.ts: node --experimental-strip-types supabase/functions/google-ads/montar.test.ts
import { validar, montarOperacoes, erroLegivel } from "./montar.ts";
import assert from "node:assert";
const base = { conta: "123-456-7890", nome: "Gluco Shield", pais: "us", kws: ["gluco shield", "gluco shield review", "Gluco Shield", "bad,kw", ""], negs: ["amazon", "free sample", "amazon"],
  titulos: ["Gluco Shield Review", "Is It Worth It?", "Read Before You Buy", "x".repeat(31)], descricoes: ["See what buyers say.", "Ingredients, price and more."], url: "https://site.com/review", orcamento: 10, lance: "cliques", cpcMax: 1.5 };
const v = validar(base as never); assert.ok(v.ok, JSON.stringify(v));
if (v.ok) {
  assert.equal(v.pedido.conta, "1234567890"); assert.equal(v.pedido.pais, "US");
  assert.deepEqual(v.pedido.kws, ["gluco shield", "gluco shield review"]);
  assert.deepEqual(v.pedido.negs, ["amazon", "free sample"]);
  assert.equal(v.pedido.titulos.length, 3);
  const { ops, nome } = montarOperacoes(v.pedido, new Date("2026-12-13T12:00:00Z"));
  assert.equal(nome, "ZenSpy · Gluco Shield · US · 2026-12-13");
  const o = ops as any[];
  assert.equal(o[0].campaignBudgetOperation.create.amountMicros, "10000000");
  const c = o[1].campaignOperation.create;
  assert.equal(c.status, "PAUSED"); assert.equal(c.targetSpend.cpcBidCeilingMicros, "1500000");
  assert.equal(o[2].campaignCriterionOperation.create.location.geoTargetConstant, "geoTargetConstants/2840");
  assert.equal(o.filter(x => x.adGroupCriterionOperation).length, 4);
  assert.equal(o.at(-1).adGroupAdOperation.create.ad.responsiveSearchAd.headlines.length, 3);
  assert.equal(o.length, 1 + 1 + 2 + 2 + 1 + 4 + 1);
  console.log("ops:", o.length);
}
const cpa = validar({ ...base, lance: "cpa", cpa: 30 } as never);
if (cpa.ok) assert.equal((montarOperacoes(cpa.pedido).ops[1] as any).campaignOperation.create.maximizeConversions.targetCpaMicros, "30000000");
assert.equal((validar({ ...base, lance: "cpa" } as never) as any).ok, false);
assert.equal((validar({ ...base, url: "http://x.com" } as never) as any).ok, false);
assert.equal((validar({ ...base, pais: "BR" } as never) as any).ok, false);
assert.equal((validar({ ...base, orcamento: 0 } as never) as any).ok, false);
assert.equal((validar({ ...base, conta: "12" } as never) as any).ok, false);
assert.match(erroLegivel({ error: { details: [{ errors: [{ errorCode: { authorizationError: "DEVELOPER_TOKEN_NOT_APPROVED" } }] }] } }), /conta de teste/);
assert.match(erroLegivel({}), /não respondeu/);
console.log("tudo certo");
