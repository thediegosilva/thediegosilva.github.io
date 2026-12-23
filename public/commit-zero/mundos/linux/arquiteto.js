// O ARQUITETO: a camada do perseguidor que respeita a luz, pensa antes de agir e mexe no cenário.
//  sentir()    percepção do corpo: dano de luz (REGRA 1), lanterna nos olhos (REGRA 2)
//  farejarMedo() cheiro de medo do jogador: precisa parar e farejar antes de saber de qualquer coisa
//  tick()      máquina de estados: queimar > cego > pensar > acao > (cérebros de cerebro.js)
//  decidir()   Utility AI: dá nota a cada opção e tenta da melhor para a pior
//  executar()  árvore de ação: sequência de passos físicos, cada um com tempo, som e consequência
// REGRAS DE OURO: x e z só mudam andando (nunca há salto de posição); parede só depois de quebrada; toda ação tem duração.
import { T, LARG, VAOS, SALAS } from './salas.js?v=104';
import { deContato } from './cerebro.js?v=104';
import { PAREDES } from './mundo.js?v=104';
import { paredeDe } from './estrategista.js?v=104';
import { AJUSTES as K } from './ajustes.js?v=104';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), meio = (c, l) => ({ x: (c + 0.5) * T, z: (l + 0.5) * T }), chave = p => Math.floor(p.z / T) * LARG + Math.floor(p.x / T);

export class Arquiteto {
  constructor(jogo) { this.jogo = jogo; this.novaVida(); this.tetoT = this.paredeT = -999; }
  novaVida() {
    Object.assign(this, { acao: null, pensa: null, opcoes: [], ultima: '', pensarT: 0, olhosT: 0, resisteT: 0, bracoT: 6, faroT: 0, armarioT: 20, gritoT: 0, luzT: 15, medoT: 0, narizT: 0, dutoT: 30, atalhoT: 0, escalaT: 20 });
    Object.assign(this.jogo.sentinela, { y: 0, forro: false, duto: null, invade: false, cego: 0, queima: 0, anim: '', braco: null, foco: null }); this.jogo.jogador.agarrado = null; this.jogo.jogador.conserto = null;
  }
  get C() { return this.jogo.cerebro; }
  sortear(a, b) { return a + this.jogo.rng() * (b - a); }

