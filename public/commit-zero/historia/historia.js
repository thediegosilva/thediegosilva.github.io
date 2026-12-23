// História da temporada: 15 quadros parados, contados com câmera, luz e música (sem vídeo).
// Cada arte tem um mapa de profundidade (img/<nome>-p.webp, 255 = perto): a câmera anda "dentro" da imagem.
// Os tempos são compassos da trilha (2,4 s). Mudou a duração de um quadro? Mude também em ferramentas/gravar-historia.py.
const C = 2.4, V = '?v=104', AQUI = import.meta.url, url = f => new URL(f + V, AQUI);
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
const limitar = (v, a, b) => Math.max(a, Math.min(b, v)), suave = (a, b, v) => { v = limitar((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// de/ate: câmera deitada [x, y, zoom]; pe: a mesma coisa com o celular em pé. entra: corte | funde | glitch. bate: força do impacto na entrada.
export const QUADROS = [
  { img: 'mundos', t: 3, de: [.5, .56, 1.32], ate: [.5, .47, 1.07], pe: [[.3, .5, 1.05], [.74, .5, 1.05]], entra: 'funde', brasa: 0, falas: [[.7, 'Cada tecnologia é um mundo.'], [3.9, 'E todos viviam em paz.']] },
  { img: 'mesa', t: 2, de: [.5, .5, 1.07], ate: [.53, .56, 1.5], pe: [[.68, .5, 1.05], [.52, .56, 1.3]], entra: 'funde', falas: [[.8, 'Até que alguém quis todos eles.']] },
  { img: 'insano', t: 1, de: [.52, .4, 1.55], ate: [.52, .43, 1.36], pe: [[.5, .45, 1.2], [.52, .47, 1.08]], bate: .8, nome: ['Dr. Insano', 'O cientista'] },
  { img: 'trio', t: 1, de: [.25, .34, 1.95], ate: [.27, .36, 1.75], pe: [[.18, .42, 1.4], [.2, .44, 1.25]], bate: .8, lado: 'dir', nome: ['Sayron', 'Mestre do RPG'] },
  { img: 'trio', t: 1, de: [.75, .26, 1.8], ate: [.72, .27, 1.62], pe: [[.79, .4, 1.4], [.77, .42, 1.25]], bate: .8, nome: ['Bicudo', 'O caçador'] },
  { img: 'plano', t: 2, de: [.5, .68, 1.5], ate: [.5, .46, 1.07], pe: [[.3, .5, 1.05], [.68, .5, 1.05]], entra: 'glitch', falas: [[.5, 'O plano: dominar o universo do código.']] },
  { img: 'portal', t: 2, de: [.5, .52, 1.42], ate: [.5, .5, 1.07], pe: [[.5, .55, 1.4], [.5, .5, 1.05]], bate: 1.4, falas: [[.6, 'E abriram o portal.']] },
  { img: 'ceu', t: 2, de: [.3, .7, 1.7], ate: [.58, .42, 1.12], pe: [[.4, .6, 1.3], [.62, .5, 1.05]], entra: 'funde', falas: [[.7, 'O primeiro alvo: o Reino do Linux.']] },
  { img: 'ataque', t: 1, de: [.42, .5, 1.12], ate: [.46, .56, 1.42], pe: [[.34, .5, 1.05], [.48, .54, 1.2]], bate: 1.4 },
  { img: 'servidores', t: 1, de: [.72, .3, 1.7], ate: [.6, .46, 1.24], pe: [[.76, .5, 1.1], [.38, .56, 1.2]], bate: 1 },
  { img: 'exercito', t: 2, de: [.62, .36, 1.6], ate: [.5, .5, 1.07], pe: [[.68, .45, 1.2], [.34, .5, 1.05]], entra: 'glitch', bate: .6, falas: [[.6, 'Os Sentinelas tomaram tudo.']] },
  { img: 'queda', t: 2, de: [.42, .42, 1.6], ate: [.5, .5, 1.07], pe: [[.36, .45, 1.25], [.42, .5, 1.05]], bate: 1, falas: [[.8, 'O Reino do Linux caiu.']] },
  { img: 'quarto', t: 3, de: [.46, .58, 1.3], ate: [.52, .54, 1.16], pe: [[.42, .55, 1.15], [.56, .55, 1.05]], entra: 'preto', olhos: 1, brasa: 0, luz: .62, falas: [[1.4, 'Mas alguém ainda está lá dentro.'], [4.4, 'E acabou de acordar.']] },
  { img: 'capa', t: 1, de: [.74, .5, 1.5], ate: [.74, .5, 1.85], pe: [[.76, .5, 1.05], [.75, .48, 1.3]], bate: 1.6 },
  { img: 'capa', t: 2, de: [.5, .5, 1.07], ate: [.5, .5, 1.2], pe: [[.36, .5, 1.05], [.38, .5, 1.15]], bate: .7, titulo: 1, luz: .8 },
];
{ let t = 0; for (const q of QUADROS) { q.ini = t; q.dur = q.t * C; t += q.dur; } }
export const TOTAL = QUADROS.at(-1).ini + QUADROS.at(-1).dur;

// ---- Imagens: cada uma é baixada uma vez só, na ordem em que aparece.
const pedidas = {};
const imagem = f => pedidas[f] ||= new Promise(ok => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = () => { delete pedidas[f]; ok(null); }; i.src = url(f); });
const arte = n => Promise.all([imagem(`img/${n}.webp`), imagem(`img/${n}-p.webp`)]);
let trilha = null;
const baixarTrilha = () => trilha ||= fetch(url('trilha.mp3')).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(() => { trilha = null; return null; });
export async function preparar() { baixarTrilha(); for (const q of QUADROS) await arte(q.img); }

const VERTICE = 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}';
const PINTURA = `precision highp float;varying vec2 u;uniform sampler2D A,P;uniform vec4 vista;uniform vec3 anda;uniform vec4 fx;uniform vec4 luz;uniform vec2 tela;uniform float t,alfa;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float brasas(vec2 q,float e,float v){q=q*e+vec2(sin(t*.4+q.y*2.)*.25,-t*v);vec2 c=floor(q),f=fract(q)-.5;float r=h(c);vec2 d=f-vec2(r-.5,h(c+7.)-.5)*.6;return step(.8,r)*smoothstep(.07*(.4+r*.6),0.,length(d*vec2(1.,.75)))*(.55+.45*sin(t*5.*r+r*40.));}
void main(){
  vec2 s=vec2(u.x,1.-u.y),g=vec2(0);
  if(fx.x>0.){float l=floor(s.y*26.);float k=step(.62,h(vec2(l,floor(t*22.))));g.x=(h(vec2(l,floor(t*22.)+3.))-.5)*.16*fx.x*k;}
  vec2 c=vista.xy+(s-.5)*vista.zw+g,q=c;
  for(int i=0;i<4;i++){float d=texture2D(P,q).r-.4;q=c-(anda.xy+(c-vista.xy)*anda.z)*d;}
  q=clamp(q,.002,.998);float d=texture2D(P,q).r;vec2 ab=(s-.5)*fx.y*.03+vec2(fx.x*.006,0);
  vec3 k=vec3(texture2D(A,q+ab).r,texture2D(A,q).g,texture2D(A,q-ab).b);
  float quente=smoothstep(.12,.5,k.r-max(k.g,k.b)*.85);k*=1.+quente*luz.y*(.24*sin(t*2.1+d*5.)+.12*sin(t*5.3+q.x*9.));
  float nevoa=n(q*vec2(5.,7.)+vec2(t*.22,t*.05))*.6+n(q*vec2(11.,15.)-vec2(t*.3,0))*.4;k+=mix(vec3(.10,.10,.12),vec3(.22,.05,.05),luz.y)*nevoa*nevoa*(1.-d)*luz.z;
  vec2 e=vec2(s.x*tela.x/tela.y,s.y);k+=(vec3(1.,.36,.12)*brasas(e+anda.xy*2.,9.,-.9)+vec3(1.,.5,.2)*brasas(e+anda.xy*4.+3.,5.,-.8))*luz.y;
  vec2 b=s-.5;k*=(1.-dot(b,b)*.85)*luz.x;k+=vec3(1.,.8,.75)*fx.z;
  if(fx.w<1.){float a=fx.w*.62*(1.-b.x*b.x*1.8);k*=smoothstep(0.,.10,a-abs(b.y))*step(.001,fx.w);}
  k+=(h(s*tela+fract(t)*91.)-.5)*.035;float m=alfa>=1.?1.:smoothstep(0.,.35,alfa*1.35-(1.-d));gl_FragColor=vec4(k,m);}`;

class Pintor {
  constructor(tela) {
    this.tela = tela; this.tex = new Map();
    const gl = this.gl = tela.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) { this.c2 = tela.getContext('2d'); return; }
    const p = this.p = gl.createProgram();
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, PINTURA]]) { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p');
    const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['A', 'P', 'vista', 'anda', 'fx', 'luz', 'tela', 't', 'alfa'].map(n => [n, gl.getUniformLocation(p, n)]));
    gl.uniform1i(this.u.A, 0); gl.uniform1i(this.u.P, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  medir() { const r = Math.min(devicePixelRatio || 1, 1.5, 1920 / Math.max(innerWidth, innerHeight) + .001), w = Math.round(innerWidth * Math.max(r, .75)), h = Math.round(innerHeight * Math.max(r, .75)); if (this.tela.width !== w || this.tela.height !== h) { this.tela.width = w; this.tela.height = h; } this.gl?.viewport(0, 0, w, h); }
  subir(nome, imgs) { // põe a arte na placa de vídeo antes de ela aparecer, para o corte não engasgar
    if (this.tex.has(nome)) return; if (!this.gl) { this.tex.set(nome, imgs); return; }
    const gl = this.gl; this.tex.set(nome, imgs.map(i => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); i ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; }));
  }
  soltar(fica) { for (const [n, x] of this.tex) if (!fica.includes(n)) { if (this.gl) x.forEach(i => this.gl.deleteTexture(i)); this.tex.delete(n); } }
  limpar() { if (this.gl) { this.gl.clearColor(0, 0, 0, 1); this.gl.clear(this.gl.COLOR_BUFFER_BIT); } else { this.c2.globalAlpha = 1; this.c2.fillStyle = '#000'; this.c2.fillRect(0, 0, this.tela.width, this.tela.height); } }
  pintar(q, s, t, calmo, alfa) {
    const x = this.tex.get(q.img); if (!x) return; const L = this.tela.width, H = this.tela.height, r = L / H, emPe = r < 1, [de, ate] = emPe ? q.pe : [q.de, q.ate];
    const k = limitar(s / q.dur, 0, 1), m = k + .12 * Math.sin(k * Math.PI), bate = q.bate && !calmo ? q.bate * Math.exp(-s * 7) : 0, v = de.map((a, i) => a + (ate[i] - a) * m);
    const z = v[2] * (1 + bate * .1), w = (r < 16 / 9 ? r / (16 / 9) : 1) / z, h = (r < 16 / 9 ? 1 : 16 / 9 / r) / z, treme = bate * .012;
    const cx = limitar(v[0] + Math.sin(s * 71) * treme, w / 2, 1 - w / 2), cy = limitar(v[1] + Math.cos(s * 83) * treme, h / 2, 1 - h / 2);
    let luz = q.luz ?? 1, olho = 1;
    if (q.olhos) { olho = s < .9 ? 0 : s < 2 ? .22 * Math.sin((s - .9) / 1.1 * Math.PI) : s < 3.6 ? .5 * Math.sin((s - 2) / 1.6 * Math.PI) ** .7 : suave(3.6, 4.6, s); luz *= 1 - suave(6.3, 7, s); if (olho > .995) olho = 1; }
    if (!this.gl) { if (x[0]) { const i = x[0]; this.c2.globalAlpha = alfa * luz * (olho > .02); this.c2.drawImage(i, (cx - w / 2) * i.width, (cy - h / 2) * i.height, w * i.width, h * i.height, 0, 0, L, H); } return; }
    const gl = this.gl, u = this.u, forca = calmo ? .35 : 1, lado = (k - .5) * (ate[0] >= de[0] ? 1 : -1), glitch = q.entra === 'glitch' && !calmo ? Math.max(0, 1 - s / .4) : 0;
    x.forEach((y, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, y); });
    gl.uniform4f(u.vista, cx, cy, w, h); gl.uniform3f(u.anda, lado * .034 * forca, (k - .5) * .012 * forca, (k - .5) * (ate[2] > de[2] ? 1 : -1) * .13 * forca);
    gl.uniform4f(u.fx, glitch, bate, bate * .16, olho); gl.uniform4f(u.luz, luz, q.brasa ?? 1, q.img === 'mundos' ? .3 : .8, 0); gl.uniform2f(u.tela, L, H); gl.uniform1f(u.t, t); gl.uniform1f(u.alfa, alfa); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  fim() { this.soltar([]); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };

