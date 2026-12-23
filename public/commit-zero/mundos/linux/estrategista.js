// O ESTRATEGISTA: a camada acima dos outros cérebros. Junta o que todos sabem, escolhe como caçar e monta um plano de várias etapas (GOAP).
// Cada ação tem o que exige, o que deixa pronto e quanto custa. O planejador procura a sequência mais barata até o ataque:
// preparar o terreno custa tempo, mas deixa o ataque mais barato. O valor de cada preparo vem do que ele APRENDEU sobre este jogador.
import { T, LARG, VAOS, MAPA } from './salas.js?v=104';
import { AJUSTES } from './ajustes.js?v=104';
const K = AJUSTES.estrategia, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), meio = (c, l) => ({ x: (c + 0.5) * T, z: (l + 0.5) * T }), chave = p => Math.floor(p.z / T) * LARG + Math.floor(p.x / T);
const F = { pista: 1, saida: 2, bloqueio: 4, semArmario: 8, semEstante: 16, escuro: 32, enganado: 64, posicao: 128, fim: 256 }, tem = (e, f) => (e & F[f]) !== 0;

export class Estrategista {
  constructor(jogo) { this.jogo = jogo; this.usos = {}; this.feitos = []; this.novaVida(); }
  novaVida() { this.plano = []; this.i = 0; this.t = 12; this.ativo = false; this.estanteT = 0; this.texto = ''; }
  get A() { return this.jogo.arquiteto; }
  get mente() { return this.jogo.cerebro.crenca.concluir(); }
  sortear(a, b) { return a + this.jogo.rng() * (b - a); }

