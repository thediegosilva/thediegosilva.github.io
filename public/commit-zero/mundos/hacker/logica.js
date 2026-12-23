// Regras da Periferia, sem tela nem som: roda igual no navegador e nos testes.
import { T, LARG, ALT, celula, alturaEm, INICIO, TERMINAIS, SAIDA, PILHAS, POSTES, CAIXAS_SOM, CAMERAS, RONDAS } from './planta.js?v=105';

// Todos os números de dificuldade.
export const K = {
  jogador: { raio: 0.36, anda: 2.9, agacha: 1.5, corre: 5.3, folego: 4.5, volta: 0.55, olho: 1.62, olhoBaixo: 0.85, topo: 1.7, topoBaixo: 0.95 },
  robo: { altura: 3, olho: 2.65, anda: 2.05, corre: 4.7, vira: 2.6, viraCorre: 5, alcance: 18, abertura: 0.92, perto: 2.6, pega: 1.9, chama: 24, beco: 5, frustra: 4.5, esquece: 14, cerca: 8 }, // beco: até onde ele enxerga lá dentro; frustra: segundos batendo na entrada; cerca: metros à frente do jogador onde o reforço corta o caminho
  ver: { enche: 1.5, esvazia: 0.22, agachado: 0.55, luz: 1.5, escuro: 0.6, parado: 0.8, suspeita: 0.35 },
  barulho: { corre: 12, anda: 4.2, erro: 13, som: 24 },
  camera: { alcance: 14, abertura: 0.42, enche: 0.9 },
  // Lasers. carga: tempo de aviso; trava: no fim da carga ele para de corrigir a mira (hora de desviar); varre: m/s que o feixe persegue o jogador.
  laser: {
    juntos: 2, primeira: 0.1,
    olhos: { carga: 0.85, trava: 0.3, fogo: 0.5, dano: 30, raio: 0.4, min: 3.2, max: 21, espera: 2.4, varre: 2.2, altura: 2.55, frente: 0.3 },
    maos: { carga: 1.35, trava: 0.4, fogo: 0.8, dano: 55, raio: 0.6, min: 2.6, max: 16, espera: 3.8, varre: 0, altura: 2.05, frente: 0.95, estouro: 2.3 },
  },
  vida: { cheia: 100, atraso: 6, volta: 12 },
  hack: { alcance: 20, mira: 0.13, inicio: 3, max: 6, robo: 2, resto: 1, dormir: 9, luz: 40, camera: 30, som: 7, terminal: 2, codigos: 5 },
};
const { max, min, hypot, atan2, sin, cos, abs, PI, floor } = Math;
export const difAng = (a, b) => atan2(sin(a - b), cos(a - b));
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z), livreRobo = (c, l) => celula(c, l) === '.', anda = t => t === '.' || t === 'b';