// Mostra a história por cima de tudo. Termina sozinha, no botão Pular ou no Esc. aoSair roda antes de ela sumir, para a tela de baixo já estar pronta.
export function contar({ aoSair } = {}) {
  return new Promise(fim => {
    if (!document.querySelector('link[data-historia]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = url('historia.css'); l.dataset.historia = ''; document.head.append(l); }
    const calmo = ler('gdr.calmo') === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : +ler('gdr.calmo') > 0, vol = parseFloat(ler('gdr.volume')), volume = Number.isFinite(vol) ? limitar(vol, 0, 1) : .8;
    const raiz = el('section'), tela = el('canvas'), texto = el('div', 'hTexto'), pular = el('button', 'hPular', 'Pular'), dica = el('p', 'hDica', matchMedia('(pointer: coarse)').matches ? 'Toque para avançar' : 'Espaço avança · Esc pula');
    raiz.id = 'historia'; raiz.setAttribute('aria-label', 'História da temporada'); raiz.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000'; texto.setAttribute('aria-live', 'polite'); pular.type = 'button'; raiz.append(tela, texto, dica, pular); document.body.append(raiz); raiz.tabIndex = -1; raiz.focus({ preventScroll: true });
    const pintor = new Pintor(tela); let atual = -1, falou = -1, base = 0, desde = 0, andando = false, acabou = false, vez = 0, ctx = null, faixa = null, fonte = null, ganho = null, espera = 0;

    // ---- Som: a trilha é uma gravação só, tocada a partir do ponto em que a história está.
    const Som = window.AudioContext || window.webkitAudioContext;
    if (Som && volume > 0) { ctx = new Som(); ctx.resume().catch(() => {}); ganho = ctx.createGain(); ganho.gain.value = volume; ganho.connect(ctx.destination); baixarTrilha().then(b => b && ctx.decodeAudioData(b.slice(0))).then(b => { faixa = b || null; if (andando && !acabou) tocar(); }).catch(() => {}); }
    const calar = () => { if (!fonte) return; const { s, g } = fonte; fonte = null; g.gain.setTargetAtTime(0, ctx.currentTime, .03); s.stop(ctx.currentTime + .2); };
    const tocar = () => { calar(); const t = agora(); if (!faixa || t >= faixa.duration) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = faixa; s.connect(g).connect(ganho); g.gain.setValueAtTime(t ? 0 : 1, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + .03); s.start(0, t); fonte = { s, g }; };
    const agora = () => base + (andando ? (performance.now() - desde) / 1000 : 0);
    const andar = () => { if (andando || acabou || document.hidden) return; desde = performance.now(); andando = true; tocar(); };
    const parar = () => { if (!andando) return; base = agora(); andando = false; calar(); };
    const ir = i => { if (acabou) return; if (i >= QUADROS.length) return sair(); parar(); base = QUADROS[Math.max(0, i)].ini; atual = -1; };

    function escrever(q, s) {
      let i = -1; if (q.falas) q.falas.forEach(([t], k) => { if (s >= t) i = k; }); else if ((q.nome || q.titulo) && s > .12) i = 0;
      if (i === falou) return; falou = i; texto.replaceChildren(); if (i < 0) return;
      if (q.titulo) { const b = el('div', 'hTitulo'); b.append(el('strong', '', 'Commit Zero'), el('span', '', 'Batalha dos Mundos'), el('em', '', 'Temporada 1 · Reino do Linux')); texto.append(b); }
      else if (q.nome) { const b = el('div', 'hNome' + (q.lado ? ' dir' : '')); b.append(el('strong', '', q.nome[0]), el('span', '', q.nome[1])); texto.append(b); }
      else texto.append(el('p', 'hFala', q.falas[i][1]));
    }
    function quadro() {
      if (acabou) return; vez = requestAnimationFrame(quadro); pintor.medir();
      const t = agora(); if (t >= TOTAL) return sair();
      const i = QUADROS.findLastIndex(q => t >= q.ini), q = QUADROS[i];
      if (!pintor.tex.has(q.img)) { parar(); if (espera !== i + 1) { espera = i + 1; arte(q.img).then(x => { espera = 0; if (!acabou) pintor.subir(q.img, x); }); } raiz.classList.add('carrega'); return; }
      raiz.classList.remove('carrega'); andar();
      if (i !== atual) { atual = i; falou = -2; texto.replaceChildren(); const p = QUADROS[i + 1], ant = QUADROS[i - 1]; dica.classList.toggle('some', i > 1);
        if (p) arte(p.img).then(x => setTimeout(() => { if (!acabou && atual === i) { pintor.soltar([ant?.img, q.img, p.img]); pintor.subir(p.img, x); } }, 700)); }
      const s = t - q.ini, funde = q.entra === 'funde' ? limitar(s / .7, 0, 1) : 1, ant = QUADROS[i - 1];
      pintor.limpar(); if (funde < 1 && ant && pintor.tex.has(ant.img)) pintor.pintar(ant, ant.dur, t, calmo, 1); pintor.pintar(q, s, t, calmo, funde); escrever(q, s);
    }
    function sair() {
      if (acabou) return; acabou = true; cancelAnimationFrame(vez); removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', visivel);
      if (ganho) { ganho.gain.setTargetAtTime(0, ctx.currentTime, .18); setTimeout(() => ctx.close(), 900); }
      raiz.inert = true; aoSair?.(); raiz.classList.add('sair'); setTimeout(() => { pintor.fim(); raiz.remove(); fim(); }, 800);
    }
    const tecla = e => {
      if (e.ctrlKey || e.altKey || e.metaKey || /^(F\d+|Tab|Shift|Control|Alt|AltGraph|Meta|Dead)$/.test(e.key)) return; e.stopPropagation(); if (e.repeat) { e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); sair(); } else if (e.key === ' ' || e.key === 'ArrowRight' || (e.key === 'Enter' && document.activeElement !== pular)) { e.preventDefault(); ir(atual + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(atual - 1); }
    };
    const visivel = () => { if (document.hidden) parar(); };
    addEventListener('keydown', tecla, true); document.addEventListener('visibilitychange', visivel); pular.addEventListener('click', e => { e.stopPropagation(); sair(); }); raiz.addEventListener('click', () => { if (atual >= 0) ir(atual + 1); });
    raiz.ir = s => { parar(); base = s; atual = -1; }; // usado nos testes
    preparar(); quadro();
  });
}
