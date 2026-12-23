// O mapinha das câmeras: planta baixa em SVG (0 a 100 nos dois eixos), com botões por cima das salas.
import { SALAS, VIGIA } from './planta.js?v=104';
// Passagens [x, y, largura, altura]: seguem os caminhos que os personagens usam em logica.js.
const PASSAGENS = [[12, 26, 8, 14], [46, 24, 8, 12], [80, 26, 8, 14], [28, 16, 6, 5], [30.5, 16, 4, 34], [28, 45, 9, 5], [29, 62, 42, 5], [46, 54, 8, 10], [28, 83, 10, 7], [62, 83, 10, 7]];
const ret = ([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`, bola = (x, y, r, a = r) => `M${x - r} ${y}a${r} ${a} 0 1 0 ${2 * r} 0a${r} ${a} 0 1 0 ${-2 * r} 0`;
const varios = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
// Móveis vistos de cima, só em traço.
const MOVEIS = {
  palco: 'M36 11Q50 17 64 11' + varios(9, i => `M${38 + i * 3} 3v2.2`) + varios(6, i => ret([39.5 + i * 3.7, 21.5, 2, 1.8])),
  ninho: bola(9, 11, 3.4) + bola(17.5, 11, 3.6) + bola(16.5, 11, 0.8, 1.1) + bola(18.6, 11.4, 0.8, 1.1) + bola(25, 23.5, 1.5) + bola(21.6, 24.3, 1.5),
  brinquedos: bola(77, 12, 4) + 'M73 12h8M77 8v8' + ret([84, 7.5, 11, 2]) + ret([90, 21, 3, 3]) + ret([87.5, 23, 2.4, 2.4]) + bola(75, 23.5, 2),
  servidores: [[5, 40], [21, 40], [5, 51], [21, 51]].map(([x, y]) => ret([x, y, 6, 6]) + `M${x} ${y + 2}h6M${x} ${y + 4}h6`).join(''),
  refeitorio: [[38.5, 38.5], [38.5, 47.5], [54.5, 38.5]].map(([x, y]) => ret([x, y, 7, 2.4]) + `M${x} ${y - 1.2}h7M${x} ${y + 3.6}h7`).join('') + bola(58, 50, 1.8),
  geradores: ret([73, 40, 10, 5]) + varios(4, i => `M${75 + i * 2} 41v3`) + bola(92, 43.5, 3) + ret([91, 50, 4, 7]) + 'M91 52.3h4M91 54.6h4',
  vigia: ret([43, 82, 14, 3.6]) + bola(50, 89.5, 2),
};
export function desenharMapa(el, aoEscolher) {
  const todas = [...SALAS.map(s => s.mapa), VIGIA.mapa, ...PASSAGENS].map(ret).join('');
  el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="parede" d="${todas}"/><path class="chao" d="${todas}"/><path class="movel" d="${Object.values(MOVEIS).join('')}"/><path class="porta" data-mapa="e" d="M33 82.4v8.2"/><path class="porta" data-mapa="d" d="M67 82.4v8.2"/></svg>`;
  const caixa = ([x, y, w, h]) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
  for (const s of SALAS) {
    const b = document.createElement('button'); b.style.cssText = caixa(s.mapa); b.dataset.cam = s.id; b.title = s.nome; b.setAttribute('aria-label', `Câmera ${s.num}: ${s.nome}`);
    b.innerHTML = `<b>${s.num}</b>`; b.onclick = () => aoEscolher(s.id); el.append(b);
  }
  const v = document.createElement('span'); v.textContent = 'VOCÊ'; v.style.cssText = caixa(VIGIA.mapa); el.append(v);
}
export function atualizarMapa(el, jogo) {
  for (const b of el.querySelectorAll('button')) b.classList.toggle('vendo', b.dataset.cam === jogo.camera);
  for (const p of el.querySelectorAll('[data-mapa]')) p.classList.toggle('fechada', jogo.portas[p.dataset.mapa]);
}
