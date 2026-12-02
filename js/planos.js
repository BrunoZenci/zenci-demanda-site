// Tela de login: botoes de assinatura (links da Kiwify em config.js) e faixa dos fundadores.
const CFG = window.ZENCI_CONFIG || {};
const ZAP = 'https://wa.me/5547988356496?text=';
const NOMES = {mensal: 'mensal', semestral: 'semestral', anual: 'anual'};

function linkSeguro(u) {
  try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; }
}

export function iniciarPlanos() {
  const links = CFG.checkout || {};
  document.querySelectorAll('.pbtn[data-plano]').forEach(a => {
    const p = a.dataset.plano;
    // o href do HTML ja aponta pra Kiwify; config.js so sobrescreve. Sem nenhum dos dois, WhatsApp.
    const atual = a.getAttribute('href');
    a.href = linkSeguro(links[p] || '') || (atual && atual !== '#' ? atual :
      ZAP + encodeURIComponent(`Oi! Quero assinar o ZenSpy no plano ${NOMES[p] || p}.`));
  });

  const f = CFG.fundador || {};
  const cupom = String(f.cupom || '').trim();
  const caixa = document.getElementById('fundador');
  if (!caixa || !cupom) return;
  const txt = document.getElementById('fundTxt');
  const [antes, depois] = String(f.texto || '{cupom}').split('{cupom}');
  const code = document.createElement('code');
  code.textContent = cupom;
  txt.replaceChildren(antes || '', code, depois || '');
  caixa.hidden = false;
}
