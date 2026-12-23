// Os cérebros do Bicudo, portados do DEADONSHIFT_UE5 (CerebroVilao + DiretorMedo). Distâncias em metros.
//  1 central: pensar()            2 neural: W (14 entradas por tática)   3 memória: calor, esconderijos, feridas, conferidos
//  4 estratégico: planejar()      5 preditivo: Perfil.prever (Markov)    6 emocional: E         7 tático: vigor, fases, esquiva, defesa
//  8 espacial: salas e vizinhas   9 observador: observar()              10 motor: em logica.js 11 decisório: sorteio softmax
// 12 aprendizagem: encerrar()    13 coletivo: Diretor.quadro (a rede do datacenter)  14 gerativo: planos sorteados + frase()
// 15 supervisor: supervisionar()
// Regra que nenhum cérebro quebra: ele só sabe onde o jogador está se VIU ou OUVIU. Previsão usa apenas o histórico.
import { Crenca } from './crenca.js?v=102';
import { T, LARG } from './salas.js?v=102';
export const TATICAS = ['rondar', 'rastrear', 'interceptar', 'emboscar', 'vasculhar', 'esperar', 'enganar', 'atormentar', 'perseguir', 'espreitar', 'intimidar', 'flanquear', 'recuar'];
export const deContato = t => TATICAS.indexOf(t) >= 8;
const NF = 14, d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), lim = (v, a, b) => Math.max(a, Math.min(b, v));
const PERSONALIDADE = { agressividade: 0.7, curiosidade: 0.6, paciencia: 0.65, crueldade: 0.8, cautela: 0.35, astucia: 0.75 };
const MEIA_VIDA = { raiva: 40, curiosidade: 20, frustracao: 60, satisfacao: 30, medo: 25 };
const FRASES = {
  rondar: ['Tem alguém em algum lugar daqui.', 'Ando. Escuto. Ando.'], rastrear: ['Passos frescos... foi por aqui.', 'Isso não estava assim antes.'],
  interceptar: ['Sempre foge pelo mesmo caminho. Chego antes.', 'Não vou atrás. Vou na frente.'], emboscar: ['Vai passar por aqui. Fico no escuro.', 'Sem luz. Sem som. Só espero.'],
  vasculhar: ['Um armário de cada vez.', 'Gosta de se esconder. Eu sei onde.'], esperar: ['Vai ter que sair uma hora.', 'Eu tenho tempo.'],
  enganar: ['Vou deixar achar que fui embora.', 'Passos altos indo... e volto calado.'], atormentar: ['Precisa saber que estou perto.', 'Medo cansa.'],
  perseguir: ['TE VI.', 'Corre. Corre mais.'], espreitar: ['Ainda não. Só olho.', 'Nem sabe que estou aqui.'], intimidar: ['Olha pra mim.', 'Eu podia. Mas ainda não.'],
  flanquear: ['Entro pela outra porta.', 'Pelo lado.'], recuar: ['Dói. Depois eu volto.', 'Agora não. Mais tarde.'],
};

// O que ele já aprendeu do jogador (hábitos). Fica salvo entre partidas.
export class Perfil {
  constructor(d) {
    d = d || {};
    this.fugas = { ...(d.fugas || {}) }; // como o jogador escapa: estante, armario, duto, lanterna, luz
    this.transicoes = d.transicoes || {}; this.esconderijos = d.esconderijos || {};
    for (const k of ['escondeu', 'derrubou', 'mortes', 'tempoCorrendo', 'tempoAgachado', 'tempoTotal']) this[k] = +d[k] || 0;
    this.pegadas = []; this.mortesSessao = 0;
  }
  // Só conta como fuga se ele estava atrás de você há pouco.
  fuga(tipo, g) { const s = g.sentinela; if (s.desperta && ['perseguir', 'cego', 'acao', 'procurar', 'investigar', 'abrir'].includes(s.estado) && g.cerebro.O.semVer < 12) this.fugas[tipo] = Math.min(20, (this.fugas[tipo] || 0) + 1); }
  get habitoEsconder() { return lim(this.escondeu / Math.max(8, this.tempoTotal / 30), 0, 1); }
  get habitoCorrer() { return this.tempoTotal < 20 ? 0.3 : lim(this.tempoCorrendo / this.tempoTotal * 3, 0, 1); }
  get habitoAtirar() { return lim(this.derrubou / 10, 0, 1); } // aqui a arma é o comando kill
  prever(de, evitar) {
    let melhor = null, n = 0;
    for (const [s, v] of Object.entries(this.transicoes[de] || {})) if (s !== evitar && v > n) { n = v; melhor = s; }
    return melhor;
  }
}

