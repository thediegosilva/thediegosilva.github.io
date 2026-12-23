// O que os jogadores compartilham. Não depende de navegador: também roda nos testes em Node.
// Quem criou a sala manda no mundo: roda o Dog, as portas, as luzes e os objetos. Os outros mandam o que fizeram e recebem o resultado.
// O Dog tem um corpo e uma cabeça só: a cada momento ele caça UMA presa (`presa`), e os cérebros dele enxergam só ela (`com`).
import { LARG, ALT, T } from './salas.js?v=105';
import { PAREDES } from './mundo.js?v=105';
import { AJUSTES } from './ajustes.js?v=105';
// Quem dá para jogar. O arquivo é jogadores/<id>.glb e a foto do menu, jogadores/<id>.webp (3 por 4).
export const PERSONAGENS = [{ id: 'anne', nome: 'Anne' }, { id: 'lucas', nome: 'Lucas' }, { id: 'zoe', nome: 'Zoe' }, { id: 'mike', nome: 'Mike' }];
export const VERSAO = 5, CORES = [0x5dffa0, 0xffb347, 0x6fb7ff, 0xff7ad9];
const RITMO = 1 / 15, ATRASO = 0.13, K = AJUSTES.grupo, fin = Number.isFinite, num = (v, a, b) => (fin(v) ? Math.max(a, Math.min(b, v)) : null), nz = (v, a, b) => num(v, a, b) ?? 0, dois = v => Math.round(v * 100) / 100, giro = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), texto = v => (typeof v === 'string' && v.length < 16 ? v : '');
// Sorteio que dá o mesmo mundo para todos na sala: a semente é o código.
export const semear = texto => { let s = [...texto].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Eventos do mundo que todos veem e ouvem. Os de PRESA também vão para todos, mas só a presa reage como vítima.
const PRESA = new Set(['avistou', 'perdeu', 'agarrou', 'soltou', 'luta', 'atingido', 'ouviuVoz', 'ciladaPegou']);
const GERAIS = new Set([...PRESA, 'despertar', 'queimou', 'pensando', 'estica', 'bote', 'eletrico', 'fioArrancado', 'lampadaQuebrada', 'cava', 'rompe', 'forro', 'caiu', 'impacto', 'armouMurro', 'objetoLancado', 'objetoBateu', 'arrasta', 'objetoQuebrado', 'farejaMedo', 'fareja', 'armarioQuebrado', 'murroArmario', 'grito', 'agarraPorta', 'forcaPorta', 'arrancaPorta',
  'estanteCaindo', 'estanteCaiu', 'estanteGolpe', 'estanteQuebrada', 'esmagado', 'furia', 'escalou', 'garraTeto', 'despencou', 'ciladaArmada', 'ciladaSolta', 'batendo', 'forcando', 'arrombou', 'atordoou', 'reiniciou', 'alarme', 'gradeDuto', 'batidaDuto', 'luzNoDuto', 'apagao', 'ofuscado', 'esquivou', 'disjuntor', 'porta', 'destrancou', 'interruptor', 'fragmento', 'pego', 'levantou', 'todosCairam', 'venceu']);

// Quem fez já viu e ouviu na hora: não recebe o eco.
const PROPRIOS = new Set(['porta', 'destrancou', 'interruptor', 'disjuntor', 'fragmento', 'luta']);

export class Grupo {
  constructor(jogo, rede, quero = 0) {
    Object.assign(this, { jogo, rede, local: jogo.jogador, id: rede.id, amigos: new Map(), bonecos: new Map(), caidos: new Map(), t: 0, relogio: 0, fora: false, presa: null, presaT: 0, secT: 0, objT: 0, fimT: 0, enviado: {}, objs: new Map(), filaDog: [], socoN: 0, emPresa: false, quero, quem: new Map(), firmes: new Set(), aoMudar() {}, aoRecusar() {} });
    jogo.outros = []; jogo.coop = this; jogo.hospede = !rede.anfitriao; jogo.jogador.id = this.id; jogo.jogador.mente = jogo.mente; this.espalhar(); if (rede.anfitriao) this.quem.set(0, quero);
    rede.aoReceber = (de, d) => this.receber(de, d); rede.aoSair = id => this.saiu(id); rede.aoEntrar = () => { if (jogo.hospede) this.pedir({ t: 'oi', v: VERSAO, q: this.quero }); };
  }
  // ---- PERSONAGENS: um para cada. Quem só recebeu o seu cede a vez para quem escolheu de propósito (`firmes`).
  donoDe(q) { return [...this.quem].find(([, v]) => v === q)?.[0]; }
  definir(id, q, firme = false) {
    if (!Number.isInteger(q) || !PERSONAGENS[q]) q = 0; const dono = this.donoDe(q), livre = () => PERSONAGENS.findIndex((_, i) => this.donoDe(i) === undefined), meu = this.quem.get(id);
    if (dono !== undefined && dono !== id) { if (!firme || this.firmes.has(dono)) { if (meu === undefined) this.quem.set(id, livre()); this.trocou(); return false; } this.quem.set(id, q); this.quem.delete(dono); this.quem.set(dono, meu ?? livre()); } else this.quem.set(id, q);
    if (firme) this.firmes.add(id); this.trocou(); return true;
  }
  jogarCom(q) { this.quero = q; if (this.anfitriao) this.definir(0, q, true); else this.pedir({ t: 'quem', q }); }
  trocou() { for (const a of this.amigos.values()) { a.quem = this.quem.get(a.id); a.nome = this.nome(a.id); } this.aoMudar('quem'); }
  get anfitriao() { return this.rede.anfitriao; }
  pedir(d) { this.rede.enviar('fatos', d, { para: 0 }); }
  // Começam lado a lado, não um dentro do outro.
  espalhar() { const g = this.jogo, j = g.jogador, a = this.id * Math.PI / 2; for (const r of [0.9, 0.6, 0.3]) { const x = g.inicio.x + Math.cos(a) * r, z = g.inicio.z + Math.sin(a) * r; if (g.livre(x, z)) { j.x = x; j.z = z; return; } } }

  // ---- POSIÇÃO DE CADA UM
  eu() {
    const j = this.jogo.jogador, m = this.jogo.mente, D = j.duto;
    return [dois(j.x), dois(j.z), dois(j.yaw), dois(j.pitch), (j.lanterna ? 1 : 0) | (j.agachado ? 2 : 0) | (j.correndo ? 4 : 0) | (this.fora ? 8 : 0) | (j.terminal ? 16 : 0) | (j.socorro ? 32 : 0), j.escondido ? j.escondido.id : -1, D ? this.jogo.mundo.dutos.indexOf(D.d) : -1, D ? D.de : 0, D ? dois(D.u) : 0, j.estagio || 0, dois(m.nivel), dois(m.respiracao)];
  }
  // Nada que chega é aceito sem conferir: posição dentro do mapa, armário e duto que existem.
  static ler(a, g) {
    if (!Array.isArray(a) || a.length !== 12) return null; const lim = [[0, LARG * T], [0, ALT * T], [-1e4, 1e4], [-1.5, 1.5], [0, 63], [-1, g.esconderijos.length - 1], [-1, g.mundo.dutos.length - 1], [0, 1], [0, 1], [0, 3], [0, 5], [0, 1.5]], v = a.map((q, i) => num(q, ...lim[i])); if (v.includes(null)) return null;
    const [x, z, yaw, pitch, f, e, d, de, u, estagio, nivel, respiracao] = v; return { x, z, yaw, pitch, luz: !!(f & 1), agachado: !!(f & 2), correndo: !!(f & 4), fora: !!(f & 8), terminal: !!(f & 16), ajuda: !!(f & 32), escondido: Math.round(e), duto: d >= 0, dutoI: Math.round(d), de: Math.round(de), u, estagio: Math.round(estagio), nivel, respiracao };
  }
  amigo(id) { let a = this.amigos.get(id); if (!a) { a = { id, quem: this.quem.get(id), nome: this.nome(id), cor: CORES[id], fila: [], vel: 0, visto: false }; this.amigos.set(id, a); this.aoMudar('entrou', a); } return a; }
  saiu(id) { const a = this.amigos.get(id); if (!a) return; this.amigos.delete(id); this.quem.delete(id); this.firmes.delete(id); this.bonecos.delete(id); this.caidos.delete(id); if (this.presa?.id === id) { this.presa = null; this.jogo.arquiteto.largar(); } this.aoMudar('saiu', a); if (this.anfitriao) this.rede.enviar('fatos', { t: 'saiu', id }); }
  guardar(id, dados) { const e = Grupo.ler(dados, this.jogo); if (!e || id === this.id) return; const a = this.amigo(id); a.fila.push({ ...e, t: this.relogio }); if (a.fila.length > 30) a.fila.shift(); a.bruto = dados; }

  // ---- MENSAGENS
  receber(de, d) {
    if (this.anfitriao) {
      if (d.t === 'oi') { if (d.v !== VERSAO) { this.rede.enviar('fatos', { t: 'versao' }, { para: de }); return; } this.definir(de, d.q); this.amigo(de); this.rede.enviar('fatos', { t: 'm', ...this.secoes(), ini: 1 }, { para: de }); this.rede.enviar('fatos', { t: 'o', o: this.jogo.mundo.objetos.map(o => this.objeto(o)) }, { para: de }); return; }
      if (!this.amigos.has(de)) return; // ainda não se apresentou
      if (d.t === 'e') return this.guardar(de, d.j); return this.pedido(de, d);
    }
    if (d.t === 'e') { if (Array.isArray(d.j)) for (const q of d.j.slice(0, 4)) if (Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < CORES.length) this.guardar(q[0], q.slice(1)); if (d.s) this.lerDog(d.s); }
    else if (d.t === 'versao') this.aoRecusar('As versões do jogo são diferentes. Atualizem as duas.');
    else if (d.t === 'saiu') this.saiu(d.id);
    else if (d.t === 'm') this.aplicarSecoes(d);
    else if (d.t === 'o') this.lerObjetos(d.o);
    else if (d.t === 'ev') { const e = this.decifrar(d.e); if (e) { if (e.tipo === 'venceu') this.jogo.estado = 'venceu'; if (e.tipo === 'atingido' && e.para === this.id) this.jogo.jogador.tonto = AJUSTES.corrida.tonto; if (e.tipo === 'ciladaPegou' && e.para === this.id) this.jogo.jogador.tonto = AJUSTES.cilada.tonto; this.jogo.eventos.push(e); } }
  }
  // Pedido de um amigo: quem criou a sala confere e executa.
  pedido(de, d) {
    const g = this.jogo, b = this.bonecos.get(de); if (d.t === 'quem') { if (Number.isInteger(d.q) && PERSONAGENS[d.q]) { this.definir(de, d.q, true); this.enviado.u = ''; } return; } g.autor = de;
    try {
      const p = g.portas[d.i], q = g.mundo.circuitos[d.i];
      if (d.t === 'porta') { if (p && p.aberta !== !!d.a && g.destrancada(p) && (d.a || !this.noVao(p))) { p.aberta = !!d.a; g.emitir('porta', { porta: p }); g.acordar(p); } else this.enviado = {}; }
      else if (d.t === 'tranca') { if (!p || (p.raiz && d.perm && g.pegos() < g.fragmentos.length)) return; if (d.perm) p.perm = true; if (d.solto && p.proc) { if (p.proc === 'vigia.sh' && b) g.diretor.avisar('vigia.sh', b); p.proc = null; } g.liberou(p); }
      else if (d.t === 'luz') { if (!q) return; if (d.conserto) q.fio = true; g.mundo.ligar(q, !!d.on); g.emitir('interruptor', { circuito: q, ligado: q.ligado, conserto: !!d.conserto }); }
      else if (d.t === 'frag') { const f = g.fragmentos[d.i]; if (f && !f.pego) { f.pego = true; g.emitir('fragmento', { frag: f }); } }
      else if (d.t === 'ponto') { const v = g.salvamentos[d.i]; if (v) { g.ponto = d.i; g.inicio = { x: v.x, z: v.z }; } }
      else if (!b || this.caidos.has(de)) return;
      else if (d.t === 'ruido') { b.barulhoT = g.tempo; const r = nz(d.r, 0, 30); this.com(b, () => (d.v ? g.falar(r) : g.ruido(r, b))); }
      else if (d.t === 'cilada') { const c = g.mundo.ciladas.find(q => q.vao === d.i); if (c && dist(c, b) < AJUSTES.cilada.alcance + 1.5) g.mundo.desarmar(c); }
      else if (d.t === 'estante') { const e = g.mundo.estantes[d.i]; if (e && dist(e, b) < AJUSTES.estante.alcance + 1.5) g.mundo.derrubar(e); }
      else if (d.t === 'kill') { if (g.sentinela.desperta && !g.recargaKill) this.com(b, () => g.atordoar()); }
      else if (d.t === 'lutar') { if (b.agarrado && this.relogio - (b.lutaT || 0) > 0.07) { b.lutaT = this.relogio; this.com(b, () => g.arquiteto.lutar()); } }
      else if (d.t === 'pego') { const s = g.sentinela; if (s.desperta && (dist(s, b) < K.confere || (s.duto && s.duto.d === b.duto?.d))) this.com(b, () => g.pegar()); }
      else if (d.t === 'levanta') this.levantar(d.id, b);
    } finally { g.autor = null; }
  }
  noVao(p) { const o = q => Math.abs(q.x - p.x) < T / 2 + 0.4 && Math.abs(q.z - p.z) < T / 2 + 0.4; return o(this.local) || o(this.jogo.sentinela) || [...this.bonecos.values()].some(o); }
  // O que aconteceu aqui: o amigo pede, quem criou a sala espalha.
  contar(e) {
    const g = this.jogo;
    if (this.anfitriao) { if (GERAIS.has(e.tipo) && !(e.tipo === 'gradeDuto' && e.jogador)) this.rede.enviar('fatos', { t: 'ev', e: this.cifrar(e) }, { menos: PROPRIOS.has(e.tipo) ? e.autor ?? null : null }); return; }
    if (e.longe) return; // veio de lá
    if (e.tipo === 'porta') this.pedir({ t: 'porta', i: g.portas.indexOf(e.porta), a: e.porta.aberta });
    else if (e.tipo === 'interruptor') this.pedir({ t: 'luz', i: g.mundo.circuitos.indexOf(e.circuito), on: e.ligado, conserto: !!e.conserto });
    else if (e.tipo === 'fragmento') this.pedir({ t: 'frag', i: g.fragmentos.indexOf(e.frag) });
    else if (e.tipo === 'salvou') this.pedir({ t: 'ponto', i: g.ponto });
  }
  // É susto de outra pessoa? Então aqui só se ouve de longe.
  alheio(e) { return PRESA.has(e.tipo) && e.para !== undefined && e.para !== this.id; }
  nome(id) { return PERSONAGENS[this.quem.get(id)]?.nome || `Jogador ${id + 1}`; }
  listas() { const g = this.jogo, M = g.mundo; return { armario: g.esconderijos, porta: g.portas, circuito: M.circuitos, lampada: M.lampadas, objeto: M.objetos, estante: M.estantes, duto: M.dutos, frag: g.fragmentos }; }
  // Evento vira texto: peças do mundo viram o número delas.
  cifrar(e) { const G = this.listas(), r = {}; for (const [k, v] of Object.entries(e)) { if (k === 'passo' || k === 'autor' || v === undefined) continue; if (G[k]) r[k] = G[k].indexOf(v); else if (k === 'ponta') { const i = G.duto.findIndex(d => d.pontas.includes(v)); r[k] = [i, G.duto[i]?.pontas.indexOf(v)]; } else r[k] = typeof v === 'number' ? dois(v) : v; } return r; }
  decifrar(d) {
    if (!d || !GERAIS.has(d.tipo)) return null; const G = this.listas(), e = { longe: true };
    for (const [k, v] of Object.entries(d)) { if (G[k]) { e[k] = G[k][v]; if (!e[k]) return null; } else if (k === 'ponta') { e[k] = G.duto[v?.[0]]?.pontas[v?.[1]]; if (!e[k]) return null; } else if (k === 'queda') e[k] = { x: nz(v?.x, 0, LARG * T), z: nz(v?.z, 0, ALT * T), lado: v?.lado === 1 ? 1 : -1 }; else if (['string', 'number', 'boolean'].includes(typeof v)) e[k] = v; }
    if (/^(arrancaPorta|armarioQuebrado)$/.test(e.tipo)) { if (!e.armario) return null; e.armario.quebrado = true; } return e;
  }

  // ---- O MUNDO EM PEDAÇOS: só vai o pedaço que mudou, e quem entra depois recebe todos.
  secoes() {
    const g = this.jogo, M = g.mundo;
    return { u: [...this.quem].map(([i, q]) => [i, q, +this.firmes.has(i)]), v: g.mortes, r: [+g.alarme, g.ponto ?? -1], c: [...this.caidos.keys()], p: g.portas.map(p => +!!p.perm | (p.proc ? 2 : 0) | (p.aberta ? 4 : 0)), a: g.esconderijos.map(e => +e.quebrado), q: M.circuitos.map(c => +c.ligado | (c.fio ? 2 : 0)), l: M.lampadas.map(l => +l.inteira), k: M.estantes.map(e => e.estado), x: M.ciladas.map(c => c.vao), w: M.paredes.map(p => [p.c, p.l]), h: M.tetos.map(t => [dois(t.x), dois(t.z), t.altura]), f: g.fragmentos.map(f => +f.pego) };
  }
  aplicarSecoes(d) {
    const g = this.jogo, M = g.mundo, L = k => (Array.isArray(d[k]) ? d[k] : null); let mudou = false;
    if (L('u')) { const m = d.u.filter(q => Array.isArray(q) && Number.isInteger(q[0]) && CORES[q[0]] && PERSONAGENS[q[1]]); this.quem = new Map(m); this.firmes = new Set(m.filter(q => q[2]).map(q => q[0])); this.trocou(); }
    if (L('r')) { g.alarme = !!d.r[0]; const v = g.salvamentos[d.r[1]]; if (v) { g.ponto = d.r[1]; g.inicio = { x: v.x, z: v.z }; } }
    if (fin(d.v) && d.v > g.mortes) { if (!d.ini) { g.renascer(); this.espalhar(); this.caidos.clear(); this.aoMudar('vida'); } g.mortes = d.v; }
    L('p')?.forEach((b, i) => { const p = g.portas[i]; if (!p) return; const era = [p.perm, p.aberta].join(); p.perm = !!(b & 1); if (!(b & 2)) p.proc = null; p.aberta = !!(b & 4); if (d.ini) p.abertura = +p.aberta; if (era !== [p.perm, p.aberta].join()) mudou = true; });
    L('a')?.forEach((v, i) => { const e = g.esconderijos[i]; if (e) e.quebrado = !!v; });
    if (L('x')) { M.ciladas = M.ciladas.filter(c => d.x.includes(c.vao)); for (const v of d.x.slice(0, 8)) if (Number.isInteger(v) && M.cabeCilada(v)) M.novaCilada(v); }
    L('k')?.forEach((v, i) => { const e = M.estantes[i]; if (e && [0, 1, 2].includes(v)) { e.estado = v; if (!v) e.queda = 0; else if (d.ini || v === 2) e.queda = 1; } });
    L('l')?.forEach((v, i) => { const l = M.lampadas[i]; if (l && l.inteira !== !!v) { l.inteira = !!v; mudou = true; } });
    L('q')?.forEach((b, i) => { const c = M.circuitos[i]; if (c && (c.ligado !== !!(b & 1) || c.fio !== !!(b & 2))) { c.ligado = !!(b & 1); c.fio = !!(b & 2); mudou = true; } });
    L('w')?.forEach(q => { const p = PAREDES.find(o => o.c === q?.[0] && o.l === q?.[1]); if (p && !M.abertas.has(p.l * LARG + p.c)) { M.abrirParede(p, !!d.ini); if (d.ini) g.vizinhanca = g.ligarSalas(); mudou = true; } });
    L('h')?.slice(M.tetos.length).forEach(q => { if (Array.isArray(q) && q.every(fin)) { const t = { x: q[0], z: q[1], altura: q[2] }; M.tetos.push(t); if (!d.ini) g.emitir('tetoQuebrado', { teto: t }); } });
    L('f')?.forEach((v, i) => { if (v && g.fragmentos[i]) g.fragmentos[i].pego = true; });
    if (L('c')) { for (const id of [...this.caidos.keys()]) if (!d.c.includes(id)) this.erguer(id); for (const id of d.c) if (Number.isInteger(id) && id >= 0 && id < 4 && !this.caidos.has(id)) this.tombar(id); }
    if (mudou) M.mudou(); if (d.ini) { this.pronto = true; this.aoMudar('pronto'); }
  }
  objeto(o) { return [o.id, dois(o.x), dois(o.z), dois(o.giro), dois(o.y), dois(o.rolo), +o.quebrado]; }
  lerObjetos(l) { if (Array.isArray(l)) for (const q of l) { const o = Array.isArray(q) && q.length === 7 && q.every(fin) && this.jogo.mundo.objetos[q[0]]; if (!o) continue; o.quebrado = !!q[6]; o.alvo = { x: nz(q[1], 0, LARG * T), z: nz(q[2], 0, ALT * T), giro: q[3], y: nz(q[4], 0, 4), rolo: q[5] }; if (!this.pronto || dist(o, o.alvo) > 6) Object.assign(o, o.alvo); } }
  seguirObjetos(dt) {
    for (const o of this.jogo.mundo.objetos) {
      if (o.px !== undefined && (o.px !== o.x || o.pz !== o.z)) o.mexi = this.relogio; const a = o.alvo;
      if (a && !(this.relogio - (o.mexi ?? -9) < 0.4 && dist(o, a) < 0.8)) { const k = Math.min(1, dt * 14); for (const e of ['x', 'z', 'giro', 'y', 'rolo']) o[e] += (a[e] - o[e]) * k; if (dist(o, a) < 0.005 && Math.abs(o.y - a.y) < 0.01) { Object.assign(o, a); o.alvo = null; } }
      o.px = o.x; o.pz = o.z;
    }
  }

  // ---- O DOG PELA REDE
  dogAgora() {
    const g = this.jogo, s = g.sentinela, b = s.braco, r = { x: dois(s.x), z: dois(s.z), y: dois(s.y || 0), d: dois(s.dir), e: s.estado, a: s.anim || '', f: dois(s.fase || 0), v: dois(s.vel || 0), w: s.passoVol, p: s.pid, k: +!!s.desperta, g: dois(s.gritando || 0), b: dois(s.batendo || 0), o: dois(s.forcando || 0), q: dois(s.queima || 0), h: +!!s.oculto, r: +!!s.forro, t: dois(s.atordoada || 0), V: dois(g.cerebro.vigor), K: Math.ceil(g.recargaKill), Z: this.presa?.id ?? -1 };
    if (s.soco !== this.socoAntes) { this.socoAntes = s.soco; this.socoN++; } if (s.soco) r.S = [this.socoN, s.soco.dur];
    if (b) r.B = [dois(b.alvo.x), dois(b.alvo.y), dois(b.alvo.z), dois(b.k), +!!b.dois, +!!b.treme]; if (s.foco) r.F = [dois(s.foco.x), dois(s.foco.z)]; if (s.duto) r.D = [g.mundo.dutos.indexOf(s.duto.d), s.duto.de, dois(s.duto.u)];
    if (s.forcando && s.portaForcada) r.P = g.portas.indexOf(s.portaForcada); if (s.anim === 'arrancar' && s.arranque) r.A = [s.arranque.e.id, dois(s.arranque.f)]; if (g.arquiteto.pensa) r.N = dois(g.arquiteto.pensa.t);
    const a = this.todos().find(j => j.agarrado); if (a) r.G = [a.id, dois(a.agarrado.forca), dois(a.x), dois(a.z)]; return r;
  }
  lerDog(d) { if (![d.x, d.z, d.y, d.d].every(fin)) return; this.filaDog.push({ d, t: this.relogio }); if (this.filaDog.length > 30) this.filaDog.shift(); }
  seguirDog(dt) {
    const F = this.filaDog, quando = this.relogio - ATRASO, g = this.jogo, s = g.sentinela; if (!F.length) return; while (F.length > 1 && F[1].t <= quando) F.shift();
    const { d, t } = F[0], n = F[1], k = n && n.t > t ? Math.max(0, Math.min(1, (quando - t) / (n.t - t))) : 0, q = n && Math.hypot(n.d.x - d.x, n.d.z - d.z) < 4 ? n.d : d, m = (a, b) => a + (b - a) * k;
    Object.assign(s, { x: nz(m(d.x, q.x), 0, LARG * T), z: nz(m(d.z, q.z), 0, ALT * T), y: nz(m(d.y, q.y), 0, 5), dir: d.d + giro(d.d, q.d) * k, estado: texto(d.e), anim: texto(d.a), fase: nz(d.f, 0, 1), vel: nz(d.v, 0, 9), passoVol: nz(d.w, 0, 2), pid: nz(d.p, 0, 99999), desperta: !!d.k, gritando: nz(d.g, 0, 9), batendo: nz(d.b, 0, 9), forcando: nz(d.o, 0, 9), queima: nz(d.q, 0, 1), oculto: !!d.h, forro: !!d.r, atordoada: nz(d.t, 0, 20),
      braco: Array.isArray(d.B) && d.B.every(fin) ? { alvo: { x: d.B[0], y: d.B[1], z: d.B[2] }, k: d.B[3], dois: !!d.B[4], treme: !!d.B[5] } : null, foco: Array.isArray(d.F) && d.F.every(fin) ? { x: d.F[0], z: d.F[1] } : null, portaForcada: g.portas[d.P] || null });
    const D = Array.isArray(d.D) && g.mundo.dutos[d.D[0]]; s.duto = D ? { d: D, de: d.D[1] ? 1 : 0, u: nz(d.D[2], 0, 1) } : null; const e = Array.isArray(d.A) && g.esconderijos[d.A[0]]; s.arranque = e ? { e, f: nz(d.A[1], 0, 1) } : null;
    if (Array.isArray(d.S)) { if (s.soco?.n !== d.S[0]) s.soco = { n: d.S[0], dur: num(d.S[1], 0.2, 3) ?? 0.8 }; } else s.soco = null;
    g.cerebro.vigor = nz(d.V, 0, 1); g.recargaKill = nz(d.K, 0, 60); g.arquiteto.pensa = fin(d.N) ? { t: d.N } : null; this.presaId = d.Z;
    const j = g.jogador, G = Array.isArray(d.G) && d.G.every(fin) && d.G[0] === this.id ? d.G : null; if (G) { j.agarrado = { forca: nz(G[1], 0, 1) }; const v = Math.min(1, dt * 10); if (g.livre(G[2], G[3], 0.1)) { j.x += (G[2] - j.x) * v; j.z += (G[3] - j.z) * v; } } else j.agarrado = null;
  }

  // ---- PRESAS (só em quem criou a sala)
  todos() { return [this.local, ...this.bonecos.values()]; } // `local`: dentro de `com`, jogo.jogador é outra pessoa
  // Quem está de pé e dentro do mapa.
  presas() { return this.todos().filter(j => !this.caidos.has(j.id) && !(j.id === this.id ? this.fora : j.fora)); }
  // Faz os cérebros do Dog enxergarem este jogador no lugar do principal.
  com(j, f) { const g = this.jogo, a = [g.jogador, g.mente, this.emPresa]; g.jogador = j; g.mente = j.mente || g.mente; this.emPresa = true; try { return f(); } finally { [g.jogador, g.mente, this.emPresa] = a; } }
  // Boneco: o amigo como os cérebros esperam ver um jogador. Usa a posição mais nova, sem o atraso do desenho.
  atualizarBonecos() {
    const g = this.jogo, s = g.sentinela;
    for (const a of this.amigos.values()) {
      const e = a.fila[a.fila.length - 1]; if (!e) continue; let b = this.bonecos.get(a.id);
      if (!b) { b = { id: a.id, vx: 0, vz: 0, agarrado: null, conserto: null, falouT: -99, lt: e.t, mente: { ameaca: null, perigo: 'calma', estresse: 0.3, panico: 0, nivel: 0, respiracao: 0.2, prende: false, caido: false, aoVencer() {}, aoPorta() {}, aoMorrer() {} } }; this.bonecos.set(a.id, b); }
      if (e.t !== b.lt) { const dt = Math.max(0.03, e.t - b.lt); b.vx = nz((e.x - b.x) / dt, -5, 5); b.vz = nz((e.z - b.z) / dt, -5, 5); b.lt = e.t; }
      if (!b.agarrado) { b.x = e.x; b.z = e.z; }
      Object.assign(b, { yaw: e.yaw, pitch: e.pitch, lanterna: e.luz, agachado: e.agachado, correndo: e.correndo, fora: e.fora, terminal: e.terminal, estagio: e.estagio, escondido: g.esconderijos[e.escondido] || null, duto: e.duto ? { d: g.mundo.dutos[e.dutoI], de: e.de, u: e.u, t: 1 } : null, andando: Math.hypot(b.vx, b.vz) });
      const d = dist(b, s), i = !s.desperta ? -1 : s.estado === 'perseguir' || s.estado === 'abrir' ? 3 : ['investigar', 'procurar'].includes(s.estado) ? 2 : 1; Object.assign(b.mente, { nivel: e.nivel, respiracao: e.respiracao, prende: e.respiracao < 0.01, perigo: i === 3 && this.presa === b ? 'fuga' : 'calma', ameaca: i > 0 && d < 20 ? { dist: d, intencao: i, ve: g.cerebro.O.ve } : null });
    }
  }
  // Troca de presa por quem ele VÊ, ouve ou tem mais perto. Escolher não conta a ele onde a pessoa está: isso continua dependendo dos sentidos.
  escolher(dt) {
    const g = this.jogo, s = g.sentinela, A = g.arquiteto.acao, vivos = this.presas(); if (this.presa && !vivos.includes(this.presa)) this.presa = null;
    if ((this.presaT -= dt) > 0 && this.presa) return; this.presaT = 0.25; if (this.presa && (this.presa.agarrado || g.arquiteto.pensa || s.batendo > 0 || (A && /braço|agarrar|invadir/.test(A.nome)))) return;
    let m = null, n = 1e9; for (const j of vivos) { const ve = this.com(j, () => g.enxergaJogador()), q = dist(j, s) + (ve ? -K.ve : 0) + (j === this.presa ? -K.firme : 0) + (g.tempo - (j.barulhoT ?? -99) < 3 ? -K.ouve : 0) + (j.escondido && !(j.estagio > 1) ? K.escondido : 0); if (q < n) { n = q; m = j; } }
    if (!m || m === this.presa) return; const D = g.diretor; this.presa = m; D.salaAntes = null; D.escondidoAntes = !!m.escondido; D.pegadaAntes = { x: m.x, z: m.z }; g.cerebro.luzAntes = m.lanterna && !m.escondido;
  }
  pegadas() { const g = this.jogo, P = g.diretor.perfil.pegadas; for (const j of this.presas()) { if (j === this.presa || j.escondido || j.duto || dist(j, j.pisou || { x: -9, z: -9 }) < 0.6) continue; j.pisou = { x: j.x, z: j.z }; P.push({ x: j.x, z: j.z, t: g.tempo, forca: j.correndo ? 1 : j.agachado ? 0.3 : 0.6, de: j.id }); if (P.length > 160) P.shift(); } }
  // Um quadro do Dog, chamado pelas regras do jogo.
  dog(dt) {
    const g = this.jogo, s = g.sentinela; if (!this.anfitriao) return;
    if (this.fimT > 0) { if ((this.fimT -= dt) <= 0) this.recomecar(); return; }
    this.atualizarBonecos(); this.escolher(dt); for (const b of this.bonecos.values()) if (!b.fora && !b.escondido && !b.duto && !this.caidos.has(b.id)) g.mundo.encostar({ x: b.x, z: b.z }, 0.34, AJUSTES.objeto.jogador, dt, false, true);
    if (this.presa) this.com(this.presa, () => { g.diretor.tick(dt); if (!s.desperta) return; g.moverSentinela(dt); if (!s.forro && !(s.y > 1) && s.anim !== 'empurrar') g.mundo.encostar(s, 0.5, 2.2, dt, true); });
    if (s.desperta) { this.pegadas(); for (const j of this.presas()) if (j !== this.presa && s.estado !== 'atordoada' && g.podePegar(j)) { this.com(j, () => g.pegar()); break; } }
    const v = this.presas(); if (g.estado === 'jogando' && v.length && v.some(j => dist(j, g.saida) < 1.6) && v.every(j => dist(j, g.saida) < K.saida)) { g.estado = 'venceu'; g.emitir('venceu'); }
  }

  // ---- CAIR E LEVANTAR
  tombar(id) { const j = id === this.id ? this.jogo.jogador : null; this.caidos.set(id, { t: this.jogo.tempo }); if (j) this.jogo.cair(); }
  erguer(id) { this.caidos.delete(id); if (id === this.id) this.jogo.erguer(); }
  // Chamado por `pegar`: o jogador atual foi pego. Ele fica caído, e o Dog se afasta para dar chance ao resgate.
  derrubar(j) {
    const g = this.jogo, s = g.sentinela, C = g.cerebro; if (this.caidos.has(j.id) || (j.imune ?? -9) > g.tempo) return;
    g.arquiteto.largar(); if (s.duto) { const p = s.duto.d.pontas[s.duto.u > 0.5 ? 1 - s.duto.de : s.duto.de].pe; Object.assign(s, { x: p.x, z: p.z, duto: null }); } j.agarrado = null;
    this.com(j, () => { this.tombar(j.id); g.emitir('pego', { id: j.id }); }); this.presa = null; g.diretor.fase = 'recuar'; g.diretor.faseT = 0; g.diretor.perfil.pegadas = [];
    Object.assign(C.O, { ve: false, semVer: 999, ultimaPos: null, sumiuPerto: false, pegada: null, luz: null }); C.plano = []; C.tatica = 'rondar'; C.taticaT = 0;
    const longe = g.celulasAlcancaveis().filter(c => dist(c, j) > K.afasta), alvo = longe.length ? g.sortear(longe) : null; Object.assign(s, { estado: 'patrulha', alvo: alvo && { x: alvo.x, z: alvo.z }, y: 0, forro: false, pista: null, batendo: 0, gritando: 0, cacando: 0, espera: 1.2, forcando: 0, caminho: [], replanejar: 0, conferir: null, soco: null, oculto: false, cego: 0 });
    if (!this.presas().length) { this.fimT = K.recomeca; g.emitir('todosCairam'); }
  }
  levantar(id, quem) { const g = this.jogo, c = this.todos().find(j => j.id === id); if (!c || !this.caidos.has(id) || this.fimT > 0 || !quem || this.caidos.has(quem.id) || dist(c, quem) > K.confere) return; c.imune = g.tempo + K.imune; this.erguer(id); g.emitir('levantou', { id, por: quem.id }); }
  recomecar() { const g = this.jogo; this.fimT = 0; this.caidos.clear(); this.presa = null; for (const b of this.bonecos.values()) { b.agarrado = null; b.imune = g.tempo + K.imune; } g.renascer(); this.espalhar(); this.enviado = {}; this.aoMudar('vida'); }
  // Amigo caído ao alcance da mão.
  caidoPerto() { const j = this.jogo.jogador; return this.jogo.outros.filter(a => a.caido && dist(a, j) < K.alcance).sort((a, b) => dist(a, j) - dist(b, j))[0]; }
  socorrido(id) { if (this.anfitriao) this.levantar(id, this.jogo.jogador); else this.pedir({ t: 'levanta', id }); }

  tick(dt) {
    this.relogio += dt; this.rede.vigiar?.(); const H = this.anfitriao, g = this.jogo;
    if ((this.t -= dt) <= 0) { this.t = Math.max(0, this.t + RITMO); this.rede.enviar('estado', H ? { t: 'e', j: [[0, ...this.eu()], ...[...this.amigos.values()].filter(a => a.bruto).map(a => [a.id, ...a.bruto])], s: this.dogAgora() } : { t: 'e', j: this.eu() }); }
    if (H) {
      if ((this.secT -= dt) <= 0) { this.secT = 0.1; const s = this.secoes(), m = {}; for (const k in s) { const t = JSON.stringify(s[k]); if (this.enviado[k] !== t) { this.enviado[k] = t; m[k] = s[k]; } } if (Object.keys(m).length) this.rede.enviar('fatos', { t: 'm', ...m }); }
      if ((this.objT -= dt) <= 0) { this.objT = 0.1; const l = []; for (const o of g.mundo.objetos) { const q = this.objeto(o), t = q.join(); if (this.objs.get(o.id) !== t) { if (this.objs.has(o.id)) l.push(q); this.objs.set(o.id, t); } } if (l.length) this.rede.enviar('fatos', { t: 'o', o: l }); }
    } else { this.seguirDog(dt); this.seguirObjetos(dt); }
    // Desenha um instante atrás, entre duas posições recebidas: anda liso mesmo com a internet oscilando.
    const quando = this.relogio - ATRASO;
    for (const a of this.amigos.values()) {
      const F = a.fila; if (!F.length) continue; while (F.length > 1 && F[1].t <= quando) F.shift();
      const p = F[0], q = F[1], k = q && q.t > p.t ? Math.max(0, Math.min(1, (quando - p.t) / (q.t - p.t))) : 0, longe = q && Math.hypot(q.x - p.x, q.z - p.z) > 3, x = q && !longe ? p.x + (q.x - p.x) * k : p.x, z = q && !longe ? p.z + (q.z - p.z) * k : p.z, d = a.visto ? Math.hypot(x - a.x, z - a.z) : 0;
      a.vel += ((d < 2 && dt > 0 ? d / dt : 0) - a.vel) * Math.min(1, dt * 10); Object.assign(a, { x, z, yaw: q ? p.yaw + giro(p.yaw, q.yaw) * k : p.yaw, pitch: q ? p.pitch + (q.pitch - p.pitch) * k : p.pitch, luz: p.luz, ajuda: p.ajuda, agachado: p.agachado, correndo: p.correndo, duto: p.duto, fora: p.fora, escondido: p.escondido, visto: true });
    }
    for (const a of this.amigos.values()) a.caido = this.caidos.has(a.id); g.outros = [...this.amigos.values()].filter(a => a.visto && !a.fora);
  }
}
