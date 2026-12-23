// Os cérebros da protagonista, portados do DEADONSHIFT_UE5 (MeninaPercepcao, LexyMente, LexyPanico).
//  REFLEXO: o que ela vê, ouve e lembra   EMOÇÃO: estresse, adrenalina, coragem, costume, lugares
//  RAZÃO: aprende, decide e pensa         PÂNICO: coração, respiração e o corpo que sabota
// Só reage ao que percebe; nunca tira o controle do jogador.
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tabela = (t, n) => { const i = Math.min(3, Math.floor(n)); return mix(t[i], t[i + 1], n - i); };
export const INTENCOES = { prosseguir: 'seguir em frente', observar: 'observar', fugir: 'FUGIR', esconder: 'ESCONDER', enfrentar: 'ENFRENTAR', respirar: 'respirar', recarregar: 'recarregar a lanterna' };

export class Mente {
  constructor(jogo) {
    this.jogo = jogo; this.saber = {}; this.lugares = []; this.coragem = 0.45; this.costume = 0; this.cd = {}; this.viuAntes = false;
    this.t = 0; this.estresse = 0.1; this.novaVida();
  }
  novaVida() {
    this.ameaca = null; this.perigo = 'calma'; this.perigoT = 0; this.urgencia = 0; this.adrenalina = 0; this.ar = 1; this.prende = false; this.respiracao = 0.2; this.suspiroT = 99;
    this.intencao = 'prosseguir'; this.refugio = null; this.pensCd = 6; this.sustoCd = 3; this.sustoT = 99; this.sustoForca = 0;
    this.panico = 0.08 + 0.3 * this.estresse; this.nivel = 0; this.bpm = 72; this.pulso = 0; this.batFase = 0; this.respHz = 0.3; this.soluco = 0; this.solucoT = 99; this.proxSoluco = 4;
    this.conflito = null; this.conflitoT = 0; this.conflitoDur = 0; this.multVel = 1; this.baixa = 0; this.curva = 0; this.caido = false;
    this.percT = 0; this.razaoT = 0; this.refT = 0; this.portaT = 99; this.correT = 99; this.luzT = 99; this.calmaT = 0; this.eraFuga = false; this.fugaEscondida = false; this.intAntes = 0;
    this.corridaT = 0; this.paradoT = 0; this.vAntes = 0; this.queriaCorrer = false; this.proxJoelho = 6; this.proxQueda = 9; this.quedaCd = 8; this.peCd = 0; this.ultPausa = null;
  }
  get tremor() { return lim(0.75 * this.estresse + 0.35 * this.adrenalina - 0.45 * this.coragem); }
  sabe(f) { return (this.saber[f] || 0) >= 1; }
  aprende(f) { const antes = this.sabe(f); this.saber[f] = Math.min(1, (this.saber[f] || 0) + 0.5); return !antes && this.sabe(f); }
  pensar(chave, texto, espera = 90, urgente = false) {
    if ((this.cd[chave] || 0) > this.t || (!urgente && this.pensCd > 0)) return;
    this.cd[chave] = this.t + espera; this.pensCd = 16; this.jogo.emitir('pensamento', { texto: `(${texto})`, seg: lim(1.6 + 0.06 * texto.length, 2.5, 5) });
  }
  lugar(p, dor, paz) {
    const l = this.lugares.find(q => d2(q, p) < 6);
    if (l) { l.dor = lim(l.dor + dor); l.paz = lim(l.paz + paz); return; }
    if (dor > 0 || paz > 0) { this.lugares.push({ x: p.x, z: p.z, dor: Math.max(0, dor), paz: Math.max(0, paz) }); if (this.lugares.length > 40) this.lugares.shift(); }
  }
  aoMorrer() { this.lugar(this.jogo.jogador, 0.7, -0.5); this.estresse = lim(this.estresse + 0.24, 0, 0.7); this.coragem = Math.max(0.05, this.coragem - 0.12); }
  aoVencer() { this.coragem = lim(this.coragem + 0.12); this.estresse = lim(this.estresse - 0.08); this.costume = lim(this.costume + 0.2); this.pensar('venci', 'Caiu... Eu consegui. Agora sai daqui.', 80); }
  aoPorta() { this.portaT = 0; }

