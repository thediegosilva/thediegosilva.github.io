// O CONSELHEIRO: em momentos de estratégia (nunca de reflexo) o Perseguidor conta o que sabe a uma IA online e recebe uma ideia.
// Hoje o servidor tenta Gemini, Groq, OpenRouter e Cloudflare, nessa ordem, e usa o primeiro que responder.
// O jogo não espera a resposta, confere se ela é possível e só então executa. Tudo o que é enviado são coisas que ELE sabe.
import { AJUSTES } from './ajustes.js?v=102';
const K = AJUSTES.ia, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), n2 = v => Math.round(v * 100) / 100;

export class Consultor {
  constructor(jogo, url, buscar = (...a) => fetch(...a)) {
    Object.assign(this, { jogo, url, buscar, ativo: false, t: 3, ordem: null, provedor: '', falhas: 0, pedindo: false, resposta: null, memoria: [], antes: '', mortes: jogo.mortes, motivo: 'acordei', situacao: 'desligado', fala: '' });
  }
  async ligar() {
    if (!this.url) return false;
    try { const r = await this.buscar(this.url); this.ativo = r.ok && (await r.json()).ativo === true; } catch { this.ativo = false; }
    this.situacao = this.ativo ? 'pronto' : 'desligado'; return this.ativo;
  }
  // Só o que ele viu, cheirou ou aprendeu. A posição do jogador nunca entra aqui.
  resumo() {
    const g = this.jogo, s = g.sentinela, C = g.cerebro, P = g.diretor.perfil, O = C.O, sala = p => p && g.salaDe(p), soma = {};
    for (const [id, n] of Object.entries(P.esconderijos)) { const q = g.esconderijos[id] && g.jogador.escondido?.id !== +id && sala(g.esconderijos[id].entrada); if (q) soma[q] = (soma[q] || 0) + n; }
    const dutos = {}; for (const d of g.mundo.dutos) if (d.usos) for (const p of d.pontas) dutos[p.sala] = d.usos;
    return { motivo: this.motivo, minha_sala: sala(s), meu_vigor: n2(C.vigor), minhas_emocoes: Object.fromEntries(Object.entries(C.E).map(([k, v]) => [k, n2(v)])),
      ultima_vez_que_vi: O.ultimaPos && sala(O.ultimaPos) ? { sala: sala(O.ultimaPos), ha_segundos: Math.round(O.semVer) } : null, pista: s.pista && sala(s.pista) ? { sala: sala(s.pista), ha_segundos: Math.round(g.tempo - s.pista.t) } : null,
      salas_onde_mais_o_vi: Object.fromEntries(Object.entries(C.calor).filter(([, v]) => v > 0.2).map(([k, v]) => [k, n2(v)])), armarios_que_ele_usou: soma, dutos_que_ele_usou: dutos,
      habitos_dele: { esconder: n2(P.habitoEsconder), correr: n2(P.habitoCorrer), derrubar_me: n2(P.habitoAtirar) },
      luzes_acesas_perto: [...new Set(g.mundo.acesas.filter(l => dist(l, s) < 26).map(l => l.sala))], salas_alcancaveis: g.salasAlcancaveis(), minha_memoria: this.memoria.map(({ intencao, sala, resultado }) => ({ intencao, sala, resultado })) };
  }
  tick(dt) {
    const g = this.jogo, s = g.sentinela; if (!this.ativo || !s.desperta || g.estado !== 'jogando') return;
    // Aprende com o que aconteceu depois de cada conselho.
    for (const m of this.memoria) if (m.resultado === 'em_andamento') { if (g.mortes > m.mortes) m.resultado = 'peguei'; else if (g.cerebro.O.ve) m.resultado = 'vi_o_jogador'; else if (g.tempo - m.t > K.avaliar) m.resultado = 'nada'; }
    this.t -= dt; const livre = s.estado === 'patrulha' || (s.estado === 'procurar' && !g.focado());
    if (g.mortes !== this.mortes) { this.mortes = g.mortes; this.resposta = this.ordem = null; this.motivo = 'nova_vida'; }
    else if (this.antes === 'perseguir' && s.estado === 'procurar') { this.motivo = 'perdi_o_jogador'; this.ordem = null; }
    else if (this.antes === 'procurar' && s.estado === 'patrulha') { this.motivo = 'busca_terminou'; this.ordem = null; }
    this.antes = s.estado;
    // Uma pergunta atrás da outra, sempre por fora: ele segue agindo e a ideia mais nova fica pronta para quando puder usá-la.
    if (!this.pedindo && this.t <= 0) this.perguntar();
    if (this.resposta && g.tempo - this.resposta.t > K.validade) this.resposta = null;
    if (!this.resposta || !livre || g.diretor.recuando) return;
    const r = this.resposta, o = this.ordem, firme = o && g.tempo - o.t < K.compromisso; // não troca de ideia a cada resposta: isso é que seria desorientado
    if (firme && s.estado === 'patrulha' && s.alvo) return;
    this.resposta = null; if (o && firme && o.sala === r.sala && o.intencao === r.intencao) return;
    if (this.aplicar(r)) this.ordem = { sala: r.sala, intencao: r.intencao, t: g.tempo };
  }
  async perguntar() {
    const g = this.jogo, mortes = g.mortes, corta = new AbortController(), fim = setTimeout(() => corta.abort(), K.limite * 1000); this.pedindo = true;
    try {
      const corpo = JSON.stringify(this.resumo()); this.motivo = 'patrulhando';
      const r = await this.buscar(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, signal: corta.signal }); if (!r.ok) throw new Error(r.status);
      const d = await r.json(); this.falhas = 0; this.t = K.pausa; this.provedor = d.provedor || 'ia'; if (g.mortes === mortes && g.estado === 'jogando') this.resposta = { ...d, t: g.tempo };
    } catch { this.falhas++; this.t = K.pausa * 2 ** Math.min(4, this.falhas); this.provedor = 'sem resposta, uso meus cérebros'; }
    clearTimeout(fim); this.pedindo = false;
  }
  // A ideia vira ação só se couber nas regras do jogo. Senão, fica como palpite de onde patrulhar.
  aplicar({ intencao, sala, pensamento }) {
    const g = this.jogo, s = g.sentinela, C = g.cerebro, A = g.arquiteto; if (!g.salasAlcancaveis().includes(sala)) { this.situacao = `ignorado: ${sala} fora de alcance`; return false; }
    const p = g.pontoLivreEm(sala), fazer = {
      vasculhar: () => { g.investigar(p); return true; },
      patrulhar: () => { Object.assign(s, { estado: 'patrulha', alvo: p, espera: 0, pista: null }); return true; },
      emboscar: () => {
        const meio = g.centroSala(sala), q = g.celulasAlcancaveis().filter(c => c.sala === sala && !g.iluminado(c) && dist(c, meio) > 2 && g.ve(c, meio)), onde = g.sortear(q); if (!onde) return false;
        C.trocar('rondar'); Object.assign(C, { tatica: 'emboscar', emboscadaT: g.tempo, taticaT: 0, taticaMax: 90, passoI: 0, passoT: 0, plano: [{ tipo: 'irSilencioso', onde: { x: onde.x, z: onde.z }, seg: 0 }, { tipo: 'esconder', onde: null, seg: 0 }, { tipo: 'encarar', onde: meio, seg: 28 }, { tipo: 'mostrar', onde: null, seg: 0 }] });
        Object.assign(s, { estado: 'plano', caminho: [], alvo: null, replanejar: 0, conferir: null, forcando: 0 }); return true;
      },
      vigiar_duto: () => { const v = A.usaveis().find(v => v.d.pontas[v.de].sala === sala); if (!v) return false; const b = v.d.pontas[v.de], longe = { x: b.pe.x - b.dx * 1.6, z: b.pe.z - b.dz * 1.6 }; return A.comecar('vigiar o duto', [{ ir: g.livre(longe.x, longe.z) ? longe : b.pe, vel: 1.7 }, { anim: 'espreita', dur: 14, olha: b, comeco: () => { s.oculto = true; }, fim: () => { s.oculto = false; } }]); },
      ir_pelo_duto: () => { const v = A.usaveis().find(v => v.d.pontas[1 - v.de].sala === sala); return !!v && A.comecar('ir pelo duto', A.duto(v.d, v.de, false), v.d.pontas[1 - v.de].pe); },
      apagar_luz: () => { const l = g.mundo.acesas.find(l => l.sala === sala), passos = l && A.fonte('desligar', { lampada: l, circuito: g.mundo.circuito(sala) }); return !!passos && A.comecar('apagar a luz', passos); },
    }[intencao]; if (!fazer || !p) return false;
    g.diretor.palpite = { sala, ate: g.tempo + K.palpite }; const fez = fazer();
    this.memoria = [...this.memoria.slice(-5), { intencao, sala, resultado: 'em_andamento', t: g.tempo, mortes: g.mortes }];
    this.fala = String(pensamento || '').slice(0, 140); this.situacao = `${intencao} → ${sala}${fez ? '' : ' (não deu; só palpite)'}`; g.emitir('conselho', { intencao, sala }); return true;
  }
}