  // ---- AS PEÇAS. montar() devolve os passos físicos, ou null se agora não dá.
  acoes() {
    const g = this.jogo, A = this.A, M = this.mente, onde = M.pos, C = g.cerebro;
    return {
      'farejar o andar': { ef: ['pista'], custo: 3, montar: () => { const sala = Object.entries(M.salas).filter(([id]) => g.salasAlcancaveis().includes(id)).sort((a, b) => b[1] - a[1])[0]?.[0], p = sala && g.pontoLivreEm(sala); return p && [{ ir: p, vel: 2.4 }, { anim: 'farejar', dur: 1.4, ruido: 'fareja', cada: 0.6 }]; } },
      'armar cilada na saída': { pre: ['pista'], ef: ['saida'], custo: 2.4, montar: () => this.cilada() },
      'fechar a passagem': { pre: ['pista'], ef: ['bloqueio'], custo: 3.4, montar: () => A.empurrar(onde) },
      'destruir o esconderijo': { pre: ['pista'], ef: ['semArmario'], custo: 2.6, montar: () => { const e = !A.armarioT && A.armarioUsado(); return e && A.destruirArmario(e); } },
      'destruir a estante': { pre: ['pista'], ef: ['semEstante'], custo: 2.8, montar: () => this.estante(onde) },
      'apagar a luz': { pre: ['pista'], ef: ['escuro'], custo: 2, montar: () => { const l = g.mundo.acesas.filter(l => dist(l, onde) < 16).sort((a, b) => dist(a, g.sentinela) - dist(b, g.sentinela))[0]; return l && A.fonte(C.E.raiva > 0.5 ? 'lampada' : 'desligar', { lampada: l, circuito: g.mundo.circuito(l.sala) }); } },
      'criar uma distração': { pre: ['pista'], ef: ['enganado'], custo: 2.8, montar: () => this.isca(onde) },
      'fingir que desistiu': { pre: ['pista'], ef: ['enganado', 'posicao'], custo: 4.4, montar: () => this.fingir(onde) },
      'ir pelo teto': { pre: ['pista'], ef: ['posicao', 'fim'], custo: 3.4, montar: () => A.peloTeto(onde) },
      'ir pelo duto': { pre: ['pista'], ef: ['posicao'], custo: 2.6, montar: () => { const v = A.atalho(onde, 0); return v && A.duto(v.d, v.de, false); } },
      'cercar em silêncio': { pre: ['pista'], ef: ['posicao'], custo: 2.8, montar: () => this.cercar(onde) },
      atacar: { pre: ['pista'], ef: ['fim'], custo: 0, montar: () => 'atacar' },
    };
  }
  // Quanto vale cada preparo contra ESTE jogador (contraestratégia).
  valores() {
    const g = this.jogo, P = g.diretor.perfil, f = P.fugas, q = k => Math.min(1, (f[k] || 0) / 4);
    return { saida: 3 + 2.4 * P.habitoCorrer, bloqueio: 2 + 2 * P.habitoCorrer, semArmario: 0.6 + 3 * P.habitoEsconder + 2.5 * q('armario'), semEstante: 4.5 * q('estante'), escuro: 0.8 + 3.5 * q('luz'), enganado: 2 + 1.6 * P.habitoEsconder + 1.6 * g.diretor.frieza, posicao: 2.4 };
  }
  // Procura do plano mais barato (Dijkstra sobre os estados possíveis).
  planejar() {
    const g = this.jogo, R = this.acoes(), V = this.valores(), ops = Object.entries(R).filter(([n, a]) => n === 'atacar' || a.montar()).map(([n, a]) => ({ n, pre: (a.pre || []).reduce((s, k) => s | F[k], 0), ef: a.ef.reduce((s, k) => s | F[k], 0), custo: a.custo + (this.usos[n] || 0) * K.repetir + this.sortear(0, K.acaso) }));
    const ini = this.mente.prob > K.certeza ? F.pista : 0, melhor = new Map([[ini, { c: 0, via: [] }]]), fila = [ini]; let fim = null;
    while (fila.length) {
      fila.sort((a, b) => melhor.get(a).c - melhor.get(b).c); const e = fila.shift(), { c, via } = melhor.get(e); if (tem(e, 'fim')) { fim = via; break; } if (via.length >= K.etapas) continue;
      for (const o of ops) {
        if ((e & o.pre) !== o.pre || via.includes(o.n) || (e | o.ef) === e) continue; let custo = o.custo; if (o.ef & F.fim) custo += Math.max(1, Object.keys(V).reduce((s, k) => s - (tem(e | o.ef, k) ? V[k] : 0), K.ataque));
        const n = e | o.ef, t = c + custo; if (t < (melhor.get(n)?.c ?? 1e9)) { melhor.set(n, { c: t, via: [...via, o.n] }); if (!fila.includes(n)) fila.push(n); }
      }
    }
    return fim;
  }
  tick(dt) {
    const g = this.jogo, s = g.sentinela; this.estanteT = Math.max(0, this.estanteT - dt); for (const k in this.usos) this.usos[k] *= Math.exp(-dt / 150);
    if (this.ativo) { this.ativo = false; this.usos[this.plano[this.i]] = (this.usos[this.plano[this.i]] || 0) + 0.5; this.plano = []; this.texto = ''; } // algo interrompeu: aquele plano morreu
    if (!(s.estado === 'patrulha' || (s.estado === 'procurar' && !g.focado())) || g.diretor.recuando || s.espera > 5) return false;
    if ((this.t -= dt) > 0) return false; this.t = this.sortear(...K.intervalo) * (g.absoluto ? 0.5 : 1);
    const p = this.planejar(); if (!p) return false; this.plano = p; this.i = -1; return this.seguir();
  }
  // Próxima etapa. Chamado pelo Arquiteto quando a anterior termina.
  seguir() {
    const g = this.jogo, s = g.sentinela; this.ativo = false;
    while (++this.i < this.plano.length) {
      const n = this.plano[this.i], passos = this.acoes()[n].montar(); if (!passos) continue; // o mundo mudou: pula para a próxima
      this.texto = this.plano.map((q, k) => (k === this.i ? `[${q}]` : q)).join(' > '); this.usos[n] = (this.usos[n] || 0) + 1; this.feitos.push(n); if (this.feitos.length > 40) this.feitos.shift();
      if (passos === 'atacar') { this.plano = []; const M = this.mente, a = M.chance > M.topo * 0.6 && M.armario && g.alcanca(M.armario.entrada) ? M.armario.entrada : M.pos; if (!a) return false; s.espera = 0; g.investigar(a); return true; }
      if (this.A.comecar(n, passos)) { this.ativo = true; return true; }
    }
    this.plano = []; this.texto = ''; return false;
  }