  tick(dt) {
    if (dt <= 0) return;
    this.t += dt; this.pensCd -= dt; this.sustoCd -= dt; this.sustoT += dt; this.perigoT += dt; this.suspiroT += dt; this.portaT += dt;
    const j = this.jogo.jogador; this.correT = j.correndo ? 0 : this.correT + dt; this.luzT = j.lanterna ? 0 : this.luzT + dt;
    if ((this.percT += dt) >= 0.15) { this.perceber(this.percT); this.percT = 0; }
    this.emocao(dt); this.corpo(dt);
    if ((this.razaoT += dt) >= 0.25) { this.razaoT = 0; this.razao(); }
  }

  // ---- REFLEXO
  perceber(dt) {
    const g = this.jogo, j = g.jogador, s = g.sentinela; let A = this.ameaca;
    if (A) { A.semVer += dt; A.ve = A.ouve = false; A.certeza -= dt / (A.intencao > 2.5 ? 16 : 9); if (A.certeza <= 0) A = this.ameaca = null; }
    const d = d2(s, j), real = !s.desperta ? -1 : s.estado === 'perseguir' || s.estado === 'abrir' || s.gritando > 0 ? 3 : s.estado === 'investigar' || s.estado === 'procurar' ? 2 : s.estado === 'atordoada' ? 0.6 : 1;
    if (real >= 0 && d < 24) {
      const dx = (s.x - j.x) / (d || 1), dz = (s.z - j.z) / (d || 1), frente = -Math.sin(j.yaw) * dx - Math.cos(j.yaw) * dz;
      // No escuro ela enxerga os olhos dele, a não ser que ele esteja emboscado com os olhos apagados.
      const visivel = s.forro ? false : !s.oculto || (j.lanterna && d < 12 && frente > 0.8) || g.iluminado(s), ve = frente > -0.26 && visivel && g.ve(j, s);
      let alc = s.vel > 2.5 ? 15 : s.vel > 0.25 ? 8 * (s.passoVol < 0.5 ? 0.4 : 1) : 0;
      if (real > 2.5) alc = Math.max(alc, s.vel ? 11 : 3); if (j.correndo) alc *= 0.7; if (real >= 1 && !s.oculto) alc = Math.max(alc, 4);
      const ouve = !ve && d < alc;
      if (ve || ouve) {
        const nova = !A; if (!A) A = this.ameaca = { x: s.x, z: s.z, dist: d, intencao: 0, certeza: 0, semVer: 999, aproxima: 0, cacaT: 0 };
        const intA = A.intencao, semVerA = A.semVer;
        A.aproxima = nova ? 0 : mix(A.aproxima, lim((A.dist - d) / dt, -6, 8), 0.35); A.dist = d; A.ve = ve; A.ouve = ouve;
        A.intencao = ve ? real : real > 2.5 ? Math.max(d < 5 ? 3 : 2, A.intencao) : Math.max(1, A.intencao);
        if (real > 2.5 && A.intencao > 2.5) A.cacaT = 4; else if (A.cacaT > 0 && real > 0.9) A.intencao = 3;
        if (real <= 2.5) A.cacaT -= dt;
        A.certeza = ve ? 1 : Math.max(A.certeza, 0.6);
        const k = ve || nova ? 1 : 0.25; A.x = mix(A.x, s.x, k); A.z = mix(A.z, s.z, k); if (ve) A.semVer = 0;
        if (ve && !this.viuAntes) { this.viuAntes = true; }
        const surgiu = ve && semVerA > 8 && d < 6 && real >= 1, virou = ve && intA < 2.5 && real > 2.5 && d < 9 && !nova;
        if ((surgiu || virou) && this.sustoCd <= 0) this.assustar(virou || d < 3.5 ? 1 : 0.75, d);
        // Aprende causa e efeito: o que eu fiz logo antes de ele mudar?
        if (ve && this.intAntes < 1.8 && A.intencao >= 1.8) {
          if (this.portaT < 4) { if (this.aprende('porta')) this.pensar('s_porta', 'A porta chama ele. Cada porta aberta custa caro.', 999, true); }
          else if (this.correT < 2.5) { if (this.aprende('corrida')) this.pensar('s_corrida', 'Ele ouviu meus passos. Correr me entrega.', 999, true); }
          else if (this.luzT < 0.5 && this.aprende('luz')) this.pensar('s_luz', 'Foi a lanterna. Ele vê a luz antes de me ver.', 999, true);
        }
        if (this.intAntes === 0.6 && A.intencao > 0.9 && this.aprende('levanta')) this.pensar('s_levanta', 'Ele sempre levanta. Derrubar só compra tempo.', 999, true);
        this.intAntes = A.intencao;
      }
    }
    this.urgencia = 0; let p = 'calma';
    if (A) {
      const perto = lim((19 - A.dist) / 15); let u = (0.12 + 0.22 * A.intencao) * perto;
      if (A.intencao > 1.5 && A.aproxima > 0.2) u = Math.max(u, lim(1.15 - A.dist / A.aproxima / 8));
      if (A.intencao > 2.5 && A.semVer < 3) u = Math.max(u, mix(0.55, 1, perto));
      this.urgencia = lim(u) * lim(A.certeza);
      p = A.intencao > 2.5 && (A.semVer < 5 || A.ouve) ? 'fuga' : A.semVer < 4 && A.intencao >= 0.9 && A.dist < 15 ? 'espreita' : A.certeza > 0.08 ? 'alerta' : 'calma';
    }
    if (p !== this.perigo) { this.perigo = p; this.perigoT = 0; }
  }
  assustar(forca, dist) {
    this.sustoCd = 7; this.sustoT = 0;
    const e = mix(1, 0.35, this.costume) * mix(1.15, 0.8, this.coragem) * mix(0.9, 1.2, this.estresse); this.costume = lim(this.costume + 0.16);
    this.estresse = lim(this.estresse + 0.16 * e); this.adrenalina = lim(this.adrenalina + 0.35 * e); this.sustoForca = forca * lim(e, 0.3, 1.25);
    this.panico = lim(this.panico + 0.14 * this.sustoForca); this.bpm = Math.max(this.bpm, mix(110, 160, lim(this.sustoForca)));
    this.jogo.emitir('susto', { forca: this.sustoForca });
  }

