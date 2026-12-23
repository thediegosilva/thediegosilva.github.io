// O MUNDO FÍSICO: circuitos de luz, objetos que se empurram e buracos que ficam. Tudo o que ele quebra continua quebrado.
import { T, MAPA, LARG, ALT, SALAS, LAMPADAS, ARMARIOS, VAOS, FRAGMENTOS, SALVAMENTOS, PONTOS, donoDe } from './salas.js?v=105';
import { AJUSTES as K } from './ajustes.js?v=105';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), meio = (c, l) => ({ x: (c + 0.5) * T, z: (l + 0.5) * T });
const LADOS = [[0, -1], [0, 1], [-1, 0], [1, 0]], vago = (c, l) => MAPA[l]?.[c] === '.' && !!donoDe(c, l);
const ocupadas = new Set([...ARMARIOS, ...FRAGMENTOS, ...SALVAMENTOS, ...Object.values(PONTOS), ...LAMPADAS.map(p => [p.c, p.l])].map(([c, l]) => l * LARG + c));
const longeDe = (c, l, n) => VAOS.every(v => Math.abs(v.c - c) + Math.abs(v.l - l) > n || Math.abs(v.c - c) > n || Math.abs(v.l - l) > n);

// Um interruptor por sala: na parede, perto da lâmpada, longe de porta e armário.
export const INTERRUPTORES = SALAS.map(s => {
  let melhor = null, nota = -1e9; const ls = LAMPADAS.filter(p => donoDe(p.c, p.l) === s.id);
  for (let l = s.l0; l <= s.l1; l++) for (let c = s.c0; c <= s.c1; c++) {
    if (!vago(c, l) || ocupadas.has(l * LARG + c)) continue;
    for (const [dx, dz] of LADOS) {
      if (MAPA[l + dz]?.[c + dx] !== '#') continue;
      // Ao lado da entrada: quem chega acende logo, e ele alcança com o braço sem pisar na luz.
      const d = Math.min(...ls.map(p => Math.hypot(p.c - c, p.l - l))), perto = VAOS.filter(v => v.c >= s.c0 - 1 && v.c <= s.c1 + 1 && v.l >= s.l0 - 1 && v.l <= s.l1 + 1), livres = perto.filter(v => !v.porta);
      const e = Math.min(...(livres.length ? livres : perto).map(v => Math.hypot(v.c - c, v.l - l))), porta = perto.some(v => v.porta && Math.abs(v.c - c) + Math.abs(v.l - l) < 2), n = -e - d * 0.9 - (porta ? 8 : 0);
      if (n > nota) { nota = n; melhor = { c, l, dx, dz }; }
    }
  }
  // Sala sem parede livre: o interruptor fica num poste, na célula da lâmpada.
  const q = melhor || { c: ls[0].c, l: ls[0].l, dx: 0, dz: -0.6 }, m = meio(q.c, q.l), k = T / 2 - 0.05;
  return { sala: s.id, nome: s.nome, x: m.x + q.dx * k, z: m.z + q.dz * k, dx: q.dx, dz: q.dz, y: 1.35, poste: !melhor };
});
// Caixas e carrinhos soltos, encostados na parede.
export const OBJETOS = SALAS.flatMap((s, i) => {
  if (['cela', 'nucleo', 'covil'].includes(s.id)) return [];
  const cs = [];
  for (let l = s.l0; l <= s.l1; l++) for (let c = s.c0; c <= s.c1; c++) {
    if (!vago(c, l) || ocupadas.has(l * LARG + c) || !longeDe(c, l, 1) || INTERRUPTORES.some(q => Math.hypot(q.x - meio(c, l).x, q.z - meio(c, l).z) < T)) continue;
    const livres = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => MAPA[l + b]?.[c + a])).filter(x => x === '.').length, lado = LADOS.find(([a, b]) => MAPA[l + b]?.[c + a] !== '.' );
    if (livres >= 6 && lado) cs.push({ c, l, lado });
  }
  if (!cs.length) return [];
  const q = cs[(i * 7 + 3) % cs.length], m = meio(q.c, q.l), tipo = i % 3 === 1 ? 'carrinho' : 'caixa', r = tipo === 'caixa' ? 0.55 : 0.78, k = T / 2 - r - 0.08;
  return [{ x: m.x + q.lado[0] * k, z: m.z + q.lado[1] * k, r, tipo }];
});
// DUTOS: pares de grades no pé da parede. Só abrem quando já existe caminho andando entre as duas salas (não pulam porta trancada).
const PARES = [['refeitorio', 'enfermaria'], ['lavanderia', 'servidores'], ['banheiro', 'biblioteca'], ['dormitorio', 'oficina'], ['gerador', 'recreacao'], ['laboratorio', 'escritorios'], ['caldeiras', 'robotica'], ['deposito', 'bombas']];
export const DUTOS = PARES.map((par, id) => {
  const pontas = par.map(sala => {
    const s = SALAS.find(q => q.id === sala); let m = null, nota = -1e9;
    for (let l = s.l0; l <= s.l1; l++) for (let c = s.c0; c <= s.c1; c++) {
      const p = meio(c, l); if (!vago(c, l) || ocupadas.has(l * LARG + c) || !longeDe(c, l, 1) || INTERRUPTORES.some(q => Math.hypot(q.x - p.x, q.z - p.z) < T) || OBJETOS.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 2)) continue;
      for (const [dx, dz] of LADOS) {
        if (MAPA[l + dz]?.[c + dx] !== '#') continue; // de frente para espaço aberto e longe da lâmpada
        const n = [1, 2, 3].filter(i => MAPA[l - dz * i]?.[c - dx * i] === '.').length + Math.min(...LAMPADAS.filter(q => donoDe(q.c, q.l) === sala).map(q => Math.hypot(q.c - c, q.l - l))) * 0.4;
        if (n > nota) { nota = n; m = { sala, nome: s.nome, x: p.x + dx * T / 2, z: p.z + dz * T / 2, dx, dz, pe: p, c, l }; }
      }
    }
    return m;
  });
  const comp = dist(pontas[0].pe, pontas[1].pe); return { id, pontas, comp, dur: Math.max(K.duto.min, Math.min(K.duto.max, comp / K.duto.velocidade)) };
});
// ESTANTES de servidor em pé, encostadas de um lado de um vão sem porta. Derrubadas, atravessam a passagem.
// `eixo`: por onde se atravessa o vão; `lado`: em qual batente ela está.
export const ESTANTES = [];
for (const v of VAOS) {
  const m = meio(v.c, v.l); if (v.porta || ESTANTES.some(e => Math.hypot(e.x - m.x, e.z - m.z) < K.estante.distancia)) continue;
  ESTANTES.push({ ...m, c: v.c, l: v.l, eixo: v.vertical ? 'z' : 'x', outro: v.vertical ? 'x' : 'z', lado: ESTANTES.length % 2 ? 1 : -1 });
}
export const ESTANTE = { fundo: 0.45, larg: 0.9, alt: 2.1, recuo: T / 2 - 0.27 }; // medidas em metros
// Paredes de uma célula com chão livre dos dois lados: por aqui ele pode abrir caminho.
export const PAREDES = [];
for (let l = 1; l < ALT - 1; l++) for (let c = 1; c < LARG - 1; c++) if (MAPA[l][c] === '#') for (const [dc, dl] of [[1, 0], [0, 1]]) {
  const a = donoDe(c - dc, l - dl), b = donoDe(c + dc, l + dl), solta = (x, y) => !ARMARIOS.some(([p, q]) => p === x && q === y) && !INTERRUPTORES.some(q => Math.floor(q.x / T) === x && Math.floor(q.z / T) === y) && !DUTOS.some(d => d.pontas.some(q => q.c === x && q.l === y));
  if (a && b && a !== b && a !== 'saida' && b !== 'saida' && vago(c - dc, l - dl) && vago(c + dc, l + dl) && solta(c - dc, l - dl) && solta(c + dc, l + dl) && VAOS.every(v => Math.abs(v.c - c) + Math.abs(v.l - l) > 1)) PAREDES.push({ c, l, vertical: !dc, a: [c - dc, l - dl], b: [c + dc, l + dl], sala: a });
}

