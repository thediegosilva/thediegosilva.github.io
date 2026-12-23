// A CÚPULA: corrida e pulo com regras que o código do jogador muda. Sem tela: serve para o operário e para os testes.
import { compilar, traduzir, Fim, LIMITE } from './compilar.js?v=105';
export const LARG = 0.62, ALTO = 0.92, NORMAL = { pulo: 2, velocidade: 5, gravidade: 30 }, FAIXA = { pulo: [0, 14], velocidade: [0, 14], gravidade: [-60, 60] }; const H = 1 / 120, lim = (v, a, b) => Math.max(a, Math.min(b, v)), nosso = t => Object.assign(new TypeError(t), { nosso: true });

export class Mundo {
  constructor(nivel, rng = Math.random) {
    const m = nivel.mapa, s = m.sorte?.(rng) || {}; Object.assign(this, { nivel, m, tempo: 0, resto: 0, eventos: [], ouvintes: {}, relogios: [], mortes: 0, venceu: false, rodou: false, falhou: null, conta: 0, linha: 0, sair: false, tSent: 0, iSent: 0, logs: 0 });
    this.servidor = { ...m.servidor, ...s.servidor }; this.abre = s.abre || m.abre || (() => null); this.dar = { ...m.dar, ...s.dar }; this.n = 0; this.plataformas = [...m.plataformas, ...(s.plataformas || [])].map(p => this.nova(p)); this.moedas = (m.moedas || []).map(p => [...p]); this.porta = m.porta === undefined ? null : { x: m.porta, aberta: false };
    if (m.darPlataforma) this.dar[m.darPlataforma] = this.plataformas.find(p => p.nome === m.darPlataforma); this.valores = { ...NORMAL }; this.j = {}; this.nascer(); this.tecla = { lado: 0, pular: false }; this.puloT = 9; this.chaoT = 9;
    this.regras = new Proxy(this.valores, { set: (o, k, v) => { if (!(k in NORMAL)) throw nosso(`regras não tem "${String(k)}". Existem pulo, velocidade e gravidade.`); if (typeof v !== 'number' || !Number.isFinite(v)) throw nosso(`regras.${k} precisa de um número, mas recebeu ${typeof v === 'string' ? `o texto "${v}"` : String(v)}.`); o[k] = lim(v, ...FAIXA[k]); return true; } });
  }
  nova(p) { const q = { nome: p.nome || '', x: p.x, y: p.y, largura: p.largura, altura: p.altura ?? 0.5, cor: p.cor || 'azul', solida: p.solida ?? true }; Object.defineProperty(q, '_', { value: { id: this.n++, x: q.x, y: q.y, dx: 0, dy: 0, bom: [q.x, q.y, q.largura] } }); return q; }
  nascer() { const [x, y] = this.m.inicio; Object.assign(this.j, { x, y, vx: 0, vy: 0, chao: null, lado: 1 }); this.valores.gravidade = Math.abs(this.valores.gravidade) || NORMAL.gravidade; }
  emitir(tipo, d = {}) { this.eventos.push({ tipo, ...d }); }