// O DIRETOR DO MEDO: controla o ritmo (construir, pico, respirar). Nunca conta a posição exata a ele.
export class Diretor {
  constructor(jogo, salvo) {
    this.jogo = jogo; this.perfil = new Perfil(salvo?.perfil);
    const n = TATICAS.length * NF, p = salvo?.pesos;
    this.pesos = Array.isArray(p) && p.length === n && p.every(Number.isFinite) ? [...p] : Array(n).fill(0);
    this.fase = 'construir'; this.tensao = 0; this.pressao = 1; this.faseT = 0; this.pistaT = 25; this.passoT = 0; this.ultimoContato = 0;
    this.frustra = 0; this.quedas = []; this.progresso = -1; this.progressoT = 0;
    this.quadro = { t: -999, quem: '' }; this.salaAntes = null; this.escondidoAntes = false; this.pegadaAntes = { x: -99, z: -99 };
  }
  get recuando() { return this.fase === 'recuar'; }
  avisar(quem, pos, vel = { x: 0, z: 0 }) { this.quadro = { quem, x: pos.x, z: pos.z, vel, t: this.jogo.tempo }; this.ultimoContato = this.jogo.tempo; }
  // Presa tranquila e indo bem: hora de brincar com a cabeça dela.
  get frieza() { return lim(1 - this.frustra - this.tensao * 0.5, 0, 1); }
  novaVida() { this.quedas.push(this.jogo.tempo); this.fase = 'recuar'; this.faseT = 0; this.tensao = 0.2; this.quadro.t = -999; this.perfil.pegadas = []; this.salaAntes = null; }
  tick(dt) {
    if ((this.passoT += dt) < 0.25) return;
    const d = this.passoT, g = this.jogo, s = g.sentinela, m = g.mente, a = m.ameaca; this.passoT = 0;
    this.faseT += d; this.pistaT -= d; this.registrar(d);
    const sobe = a && a.intencao >= 0.9 ? lim(1 - a.dist / 18, 0, 1) * (a.ve ? 1 : 0.6) * (a.intencao > 2.5 ? 1.6 : 0.8) : 0;
    this.tensao = lim(this.tensao + d * (sobe > 0.02 ? sobe / 22 : -1 / 70), 0, 1);
    const fuga = m.perigo === 'fuga', antes = this.fase;
    if (antes === 'construir' && (this.tensao > 0.75 || fuga)) this.fase = 'pico';
    else if (antes === 'pico' && !fuga && this.faseT > 12 && (this.tensao > 0.75 || m.estresse > 0.8 || this.faseT > 45)) this.fase = g.absoluto ? 'construir' : 'recuar';
    else if (antes === 'recuar' && ((this.faseT > 35 && this.tensao < 0.35 && m.estresse < 0.6) || this.faseT > (g.absoluto ? 12 : 75))) this.fase = 'construir';
    if (this.fase !== antes) {
      this.faseT = 0; this.pistaT = this.fase === 'construir' ? 18 + g.rng() * 17 : 999;
      if (this.recuando && s.desperta && !g.focado() && (s.estado === 'patrulha' || s.estado === 'procurar')) { s.estado = 'patrulha'; s.alvo = g.pontoLivreEm(this.salaPatrulha()); }
    }
    if (this.fase === 'construir' && this.pistaT <= 0) {
      // Pista vaga: manda conferir uma sala VIZINHA, nunca a do jogador.
      this.pistaT = 28 + g.rng() * 22;
      const viz = g.vizinhas(g.salaDe(g.jogador)), p = viz.length && g.pontoLivreEm(g.sortear(viz));
      if (p && s.desperta && s.estado === 'patrulha') { s.alvo = p; s.espera = 0; }
    }
  }
  salaPatrulha() {
    const g = this.jogo, dele = g.salaDe(g.sentinela), minha = g.salaDe(g.jogador), viz = g.vizinhas(minha), calor = g.cerebro.calor;
    let melhor = null, nota = -1e9;
    for (const s of g.salasAlcancaveis()) {
      let n = g.rng() * 3 + (this.recuando ? 0 : (calor[s] || 0) * 0.9); const perto = s === minha || viz.includes(s);
      if (this.recuando) n -= perto ? 8 : 0;
      else if (s === minha) n -= 2.5;
      else if (perto) n += this.faseT < 40 ? -1.5 : 1.2 * (1 - this.tensao);
      if (!this.recuando) { const M = g.cerebro.crenca.concluir(); n += 4 * (M.salas[s] || 0) / (M.prob || 1) + 4 * (M.salas[s] || 0); } // onde ele calcula que você está
      if (s === dele) n -= 1.5;
      if (this.palpite?.sala === s && g.tempo < this.palpite.ate) n += 3.5; // conselho do Gemini
      if (n > nota) { nota = n; melhor = s; }
    }
    return melhor;
  }
  // Registra hábitos: rotas, corrida, esconderijos e pegadas. Também ajusta a pressão (dificuldade dinâmica).
  registrar(d) {
    const g = this.jogo, j = g.jogador, P = this.perfil;
    P.tempoTotal += d; if (j.correndo) P.tempoCorrendo += d; if (j.agachado) P.tempoAgachado += d;
    const sala = g.salaDe(j);
    if (sala !== this.salaAntes) { if (this.salaAntes) { const t = P.transicoes[this.salaAntes] ??= {}; t[sala] = (t[sala] || 0) + 1; } this.salaAntes = sala; }
    const esc = !!j.escondido;
    if (esc && !this.escondidoAntes) { P.escondeu++; P.esconderijos[j.escondido.id] = (P.esconderijos[j.escondido.id] || 0) + 1; }
    this.escondidoAntes = esc;
    if (!esc && d2(j, this.pegadaAntes) > 0.6) {
      this.pegadaAntes = { x: j.x, z: j.z }; P.pegadas.push({ x: j.x, z: j.z, t: g.tempo, forca: j.correndo ? 1 : j.agachado ? 0.3 : 0.6, de: j.id });
      if (P.pegadas.length > 160) P.pegadas.shift();
    }
    let alvo = 1 - Math.min(0.2, 0.07 * P.mortesSessao);
    if (g.tempo - this.ultimoContato > 180) alvo += 0.1;
    if (g.mente.estresse > 0.85) alvo -= 0.1;
    // FRUSTRAÇÃO do jogador: mortes seguidas e muito tempo sem avançar. Ele afrouxa para você não largar o jogo, e aperta quem está folgado.
    const pr = g.pegos() * 10 + g.portas.filter(p => p.perm).length; if (pr !== this.progresso) { this.progresso = pr; this.progressoT = g.tempo; } this.quedas = this.quedas.filter(t => g.tempo - t < 240);
    this.frustra += (lim(this.quedas.length * 0.3 + lim((g.tempo - this.progressoT - 150) / 300, 0, 0.5), 0, 1) - this.frustra) * Math.min(1, d * 0.2); alvo += 0.06 - 0.3 * this.frustra;
    this.pressao = g.absoluto ? 1.15 : lim(this.pressao + (alvo - this.pressao) * d * 0.1, 0.75, 1.2);
  }
  esquecer() { const s = this.perfil.mortesSessao; this.perfil = new Perfil(); this.perfil.mortesSessao = s; this.pesos.fill(0); }
  salvar() {
    const { pegadas, mortesSessao, ...perfil } = this.perfil;
    return { perfil, pesos: this.pesos.map(p => Math.round(p * 1000) / 1000) };
  }
}