export class Mundo {
  constructor(jogo, salvo) {
    this.jogo = jogo; this.versao = 0; this.acesas = []; this.claras = new Set(); this.margem = new Set(); this.recalc = 0;
    this.lampadas = LAMPADAS.map(({ c, l, cor, altura }) => ({ ...meio(c, l), cor, altura, sala: donoDe(c, l), inteira: true, acesa: false }));
    this.circuitos = INTERRUPTORES.map(q => ({ ...q, ligado: false, fio: true, desde: 0, lampadas: this.lampadas.filter(p => p.sala === q.sala) }));
    this.objetos = OBJETOS.map((o, id) => ({ ...o, id, y: 0, vy: 0, rolo: 0, vx: 0, vz: 0, giro: 0, preso: 0, quebrado: false }));
    this.dutos = DUTOS.map(d => ({ ...d, usos: 0 }));
    this.estantes = ESTANTES.map((e, id) => { const estado = [1, 2].includes(salvo?.estantes?.[id]) ? salvo.estantes[id] : 0; return { ...e, id, estado, queda: +!!estado }; }); // estado: 0 em pé, 1 caída, 2 destruída
    this.ciladas = []; for (const v of salvo?.ciladas || []) if (this.cabeCilada(v)) this.novaCilada(v);
    this.paredes = []; this.tetos = []; this.abertas = new Map();
    for (const [c, l] of salvo?.paredes || []) { const p = PAREDES.find(q => q.c === c && q.l === l); if (p) this.abrirParede(p, true); }
    for (const [x, z, altura] of salvo?.tetos || []) this.tetos.push({ x, z, altura });
    (salvo?.luz || []).forEach(([fio, ls], i) => { const q = this.circuitos[i]; if (q) { q.fio = !!fio; q.lampadas.forEach((p, k) => { p.inteira = ls?.[k] !== 0; }); } });
    (salvo?.objetos || []).forEach(([x, z, quebrado], i) => { if (this.objetos[i]) Object.assign(this.objetos[i], { x, z, quebrado: !!quebrado }); });
  }
  exportar() {
    const n = v => Math.round(v * 100) / 100;
    return { paredes: this.paredes.map(p => [p.c, p.l]), tetos: this.tetos.map(t => [n(t.x), n(t.z), t.altura]), luz: this.circuitos.map(q => [+q.fio, q.lampadas.map(p => +p.inteira)]), objetos: this.objetos.map(o => [n(o.x), n(o.z), +o.quebrado]), estantes: this.estantes.map(e => e.estado), ciladas: this.ciladas.map(c => c.vao) };
  }