  // ---- O código do jogador
  rodar(codigo) {
    const mapa = this, criar = p => { if (!p || typeof p !== 'object') throw nosso('criar precisa de um objeto: criar({ x: 6, y: 0, largura: 4 })'); for (const k of ['x', 'y', 'largura']) if (typeof p[k] !== 'number' || !Number.isFinite(p[k])) throw nosso(`criar precisa de ${k} com um número.`); if (this.plataformas.length > 60) throw nosso('Plataformas demais.'); const q = this.nova({ nome: String(p.nome || ''), cor: p.cor === 'vermelha' ? 'vermelha' : 'azul', x: p.x, y: p.y, largura: lim(p.largura, 0.5, 40), solida: p.solida !== false }); this.plataformas.push(q); this.emitir('criou'); return q; };
    const texto = v => { try { return typeof v === 'string' ? v : typeof v === 'function' ? 'função' : v instanceof Error ? String(v) : JSON.stringify(v, null, 1)?.replace(/\n\s*/g, ' ') ?? String(v); } catch { return String(v); } }, relogio = (f, ms, cada = 0) => { const r = { em: this.tempo + Math.max(0, +ms || 0) / 1000, f, cada, id: ++this.n }; this.relogios.push(r); return r.id; };
    const amb = {
      regras: this.regras, plataformas: this.plataformas, criar, ...this.dar,
      mundo: { addEventListener: (t, f) => { if (!['pular', 'pisar', 'moeda', 'cair', 'regra'].includes(t)) throw nosso(`O evento "${t}" não existe. Há pular, pisar, moeda, cair e regra.`); if (typeof f !== 'function') throw nosso('addEventListener precisa de uma função. Escreva () => { ... }'); (this.ouvintes[t] ??= []).push(f); }, removeEventListener: (t, f) => { this.ouvintes[t] = (this.ouvintes[t] || []).filter(q => q !== f); } },
      porta: { get aberta() { return !!mapa.porta?.aberta; }, abrir: s => { if (!this.porta) throw nosso('Esta fase não tem porta.'); if (this.porta.aberta) return true; const nao = this.abre(s, this); if (nao) { this.emitir('negou', { texto: nao }); return false; } this.porta.aberta = true; this.emitir('abriu'); return true; } },
      esperar: ms => { if (typeof ms !== 'number') throw nosso('esperar precisa de um número em milissegundos.'); return new Promise(r => relogio(r, ms)); },
      fetch: url => new Promise((ok, nao) => relogio(() => { const c = String(url), d = this.servidor[c]; if (d === undefined && !c.startsWith('/')) return nao(nosso(`O servidor da Cúpula não alcança ${c}. O endereço começa com /api/`)); const t = JSON.stringify(d ?? { erro: 'endereço não encontrado' }); ok({ ok: d !== undefined, status: d === undefined ? 404 : 200, json: async () => JSON.parse(t), text: async () => t }); }, 350)),
      console: Object.fromEntries(['log', 'info', 'warn', 'error'].map(k => [k, (...a) => { if (this.logs++ < 200) this.emitir('log', { texto: a.map(texto).join(' ').slice(0, 400) }); }])), setTimeout: (f, ms) => relogio(f, ms), setInterval: (f, ms) => relogio(f, ms, Math.max(0.03, (+ms || 0) / 1000)), clearTimeout: id => { this.relogios = this.relogios.filter(r => r.id !== id); }, clearInterval: id => { this.relogios = this.relogios.filter(r => r.id !== id); },
    };
    const nomes = Object.keys(amb), c = compilar(codigo, { ...this.nivel, nomes }); this.rodou = true; if (!c.fn) return this.errar(c);
    const linha = n => { this.linha = n; if (++this.conta > LIMITE) throw new Fim('O laço não termina. Falta uma condição de parada ou um await esperar().'); };
    const fim = q => { for (const [f, a, certo] of this.nivel.confere || []) { if (typeof q[f] !== 'function') return this.errar({ motivo: `Falta criar a função ${f}.` }); const v = q[f](...a); if (v !== certo) return this.errar({ motivo: `${f}(${a.join(', ')}) deveria devolver ${certo}, mas devolveu ${texto(v)}.` }); } };
    c.fn(...nomes.map(n => amb[n]), linha, fim).catch(e => this.errar({ ...traduzir(e), linha: this.linha }));
  }
  errar(d) { if (this.falhou) return; this.falhou = d; this.ouvintes = {}; this.relogios = []; this.emitir('erro', d); }
  chamar(f, ...a) { try { const r = f(...a); if (r?.then) r.then(null, e => this.errar({ ...traduzir(e), linha: this.linha })); } catch (e) { this.errar({ ...traduzir(e), linha: this.linha }); } }
  avisar(t, d = {}) { for (const f of [...(this.ouvintes[t] || [])]) this.chamar(f, { type: t, ...d }); }

