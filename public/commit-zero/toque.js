// Celular: a página se comporta como jogo, não como texto. Entra em todas as páginas, no <head>.
// Sem zoom, sem seleção de texto, e os botões de ação respondem quando o dedo encosta.
(() => {
  if (!matchMedia('(pointer: coarse)').matches && !new URLSearchParams(location.search).has('toque')) return;
  const meta = document.querySelector('meta[name=viewport]'), VISTA = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'; meta.content = VISTA;
  const e = document.createElement('style'); e.textContent = `:where(*) { touch-action: pan-x pan-y; } html, body { overscroll-behavior: none; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
    * { -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; } *:not(input, textarea) { -webkit-user-select: none !important; user-select: none !important; } input, textarea { -webkit-user-select: text; user-select: text; }`; document.head.append(e);
  const texto = a => a?.closest?.('input, textarea'), nao = a => { if (a.cancelable) a.preventDefault(); }, forte = { passive: false, capture: true };
  // O iPhone ignora user-scalable: o gesto de pinça e o toque duplo precisam ser barrados aqui.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, nao, forte);
  document.addEventListener('touchmove', a => { if (a.touches.length > 1) nao(a); }, forte);
  document.addEventListener('dblclick', nao, forte);
  for (const t of ['selectstart', 'contextmenu', 'dragstart']) document.addEventListener(t, a => { if (!texto(a.target.nodeType === 1 ? a.target : a.target.parentElement)) nao(a); }, forte);

  // Botões de ação. O "click" do navegador só vem quando o dedo sai, e nem vem se o outro dedo estiver na alavanca; por isso ele é dado aqui, ao encostar.
  const RAPIDOS = '#botoes button, #controles button, #acoesCam button, #painelVigia #bPausa, #deck button', dedos = new Map();
  document.addEventListener('touchstart', a => {
    for (const d of a.changedTouches) { const b = d.target.closest?.(RAPIDOS); if (!b) continue; nao(a); dedos.set(d.identifier, b); b.classList.add('apertado'); if (document.activeElement !== document.body && !texto(document.activeElement)) document.activeElement?.blur?.(); b.click(); }
  }, forte);
  for (const t of ['touchend', 'touchcancel']) document.addEventListener(t, a => { for (const d of a.changedTouches) { const b = dedos.get(d.identifier); if (!b) continue; nao(a); dedos.delete(d.identifier); if (![...dedos.values()].includes(b)) b.classList.remove('apertado'); } }, forte);

  // Rede de segurança: se um zoom escapar (ou o teclado deixar a página deslocada), a tela volta ao lugar.
  const v = window.visualViewport; let espera = 0;
  const arrumar = () => { clearTimeout(espera); espera = setTimeout(() => {
    if (v && v.scale > 1.01) { meta.content = 'width=device-width, initial-scale=1'; requestAnimationFrame(() => { meta.content = VISTA; }); }
    if (!texto(document.activeElement)) scrollTo(0, 0);
  }, 250); };
  v?.addEventListener('resize', arrumar); addEventListener('orientationchange', arrumar); document.addEventListener('focusout', arrumar);
})();