export class CerebroVilao {
  constructor(jogo) {
    this.jogo = jogo; this.P = PERSONALIDADE; this.W = jogo.diretor.pesos; this.X = Array(NF).fill(0);
    this.mapas = new Map(); this.recentes = []; this.calor = {}; this.achados = new Set(); this.falsos = 0; this.barulho = false; this.medoArma = 0;
    this.conferidos = new Map(); this.feridas = []; this.portasVistas = new Map(); this.achou = 0; this.base = 0; this.vigor = 1;
    this.novaVida();
  }
  // Morreu e renasceu: ele esquece a posição e o plano, mas guarda o que aprendeu.
  novaVida() {
    for (const m of this.mapas.values()) m.nova();
    this.E = { raiva: 0, curiosidade: 0, frustracao: 0, satisfacao: 0, medo: 0 };
    this.O = { ve: false, semVer: 999, dist: 1e9, mirando: false, armado: false, vulneravel: false, sumiuPerto: false, pegada: null, luz: null, porta: null, ultimaPos: null, ultimaVel: { x: 0, z: 0 }, salaUltima: null };
    this.tatica = 'rondar'; this.anterior = 'rondar'; this.taticaT = 0; this.taticaMax = 40; this.pensarT = 0; this.repeticoes = 0; this.falhas = 0; this.emboscadaT = -999; this.recompensa = 0;
    this.plano = []; this.passoI = 0; this.passoT = 0; this.pensamento = ''; this.alerta = ''; this.supT = 0; this.paradoT = 0; this.posAntes = { x: 0, z: 0 };
    this.esquivaCd = 0; this.defesaT = 0; this.pegadaSeguida = -1; this.portasT = 0; this.luzAntes = true;
  }
  // Um mapa mental para cada pessoa que ele caça.
  get crenca() { const id = this.jogo.jogador.id ?? 0; let m = this.mapas.get(id); if (!m) this.mapas.set(id, m = new Crenca(this.jogo)); return m; }
  get fase() { return this.vigor > 0.66 ? 1 : this.vigor > 0.33 ? 2 : 3; }
  get passo() { return this.plano[this.passoI]; }
  proximo() { this.passoI++; this.passoT = 0; }
  soma(e, v) { this.E[e] = lim(this.E[e] + v, 0, 1); }

