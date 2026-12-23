// Regras da fase 2, sem tela: energia, portas, câmeras e o caminho de cada personagem até você.
export const SEG_HORA = 42, HORAS = 6, NOITES = 3, RECARGA_SIRENE = 18;
export const GASTO = { base: 0.13, porta: 0.27, luz: 0.24, camera: 0.13, roendo: 0.55, sirene: 1.5, batida: 0.5, corrida: 4 };
export const NIVEIS = [{ bicudo: 5, dog: 4, rato: 4 }, { bicudo: 7, dog: 6, rato: 6 }, { bicudo: 11, dog: 11, rato: 12 }];
const FOLGA = [14, 11.5, 7.5]; // segundos com a porta aberta antes de alguém entrar
export const NOMES = { bicudo: 'Bicudo', dog: 'Dog', rato: 'Rato' };
const CASA = { bicudo: 'ninho', dog: 'palco', rato: 'brinquedos' };
export const ladoDe = s => (/_e$/.test(s) ? 'e' : /_d$/.test(s) ? 'd' : null);

export class Vigia {
  constructor(noite = 1, rng = Math.random) {
    this.noite = noite; this.rng = rng; this.tempo = 0; this.energia = 100; this.estado = 'jogando'; this.eventos = [];
    this.portas = { e: false, d: false }; this.luzes = { e: false, d: false }; this.monitor = false; this.camera = 'palco'; this.sirene = 0; this.interferencia = 0; this.apagao = null;
    this.gente = Object.fromEntries(Object.keys(CASA).map((id, i) => [id, { id, sala: CASA[id], ponto: 0, t: 7 + i * 4, humor: 0, exposta: 0, barrado: 0, bate: 0 }]));
  }
  avisa(tipo, d = {}) { this.eventos.push({ tipo, ...d }); }
  get hora() { return Math.min(HORAS, Math.floor(this.tempo / SEG_HORA)); }
  get uso() { return 1 + this.portas.e + this.portas.d + this.luzes.e + this.luzes.d + this.monitor; }
  get roendo() { return this.gente.rato.sala === 'geradores'; }
  nivel(id) { return Math.min(20, NIVEIS[this.noite - 1][id] + Math.max(0, this.hora - 1)); }
  vendo(sala) { return this.monitor && this.camera === sala; }
  naPorta(lado) { return Object.values(this.gente).find(g => g.sala === 'porta_' + lado) || null; }
  ladoLivre(lado, menos) { return !Object.values(this.gente).some(g => g !== menos && ladoDe(g.sala) === lado); }

  // ---- O que o jogador pode fazer
  get pode() { return this.estado === 'jogando' && !this.apagao; }
  porta(lado) { if (!this.pode || this.monitor) return; this.portas[lado] = !this.portas[lado]; this.avisa('porta', { lado, fechada: this.portas[lado] }); }
  luz(lado) {
    if (!this.pode || this.monitor) return; const liga = !this.luzes[lado]; this.luzes.e = this.luzes.d = false; this.luzes[lado] = liga;
    this.avisa('luz', { lado, liga, quem: liga ? this.naPorta(lado)?.id : null });
  }
  alternarMonitor() { if (!this.pode) return; this.monitor = !this.monitor; this.luzes.e = this.luzes.d = false; this.avisa('monitor', { aberto: this.monitor }); }
  verCamera(id) { if (!this.pode || !this.monitor || id === this.camera) return; this.camera = id; this.avisa('camera', { id }); }
  // A sirene enxota quem estiver na câmera aberta. O Dog não liga.
  tocarSirene() {
    if (!this.pode || !this.monitor || this.sirene > 0) return false;
    this.sirene = RECARGA_SIRENE; this.energia = Math.max(0, this.energia - GASTO.sirene); const fugiu = [];
    for (const g of Object.values(this.gente)) {
      if (g.sala !== this.camera || g.id === 'dog') continue;
      if (g.id === 'rato') { if (g.sala === 'geradores' || g.ponto > 0) { this.voltar(g); fugiu.push(g.id); } }
      else if (g.sala !== CASA.bicudo) { this.ir(g, ladoDe(g.sala) === 'd' ? 'refeitorio' : g.sala === 'corr_e' ? 'servidores' : 'ninho'); g.t = 9; fugiu.push(g.id); }
    }
    this.avisa('sirene', { fugiu, dog: this.gente.dog.sala === this.camera }); return true;
  }