  // ---- EMOÇÃO
  emocao(dt) {
    const g = this.jogo, j = g.jogador, p = this.perigo, A = this.ameaca, fuga = p === 'fuga', esc = !!j.escondido, escuro = !j.lanterna && !g.iluminado(j);
    const alvo = { fuga: 1, espreita: 0.6, alerta: 0.32, calma: 0 }[p];
    this.adrenalina += ((fuga ? 1 : 0) - this.adrenalina) * Math.min(1, dt * (fuga ? 1.2 : 0.09));
    if (alvo > this.estresse) this.estresse += dt * (alvo - this.estresse) * (0.1 + 0.1 * this.urgencia) * mix(1.2, 0.8, this.coragem);
    else this.estresse = Math.max(escuro ? 0.22 : 0.06, this.estresse - dt * (esc ? 1 / 45 : 1 / 90) * (!escuro && !j.andando ? 1.8 : 1));
    if (escuro) this.estresse += dt * 0.006;
    this.dor = 0; let paz = 0;
    for (const l of this.lugares) { const k = lim(1 - d2(l, j) / 9); this.dor = Math.max(this.dor, l.dor * k); paz = Math.max(paz, l.paz * k); if (p === 'calma' && k > 0.3) l.dor = Math.max(0, l.dor - dt / 240); }
    if (p === 'calma') this.estresse += dt * (0.03 * this.dor * (this.estresse < 0.6) - 0.012 * paz);
    this.estresse = lim(this.estresse);
    if (fuga) this.lugar(j, dt * 0.02, -dt * 0.02); else if (esc && p === 'calma') this.lugar(j, -dt * 0.02, dt * 0.03);
    this.costume = Math.max(0, this.costume - dt / 420); this.coragem += (0.45 - this.coragem) * dt / 300;
    if (fuga) { this.eraFuga = true; if (esc) this.fugaEscondida = true; }
    this.calmaT = (p === 'calma' || p === 'alerta') && !(A && A.dist < 9 && A.intencao > 0.9) ? this.calmaT + dt : 0;
    if (this.eraFuga && this.calmaT > 2) {
      this.coragem = lim(this.coragem + 0.05);
      if (this.fugaEscondida && this.aprende('esconde')) this.pensar('s_esconde', 'Quando eu me escondo antes de ele me ver... ele perde o rastro.', 999, true);
      else this.pensar('escapei', 'Acho que foi embora. Calma. Respira.', 70);
      this.eraFuga = this.fugaEscondida = false;
    }
    // Escondida com ele perto, prende o ar; se acaba, suspira alto e ele pode ouvir.
    this.prende = esc && !!A && A.dist < 6.5 && this.ar > 0 && this.suspiroT > 2.5;
    this.ar = lim(this.ar + dt * (this.prende ? -1 / mix(15, 7, this.estresse) : 1 / 6));
    if (this.prende && this.ar <= 0.02) { this.ar = 0; this.suspiroT = 0; g.emitir('suspiro'); this.pensar('ar', 'Não aguento mais prender o ar...', 40, true); }
    this.respiracao = this.prende ? 0 : this.suspiroT < 2.5 ? 1 : lim(0.15 + 0.5 * this.estresse + 0.5 * (j.ofego || 0));
  }

