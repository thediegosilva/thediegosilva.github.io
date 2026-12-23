// Celular em pé: convida a deitar a tela. Entra em todas as páginas do jogo; some sozinho quando a pessoa deita.
// window.telaPronta é uma promessa: a fase que começa sozinha espera por ela.
(() => {
  const pe = matchMedia('(orientation: portrait)'), K = 'gdr.tela.pe'; let pronta; window.telaPronta = new Promise(r => { pronta = r; });
  const quis = () => { try { return sessionStorage.getItem(K) === '1'; } catch { return false; } };
  if (!matchMedia('(pointer: coarse)').matches || !pe.matches || quis()) return pronta();
  const d = document.createElement('div'), podeTravar = !!(document.documentElement.requestFullscreen && screen.orientation?.lock); d.id = 'girar'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'girarT');
  d.innerHTML = `<style>
    #girar { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-content: center; justify-items: center; gap: 14px; padding: 24px; text-align: center; color: #fff; background: #07040f; font: 400 17px/1.45 Roboto, system-ui, sans-serif; touch-action: none; }
    #girar svg { width: 132px; height: 132px; color: #ffd43b; animation: girarTela 2.8s ease-in-out infinite; } @keyframes girarTela { 0%, 22% { transform: rotate(0); } 55%, 88% { transform: rotate(-90deg); } 100% { transform: rotate(0); } }
    #girar h2 { margin: 6px 0 0; font-size: 27px; line-height: 1.15; } #girar p { margin: 0 0 10px; max-width: 300px; color: #d5d9e6; }
    #girar button { width: min(290px, 80vw); min-height: 50px; font: 600 17px/1.2 Roboto, system-ui, sans-serif; color: #fff; background: none; border: 1px solid #7d86a3; border-radius: 6px; } #girar .sim { color: #1b1500; background: #ffd43b; border-color: #ffd43b; } #girar button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
    @media (prefers-reduced-motion: reduce) { #girar svg { animation: none; transform: rotate(-90deg); } }</style>
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true"><rect x="29" y="12" width="42" height="76" rx="8"/><path d="M45 78h10" stroke-linecap="round"/></svg>
    <h2 id="girarT">Deite o celular</h2><p>O Commit Zero foi feito para a tela deitada. Se ela não girar, desligue o bloqueio de rotação do aparelho.</p>
    ${podeTravar ? '<button type="button" class="sim">Deitar a tela</button>' : ''}<button type="button" class="nao">Continuar em pé</button>`;
  const fechar = () => { pe.removeEventListener('change', virou); d.remove(); pronta(); dispatchEvent(new Event('resize')); }, virou = () => { if (!pe.matches) fechar(); };
  for (const t of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchstart', 'touchend']) d.addEventListener(t, e => e.stopPropagation()); // o toque aqui não pode começar o jogo atrás
  pe.addEventListener('change', virou); d.querySelector('.nao').onclick = () => { try { sessionStorage.setItem(K, '1'); } catch { /* modo privado */ } fechar(); };
  const sim = d.querySelector('.sim'); if (sim) sim.onclick = async () => { try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { sim.remove(); d.querySelector('p').textContent = 'Este navegador não gira sozinho. Vire o aparelho com a mão.'; } };
  document.body.append(d); (sim || d.querySelector('.nao')).focus({ preventScroll: true });
})();