  // ---- LUZ DE SALA (a que machuca). A lanterna nunca passa por aqui.
  circuito(sala) { return this.circuitos.find(q => q.sala === sala); }
  funciona(q) { return q.fio && q.lampadas.some(p => p.inteira); }
  mudou() {
    this.versao++; this.recalc = 0.5; this.claras.clear(); this.margem.clear();
    for (const q of this.circuitos) for (const p of q.lampadas) p.acesa = q.ligado && q.fio && p.inteira;
    this.acesas = this.lampadas.filter(p => p.acesa);
    const n = Math.ceil(K.luz.raio / T) + 1;
    for (const p of this.acesas) { const c0 = Math.floor(p.x / T), l0 = Math.floor(p.z / T);
      for (let l = l0 - n; l <= l0 + n; l++) for (let c = c0 - n; c <= c0 + n; c++) { const m = meio(c, l), d = dist(m, p); if (d > K.luz.raio + 1.3 || !this.jogo.ve(p, m)) continue; this.margem.add(l * LARG + c); if (d < K.luz.raio + 0.25) this.claras.add(l * LARG + c); }
    }
  }
  // REGRA 1: a zona de perigo é círculo + linha de visão até a lâmpada.
  naLuz(p) { return this.acesas.some(q => dist(q, p) < K.luz.raio && this.jogo.ve(q, p)); }
  fonteDe(p) { const q = this.acesas.filter(l => dist(l, p) < K.luz.raio + 1.3 && this.jogo.ve(l, p)).sort((a, b) => dist(a, p) - dist(b, p))[0]; return q ? { lampada: q, circuito: this.circuito(q.sala) } : null; }
  ligar(q, liga) {
    q.ligado = liga && this.funciona(q); q.desde = this.jogo.tempo;
    if (q.ligado) { const on = this.circuitos.filter(c => c.ligado).sort((a, b) => a.desde - b.desde); if (on.length > K.luz.maxSalas) { const v = on.find(c => c !== q); v.ligado = false; this.jogo.emitir('disjuntor', { circuito: v }); } }
    this.mudou();
  }
  usar(q) { // o jogador no interruptor
    const g = this.jogo;
    if (!q.lampadas.some(p => p.inteira)) { g.emitir('aviso', { texto: 'A lâmpada está em cacos. Aqui não acende mais.' }); return q; }
    if (!q.fio) { g.jogador.conserto = { circuito: q, t: 0 }; g.emitir('consertando'); return q; }
    this.ligar(q, !q.ligado); g.emitir('interruptor', { circuito: q, ligado: q.ligado }); g.ruido(q.ligado ? 14 : 5); return q; // sala que acende chama a atenção
  }
  arrancarFio(q) { q.fio = q.ligado = false; this.mudou(); this.jogo.emitir('fioArrancado', { circuito: q }); }
  quebrarLampada(p) { p.inteira = false; const q = this.circuito(p.sala); if (!this.funciona(q)) q.ligado = false; this.mudou(); this.jogo.emitir('lampadaQuebrada', { lampada: p }); }
  // ---- CILADAS: cabo esticado num vão sem porta e sem estante
  cabeCilada(i) { const v = VAOS[i]; return !!v && !v.porta && !this.ciladas.some(c => c.vao === i) && !this.estantes.some(e => e.estado < 2 && e.c === v.c && e.l === v.l); }
  novaCilada(i) { const v = VAOS[i], c = { ...meio(v.c, v.l), vao: i, eixo: v.vertical ? 'z' : 'x', outro: v.vertical ? 'x' : 'z', t: this.jogo.tempo || 0 }; this.ciladas.push(c); return c; }
  armarCilada(i) { const c = this.novaCilada(i); this.jogo.emitir('ciladaArmada', { x: c.x, z: c.z }); return c; }
  tirarCilada(c) { this.ciladas = this.ciladas.filter(q => q !== c); }
  desarmar(c) { const g = this.jogo; if (g.hospede) g.coop.pedir({ t: 'cilada', i: c.vao }); else { this.tirarCilada(c); g.emitir('ciladaSolta', { x: c.x, z: c.z }); g.ruido(3); } return c; }
  pisar() {
    const g = this.jogo;
    for (const c of [...this.ciladas]) for (const j of g.coop ? g.coop.presas() : [g.jogador]) {
      if (g.tempo - c.t < K.cilada.espera || j.agachado || j.escondido || j.duto || j.caido || Math.abs(j[c.eixo] - c[c.eixo]) > 0.3 || Math.abs(j[c.outro] - c[c.outro]) > T / 2) continue;
      this.tirarCilada(c); j.tonto = K.cilada.tonto; g.emitir('ciladaPegou', { x: c.x, z: c.z, para: j.id }); g.ruido(K.cilada.ruido, { x: j.x, z: j.z }); break;
    }
  }
  // ---- ESTANTES
  emPe(x, z, r) { return this.estantes.some(e => { if (e.estado) return false; const p = { x, z }, a = p[e.eixo] - e[e.eixo], b = p[e.outro] - e[e.outro] - e.lado * ESTANTE.recuo; return Math.abs(a) < ESTANTE.larg / 2 + r && Math.abs(b) < ESTANTE.fundo / 2 + r; }); }
  // Estante caída debaixo ou bem perto deste corpo.
  caidaEm(p, folga = 0.3) { return this.estantes.find(e => e.estado === 1 && e.queda >= 1 && Math.abs(p[e.eixo] - e[e.eixo]) < ESTANTE.larg / 2 + folga && Math.abs(p[e.outro] - e[e.outro]) < T / 2); }
  // Há uma estante caída ENTRE os dois? Em cima dela ninguém está protegido.
  barrado(a, b) {
    return this.estantes.some(e => { if (e.estado !== 1 || e.queda < 1) return false; const u = a[e.eixo] - e[e.eixo], v = b[e.eixo] - e[e.eixo]; if (u * v >= 0 || Math.abs(v) < ESTANTE.larg / 2) return false; const k = u / (u - v); return Math.abs(a[e.outro] + (b[e.outro] - a[e.outro]) * k - e[e.outro]) < T / 2; });
  }
  // A que segura um corpo que anda na direção (ux, uz).
  estanteNaFrente(p, ux, uz) { return this.estantes.find(e => { if (e.estado !== 1 || e.queda < 1 || Math.abs(p[e.outro] - e[e.outro]) > T / 2) return false; const a = p[e.eixo] - e[e.eixo], u = e.eixo === 'x' ? ux : uz; return Math.abs(a) < ESTANTE.larg / 2 + 0.95 && (Math.abs(a) < 0.3 || a * u < -0.01); }); }
  derrubar(e) {
    const g = this.jogo; if (e.estado) return e; if (g.hospede) { g.coop.pedir({ t: 'estante', i: e.id }); return e; }
    e.estado = 1; e.queda = 0; g.emitir('estanteCaindo', { estante: e }); return e;
  }
  bateuNoChao(e) {
    const g = this.jogo, s = g.sentinela; g.emitir('estanteCaiu', { estante: e }); g.ruido(K.estante.ruido, e);
    if (s.desperta && !s.forro && !s.duto && !(s.y > 1) && s.estado !== 'atordoada' && this.caidaEm(s, 0.65) === e) g.esmagar(e);
  }
  destruirEstante(e) { e.estado = 2; e.queda = 1; this.jogo.emitir('estanteQuebrada', { estante: e }); }
  // Reiniciar o processo conserta luzes, armários e estantes; os buracos ficam.
  reiniciar() { this.ciladas = []; for (const e of this.estantes) e.estado = e.queda = 0; for (const q of this.circuitos) { q.fio = true; q.ligado = false; } for (const p of this.lampadas) p.inteira = true; this.mudou(); }