  // ---- RAZÃO
  razao() {
    const g = this.jogo, j = g.jogador, A = this.ameaca, p = this.perigo, esc = !!j.escondido, espreita = p === 'espreita', fuga = p === 'fuga', D = A ? A.dist : 99;
    if ((this.refT += 0.25) > 0.9) { this.refT = 0; this.refugio = (espreita || fuga) && !esc ? this.procurarRefugio() : null; }
    const escuro = !j.lanterna && !g.iluminado(j), pronto = g.sentinela.desperta && !g.recargaKill;
    const v = {
      prosseguir: 0.2, observar: espreita ? 0.75 : p === 'alerta' ? 0.4 : 0, fugir: fuga ? 0.7 + 0.2 * this.urgencia : 0,
      esconder: esc && p !== 'calma' ? 1 : this.refugio ? 0.45 + (A && !A.ve ? 0.4 : 0) + 0.15 * this.sabe('esconde') : 0,
      enfrentar: pronto && A?.ve ? 0.35 + 0.6 * this.coragem + 0.25 * !!j.terminal - 0.25 * (D < 2.5) : 0,
      respirar: (p === 'calma' || p === 'alerta') && this.estresse > 0.4 ? 0.35 + 0.4 * this.estresse : 0,
      recarregar: p === 'calma' && j.bateria < 0.25 ? 0.6 : 0,
    };
    v[this.intencao] += 0.12; this.intencao = Object.keys(v).reduce((a, b) => (v[b] > v[a] ? b : a), this.intencao);
    const i = this.intencao;
    if (i === 'esconder' && this.refugio && !esc) this.pensar('refugio', 'Ali... dá pra me esconder ali.', 35);
    else if (espreita && this.sabe('luz') && j.lanterna) this.pensar('r_luz', 'Apaga a lanterna. Apaga.', 40);
    else if (espreita && this.sabe('corrida') && j.correndo) this.pensar('r_corrida', 'Devagar... sem barulho.', 40);
    else if (i === 'recarregar' && j.lanterna) this.pensar('r_bateria', 'Quase sem bateria. Se eu apagar, ela recarrega.', 45);
    else if (i === 'respirar' && this.estresse > 0.6) this.pensar('respira', 'Minhas mãos não param de tremer...', 75);
    else if (p === 'calma' && this.dor > 0.45) this.pensar('lugar', 'Foi aqui. Eu não queria ter voltado pra cá.', 120);
    else if (p === 'calma' && escuro && !esc && this.estresse > 0.3) this.pensar('escuro', 'Não dá pra ver nada...', 110);
    else if (i === 'enfrentar' && this.coragem > 0.6) this.pensar('coragem', 'Dessa vez eu não vou correr.', 120);
  }
  // Só conta armário que ela vê daqui, e não um que obrigue a passar por ele.
  procurarRefugio() {
    const g = this.jogo, j = g.jogador, A = this.ameaca; let melhor = null, nota = 15;
    for (const e of g.esconderijos) {
      const d = d2(e, j); if (d > 14 || (A && d2(e, A) < 3.5) || !g.ve(j, e.entrada)) continue;
      let n = d; if (A) n += 7 * Math.max(0, ((A.x - j.x) * (e.x - j.x) + (A.z - j.z) * (e.z - j.z)) / ((d2(A, j) || 1) * (d || 1)));
      for (const l of this.lugares) if (d2(l, e) < 5) n += 5 * l.dor - 2.5 * l.paz;
      if (n < nota) { nota = n; melhor = e; }
    }
    return melhor;
  }