  // ---- AÇÕES PRÓPRIAS
  // Cabo na passagem por onde a presa mais provavelmente vai sair.
  cilada() {
    const g = this.jogo, M = g.mundo, W = AJUSTES.cilada, R = this.mente, P = g.diretor.perfil, s = g.sentinela; if (M.ciladas.length >= W.max + (g.absoluto ? 2 : 0)) return null; let m = null, nota = 0.1;
    VAOS.forEach((v, vao) => {
      if (!M.cabeCilada(vao)) return; const p = meio(v.c, v.l), dc = v.vertical ? 0 : 1, dl = v.vertical ? 1 : 0, lados = [meio(v.c + dc, v.l + dl), meio(v.c - dc, v.l - dl)], [a, b] = lados.map(q => g.salaDe(q)), ida = (x, y) => { const t = P.transicoes[x] || {}, n = Object.values(t).reduce((q, w) => q + w, 0); return (R.salas[x] || 0) / (R.prob || 1) * (0.3 + (n ? (t[y] || 0) / n : 0)); };
      const n = ida(a, b) + ida(b, a) - dist(p, s) / 160; if (n <= nota || (R.pos && dist(p, R.pos) < 4)) return; const pe = lados.filter(q => g.alcanca(q)).sort((x, y) => dist(x, s) - dist(y, s))[0]; if (pe) { nota = n; m = { p, pe, vao }; }
    });
    if (!m) return null; const chao = { x: m.p.x, y: 0.2, z: m.p.z };
    return [{ ir: m.pe, vel: 2.4, vol: 0.5 }, { anim: 'armar', dur: W.armar, olha: m.p, tique: (dt, t) => { s.braco = { alvo: chao, k: Math.min(1, t / 0.5), dois: true, treme: true }; return false; }, fim: () => { if (M.cabeCilada(m.vao)) M.armarCilada(m.vao); } }];
  }
  // Aprendeu que você se salva com estantes: acaba com a mais perto de onde acha que você está.
  estante(onde) {
    const g = this.jogo, M = g.mundo, s = g.sentinela, pe = M.estantes.filter(e => !e.estado); if (this.estanteT || !g.diretor.perfil.fugas.estante || pe.length <= K.estantesMinimo) return null;
    const e = pe.filter(q => dist(q, onde) < 22).sort((a, b) => dist(a, onde) - dist(b, onde))[0]; if (!e) return null; const lado = [1, -1].map(k => ({ [e.eixo]: e[e.eixo] + k * T, [e.outro]: e[e.outro] })).filter(p => g.alcanca(p)).sort((a, b) => dist(a, s) - dist(b, s))[0]; if (!lado) return null;
    return [{ ir: lado, vel: 2.4 }, { anim: 'destruir', dur: 2.2, olha: e, comeco: () => { this.estanteT = 60; }, tique: (dt, t) => { if (Math.floor(t / 0.7) !== Math.floor((t - dt) / 0.7)) g.emitir('estanteGolpe', { estante: e }); return e.estado > 0; }, fim: () => { if (!e.estado) M.destruirEstante(e); } }];
  }
  // Barulho num lugar, corpo em outro.
  isca(onde) {
    const g = this.jogo, A = this.A, s = g.sentinela, volta = this.cercar(onde), op = []; if (!volta) return null;
    const v = A.usaveis().filter(v => dist(v.d.pontas[1 - v.de], onde) < 20 && dist(v.d.pontas[v.de], s) < 26).sort((a, b) => dist(a.d.pontas[a.de], s) - dist(b.d.pontas[b.de], s))[0];
    if (v) { const b = v.d.pontas[v.de]; op.push([{ ir: b.pe, vel: 2.4 }, { anim: 'destruir', dur: 2.8, olha: b, comeco: () => g.emitir('isca', {}), tique: (dt, t) => { if (Math.floor(t / 0.5) !== Math.floor((t - dt) / 0.5)) g.emitir('batidaDuto', { duto: v.d }); return false; } }]); }
    const o = g.mundo.objetos.filter(o => !o.quebrado && !(o.y > 0) && dist(o, s) < 18 && dist(o, onde) < 24).sort((a, b) => dist(a, s) - dist(b, s))[0], pe = o && g.celulasAlcancaveis().filter(c => dist(c, o) > 0.9 && dist(c, o) < 2.6 && g.ve(c, o)).sort((a, b) => dist(a, o) - dist(b, o))[0];
    if (pe) op.push([{ ir: { x: pe.x, z: pe.z }, vel: 2.4 }, { anim: 'mirar', dur: 0.8, olha: o, comeco: () => g.emitir('isca', {}), tique: (dt, t) => { s.braco = { alvo: { x: o.x, y: 0.6, z: o.z }, k: Math.min(1, t / 0.6) }; return false; }, fim: () => { const d = dist(o, s) || 1; g.mundo.arremessar(o, (o.x - s.x) / d, (o.z - s.z) / d); } }]);
    return op.length ? [...g.sortear(op), ...volta] : null;
  }
  // Chega perto, para, faz você esperar o ataque... e vai embora pisando forte. Depois volta calado (ou não).
  fingir(onde) {
    const g = this.jogo, s = g.sentinela, M = this.mente, alvo = M.chance > 0.12 && M.armario && g.alcanca(M.armario.entrada) ? M.armario : { ...onde }, perto = g.celulasAlcancaveis().filter(c => dist(c, alvo) > 2.2 && dist(c, alvo) < 5 && g.ve(c, alvo.entrada || alvo)), p = g.sortear(perto); if (!p) return null;
    const sala = g.salaDe(p), fora = g.vizinhas(sala).map(id => g.pontoLivreEm(id)).filter(Boolean), f = g.sortear(fora); if (!f) return null; const q = g.sortear(perto);
    const passos = [{ ir: { x: p.x, z: p.z }, vel: 1.9 }, { anim: 'pensar', dur: this.sortear(2.5, 5), olha: alvo, comeco: () => g.emitir('pensando', { motivo: 'quase' }) }, { ir: f, vel: 2.6, vol: 1.6 }, { anim: 'espreita', dur: this.sortear(3, 7), olha: p, comeco: () => { s.oculto = true; }, fim: () => { s.oculto = false; } }];
    if (g.rng() < 0.7) passos.push({ ir: { x: q.x, z: q.z }, vel: 1.4, vol: 0.2 }, { anim: 'espreita', dur: this.sortear(4, 10), olha: alvo, comeco: () => { s.oculto = true; }, fim: () => { s.oculto = false; }, tique: (dt, t, ve) => ve }); return passos;
  }
  // Pela entrada menos óbvia: a que fica longe de onde ele está agora, sem luz e sem barulho.
  cercar(onde) {
    const g = this.jogo, s = g.sentinela, C = g.cerebro, sala = g.salaDe(onde), centro = sala && g.centroSala(sala); if (!centro) return null; const m = g.passos(s, true), d0 = dist(s, onde) || 1; let b = null, nota = -1e9;
    for (const c of g.celulasAlcancaveis()) { const d = dist(c, onde); if (d < 3.5 || d > 9 || !g.ve(c, onde) || g.iluminado(c)) continue; const passos = m.get(c.k); if (passos === undefined || passos > 30) continue; const lado = 1 - ((c.x - onde.x) * (s.x - onde.x) + (c.z - onde.z) * (s.z - onde.z)) / d / d0, ferida = C.feridas.some(f => dist(f, c) < 4) ? 1.5 : 0, n = lado * 1.6 - passos * 0.08 - ferida + g.rng(); if (n > nota) { nota = n; b = c; } }
    return b && [{ ir: { x: b.x, z: b.z }, vel: 1.7, vol: 0.2 }, { anim: 'espreita', dur: this.sortear(3, 9), olha: onde, comeco: () => { s.oculto = true; }, fim: () => { s.oculto = false; }, tique: (dt, t, ve) => ve }];
  }
}
// Parede livre ao lado de uma célula: por onde dá para escalar.
export const paredeDe = (c, l) => [[0, -1], [0, 1], [-1, 0], [1, 0]].find(([a, b]) => MAPA[l + b]?.[c + a] === '#');