  // ---- Movimento
  ir(g, sala) {
    const de = g.sala; g.sala = sala; g.ponto = 0; g.exposta = g.barrado = g.bate = 0;
    if (this.vendo(de) || this.vendo(sala)) this.interferencia = 1.1;
    this.avisa('moveu', { quem: g.id, de, para: sala, lado: ladoDe(sala) });
  }
  voltar(g) { this.ir(g, CASA[g.id]); g.t = 9 + this.rng() * 6; g.humor = 0; }
  sorteia(g) { return this.rng() * 20 < this.nivel(g.id); }
  escolher(op) { return op[Math.floor(this.rng() * op.length)]; }
  passoDe(g) {
    const varias = this.noite > 1;
    if (g.id === 'bicudo') return { ninho: varias ? ['servidores', 'servidores', 'refeitorio'] : ['servidores'], servidores: ['corr_e'], refeitorio: ['corr_d'], corr_e: ['porta_e'], corr_d: ['porta_d'] }[g.sala];
    return { palco: ['refeitorio'], refeitorio: varias ? ['corr_d', 'corr_d', 'servidores'] : ['corr_d'], servidores: ['corr_e'], corr_e: ['porta_e'], corr_d: ['porta_d'] }[g.sala];
  }
  andar(g, dt) {
    if (g.sala.startsWith('porta_')) return this.esperar(g, dt);
    if (g.id === 'dog' && this.vendo(g.sala)) return; // olhado, ele não se mexe
    if ((g.t -= dt) > 0) return;
    g.t = 4.4 + this.rng() * 1.6;
    if (!this.sorteia(g)) return;
    if (g.ponto === 0 && this.rng() < 0.55) { g.ponto = 1; return; } // chega mais perto dentro da mesma sala
    const para = this.escolher(this.passoDe(g)), lado = ladoDe(para);
    if (lado && !this.ladoLivre(lado, g)) return;
    this.ir(g, para);
    if (para.startsWith('porta_')) this.avisa('chegou', { quem: g.id, lado });
  }
  esperar(g, dt) {
    const lado = ladoDe(g.sala);
    if (this.portas[lado]) {
      g.barrado += dt; g.bate -= dt; g.exposta = Math.max(0, g.exposta - dt);
      if (g.bate <= 0) { g.bate = 2.6 + this.rng(); this.energia = Math.max(0, this.energia - GASTO.batida); this.avisa('bateu', { quem: g.id, lado }); }
      if (g.barrado > 6 + this.rng() * 5) { this.avisa('desistiu', { quem: g.id, lado }); this.voltar(g); }
    } else if ((g.exposta += dt) > FOLGA[this.noite - 1]) this.pegar(g.id, lado);
  }
  // Rato: acorda em três passos, rói os cabos nos geradores e, se ninguém o enxotar, dispara para uma porta.
  andarRato(g, dt) {
    if (g.sala === 'brinquedos') {
      if (this.vendo('brinquedos')) { g.t += dt * 0.6; }
      if ((g.t -= dt) > 0) return; g.t = 5 + this.rng() * 2;
      if (!this.sorteia(g)) return;
      if (g.ponto < 2) g.ponto++; else { this.ir(g, 'geradores'); g.t = 26 - this.noite * 3; this.avisa('roendo'); }
    } else if (g.sala === 'geradores') {
      if ((g.t -= dt) > 0) return;
      const lados = ['e', 'd'].filter(l => this.ladoLivre(l, g)); if (!lados.length) { g.t = 3; return; }
      const lado = this.escolher(lados); this.ir(g, 'corr_' + lado); g.t = 4.6 - this.noite * 0.4; this.avisa('corrida', { lado });
    } else if ((g.t -= dt) <= 0) {
      const lado = ladoDe(g.sala);
      if (!this.portas[lado]) return this.pegar('rato', lado);
      this.energia = Math.max(0, this.energia - GASTO.corrida); this.avisa('trombou', { lado }); this.voltar(g);
    }
  }
  pegar(quem, lado) { if (this.estado !== 'jogando') return; this.estado = 'morte'; this.monitor = false; this.luzes.e = this.luzes.d = false; this.avisa('morte', { quem, lado }); }

  atualizar(dt) {
    if (this.estado !== 'jogando') return;
    const h = this.hora; this.tempo += dt; this.sirene = Math.max(0, this.sirene - dt); this.interferencia = Math.max(0, this.interferencia - dt);
    if (this.hora !== h) this.avisa('hora', { hora: this.hora });
    if (this.tempo >= SEG_HORA * HORAS) { this.estado = 'venceu'; this.monitor = false; this.avisa('venceu'); return; }
    if (this.apagao) {
      const a = this.apagao; a.t += dt;
      if (a.fase === 0 && a.t > a.chega) { a.fase = 1; this.avisa('olhos', { quem: a.quem, lado: a.lado }); }
      else if (a.fase === 1 && a.t > a.fim) this.pegar(a.quem, a.lado);
      return;
    }
    const G = GASTO, abertas = this.portas.e + this.portas.d;
    this.energia -= dt * (G.base + G.porta * abertas + G.luz * (this.luzes.e + this.luzes.d) + G.camera * this.monitor + G.roendo * this.roendo);
    if (this.energia <= 0) {
      this.energia = 0; this.portas.e = this.portas.d = this.luzes.e = this.luzes.d = this.monitor = false;
      const chega = 5 + this.rng() * 5; this.apagao = { t: 0, fase: 0, quem: this.escolher(['bicudo', 'dog']), lado: this.escolher(['e', 'd']), chega, fim: chega + 6 + this.rng() * 8 }; this.avisa('apagao'); return;
    }
    this.andar(this.gente.bicudo, dt); this.andar(this.gente.dog, dt); this.andarRato(this.gente.rato, dt);
  }
}
