// Regras da fase Linux. Não depende de navegador: também roda nos testes em Node.
import { CerebroVilao, Diretor, deContato } from './cerebro.js?v=102';
import { T, MAPA, LARG, ALT, SALAS, ARMARIOS, PORTAS, FRAGMENTOS, SALVAMENTOS, PONTOS, donoDe } from './salas.js?v=102';
import { Mente } from './mente.js?v=102';
import { Mundo } from './mundo.js?v=102';
import { Arquiteto } from './arquiteto.js?v=102';
import { Estrategista } from './estrategista.js?v=102';
import { AJUSTES } from './ajustes.js?v=102';

export { T, MAPA, LARG, ALT, SALAS, ARMARIOS };
export const centro = (c, l) => ({ x: (c + 0.5) * T, z: (l + 0.5) * T });
export const celula = (x, z) => ({ c: Math.floor(x / T), l: Math.floor(z / T) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Jogo {
  constructor(rng = Math.random, salvo = null, partida = null) {
    this.rng = rng; this.outros = []; // outros jogadores da sala (cooperativo)
    this.eventos = [];
    this.portas = []; this.fragmentos = []; this.tempo = 0; this.mortes = 0;
    this.estado = 'jogando'; // jogando | morto | venceu
    this.alarme = false; this.tAlarme = 0; this.recargaKill = 0;
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    const pedaco = () => Array.from({ length: 2 }, () => abc[Math.floor(rng() * abc.length)]).join('');
    const P = PONTOS; this.inicio = centro(...P.jogador); this.covil = centro(...P.bicudo); this.saida = centro(...P.saida); this.nota = centro(...P.nota);
    this.portas = PORTAS.map(t => ({ ...centro(t.c, t.l), c: t.c, l: t.l, vertical: t.vertical, id: t.id, nome: `porta-${String(t.id).padStart(2, '0')}`, perm: !t.perm, raiz: !!t.raiz,
      proc: t.proc || null, pid: t.proc ? this.novoPid() : 0, aberta: false, abertura: 0 }));
    this.fragmentos = FRAGMENTOS.map(([c, l], i) => ({ ...centro(c, l), sala: donoDe(c, l), texto: partida?.frags?.[i]?.[0] || pedaco(), pego: !!partida?.frags?.[i]?.[1] }));
    this.salvamentos = SALVAMENTOS.map(([c, l]) => ({ ...centro(c, l), sala: donoDe(c, l) }));
    this.senha = this.fragmentos.map(f => f.texto).join('');
    this.arquivos = partida?.arquivos || null; // o que o jogador escreveu no terminal
    this.jogador = { yaw: 0, pitch: 0, bateria: 1, lanterna: true, agachado: false };
    this.sentinela = { desperta: !!partida?.desperta };
    if (partida) {
      this.portas.forEach((p, i) => { const q = partida.portas?.[i]; if (q) { p.perm = !!q[0]; if (!q[1]) p.proc = null; } });
      this.mortes = +partida.mortes || 0; this.tempo = +partida.tempo || 0; this.alarme = !!partida.alarme;
      const v = this.salvamentos[partida.ponto]; if (v) { this.ponto = partida.ponto; this.inicio = { x: v.x, z: v.z }; }
    }
    this.esconderijos = ARMARIOS.map(([c, l, dx, dz], id) => { const e = centro(c, l), k = T / 2 - 0.44; return { id, x: e.x + dx * k, z: e.z + dz * k, dx, dz, entrada: e, quebrado: !!partida?.armarios?.[id] }; });
    this.mundo = new Mundo(this, partida?.mundo); this.lampadas = this.mundo.lampadas;
    this.vizinhanca = this.ligarSalas();
    this.diretor = new Diretor(this, salvo);
    this.posicionar();
    this.mente = new Mente(this); this.cerebro = new CerebroVilao(this); this.arquiteto = new Arquiteto(this); this.estrategista = new Estrategista(this);
    this.mundo.ligar(this.mundo.circuito(this.salaDe(this.inicio)), true); // a sala onde se acorda está acesa
  }
  // O que fica salvo da partida (a posição volta para o último ponto de salvamento).
  exportar() { return { portas: this.portas.map(p => [p.perm, !!p.proc]), frags: this.fragmentos.map(f => [f.texto, f.pego]), ponto: this.ponto, mortes: this.mortes, tempo: Math.round(this.tempo), alarme: this.alarme, desperta: this.sentinela.desperta, armarios: this.esconderijos.map(e => +e.quebrado), mundo: this.mundo.exportar(), arquivos: this.arquivosDoTerminal?.() ?? this.arquivos }; }
  emitir(tipo, dados = {}) { const e = { tipo, ...dados }; if (this.coop?.emPresa) e.para ??= this.jogador.id; if (this.autor != null) e.autor = this.autor; this.eventos.push(e); }
  novoPid() { return 1000 + Math.floor(this.rng() * 8999); }
  destrancada(p) { return p.perm && !p.proc; }
  pegos() { return this.fragmentos.filter(f => f.pego).length; }

  posicionar() {
    Object.assign(this.jogador, this.inicio, { yaw: 0, pitch: 0, ofego: 0, tonto: 0, impulso: 0, falouT: -99, escalando: null, bateria: 1, agachado: false, andando: 0, correndo: false, querCorrer: false, escondido: null, caido: false, socorro: null, duto: null, saiuDuto: -9, terminal: false, cheiro: 0, estagio: 0, limites: null, foraT: 0, vx: 0, vz: 0, tRuido: 0 });
    Object.assign(this.sentinela, this.covil, { dir: 0, estado: 'patrulha', alvo: null, caminho: [], pid: this.novoPid(),
      semVer: 0, espera: 1, forcando: 0, atordoada: 0, replanejar: 0, visto: null, vel: 0,
      gritando: 0, recargaGrito: 0, cacando: 0, furiaT: 0, furia: 0, quebra: null,
      oculto: false, passoVol: 1, batendo: 0, procura: 0, prevista: false, retomar: null, armario: null, conferir: null, pista: null, soco: null, olhando: 0, conferiu: 0, vistas: new Set(), forcou: new Set() });
  }
  renascer() {
    this.mente.aoMorrer(); // o corpo ainda está onde doeu
    this.mortes++; this.posicionar(); this.recargaKill = 0;
    this.mundo.reiniciar(); this.esconderijos.forEach(e => { e.quebrado = false; }); this.arquiteto.novaVida(); this.estrategista.novaVida(); this.mundo.ligar(this.mundo.circuito(this.salaDe(this.inicio)), true);
    this.diretor.perfil.mortes++; this.diretor.perfil.mortesSessao++; this.diretor.novaVida(); this.mente.novaVida(); this.cerebro.novaVida();
    this.portas.forEach(p => { p.aberta = false; });
    if (this.sentinela.desperta) this.recomecarLonge();
    this.estado = 'jogando';
  }
  // Depois de uma morte ele recomeça numa das salas escuras mais longe de você. Na toca, ficava sempre na mesma esquina do caminho.
  recomecarLonge() {
    const m = this.passos(this.inicio), k = p => { const { c, l } = celula(p.x, p.z); return l * LARG + c; };
    const longe = this.salasAlcancaveis().map(id => this.pontoLivreEm(id)).filter(p => p && !this.iluminado(p) && !this.ve(p, this.inicio)).map(p => ({ p, d: m.get(k(p)) ?? 0 })).sort((a, b) => b.d - a.d).slice(0, 3), q = this.sortear(longe);
    if (q && q.d > (m.get(k(this.covil)) ?? 0)) Object.assign(this.sentinela, { x: q.p.x, z: q.p.z });
  }

  // ---- Espaço: salas, luz e armários
  sortear(lista) { return lista[Math.floor(this.rng() * lista.length)]; }
  salaDe(o) { const { c, l } = celula(o.x, o.z); return donoDe(c, l) || this.mundo.abertas.get(l * LARG + c)?.sala || null; }
  // Parede quebrada deixa de ser parede: caminho, visão e luz passam por ela.
  solido(c, l) { const s = MAPA[l]?.[c]; return !s || s === 'R' || s === 'm' || (s === '#' && !this.mundo.abertas.has(l * LARG + c)); }
  opaco(c, l) { const s = MAPA[l]?.[c]; return !s || s === 'R' || (s === '#' && !this.mundo.abertas.has(l * LARG + c)); }
  armarios() { return this.esconderijos.filter(e => !e.quebrado); }
  quebrarArmario(e) { e.quebrado = true; this.cerebro?.crenca.conferiu(e, true); this.emitir('armarioQuebrado', { armario: e }); }
  // Porta já arrancada e ele na sua frente: não dá mais para sair.
  semSaida(e) { const s = this.sentinela; return !!e?.quebrado && s.anim === 'arrancar' && s.arranque?.e === e; }
  // ---- COOPERATIVO (as regras do grupo ficam em grupo.js): `coop` é o grupo, `hospede` é quem entrou na sala de outro.
  cair() { const j = this.jogador; if (j.escondido) { j.x = j.escondido.entrada.x; j.z = j.escondido.entrada.z; } Object.assign(j, { caido: true, escondido: null, duto: null, agarrado: null, conserto: null, socorro: null, lanterna: false, agachado: false, correndo: false, querCorrer: false, andando: 0, vx: 0, vz: 0 }); }
  erguer() { Object.assign(this.jogador, { caido: false, tonto: 0, impulso: 0 }); }
  acordar(p) { if (p.id === 1 && p.aberta && !this.sentinela.desperta && !this.hospede) { this.sentinela.desperta = true; this.emitir('despertar'); } }
  podePegar(j) { const s = this.sentinela; return dist(s, j) < 1.15 && !j.escondido && !j.duto && !s.forro && s.y < 1 && !['cego', 'queimar'].includes(s.estado) && !(j.imune > this.tempo) && !this.mundo.barrado(s, j) && (s.invade || !this.mundo.naLuz(j)) && this.ve(s, j); }
  // Onde a porta arrancada vai cair: ao lado do armário, no lado com espaço. Sempre o mesmo lugar, então não precisa ser salvo.
  quedaDaPorta(e) {
    const px = -e.dz, pz = e.dx; for (const r of [2, 1.5, 1.1]) for (const l of e.id % 2 ? [1, -1] : [-1, 1]) { const x = e.entrada.x + px * l * r - e.dx * 0.35, z = e.entrada.z + pz * l * r - e.dz * 0.35; if (this.livre(x, z, 0.6)) return { x, z, lado: l }; }
    return { x: e.entrada.x - e.dx * 0.5, z: e.entrada.z - e.dz * 0.5, lado: 1 };
  }
  // Um quadro de "arrancar a porta": f vai de 0 a 1. A porta sai inteira, de uma vez, em `arranca`.
  arrancarPorta(e, f) {
    const s = this.sentinela, K = AJUSTES.porta, A = s.arranque?.e === e && f >= s.arranque.f ? s.arranque : (s.arranque = { e, f: 0, fez: 0 }); A.f = f; s.anim = 'arrancar'; s.fase = f; s.vel = 0;
    if (A.fez < 1) { A.fez = 1; this.emitir('agarraPorta', { armario: e }); }
    if (A.fez < 2 && f >= K.puxa) { A.fez = 2; this.emitir('forcaPorta', { armario: e }); }
    if (A.fez < 3 && f >= K.arranca) { A.fez = 3; const queda = this.quedaDaPorta(e); this.emitir('arrancaPorta', { armario: e, queda }); this.quebrarArmario(e); }
    // Mãos: vão às bordas, puxam, acompanham a porta para o lado e soltam.
    const q = this.quedaDaPorta(e), v = Math.max(0, (f - K.arranca) / (K.solta - K.arranca)), fora = 0.46 + 0.1 * Math.max(0, (f - K.puxa) / (K.arranca - K.puxa));
    s.braco = f < K.solta ? { alvo: { x: e.x - e.dx * fora - e.dz * q.lado * v * 1.3 - e.dx * v * 0.5, y: 1.4 + v * 0.3, z: e.z - e.dz * fora + e.dx * q.lado * v * 1.3 - e.dz * v * 0.5 }, k: Math.min(1, f / (K.puxa * 0.7)), dois: true, treme: f > K.puxa && f < K.arranca } : null;
  }
  ligarSalas() {
    const v = Object.fromEntries(SALAS.map(s => [s.id, new Set()]));
    for (let l = 0; l < ALT; l++) for (let c = 0; c < LARG; c++) for (const [dc, dl] of [[1, 0], [0, 1]]) {
      if (this.solido(c, l) || this.solido(c + dc, l + dl)) continue;
      const a = this.salaDe(centro(c, l)), b = this.salaDe(centro(c + dc, l + dl));
      if (a && b && a !== b) { v[a].add(b); v[b].add(a); }
    }
    return Object.fromEntries(Object.entries(v).map(([k, s]) => [k, [...s]]));
  }
  vizinhas(id) { return this.vizinhanca[id] || []; }
  // Células aonde o Bicudo chega agora (porta trancada barra).
  celulasAlcancaveis() {
    const s = this.sentinela, { c, l } = celula(s.x, s.z), chave = `${c},${l},${this.mundo.versao}|` + this.portas.map(p => +(p.aberta || this.destrancada(p))).join('');
    if (this.alcanceDe !== chave) { this.alcanceDe = chave; this.alcance = this.busca(s, null, true).map(q => ({ ...centro(q.c, q.l), sala: this.salaDe(centro(q.c, q.l)), k: q.l * LARG + q.c })); this.alcanceK = new Set(this.alcance.map(q => q.k)); }
    return this.alcance;
  }
  alcanca(p) { this.celulasAlcancaveis(); const { c, l } = celula(p.x, p.z); return this.alcanceK.has(l * LARG + c); }
  salasAlcancaveis() { return [...new Set(this.celulasAlcancaveis().map(q => q.sala).filter(Boolean))]; }
  pontoLivreEm(sala) { const q = this.sortear(this.celulasAlcancaveis().filter(p => p.sala === sala)); return q ? { x: q.x, z: q.z } : null; }
  centroSala(id) { // a célula livre mais perto do meio
    const { c0: a, l0: b, c1: d, l1: e } = SALAS.find(s => s.id === id), m = centro((a + d) / 2, (b + e) / 2); let melhor = m, n = 1e9;
    for (let l = b; l <= e; l++) for (let c = a; c <= d; c++) if (!this.solido(c, l) && dist(centro(c, l), m) < n) { melhor = centro(c, l); n = dist(melhor, m); }
    return melhor;
  }
  iluminado(p) { return this.mundo.naLuz(p); }
  interruptorProximo() { // precisa estar perto e à frente
    const j = this.jogador; return this.mundo.circuitos.filter(q => dist(q, j) < 1.9 && (dist(q, j) < 0.6 || (-Math.sin(j.yaw) * (q.x - j.x) - Math.cos(j.yaw) * (q.z - j.z)) / dist(q, j) > 0.6) && this.ve(j, q)).sort((a, b) => dist(a, j) - dist(b, j))[0];
  }
  armarioProximo() { return this.armarios().filter(e => dist(e.entrada, this.jogador) < 1.5 && !this.outros.some(o => o.escondido === e.id)).sort((a, b) => dist(a, this.jogador) - dist(b, this.jogador))[0]; }
  dutoProximo() { // a grade precisa estar perto e à frente
    const j = this.jogador; let m = null, n = 2;
    for (const d of this.mundo.dutos) d.pontas.forEach((p, de) => { const e = dist(p, j); if (e < n && (-Math.sin(j.yaw) * (p.x - j.x) - Math.cos(j.yaw) * (p.z - j.z)) / e > 0.6 && dist(p.pe, j) < 1.9) { n = e; m = { d, de, x: p.x, z: p.z }; } });
    return m;
  }
  estanteProxima() { const j = this.jogador; return this.mundo.estantes.filter(e => !e.estado && dist(e, j) < AJUSTES.estante.alcance).sort((a, b) => dist(a, j) - dist(b, j))[0]; }
  // O que a tecla E faz agora: o mais perto entre estante, armário, duto, luz e porta.
  alvoDeUso() {
    const j = this.jogador, q = this.interruptorProximo(), e = this.armarioProximo(), p = this.portaProxima(3.6), v = this.dutoProximo(), k = this.estanteProxima();
    const b = this.mundo.ciladas.filter(c => dist(c, j) < AJUSTES.cilada.alcance).sort((x, y) => dist(x, j) - dist(y, j))[0]; if (b && [q, e, p, v, k].every(o => !o || dist(b, j) < dist(o, j))) return { cilada: b };
    if (k && [q, e, p, v].every(o => !o || dist(k, j) < dist(o, j))) return { estante: k };
    if (v && [q, e].every(o => !o || dist(v, j) < dist(o, j))) return { duto: v };
    if (q && !(e && dist(e, j) < dist(q, j))) return { interruptor: q };
    return e && !(p && dist(p, j) < dist(e, j)) ? { armario: e } : p ? { porta: p } : {};
  }
  usar() {
    const j = this.jogador; if (j.caido) return j; if (j.agarrado && this.hospede) { this.coop.pedir({ t: 'lutar' }); this.emitir('luta'); return j.agarrado; }
    const amigo = !j.escondido && !j.duto && !j.agarrado && this.coop?.caidoPerto(); if (amigo) { j.socorro = { id: amigo.id, t: 0, x: j.x, z: j.z }; j.conserto = null; this.ruido(5); return amigo; }
    if (j.escondido) { const e = j.escondido; if (this.semSaida(e)) return null; j.escondido = null; j.x = e.entrada.x; j.z = e.entrada.z; this.emitir('armario', { saiu: true }); this.ruido(4); return e; }
    if (j.agarrado) { this.arquiteto.lutar(); return j.agarrado; }
    if (j.duto) return j.duto;
    const { armario: e, interruptor, duto, estante, cilada } = this.alvoDeUso(); if (cilada) return this.mundo.desarmar(cilada); if (estante) { this.diretor.perfil.fuga('estante', this); return this.mundo.derrubar(estante); } if (duto) return this.entrarDuto(duto); if (interruptor) return this.mundo.usar(interruptor);
    if (e) {
      Object.assign(j, { escondido: e, x: e.x, z: e.z, yaw: Math.atan2(e.dx, e.dz), pitch: 0, lanterna: false, agachado: false, andando: 0, correndo: false, vx: 0, vz: 0, conserto: null });
      this.emitir('armario', { saiu: false }); this.ruido(4); return e;
    }
    return this.alternarPorta();
  }

  // ---- DUTO: rasteja em primeira pessoa de uma grade à outra. u vai de 0 (por onde entrou) a 1 (saída).
  entrarDuto({ d, de }) {
    const j = this.jogador, fora = d.pontas[1 - de];
    if (!this.mundo.dutoLivre(d)) { this.emitir('aviso', { texto: `Grade parafusada do outro lado (${fora.nome}). Libere o caminho até lá primeiro.` }); return d; }
    d.usos++; this.diretor.perfil.fuga('duto', this); j.yawAntes = j.yaw; Object.assign(j, { duto: { d, de, u: 0, t: 0, fim: 0, mao: 0, volta: false }, conserto: null, andando: 0, correndo: false, querCorrer: false, vx: 0, vz: 0, yaw: 0, pitch: 0, agachado: false });
    Object.assign(j, { x: d.pontas[de].pe.x, z: d.pontas[de].pe.z }); this.emitir('gradeDuto', { duto: d, ponta: d.pontas[de], jogador: true }); this.ruido(9); return d;
  }
  rastejar(dt, e) {
    const j = this.jogador, D = j.duto, s = this.sentinela, K = AJUSTES.duto, d = D.d; D.t += dt; j.andando = 0; j.correndo = false; j.querCorrer = false; j.ofego = Math.max(0, j.ofego - dt / 8);
    if (j.lanterna) { j.bateria -= dt / 150; if (j.bateria <= 0) { j.bateria = 0; j.lanterna = false; this.emitir('semBateria'); } }
    if (D.t < 0.3) return;
    if (D.fim) { if ((D.fim += dt) < 0.25) return; const p = d.pontas[D.u >= 1 ? 1 - D.de : D.de]; Object.assign(j, { duto: null, saiuDuto: this.tempo, x: p.pe.x, z: p.pe.z, yaw: Math.atan2(p.dx, p.dz), pitch: 0 }); this.emitir('gradeDuto', { duto: d, ponta: p, jogador: true, saiu: true }); this.ruido(9); return; }
    const re = D.volta || (e.frente || 0) < -0.3; D.re = re; D.u = Math.max(0, Math.min(1, D.u + dt / d.dur * (re ? -K.re : 1)));
    if ((D.mao -= dt) <= 0) { D.mao = re ? 0.46 : 0.33; this.emitir('maoDuto'); this.ruido(K.ruido); }
    const p = d.pontas[D.u < 0.5 ? D.de : 1 - D.de]; j.x = p.pe.x; j.z = p.pe.z; // para o resto do mundo, está na grade mais próxima
    // Os dois no mesmo duto: o encontro é fatal (caído, ele só tampa a passagem).
    if (s.duto?.d === d) {
      D.gap = (s.duto.de === D.de ? s.duto.u : 1 - s.duto.u) - D.u;
      if (Math.abs(D.gap) < K.encontro) { if (s.estado === 'atordoada') { if (!D.volta) { D.volta = D.gap > 0; this.emitir('dutoTampado'); } if (D.gap < 0 && re) D.u = Math.min(1, D.u + dt / d.dur * K.re); } else { D.pego = 'duto'; return this.pegar(); } }
    } else D.gap = null;
    if (D.u < 1 && !(re && D.u <= 0)) return;
    // Na grade: se ele está ali, no escuro, esperando...
    if (s.desperta && !s.forro && !['atordoada', 'cego', 'queimar'].includes(s.estado) && dist(s, p.pe) < K.espreita && !this.mundo.naLuz(p.pe) && this.ve(s, p.pe)) { D.pego = 'grade'; return this.pegar(); }
    D.fim = 0.001;
  }

  portaEm(c, l) { return MAPA[l]?.[c] === 'D' ? this.portas.find(p => p.c === c && p.l === l) : undefined; }
  bloqueia(c, l) {
    if (this.solido(c, l)) return true;
    const p = this.portaEm(c, l);
    return !!p && !p.aberta;
  }
  portaProxima(raio = 6) {
    return this.portas.filter(p => dist(p, this.jogador) <= raio).sort((a, b) => dist(a, this.jogador) - dist(b, this.jogador))[0];
  }
  distancia(o) { return dist(o, this.jogador); }

  alternarPorta() {
    const p = this.portaProxima(3.6);
    if (!p) return null;
    if (!this.destrancada(p)) { this.emitir('negada', { porta: p }); return p; }
    const naPorta = o => Math.abs(o.x - p.x) < T / 2 + 0.4 && Math.abs(o.z - p.z) < T / 2 + 0.4;
    if (p.aberta && (naPorta(this.jogador) || naPorta(this.sentinela) || this.outros.some(naPorta))) { this.emitir('aviso', { texto: 'Algo está no vão da porta.' }); return p; }
    p.aberta = !p.aberta;
    this.acordar(p);
    this.emitir('porta', { porta: p });
    this.mente.aoPorta(); this.ruido(9);
    return p;
  }
  liberou(p) {
    if (this.hospede) this.coop.pedir({ t: 'tranca', i: this.portas.indexOf(p), perm: +!!p.perm, solto: +!p.proc });
    if (!this.destrancada(p)) return;
    this.emitir('destrancou', { porta: p });
    if (p.raiz && !this.alarme && !this.hospede) { this.alarme = true; this.tAlarme = 0; this.emitir('alarme'); }
  }
  // Derruba o Bicudo. Quem apanha aprende: ele passa a se defender e a levantar mais cedo.
  atordoar() {
    if (this.hospede) { this.coop.pedir({ t: 'kill' }); this.recargaKill = 45; this.mente.aoVencer(); return 8; }
    const s = this.sentinela, C = this.cerebro, seg = C.protege || this.absoluto ? 5 : 8; if (!s.forro) this.arquiteto.largar();
    s.retomar = s.estado === 'investigar' ? s.alvo : null;
    this.diretor.perfil.derrubou++; C.aoSerFerido(s, 0.25); C.encerrar(0); C.plano = []; C.tatica = 'rondar'; C.taticaT = 0;
    Object.assign(s, { atordoada: seg, estado: 'atordoada', caminho: [], forcando: 0, gritando: 0, batendo: 0, oculto: false, pid: this.novoPid() });
    s.forroAntes = s.forro; this.recargaKill = 45; this.mente.aoVencer();
    this.emitir('atordoou'); return seg;
  }
  // Estante em cima dele: cai por um instante. Não é o comando kill: não gasta a recarga.
  esmagar(e) {
    const s = this.sentinela, C = this.cerebro; this.arquiteto.largar(); s.retomar = null; C.aoSerFerido(s, 0.1); C.encerrar(0); C.plano = []; C.tatica = 'rondar'; C.taticaT = 0;
    Object.assign(s, { atordoada: AJUSTES.estante.esmaga, estado: 'atordoada', caminho: [], forcando: 0, gritando: 0, batendo: 0, oculto: false, soco: null, quebra: null, furiaT: 0, furia: 0 }); s.forroAntes = false; this.emitir('esmagado', { estante: e });
  }
  // Quebrando a estante caída no caminho: ele fica preso ali até ela ceder.
  quebrarEstante(dt) {
    const s = this.sentinela, Q = s.quebra; if (this.tempo - Q.ult > 0.2 || Q.e.estado !== 1) { s.quebra = null; if (s.anim === 'destruir') s.anim = ''; return false; }
    Q.ult = this.tempo; Q.t += dt; s.vel = 0; s.anim = 'destruir'; this.virar({ x: Q.e.x + (Q.e.eixo === 'x' ? 0 : s.x - Q.e.x), z: Q.e.z + (Q.e.eixo === 'z' ? 0 : s.z - Q.e.z) }, dt);
    if ((Q.bate -= dt) <= 0) { Q.bate = 0.7; this.emitir('estanteGolpe', { estante: Q.e }); }
    if (Q.t >= AJUSTES.estante.quebra) { this.mundo.destruirEstante(Q.e); s.quebra = null; s.anim = ''; s.furiaT = s.furia = 0; }
    return true;
  }
  // VOZ de verdade, vinda do microfone (só o alcance em metros chega aqui). Guia o Dog até quem falou, mesmo no meio da perseguição.
  falar(raio) {
    const j = this.jogador, s = this.sentinela, C = this.cerebro; if (this.estado !== 'jogando' || j.caido) return;
    if (this.hospede) { this.coop.pedir({ t: 'ruido', r: raio, v: 1 }); return; }
    j.falouT = this.tempo; if (!s.desperta || s.estado === 'atordoada') return; const onde = j.escondido?.entrada || j; let ouviu = false;
    if (s.estado === 'perseguir') { if (!C.O.ve && dist(s, onde) <= raio) { C.O.ultimaPos = { x: onde.x, z: onde.z }; C.O.ultimaVel = { x: 0, z: 0 }; s.alvo = { x: onde.x, z: onde.z }; s.prevista = true; s.semVer = Math.min(s.semVer, 1); ouviu = true; } }
    else { const antes = s.pista; this.ruido(raio); ouviu = s.estado === 'investigar' && s.pista !== antes; }
    if (!ouviu) return; if (j.escondido) C.conferidos.delete(j.escondido);
    if (this.tempo - (this.ouviuT ?? -99) > 6) { this.ouviuT = this.tempo; this.emitir('ouviuVoz'); }
  }
  // Audição: mesma sala ou vizinha; curiosidade aguça, paciência segura na emboscada, isca repetida perde efeito.
  ruido(raio, onde = this.jogador) {
    if (this.hospede) { if (onde === this.jogador) this.coop.pedir({ t: 'ruido', r: raio }); return; } if (this.coop && onde === this.jogador) onde.barulhoT = this.tempo;
    const s = this.sentinela, C = this.cerebro;
    if (!s.desperta || ['perseguir', 'atordoada', 'abrir', 'acao', 'pensar', 'cego', 'queimar'].includes(s.estado) || s.gritando > 0 || (s.estado === 'plano' && deContato(C.tatica))) return;
    raio *= (1 + 0.08 * this.mente.nivel) * C.multAudicao;
    if (s.estado === 'plano' && (C.tatica === 'emboscar' || C.tatica === 'esperar') && raio < 14 && this.rng() < C.P.paciencia * 0.7) return;
    if (C.falsos >= 3 && raio < 25) raio *= 0.55;
    const d = dist(s, onde), a = this.salaDe(s), b = this.salaDe(onde);
    if (d <= raio * AJUSTES.crenca.somLonge) C.crenca.somFraco(onde, d); // ouviu algo, mas longe: guarda só a direção
    if (!(a === b && d <= raio) && !(this.vizinhas(a).includes(b) && d <= (raio >= 12 ? raio : raio * 0.7)) && !(raio >= 25 && d <= raio)) return;
    if (s.estado === 'plano') this.fimPlano(true);
    C.soma('curiosidade', 0.3); C.barulho = true; C.crenca.pista(onde, 0.9, 1.2); this.investigar(onde);
  }
  // FOCO: há uma pista fresca e ele ainda não terminou de vasculhar em volta dela.
  focado() { const s = this.sentinela; return !!s.pista && this.tempo - s.pista.t < AJUSTES.busca.dura && ['investigar', 'procurar'].includes(s.estado); }
  // Próximo ponto da varredura: perto dele, perto da pista e à frente. Nunca o que já olhou.
  proximoPonto() {
    const s = this.sentinela, p = s.pista || (s.centro ??= { x: s.x, z: s.z }), B = AJUSTES.busca, m = this.passos(s, true); let melhor = null, n = 1e9;
    for (const c of this.celulasAlcancaveis()) {
      const d = m.get(c.k), e = dist(c, p); if (d === undefined || d > 9 || e > B.raio || s.vistas.has(c.k)) continue;
      const r = dist(c, s) || 1, atras = 1 - ((c.x - s.x) * Math.sin(s.dir) + (c.z - s.z) * Math.cos(s.dir)) / r, q = d * T + e * 0.9 + atras * 4 + this.rng() * 0.8 - this.cerebro.crenca.peso(c.k) * 6; if (q < n) { n = q; melhor = { x: c.x, z: c.z }; }
    }
    return melhor;
  }
  // Andando, guarda o que já viu à frente: depois não volta para procurar ali.
  vendo(dt) {
    const s = this.sentinela; if ((s.vendoT = (s.vendoT || 0) - dt) > 0) return; s.vendoT = 0.3;
    for (const c of this.celulasAlcancaveis()) { const d = dist(c, s); if (d < AJUSTES.busca.longe && !s.vistas.has(c.k) && (d < 2 || ((c.x - s.x) * Math.sin(s.dir) + (c.z - s.z) * Math.cos(s.dir)) / d > 0.35) && this.ve(s, c)) s.vistas.add(c.k); }
  }
  // Terminou a busca: segue adiante por onde ainda não passou, em vez de refazer o caminho.
  seguirAdiante() {
    const s = this.sentinela; let m = null, n = 1e9;
    for (let i = 0; i < 8; i++) { const p = this.pontoLivreEm(this.diretor.salaPatrulha()), r = p && this.busca(s, p, true); if (!r?.length) continue; const c = centro(r[Math.min(1, r.length - 1)].c, r[Math.min(1, r.length - 1)].l), d = dist(c, s) || 1, q = r.slice(0, 8).filter(k => s.vistas.has(k.l * LARG + k.c)).length - 3 * ((c.x - s.x) * Math.sin(s.dir) + (c.z - s.z) * Math.cos(s.dir)) / d; if (q < n) { n = q; m = p; } }
    Object.assign(s, { estado: 'patrulha', alvo: m, pista: null, espera: 0.4 });
  }
  olhouEmVolta() { const s = this.sentinela; for (const c of this.celulasAlcancaveis()) if (dist(c, s) < AJUSTES.busca.vista && this.ve(s, c)) s.vistas.add(c.k); }
  armarioSuspeito() {
    const s = this.sentinela, C = this.cerebro, p = s.pista || s, peso = e => (dist(e, s) * (s.conferiu ? 1.5 : 0.5) + dist(e, p)) * (C.achados.has(e) ? 0.45 : 1) - 26 * C.crenca.arm[e.id];
    return this.armarios().filter(e => dist(e, p) < (C.crenca.arm[e.id] > 0.15 ? 16 : C.achados.has(e) ? 11 : 7.5) && !(this.tempo - (C.conferidos.get(e) ?? -999) < 45) && this.alcanca(e.entrada)).sort((a, b) => peso(a) - peso(b))[0] || null;
  }
  // Mantém o corpo fora dos armários: um ponto colado neles vira um ponto à frente deles.
  afastar(p) {
    for (const e of this.esconderijos) { const x = p.x - e.x, z = p.z - e.z, f = -(x * e.dx + z * e.dz), falta = 0.4 + AJUSTES.busca.folga - f; if (f > 0 && falta > 0.01 && Math.abs(x * e.dz - z * e.dx) < 0.85) { const q = { x: p.x - e.dx * falta, z: p.z - e.dz * falta }; if (this.livre(q.x, q.z, 0.3)) return q; } }
    return p;
  }
  // MURRO no objeto que atrapalha: arma, acerta, ele voa, e o caminho segue.
  esmurrar(dt) {
    const s = this.sentinela, S = s.soco, M = AJUSTES.murro; if (this.tempo - S.ult > 0.2) { s.soco = null; return false; }
    S.ult = this.tempo; S.t += dt; s.vel = 0; this.virar(S.deu ? S.rumo : S.o, dt * 1.6); if (!S.deu && S.t >= S.dur * M.acerta) { S.deu = true; this.mundo.arremessar(S.o, S.ux, S.uz); }
    if (S.t >= S.dur) s.soco = null; return true;
  }
  investigar(o) { Object.assign(this.sentinela, { ...(this.sentinela.pista && dist(this.sentinela.pista, o) < 4 ? {} : { vistas: new Set() }), pista: { x: o.x, z: o.z, t: this.tempo }, estado: 'investigar', alvo: { x: o.x, z: o.z }, replanejar: 0, espera: 0, conferir: null }); }

  // Linha de visão: amostra o segmento e para em parede, móvel alto ou porta fechada.
  ve(a, b) {
    const d = dist(a, b), n = Math.ceil(d / 0.2);
    for (let i = 1; i < n; i++) {
      const { c, l } = celula(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n);
      if (this.opaco(c, l) || this.portaEm(c, l)?.aberta === false) return false;
    }
    return true;
  }
  // Busca em largura. A sentinela passa por porta destrancada, mesmo fechada.
  // escuro = true: rota do perseguidor, que contorna as zonas de luz.
  passos(de, escuro = false) { const m = new Map(); this.busca(de, null, escuro, m); return m; }
  busca(de, ate, escuro = false, custo = null) {
    const ini = celula(de.x, de.z), chave = (c, l) => l * LARG + c;
    const pai = new Map([[chave(ini.c, ini.l), -1]]), fila = [ini];
    const fim = ate && celula(ate.x, ate.z), { claras, margem } = this.mundo; custo?.set(chave(ini.c, ini.l), 0);
    for (let i = 0; i < fila.length; i++) {
      const { c, l } = fila[i];
      if (fim && c === fim.c && l === fim.l) {
        const r = []; let k = chave(c, l);
        while (pai.get(k) !== -1) { r.unshift({ c: k % LARG, l: Math.floor(k / LARG) }); k = pai.get(k); }
        return r;
      }
      for (const [dc, dl] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nl = l + dl, k = chave(nc, nl);
        if (pai.has(k) || this.solido(nc, nl)) continue;
        const p = this.portaEm(nc, nl);
        if (p && !p.aberta && !this.destrancada(p)) continue;
        if (escuro && margem.has(k) && (claras.has(k) || !margem.has(chave(c, l)))) continue;
        pai.set(k, chave(c, l)); custo?.set(k, custo.get(chave(c, l)) + 1); fila.push({ c: nc, l: nl });
      }
    }
    return fim ? null : fila;
  }

  // ROTA DO DOG (A*): conta o tempo de verdade. Porta fechada, estante caída e objeto no caminho custam; se a volta for mais rápida, ele dá a volta.
  // Furtivo: prefere não cruzar a frente dos seus olhos, quando sabe para onde você olha.
  rota(de, ate, escuro = false, furtivo = false) {
    const ini = celula(de.x, de.z), fim = celula(ate.x, ate.z), K = (c, l) => l * LARG + c, k0 = K(ini.c, ini.l), kf = K(fim.c, fim.l), { claras, margem } = this.mundo, custo = new Map([[k0, 0]]), pai = new Map([[k0, -1]]), h = (c, l) => Math.abs(c - fim.c) + Math.abs(l - fim.l), balde = [], j = this.jogador;
    const extra = new Map(), mais = (o, n) => { const q = celula(o.x, o.z), k = K(q.c, q.l); extra.set(k, (extra.get(k) || 0) + n); }; for (const e of this.mundo.estantes) if (e.estado === 1) mais(e, 5); for (const o of this.mundo.objetos) if (!o.quebrado) mais(o, 1);
    const por = (k, f) => (balde[f] ??= []).push(k), fechado = new Set(); por(k0, h(ini.c, ini.l));
    for (let f = 0; f < balde.length; f++) while (balde[f]?.length) {
      const k = balde[f].pop(); if (fechado.has(k)) continue; fechado.add(k); const c = k % LARG, l = Math.floor(k / LARG);
      if (k === kf) { const r = []; let q = k; while (pai.get(q) !== -1) { r.unshift({ c: q % LARG, l: Math.floor(q / LARG) }); q = pai.get(q); } return r; }
      for (const [dc, dl] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nl = l + dl, n = K(nc, nl); if (fechado.has(n) || this.solido(nc, nl)) continue; const p = this.portaEm(nc, nl); if (p && !p.aberta && !this.destrancada(p)) continue; if (escuro && margem.has(n) && (claras.has(n) || !margem.has(k))) continue;
        let g = custo.get(k) + 1 + (p && !p.aberta ? 5 : 0) + (extra.get(n) || 0); if (furtivo) { const m = centro(nc, nl), d = dist(m, j); if (d < 9 && (-Math.sin(j.yaw) * (m.x - j.x) - Math.cos(j.yaw) * (m.z - j.z)) / (d || 1) > 0.5) g += 4; }
        if (g < (custo.get(n) ?? 1e9)) { custo.set(n, g); pai.set(n, k); por(n, g + h(nc, nl)); }
      }
    }
    return null;
  }
  // Dá para andar em linha reta? (a visão passa por cima de mesa; o corpo não)
  reta(a, b) {
    const n = Math.ceil(dist(a, b) / 0.25);
    for (let i = 1; i <= n; i++) for (const [u, v] of [[0.22, 0.22], [0.22, -0.22], [-0.22, 0.22], [-0.22, -0.22]]) { const { c, l } = celula(a.x + (b.x - a.x) * i / n + u, a.z + (b.z - a.z) * i / n + v); if (this.solido(c, l)) return false; }
    return true;
  }
  livre(x, z, r = 0.38) {
    for (const [dx, dz] of [[r, r], [r, -r], [-r, r], [-r, -r]]) {
      const { c, l } = celula(x + dx, z + dz);
      if (this.bloqueia(c, l)) return false;
    }
    // Armários e estantes em pé são sólidos por fora.
    return !this.mundo.emPe(x, z, r) && !this.esconderijos.some(e => Math.abs(x - e.x) < 0.42 + r && Math.abs(z - e.z) < 0.42 + r);
  }

  dentroDeAlgo(x, z) { const { c, l } = celula(x, z); return this.bloqueia(c, l) || this.esconderijos.some(e => Math.abs(x - e.x) < 0.42 && Math.abs(z - e.z) < 0.42); }

  // entrada: { frente: -1..1, lado: -1..1, correr: bool }
  atualizar(dt, entrada) {
    if (this.estado !== 'jogando') return;
    this.tempo += dt;
    this.recargaKill = Math.max(0, this.recargaKill - dt);
    for (const p of this.portas) p.abertura += Math.max(-dt * 2.5, Math.min(dt * 2.5, (p.aberta ? 1 : 0) - p.abertura));
    this.moverJogador(dt, entrada); this.suar(dt);
    this.mundo.tick(dt);
    this.mente.tick(dt); if (this.coop) this.coop.dog(dt); else this.diretor.tick(dt);
    if (this.sentinela.desperta && !this.coop) { this.moverSentinela(dt); if (!this.sentinela.forro && !(this.sentinela.y > 1) && this.sentinela.anim !== 'empurrar') this.mundo.encostar(this.sentinela, 0.5, 2.2, dt, true); }
    if (!this.jogador.caido) for (const f of this.fragmentos) if (!f.pego && this.distancia(f) < 1.3) { f.pego = true; this.emitir('fragmento', { frag: f }); this.ruido(12); }
    this.salvamentos.forEach((v, i) => { if (this.ponto !== i && !this.jogador.caido && this.distancia(v) < 1.6) { this.ponto = i; this.inicio = { x: v.x, z: v.z }; this.emitir('salvou', { ponto: v }); } });
    const sala = this.salaDe(this.jogador); if (sala && sala !== this.sala) { this.sala = sala; this.emitir('sala', { sala: SALAS.find(q => q.id === sala) }); }
    if (this.estado === 'jogando' && !this.coop && this.distancia(this.saida) < 1.3) { this.estado = 'venceu'; this.emitir('venceu'); }
  }
  moverJogador(dt, e) {
    const j = this.jogador;
    if (j.caido) { j.andando = 0; j.correndo = false; j.vx = j.vz = 0; return; }
    if (j.socorro) { const q = j.socorro; if (e.frente || e.lado || j.agarrado || !this.outros.some(a => a.id === q.id && a.caido)) j.socorro = null; else if ((q.t += dt) >= AJUSTES.grupo.socorro) { j.socorro = null; this.coop.socorrido(q.id); } }
    if (j.escondido && !j.contou) { j.contou = true; this.diretor.perfil.fuga('armario', this); } else if (!j.escondido) j.contou = false;
    if (j.escondido) { j.ofego = Math.max(0, j.ofego - dt / 8); j.bateria = Math.min(1, j.bateria + dt / 40); j.lanterna = false; j.querCorrer = false; return; }
    if (j.duto) return this.rastejar(dt, e);
    j.tonto = Math.max(0, j.tonto - dt); j.impulso = Math.max(0, j.impulso - dt);
    if (j.agarrado) { j.impulso = AJUSTES.corrida.impulso; j.andando = 0; j.correndo = false; j.vx = j.vz = 0; return; }
    if (j.conserto) { const q = j.conserto; if (e.frente || e.lado || dist(j, q.circuito) > 2.2) { j.conserto = null; this.emitir('aviso', { texto: 'Conserto interrompido.' }); } else if ((q.t += dt) >= AJUSTES.luz.conserto) { j.conserto = null; q.circuito.fio = true; this.mundo.ligar(q.circuito, true); this.emitir('interruptor', { circuito: q.circuito, ligado: true, conserto: true }); this.ruido(10); } }
    let f = e.frente || 0, s = e.lado || 0;
    const m = Math.hypot(f, s);
    if (m > 1) { f /= m; s /= m; }
    j.querCorrer = !!e.correr && m > 0.1;
    // Correr não cansa: `ofego` só deixa a respiração mais alta (e escondido, ofegando, ele escuta melhor).
    const R = AJUSTES.corrida, corre = e.correr && m > 0.1 && !j.agachado && !j.tonto, em = this.mundo.caidaEm(j); j.ofego = Math.max(0, Math.min(1, j.ofego + (corre ? dt / 5 : -dt / 8)));
    if (em && em !== j.escalando && m > 0.1) this.emitir('escala', { estante: em }); j.escalando = em || null;
    const v = (corre ? R.jogador : j.agachado ? 1.4 : 2.7) * this.mente.multVel * (em ? AJUSTES.estante.escalar : 1) * (j.tonto ? 0.7 : j.impulso && corre ? R.embalo : 1) * dt;
    const sen = Math.sin(j.yaw), cos = Math.cos(j.yaw);
    const dx = (-sen * f + cos * s) * v, dz = (-cos * f - sen * s) * v;
    j.vx = dx / dt; j.vz = dz / dt;
    if (this.livre(j.x + dx, j.z)) j.x += dx;
    if (this.livre(j.x, j.z + dz)) j.z += dz;
    this.mundo.encostar(j, 0.34, AJUSTES.objeto.jogador, dt);
    j.correndo = corre; j.andando = m > 0.1 ? v / dt : 0;
    if (m > 0.1 && !j.agachado && (j.tRuido -= dt) <= 0) { j.tRuido = 0.4; this.ruido(corre ? 12 : 4); }
    if (j.lanterna) { j.bateria -= dt / 150; if (j.bateria <= 0) { j.bateria = 0; j.lanterna = false; this.emitir('semBateria'); } }
    else j.bateria = Math.min(1, j.bateria + dt / 40);
  }
  // CHEIRO DE MEDO: cresce escondido (mais rápido em pânico) e só se dissipa fora do armário.
  suar(dt) {
    const j = this.jogador, C = AJUSTES.cheiro;
    if (j.escondido) {
      if (!j.limites) { let a = 0; j.limites = C.estagios.map(s => (a = Math.max(a + 5, s * (1 + (this.rng() * 2 - 1) * C.variacao)))); }
      j.foraT = 0; j.cheiro = Math.min(j.limites[2] * 1.15, j.cheiro + dt * (1 + C.panico * this.mente.panico));
    } else if ((j.foraT += dt) > C.demora) { j.cheiro = Math.max(0, j.cheiro - dt * C.dissipa); if (!j.cheiro) j.limites = null; }
    const e = j.limites ? j.limites.filter(l => j.cheiro >= l).length : 0;
    if (e !== j.estagio) { const subiu = e > j.estagio; j.estagio = e; this.emitir('cheiro', { estagio: e, subiu }); if (subiu) this.arquiteto.medoT = Math.min(this.arquiteto.medoT, 2); }
  }
  enxergaJogador() {
    const s = this.sentinela, j = this.jogador, d = dist(s, j);
    if (s.forro || s.cego > 0 || j.escondido || j.duto || d > (j.lanterna ? 15 : this.iluminado(j) ? 14 : j.agachado ? 3.2 : 6)) return false;
    if (d > 2) {
      let a = Math.atan2(j.x - s.x, j.z - s.z) - s.dir;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > (['perseguir', 'pensar', 'acao'].includes(s.estado) ? 1.7 : 1)) return false;
    }
    return this.ve(s, j);
  }
  // ---- 10 MOTOR: o corpo do Bicudo executa o que os cérebros decidem
  moverSentinela(dt) {
    const s = this.sentinela, j = this.jogador, C = this.cerebro;
    s.vel = 0; s.passoVol = 1; s.recargaGrito = Math.max(0, s.recargaGrito - dt);
    if (s.y > 0 && !s.forro && !this.arquiteto.acao) s.y = Math.max(0, s.y - 8 * dt); // largou a parede ou o teto: cai
    if (s.quebra && this.tempo - s.quebra.ult > 0.2) { s.quebra = null; if (s.anim === 'destruir') s.anim = ''; }
    if (['patrulha', 'procurar', 'investigar', 'plano', 'atordoada'].includes(s.estado)) s.furiaT = s.furia = 0;
    if (s.estado === 'atordoada') {
      s.atordoada -= dt;
      if (s.atordoada <= 0) { this.emitir('reiniciou'); if (s.forro && this.arquiteto.acao) { s.estado = 'acao'; return; } const p = s.retomar || C.O.ultimaPos; p ? this.investigar(p) : this.procurar(4); }
      return;
    }
    const ve = this.enxergaJogador(); C.observar(dt, ve);
    if (ve) this.diretor.avisar('bicudo', j);
    this.arquiteto.sentir(dt);
    // Não ataca cego, do forro, nem quem está na luz (a não ser que tenha decidido queimar para isso).
    if (this.podePegar(j)) return this.pegar();
    if (this.alarme && !['perseguir', 'abrir', 'acao', 'pensar', 'cego', 'queimar'].includes(s.estado) && (this.tAlarme -= dt) <= 0) { this.tAlarme = 5; if (s.estado === 'plano') this.fimPlano(true); this.diretor.avisar('alarme', j); this.investigar(j); }
    if (this.arquiteto.tick(dt, ve)) return;
    if (s.gritando > 0) { s.gritando -= dt; if (ve) this.virar(j, dt); return; }
    if (s.batendo > 0) return this.bater(dt, ve);
    if (ve && !['perseguir', 'abrir'].includes(s.estado) && !(s.estado === 'plano' && deContato(C.tatica))) {
      const bote = s.estado === 'plano' && ['emboscar', 'esperar', 'enganar'].includes(C.tatica);
      C.aoVer(); return this.decidir(bote);
    }
    // 7 ESQUIVA: encarado com o terminal pronto, ele pula de lado e troca de PID.
    if (ve && C.querEsquivar(dt)) {
      const d = dist(s, j) || 1, l = this.rng() < 0.5 ? 1 : -1, x = s.x - (j.z - s.z) / d * l * 0.9, z = s.z + (j.x - s.x) / d * l * 0.9;
      if (this.livre(x, z, 0.5)) { s.x = x; s.z = z; }
      s.pid = this.novoPid(); this.emitir('esquivou');
    }
    if (s.estado === 'plano') return this.executarPlano(dt, ve);
    if ((((s.estado === 'patrulha' || s.estado === 'procurar') && !ve) || (s.estado === 'perseguir' && ve)) && C.pensar(dt) && !(s.estado === 'perseguir' && C.tatica === 'perseguir')) {
      this.aplicar(false); if (s.estado === 'plano') return;
    }
    const n = this.pegos(), m = C.multVel;
    switch (s.estado) {
      case 'patrulha':
        if (s.espera > 0) { s.espera -= dt; s.dir += Math.sin(this.tempo * 2) * dt; return; }
        if (!s.alvo) s.alvo = this.pontoLivreEm(this.diretor.salaPatrulha()) || this.sortear(this.celulasAlcancaveis());
        if (this.andar(dt, s.alvo, (2.1 + n * 0.1) * m) !== 'indo') { s.alvo = null; s.espera = 0.6 + this.rng() * 1.6; }
        return;
      case 'investigar':
        this.vendo(dt); { const r = this.andar(dt, s.alvo, 2.7 * m); if (r === 'indo') return; if (r !== 'chegou' && dist(s, s.alvo) > 3 && !this.arquiteto.pensarT) { this.arquiteto.comecarPensar(this.mundo.naLuz(s.alvo) ? 'luz' : 'semrota', s.alvo); return; }
          this.procurar(6); if (C.barulho) { C.barulho = false; C.aoIscaFalsa(); } }
        return;
      case 'procurar': {
        s.procura -= dt; this.vendo(dt);
        if (s.conferir) { // encosta no armário e escuta a respiração
          if (this.andar(dt, s.conferir.entrada, 2 * m) !== 'indo') { this.virar(s.conferir, dt); if ((s.escuta = (s.escuta || 0) + dt) > 2.2) { const e = s.conferir; s.conferir = null; s.escuta = 0; if (!this.escutar(e, 0.12) && ++s.conferiu < AJUSTES.busca.armarios && s.pista) s.conferir = this.armarioSuspeito(); this.olhouEmVolta(); } }
          return;
        }
        if (s.olhando > 0) { s.olhando -= dt; if (s.alvo) this.virar(s.alvo, dt * 0.5); return; } // já vira para onde vai em seguida
        if (!s.alvo) s.alvo = this.proximoPonto();
        if (s.procura <= 0 || !s.alvo) { if (!this.arquiteto.fecharBusca()) this.seguirAdiante(); return; }
        if (this.andar(dt, s.alvo, 2.2 * m) !== 'indo') { this.olhouEmVolta(); const { c, l } = celula(s.alvo.x, s.alvo.z); s.vistas.add(l * LARG + c); s.alvo = this.proximoPonto(); s.olhando = 0.5 + this.rng() * 0.6; }
        return;
      }
      case 'perseguir': {
        s.cacando += dt;
        s.furiaT += dt * (this.absoluto ? 1.5 : 1); const F = AJUSTES.furia, nivel = F.filter(f => s.furiaT >= f[0]).length; if (nivel > s.furia) this.emitir('furia', { nivel }); s.furia = nivel;
        const vel = (s.cacando < 2 ? 2.7 : AJUSTES.corrida.dog + n * AJUSTES.corrida.porFragmento + (F[nivel - 1]?.[1] || 0)) * m;
        if (ve) { s.semVer = 0; s.prevista = false; this.andar(dt, { x: j.x, z: j.z }, vel, true); return; }
        s.semVer += dt;
        const u = C.O.ultimaPos || s;
        if (j.duto && s.semVer < 0.6 && dist(s, j) < 9 && this.arquiteto.perseguirNoDuto(j.duto)) return; // VIU entrar no duto
        if (j.escondido && s.semVer < 0.6 && dist(s, j) < 7) { s.estado = 'abrir'; s.armario = j.escondido; return; } // VIU entrar
        if (!s.prevista) { // não sabe onde está: última posição + para onde corria
          s.prevista = true; const v = C.O.ultimaVel, p = { x: u.x + v.x * 1.2, z: u.z + v.z * 1.2 }, q = celula(p.x, p.z);
          s.alvo = C.corte(vel) || (this.bloqueia(q.c, q.l) ? { ...u } : p); // corta o caminho, se der para chegar antes
        }
        const r = this.andar(dt, s.alvo, vel), fim = r !== 'indo';
        if (fim && r !== 'chegou' && s.semVer > 0.5 && dist(s, s.alvo) > 3 && !this.arquiteto.pensarT) { this.arquiteto.comecarPensar(this.mundo.naLuz(s.alvo) ? 'luz' : 'semrota', s.alvo); return; }
        if (s.semVer > 6 || (fim && s.semVer > 1)) { this.emitir('perdeu'); this.procurar(5 + this.mente.nivel); C.aoPerder(); this.decidir(false); }
        return;
      }
      case 'abrir':
        if (this.andar(dt, s.armario.entrada, 3.5 * m) !== 'indo') { s.batendo = s.durArrancar = s.pressa || 2.4; s.pressa = 0; this.emitir('batendo'); }
    }
  }
  pegar() {
    if (this.hospede) { const D = this.jogador.duto; if (D) D.pego = null; if (this.tempo - (this.pediuT ?? -9) > 0.5) { this.pediuT = this.tempo; this.coop.pedir({ t: 'pego' }); } return; } // quem decide é quem criou a sala
    if (this.coop && (this.coop.caidos.has(this.jogador.id) || this.jogador.imune > this.tempo)) return;
    if (this.sentinela.anim === 'arrancar') Object.assign(this.sentinela, { anim: '', braco: null }); this.cerebro.aoPegar(); if (this.coop) return this.coop.derrubar(this.jogador); this.estado = 'morto'; this.emitir('morte');
  }
  virar(p, dt) { const s = this.sentinela, g = Math.atan2(p.x - s.x, p.z - s.z) - s.dir; s.dir += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, dt * 7); }
  procurar(seg) {
    const s = this.sentinela, C = this.cerebro; Object.assign(s, { estado: 'procurar', procura: seg, alvo: null, escuta: 0, olhando: 0, conferiu: 0, centro: null });
    const antes = s.pista; const u = C.O.ultimaPos; if (u && C.O.semVer < 12 && !(s.pista && this.tempo - s.pista.t < C.O.semVer)) s.pista = { x: u.x, z: u.z, t: this.tempo - C.O.semVer };
    if (s.pista && this.tempo - s.pista.t > 40) s.pista = null; if (s.pista) s.procura = Math.max(seg, AJUSTES.busca.minimo);
    if (!s.pista || s.pista !== antes) s.vistas = new Set(); this.olhouEmVolta(); s.conferir = this.armarioSuspeito();
  }
  // Quanto mais medo ela sente, mais alto respira. Prender o ar salva.
  escutar(e, base) {
    const s = this.sentinela, m = this.mente; this.cerebro.conferidos.set(e, this.tempo);
    if (this.jogador.escondido !== e || (this.tempo - this.jogador.falouT > AJUSTES.microfone.lembra && this.rng() >= base + 0.07 * m.nivel * !m.prende + 0.45 * m.respiracao)) { this.cerebro.crenca.conferiu(e, false); return false; } // quem falou ali dentro é achado
    if (s.estado === 'plano') this.fimPlano(false);
    s.estado = 'abrir'; s.armario = e; return true;
  }
  bater(dt, ve) {
    const s = this.sentinela, j = this.jogador; s.batendo -= dt;
    if (s.estado !== 'abrir') return; // tática de atormentar: bate só para assustar
    this.virar(s.armario, dt); if (!ve) this.arrancarPorta(s.armario, Math.min(1, 1 - s.batendo / s.durArrancar)); else { s.braco = null; s.anim = ''; }
    if (ve) { s.batendo = 0; s.estado = 'perseguir'; s.cacando = 2; s.semVer = 0; return; }
    if (s.batendo > 0) return; s.braco = null; s.anim = '';
    if (j.escondido === s.armario) { this.cerebro.aoAchar(s.armario); this.pegar(); } else this.procurar(5);
    if (!s.armario.quebrado) this.quebrarArmario(s.armario); // vazio ou não, ninguém usa mais
  }
  decidir(bote) { this.cerebro.pensar(0, true); this.aplicar(bote); }
  aplicar(bote) {
    const s = this.sentinela, C = this.cerebro;
    if (C.tatica !== 'perseguir' && C.tatica !== 'rondar') {
      if (C.plano.length) { Object.assign(s, { estado: 'plano', caminho: [], alvo: null, replanejar: 0, cacando: 0, conferir: null, forcando: 0 }); return; }
      C.tatica = deContato(C.tatica) ? 'perseguir' : 'rondar'; // não deu para montar o plano
    }
    s.oculto = false;
    if (C.tatica === 'perseguir') { if (bote || s.estado !== 'perseguir') this.avistou(bote); }
    else if (s.estado === 'plano') { s.estado = 'patrulha'; s.alvo = null; }
  }
  // Vê: grita e persegue andando, depois dispara. Do bote (emboscada) já sai correndo, calado.
  avistou(bote) {
    const s = this.sentinela, C = this.cerebro, sala = this.salaDe(this.jogador);
    Object.assign(s, { estado: 'perseguir', cacando: bote || C.medoArma >= 2 ? 2 : 0, semVer: 0, prevista: false, forcando: 0, conferir: null, oculto: false, replanejar: 0 });
    C.barulho = false; C.falsos = Math.max(0, C.falsos - 1); if (sala) C.calor[sala] = Math.min(6, (C.calor[sala] || 0) + 1);
    if (!bote && !s.recargaGrito) { s.gritando = 1.5; s.recargaGrito = 25; }
    this.emitir('avistou', { grito: s.gritando > 0, bote: !!bote });
  }
  fimPlano(abortou) {
    const s = this.sentinela, C = this.cerebro; C.encerrar(abortou ? -0.1 : 0); C.plano = []; if (C.tatica !== 'rondar') C.anterior = C.tatica; C.tatica = 'rondar'; C.taticaT = 0;
    Object.assign(s, { oculto: false, estado: 'procurar', procura: 3, alvo: null, conferir: null, forcando: 0 });
  }
  executarPlano(dt, ve) {
    const s = this.sentinela, j = this.jogador, C = this.cerebro, p = C.passo;
    if (C.supervisionar(dt)) return this.fimPlano(!!p);
    C.passoT += dt; const m = C.multVel, fim = () => { if (C.passoT >= p.seg) C.proximo(); };
    // Espreitando ou intimidando e o jogador chegou perto demais (ou caiu): ataca.
    if (ve && deContato(C.tatica) && C.tatica !== 'recuar' && (C.O.dist < 2.6 || C.O.vulneravel)) { C.encerrar(0); C.plano = []; C.tatica = 'perseguir'; C.taticaT = 0; return this.avistou(true); }
    switch (p.tipo) {
      case 'ir': case 'irSilencioso': case 'irRapido': {
        const v = p.tipo === 'irRapido' ? 3.4 : p.tipo === 'irSilencioso' ? 1.3 : 1.9;
        s.passoVol = p.tipo === 'irSilencioso' ? 0.25 : C.tatica === 'enganar' && C.passoI === 0 ? 1.5 : 1; // indo embora BEM alto
        if (this.andar(dt, p.onde, v * m) !== 'indo' || C.passoT > 40) C.proximo();
        return;
      }
      case 'parar': if (C.tatica === 'recuar') C.vigor = Math.min(1, C.vigor + dt * 0.02); return fim();
      case 'encarar': this.virar(p.onde, dt); return fim();
      case 'escutar': this.virar(p.onde, dt); if (C.passoT >= p.seg && !this.escutar(p.onde, C.tatica === 'vasculhar' ? 0.2 : 0.45)) C.proximo(); return;
      case 'gritar': C.proximo(); s.gritando = 1.5; this.emitir('grito'); return;
      case 'bater': C.proximo(); s.batendo = 1.6; this.emitir('batendo'); return;
      case 'apagar': C.proximo(); this.arquiteto.apagarPerto(p.onde || s); return; // apagar é ação física, com tempo
      case 'esconder': C.proximo(); s.oculto = true; return;
      case 'mostrar': C.proximo(); s.oculto = false; return;
      case 'avancar': this.andar(dt, p.onde, 0.9); return fim();
      case 'seguir': { // de longe, sem atacar
        s.passoVol = 0.35; const u = ve ? j : C.O.ultimaPos;
        if (ve && dist(s, j) <= p.longe + 1.5) this.virar(j, dt); else if (u) this.andar(dt, { x: u.x, z: u.z }, 1.5 * m);
        if (C.O.semVer > 6) return C.proximo();
        return fim();
      }
    }
  }
  // Anda até o alvo pela grade; arromba porta destrancada que estiver fechada. Devolve 'indo', 'chegou' ou 'semrota'.
  andar(dt, alvo, vel, direto = false) {
    const s = this.sentinela; if (!alvo) return 'semrota'; if (s.soco && this.esmurrar(dt)) return 'indo'; if (s.quebra && this.quebrarEstante(dt)) return 'indo'; if (!direto) alvo = this.afastar(alvo);
    s.replanejar -= dt;
    const reto = direto && dist(s, alvo) < T * 1.3 && this.ve(s, alvo) && this.reta(s, alvo);
    if (s.reto && !reto) s.replanejar = 0; s.reto = reto; // saiu da linha reta: a rota antiga não vale mais
    if (s.replanejar <= 0 || !s.rumo || dist(s.rumo, alvo) > 0.6) {
      s.replanejar = direto ? 0.25 : 1; s.rumo = { x: alvo.x, z: alvo.z };
      const r = this.rota(s, alvo, !s.invade && s.estado !== 'queimar', this.cerebro.O.ve && s.passoVol < 0.5); s.semRota = !r; s.caminho = r || []; if (!r) s.forcando = 0;
    }
    if (s.semRota && !reto) { s.vel = 0; return 'semrota'; }
    const prox = s.caminho[0];
    if (prox && !reto) {
      const p = this.portaEm(prox.c, prox.l);
      if (p && !p.aberta) {
        if (!s.forcando) this.emitir('forcando', { porta: p });
        this.virar(p, dt); s.forcando += dt; s.portaForcada = p;
        // Queimando, arrebenta a porta de uma vez.
        if (s.forcando > (s.estado === 'queimar' ? 0.8 : 3.5)) { p.aberta = true; s.forcou.add(p); s.forcando = 0; this.emitir('arrombou', { porta: p }); }
        return 'indo';
      }
    }
    s.forcando = 0;
    const q = reto || !prox ? alvo : this.afastar(centro(prox.c, prox.l)), dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz), passo = Math.min(d, vel * dt);
    // REGRA 1: nenhum passo entra na luz, a não ser fugindo dela ou decidido a queimar.
    if (!s.invade && s.estado !== 'queimar' && d > 0.01 && this.mundo.naLuz({ x: s.x + dx / d * passo, z: s.z + dz / d * passo })) { s.vel = 0; this.virar(q, dt); return 'luz'; }
    const K = d > 0.01 && this.mundo.estanteNaFrente(s, dx / d, dz / d); if (K) { s.quebra = { e: K, t: 0, bate: 0, ult: this.tempo }; s.vel = 0; return 'indo'; }
    const o = d > 0.01 && s.estado !== 'queimar' && this.mundo.noCaminho(s, dx / d, dz / d, d + 0.8);
    if (o) { s.soco = { o, t: 0, dur: AJUSTES.murro.tempo[+(vel > 3.1)], deu: false, ux: dx / d, uz: dz / d, rumo: { x: q.x, z: q.z }, ult: this.tempo }; s.vel = 0; this.emitir('armouMurro'); return 'indo'; }
    if (d > 0.01) { s.x += dx / d * passo; s.z += dz / d * passo; s.vel = vel; this.virar(q, dt); }
    if (d > passo + 0.05) return 'indo';
    if (prox && !reto) { s.caminho.shift(); return s.caminho.length || dist(s, alvo) > 0.3 ? 'indo' : 'chegou'; }
    return 'chegou';
  }
}
