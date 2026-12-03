// App instalavel (PWA): registra o service worker e convida o assinante a por o ZenSpy na tela inicial.
// Android, Chrome e Edge: abre o pedido de instalacao do proprio navegador. iPhone e iPad: mostra o passo a passo.
// O convite so aparece pra quem entrou na conta (nunca na pagina de venda nem na demonstracao).
const $ = id => document.getElementById(id);
const CHAVE = 'zs_app';
const ler = () => { try { return localStorage.getItem(CHAVE) } catch (e) { return null } };
const gravar = v => { try { localStorage.setItem(CHAVE, v) } catch (e) {} };
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let pedido = null, liberado = false;

export function registrarApp() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  // segura o pedido do navegador: quem decide quando mostrar e o convite (so pra assinante)
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; mostrar() });
  addEventListener('appinstalled', () => { gravar('instalado'); esconder() });
  document.addEventListener('click', async e => {
    if (e.target.closest('#appX')) { gravar('fechado'); esconder(); return }
    if (!e.target.closest('#appOk')) return;
    if (pedido) {
      const p = pedido; pedido = null; p.prompt();
      const {outcome} = await p.userChoice.catch(() => ({}));
      if (outcome === 'accepted') gravar('instalado');
      esconder();
    } else { $('appIos').hidden = false; $('appOk').hidden = true }
  });
}

export function convidarApp() { liberado = true; mostrar() }

function mostrar() {
  const bar = $('appBar');
  if (!bar || !liberado || instalado() || ler()) return;
  if (!pedido && !iOS()) return;   // navegador que nao instala (ex.: Firefox no computador): nao mostra nada
  bar.hidden = false;
}
function esconder() { const bar = $('appBar'); if (bar) bar.hidden = true }
