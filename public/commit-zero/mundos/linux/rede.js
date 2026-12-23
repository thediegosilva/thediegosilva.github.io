// Conexão entre jogadores: WebRTC direto, igual no navegador e nos apps baixáveis. O servidor só apresenta um ao outro pelo código.
// Quem cria a sala é o centro: cada amigo se liga a ele, e ele repassa.
const espera = ms => new Promise(r => setTimeout(r, ms));
export const ERROS = { 404: 'Sala não encontrada. Confira o código.', 409: 'Essa sala já está cheia.', 429: 'Muitas tentativas. Espere um minuto.', 0: 'Sem resposta do servidor de salas.' };
export const limparCodigo = t => String(t || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);

export class Rede {
  constructor(url) { Object.assign(this, { url, id: 0, codigo: '', pares: new Map(), aberta: false, aoReceber() {}, aoEntrar() {}, aoSair() {}, aoFechar() {} }); }
  get anfitriao() { return this.id === 0; }
  async pedir(d, extra = {}) {
    let r; try { r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo: this.codigo, id: this.id, chave: this.chave, ...d }), ...extra }); } catch { throw new Error(ERROS[0]); }
    if (!r.ok) throw Object.assign(new Error(ERROS[r.status] || ERROS[0]), { status: r.status }); return r.json();
  }
  // Pega um lugar na sala. A conexão em si começa em `ligar`, quando o jogo já está pronto para receber.
  async reservar(codigo) { const r = await this.pedir(codigo ? { acao: 'entrar', codigo } : { acao: 'criar' }); Object.assign(this, { codigo: r.codigo, id: r.id, chave: r.chave, ice: r.ice, aberta: true }); addEventListener('pagehide', () => this.sair()); }
  async ligar() { if (this.anfitriao) { this.receber(); return; } await this.chamar(); }

  criarPar(id) {
    const pc = new RTCPeerConnection({ iceServers: this.ice || [] }), p = { id, pc, canais: {}, pronto: false, ouvi: performance.now() }; this.pares.set(id, p);
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.derrubar(p); };
    p.canal = c => {
      p.canais[c.label] = c; c.onclose = () => this.derrubar(p);
      c.onmessage = e => { p.ouvi = performance.now(); if (typeof e.data !== 'string' || e.data.length > 6000) return; let d; try { d = JSON.parse(e.data); } catch { return; } if (d && typeof d === 'object') this.aoReceber(id, d); };
      c.onopen = () => { if (!p.pronto && ['estado', 'fatos'].every(n => p.canais[n]?.readyState === 'open')) { p.pronto = true; p.ouvi = performance.now(); this.aoEntrar(id); } };
      if (c.readyState === 'open') c.onopen();
    };
    return p;
  }
  // Espera os endereços aparecerem e manda tudo de uma vez: menos idas ao servidor.
  async descrever(pc, d) { await pc.setLocalDescription(d); const fim = performance.now() + 2500; while (pc.iceGatheringState !== 'complete' && performance.now() < fim) await espera(50); return JSON.stringify(pc.localDescription); }
  async chamar() {
    const p = this.criarPar(0), { pc } = p; p.canal(pc.createDataChannel('estado', { ordered: false, maxRetransmits: 0 })); p.canal(pc.createDataChannel('fatos'));
    await this.pedir({ acao: 'mandar', para: 0, dados: await this.descrever(pc, await pc.createOffer()) });
    const fim = performance.now() + 25000; let respondeu = false;
    while (!p.pronto) {
      if (performance.now() > fim || !this.aberta) { this.sair(); throw new Error(respondeu ? 'A internet de um de vocês bloqueou a conexão direta.' : 'Quem criou a sala não respondeu.'); }
      if (!respondeu) for (const m of (await this.pedir({ acao: 'ler' })).msgs) { await pc.setRemoteDescription(JSON.parse(m.dados)); respondeu = true; }
      await espera(respondeu ? 100 : 600);
    }
  }
  async receber() {
    while (this.aberta) {
      try {
        const vivos = [...this.pares.keys()], { msgs } = await this.pedir({ acao: 'ler', vivos });
        for (const m of msgs) this.atender(m).catch(e => { console.warn('conexão recusada:', e.message); const p = this.pares.get(m.de); if (p) this.derrubar(p); });
      } catch (e) { if (e.status === 404 || e.status === 403) { this.semCodigo = true; return; } } // a partida em curso continua; só não entra mais ninguém
      await espera(this.pares.size >= 3 ? 8000 : 1200);
    }
  }
  async atender({ de, dados }) {
    const velho = this.pares.get(de); if (velho) this.derrubar(velho);
    const p = this.criarPar(de); p.pc.ondatachannel = e => { if (['estado', 'fatos'].includes(e.channel.label)) p.canal(e.channel); };
    await p.pc.setRemoteDescription(JSON.parse(dados)); await this.pedir({ acao: 'mandar', para: de, dados: await this.descrever(p.pc, await p.pc.createAnswer()) });
    setTimeout(() => { if (!p.pronto) this.derrubar(p); }, 25000);
  }
  derrubar(p) {
    if (this.pares.get(p.id) !== p) return; this.pares.delete(p.id); try { p.pc.close(); } catch { /* já fechado */ }
    if (p.pronto) this.aoSair(p.id); if (!this.anfitriao && p.pronto) { this.aberta = false; this.aoFechar(); }
  }
  // canal: 'estado' (posição: pode perder) ou 'fatos' (porta, luz: chega sempre e em ordem).
  enviar(canal, d, { para = null, menos = null } = {}) { const t = JSON.stringify(d); for (const p of this.pares.values()) if (p.pronto && (para === null || p.id === para) && p.id !== menos) { const c = p.canais[canal]; if (c.readyState === 'open' && (canal === 'fatos' || c.bufferedAmount < 20000)) c.send(t); } }
  vigiar() { const t = performance.now(); for (const p of [...this.pares.values()]) if (p.pronto && t - p.ouvi > 15000) this.derrubar(p); }
  sair() { if (!this.aberta) return; this.aberta = false; this.pedir({ acao: 'sair' }, { keepalive: true }).catch(() => {}); for (const p of this.pares.values()) { try { p.pc.close(); } catch { /* já fechado */ } } this.pares.clear(); }
}