  // ---- PERCEPÇÃO DO CORPO
  sentir(dt) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, C = this.C;
    for (const k of ['pensarT', 'resisteT', 'bracoT', 'faroT', 'armarioT', 'gritoT', 'luzT', 'medoT', 'dutoT', 'atalhoT', 'escalaT']) this[k] = Math.max(0, this[k] - dt);
    // REGRA 1: luz de sala queima sempre, mesmo quando ele escolhe entrar.
    if (s.y < 1 && !s.forro && g.mundo.naLuz(s)) {
      C.vigor = Math.max(0.03, C.vigor - K.luz.dano * dt); s.queima = Math.min(1, s.queima + dt * 1.6); C.soma('raiva', 0.14 * dt); C.soma('medo', (s.invade ? 0.05 : 0.2) * dt);
      if (!this.gritoT) { this.gritoT = 3.5; g.emitir('queimou'); if (!C.feridas.some(f => dist(f, s) < 3)) C.feridas.push({ x: s.x, z: s.z }); g.diretor.perfil.fuga('luz', g); }
      if (!s.invade && s.estado !== 'queimar') { this.largar(); Object.assign(s, { estado: 'queimar', caminho: [], replanejar: 0, forcando: 0, gritando: 0, batendo: 0, alvo: null, oculto: false, cego: 0 }); C.plano = []; C.tatica = 'rondar'; }
    } else s.queima = Math.max(0, s.queima - dt * 0.25);
    const alto = s.y > 1 && !s.forro && this.acao?.nome === 'ir pelo teto'; if (alto && s.anim === 'rastejar' && g.mundo.naLuz(s)) return this.despencar('luz');
    // REGRA 2: lanterna nos olhos ofusca e nunca tira vigor.
    const d = dist(s, j), L = K.lanterna; let nosOlhos = false;
    if (j.lanterna && !j.escondido && !j.duto && !s.forro && (s.y < 1 || alto) && d < L.alcance && !['queimar', 'atordoada'].includes(s.estado) && g.ve(j, s)) {
      const h = (alto ? s.y - 0.1 : 2.1) - (j.agachado ? 0.95 : 1.62), n = Math.hypot(d, h), cp = Math.cos(j.pitch), mira = (-Math.sin(j.yaw) * cp * (s.x - j.x) + Math.sin(j.pitch) * h - Math.cos(j.yaw) * cp * (s.z - j.z)) / n;
      nosOlhos = mira > Math.cos(L.angulo * Math.PI / 180) && (alto || (Math.sin(s.dir) * (j.x - s.x) + Math.cos(s.dir) * (j.z - s.z)) / (d || 1) > 0.4);
    }
    this.olhosT = nosOlhos ? this.olhosT + dt : Math.max(0, this.olhosT - dt * 2);
    if (alto && this.olhosT > L.tempo * 0.7) { this.olhosT = 0; return this.despencar('lanterna'); }
    // Quem abusa da lanterna o ensina a proteger os olhos.
    if (this.olhosT > L.tempo * (1 + Math.min(0.6, 0.12 * (g.diretor.perfil.fugas.lanterna || 0))) && !this.resisteT && !s.cego && !s.invade) {
      this.resisteT = L.resiste; this.olhosT = 0; this.largar(); C.plano = []; C.tatica = 'rondar'; C.soma('raiva', 0.12);
      Object.assign(s, { cego: L.cego, estado: 'cego', caminho: [], forcando: 0, gritando: 0, batendo: 0, oculto: false }); g.emitir('ofuscado'); g.diretor.perfil.fuga('lanterna', g);
    }
  }

  // ---- MÁQUINA DE ESTADOS. Devolve true quando o corpo é dela neste quadro.
  tick(dt, ve) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, C = this.C; s.foco = null;
    if (s.estado === 'queimar') return this.fugirDaLuz(dt);
    if (s.estado === 'cego') { s.anim = 'cego'; if ((s.cego -= dt) <= 0) { s.cego = 0; s.anim = ''; const u = C.O.ultimaPos; C.O.semVer = Math.max(C.O.semVer, 3); u ? g.investigar(u) : g.procurar(4); } return true; }
    if (s.estado === 'pensar') return this.pensar(dt, ve);
    if (s.estado === 'acao') return this.executar(dt, ve);
    s.anim = '';
    if (s.gritando > 0 || s.batendo > 0) return false;
    // Viu o jogador dentro da luz: para, encara e pensa.
    if (ve && !this.pensarT && g.mundo.naLuz(j) && dist(s, j) < K.pensar.distancia) return this.comecarPensar('luz', j);
    if (s.estado === 'abrir' && g.mundo.margem.has(chave(s.armario.entrada))) return this.comecarPensar('luz', s.armario.entrada);
    if (s.estado === 'perseguir' && ve && !this.bracoT && dist(s, j) > 1.9 && dist(s, j) < K.braco.jogador && !g.mundo.naLuz(j) && !g.mundo.barrado(s, j) && this.comecar('agarrar', this.agarrar())) return true;
    if (!ve && this.farejarMedo(dt)) return true;
    if (!ve && g.estrategista.tick(dt)) return true;
    // Longe do barulho: se um duto encurta muito, vai por ele. Sem nada para fazer, às vezes passeia por um.
    if (!ve && s.estado === 'investigar' && s.alvo && !this.atalhoT) { this.atalhoT = 5; const v = dist(s, s.alvo) > 14 && this.atalho(s.alvo, K.duto.ganho); if (v && this.comecar('cortar pelo duto', this.duto(v.d, v.de, true), s.alvo)) return true; }
    if (!ve && s.estado === 'patrulha' && !this.dutoT) { this.dutoT = this.sortear(...K.duto.ronda); const v = this.dutoPerto(); if (v && this.comecar('rondar pelo duto', this.duto(v.d, v.de, false))) return true; }
    if (!ve && (s.estado === 'procurar' || s.estado === 'patrulha')) {
      const t = !this.faroT && this.trilha(); if (t && this.comecar('farejar', this.farejar(t))) return true;
      // Raiva da luz: frustrado, vai atrás de sala acesa por perto para acabar com ela.
      if (C.E.frustracao + C.E.raiva > 0.35 && !this.luzT && !g.diretor.recuando) { const l = g.mundo.acesas.filter(l => dist(l, s) < 26).sort((a, b) => dist(a, s) - dist(b, s))[0]; this.luzT = 25; if (l) { const f = { lampada: l, circuito: g.mundo.circuito(l.sala) }, como = C.E.raiva > 0.55 ? 'lampada' : C.E.raiva > 0.25 ? 'fio' : 'desligar'; for (const c of [como, 'lampada', 'desligar']) if (this.comecar({ lampada: 'quebrar a lâmpada', fio: 'arrancar o fio', desligar: 'apagar a luz' }[c], this.fonte(c, f))) return true; } }
      const e = !this.armarioT && this.armarioUsado(); if (e && !(g.focado() && dist(e, s.pista) > 6) && this.comecar('destruir armário', this.destruirArmario(e))) return true;
    }
    return false;
  }
  largar() { // interrompe a ação: o que já foi quebrado fica quebrado
    const s = this.jogo.sentinela; this.acao = this.pensa = null; Object.assign(s, { anim: '', braco: null, invade: false, oculto: false }); if (!s.forro && s.y < 1) s.y = 0;
    if (this.jogo.jogador.agarrado) this.soltar();
  }
  fugirDaLuz(dt) {
    const g = this.jogo, s = g.sentinela, C = this.C; s.anim = 'dor';
    if (!s.alvo) { const q = g.busca(s).filter(q => !g.mundo.margem.has(q.l * LARG + q.c)).slice(0, 5); if (!q.length) return true; const p = g.sortear(q.slice(0, 2)); s.alvo = meio(p.c, p.l); }
    if (g.andar(dt, s.alvo, K.luz.fuga) !== 'indo') { s.anim = ''; s.alvo = null; const u = C.O.ultimaPos; if (g.mundo.naLuz(s)) return true; if (u && C.O.semVer < 12) this.comecarPensar('luz', u); else g.procurar(4); }
    return true;
  }

  // ---- PENSAR: de 1 a 3 segundos visíveis, parado, encarando
  comecarPensar(motivo, onde) {
    const s = this.jogo.sentinela, C = this.C; this.largar(); C.plano = []; if (C.tatica !== 'rondar') { C.encerrar(0); C.anterior = C.tatica; C.tatica = 'rondar'; C.taticaT = 0; }
    this.pensa = { motivo, onde: { x: onde.x, z: onde.z }, t: 0, dur: this.sortear(K.pensar.min, K.pensar.max) * (1 - 0.25 * C.E.raiva) };
    this.pensa.dur = Math.max(1, this.pensa.dur); Object.assign(s, { estado: 'pensar', caminho: [], conferir: null, forcando: 0 }); this.jogo.emitir('pensando', { motivo }); return true;
  }
  pensar(dt, ve) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, p = this.pensa; p.t += dt; s.anim = 'pensar';
    if (ve) p.onde = { x: j.x, z: j.z }; g.virar(p.onde, dt); s.foco = p.onde;
    if (p.motivo === 'luz') this.C.soma('raiva', 0.03 * dt);
    if (p.motivo === 'luz' && ve && p.t > 0.8 && !g.mundo.naLuz(j)) { this.fimDePensar(); g.avistou(true); return true; } // saiu da luz: ataca
    if (p.t < p.dur) return true;
    this.fimDePensar(); this.decidir(p.motivo, p.onde); return true;
  }
  fimDePensar() { this.pensa = null; this.pensarT = K.pensar.intervalo; this.jogo.sentinela.anim = ''; }

  // ---- UTILITY AI: valor da opção menos o custo dela, com a emoção pesando
  decidir(motivo, onde) {
    const g = this.jogo, s = g.sentinela, C = this.C, { raiva, frustracao: fr, medo } = C.E, calma = g.diretor.recuando ? 1 : 0, claro = motivo === 'luz', d = dist(s, onde);
    const fonte = claro && g.mundo.fonteDe(onde), custo = Math.min(1, Math.max(0, d - 1) / K.invadir.velocidade * K.luz.dano * 1.6), O = [];
    const op = (nome, nota, montar) => O.push({ nome, nota: nota - (nome === this.ultima ? 0.5 : 0) + this.sortear(-0.5, 0.5), montar });
    if (fonte) {
      op('apagar a luz', 1.25 + fr * 0.6 - calma * 0.7, () => this.fonte('desligar', fonte));
      op('arrancar o fio', 0.6 + raiva * 1.1 + fr * 0.4 - calma, () => this.fonte('fio', fonte));
      op('quebrar a lâmpada', 0.2 + raiva * 1.8 - calma, () => this.fonte('lampada', fonte));
      op('contornar', 0.7 + C.P.astucia * 0.3, () => this.contornar(onde));
      if (raiva >= K.invadir.raiva && C.vigor >= K.invadir.vigor && !calma) op('invadir a luz', 0.3 + raiva * 1.6 - custo * 1.5 - medo * 1.2, () => this.invadir());
    }
    op('ir pelo duto', (claro ? 0.75 : 1.5) + C.P.astucia * 0.3 - calma * 0.5, () => { const v = this.atalho(onde, claro ? 3 : 0); return v && this.duto(v.d, v.de, true); });
    if (claro && !this.bracoT && !g.jogador.escondido && !g.jogador.duto) op('esticar o braço', 1.1 + raiva * 0.6 - calma, () => { const ida = this.beirada(onde, K.braco.jogador); return ida && [...ida, ...this.agarrar()]; });
    op('esperar no escuro', (claro ? 0.4 : 0.2) + C.P.paciencia * 0.45 + medo * 0.6 + calma * 0.6 - raiva * 0.5, () => this.esperar(onde));
    op('quebrar a parede', (claro ? 0.6 : 1.4) + raiva * 0.7 - calma, () => this.parede(onde));
    op('cavar o teto', (claro ? 0.45 : 1.2) + fr * 0.6 + raiva * 0.3 - calma, () => this.teto(onde));
    op('bloquear a saída', 0.45 + C.P.astucia * 0.4, () => this.empurrar(onde));
    op('recuar', medo * 1.4 + (C.vigor < 0.4 ? 1.4 : 0) + calma * 0.7, () => 'recuar');
    this.opcoes = O.sort((a, b) => b.nota - a.nota);
    for (const o of O) {
      const passos = o.montar(); if (!passos) continue;
      if (passos === 'recuar') { this.ultima = o.nome; C.trocar('recuar'); g.aplicar(false); if (s.estado === 'pensar') g.procurar(4); return; }
      if (this.comecar(o.nome, passos, onde)) return;
    }
    g.procurar(5);
  }

  // ---- EXECUTOR: passo { ir, vel } anda; passo { anim, dur, tique, fim } age. tique devolve true para terminar antes.
  comecar(nome, passos, onde = null) {
    if (!passos?.length) return false; const s = this.jogo.sentinela, C = this.C; if (s.estado === 'plano') { C.encerrar(0); } C.plano = []; if (C.tatica !== 'rondar') { C.anterior = C.tatica; C.tatica = 'rondar'; }
    this.acao = { nome, passos, i: 0, t: 0, onde }; this.ultima = nome; Object.assign(s, { estado: 'acao', caminho: [], replanejar: 0, conferir: null, forcando: 0, braco: null }); this.jogo.emitir('decidiu', { nome }); return true;
  }
  executar(dt, ve) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, A = this.acao, p = A.passos[A.i];
    if (!p) return this.concluir(ve);
    const novo = A.t === 0; A.t += dt; s.anim = p.anim || ''; s.fase = p.dur ? Math.min(1, A.t / p.dur) : 0;
    if (p.vol) s.passoVol = p.vol; if (novo) p.comeco?.();
    // Andando até o lugar e o jogador saiu da luz na cara dele: larga o plano e ataca.
    if (p.ir && ve && !g.mundo.naLuz(j) && dist(s, j) < 8) { this.largar(); g.avistou(true); return true; }
    const proximo = () => { if (this.acao !== A) return; p.fim?.(); if (this.acao === A) { A.i++; A.t = 0; s.braco = null; } };
    if (p.ir) { const r = g.andar(dt, p.ir, p.vel || 2.4); if (r === 'indo' && A.t < 25) return true; if (dist(s, p.ir) > (p.perto || 1.3)) { this.largar(); g.procurar(4); return true; } proximo(); return true; }
    if (p.reto) { const x = p.reto.x - s.x, z = p.reto.z - s.z, e = Math.hypot(x, z), w = Math.min(e, 1.8 * dt); if (e < 0.06 || g.mundo.naLuz({ x: s.x + x / e * w, z: s.z + z / e * w })) { proximo(); return true; } s.x += x / e * w; s.z += z / e * w; s.vel = 1.8; g.virar(p.reto, dt); }
    if (p.olha) { const q = typeof p.olha === 'function' ? p.olha() : p.olha; g.virar(q, dt); s.foco = q; }
    if (p.ruido && (A.som = (A.som || 0) - dt) <= 0) { A.som = p.cada || 0.7; g.emitir(p.ruido, { x: s.x, y: s.y, z: s.z, passo: p }); }
    if (p.tique?.(dt, A.t, ve) || A.t >= p.dur) proximo();
    return true;
  }
  concluir(ve) {
    const g = this.jogo, A = this.acao, u = A.onde || this.C.O.ultimaPos; this.largar(); if (g.estrategista.ativo) { if (!ve && g.estrategista.seguir()) return true; g.estrategista.ativo = false; if (!ve) { const p = this.C.crenca.concluir().pos; p ? g.investigar(p) : g.procurar(5); return true; } }
    if (ve && !g.mundo.naLuz(g.jogador)) g.avistou(true); else if (u) g.investigar(u); else g.procurar(5); return true;
  }

  // ---- AÇÕES
  // A beirada da luz: da célula escura mais perto, avança reto até onde ainda é escuro. Serve se dali o braço alcança.
  beirada(alvo, alcance) {
    const g = this.jogo, s = g.sentinela;
    for (const c of g.celulasAlcancaveis().filter(p => dist(p, alvo) < alcance + 3.6 && g.ve(p, alvo)).sort((a, b) => dist(a, s) - dist(b, s))) {
      const d = dist(c, alvo), n = Math.floor(d / 0.2); let p = { x: c.x, z: c.z };
      for (let i = 1; i < n && dist(p, alvo) > Math.min(alcance * 0.8, 2.4); i++) { const q = { x: c.x + (alvo.x - c.x) * i / n, z: c.z + (alvo.z - c.z) * i / n }; if (!g.livre(q.x, q.z, 0.5) || g.mundo.naLuz(q)) break; p = q; }
      if (dist(p, alvo) <= alcance) return [{ ir: { x: c.x, z: c.z }, vel: 2.6 }, { reto: p, anim: '', dur: 4 }];
    }
    return null;
  }
  apagarPerto(p) { const f = this.jogo.mundo.fonteDe(p); return !!f && this.comecar('apagar a luz', this.fonte('desligar', f)); }
  fonte(como, { lampada, circuito }) {
    const g = this.jogo, alvo = como === 'lampada' ? { x: lampada.x, y: lampada.altura - 0.15, z: lampada.z } : { x: circuito.x, y: circuito.y, z: circuito.z }, ida = this.beirada(alvo, K.braco.objeto); if (!ida) return null;
    return [...ida, { anim: 'puxar', dur: K.fonte[como], olha: alvo, ruido: como === 'desligar' ? 'estica' : 'eletrico', cada: 0.6,
      tique: (dt, t) => { g.sentinela.braco = { alvo, k: Math.min(1, t / 0.7), treme: como !== 'desligar' }; this.C.vigor = Math.max(0.03, this.C.vigor - K.luz.danoBraco * dt); g.sentinela.queima = Math.min(0.5, g.sentinela.queima + dt * 0.4); return !circuito.ligado; },
      fim: () => { if (!circuito.ligado) return; if (como === 'desligar') { g.mundo.ligar(circuito, false); g.emitir('apagao', { circuito }); } else if (como === 'fio') g.mundo.arrancarFio(circuito); else g.mundo.quebrarLampada(lampada); this.C.E.frustracao *= 0.6; } }];
  }
  esperar(onde) {
    const g = this.jogo, s = g.sentinela, cs = g.celulasAlcancaveis().filter(p => dist(p, onde) > 4.5 && dist(p, onde) < 10 && g.ve(p, onde)), p = g.sortear(cs); if (!p) return null;
    return [{ ir: p, vel: 1.6 }, { anim: 'espreita', dur: this.sortear(K.esperar.min, K.esperar.max), olha: () => (this.C.O.semVer < 1 ? g.jogador : onde), comeco: () => { s.oculto = true; }, fim: () => { s.oculto = false; },
      tique: (dt, t, ve) => { if (ve && !g.mundo.naLuz(g.jogador)) { this.largar(); g.avistou(true); return true; } this.C.soma('frustracao', 0.02 * dt); return false; } }];
  }
  contornar(onde) {
    const g = this.jogo, s = g.sentinela, d = dist(s, onde) || 1, ux = (s.x - onde.x) / d, uz = (s.z - onde.z) / d;
    const p = g.celulasAlcancaveis().filter(q => dist(q, onde) < 9).map(q => ({ q, n: ((q.x - onde.x) * ux + (q.z - onde.z) * uz) / (dist(q, onde) || 1) + dist(q, onde) / 20 })).filter(q => q.n < 0.4).sort((a, b) => a.n - b.n)[0];
    return p ? [{ ir: p.q, vel: 2.6 }, { anim: 'pensar', dur: 1.2, olha: onde }] : null;
  }
  // Entra na luz sabendo que vai queimar. Desiste ferido, cansado ou se a presa escapa.
  invadir() {
    const g = this.jogo, s = g.sentinela, j = g.jogador;
    return [{ anim: 'furia', dur: 0.8, olha: () => j, comeco: () => g.emitir('grito') }, { anim: '', dur: K.invadir.tempo, comeco: () => { s.invade = true; },
      tique: (dt, t, ve) => { if (j.escondido || j.duto || this.C.vigor < K.invadir.desiste || g.andar(dt, { x: j.x, z: j.z }, K.invadir.velocidade, true) === 'semrota') { s.invade = false; return true; } return false; }, fim: () => { s.invade = false; } }];
  }
  // Braço que estica: arma, dispara no lugar onde o jogador ESTAVA e, se pegar, puxa.
  agarrar() {
    const g = this.jogo, s = g.sentinela, j = g.jogador, B = K.braco; let mira = null;
    return [{ anim: 'mirar', dur: B.armar, olha: () => j, comeco: () => { this.bracoT = B.intervalo; g.emitir('estica', { x: s.x, z: s.z }); }, tique: () => { s.braco = { alvo: { x: j.x, y: 1.3, z: j.z }, k: 0.12 }; return false; } },
      { anim: 'mirar', dur: B.esticar, comeco: () => { const d = dist(s, j), k = Math.min(1, B.jogador / (d || 1)); mira = { x: s.x + (j.x - s.x) * k, y: 1.2, z: s.z + (j.z - s.z) * k }; g.emitir('bote', { x: s.x, z: s.z }); }, tique: (dt, t) => { s.braco = { alvo: mira, k: Math.min(1, t / B.esticar) }; return false; },
        fim: () => { if (dist(mira, j) < B.acerto && !j.escondido && !j.duto && g.ve(s, j) && !g.mundo.barrado(s, j)) { j.agarrado = { forca: 1 }; j.conserto = null; g.emitir('agarrou'); } else this.acao.passos.length = this.acao.i + 1; } },
      { anim: 'mirar', dur: 6, olha: () => j, tique: dt => this.puxar(dt) }, { anim: 'dor', dur: 1.3 }];
  }
  puxar(dt) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, d = dist(s, j) || 1; if (!j.agarrado) return true;
    s.braco = { alvo: { x: j.x, y: 1.2, z: j.z }, k: 1 };
    const x = j.x + (s.x - j.x) / d * K.braco.puxar * dt, z = j.z + (s.z - j.z) / d * K.braco.puxar * dt; if (g.ve(s, { x, z })) { j.x = x; j.z = z; }
    if (g.mundo.naLuz(j)) { this.C.vigor = Math.max(0.03, this.C.vigor - K.luz.danoBraco * 2 * dt); s.queima = Math.min(0.6, s.queima + dt * 0.5); }
    if (dist(s, j) < 1.1) { j.agarrado = null; g.pegar(); return true; } return false;
  }
  lutar() { const j = this.jogo.jogador; j.agarrado.forca -= K.braco.soltar; this.jogo.emitir('luta'); if (j.agarrado.forca < 0.01) { this.soltar(); this.jogo.emitir('soltou', { para: j.id }); this.C.soma('raiva', 0.15); } }
  soltar() { const g = this.jogo, j = g.jogador; j.agarrado = null; if (!g.livre(j.x, j.z)) { const q = g.busca(j).map(p => meio(p.c, p.l)).filter(p => g.livre(p.x, p.z)).sort((a, b) => dist(a, j) - dist(b, j))[0]; if (q) { j.x = q.x; j.z = q.z; } } }
  // CHEIRO DE MEDO. O nariz só percebe que há "algo" no ar; saber de onde vem exige a farejada inteira, que faz barulho.
  farejarMedo(dt) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, e = j.escondido, n = j.estagio, H = K.cheiro;
    if (!e || !n || this.medoT || !(['patrulha', 'procurar', 'investigar'].includes(s.estado) || (n > 1 && s.estado === 'plano' && !deContato(this.C.tatica)))) return false;
    if ((this.narizT -= dt) > 0) return false; this.narizT = 0.5;
    const ar = g.mundo.espalharCheiro(e.entrada, H.alcance[n]), d = ar.get(chave(s)); if (d === undefined) return false;
    this.medoT = H.intervalo; const vento = { x: s.x, z: s.z }; let m = d; // vira o focinho para a célula vizinha onde o cheiro é mais forte
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = { x: s.x + a * T, z: s.z + b * T }, v = ar.get(chave(q)); if (v !== undefined && v < m) { m = v; Object.assign(vento, q); } }
    if (m === d) Object.assign(vento, { x: e.x, z: e.z });
    const passos = [{ anim: 'farejar', dur: H.farejar[n], olha: vento, ruido: 'farejaMedo', cada: 0.55, comeco: () => g.emitir('farejouMedo', { estagio: n }), fim: () => this.seguirMedo(e, n, ar) }];
    return this.comecar('farejar o medo', passos);
  }
  seguirMedo(e, n, ar) {
    const g = this.jogo, s = g.sentinela, C = this.C, H = K.cheiro; C.soma('curiosidade', 0.2 * n); C.soma('satisfacao', 0.1 * n);
    if (n === 1) { // leve: desconfia. Chega mais perto, para e escuta, sem saber qual é o armário
      const p = g.celulasAlcancaveis().filter(q => (ar.get(chave(q)) ?? 99) < 5 && dist(q, e) > 1.6).sort((a, b) => ar.get(chave(a)) - ar.get(chave(b))), alvo = p[Math.min(p.length - 1, Math.floor(g.rng() * 3))]; if (!alvo) return;
      this.acao.passos.push({ ir: { x: alvo.x, z: alvo.z }, vel: H.velocidade[1] }, { anim: 'pensar', dur: this.sortear(2, 3.5), olha: () => ({ x: s.x + Math.sin(g.tempo * 0.9) * 3, z: s.z + Math.cos(g.tempo * 0.9) * 3 }), comeco: () => g.emitir('pensando', { motivo: 'cheiro' }) }); this.acao.onde = { x: alvo.x, z: alvo.z }; return;
    }
    if (!g.alcanca(e.entrada)) { this.comecarPensar(g.mundo.margem.has(chave(e.entrada)) ? 'luz' : 'semrota', e.entrada); return; } // luz ou porta trancada no caminho: pensa em como chegar
    // forte ou insuportável: segue o cheiro até o armário e abre (ou arranca) a porta, com ou sem alguém dentro
    this.acao.passos.push({ anim: 'rastro', dur: 40, ruido: 'farejaMedo', cada: 1.1, tique: (dt, t, ve) => {
      if (ve && !g.mundo.naLuz(g.jogador)) { this.largar(); g.avistou(false); return true; }
      return g.andar(dt, e.entrada, H.velocidade[n]) !== 'indo';
    }, fim: () => { if (dist(s, e.entrada) > 1.3) return; this.largar(); Object.assign(s, { estado: 'abrir', armario: e, pressa: H.arrombar[n] }); } });
  }
  // OLFATO: cheira o chão e segue as pegadas, da mais próxima à mais nova.
  trilha() { const g = this.jogo, P = g.diretor.perfil.pegadas, s = g.sentinela; for (let i = P.length - 1; i >= 0 && g.tempo - P[i].t < K.faro.idade; i--) if (dist(P[i], s) < K.faro.raio && g.ve(s, P[i])) return i < P.length - 3 ? P[i] : null; return null; }
  farejar(inicio) {
    const g = this.jogo, s = g.sentinela, C = this.C; let t0 = inicio.t, alvo = inicio;
    return [{ anim: 'farejar', dur: K.faro.cheirar, olha: inicio, ruido: 'fareja', cada: 0.5, comeco: () => { this.faroT = K.faro.intervalo; } },
      { anim: 'rastro', dur: K.faro.seguir, ruido: 'fareja', cada: 1.3, tique: (dt, t, ve) => {
        if (ve && !g.mundo.naLuz(g.jogador)) { this.largar(); g.avistou(false); return true; }
        if (dist(s, alvo) < 0.9) { t0 = alvo.t; alvo = g.diretor.perfil.pegadas.find(p => p.t > t0 && p.de === alvo.de && dist(p, alvo) > 0.5); if (!alvo) return true; this.acao.onde = { x: alvo.x, z: alvo.z }; C.pegadaSeguida = t0;
          const v = dist(alvo, s) > 5 && this.dutoEntre(s, alvo); if (v && this.comecar('seguir o cheiro pelo duto', this.duto(v.d, v.de, false), this.acao.onde)) return true; }
        const r = g.andar(dt, alvo, 2.5); return r === 'semrota' || r === 'luz';
      } }];
  }
  // Antes de largar a pista, resolve o que ficou pendente ali: o armário que o jogador já usou. Senão, não volta tão cedo.
  fecharBusca() {
    const g = this.jogo, s = g.sentinela, e = this.armarioT < 12 && this.armarioUsado(); if (e && dist(e, s) < 9 && this.comecar('destruir armário', this.destruirArmario(e))) { s.pista = null; return true; }
    this.armarioT = Math.max(this.armarioT, 20); return false;
  }
  // APRENDE: esconderijo que o jogador já usou é destruído.
  armarioUsado() { const g = this.jogo, H = g.diretor.perfil.esconderijos, s = g.sentinela; return g.armarios().filter(e => (H[e.id] || 0) > (g.jogador.escondido === e ? 1 : 0) && dist(e, s) < K.armario.raio && g.alcanca(e.entrada)).sort((a, b) => H[b.id] - H[a.id])[0]; }
  destruirArmario(e) {
    const g = this.jogo; this.armarioT = K.armario.intervalo;
    return [{ ir: e.entrada, vel: 2.2 }, { anim: 'arrancar', dur: K.armario.quebrar, olha: e, tique: (dt, t) => { g.arrancarPorta(e, Math.min(1, t / K.armario.quebrar)); return false; }, fim: () => { if (g.jogador.escondido === e) { this.C.aoAchar(e); g.pegar(); } if (!e.quebrado) g.quebrarArmario(e); } }];
  }
  // DUTO: entra pela grade, rasteja o comprimento todo e sai pela outra. As batidas no metal são ouvidas nas duas salas.
  usaveis() { const M = this.jogo.mundo, escuro = p => !M.margem.has(chave(p)); return M.dutos.filter(d => M.dutoLivre(d) && d.pontas.every(p => escuro(p.pe))).flatMap(d => [{ d, de: 0 }, { d, de: 1 }]).filter(v => this.jogo.alcanca(v.d.pontas[v.de].pe)); }
  atalho(onde, minimo) {
    const g = this.jogo, us = this.usaveis(); if (!us.length) return null; const dele = g.passos(g.sentinela, true), alvo = g.passos(onde, true), direto = alvo.get(chave(g.sentinela)) ?? 999; let m = null, n = minimo;
    for (const v of us) { const x = dele.get(chave(v.d.pontas[v.de].pe)), y = alvo.get(chave(v.d.pontas[1 - v.de].pe)); if (x === undefined || y === undefined) continue; const ganho = direto - x - y - v.d.dur * 2.7 / T - 3; if (ganho > n) { n = ganho; m = v; } }
    return m;
  }
  // Passeio: só por duto que o deixe mais perto da presa (ou mais longe, quando o Diretor manda dar um respiro). Prefere os que o jogador mais usa.
  dutoPerto() {
    const g = this.jogo, m = g.passos(g.sentinela, true), p = g.passos(g.jogador), foge = g.diretor.recuando, aqui = p.get(chave(g.sentinela)) ?? 99;
    return this.usaveis().map(v => { const sai = p.get(chave(v.d.pontas[1 - v.de].pe)) ?? 99; return { ...v, ida: m.get(chave(v.d.pontas[v.de].pe)) ?? 99, sai, n: (foge ? -sai : sai) - Math.min(8, v.d.usos * 2) + g.rng() * 4 }; })
      .filter(v => v.ida < 14 && (foge ? v.sai > aqui + 6 : v.sai < aqui - 4)).sort((a, b) => a.n - b.n)[0];
  }
  dutoEntre(a, b) { return this.usaveis().find(v => dist(v.d.pontas[v.de].pe, a) < 3.2 && dist(v.d.pontas[1 - v.de].pe, b) < 3.2); }
  duto(d, de, pressa) {
    const g = this.jogo, s = g.sentinela, H = K.duto, boca = d.pontas[de], ritmo = d.dur * (pressa ? 1 : H.lento);
    return [{ ir: boca.pe, vel: pressa ? 3.7 : 1.9 }, { anim: 'entraDuto', dur: H.entrar[+pressa], olha: boca, comeco: () => g.emitir('gradeDuto', { duto: d, ponta: boca }) },
      { anim: 'duto', dur: 600, comeco: () => { this.dutoT = this.sortear(...H.ronda); const p0 = { x: s.x, z: s.z }; s.forro = true; s.vel = 0; s.duto = { d, de, u: 0, pausa: 0, som: 0, de0: p0 }; }, tique: dt => {
        const D = s.duto; if ((D.som -= dt) <= 0) { D.som = pressa ? 0.3 : 0.46; g.emitir('batidaDuto', { duto: d }); }
        if (D.pausa > 0) { D.pausa -= dt; return false; }
        D.u = Math.min(1, D.u + dt / ritmo); const a = D.de0 || d.pontas[D.de].pe, b = d.pontas[1 - D.de].pe; s.x = a.x + (b.x - a.x) * D.u; s.z = a.z + (b.z - a.z) * D.u;
        if (D.u < 1) return false;
        if (g.mundo.naLuz(b)) { Object.assign(D, { de: 1 - D.de, u: 0, pausa: 1.5, de0: null }); g.emitir('luzNoDuto', { ponta: d.pontas[D.de] }); return false; } // luz na saída: volta por onde veio
        return true;
      }, fim: () => { const p = d.pontas[1 - s.duto.de]; s.duto = null; s.forro = false; s.dir = Math.atan2(-p.dx, -p.dz); this.acao.passos[this.acao.i + 1].olha = { x: p.pe.x - p.dx * 3, z: p.pe.z - p.dz * 3 }; g.emitir('gradeDuto', { duto: d, ponta: p, saiu: true }); } },
      { anim: 'saiDuto', dur: H.sair }];
  }
  // Viu a presa entrar: cerca a saída se der tempo, entra atrás, ou corre por fora.
  perseguirNoDuto(D) {
    const g = this.jogo, s = g.sentinela, C = this.C, d = D.d, sai = d.pontas[1 - D.de].pe, entra = d.pontas[D.de].pe, m = g.mundo.margem, n = g.passos(sai, true).get(chave(s)), resta = (1 - D.u) * d.dur + 0.8;
    if (n !== undefined && n * T / 3.9 < resta + 1 && g.rng() < 0.4 + C.P.astucia * 0.4) return this.comecar('cercar o duto', [{ ir: sai, vel: 3.9 }, { anim: 'espreita', dur: 4, olha: d.pontas[1 - D.de] }], sai);
    if (g.alcanca(entra) && !m.has(chave(sai)) && !m.has(chave(entra)) && g.rng() < 0.55 + C.E.raiva * 0.4) return this.comecar('entrar atrás no duto', this.duto(d, D.de, true), sai);
    g.emitir('perdeu'); C.aoPerder(); if (g.alcanca(sai)) { g.investigar(sai); this.atalhoT = 9; } else g.procurar(5); return true;
  }
  // PAREDE: só se encurta muito o caminho, e só onde o jogador também já poderia estar (não estraga as portas trancadas).
  parede(onde) {
    const g = this.jogo, M = g.mundo; if (g.tempo - this.paredeT < K.parede.intervalo || M.paredes.length >= K.parede.max) return null;
    const dele = g.passos(g.sentinela, true), alvo = g.passos(onde, true), jog = g.passos(g.jogador), k = ([c, l]) => l * LARG + c, direto = alvo.get(chave(g.sentinela)) ?? 999; let m = null, n = K.parede.ganho;
    for (const p of PAREDES) {
      if (M.abertas.has(p.l * LARG + p.c) || !jog.has(k(p.a)) || !jog.has(k(p.b))) continue;
      for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) { const x = dele.get(k(a)), y = alvo.get(k(b)); if (x === undefined || y === undefined || x > 14) continue; const ganho = direto - x - y - 4; if (ganho > n) { n = ganho; m = { p, a: meio(...a) }; } }
    }
    if (!m) return null; const w = meio(m.p.c, m.p.l), s = g.sentinela;
    return [{ ir: m.a, vel: 2.6 }, { anim: 'parede', dur: K.parede.tempo, olha: w, ruido: 'impacto', cada: 0.85, comeco: () => { this.paredeT = g.tempo; }, fim: () => M.abrirParede(m.p) }, { anim: 'pensar', dur: 0.6, olha: w }];
  }
  // TETO: cava, sobe, rasteja pelo forro em velocidade normal, rompe e desce. O jogador ouve cada etapa.
  teto(onde) {
    const g = this.jogo, s = g.sentinela, M = g.mundo, H = K.teto; if (g.tempo - this.tetoT < H.intervalo) return null;
    const cheio = M.tetos.length >= H.max, escuro = p => !M.margem.has(chave(p)), sala = g.salaDe(onde);
    const entrada = M.tetos.filter(t => dist(t, s) < 12 && g.alcanca(t) && escuro(t)).sort((a, b) => dist(a, s) - dist(b, s))[0], saidas = M.tetos.filter(t => dist(t, onde) < 9 && dist(t, onde) > H.longe && escuro(t) && t !== entrada);
    const naSala = p => { const r = g.salaDe(p); return r === sala || g.vizinhas(sala).includes(r); }, livres = [...g.passos(onde).keys()].map(k => meio(k % LARG, Math.floor(k / LARG))).filter(p => g.livre(p.x, p.z, 0.6) && escuro(p) && dist(p, onde) > H.longe && dist(p, onde) < 9 && naSala(p));
    const velha = saidas[0], fim = velha || (!cheio && g.sortear(livres.filter(p => g.salaDe(p) === sala)) || !cheio && g.sortear(livres)); if (!fim || (!entrada && cheio) || dist(s, fim) < 5) return null;
    const aqui = meio(Math.floor(s.x / T), Math.floor(s.z / T)), pe = entrada || aqui, cima = { x: pe.x, y: 4, z: pe.z }, ch = () => ({ x: s.x, y: s.y + 3.4, z: s.z });
    const garras = (dt, t) => { s.braco = { alvo: ch(), k: 0.55 + 0.45 * Math.abs(Math.sin(t * 7)), dois: true, treme: true }; return false; };
    const passos = [{ ir: pe, vel: 2.6 }];
    if (!entrada) passos.push({ anim: 'cavar', dur: H.cavar, ruido: 'cava', cada: 0.32, tique: garras, comeco: () => { this.tetoT = g.tempo; }, fim: () => M.abrirTeto(s.x, s.z) });
    passos.push({ anim: 'subir', dur: H.subir, ruido: 'cava', cada: 0.5, comeco: () => { this.tetoT = g.tempo; }, tique: (dt, t) => { s.y = H.altura * Math.min(1, t / H.subir) ** 1.4; s.braco = { alvo: cima, k: 1, dois: true }; return false; }, fim: () => { s.y = H.altura; s.forro = true; } },
      { anim: 'forro', dur: 60, ruido: 'forro', cada: 0.5, tique: dt => { const d = dist(s, fim), q = Math.min(d, H.forro * dt); if (d > 0.01) { s.x += (fim.x - s.x) / d * q; s.z += (fim.z - s.z) / d * q; s.dir = Math.atan2(fim.x - s.x, fim.z - s.z) || s.dir; } return d < 0.06; } },
      { anim: 'forro', dur: velha ? H.reusar : H.romper, ruido: 'rompe', cada: 0.4, fim: () => { if (!velha) M.abrirTeto(s.x, s.z); } },
      { anim: 'descer', dur: H.descer, comeco: () => { s.forro = false; }, tique: (dt, t) => { s.y = H.altura * (1 - Math.min(1, t / H.descer) ** 2); return false; }, fim: () => { s.y = 0; g.emitir('caiu'); } }, { anim: 'furia', dur: 0.9 });
    return passos;
  }
  // PAREDE E TETO, à vista de todos: escala, anda de cabeça para baixo por cima de estantes e ciladas, e cai em quem estiver embaixo.
  alturaDoTeto(p) { return (SALAS.find(q => q.id === this.jogo.salaDe(p) && Math.floor(p.x / T) >= q.c0 && Math.floor(p.x / T) <= q.c1 && Math.floor(p.z / T) >= q.l0 && Math.floor(p.z / T) <= q.l1)?.altura || 2.9) - 0.3; }
  peloTeto(onde) {
    const g = this.jogo, s = g.sentinela, H = K.escalada; if (this.escalaT || !onde || dist(s, onde) < 5) return null; const m = g.passos(s, true);
    const pe = g.celulasAlcancaveis().filter(c => (m.get(c.k) ?? 99) < 7 && paredeDe(c.k % LARG, Math.floor(c.k / LARG)) && g.esconderijos.every(e => dist(e, c) > 1.5) && g.salaDe(c)).sort((a, b) => m.get(a.k) - m.get(b.k))[0]; if (!pe || !g.rota(pe, onde, true)) return null;
    const [a, b] = paredeDe(pe.k % LARG, Math.floor(pe.k / LARG)), w = { x: pe.x + a * T, z: pe.z + b * T }, topo = this.alturaDoTeto(pe); let alvo = { ...onde }, rota = null, pensar = 0;
    return [{ ir: { x: pe.x, z: pe.z }, vel: 2.4, vol: 0.4 }, { reto: { x: pe.x + a * 0.6, z: pe.z + b * 0.6 }, dur: 2 },
      { anim: 'escalar', dur: H.subir, olha: w, ruido: 'garraTeto', cada: 0.3, comeco: () => { this.escalaT = H.intervalo; g.emitir('escalou', { x: s.x, z: s.z }); }, tique: (dt, t) => { s.y = topo * Math.min(1, t / H.subir); return false; }, fim: () => { s.y = topo; s.dir = Math.atan2(-a, -b); } },
      { anim: 'rastejar', dur: H.tempo, ruido: 'garraTeto', cada: 0.55, tique: (dt, t, ve) => {
        const j = g.jogador; if (ve) alvo = { x: j.x, z: j.z }; if (ve && dist(s, j) < H.bote && !g.mundo.naLuz(j)) return true;
        if ((pensar -= dt) <= 0) { pensar = 0.4; rota = g.rota(s, alvo, true); } if (!rota) return true; let c = rota[0] && meio(rota[0].c, rota[0].l); if (c && dist(c, s) < 0.2) { rota.shift(); c = rota[0] && meio(rota[0].c, rota[0].l); }
        const q = c || alvo, d = dist(q, s), e = Math.min(d, H.vel * dt); if (!c && d < 0.3) return !ve && t > 3; const x = s.x + (q.x - s.x) / (d || 1) * e, z = s.z + (q.z - s.z) / (d || 1) * e; if (!g.solido(Math.floor(x / T), Math.floor(z / T))) { s.x = x; s.z = z; } g.virar(q, dt); const h = this.alturaDoTeto(s); s.y += Math.max(-5 * dt, Math.min(5 * dt, h - s.y)); return false;
      } },
      { anim: 'despencar', dur: H.cair, olha: () => (this.C.O.ve ? g.jogador : { x: s.x + Math.sin(s.dir), z: s.z + Math.cos(s.dir) }), comeco: () => { this.y0 = s.y; }, tique: (dt, t) => { s.y = this.y0 * (1 - Math.min(1, t / H.cair) ** 2); return false; }, fim: () => { s.y = 0; g.emitir('caiu'); g.ruido(0); } }, { anim: 'mirar', dur: 0.35 }];
  }
  // Luz ou lanterna no teto: perde as garras e se esborracha.
  despencar(motivo) {
    const g = this.jogo, s = g.sentinela; if (motivo === 'lanterna') g.diretor.perfil.fuga('lanterna', g); this.largar(); g.estrategista.novaVida(); this.C.plano = []; this.C.tatica = 'rondar'; this.C.soma('raiva', 0.2);
    Object.assign(s, { atordoada: K.escalada.tonto, estado: 'atordoada', retomar: null, forroAntes: false, caminho: [], forcando: 0 }); g.emitir('despencou', { motivo });
  }
  // EMPURRAR: arrasta caixa ou carrinho até a passagem mais provável de fuga.
  empurrar(onde) {
    const g = this.jogo, M = g.mundo, s = g.sentinela, sala = g.salaDe(onde), fuga = g.diretor.perfil.prever(sala), limpo = (a, b, o) => { const d = dist(a, b), n = Math.ceil(d / 0.4); for (let i = 1; i <= n; i++) if (!g.livre(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, o.r * 0.92)) return false; return true; };
    let m = null, nota = 1e9;
    for (const v of VAOS) {
      const p = meio(v.c, v.l), dc = v.vertical ? 0 : 1, dl = v.vertical ? 1 : 0, a = g.salaDe(meio(v.c + dc, v.l + dl)), b = g.salaDe(meio(v.c - dc, v.l - dl)); if (a !== sala && b !== sala || v.porta) continue;
      for (const o of M.objetos) { if (o.quebrado || dist(o, p) > 11 || dist(o, p) < 1.5 || !limpo(o, p, o)) continue; const d = dist(o, p), tras = { x: o.x - (p.x - o.x) / d * (o.r + 0.6), z: o.z - (p.z - o.z) / d * (o.r + 0.6) }; if (!g.livre(tras.x, tras.z, 0.45) || !g.alcanca(tras)) continue; const n = d + dist(s, tras) - ([a, b].includes(fuga) ? 6 : 0); if (n < nota) { nota = n; m = { o, p, tras }; } }
    }
    if (!m) return null; const { o, p, tras } = m;
    return [{ ir: tras, vel: 2.6 }, { anim: 'empurrar', dur: 9, olha: p, ruido: 'arrasta', cada: 0.45, tique: dt => {
      const d = dist(o, p); if (d < 0.25 || o.quebrado) return true; const q = K.objeto.empurrao * dt, ux = (p.x - o.x) / d, uz = (p.z - o.z) / d; if (M.mover(o, ux * q, uz * q) < q * 0.2) return true;
      const x = o.x - ux * (o.r + 0.5), z = o.z - uz * (o.r + 0.5), e = Math.hypot(x - s.x, z - s.z), w = Math.min(e, 2.6 * dt); if (e > 0.01 && g.livre(s.x + (x - s.x) / e * w, s.z + (z - s.z) / e * w, 0.4) && !M.naLuz({ x: s.x + (x - s.x) / e * w, z: s.z + (z - s.z) / e * w })) { s.x += (x - s.x) / e * w; s.z += (z - s.z) / e * w; } s.vel = K.objeto.empurrao; return e > 2.5; } }];
  }
}