  // ---- O mundo anda
  tick(dt, tecla = this.tecla) { this.conta = 0; if (tecla.pular && !this.tecla.pular) this.puloT = 0; this.tecla = { ...tecla }; this.resto = Math.min(0.1, this.resto + dt); while (this.resto >= H && !this.venceu) { this.resto -= H; this.passo(); } }
  passo() {
    this.tempo += H; const j = this.j, R = this.valores, g = R.gravidade, s = g < 0 ? -1 : 1;
    for (const r of this.relogios.filter(r => r.em <= this.tempo)) { if (r.cada) r.em = this.tempo + r.cada; else this.relogios = this.relogios.filter(q => q !== r); this.chamar(r.f); }
    if (this.m.sentinela && this.rodou && !this.falhou && (this.tSent += H) > this.m.sentinela) { this.tSent = 0; const [nome, valor] = [['pulo', 0], ['velocidade', 0.6], ['gravidade', -30]][this.iSent++ % 3], antes = NORMAL[nome]; this.valores[nome] = valor; this.emitir('regra', { nome }); this.avisar('regra', { nome, valor, antes }); }
    for (const p of this.plataformas) { const q = p._; for (const [k, i] of [['x', 0], ['y', 1], ['largura', 2]]) { if (typeof p[k] !== 'number' || !Number.isFinite(p[k])) p[k] = q.bom[i]; else q.bom[i] = p[k]; } q.dx = lim(p.x - q.x, -5 * H, 5 * H); q.dy = lim(p.y - q.y, -4 * H, 4 * H); q.x += q.dx; q.y += q.dy; }
    if (j.chao?.solida) { const q = j.chao._; j.x += q.dx; j.y += q.dy; }
    const dentro = p => j.x + LARG / 2 > p._.x && j.x - LARG / 2 < p._.x + p.largura && j.y + ALTO > p._.y - p.altura && j.y < p._.y, ja = new Set(this.plataformas.filter(p => p.solida && p !== j.chao && dentro(p)));
    const alvo = this.tecla.lado * R.velocidade; if (this.tecla.lado) j.lado = Math.sign(this.tecla.lado); j.vx += lim(alvo - j.vx, -90 * H, 90 * H);
    this.puloT += H; this.chaoT += H; if (j.chao) this.chaoT = 0;
    if (this.puloT < 0.13 && this.chaoT < 0.09) { this.puloT = this.chaoT = 9; if (R.pulo > 0) { j.vy = s * Math.sqrt(2 * Math.abs(g || 1) * (R.pulo + 0.25)); j.chao = null; this.emitir('pulo'); this.avisar('pular'); } }
    j.vy = lim(j.vy - this.valores.gravidade * H, -26, 26); const antes = j.chao; j.chao = null;
    j.x += j.vx * H; for (const p of this.solidas(ja)) if (dentro(p)) { if (this.queima(p)) return; if (antes && s > 0 && p._.y - j.y <= 0.35) { j.y = p._.y; continue; } j.x = j.vx > 0 ? p._.x - LARG / 2 - 1e-4 : p._.x + p.largura + LARG / 2 + 1e-4; j.vx = 0; }
    if (this.porta && !this.porta.aberta && Math.abs(j.x - this.porta.x) < LARG / 2 + 0.25) { j.x = this.porta.x + Math.sign(j.x - this.porta.x || -1) * (LARG / 2 + 0.2501); j.vx = 0; }
    j.x = Math.max(LARG / 2, j.x); j.y += j.vy * H; const v = this.valores.gravidade < 0 ? -1 : 1;
    for (const p of this.solidas(ja)) if (dentro(p)) { if (this.queima(p)) return; const cima = j.vy <= 0; j.y = cima ? p._.y : p._.y - p.altura - ALTO; if (cima ? v > 0 : v < 0) { j.chao = p; if (antes !== p && this.ultimo !== p) { this.emitir('pisou'); this.avisar('pisar', { plataforma: p }); } this.ultimo = p; } j.vy = 0; }
    if (!j.chao && this.chaoT > 0.1) this.ultimo = null;
    this.moedas = this.moedas.filter(([x, y]) => { if (Math.hypot(j.x - x, j.y + ALTO / 2 - y) > 0.75) return true; this.pegas = (this.pegas || 0) + 1; return false; }); while (this.pegas) { this.pegas--; this.emitir('moeda'); this.avisar('moeda', { faltam: this.moedas.length }); }
    if (j.y < -7 || j.y > 22) return this.cair();
    const [sx, sy] = this.m.saida; if (this.rodou && !this.falhou && Math.abs(j.x - sx) < 0.7 && j.y > sy - 0.6 && j.y < sy + 6.5) { this.venceu = true; this.emitir('venceu'); }
  }
  solidas(ja) { return this.plataformas.filter(p => p.solida && !ja.has(p)); }
  queima(p) { if (p.cor !== 'vermelha') return false; this.cair(); return true; }
  cair() { this.mortes++; this.nascer(); this.ultimo = null; this.emitir('caiu'); this.avisar('cair'); }
  estado() { const j = this.j; return { j: [j.x, j.y, j.vx, j.vy, j.lado, +!!j.chao], g: this.valores.gravidade, r: { ...this.valores }, p: this.plataformas.map(p => [p._.id, p._.x, p._.y, p.largura, p.altura, p.cor, +!!p.solida, p.nome]), m: this.moedas, porta: this.porta && { ...this.porta }, l: this.linha, mortes: this.mortes }; }
}
