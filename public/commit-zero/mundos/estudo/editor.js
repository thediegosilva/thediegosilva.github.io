// Editor de código das aulas. A folha colorida fica atrás do campo de texto, linha por linha.
// RE precisa de 6 grupos, nesta ordem: comentário, texto, espaço a completar, palavra da linguagem, número, função.
const $ = id => document.getElementById(id), esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), CLASSES = ['', 'c', 's', 'falta', 'k', 'n', 'f'];
export function criarEditor({ RE, recuo, abre, fecha, atalhos, comandos, aoMudar }) {
  const c = $('codigo'), cores = $('cores'), linhas = $('linhas'), S = ' '.repeat(recuo); let marca = null;
  const rolar = () => { cores.scrollTop = linhas.scrollTop = c.scrollTop; cores.scrollLeft = c.scrollLeft; };
  function pintar() {
    const t = c.value; let i = 0, h = ''; for (const m of t.matchAll(RE)) { h += `${esc(t.slice(i, m.index))}<span class="${CLASSES[m.findIndex((g, k) => k && g !== undefined)]}">${esc(m[0])}</span>`; i = m.index + m[0].length; } cores.innerHTML = `${h}${esc(t.slice(i))}\n`;
    linhas.innerHTML = t.split('\n').map((_, k) => (marca && marca[0] === k + 1 ? `<span class="${marca[1]}">${k + 1}</span>` : k + 1)).join('\n') + '\n'; rolar();
  }
  const marcar = (l, k) => { if ((!marca && !l) || (marca?.[0] === l && marca?.[1] === k)) return; marca = l ? [l, k] : null; pintar(); }, mexeu = () => { marca = null; aoMudar(); pintar(); };
  const inserir = (t, volta = 0) => { c.focus(); c.setRangeText(t, c.selectionStart, c.selectionEnd, 'end'); if (volta) c.selectionStart = c.selectionEnd -= volta; mexeu(); };
  c.addEventListener('input', mexeu); c.addEventListener('scroll', rolar);
  c.addEventListener('keydown', e => {
    if (e.isComposing) return; const ini = c.value.lastIndexOf('\n', c.selectionStart - 1) + 1, linha = c.value.slice(ini, c.selectionStart), vazia = c.selectionStart === c.selectionEnd && linha.length >= recuo && /^ +$/.test(linha);
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (e.shiftKey) { const n = Math.min(recuo, /^ */.exec(c.value.slice(ini))[0].length); if (n) { const s = c.selectionStart; c.setRangeText('', ini, ini + n); c.selectionStart = c.selectionEnd = Math.max(ini, s - n); mexeu(); } } else inserir(' '.repeat(recuo - linha.length % recuo)); }
    else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); const base = /^ */.exec(linha)[0], abriu = abre.test(linha), junto = abriu && fecha && fecha.test(c.value[c.selectionEnd] || ''); inserir(`\n${base}${abriu ? S : ''}${junto ? `\n${base}` : ''}`, junto ? base.length + 1 : 0); }
    else if (e.key === 'Backspace' && vazia && linha.length % recuo === 0) { e.preventDefault(); c.setRangeText('', c.selectionStart - recuo, c.selectionStart, 'end'); mexeu(); }
    else if (fecha && vazia && e.key.length === 1 && fecha.test(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); c.setRangeText('', c.selectionStart - recuo, c.selectionStart, 'end'); inserir(e.key); }
  });
  $('atalhos').replaceChildren(...atalhos.map(([t, x, r]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onpointerdown = e => e.preventDefault(); b.onclick = () => inserir(x, r); return b; }));
  $('comandos').querySelector('dl').replaceChildren(...comandos.flatMap(([q, t]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = q; dd.textContent = t; return [dt, dd]; }));
  return { pintar, marcar, inserir };
}
