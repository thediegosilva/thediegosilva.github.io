// O mundo e o código do jogador rodam aqui, fora da tela. Se o código travar, a tela troca este operário por outro.
import { Mundo } from './logica.js?v=104';
import { AULAS, PROVA } from './niveis.js?v=104';
let M = null;
onmessage = ({ data: d }) => {
  if (d.t === 'abrir') { M = new Mundo(d.a === AULAS.length ? PROVA : AULAS[d.a].passos[d.p]); if (d.codigo !== undefined) M.rodar(d.codigo); }
  if (M) { if (d.t === 'tick') M.tick(d.dt, d.tecla); const ev = M.eventos.splice(0); postMessage({ n: d.n, abriu: d.t === 'abrir', e: M.estado(), ev, saida: M.m.saida }); }
};
