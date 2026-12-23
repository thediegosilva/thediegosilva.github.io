// O MAPA MENTAL: a chance de o jogador estar em cada pedaço do mapa, segundo o que o Dog viu, ouviu e cheirou.
// Viu: certeza. Perdeu de vista: a certeza se espalha pelos caminhos possíveis, puxada pela direção da fuga e pelos hábitos.
// Olhou e não achou: a chance dali cai e sobra para os outros lugares. É assim que ele chega ao armário certo por eliminação.
// REGRA: nada aqui lê a posição do jogador, a não ser em viu(), chamado só quando os olhos dele alcançam.
import { T, LARG, ALT } from './salas.js?v=105';
import { AJUSTES } from './ajustes.js?v=105';
const K = AJUSTES.crenca, N = LARG * ALT, meio = k => ({ x: (k % LARG + 0.5) * T, z: (Math.floor(k / LARG) + 0.5) * T }), chave = p => Math.floor(p.z / T) * LARG + Math.floor(p.x / T);

export class Crenca {
  constructor(jogo) { this.jogo = jogo; this.nova(); }
  nova() { this.p = new Float32Array(N); this.arm = new Float32Array(this.jogo.esconderijos.length); this.contato = 999; this.vel = { x: 0, z: 0 }; this.t = 0; this.fracoT = 0; this.vazia = true; this.resumo = null; }
  // Onde dá para uma pessoa estar: células ligadas ao Dog por portas destrancadas, com luz ou sem.
  mapa() {
    const g = this.jogo, ch = g.mundo.versao + '|' + g.portas.map(q => +(q.aberta || g.destrancada(q))).join(''); if (this.ch === ch) return this.cels;
    const l = g.busca(g.sentinela).map(q => q.l * LARG + q.c); if (l.length < 6 && this.cels) return this.cels;
    const tem = new Set(l); this.ch = ch; this.cels = l; this.viz = new Map(l.map(k => [k, [k + 1, k - 1, k + LARG, k - LARG].filter(q => tem.has(q))])); this.sala = new Map(l.map(k => [k, g.salaDe(meio(k))])); this.portaArm = g.esconderijos.map(e => chave(e.entrada));
    for (let k = 0; k < N; k++) if (!tem.has(k)) this.p[k] = 0; return l;
  }
  viu(j) { this.mapa(); this.p.fill(0); this.arm.fill(0); this.p[chave(j)] = 1; this.vel = { x: j.vx || 0, z: j.vz || 0 }; this.contato = 0; this.vazia = false; this.resumo = null; }
  // Uma pista: som, pegada, porta que mudou, armadilha. `certeza` de 0 a 1, `raio` é o tamanho da dúvida em metros.
  pista(onde, certeza, raio) {
    const l = this.mapa(), w = l.map(k => { const m = meio(k), d = Math.hypot(m.x - onde.x, m.z - onde.z); return d > raio * 3 + T ? 0 : Math.exp(-d * d / (2 * raio * raio + 1)); }), s = w.reduce((a, b) => a + b, 0); if (!s) return;
    l.forEach((k, i) => { this.p[k] = this.p[k] * (1 - certeza) + certeza * w[i] / s; }); for (let i = 0; i < this.arm.length; i++) this.arm[i] *= 1 - certeza;
    if (certeza > 0.6) this.contato = Math.min(this.contato, 3); this.vazia = false; this.resumo = null;
  }
  // Som fraco, longe demais para saber de onde: só a direção, com erro que cresce com a distância.
  somFraco(onde, d) { const g = this.jogo; if (this.fracoT > 0) return; this.fracoT = K.intervaloSom; const e = () => (g.rng() - 0.5) * d * K.erroSom * 2; this.pista({ x: onde.x + e(), z: onde.z + e() }, 0.35, 2 + d * 0.35); }
  // Conferiu este armário. `certo`: abriu e estava vazio. Senão, só encostou o ouvido.
  conferiu(e, certo) { this.arm[e.id] *= certo ? 0 : 0.35; this.resumo = null; }
  tick(dt) {
    this.contato += dt; this.fracoT -= dt; if ((this.t += dt) < 0.25) return; const d = this.t; this.t = 0; const g = this.jogo, l = this.mapa(), P = g.diretor.perfil, s = g.sentinela, p = this.p; this.resumo = null;
    if (this.vazia) { for (const k of l) p[k] = 1 / l.length; this.vazia = false; }
    const v = this.contato < 6 ? 3.8 : this.contato < 25 ? 2 : 0.9, sai = Math.min(0.6, v * d / T), rapido = Math.hypot(this.vel.x, this.vel.z), puxa = this.contato < 5 && rapido > 1 ? 1.3 : 0, novo = new Float32Array(N);
    for (const k of l) {
      const q = p[k]; if (q < 1e-7) continue; const vs = this.viz.get(k), a = this.sala.get(k), rota = P.transicoes[a]; let soma = 0;
      const w = vs.map(n => { let x = 1; const b = this.sala.get(n); if (puxa) { const dc = Math.abs(n - k) === 1 ? n - k : 0, dl = dc ? 0 : Math.sign(n - k); x *= Math.exp(puxa * (dc * this.vel.x + dl * this.vel.z) / rapido); } if (b !== a && rota?.[b]) x *= 1 + Math.min(2, rota[b] * 0.4); soma += x; return x; });
      novo[k] += q * (1 - (vs.length ? sai : 0)); vs.forEach((n, i) => { novo[n] += q * sai * w[i] / soma; });
    }
    // Quem costuma se esconder entra no armário por perto: parte da chance fica lá dentro.
    const hab = P.habitoEsconder; g.esconderijos.forEach((e, i) => { const k = this.portaArm[i]; if (e.quebrado) { novo[k] += this.arm[i]; this.arm[i] = 0; return; } const entra = novo[k] * Math.min(0.5, d * (0.05 + 0.25 * hab + 0.12 * Math.min(3, P.esconderijos[e.id] || 0)) * (this.contato < 20 ? 2 : 1)), volta = this.arm[i] * d * 0.012; novo[k] += volta - entra; this.arm[i] += entra - volta; });
    this.p = novo;
    // Olhar e não ver também é informação.
    if (!g.cerebro.O.ve && !s.forro && !(s.cego > 0) && s.estado !== 'atordoada') for (const k of l) {
      if (novo[k] < 1e-5) continue; const m = meio(k), x = m.x - s.x, z = m.z - s.z, r = Math.hypot(x, z); if (r > K.vista || (r > 2 && (x * Math.sin(s.dir) + z * Math.cos(s.dir)) / r < 0.54) || !g.ve(s, m)) continue; novo[k] *= r < 3.2 ? 0.03 : r < 6 ? 0.35 : 0.75;
    }
    let t = 0; for (const k of l) t += novo[k]; for (const a of this.arm) t += a; if (t < 1e-5) { this.vazia = true; return; } for (const k of l) novo[k] /= t; for (let i = 0; i < this.arm.length; i++) this.arm[i] /= t;
  }
  // O que ele conclui: chance por sala, o ponto mais provável e o armário mais suspeito.
  concluir() {
    if (this.resumo) return this.resumo; const l = this.mapa(); if (this.vazia) { for (const k of l) this.p[k] = 1 / l.length; this.vazia = false; } const salas = {}; let m = -1, topo = 0; const soma = k => this.p[k] + this.viz.get(k).reduce((a, n) => a + this.p[n], 0) * 0.5;
    for (const k of l) { const a = this.sala.get(k); salas[a] = (salas[a] || 0) + this.p[k]; const q = soma(k); if (q > topo) { topo = q; m = k; } }
    let arm = null, chance = 0; this.arm.forEach((v, i) => { const a = this.sala.get(this.portaArm[i]); if (a) salas[a] = (salas[a] || 0) + v; if (v > chance) { chance = v; arm = this.jogo.esconderijos[i]; } });
    const [sala, prob] = Object.entries(salas).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    return this.resumo = { salas, sala, prob, topo, pos: m >= 0 ? meio(m) : null, armario: arm, chance };
  }
  peso(k) { const { topo } = this.concluir(); return topo ? Math.min(1, this.p[k] / topo) : 0; }
}