  // 9 OBSERVADOR: só sentidos, nada de trapaça.
  observar(dt, ve) {
    const g = this.jogo, s = g.sentinela, j = g.jogador, O = this.O, Di = g.diretor, t = g.tempo;
    for (const k in this.E) this.E[k] *= Math.exp(-dt / MEIA_VIDA[k]);
    for (const k in this.calor) this.calor[k] *= Math.exp(-dt / 240);
    this.esquivaCd -= dt; this.defesaT -= dt; this.taticaT += dt; O.ve = ve;
    if (ve) this.crenca.viu(j); for (const m of this.mapas.values()) if (!ve || m !== this.crenca) m.tick(dt);
    if (ve) {
      Object.assign(O, { semVer: 0, dist: d2(s, j), ultimaPos: { x: j.x, z: j.z }, ultimaVel: { x: j.vx || 0, z: j.vz || 0 }, salaUltima: g.salaDe(j), sumiuPerto: false });
      O.armado = Di.perfil.derrubou > 0 && !g.recargaKill;
      const dx = (s.x - j.x) / (O.dist || 1), dz = (s.z - j.z) / (O.dist || 1);
      O.mirando = !!j.terminal && O.armado && -Math.sin(j.yaw) * dx - Math.cos(j.yaw) * dz > 0.9; // encarando com o terminal aberto
      O.vulneravel = g.mente.caido;
    } else {
      const antes = O.semVer; O.semVer += dt; O.mirando = O.vulneravel = false;
      if (antes <= 0.4 && O.semVer > 0.4 && O.ultimaPos) O.sumiuPerto = g.armarios().some(e => d2(e, O.ultimaPos) < 4.5);
      if (O.semVer > 60) O.sumiuPerto = false;
      // 13 COLETIVO: a rede do datacenter (vigia.sh, sudo, alarme) conta onde algo aconteceu.
      const q = Di.quadro, idade = t - q.t;
      if (q.quem && q.quem !== 'bicudo' && idade < 10 && idade + 2 < O.semVer && d2(q, s) < 45) { O.ultimaPos = { x: q.x, z: q.z }; O.ultimaVel = q.vel; O.semVer = idade + 2; O.salaUltima = g.salaDe(q); this.crenca.pista(q, 0.8, 2); }
    }
    O.pegada = null;
    if (!ve) {
      const P = Di.perfil.pegadas;
      for (let i = P.length - 1; i >= 0 && t - P[i].t <= 45 && P[i].t > this.pegadaSeguida; i--)
        if (d2(P[i], s) < 1.2 + 2.3 * P[i].forca * (0.6 + 0.6 * this.P.curiosidade)) { const q = P.slice(i).filter(p => p.de === P[i].de); O.pegada = q[Math.min(q.length - 1, 8)]; break; }
    }
    const luz = j.lanterna && !j.escondido;
    O.luz = luz && !this.luzAntes && d2(s, j) < 15 && g.ve(s, j) ? { x: j.x, z: j.z } : null; this.luzAntes = luz;
    if ((this.portasT -= dt) <= 0) {
      this.portasT = 1; O.porta = null;
      g.portas.forEach(p => { if (d2(p, s) < 7) { if (this.portasVistas.get(p) === false && p.aberta && !ve && !s.forcou?.has(p)) O.porta = { x: p.x, z: p.z }; this.portasVistas.set(p, p.aberta); } });
    }
    if (!ve) { const q = O.luz || O.porta || O.pegada; if (q && this.pistaVista !== q) { this.crenca.pista(q, O.luz ? 0.8 : 0.45, O.luz ? 1.5 : 5); } this.pistaVista = q; }
    if (!ve) this.vigor = Math.min(1, this.vigor + dt * 0.004);
  }
  // 2 NEURAL: as 14 entradas da rede.
  entradas() {
    const O = this.O, E = this.E, D = this.jogo.diretor, H = D.perfil;
    this.X = [1, O.ve ? 1 : 0, Math.exp(-O.semVer / 10), O.ve ? lim(O.dist / 15, 0, 1) : 1, O.mirando ? 1 : 0, 1 - this.vigor, E.raiva, E.frustracao, E.curiosidade, D.tensao, H.habitoEsconder, H.habitoCorrer, H.habitoAtirar, D.recuando ? 1 : 0];
  }
  permitida(t) {
    const O = this.O, D = this.jogo.diretor, rec = D.recuando;
    if ((O.ve || O.semVer < 1.5) !== deContato(t)) return false;
    // Pista fresca: nada de se afastar dela para fingir, esperar ou armar outra coisa.
    if (this.jogo.focado() && (['enganar', 'esperar', 'emboscar', 'atormentar'].includes(t) || (t === 'interceptar' && O.semVer > 6))) return false;
    switch (t) {
      case 'rastrear': return !!(O.pegada || O.porta || O.luz);
      case 'interceptar': return !rec && !!O.salaUltima && O.semVer > 1.5 && O.semVer < 40;
      case 'emboscar': return !rec && this.crenca.concluir().prob > 0.25 && O.semVer > 6 && this.jogo.tempo - this.emboscadaT > 90 && (!!O.salaUltima || Object.values(this.calor).some(v => v > 0.3)); // precisa de um motivo para o lugar
      case 'vasculhar': return O.semVer < 90 && (O.sumiuPerto || D.perfil.habitoEsconder > 0.25);
      case 'esperar': return O.sumiuPerto && O.semVer < 40;
      case 'enganar': return O.sumiuPerto && O.semVer < 30;
      case 'atormentar': return !rec && this.crenca.concluir().prob > 0.2 && D.fase === 'construir' && D.tensao < 0.5 && O.semVer > 20 && !!O.salaUltima;
      case 'espreitar': return O.ve && O.dist > 5 && !O.vulneravel;
      case 'intimidar': return O.ve && O.dist > 4 && this.anterior !== 'intimidar';
      case 'flanquear': return O.dist > 5 && !!O.salaUltima;
      case 'recuar': return this.vigor < 0.45 || this.E.medo > 0.55;
      default: return true;
    }
  }
  nota(t) {
    const { P, E, O } = this, D = this.jogo.diretor, H = D.perfil, hE = H.habitoEsconder, hC = H.habitoCorrer, f3 = this.fase === 3, T = D.tensao, constr = D.fase === 'construir';
    switch (t) {
      case 'rondar': return 0.6 + (D.recuando ? 1.5 : 0);
      case 'rastrear': return 1.5 + E.curiosidade * 0.8 + P.curiosidade * 0.5;
      case 'interceptar': return 0.9 + hC * 1.2 + P.astucia * 0.7;
      case 'emboscar': return 0.3 + P.astucia * 0.8 + P.paciencia * 0.5 + (f3 ? 0.8 : 0) + hC * 0.5 + E.frustracao * 0.4;
      case 'vasculhar': return 1 + hE * 1.5 + E.frustracao * 0.5 + (O.sumiuPerto ? 0.8 : 0) + this.achados.size * 0.05;
      case 'esperar': return 0.5 + P.paciencia * 1.2 + hE * 0.9;
      case 'enganar': return -0.5 + P.astucia * 1.2 + hE * 0.7 - Math.min(this.achou, 3) * 0.1;
      case 'atormentar': return 0.2 + P.crueldade * 0.8 + (1 - T) * 0.4;
      case 'perseguir': return 1.4 + P.agressividade + E.raiva * 0.8 + (O.vulneravel ? 1.5 : 0) - (f3 ? 0.8 : 0) + (O.dist < 3.5 ? 2 : 0) + (this.anterior === 'espreitar' || this.anterior === 'intimidar' ? 1.2 : 0);
      case 'espreitar': return (this.anterior === 'espreitar' ? -1.5 * (1 + this.repeticoes) : 0) + 0.3 + P.paciencia * 0.6 + P.curiosidade * 0.4 + (constr ? (1 - T) * 0.9 : -1) - E.raiva;
      case 'intimidar': return 0.1 + P.crueldade * 0.7 + (constr ? 0.4 : -1) - E.raiva * 0.5;
      case 'flanquear': return 0.2 + P.astucia * 0.7 + (O.mirando ? 1 : 0) + H.habitoAtirar * 0.8 + this.medoArma * 0.2;
      default: return 0.5 + (1 - this.vigor) * 2 + E.medo * 1.5 + P.cautela;
    }
  }
  // 1 CENTRAL + 11 DECISÓRIO. Devolve true se trocou de tática.
  pensar(dt, forcar = false) {
    this.pensarT += dt;
    if (!forcar) {
      if (this.pensarT < 2.5) return false;
      this.pensarT = 0;
      if (this.tatica !== 'rondar' && this.tatica !== 'perseguir' && this.passo) return false;
    }
    this.pensarT = 0; this.entradas();
    if (this.permitida('recuar') && this.vigor < 0.25 && this.O.armado && this.tatica !== 'recuar') { this.trocar('recuar'); return true; }
    const ops = TATICAS.map((t, i) => ({ t, i })).filter(o => this.permitida(o.t));
    for (const o of ops) {
      o.n = this.nota(o.t) - (o.t === this.anterior ? 0.6 * this.falhas : 0) - (o.t === 'rondar' || o.t === 'perseguir' ? 0 : 0.35 * this.recentes.filter(t => t === o.t).length); // nada de repetir truque
      let aprendido = 0; for (let f = 0; f < NF; f++) aprendido += this.W[o.i * NF + f] * this.X[f];
      o.n += lim(aprendido, -0.8, 0.8); // o que aprendeu pesa, mas nunca apaga as outras táticas
    }
    const mx = Math.max(...ops.map(o => o.n)), temp = 0.35 + 0.4 * this.P.astucia;
    let soma = 0; for (const o of ops) soma += o.p = Math.exp((o.n - mx) / temp);
    let r = this.jogo.rng() * soma, esc = ops[0].t;
    for (const o of ops) { esc = o.t; if ((r -= o.p) <= 0) break; }
    if (esc === this.tatica && !forcar) return false;
    this.trocar(esc); return true;
  }
  trocar(t) {
    if (this.tatica !== 'rondar' || this.taticaT > 3) this.encerrar(0);
    this.repeticoes = t === this.anterior ? this.repeticoes + 1 : 0;
    if (this.tatica !== 'rondar') this.anterior = this.tatica;
    if (t === 'emboscar') this.emboscadaT = this.jogo.tempo;
    if (t !== 'rondar' && t !== 'perseguir') { this.recentes.push(t); if (this.recentes.length > 8) this.recentes.shift(); }
    this.tatica = t; this.taticaT = 0; this.recompensa = 0; this.alerta = ''; this.paradoT = 0;
    this.planejar(); this.pensamento = this.frase(); this.entradas();
  }
  // 12 APRENDIZAGEM: a recompensa da tática ajusta os pesos dela.
  encerrar(final) {
    const r = this.recompensa + final + (this.taticaT > 5 && this.recompensa <= 0 ? -0.2 : 0); this.recompensa = 0;
    if (r < -0.1) this.falhas++; else if (r > 0.3) this.falhas = 0;
    const vant = r - this.base; this.base += 0.1 * vant;
    const i = TATICAS.indexOf(this.tatica) * NF;
    for (let f = 0; f < NF; f++) this.W[i + f] = lim(this.W[i + f] + 0.04 * vant * this.X[f], -2, 2);
  }
  // CORTE DE CAMINHO: um ponto por onde a presa deve passar e aonde ele chega ANTES. Usa só a última posição e a direção que ele viu.
  corte(vel) {
    const g = this.jogo, s = g.sentinela, O = this.O, u = O.ultimaPos, v = u && Math.hypot(O.ultimaVel.x, O.ultimaVel.z); if (!v || v < 1.5) return null;
    const dela = g.passos(u), dele = g.passos(s, true), t = g.diretor.perfil.transicoes[O.salaUltima] || {}, total = Object.values(t).reduce((a, b) => a + b, 0) || 1; let m = null, nota = 0;
    for (const [k, a] of dela) { if (a < 3 || a > 11) continue; const b = dele.get(k); if (b === undefined || b < 2 || b * T / vel > a * T / 4.6 - 0.3) continue; const x = (k % LARG + 0.5) * T, z = (Math.floor(k / LARG) + 0.5) * T, d = Math.hypot(x - u.x, z - u.z) || 1, r = ((x - u.x) * O.ultimaVel.x + (z - u.z) * O.ultimaVel.z) / d / v; if (r < 0.3) continue; const n = r * 2 - a * 0.12 + 3 * (t[g.salaDe({ x, z })] || 0) / total; if (n > nota) { nota = n; m = { x, z }; } }
    return m;
  }
  // 4 ESTRATÉGICO + 14 GERATIVO: monta o plano com peças sorteadas e pontos aonde ele consegue ir.
  planejar() {
    const g = this.jogo, s = g.sentinela, O = this.O, D = g.diretor, H = D.perfil, R = (a, b) => a + g.rng() * (b - a);
    this.plano = []; this.passoI = 0; this.passoT = 0; this.taticaMax = 40; let ok = true;
    const add = (tipo, onde = null, seg = 0) => { if (/^(ir|avancar)/.test(tipo) && !onde) ok = false; this.plano.push({ tipo, onde, seg }); };
    const ferido = p => this.feridas.filter(f => d2(f, p) < 5).length;
    const alcanca = g.salasAlcancaveis(), dele = g.salaDe(s), viz = id => g.vizinhas(id).filter(v => alcanca.includes(v));
    const uso = e => H.esconderijos[e.id] || 0, rotas = e => g.alcanca(e.entrada);
    switch (this.tatica) {
      case 'rastrear': {
        const alvo = O.luz || O.pegada || O.porta; if (O.pegada) this.pegadaSeguida = g.tempo - 1;
        add('ir', { x: alvo.x, z: alvo.z }); add('encarar', { x: 2 * alvo.x - s.x, z: 2 * alvo.z - s.z }, R(1, 2)); this.taticaMax = 25; break;
      }
      case 'interceptar': {
        let prev = H.prever(O.salaUltima, dele);
        if (!prev || !alcanca.includes(prev)) {
          let m = -1e9; prev = O.salaUltima; const v = Math.hypot(O.ultimaVel.x, O.ultimaVel.z) || 1;
          for (const id of viz(O.salaUltima)) { const c = g.centroSala(id), d = d2(c, O.ultimaPos) || 1, n = ((c.x - O.ultimaPos.x) * O.ultimaVel.x + (c.z - O.ultimaPos.z) * O.ultimaVel.z) / d / v - ferido(c) * 0.5; if (n > m) { m = n; prev = id; } }
        }
        add('irRapido', this.corte(3.4) || g.pontoLivreEm(prev)); add('encarar', O.ultimaPos, R(1.5, 3)); add('parar', null, R(2, 4)); this.taticaMax = 35; break;
      }
      case 'emboscar': {
        let sala = H.prever(O.salaUltima, dele); const M = this.crenca.concluir(); if (!alcanca.includes(sala) && M.prob > 0.25) sala = H.prever(M.sala, dele) || M.sala;
        if (!alcanca.includes(sala)) sala = Object.entries(this.calor).filter(([k]) => k !== dele && alcanca.includes(k)).sort((a, b) => b[1] - a[1])[0]?.[0] || g.sortear(viz(dele));
        const centro = sala && g.centroSala(sala); let ponto = null, m = -1e9;
        for (let k = 0; k < 18 && centro; k++) {
          const p = g.pontoLivreEm(sala); if (!p) break;
          const n = (g.iluminado(p) ? -3 : 2) - Math.abs(d2(p, centro) - 3.5) / 1.5 + g.rng() * 0.5 + (g.ve(p, centro) ? 1.5 : 0); if (n > m) { m = n; ponto = p; }
        }
        add('irSilencioso', ponto); add('esconder'); if (g.rng() < 0.5) add('apagar', ponto, 45);
        add('encarar', centro, 14 + 24 * this.P.paciencia); add('mostrar'); this.taticaMax = 120; break;
      }
      case 'vasculhar': {
        const ref = O.ultimaPos || s;
        const cs = g.armarios().filter(e => d2(e, ref) <= 14 && !(g.tempo - (this.conferidos.get(e) ?? -999) < 90) && rotas(e))
          .map(e => ({ e, n: -d2(e, ref) / 4 + uso(e) * 1.5 + (this.achados.has(e) ? 2 : 0) + g.rng() * 0.5 })).sort((a, b) => b.n - a.n).slice(0, 4);
        for (const { e } of cs) { add('ir', e.entrada); add('escutar', e, 2.4); }
        this.taticaMax = 70; break;
      }
      case 'esperar': case 'enganar': {
        const e = g.armarios().filter(q => d2(q, O.ultimaPos) < 6 && rotas(q)).sort((a, b) => (d2(a, O.ultimaPos) / 2 - uso(a)) - (d2(b, O.ultimaPos) / 2 - uso(b)))[0];
        if (!e) { ok = false; break; }
        const vig = g.celulasAlcancaveis().filter(p => d2(p, e) > 3 && d2(p, e) < 6.5 && g.ve(p, e.entrada)), vigia = g.sortear(vig) || e.entrada;
        if (this.tatica === 'enganar') {
          const longe = viz(g.salaDe(e)).map(id => g.pontoLivreEm(id)).filter(Boolean).sort((a, b) => d2(b, e) - d2(a, e))[0];
          add('ir', longe); add('esconder'); add('parar', null, R(7, 14)); add('irSilencioso', vigia); add('encarar', e, R(12, 25)); this.taticaMax = 100;
        } else { add('irSilencioso', vigia); add('esconder'); add('encarar', e, 20 + 70 * this.P.paciencia); this.taticaMax = 130; }
        add('mostrar'); add('ir', e.entrada); add('escutar', e, 2.4); break;
      }
      case 'atormentar': {
        add('irSilencioso', g.pontoLivreEm(g.sortear(viz(O.salaUltima))));
        for (let i = 2 + Math.floor(g.rng() * 2); i > 0; i--) { const q = Math.floor(g.rng() * 3); add(['bater', 'gritar', 'apagar'][q], null, 8); add('parar', null, R(2, 5)); }
        add('ir', g.pontoLivreEm(dele)); this.taticaMax = 60; break;
      }
      case 'espreitar': add('seguir', null, R(6, 14)); this.plano[0].longe = R(6, 9); this.taticaMax = 20; break;
      case 'intimidar': {
        add('encarar', O.ultimaPos, R(1.2, 2)); add('gritar'); add('avancar', O.ultimaPos, R(1.5, 2.5)); add('encarar', O.ultimaPos, R(1.5, 3));
        const v = g.sortear(viz(dele)); if (v) add('ir', g.pontoLivreEm(v)); this.taticaMax = 25; break;
      }
      case 'flanquear': {
        const v = viz(O.salaUltima).filter(id => id !== dele).map(id => { const c = g.centroSala(id); return { id, n: -d2(c, s) / 8 - ferido(c) + g.rng() }; }).sort((a, b) => b.n - a.n)[0];
        add('irRapido', v && g.pontoLivreEm(v.id)); add('irRapido', O.ultimaPos); this.taticaMax = 30; break;
      }
      case 'recuar': {
        const perto = O.salaUltima ? [O.salaUltima, ...g.vizinhas(O.salaUltima)] : [], ref = O.ultimaPos || s;
        const v = alcanca.filter(id => !perto.includes(id)).map(id => { const c = g.centroSala(id); return { id, n: d2(c, ref) / 10 - d2(c, s) / 15 + g.rng() * 0.3 }; }).sort((a, b) => b.n - a.n)[0];
        add('irRapido', v && g.pontoLivreEm(v.id)); add('esconder'); add('parar', null, R(10, 18)); add('mostrar'); this.taticaMax = 60; break;
      }
    }
    if (!ok) this.plano = [];
  }
  // 15 SUPERVISOR: aborta plano concluído, longo demais, preso, ou contra o Diretor.
  supervisionar(dt) {
    const s = this.jogo.sentinela, p = this.passo;
    if (!p) { this.alerta = 'plano concluído'; return true; }
    // Parado esperando e o mapa mental aponta para outro lugar: larga a espera e age.
    if (this.taticaT > 8 && /^(encarar|parar)$/.test(p.tipo) && ['emboscar', 'esperar', 'enganar'].includes(this.tatica)) { const M = this.crenca.concluir(); if (M.prob > 0.3 && M.pos && d2(M.pos, s) > 13) { this.alerta = 'ouvi em outro lugar'; return true; } }
    if (this.taticaT > this.taticaMax) { this.alerta = 'tática longa demais'; return true; }
    if (this.jogo.diretor.recuando && ['interceptar', 'atormentar', 'espreitar', 'intimidar', 'emboscar'].includes(this.tatica)) { this.alerta = 'Diretor: deixar respirar'; return true; }
    if ((this.supT += dt) >= 1) {
      this.paradoT = /^ir/.test(p.tipo) && d2(s, this.posAntes) < 0.3 * this.supT ? this.paradoT + this.supT : 0;
      this.posAntes = { x: s.x, z: s.z }; this.supT = 0;
      if (this.paradoT > 6) { this.alerta = 'preso: reorganizando'; this.paradoT = 0; this.recompensa -= 0.3; return true; }
    }
    return false;
  }
  // Eventos: emoção + memória + recompensa.
  aoVer() { this.soma('satisfacao', 0.3); this.E.frustracao *= 0.5; this.E.curiosidade *= 0.5; if (!deContato(this.tatica)) this.recompensa += 1.5; this.falhas = 0; }
  aoPerder() { this.soma('frustracao', 0.25); this.soma('raiva', 0.1); this.recompensa -= 0.4; }
  aoPegar() { this.soma('satisfacao', 0.6); this.E.raiva *= 0.6; this.recompensa += 2.5; this.encerrar(0); }
  aoSerFerido(onde, q) {
    this.vigor = Math.max(0, this.vigor - q); this.soma('raiva', q * (1.5 - this.P.cautela)); this.soma('medo', q * (0.5 + this.P.cautela * 2)); this.recompensa -= q * 4; this.medoArma++;
    if (!this.feridas.some(f => d2(f, onde) < 3)) { this.feridas.push({ x: onde.x, z: onde.z }); if (this.feridas.length > 10) this.feridas.shift(); }
  }
  aoAchar(e) { this.achou++; this.achados.add(e); this.E.satisfacao = 1; this.E.frustracao = 0; this.recompensa += 2; }
  aoIscaFalsa() { this.falsos++; this.soma('frustracao', 0.15); this.soma('raiva', 0.05); this.recompensa -= 0.3; }
  // 7 TÁTICO
  get multVel() { return lim(1 + 0.12 * this.E.raiva - 0.1 * this.E.medo + (this.fase === 2 ? 0.08 : this.fase === 3 ? -0.05 : 0), 0.7, 1.3) * this.jogo.diretor.pressao; }
  get multAudicao() { return (1 + 0.3 * this.E.curiosidade + 0.15 * this.E.raiva) * (0.85 + 0.15 * this.jogo.diretor.pressao); }
  querEsquivar(dt) {
    if (!this.O.mirando || this.esquivaCd > 0 || this.O.dist > 14) return false;
    if (this.jogo.rng() > (0.35 + 0.25 * (this.fase - 1) + 0.4 * this.E.medo + 0.3 * this.P.cautela) * dt) return false;
    this.esquivaCd = (6 + this.jogo.rng() * 4) / this.jogo.diretor.pressao; this.defesaT = 1.2; return true;
  }
  get protege() { return this.defesaT > 0 || (this.O.mirando && this.jogo.rng() < 0.15 + 0.3 * this.P.cautela + 0.2 * (this.fase - 1)); }
  frase() { return this.jogo.sortear(FRASES[this.tatica]) + (this.E.raiva > 0.6 ? ' (furioso)' : this.E.frustracao > 0.6 ? ' (frustrado)' : ''); }
  get emocao() { const [k, v] = Object.entries(this.E).sort((a, b) => b[1] - a[1])[0]; return v < 0.1 ? 'frio' : `${k} ${Math.round(v * 100)}%`; }
}