  // ---- DUTOS
  dutoLivre(d) {
    const g = this.jogo, ch = this.versao + g.portas.map(p => +g.destrancada(p)).join('') + g.salaDe(g.jogador); // porta destrancada já conta
    if (this.dutoCh !== ch) { this.dutoCh = ch; const m = g.passos(g.jogador); this.dutoOk = new Set(this.dutos.filter(q => q.pontas.every(p => m.has(p.l * LARG + p.c))).map(q => q.id)); }
    return this.dutoOk.has(d.id);
  }

  // ---- CHEIRO: anda pelo ar, célula a célula. Parede sólida barra; fresta de porta e duto do teto deixam passar, com perda.
  // Devolve um mapa célula -> metros percorridos pelo cheiro desde a origem.
  espalharCheiro(origem, max) {
    const g = this.jogo, k0 = Math.floor(origem.z / T) * LARG + Math.floor(origem.x / T), custo = new Map([[k0, 0]]), fila = [[0, k0]], tetos = this.tetos.map(t => ({ ...t, k: Math.floor(t.z / T) * LARG + Math.floor(t.x / T) }));
    while (fila.length) {
      let i = 0; for (let n = 1; n < fila.length; n++) if (fila[n][0] < fila[i][0]) i = n; const [d, k] = fila.splice(i, 1)[0]; if (d > custo.get(k)) continue; const c = k % LARG, l = Math.floor(k / LARG);
      const vai = (q, m) => { if (m <= max && m < (custo.get(q) ?? 1e9)) { custo.set(q, m); fila.push([m, q]); } };
      for (const [a, b] of LADOS) { const s = MAPA[l + b]?.[c + a]; if (!s || s === 'R' || (s === '#' && !this.abertas.has((l + b) * LARG + c + a))) continue; vai((l + b) * LARG + c + a, d + T + (g.portaEm(c + a, l + b)?.aberta === false ? K.cheiro.porta : 0)); }
      for (const t of this.dutos) for (const i of [0, 1]) if (t.pontas[i].c === c && t.pontas[i].l === l) { const o = t.pontas[1 - i]; vai(o.l * LARG + o.c, d + t.comp * 0.3 + K.cheiro.duto + K.duto.cheiro); }
      for (const t of tetos) if (t.k === k) for (const u of tetos) if (u !== t) vai(u.k, d + dist(t, u) + K.cheiro.duto);
    }
    return custo;
  }

