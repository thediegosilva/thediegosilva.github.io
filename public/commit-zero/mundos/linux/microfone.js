// O MICROFONE do jogador vira barulho dentro do jogo. É opcional e nasce desligado.
// Privacidade: o som é medido aqui, no aparelho, e esquecido na hora. Nada é gravado nem enviado: para o jogo só sai um número, o alcance em metros.
import { AJUSTES } from './ajustes.js?v=105';
const lim = v => Math.max(0, Math.min(1, v));

// Transforma volume em alcance. Aprende o som ambiente (ventilador, rua) e só conta o que passa dele. Não depende de navegador: roda nos testes.
export class Ouvido {
  constructor() { this.db = this.piso = null; this.calibra = 1; this.nivel = 0; }
  // rms: volume médio (0 a 1). sens: 1 normal, 2 ouve mais, 0.5 ouve menos. Devolve metros, ou 0 se foi silêncio.
  ouvir(rms, dt, sens = 1) {
    const K = AJUSTES.microfone, db = 20 * Math.log10(Math.max(rms, 1e-5)); this.db ??= db; this.piso ??= db;
    this.db += (db - this.db) * (1 - Math.exp(-dt / (db > this.db ? 0.05 : 0.2)));
    if (this.calibra > 0) { this.calibra -= dt; this.piso += (Math.min(db, -35) - this.piso) * Math.min(1, dt * 5); return this.nivel = 0; }
    // O piso desce rápido e sobe devagar: falar por muito tempo não vira "som ambiente".
    this.piso = db < this.piso ? this.piso + (db - this.piso) * Math.min(1, dt * 3) : Math.min(-30, this.piso + dt * 0.6);
    this.nivel = lim((this.db - Math.max(this.piso, K.minimo) - K.folga + (sens - 1) * 12) / K.faixa);
    return this.nivel > 0.04 ? K.perto + (K.longe - K.perto) * this.nivel : 0;
  }
}

export class Microfone {
  constructor() { this.pedido = 0; this.nivel = 0; this.aoCair = () => {}; }
  get ligado() { return !!this.faixa; }
  // Pede permissão ao navegador. Devolve '' se deu certo, ou o motivo.
  async ligar() {
    if (this.ligado) return ''; const n = ++this.pedido;
    if (!navigator.mediaDevices?.getUserMedia) return 'sem-suporte';
    let fluxo; try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }); }
    catch (e) { return n !== this.pedido ? 'cancelado' : /NotAllowed|Security/.test(e.name) ? 'negado' : /NotFound|Overconstrained/.test(e.name) ? 'sem-microfone' : 'ocupado'; }
    if (n !== this.pedido) { fluxo.getTracks().forEach(t => t.stop()); return 'cancelado'; } // desligou enquanto o navegador perguntava
    const x = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), a = this.analisador = x.createAnalyser(); a.fftSize = 2048; this.amostra = new Float32Array(a.fftSize);
    x.createMediaStreamSource(fluxo).connect(a); x.resume(); // nunca ligado à saída: você não se ouve
    this.faixa = fluxo.getAudioTracks()[0]; this.ouvido = new Ouvido(); this.faixa.onended = () => { this.desligar(); this.aoCair(); }; return '';
  }
  desligar() { this.pedido++; if (this.faixa) { this.faixa.onended = null; this.faixa.stop(); } this.ctx?.close(); this.faixa = this.ctx = this.analisador = null; this.nivel = 0; }
  // Fora do jogo (menu, pausa) o navegador recebe só silêncio.
  escutar(sim) { if (!this.faixa || this.faixa.enabled === sim) return; this.faixa.enabled = sim; this.nivel = 0; if (sim) { this.ouvido.calibra = 0.4; this.ctx.resume(); } }
  ler(dt, sens) {
    if (!this.faixa?.enabled || !dt) return 0; const a = this.amostra; this.analisador.getFloatTimeDomainData(a);
    let s = 0; for (const v of a) s += v * v; const r = this.ouvido.ouvir(Math.sqrt(s / a.length), dt, sens); this.nivel = this.ouvido.nivel; return r;
  }
}