  // ---- PÂNICO: coração, respiração e a guerra entre querer e conseguir
  corpo(dt) {
    const g = this.jogo, j = g.jogador, v = j.andando || 0, corre = !!j.correndo, U = this.urgencia, medrosa = mix(1.25, 0.75, this.coragem), R = (a, b) => mix(a, b, g.rng());
    if (this.perigo === 'fuga') this.panico += dt * (0.035 + 0.045 * U + (corre ? 0.01 : 0)) * medrosa;
    else if (this.perigo === 'espreita') { if (this.panico < 0.74) this.panico += dt * 0.03 * (0.5 + U) * medrosa; }
    else if (this.perigo === 'alerta') { if (this.panico < 0.48) this.panico += dt * 0.016 * medrosa; }
    else {
      const chao = 0.08 + 0.35 * this.estresse + (!j.lanterna && !g.iluminado(j) ? 0.1 : 0);
      this.panico = this.panico > chao ? Math.max(chao, this.panico - dt * (j.escondido ? 1 / 40 : 1 / 80) * (v < 0.2 ? 1.4 : 1)) : Math.min(chao, this.panico + dt * 0.01);
    }
    this.panico = lim(this.panico);
    const P = [0, 0.2, 0.45, 0.7, 0.92]; this.nivel = 4;
    for (let i = 0; i < 4; i++) if (this.panico < P[i + 1]) { this.nivel = i + (this.panico - P[i]) / (P[i + 1] - P[i]); break; }
    const n = this.nivel, em = k => lim(n - k + 1), bpm = tabela([72, 110, 150, 175, 185], n) + (corre ? 10 : 0);
    this.bpm = this.bpm < bpm ? Math.min(bpm, this.bpm + dt * 25) : Math.max(bpm, this.bpm - dt * 2);
    if ((this.batFase += dt * this.bpm / 60) >= 1) { this.batFase %= 1; g.emitir('batida', { vol: lim((n - 1) / 3) * 0.75 }); }
    const f = this.batFase; this.pulso = Math.exp(-f * 22) + (f > 0.18 ? 0.55 * Math.exp(-(f - 0.18) * 22) : 0);
    this.respHz = tabela([18, 28, 40, 48, 55], n) / 60;
    this.solucoT += dt;
    if (n >= 2 && !this.prende && (this.proxSoluco -= dt) <= 0) { this.solucoT = 0; this.proxSoluco = R(2.5, 6) * mix(1.3, 0.6, em(4)); g.emitir('soluco'); }
    this.soluco = this.solucoT < 0.32 ? Math.sin(Math.PI * this.solucoT / 0.32) : 0;

    this.conflitoT += dt; this.peCd -= dt; this.quedaCd -= dt; this.corridaT = corre ? this.corridaT + dt : 0;
    const livre = !j.agachado && !j.escondido, comecar = (c, s) => { this.conflito = c; this.conflitoT = 0; this.conflitoDur = s; };
    if (this.conflito && this.conflitoT > this.conflitoDur) this.conflito = null;
    if (j.querCorrer && !this.queriaCorrer && this.paradoT > 0.3 && n >= 1 && livre && !this.conflito) comecar('hesita', mix(0.25, 0.5, em(2)));
    this.queriaCorrer = !!j.querCorrer; this.paradoT = v < 0.3 ? this.paradoT + dt : 0;
    if (this.perigo === 'fuga' && corre && livre && n >= 2.5) {
      if ((this.proxJoelho -= v * dt) <= 0) { this.proxJoelho = mix(9, 4.5, em(4)) * R(0.7, 1.3); if (!this.conflito) comecar('joelho', 0.3); }
      if ((this.proxQueda -= v * dt) <= 0) {
        this.proxQueda = mix(14, 6, em(4)) * R(0.7, 1.3);
        if (this.quedaCd <= 0 && this.corridaT > 2.5 && n >= 3 && g.rng() < 0.1 + 0.3 * em(4)) { this.quedaCd = 14; comecar('queda', 0.9); g.emitir('queda'); }
        else comecar('tropeco', 0.5);
      }
    }
    if (this.vAntes > 4 && !v && n >= 2 && livre && !this.conflito) comecar('derrapa', 0.75);
    this.vAntes = v;
    if ((this.perigo === 'calma' || this.perigo === 'alerta') && v > 0.4 && !corre && livre && this.peCd <= 0 && !this.conflito) {
      const l = this.lugares.find(q => q.dor > 0.4 && d2(q, j) < 5 && !(this.ultPausa && d2(q, this.ultPausa) < 8));
      if (l) { this.ultPausa = l; this.peCd = 40; comecar('pe no ar', 1); this.pensar('pe_no_ar', '...foi aqui.', 60, true); }
    }
    const k = this.conflito ? lim(this.conflitoT / this.conflitoDur) : 1, sen = Math.sin(Math.PI * k); let mv = 1, b = 0, c = 0;
    switch (this.conflito) { // mv: velocidade; b: a câmera desce (m); c: inclina para a frente (graus)
      case 'hesita': mv = k < 0.7 ? 0.04 : mix(0.04, 1, (k - 0.7) / 0.3); b = 0.03 * sen; c = -4 * sen; break;
      case 'joelho': mv = mix(0.55, 1, k * k); b = 0.1 * sen; c = 4 * sen; break;
      case 'tropeco': mv = mix(0.6, 1, k); b = 0.15 * sen; c = 8 * sen; break;
      case 'queda': mv = k < 0.6 ? 0.3 : mix(0.3, 1, (k - 0.6) / 0.4); b = 0.75 * sen; c = 16 * sen; break;
      case 'pe no ar': mv = k < 0.55 ? 0.03 : mix(0.25, 1, (k - 0.55) / 0.45); c = -2 * sen; break;
      case 'derrapa': b = 0.07 * sen; c = 7 * sen; break;
    }
    if (this.sustoT < 0.9) { const q = Math.sin(Math.PI * Math.min(1, (this.sustoT / 0.9) ** 0.4)) * this.sustoForca; b += 0.08 * q; c -= 3 * q; }
    this.multVel = mv; this.baixa = b; this.curva = c; this.caido = this.conflito === 'queda';
  }
}
