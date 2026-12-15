// Teste do ops.ts: node --experimental-strip-types supabase/functions/piloto-ads/ops.test.ts
import { consultas, consultasEstado, lerRespostas, montarAcoes, erroLegivel, MAX_OPS } from "./ops.ts";
import assert from "node:assert";

// consultas: só leitura, só a campanha pedida, período no WHERE
const q = consultas("123456", "2026-12-01", "2026-12-14");
for (const s of Object.values(q)) { assert.ok(s.startsWith("SELECT ")); assert.ok(s.includes("campaign.id = 123456")); }
assert.ok(q.kw.includes("BETWEEN '2026-12-01' AND '2026-12-14'"));
assert.throws(() => consultas("12 OR 1=1", "2026-12-01", "2026-12-14"));
assert.throws(() => consultas("1", "2026-12-01' OR '", "2026-12-14"));

// lerRespostas: micros -> moeda, tipos, id do critério
const res = {
  camp: [{ campaign: { id: "777", name: "ZenSpy · Gluco · US", status: "ENABLED" }, campaignBudget: { resourceName: "customers/1234567890/campaignBudgets/55", amountMicros: "10000000", explicitlyShared: false }, customer: { currencyCode: "USD" } }],
  kw: [
    { adGroup: { id: "9" }, adGroupCriterion: { criterionId: "100", keyword: { text: "gluco shield review", matchType: "EXACT" }, status: "ENABLED" }, metrics: { clicks: "40", costMicros: "52300000", conversions: 2 } },
    { adGroup: { id: "9" }, adGroupCriterion: { criterionId: "101", keyword: { text: "gluco shield", matchType: "PHRASE" }, status: "PAUSED" }, metrics: { clicks: "12", costMicros: "9000000", conversions: 0 } },
  ],
  termo: [{ searchTermView: { searchTerm: "gluco shield login" }, segments: { searchTermMatchType: "NEAR_PHRASE" }, metrics: { clicks: "3", costMicros: "2500000", conversions: 0 } }],
};
const lido = lerRespostas(res);
assert.equal(lido.camp.orcamentoMicros, 10_000_000);
assert.equal(lido.kw[0].custo, 52.3); assert.equal(lido.kw[0].tipo, "Exact"); assert.equal(lido.kw[0].id, "9~100"); assert.equal(lido.kw[0].ativa, true);
assert.equal(lido.kw[1].ativa, false);
assert.equal(lido.termo[0].tipo, "Phrase"); assert.equal(lido.termo[0].custo, 2.5);
assert.throws(() => lerRespostas({ camp: [] }));

// montarAcoes: o caminho bom
const ok = montarAcoes("1234567890", lido, [
  { tipo: "negativa", texto: "  Gluco Shield LOGIN " }, { tipo: "negativa", texto: "gluco shield login" },
  { tipo: "pausar", id: "9~100" }, { tipo: "orcamento", valor: 12 }, { tipo: "fechar" },
], 50);
assert.ok(ok.ok, JSON.stringify(ok));
if (ok.ok) {
  const o = ok.ops as any[];
  assert.equal(o.length, 4); // a negativa repetida sai
  assert.deepEqual(o[0].campaignCriterionOperation.create, { campaign: "customers/1234567890/campaigns/777", negative: true, keyword: { text: "gluco shield login", matchType: "EXACT" } });
  assert.equal(o[1].adGroupCriterionOperation.update.resourceName, "customers/1234567890/adGroupCriteria/9~100");
  assert.equal(o[1].adGroupCriterionOperation.update.status, "PAUSED");
  assert.equal(o[2].campaignBudgetOperation.update.amountMicros, "12000000");
  assert.equal(o[2].campaignBudgetOperation.updateMask, "amount_micros");
  assert.equal(o[3].campaignOperation.update.status, "PAUSED");
}

// limites
const erro = (acoes: unknown, teto = 50) => { const r = montarAcoes("1234567890", lido, acoes, teto); assert.ok(!r.ok); return (r as { erro: string }).erro; };
assert.match(erro([{ tipo: "orcamento", valor: 12.5 }]), /20%/);         // +25%
assert.match(erro([{ tipo: "orcamento", valor: 11 }], 10.5), /teto/);    // passa do teto
assert.match(erro([{ tipo: "orcamento", valor: 11 }], 0), /teto/);       // sem teto, não sobe
assert.match(erro([{ tipo: "orcamento", valor: 4 }]), /metade/);
assert.match(erro([{ tipo: "pausar", id: "9~101" }]), /não está ativa/); // já pausada
assert.match(erro([{ tipo: "pausar", id: "9~999" }]), /não está ativa/); // de outra campanha
assert.match(erro([{ tipo: "pausar", id: "customers/1/x" }]), /inválida/);
assert.match(erro([{ tipo: "negativa", texto: "a,b" }]), /inválida/);
assert.match(erro([{ tipo: "ativar", id: "9~101" }]), /desconhecida/);
assert.match(erro([]), /pelo menos/);
assert.match(erro(Array.from({ length: MAX_OPS + 1 }, (_, i) => ({ tipo: "negativa", texto: "t" + i }))), /máximo/);
assert.ok(!montarAcoes("123", lido, [{ tipo: "fechar" }], 50).ok);
const comp = lerRespostas({ ...res, camp: [{ ...res.camp[0], campaignBudget: { ...res.camp[0].campaignBudget, explicitlyShared: true } }] });
assert.ok(!montarAcoes("1234567890", comp, [{ tipo: "orcamento", valor: 11 }], 50).ok);

// erros do Google
assert.match(erroLegivel({ error: { details: [{ errors: [{ errorCode: { authorizationError: "CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION" } }] }] } }), /ainda não foi aprovado/);
assert.match(erroLegivel({}), /recusou/);

// estado sem métricas: pega palavra ativa que não teve impressão
const qe = consultasEstado("777");
assert.ok(qe.kw.includes("FROM ad_group_criterion") && !qe.kw.includes("metrics.") && qe.kw.includes("negative = FALSE"));
const est = lerRespostas({ camp: res.camp, kw: [{ adGroup: { id: "9" }, adGroupCriterion: { criterionId: "102", keyword: { text: "gluco shield price", matchType: "EXACT" }, status: "ENABLED" } }] });
assert.equal(est.kw[0].custo, 0);
assert.ok(montarAcoes("1234567890", est, [{ tipo: "pausar", id: "9~102" }], 50).ok);

console.log("ops.test.ts: ok");
