// Alavanca de andar na tela de toque. Parada, mostra onde pôr o dedo; tocada, nasce embaixo dele. Só desenha: quem lê o dedo é cada fase.
export function criarAlavanca(raio = 50) {
  const b = document.createElement('div'), p = document.createElement('i'); b.id = 'alavanca'; b.setAttribute('aria-hidden', 'true'); b.append(p); document.body.append(b);
  const e = document.createElement('style'); e.textContent = `#alavanca { position: fixed; left: 34px; bottom: 34px; z-index: 2; width: ${raio * 2}px; height: ${raio * 2}px; border: 2px solid rgba(255,255,255,.45); border-radius: 50%; background: rgba(12,14,22,.28); pointer-events: none; opacity: .7; visibility: hidden; } #alavanca i { position: absolute; left: 50%; top: 50%; width: 44px; height: 44px; margin: -22px; border-radius: 50%; background: rgba(255,255,255,.55); }
    .toque.jogando:not(.digitando):not(.no-deck) #alavanca { visibility: visible; } #alavanca.on { opacity: 1; }`; document.head.append(e);
  return {
    mover(x0, y0, x, y) { const dx = x - x0, dy = y - y0, k = Math.min(1, raio / (Math.hypot(dx, dy) || 1)); b.classList.add('on'); b.style.left = `${x0 - raio}px`; b.style.top = `${y0 - raio}px`; b.style.bottom = 'auto'; p.style.transform = `translate(${dx * k}px, ${dy * k}px)`; },
    soltar() { b.classList.remove('on'); b.style.left = b.style.top = b.style.bottom = p.style.transform = ''; },
  };
}