// Linha de visão em 3D: as caixas baixas só escondem quem está agachado e longe o bastante do robô.
export function ve(x0, y0, z0, x1, y1, z1) {
  const d = hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.2);
  for (let i = 1; i < n; i++) { const k = i / n; if (alturaEm(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k) > y0 + (y1 - y0) * k) return false; }
  return true;
}
const VIZ = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
const aperto = Array.from({ length: LARG * ALT }, (_, i) => { const c = i % LARG, l = floor(i / LARG); return VIZ.some(([a, b]) => !anda(celula(c + a, l + b))) ? 1.2 : 0; });
// Célula de rua mais próxima que o robô alcança em pé (o jogador pode estar num beco).
export function ruaPerto(x, z) {
  const c = floor(x / T), l = floor(z / T); let m = null, md = 1e9;
  for (let r = 0; r < 9 && !m; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (livreRobo(c + a, l + b)) { const d = hypot((c + a + 0.5) * T - x, (l + b + 0.5) * T - z); if (d < md) { md = d; m = [c + a, l + b]; } }
  return m;
}
export function rota(de, para, passa = livreRobo) {
  const a = passa === livreRobo ? ruaPerto(de.x, de.z) : [floor(de.x / T), floor(de.z / T)], b = passa === livreRobo ? ruaPerto(para.x, para.z) : [floor(para.x / T), floor(para.z / T)]; if (!a || !b) return [];
  const id = (c, l) => l * LARG + c, custo = new Float32Array(LARG * ALT).fill(1e9), veio = new Int32Array(LARG * ALT).fill(-1), fila = [[0, a[0], a[1]]]; custo[id(...a)] = 0;
  while (fila.length) {
    let k = 0; for (let i = 1; i < fila.length; i++) if (fila[i][0] < fila[k][0]) k = i;
    const [, c, l] = fila.splice(k, 1)[0], q = id(c, l); if (c === b[0] && l === b[1]) break;
    for (const [dc, dl, p] of VIZ) {
      const nc = c + dc, nl = l + dl; if (!passa(nc, nl) || (dc && dl && !(passa(nc, l) && passa(c, nl)))) continue;
      const n = id(nc, nl), g = custo[q] + p + aperto[n]; if (g < custo[n] - 1e-4) { custo[n] = g; veio[n] = q; fila.push([g + hypot(nc - b[0], nl - b[1]), nc, nl]); }
    }
  }
  const r = []; let n = id(...b); if (veio[n] < 0 && n !== id(...a)) return []; while (n >= 0) { r.push({ x: (n % LARG + 0.5) * T, z: (floor(n / LARG) + 0.5) * T }); n = veio[n]; }
  r.reverse(); if (r.length > 1) r.shift(); return r;
}

class Robo {
  constructor(i, ronda) { this.id = i; this.ronda = ronda; this.alerta = 0; this.renascer(); }
  renascer() { const p = this.ronda[0], q = this.ronda[1]; Object.assign(this, { x: p.x, z: p.z, dir: atan2(q.x - p.x, q.z - p.z), i: 1, estado: 'patrulha', t: 0, espera: 0, alerta: 0, caminho: null, alvo: null, vel: 0, anim: 'parado', visto: null, semVer: 0, pontos: [], reCalc: 0, cede: 0, preso: 0, ignora: 0, ataque: null, recarga: 0, usou: null, cerca: 0, truques: new Set() }); }
}

export class Periferia {
  constructor(rng = Math.random, salvo = null) {
    this.rng = rng; this.eventos = []; this.tempo = 0; this.quedas = 0; this.hackeados = TERMINAIS.map((_, i) => !!salvo?.hackeados?.[i]); this.base = Number.isInteger(salvo?.base) && this.hackeados[salvo.base] ? salvo.base : -1;
    this.tempo = +salvo?.tempo || 0; this.quedas = +salvo?.quedas || 0;
    this.robos = RONDAS.map((r, i) => new Robo(i, r)); this.recomecar();
  }
  get todos() { return this.hackeados.every(Boolean); }
  exportar() { return { hackeados: this.hackeados, base: this.base, tempo: Math.round(this.tempo), quedas: this.quedas }; }
  emitir(tipo, d = {}) { this.eventos.push({ tipo, ...d }); }
  recomecar() {
    const b = this.base < 0 ? INICIO : TERMINAIS[this.base];
    this.jogador = { x: b.x, z: b.z + (this.base < 0 ? 0 : 1), yaw: this.base < 0 ? INICIO.yaw : PI, pitch: 0, agachado: this.base >= 0, folego: 1, cansado: false, vel: 0, passo: 0 };
    this.carga = K.hack.inicio; this.pilhas = PILHAS.map(() => true); this.invasao = null; this.pego = null; this.venceu = false; this.exposto = 0; this.vida = K.vida.cheia; this.ferido = 0;
    this.postes = POSTES.map(p => ({ ...p, tipo: 'poste', off: 0 })); this.sons = CAIXAS_SOM.map(p => ({ ...p, tipo: 'som', off: 0 })); this.cameras = CAMERAS.map((p, i) => ({ ...p, base: p.dir, tipo: 'camera', off: 0, alerta: 0, fase: i * 1.7, soou: 0 }));
    for (const r of this.robos) r.renascer();
    // Cada tentativa começa com as rondas em outro ponto, sempre longe do jogador.
    for (const r of this.robos) {
      const longe = r.ronda.map((p, i) => i).filter(i => dist(r.ronda[i], this.jogador) > 24), i = longe.length ? longe[floor(this.rng() * longe.length)] : r.ronda.reduce((m, p, k) => (dist(p, this.jogador) > dist(r.ronda[m], this.jogador) ? k : m), 0), q = r.ronda[(i + 1) % r.ronda.length];
      Object.assign(r, { x: r.ronda[i].x, z: r.ronda[i].z, i: (i + 1) % r.ronda.length, dir: atan2(q.x - r.ronda[i].x, q.z - r.ronda[i].z) });
    }
  }
  // 0 escuro, 1 debaixo de um poste aceso
  claridade(x, z) { let m = 0; for (const p of this.postes) if (!p.off) m = max(m, 1 - hypot(p.x - x, p.z - z) / p.raio); return max(0, min(1, m * 1.8)); }

  // ---- Jogador. e: { frente, lado, corre, agacha }
  mover(dt, e) {
    const j = this.jogador, C = K.jogador; let n = hypot(e.frente, e.lado); j.agachado = !!e.agacha || !!this.invasao; if (this.invasao) n = 0;
    const corre = e.corre && !j.agachado && !j.cansado && n > 0.3 && j.folego > 0; j.correndo = corre; const v = n ? (corre ? C.corre : j.agachado ? C.agacha : C.anda) * min(1, n) : 0; j.vel = v;
    j.folego = corre ? max(0, j.folego - dt / C.folego) : min(1, j.folego + dt / C.folego * C.volta); if (!j.folego) j.cansado = true; if (j.folego > 0.3) j.cansado = false;
    if (!v) return; const s = sin(j.yaw), c = cos(j.yaw), f = e.frente / n, l = e.lado / n;
    j.rumo = { x: -s * f + c * l, z: -c * f - s * l }; // para onde ele vai: os robôs usam para cercar
    this.empurrar(j, (-s * f + c * l) * v * dt, (-c * f - s * l) * v * dt);
    j.passo += v * dt; const passada = corre ? 2.3 : 1.6; if (j.passo > passada) { j.passo -= passada; this.emitir('passo', { corre, agachado: j.agachado }); if (!j.agachado) this.barulho(j.x, j.z, corre ? K.barulho.corre : K.barulho.anda, corre); }
  }
  empurrar(j, dx, dz) {
    const r = K.jogador.raio, bate = (x, z) => { for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (!anda(celula(floor((x + a) / T), floor((z + b) / T)))) return true; return false; };
    if (!bate(j.x + dx, j.z)) j.x += dx; if (!bate(j.x, j.z + dz)) j.z += dz;
  }
  barulho(x, z, raio, forte = true, fonte = null) {
    for (const r of this.robos) { const d = hypot(r.x - x, r.z - z); if (d > raio || r.estado === 'desligado' || r.estado === 'perseguir' || r.estado === 'grito') continue; if (!forte && d >= raio) continue;
      if (fonte) { if (r.truques.has(fonte)) { if (r.estado === 'patrulha') this.emitir('truque', { robo: r.id }); continue; } r.truques.add(fonte); } // cada robô só cai uma vez no mesmo alto-falante
      this.suspeitar(r, x, z); }
  }
  // Onde cortar o caminho do jogador: alguns metros à frente de onde ele está indo.
  corte(p, m) { const u = this.jogador.vel > 0.5 ? this.jogador.rumo : null, c = ruaPerto(p.x + (u?.x || 0) * m, p.z + (u?.z || 0) * m) || ruaPerto(p.x, p.z); return { x: (c[0] + 0.5) * T, z: (c[1] + 0.5) * T }; }
  // As bocas do beco onde está o ponto, para esperar do outro lado.
  bocas(x, z) {
    const vistos = new Set(), fila = [[floor(x / T), floor(z / T)]], b = []; while (fila.length) { const [c, l] = fila.pop(), k = l * LARG + c; if (vistos.has(k)) continue; vistos.add(k); if (celula(c, l) === '.') { b.push({ x: (c + 0.5) * T, z: (l + 0.5) * T }); continue; } if (celula(c, l) === 'b') fila.push([c + 1, l], [c - 1, l], [c, l + 1], [c, l - 1]); } return b;
  }
  outraBoca(r, p) { return celula(floor(p.x / T), floor(p.z / T)) === 'b' ? this.bocas(p.x, p.z).filter(b => dist(b, r) > 5).sort((a, b) => dist(b, r) - dist(a, r))[0] : null; }
  suspeitar(r, x, z) {
    if (['desligado', 'perseguir', 'grito'].includes(r.estado)) return; const novo = r.estado === 'patrulha';
    r.alvo = { x, z }; r.caminho = null; if (r.estado !== 'suspeita') { r.estado = 'suspeita'; r.t = novo ? 0.9 : 0.2; this.emitir('suspeita', { robo: r.id }); } r.chegou = 0; r.cerca = 0;
  }

  // ---- Invasão à distância
  alvoHack() {
    const j = this.jogador, y0 = j.agachado ? K.jogador.olhoBaixo : K.jogador.olho; let m = null, mn = 1e9;
    const lista = [...this.postes, ...this.sons, ...this.cameras, ...this.robos.map(r => ({ tipo: 'robo', id: r.id, x: r.x, z: r.z, y: 2, off: r.estado === 'desligado' ? 1 : 0 }))];
    for (const a of lista) {
      if (a.off) continue; const d = dist(a, j); if (d > K.hack.alcance || d < 0.3) continue;
      const h = abs(difAng(atan2(-(a.x - j.x), -(a.z - j.z)), j.yaw)), v = abs(atan2(a.y - y0, d) - j.pitch), folga = a.tipo === 'robo' ? max(K.hack.mira, 1.1 / d) : max(K.hack.mira, 0.5 / d), e = hypot(h * min(1, d / 3), v);
      if (e > folga || e / folga >= mn || !ve(j.x, y0, j.z, a.x, a.y, a.z)) continue; mn = e / folga; m = a;
    }
    return m && { tipo: m.tipo, id: m.id, x: m.x, y: m.y, z: m.z, d: dist(m, j), custo: m.tipo === 'robo' ? K.hack.robo : K.hack.resto };
  }
  invadir() {
    if (this.pego || this.venceu || this.invasao) return false; const a = this.alvoHack(); if (!a) { this.emitir('semAlvo'); return false; }
    if (this.carga < a.custo) { this.emitir('semCarga', { custo: a.custo }); return false; } this.carga -= a.custo;
    if (a.tipo === 'robo') { const r = this.robos[a.id]; r.estado = 'desligado'; r.t = K.hack.dormir; r.alerta = 0; r.vel = 0; r.caminho = null; r.ataque = null; }
    else { const o = { poste: this.postes, som: this.sons, camera: this.cameras }[a.tipo].find(q => q.id === a.id); o.off = K.hack[{ poste: 'luz', som: 'som', camera: 'camera' }[a.tipo]]; if (a.tipo === 'camera') o.alerta = 0; if (a.tipo === 'som') this.barulho(o.x, o.z, K.barulho.som, true, o.id); }
    this.emitir('invadiu', a); return true;
  }

  // ---- Usar o que está perto: terminal, pilha e saída
  alvoUso() {
    const j = this.jogador; let i = TERMINAIS.findIndex((t, k) => !this.hackeados[k] && dist(t, j) < 1.9); if (i >= 0) return { tipo: 'terminal', i };
    i = PILHAS.findIndex((p, k) => this.pilhas[k] && dist(p, j) < 1.6); if (i >= 0) return { tipo: 'pilha', i }; return dist(SAIDA, j) < 2.4 ? { tipo: 'saida' } : null;
  }
  usar() {
    if (this.pego || this.venceu) return; if (this.invasao) { this.invasao = null; this.emitir('largou'); return; } const a = this.alvoUso(); if (!a) return;
    if (a.tipo === 'terminal') { this.invasao = { i: a.i, feito: 0, ...this.sortearCodigos() }; this.emitir('terminal', { i: a.i }); }
    else if (a.tipo === 'pilha') { if (this.carga >= K.hack.max) { this.emitir('cheio'); return; } this.pilhas[a.i] = false; this.carga = min(K.hack.max, this.carga + 2); this.emitir('pilha'); }
    else if (this.todos) { this.venceu = true; this.emitir('venceu'); } else this.emitir('trancada', { faltam: this.hackeados.filter(h => !h).length });
  }
  sortearCodigos() {
    const g = []; while (g.length < 9) { const c = floor(this.rng() * 256).toString(16).toUpperCase().padStart(2, '0'); if (!g.includes(c)) g.push(c); }
    return { grade: g, ordem: Array.from({ length: K.hack.codigos }, () => floor(this.rng() * 9)) };
  }
  digitar(n) {
    const v = this.invasao; if (!v || !(n >= 0 && n < 9)) return;
    if (v.ordem[v.feito] !== n) { v.feito = 0; Object.assign(v, this.sortearCodigos()); this.barulho(this.jogador.x, this.jogador.z, K.barulho.erro); this.emitir('erro'); return; }
    if (++v.feito < v.ordem.length) { this.emitir('certo'); return; }
    this.hackeados[v.i] = true; this.base = v.i; this.invasao = null; this.carga = min(K.hack.max, this.carga + K.hack.terminal); this.emitir('hackeado', { i: v.i, faltam: this.hackeados.filter(h => !h).length });
  }

  // ---- O mundo
  atualizar(dt, e = { frente: 0, lado: 0 }) {
    if (this.venceu) return; this.tempo += dt; for (const o of [...this.postes, ...this.sons, ...this.cameras]) if (o.off) o.off = max(0, o.off - dt);
    if (this.pego) { const r = this.robos[this.pego.robo], j = this.jogador; r.dir += difAng(atan2(j.x - r.x, j.z - r.z), r.dir) * min(1, dt * 10); r.anim = this.pego.laser ? 'parado' : 'soco'; r.ataque = null; this.pego.t += dt; return; }
    this.mover(dt, e); this.ferido += dt; if (this.ferido > K.vida.atraso) this.vida = min(K.vida.cheia, this.vida + K.vida.volta * dt); this.exposto = 0; for (const c of this.cameras) this.moverCamera(c, dt); for (const r of this.robos) { this.moverRobo(r, dt); if (this.pego) return; }
  }
  // Quanto (0 a 1) um olho em (x, y, z) enxerga o jogador agora.
  visao(x, y, z, dir, alcance, abertura, perto = 0) {
    const j = this.jogador, d = hypot(j.x - x, j.z - z); if (d > alcance) return 0; const a = abs(difAng(atan2(j.x - x, j.z - z), dir)); if (a > abertura && d > perto) return 0;
    const topo = j.agachado ? K.jogador.topoBaixo : K.jogador.topo; if (!ve(x, y, z, j.x, topo - 0.1, j.z)) return 0;
    const V = K.ver, luz = this.claridade(j.x, j.z); let f = (1.15 - d / alcance) ** 1.4 * (j.agachado ? V.agachado : 1) * (V.escuro + (V.luz - V.escuro) * luz) * (j.vel ? (j.correndo ? 1.4 : 1) : V.parado); if (d < 4) f = max(f, 1.4); return f;
  }
  moverCamera(c, dt) {
    if (c.off) return; const f = this.visao(c.x, c.y, c.z, c.dir, K.camera.alcance, K.camera.abertura); c.soou = max(0, c.soou - dt);
    if (f) { const j = this.jogador; c.alerta = min(1, c.alerta + f * K.camera.enche * dt); c.dir += difAng(atan2(j.x - c.x, j.z - c.z), c.dir) * min(1, dt * 2); this.exposto = max(this.exposto, c.alerta); }
    else { c.alerta = max(0, c.alerta - dt * 0.35); c.fase += dt * 0.5; const alvo = c.base + sin(c.fase) * c.giro; c.dir += difAng(alvo, c.dir) * min(1, dt * 1.5); }
    if (c.alerta >= 1 && !c.soou) { c.soou = 8; c.alerta = 0.5; this.emitir('camera', { x: c.x, z: c.z }); const j = this.jogador; for (const r of [...this.robos].sort((a, b) => dist(a, j) - dist(b, j)).slice(0, 2)) this.suspeitar(r, j.x, j.z); }
  }
  andar(r, dt, alvo, vel, vira) {
    if (!r.caminho || (r.reCalc -= dt) <= 0) { r.caminho = rota(r, alvo); r.reCalc = vel > 3 ? 0.35 : 3; } const p = r.caminho[0]; if (!p) { r.vel = 0; return true; }
    const dx = p.x - r.x, dz = p.z - r.z, d = hypot(dx, dz); if (d < 0.35) { r.caminho.shift(); if (!r.caminho.length) { r.vel = 0; return true; } return false; }
    const a = difAng(atan2(dx, dz), r.dir); r.dir += max(-vira * dt, min(vira * dt, a));
    // Um robô de cada vez: o de número maior cede a passagem por um instante.
    const frente = this.robos.some(q => q.id < r.id && q.estado !== 'desligado' && dist(q, r) < 2.6 && abs(difAng(atan2(q.x - r.x, q.z - r.z), r.dir)) < 1); if (frente && r.cede < 1.5) { r.cede += dt; r.vel = 0; return false; } if (!frente) r.cede = max(0, r.cede - dt);
    const v = abs(a) > 1.1 ? 0 : vel * (1 - abs(a) * 0.5), k = min(d, v * dt); r.vel = v; r.x += dx / d * k; r.z += dz / d * k; return false;
  }
  moverRobo(r, dt) {
    const R = K.robo, j = this.jogador; r.vel = 0;
    if (r.estado === 'desligado') { r.t -= dt; r.anim = r.t > 3.1 ? 'cair' : 'levantar'; if (r.t <= 0) { this.emitir('religou', { robo: r.id }); r.estado = 'patrulha'; r.caminho = null; this.suspeitar(r, r.x + sin(r.dir) * 3, r.z + cos(r.dir) * 3); } return; }
    const noBeco = celula(floor(j.x / T), floor(j.z / T)) === 'b', longe = noBeco && dist(r, j) > R.beco; r.ignora = max(0, r.ignora - dt);
    const caca = r.estado === 'perseguir' || r.estado === 'grito', f = longe || (noBeco && r.ignora) ? 0 : this.visao(r.x, R.olho, r.z, r.dir, R.alcance * (caca ? 1.4 : 1), caca ? 1.5 : R.abertura, R.perto);
    r.alerta = f ? min(1, r.alerta + f * K.ver.enche * dt) : max(caca ? 1 : 0, r.alerta - K.ver.esvazia * dt); r.vendo = !!f; if (f) { r.visto = { x: j.x, z: j.z }; this.exposto = max(this.exposto, r.alerta); }
    if (!caca && r.alerta >= 1) { r.estado = 'grito'; r.t = 0.95; r.anim = 'grito'; r.caminho = null; this.emitir('alerta', { robo: r.id }); const q = this.robos.filter(q => q !== r && q.estado === 'patrulha' && dist(q, r) < R.chama).sort((a, b) => dist(a, r) - dist(b, r))[0]; if (q) { const p = this.corte(j, K.robo.cerca); this.suspeitar(q, p.x, p.z); q.cerca = 9; this.emitir('reforco', { robo: q.id }); } return; }
    if (!caca && f && r.alerta > K.ver.suspeita) this.suspeitar(r, j.x, j.z);
    const viraPara = (x, z, v) => { const a = difAng(atan2(x - r.x, z - r.z), r.dir); r.dir += max(-v * dt, min(v * dt, a)); return abs(a); };
    switch (r.estado) {
      case 'patrulha': {
        const p = r.ronda[r.i], vel = R.anda * (this.todos ? 1.15 : 1); if (r.espera > 0) { r.espera -= dt; r.anim = 'olhar'; return; }
        r.anim = 'andar'; if (this.andar(r, dt, p, vel, R.vira)) { r.espera = p.pausa; r.i = (r.i + 1) % r.ronda.length; r.caminho = null; } break; }
      case 'suspeita':
        // Reforço: enquanto um colega vê o jogador, ele corrige o ponto de corte.
        if (r.cerca > 0 && floor(r.cerca) !== floor(r.cerca -= dt) && this.robos.some(q => q !== r && q.estado === 'perseguir' && q.vendo)) { r.alvo = this.corte(j, R.cerca); r.caminho = null; r.chegou = 0; }
        if (r.t > 0) { r.t -= dt; r.anim = 'parado'; viraPara(r.alvo.x, r.alvo.z, 3); return; }
        if (r.chegou) { r.anim = 'olhar'; r.chegou -= dt; r.dir += sin(this.tempo * 1.3 + r.id) * dt * 0.9; if (r.chegou <= 0) { if (r.pontos.length) { r.alvo = r.pontos.shift(); r.caminho = null; r.chegou = 0; } else { r.estado = 'patrulha'; r.caminho = null; r.alerta = min(r.alerta, 0.2); this.emitir('desistiu', { robo: r.id }); } } return; }
        r.anim = 'andar'; if (this.andar(r, dt, r.alvo, R.anda * 1.15, R.vira)) r.chegou = 3.2; break;
      case 'grito': viraPara(j.x, j.z, 4); r.t -= dt; if (r.t <= 0) { r.estado = 'perseguir'; r.recarga = K.laser.primeira; r.semVer = 0; r.anim = 'correr'; } break;
      case 'perseguir': {
        r.semVer = f ? 0 : r.semVer + dt; const alvo = r.semVer < 0.7 ? j : r.visto || j; if (r.semVer < 0.7) r.visto = { x: j.x, z: j.z }; r.anim = 'correr';
        const d = dist(r, j); if (d < R.pega && ve(r.x, 1.6, r.z, j.x, 0.9, j.z)) { this.pego = { robo: r.id, t: 0 }; this.quedas++; this.invasao = null; r.anim = 'soco'; this.emitir('pego', { robo: r.id }); return; }
        if (r.ataque) { this.disparar(r, dt); return; } r.recarga = max(0, r.recarga - dt);
        const tipo = r.recarga ? null : this.escolherLaser(r, d, !!f, noBeco); if (tipo) { r.ataque = { tipo, t: 0, fase: 'carga', x: r.visto.x, y: 1, z: r.visto.z, acertou: false }; r.anim = 'parado'; r.caminho = null; this.emitir('carrega', { robo: r.id, laser: tipo, situacao: this.vida <= 45 ? 'critico' : noBeco ? 'beco' : !f ? 'cobertura' : j.correndo ? 'fuga' : 'laser' }); return; }
        const chegou = this.andar(r, dt, alvo, R.corre, R.viraCorre); if (chegou) { viraPara(alvo.x, alvo.z, 5); r.anim = noBeco ? 'soco' : 'parado'; r.caminho = null; }
        // Não cabe no beco: bate na entrada, se frustra e vai conferir a outra saída.
        if (chegou && noBeco) { if (floor(r.preso) !== floor(r.preso += dt)) this.emitir('murro', { robo: r.id }); if (r.preso > R.frustra) {
          const s = this.outraBoca(r, j); Object.assign(r, { preso: 0, ignora: R.esquece, estado: s ? 'suspeita' : 'patrulha', alvo: s, t: 0, chegou: 0, cerca: 0, alerta: 0, caminho: null, pontos: [] }); this.emitir(s ? 'flanco' : 'desistiu', { robo: r.id }); return; } } else r.preso = max(0, r.preso - dt * 0.5);
        if (r.semVer > (chegou ? 1.2 : 5)) { // perdeu: procura primeiro para o lado aonde o jogador fugiu, depois em volta
          r.estado = 'suspeita'; r.t = 0; r.alerta = 0.6; r.chegou = 0; r.alvo = r.visto; r.caminho = null; r.pontos = [0, 1].map(k => { const u = j.rumo, a = (u && !k ? atan2(u.x, u.z) : this.rng() * PI * 2), c = ruaPerto(r.visto.x + sin(a) * 9, r.visto.z + cos(a) * 9); return { x: (c[0] + 0.5) * T, z: (c[1] + 0.5) * T }; }); const b = this.outraBoca(r, r.visto); if (b) r.pontos = [b]; this.emitir(b ? 'flanco' : 'perdeu', { robo: r.id });
        } break; }
    }
    if (r.estado !== 'grito' && !r.vel && ['andar', 'correr'].includes(r.anim)) r.anim = 'parado';
  }

  // ---- Lasers: ele escolhe pela situação.
  // Olhos: rápido, fino, de longe e contra quem corre. Mãos: demora, mas o estouro pega quem está parado, atrás de caixa ou no beco.
  escolherLaser(r, d, vendo, noBeco) {
    const L = K.laser, j = this.jogador; if (this.robos.filter(q => q.ataque).length >= L.juntos) return null;
    const tiro = ve(r.x, L.maos.altura, r.z, j.x, 1.2, j.z), atras = !vendo && r.semVer < 2.5 && !noBeco && tiro; // agachado atrás de uma caixa
    let o = vendo && d > L.olhos.min && d < L.olhos.max ? 0.45 + (d > 9 ? 0.4 : 0) + (j.correndo ? 0.35 : 0) : 0, m = (vendo || atras || (noBeco && tiro)) && d > L.maos.min && d < L.maos.max ? 0.3 + (j.vel < 1.6 ? 0.3 : 0) + (d < 9 ? 0.15 : 0) + (atras || noBeco ? 0.6 : 0) + (this.robos.some(q => q.ataque?.tipo === 'olhos') ? 0.2 : 0) : 0;
    if (r.usou === 'olhos') o -= 0.25; if (r.usou === 'maos') m -= 0.25; if (o > 0) o += this.rng() * 0.6; if (m > 0) m += this.rng() * 0.6; return o <= 0 && m <= 0 ? null : o >= m ? 'olhos' : 'maos';
  }
  // Até onde o feixe vai: parede, caixa ou chão.
  feixe(r) {
    const a = r.ataque, L = K.laser[a.tipo], x = r.x + sin(r.dir) * L.frente, z = r.z + cos(r.dir) * L.frente, y = L.altura, dx = a.x - x, dy = a.y - y, dz = a.z - z, n = hypot(dx, dy, dz) || 1, p = { x, y, z };
    for (let k = 0; k < 28; k += 0.15) { const q = { x: x + dx / n * k, y: y + dy / n * k, z: z + dz / n * k }; if (q.y <= 0.02 || alturaEm(q.x, q.z) > q.y) break; Object.assign(p, q); } return { x, y, z, fim: p };
  }
  disparar(r, dt) {
    const a = r.ataque, L = K.laser[a.tipo], j = this.jogador; a.t += dt; r.anim = 'parado'; const vira = difAng(atan2(a.x - r.x, a.z - r.z), r.dir), topo = j.agachado ? K.jogador.topoBaixo : K.jogador.topo; r.dir += max(-4 * dt, min(4 * dt, vira));
    if (a.fase === 'carga') {
      if (a.t < L.carga - L.trava) { const k = min(1, dt * 9); a.x += (j.x - a.x) * k; a.z += (j.z - a.z) * k; a.y = topo * 0.55; }
      if (a.t >= L.carga) { a.fase = 'fogo'; a.t = 0; this.emitir('laser', { robo: r.id, laser: a.tipo }); } return;
    }
    if (L.varre) { const dx = j.x - a.x, dz = j.z - a.z, d = hypot(dx, dz), k = min(d, L.varre * dt); if (d > 0.01) { a.x += dx / d * k; a.z += dz / d * k; } }
    const F = this.feixe(r), P = F.fim; a.fim = P;
    if (!a.acertou) {
      const vx = P.x - F.x, vz = P.z - F.z, k = max(0, min(1, ((j.x - F.x) * vx + (j.z - F.z) * vz) / (vx * vx + vz * vz || 1))), y = F.y + (P.y - F.y) * k; let dano = 0;
      if (hypot(F.x + vx * k - j.x, F.z + vz * k - j.z) < L.raio + 0.25 && y < topo + 0.25) dano = L.dano;
      else if (L.estouro) { const e = hypot(P.x - j.x, P.z - j.z); if (e < L.estouro && ve(P.x, 2.75, P.z, j.x, 2.75, j.z)) dano = L.dano * (0.7 - 0.35 * e / L.estouro); }
      if (dano) { a.acertou = true; this.ferido = 0; this.vida = max(0, this.vida - dano); this.emitir('atingido', { robo: r.id, laser: a.tipo, dano }); if (this.invasao) { this.invasao = null; this.emitir('largou'); } if (!this.vida) { this.pego = { robo: r.id, t: 0, laser: true }; this.quedas++; this.emitir('pego', { robo: r.id, laser: true }); return; } }
    }
    if (a.t >= L.fogo) { r.usou = a.tipo; r.ataque = null; r.recarga = L.espera * (0.85 + this.rng() * 0.4); if (celula(floor(j.x / T), floor(j.z / T)) === 'b') r.preso += 1; }
  }
}
