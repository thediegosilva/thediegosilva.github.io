export const SUSTO = 3.25; // segundos do jumpscare: o tempo do grito gravado; a tela de GAME OVER entra logo depois
// Som sintetizado na hora, mais gravações (pasta sons/): Bicudo, armário, coração e respiração.
export class Audio3D {
  constructor() { this.volume = 0.8; }
  iniciar() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const x = this.ctx = new C();
    this.mestre = x.createGain(); this.mestre.gain.value = this.volume;
    const lim = x.createDynamicsCompressor(); this.geral = x.createGain(); this.mestre.connect(this.geral).connect(lim).connect(x.destination);
    document.addEventListener('visibilitychange', () => { if (this.musica) this.pausar(document.hidden); }); // a caixinha não toca com a aba escondida
    const b = this.ruido = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.gravados = {};
    for (const n of ['grito', 'passo1', 'passo2', 'passo3', 'murro1', 'murro2', 'murro3', 'coracao', 'armario', 'armario_arromba', 'jumpscare', 'gameover'])
      fetch(new URL(`sons/${n}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => x.decodeAudioData(b)).then(b => { this.gravados[n] = b; }).catch(() => {});
    // Ambiente: ventiladores e zumbido elétrico.
    const vento = this.fonteRuido(true), f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240;
    const gv = x.createGain(); gv.gain.value = 0.11; vento.connect(f).connect(gv).connect(this.mestre); vento.start();
    for (const [hz, v] of [[50, 0.05], [50.7, 0.05], [100.4, 0.014]]) { const o = x.createOscillator(), g = x.createGain(); o.frequency.value = hz; g.gain.value = v; o.connect(g).connect(this.mestre); o.start(); }
    // Respiração dela: ruído filtrado, com o volume seguindo o peito.
    const ar = this.fonteRuido(true), fa = this.arFiltro = x.createBiquadFilter(); fa.type = 'bandpass'; fa.frequency.value = 900; fa.Q.value = 0.8;
    this.ar = x.createGain(); this.ar.gain.value = 0; ar.connect(fa).connect(this.ar).connect(this.mestre); ar.start(); this.arFase = 0;
    // Camada de tensão, controlada pela distância do Bicudo.
    this.tensao = x.createGain(); this.tensao.gain.value = 0; this.tensao.connect(this.mestre);
    for (const hz of [73.4, 77.8, 110.6, 155.6]) { const o = x.createOscillator(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.value = hz; g.gain.value = 0.05; const lp = x.createBiquadFilter(); lp.frequency.value = 520; o.connect(lp).connect(g).connect(this.tensao); o.start(); }
  }
  setVolume(v) { this.volume = v; if (this.mestre) this.mestre.gain.value = v; }
  pausar(sim) { if (this.ctx) sim ? this.ctx.suspend() : this.ctx.resume(); }
  fonteRuido(loop = false) { const s = this.ctx.createBufferSource(); s.buffer = this.ruido; s.loop = loop; return s; }
  saida(vol, pan = 0) { const g = this.ctx.createGain(), p = this.ctx.createStereoPanner(); g.gain.value = vol; p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(this.mestre); return g; }
  batida(hz, dur, vol, pan = 0, tipo = 'sine', fim = hz * 0.45, atraso = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + atraso, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, fim), t + dur);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(this.saida(vol, pan)); o.start(t); o.stop(t + dur);
  }
  chiado(freq, dur, vol, pan = 0, tipo = 'bandpass') {
    if (!this.ctx) return; const t = this.ctx.currentTime, s = this.fonteRuido(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = tipo; f.frequency.value = freq; g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(this.saida(vol, pan)); s.start(t, Math.random()); s.stop(t + dur);
  }
  passo(corre) { this.chiado(corre ? 420 : 300, 0.09, corre ? 0.5 : 0.22); this.batida(80, 0.07, corre ? 0.3 : 0.12); }
  gravado(nome, vol, pan = 0, tom = 1) {
    const b = this.gravados?.[nome]; if (!b) return false;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = tom; s.connect(this.saida(vol, pan)); s.start(); return true;
  }
  sorteado(nome, vol, pan) { return this.gravado(nome + (1 + Math.floor(Math.random() * 3)), vol, pan, 0.92 + Math.random() * 0.16); }
  respirar(dt, forca, hz) {
    if (!this.ctx) return; this.arFase = (this.arFase + dt * hz) % 1;
    const p = this.arFase, onda = p < 0.42 ? Math.sin(Math.PI * p / 0.42) * 0.7 : p < 0.5 ? 0 : Math.sin(Math.PI * (p - 0.5) / 0.5);
    this.arFiltro.frequency.setTargetAtTime(p < 0.42 ? 1300 : 750, this.ctx.currentTime, 0.05);
    this.ar.gain.setTargetAtTime(Math.max(0, forca - 0.2) ** 1.4 * 0.16 * onda, this.ctx.currentTime, 0.04);
  }
  suspiro() { this.chiado(1000, 1.1, 0.3); }
  armario() { if (!this.gravado('armario', 0.7)) this.porta(); }
  arrombaArmario(pan) { if (!this.gravado('armario_arromba', 1.2, pan)) this.pancada(pan); }
  sobressalto(f) { this.batida(62, 0.5, 0.8 * f); this.chiado(1900, 0.35, 0.3 * f, 0, 'highpass'); }
  passoAmigo(d, pan, corre) { const v = Math.max(0, 1 - d / 16) ** 1.5 * (corre ? 1 : 0.55); if (v < 0.02) return; this.chiado(corre ? 460 : 340, 0.09, 0.5 * v, pan); this.batida(92, 0.07, 0.3 * v, pan); }
  passoBicudo(d, pan, forca = 1) { const v = Math.max(0, 1 - d / 24) ** 1.6 * forca; if (v < 0.01) return; if (!this.sorteado('passo', v * 1.3, pan)) this.batida(68, 0.24, v * 1.1, pan); }
  grito(d, pan) { if (!this.gravado('grito', Math.max(0.35, 1 - d / 26), pan)) this.avistou(); }
  murro(pan) { if (!this.sorteado('murro', 1.1, pan)) this.pancada(pan); }
  coracao(v, tom = 1) { if (!this.gravado('coracao', v, 0, tom)) this.coracaoFeito(v); }
  coracaoFeito(v) { this.batida(56, 0.14, v); this.batida(48, 0.16, v * 0.8, 0, 'sine', 24, 0.17); }
  porta(pan = 0) { this.chiado(700, 0.5, 0.4, pan); this.batida(130, 0.45, 0.25, pan, 'sawtooth', 50); }
  pancada(pan = 0) { this.batida(95, 0.35, 1, pan); this.chiado(900, 0.2, 0.6, pan); }
  negado() { this.batida(170, 0.13, 0.16, 0, 'square', 160); this.batida(130, 0.2, 0.16, 0, 'square', 120, 0.15); }
  ok() { this.batida(520, 0.11, 0.13, 0, 'triangle', 520); this.batida(780, 0.2, 0.13, 0, 'triangle', 780, 0.11); }
  tecla() { this.chiado(2600, 0.025, 0.12); }
  avistou() { this.batida(230, 1.1, 0.5, 0, 'sawtooth', 640); this.batida(243, 1.1, 0.5, 0, 'sawtooth', 700); this.chiado(1500, 0.8, 0.4); }
  alarme() { for (let i = 0; i < 6; i++) this.batida(620, 0.5, 0.14, 0, 'square', 380, i * 0.6); }
  desligar() { this.batida(900, 1.2, 0.4, 0, 'sawtooth', 30); this.chiado(3000, 0.7, 0.3); }
  // Jumpscare: o grito gravado pelo Diego, puro (sem mudar o tom nem passar pelo limitador) e com o resto do jogo calado.
  susto(calmo) {
    const b = this.gravados?.jumpscare; if (!b) return this.sustoReserva(calmo);
    const x = this.ctx, s = x.createBufferSource(), g = x.createGain(), t = x.currentTime; s.buffer = b; g.gain.value = this.volume * (calmo ? 0.25 : 1); s.connect(g).connect(x.destination); s.start();
    this.geral.gain.cancelScheduledValues(t); this.geral.gain.setValueAtTime(0, t); this.geral.gain.setValueAtTime(1, t + b.duration);
  }
  // Caixinha de música da tela de GAME OVER.
  fimDeJogo(sim) {
    if (this.musica) { const { s, g } = this.musica, t = this.ctx.currentTime; this.musica = null; g.gain.setTargetAtTime(0, t, 0.08); s.stop(t + 0.5); }
    if (!sim || !this.gravados?.gameover) return; const x = this.ctx, t = x.currentTime, s = x.createBufferSource(), g = this.saida(0.75);
    this.geral.gain.cancelScheduledValues(t); this.geral.gain.setValueAtTime(1, t); s.buffer = this.gravados.gameover; s.loop = true; s.connect(g); s.start(t + 0.35); this.musica = { s, g };
  }
  sustoReserva(calmo) { const v = calmo ? 0.25 : 1; for (const h of [310, 467, 733, 1180]) this.batida(h, 1.1, 0.33 * v, 0, 'sawtooth', h * 1.7); this.chiado(2200, 1, 0.9 * v, 0, 'highpass'); this.batida(52, 0.9, v); }
  // ---- Arquiteto. Nada aqui é voz: são rosnados, garras, pedra, faísca e fogo.
  longe(d) { return Math.max(0, 1 - d / 30) ** 1.3; }
  rosnado(v, pan, hz = 46, dur = 1.6) { if (!this.ctx || v < 0.01) return; const x = this.ctx, t = x.currentTime, o = x.createOscillator(), m = x.createOscillator(), gm = x.createGain(), g = x.createGain(), f = x.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 1.15, t); o.frequency.linearRampToValueAtTime(hz, t + dur); m.type = 'square'; m.frequency.value = 19; gm.gain.value = 0.5; f.type = 'lowpass'; f.frequency.value = 330; g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.7, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.001, t + dur); m.connect(gm).connect(g.gain); o.connect(f).connect(g).connect(this.saida(v, pan)); o.start(t); m.start(t); o.stop(t + dur); m.stop(t + dur); }
  estalo(v, pan) { for (let i = 0; i < 7; i++) this.batida(95 - i * 4, 0.05, v * (1 - i * 0.09), pan, 'square', 60, i * (0.11 - i * 0.006)); } // estalos secos na garganta, no lugar de risada
  dor(v, pan) { if (!this.gravado('grito', Math.max(0.3, v), pan, 1.28)) this.avistou(); this.chiado(4200, 1.6, 0.5 * v, pan, 'highpass'); }
  garra(v, pan) { this.chiado(1500 + Math.random() * 1400, 0.16, 0.8 * v, pan); this.batida(120 + Math.random() * 60, 0.08, 0.5 * v, pan); }
  rastejo(v, pan) { this.chiado(260, 0.4, 0.7 * v, pan, 'lowpass'); this.batida(58, 0.18, 0.5 * v, pan); }
  desaba(v, pan) { this.batida(48, 1.1, 1.2 * v, pan); this.batida(83, 0.5, 0.9 * v, pan, 'triangle'); this.chiado(420, 1.5, 1.1 * v, pan, 'lowpass'); this.chiado(1700, 0.6, 0.6 * v, pan); }
  faisca(v, pan) { this.chiado(5200, 0.12, 0.6 * v, pan, 'highpass'); this.batida(100, 0.2, 0.25 * v, pan, 'sawtooth', 95); }
  vidro(v, pan) { for (const h of [2900, 3700, 4600]) this.batida(h, 0.25, 0.2 * v, pan, 'triangle', h * 0.7); this.chiado(6000, 0.4, 0.7 * v, pan, 'highpass'); }
  cheira(v, pan) { this.chiado(1150, 0.18, 0.7 * v, pan); if (this.ctx) setTimeout(() => this.chiado(900, 0.14, 0.5 * v, pan), 190); }
  // Porta do armário: unhas na chapa, metal cedendo, e o rasgo.
  unhas(v, pan) { for (let i = 0; i < 4; i++) this.batida(1500 + i * 170, 0.06, 0.14 * v, pan, 'triangle', 1300, i * 0.05); this.chiado(3400, 0.35, 0.35 * v, pan); }
  metalCedendo(v, pan) { this.batida(210, 0.75, 0.3 * v, pan, 'sawtooth', 96); this.batida(317, 0.6, 0.18 * v, pan, 'sawtooth', 171, 0.12); this.chiado(1900, 0.7, 0.45 * v, pan); for (let i = 0; i < 5; i++) this.batida(640 - i * 60, 0.05, 0.22 * v, pan, 'square', 380, 0.1 + i * 0.12); }
  rasgo(v, pan) { this.gravado('armario_arromba', 1.4 * v, pan, 0.82); this.batida(74, 0.5, 1.2 * v, pan); this.chiado(2600, 0.45, v, pan, 'highpass'); this.chapa(1.4 * v, pan, 0.8, 0.5); }
  portaCai(v, pan) { this.chapa(1.8 * v, pan, 0.7, 0.55); this.chiado(3000, 0.2, 0.7 * v, pan); [0.16, 0.27, 0.35].forEach((t, i) => this.batida(420 + i * 90, 0.16, 0.3 * v / (i + 1), pan, 'triangle', 330, t)); }
  // Farejada longa e molhada: diferente da de rastro, para o jogador saber que o cheiro dele foi sentido.
  cheiraMedo(v, pan) { v = Math.max(0.12, v) * 1.5; this.chiado(620, 0.42, v, pan); this.chiado(1500, 0.3, 0.5 * v, pan); if (this.ctx) setTimeout(() => { this.chiado(480, 0.2, 0.6 * v, pan); this.batida(64, 0.18, 0.3 * v, pan, 'sawtooth', 52); }, 330); }
  // Chapa fina ressoando: os mesmos modos do duto da Anne (Tools/make_vent_audio.py), sintetizados aqui.
  chapa(v, pan, tom = 1, dur = 0.22) { for (const [h, a] of [[131, 1], [207, 0.8], [389, 0.45], [733, 0.25], [1187, 0.14]]) this.batida(h * tom, dur * (300 / h) ** 0.3, 0.3 * a * v, pan, 'sine', h * tom * 0.97); this.chiado(420, 0.07, 0.7 * v, pan, 'lowpass'); }
  maoDuto() { this.chapa(0.4 + Math.random() * 0.2, (Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.25); }
  batidaDuto(v, pan) { if (v < 0.01) return; this.chapa(1.5 * v, pan, 0.62 + Math.random() * 0.14, 0.4); this.batida(52, 0.2, 0.8 * v, pan); }
  grade(v, pan) { if (v < 0.01) return; this.chiado(2600, 0.3, 0.45 * v, pan); [0.24, 0.37, 0.45].forEach((t, i) => { this.batida(275 / (1 + i * 0.1), 0.14, 0.3 * v / (i + 1), pan, 'triangle', 240, t); this.batida(810, 0.1, 0.16 * v / (i + 1), pan, 'triangle', 700, t); }); }
  arrasta(v, pan) { this.chiado(340, 0.5, 0.7 * v, pan); this.batida(74, 0.4, 0.22 * v, pan, 'sawtooth', 66); }
  elastico(v, pan) { this.batida(90, 0.8, 0.5 * v, pan, 'sawtooth', 330); this.chiado(700, 0.7, 0.3 * v, pan); }
  clique(liga) { this.chiado(3200, 0.03, 0.4); this.batida(liga ? 300 : 180, 0.05, 0.3, 0, 'square'); if (liga) this.batida(118, 0.7, 0.1, 0, 'sawtooth', 119); }
  // Estantes de servidor: ranger, tombar, apanhar e ceder.
  estanteRange(v, pan) { this.metalCedendo(v, pan); }
  estanteCai(v, pan) { this.batida(44, 0.9, 1.3 * v, pan); this.chapa(1.7 * v, pan, 0.6, 0.6); this.chiado(520, 0.9, v, pan, 'lowpass'); this.chiado(3800, 0.5, 0.6 * v, pan, 'highpass'); [0.12, 0.22, 0.34].forEach((t, i) => this.batida(520 + i * 130, 0.12, 0.3 * v / (i + 1), pan, 'triangle', 380, t)); }
  estanteGolpe(v, pan) { if (!this.sorteado('murro', 0.9 * v, pan)) this.pancada(pan); this.chapa(1.2 * v, pan, 0.75, 0.35); }
  // Fúria: dois rosnados sobrepostos, mais fortes e graves a cada nível.
  furia(v, pan, nivel) { v = Math.max(0.35, v) * (0.9 + nivel * 0.45); this.rosnado(v, pan, 58 - nivel * 6, 1.8 + nivel * 0.4); this.rosnado(v * 0.7, pan, 87 - nivel * 8, 1.5 + nivel * 0.4); this.chiado(420, 1.4, 0.35 * v, pan, 'lowpass'); if (nivel > 2) this.gravado('grito', 0.55, pan, 0.72); }
  // Garras no concreto, por cima da sua cabeça. O cabo da cilada: esticar, disparar, soltar.
  garraTeto(v, pan) { this.chiado(1900 + Math.random() * 900, 0.09, 0.55 * v, pan); this.batida(88, 0.1, 0.4 * v, pan); }
  cabo(v, pan) { this.batida(740, 0.3, 0.2 * v, pan, 'triangle', 910); this.chiado(3600, 0.08, 0.35 * v, pan); }
  ciladaDispara() { this.batida(980, 0.5, 0.4, 0, 'triangle', 210); this.batida(60, 0.35, 0.9); for (let i = 0; i < 4; i++) this.batida(1250, 0.12, 0.22, 0, 'square', 1240, 0.12 + i * 0.2); }
  setTensao(v) { if (this.ctx) this.tensao.gain.setTargetAtTime(v * 0.5, this.ctx.currentTime, 0.4); }
}