  // ---- BURACOS
  abrirParede(p, calado = false) { this.paredes.push(p); this.abertas.set(p.l * LARG + p.c, p); this.versao++; if (!calado) { this.jogo.vizinhanca = this.jogo.ligarSalas(); this.mudou(); this.jogo.emitir('paredeQuebrada', { parede: { ...p, ...meio(p.c, p.l) } }); } }
  abrirTeto(x, z) { const s = SALAS.find(q => q.id === this.jogo.salaDe({ x, z })), t = { x, z, altura: s?.altura || 2.9 }; this.tetos.push(t); this.jogo.emitir('tetoQuebrado', { teto: t }); return t; }

  // ---- OBJETOS: círculos rígidos com velocidade e atrito.
  cabe(o, x, z) { return this.jogo.livre(x, z, o.r * 0.92) && !this.objetos.some(q => q !== o && !q.quebrado && Math.hypot(q.x - x, q.z - z) < q.r + o.r); }
  mover(o, dx, dz) { let m = 0; if (this.cabe(o, o.x + dx, o.z)) { o.x += dx; m += Math.abs(dx); } if (this.cabe(o, o.x, o.z + dz)) { o.z += dz; m += Math.abs(dz); } o.giro += (dx - dz) * 0.15; return m; }
  tick(dt) {
    if (this.acesas.length && (this.recalc -= dt) <= 0) this.mudou(); // portas abrem e fecham: a sombra muda
    for (const e of this.estantes) if (e.estado && e.queda < 1) { e.queda = Math.min(1, e.queda + dt / K.estante.cai); if (e.queda >= 1 && e.estado === 1 && !this.jogo.hospede) this.bateuNoChao(e); }
    if (this.jogo.hospede) return; // objetos soltos: quem criou a sala calcula
    if (this.ciladas.length) this.pisar();
    for (const o of this.objetos) {
      if (o.quebrado) continue; if (o.y > 0 || o.vy) { this.voar(o, dt); continue; } o.rolo *= Math.exp(-dt * 9); const v = Math.hypot(o.vx, o.vz); o.preso = Math.max(0, o.preso - dt * 0.5); if (!v) continue;
      const antes = [o.x, o.z]; this.mover(o, o.vx * dt, o.vz * dt); const k = Math.max(0, v - K.objeto.atrito * dt) / v; o.vx *= k; o.vz *= k;
      if (Math.hypot(o.x - antes[0], o.z - antes[1]) < v * dt * 0.2) o.vx = o.vz = 0;
    }
  }
  // Arremessado: arco de verdade, bate na parede, quica no chão e desliza até parar.
  voar(o, dt) {
    const g = this.jogo, v = Math.hypot(o.vx, o.vz), q = K.murro.quica; o.vy -= 9.8 * dt; o.y += o.vy * dt; o.rolo += v * dt * 1.1;
    for (const [e, u] of [['x', 'vx'], ['z', 'vz']]) { const p = { x: o.x, z: o.z }; p[e] += o[u] * dt; if (this.cabe(o, p.x, p.z)) o[e] = p[e]; else { if (Math.abs(o[u]) > 1.5) g.emitir('objetoBateu', { objeto: o, forca: Math.abs(o[u]) / 8 }); o[u] *= -q; } }
    for (const j of g.coop ? g.coop.presas() : [g.jogador]) if (v > 3 && !o.acertou && !j.escondido && !j.duto && o.y < 1.7 && dist(o, j) < o.r + 0.4) { o.acertou = true; j.tonto = K.corrida.tonto; g.emitir('atingido', { objeto: o, para: j.id }); }
    if (o.y <= 0) { o.y = 0; g.emitir('objetoBateu', { objeto: o, forca: Math.min(1, -o.vy / 5) }); o.vy = o.vy < -2.2 ? -o.vy * q : 0; o.vx *= 0.7; o.vz *= 0.7; if (!o.vy) o.rolo = Math.atan2(Math.sin(o.rolo), Math.cos(o.rolo)); }
  }
  // O objeto que está no meio do caminho de um corpo que vai na direção (ux, uz).
  noCaminho(p, ux, uz, ate) { return this.objetos.filter(o => { if (o.quebrado || o.y > 0) return false; const x = o.x - p.x, z = o.z - p.z, f = x * ux + z * uz; return f > 0 && f < Math.min(ate, 0.5 + K.murro.alcance) + o.r && Math.abs(x * uz - z * ux) < o.r + 0.3; }).sort((a, b) => dist(a, p) - dist(b, p))[0]; }
  // Escolhe para onde lançar: o voo mais longo que não caia na rota dele.
  arremessar(o, ux, uz) {
    let m = null, nota = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = ux * Math.cos(a) - uz * Math.sin(a), z = ux * Math.sin(a) + uz * Math.cos(a), frente = Math.cos(a); let d = 0; while (d < 8 && this.cabe(o, o.x + x * (d + 0.4), o.z + z * (d + 0.4))) d += 0.4;
      const n = d - (frente > 0.85 ? 4 : 0) - (frente < -0.3 ? 4 : 0) + this.jogo.rng(); if (n > nota) { nota = n; m = [x, z]; }
    }
    Object.assign(o, { vx: m[0] * K.murro.forca, vz: m[1] * K.murro.forca, vy: K.murro.alto, y: 0.01, preso: 0, acertou: false }); this.jogo.emitir('objetoLancado', { objeto: o });
  }
  // Um corpo encosta: o objeto cede na velocidade máxima dada; o que ele não ceder, devolve no corpo.
  encostar(corpo, r, vel, dt, dele = false, calado = false) {
    for (const o of this.objetos) {
      if (o.quebrado || o.y > 0) continue; let dx = o.x - corpo.x, dz = o.z - corpo.z, d = Math.hypot(dx, dz); const falta = r + o.r - d; if (falta <= 0) continue;
      if (d < 0.01) { dx = 1; dz = 0; d = 1; } dx /= d; dz /= d;
      const q = Math.min(falta, vel * dt), m = this.mover(o, dx * q, dz * q), resto = r + o.r - Math.hypot(o.x - corpo.x, o.z - corpo.z);
      if (m > 0.002 && (o.som = (o.som || 0) - dt) <= 0) { o.som = 0.45; this.jogo.emitir('arrasta', { objeto: o }); if (!dele && !calado) this.jogo.ruido(6); }
      if (resto > 0) { const v = Math.min(resto, 5 * dt), x = corpo.x - dx * v, z = corpo.z - dz * v; if (this.jogo.livre(x, corpo.z, r * 0.8)) corpo.x = x; if (this.jogo.livre(corpo.x, z, r * 0.8)) corpo.z = z; }
      if (dele && m < q * 0.3 && (o.preso += dt * 1.5) > K.objeto.preso) { o.quebrado = true; this.jogo.emitir('objetoQuebrado', { objeto: o }); } // emperrou: ele arrebenta
    }
  }
}
