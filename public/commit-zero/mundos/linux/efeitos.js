// O que o Arquiteto faz com o cenário, visto na tela: zonas de luz, interruptores, caixas, buracos, destroços, poeira e fumaça.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { T, centro } from './logica.js?v=105';
import { ESTANTE } from './mundo.js?v=105';
import { AJUSTES as K } from './ajustes.js?v=105';
const r = (a, b) => a + Math.random() * (b - a), MAXB = 5, MAXP = 260, MAXD = 170;
const M4 = new THREE.Matrix4(), E4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), COR = new THREE.Color();

// ---- BURACOS: o material das salas deixa de existir dentro deles (visão, luz e sombra passam de verdade).
const furos = { n: { value: 0 }, b: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) } };
export function furar(mat) {
  mat.onBeforeCompile = s => {
    s.uniforms.uFuros = furos.b; s.uniforms.uNFuros = furos.n;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFuro;').replace('#include <project_vertex>', '#include <project_vertex>\nvFuro = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nfloat dente(float x) { return abs(fract(x) - .5) * 2. - .5; }\nvarying vec3 vFuro; uniform vec4 uFuros[${MAXB}]; uniform int uNFuros;`).replace('#include <clipping_planes_fragment>', `
      for (int i = 0; i < ${MAXB}; i++) { if (i >= uNFuros) break; vec4 f = uFuros[i]; vec3 p = vFuro;
        if (f.w < 1.5) { vec2 d = p.xz - f.xy; float a = f.z < .5 ? d.x : d.y, c = f.z < .5 ? d.y : d.x; if (abs(c) < 1.6 && p.y > .02 && abs(a) + .2 * dente(p.y * 1.3 + sign(a) * .3) + .11 * dente(p.y * 4.1 + sign(a)) + .04 * dente(p.y * 11.) < 1.03 - .1 * p.y && p.y + .2 * dente(a * 1.7) + .12 * dente(a * 5.3 + .2) + .04 * dente(a * 13.) < 2.35) discard; }
        else if (abs(p.y - f.z) < .4) { vec2 d = p.xz - f.xy; float g = atan(d.y, d.x); if (length(d) + .2 * dente(g * .955) + .12 * dente(g * 2.069 + .3) < 1.) discard; } }
      #include <clipping_planes_fragment>`);
  };
  mat.customProgramCacheKey = () => 'furo'; return mat;
}
export const sombraFurada = furar(new THREE.MeshDepthMaterial());
function amassar(geo, k) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = Math.sin(V.x * 7.1 + V.y * 5.3) * Math.cos(V.z * 6.7 + V.y * 3.1); p.setXYZ(i, V.x + n * k, V.y + Math.sin(V.x * 5 + V.z * 9) * k * 0.5, V.z + n * k * 0.4); } geo.computeVertexNormals(); return geo; }

export class Efeitos {
  constructor(cena, jogo, leve) {
    this.cena = cena; this.jogo = jogo; this.leve = leve; this.zonas = new THREE.Group(); cena.add(this.zonas); this.chaveZonas = ''; this.nFuros = 0;
    this.montarParticulas(); this.montarDestrocos(); this.montarInterruptores(); this.montarObjetos(); this.montarEstantes(); this.montarCiladas();
    this.matFuro = new THREE.MeshStandardMaterial({ color: 0x4b423a, roughness: 1, side: THREE.BackSide });
  }

  // ---- Partículas: um só desenho para fumaça, poeira, brasa e faísca
  montarParticulas() {
    const g = new THREE.BufferGeometry(); this.P = Array.from({ length: MAXP }, () => ({ vida: 0 })); this.iP = 0;
    for (const [n, k] of [['position', 3], ['cor', 4], ['tam', 1]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(MAXP * k), k).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alt: { value: 700 } },
      vertexShader: 'attribute vec4 cor; attribute float tam; varying vec4 vC; uniform float alt; void main(){ vC = cor; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = tam * alt / max(.3, -p.z); }',
      fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * smoothstep(1., .15, d); if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }' });
    this.pontos = new THREE.Points(g, m); this.pontos.frustumCulled = false; this.cena.add(this.pontos);
  }
  soltar(n, x, y, z, o) {
    if (this.leve) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const p = this.P[this.iP = (this.iP + 1) % MAXP], e = o.espalha ?? 0.3, v = o.vel ?? 0.4; Object.assign(p, { x: x + r(-e, e), y: y + r(-e, e) * (o.chato ?? 1), z: z + r(-e, e), vx: r(-v, v), vy: (o.sobe ?? 0) + r(-v, v) * 0.5, vz: r(-v, v), g: o.g ?? 0, tam: r(0.7, 1.3) * (o.tam ?? 0.3), cresce: o.cresce ?? 0.4, cor: o.cor, a: o.a ?? 0.5, vida: r(0.7, 1.2) * (o.vida ?? 1.2), total: 0 }); p.total = p.vida; }
  }
  fumaca(p, n = 1) { this.soltar(n, p.x, p.y, p.z, { cor: [0.12, 0.11, 0.1], sobe: 0.8, tam: 0.28, vida: 1.8, a: 0.55, vel: 0.25, espalha: 0.2 }); }
  brasa(p, n = 1) { this.soltar(n, p.x, p.y, p.z, { cor: [1.6, 0.5, 0.08], sobe: 1.1, tam: 0.035, vida: 0.9, a: 1, vel: 0.6, cresce: 0, espalha: 0.3 }); }
  poeira(x, y, z, n = 14, e = 0.6) { this.soltar(n, x, y, z, { cor: [0.42, 0.37, 0.31], sobe: 0.1, tam: 0.55, vida: 2.2, a: 0.4, vel: 0.7, espalha: e, g: 0.15 }); }
  faisca(x, y, z, n = 16) { this.soltar(n, x, y, z, { cor: [1.5, 1.4, 1], tam: 0.03, vida: 0.5, a: 1, vel: 2.4, g: 7, cresce: 0, espalha: 0.05 }); }

  // ---- Destroços: caem, quicam e ficam no chão
  montarDestrocos() {
    const g = new THREE.IcosahedronGeometry(0.5, 0); this.D = []; this.iD = 0;
    this.destrocos = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), MAXD); this.destrocos.count = 0; this.destrocos.frustumCulled = false; this.destrocos.castShadow = this.destrocos.receiveShadow = true; this.cena.add(this.destrocos);
  }
  quebrar(n, x, y, z, { cor = 0x6b6055, tam = 0.22, vel = 1.6, espalha = 0.7, chato = 0.6, parado = false } = {}) {
    for (let i = 0; i < n; i++) {
      const k = this.iD; this.iD = (this.iD + 1) % MAXD; const t = tam * r(0.35, 1.3);
      this.D[k] = { x: x + r(-espalha, espalha), y: parado ? t * 0.25 : y + r(-0.3, 0.3), z: z + r(-espalha, espalha), vx: parado ? 0 : r(-vel, vel), vy: parado ? 0 : r(-0.5, vel), vz: parado ? 0 : r(-vel, vel), rx: r(0, 6), ry: r(0, 6), gx: r(-5, 5), sx: t * r(0.7, 1.5), sy: t * chato, sz: t, quieto: false };
      this.destrocos.setColorAt(k, COR.set(cor).multiplyScalar(r(0.6, 1.15))); this.destrocos.count = Math.max(this.destrocos.count, k + 1);
    }
    this.destrocos.instanceColor.needsUpdate = true;
  }

  // ---- Interruptores: verde pronto, branco aceso, vermelho arrancado, apagado sem lâmpada
  montarInterruptores() {
    const qs = this.jogo.mundo.circuitos, caixa = new THREE.BoxGeometry(0.2, 0.3, 0.07), cano = new THREE.BoxGeometry(0.035, 1.3, 0.035).translate(0, 0.78, -0.01), alav = new THREE.BoxGeometry(0.05, 0.13, 0.07), led = new THREE.BoxGeometry(0.1, 0.03, 0.02).translate(0, -0.1, 0.045);
    const aco = new THREE.MeshStandardMaterial({ color: 0x23282a, roughness: 0.7, metalness: 0.3 });
    this.inter = { base: new THREE.InstancedMesh(mergeGeometries([caixa, cano]), aco, qs.length), alav: new THREE.InstancedMesh(alav, new THREE.MeshStandardMaterial({ color: 0xd8260f, roughness: 0.5, emissive: 0x400800 }), qs.length), led: new THREE.InstancedMesh(led, new THREE.MeshBasicMaterial({ color: 0xffffff }), qs.length) };
    for (const m of Object.values(this.inter)) { m.frustumCulled = false; this.cena.add(m); }
    this.chaveInter = '';
  }
  atualizarInterruptores() {
    const qs = this.jogo.mundo.circuitos, ch = qs.map(q => `${+q.ligado}${+q.fio}${+this.jogo.mundo.funciona(q)}`).join(); if (ch === this.chaveInter) return; this.chaveInter = ch;
    qs.forEach((q, i) => {
      const giro = Math.atan2(-q.dx, -q.dz), torto = q.fio ? 0 : 0.5; Q.setFromEuler(EU.set(0, giro, torto, 'YXZ'));
      this.inter.base.setMatrixAt(i, M4.compose(V.set(q.x, q.y - (q.fio ? 0 : 0.12), q.z), Q, W.set(1, 1, 1))); this.inter.led.setMatrixAt(i, M4);
      Q.setFromEuler(EU.set(q.ligado ? -0.6 : 0.6, giro, torto, 'YXZ')); this.inter.alav.setMatrixAt(i, M4.compose(V.set(q.x - q.dx * 0.06, q.y + 0.03 - (q.fio ? 0 : 0.12), q.z - q.dz * 0.06), Q, W.set(1, 1, 1)));
      this.inter.led.setColorAt(i, COR.set(!q.fio ? 0xff2010 : !this.jogo.mundo.funciona(q) ? 0x151515 : q.ligado ? 0xffffff : 0x20ff60));
    });
    for (const m of Object.values(this.inter)) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  // ---- Zona de luz no chão, recortada pela sombra das paredes: a borda mostra até onde você está seguro
  atualizarZonas() {
    const M = this.jogo.mundo, ch = M.acesas.map(p => `${p.x},${p.z}`).join('|') + this.jogo.portas.map(p => +p.aberta).join('') + M.paredes.length; if (ch === this.chaveZonas) return; this.chaveZonas = ch;
    this.zonas.children.forEach(m => m.geometry.dispose()); this.zonas.clear(); this.matZona ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const p of M.acesas) {
      const n = 96, pos = [], cor = [], idx = []; COR.set(p.cor).lerp(new THREE.Color(1, 1, 1), 0.6);
      for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let d = K.luz.raio; for (let t = 0.6; t <= K.luz.raio; t += 0.2) if (!M.jogo.ve(p, { x: p.x + c * (t + 0.2), z: p.z + s * (t + 0.2) })) { d = t; break; }
        const cheio = d >= K.luz.raio; for (const [q, b] of [[0, 0.1], [Math.max(0, d - 0.22), 0.07], [d, cheio ? 0.42 : 0.05]]) { pos.push(p.x + c * q, 0.025, p.z + s * q); cor.push(COR.r * b, COR.g * b, COR.b * b); }
        if (i < n) { const k = i * 3; idx.push(k, k + 1, k + 4, k + 1, k + 2, k + 5, k + 1, k + 5, k + 4); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); this.zonas.add(new THREE.Mesh(g, this.matZona));
    }
  }

  // ---- Caixas e carrinhos
  montarObjetos() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#7a5c3a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3c2a18'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 26) { g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,10,0,${r(0.03, 0.16)})`; g.fillRect(r(0, 128), r(0, 128), r(4, 40), 1.5); } g.lineWidth = 14; g.strokeStyle = '#5a4026'; g.strokeRect(6, 6, 116, 116); g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.stroke();
    const mapa = new THREE.CanvasTexture(c); mapa.colorSpace = THREE.SRGBColorSpace;
    const b = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), rodas = [[-0.45, -0.34], [0.45, -0.34], [-0.45, 0.34], [0.45, 0.34]];
    const carro = mergeGeometries([b(0, 0.24, 0, 1.2, 0.06, 0.86), b(0, 0.86, 0, 1.2, 0.05, 0.86), ...rodas.map(([x, z]) => b(x * 1.25, 0.55, z * 1.2, 0.05, 0.7, 0.05)), ...rodas.map(([x, z]) => b(x, 0.1, z, 0.16, 0.18, 0.07)), b(-0.68, 1.02, 0, 0.04, 0.04, 0.86), b(0.2, 1.06, 0.1, 0.5, 0.36, 0.4), b(-0.3, 0.42, -0.1, 0.4, 0.3, 0.5)]);
    this.obj = { caixa: new THREE.InstancedMesh(new THREE.BoxGeometry(0.92, 0.92, 0.92).translate(0, 0.46, 0), new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.9 }), 30), carrinho: new THREE.InstancedMesh(carro, new THREE.MeshStandardMaterial({ color: 0x7c8488, roughness: 0.5, metalness: 0.5 }), 30) };
    for (const m of Object.values(this.obj)) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.cena.add(m); }
  }
  atualizarObjetos() {
    const n = { caixa: 0, carrinho: 0 };
    for (const o of this.jogo.mundo.objetos) if (!o.quebrado) this.obj[o.tipo].setMatrixAt(n[o.tipo]++, this.poseObjeto(o));
    for (const k in n) { this.obj[k].count = n[k]; this.obj[k].instanceMatrix.needsUpdate = true; }
  }

  // ---- Estantes de servidor: em pé no batente, tombadas no vão ou em pedaços
  montarEstantes() {
    const { fundo: f, larg: w, alt: h } = ESTANTE, b = (x, y, z, a, c, d, tom = 0.05) => { const g = new THREE.BoxGeometry(a, c, d).translate(x, y, z), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = tom * (0.3 + 0.2 * Math.abs(Math.sin(i * 2.3 + y * 7))); k.set([v, v * 1.06, v * 1.14], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; }, aco = [], luz = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) aco.push(b(x * (f / 2 - 0.03), h / 2, z * (w / 2 - 0.03), 0.06, h, 0.06));
    for (const y of [0.03, h - 0.03]) aco.push(b(0, y, 0, f, 0.06, w)); aco.push(b(0, h / 2, 0, f * 0.35, h - 0.1, w - 0.1));
    for (let i = 0; i < 8; i++) { const y = 0.2 + i * 0.235, t = f - 0.07 - (i * 5 % 3) * 0.035; aco.push(b(0, y, 0, t, 0.19, w - 0.14, [0.1, 0.055, 0.075][i % 3]), b(0, y, 0, f - 0.12, 0.13, w - 0.03, 0.035)); for (const l of [-1, 1]) luz.push(b((i % 3 - 1) * 0.08, y, l * (w / 2 - 0.012), 0.09, 0.022, 0.012)); for (const l of [-1, 1]) { luz.push(b(l * (t / 2 + 0.004), y + 0.04, l * (w / 2 - 0.16), 0.012, 0.022, 0.09)); if (i % 2) luz.push(b(l * (t / 2 + 0.004), y - 0.03, l * (w / 2 - 0.28), 0.012, 0.022, 0.03)); } }
    const n = this.jogo.mundo.estantes.length; this.est = { aco: new THREE.InstancedMesh(mergeGeometries(aco), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }), n), luz: new THREE.InstancedMesh(mergeGeometries(luz), new THREE.MeshBasicMaterial({ color: 0xffa726 }), n) };
    for (const m of Object.values(this.est)) { m.frustumCulled = false; this.cena.add(m); } this.est.aco.castShadow = this.est.aco.receiveShadow = true; this.tremeEst = new Map(); this.chaveEst = '';
  }
  atualizarEstantes(dt) {
    const es = this.jogo.mundo.estantes; for (const [e, t] of this.tremeEst) t > dt ? this.tremeEst.set(e, t - dt) : this.tremeEst.delete(e);
    const ch = es.map(e => `${e.estado}${e.queda.toFixed(3)}`).join() + (this.tremeEst.size ? Math.random() : ''); if (ch === this.chaveEst) return; this.chaveEst = ch; let n = 0;
    for (const e of es) {
      if (e.estado === 2) continue; const q = e.queda * e.queda, treme = this.tremeEst.has(e) ? r(-0.04, 0.04) : 0, giro = e.lado * (q * (Math.PI / 2 - 0.05) + treme); // tomba em torno do pé, para dentro do vão
      M4.makeTranslation(e.x, 0, e.z).multiply(E4.makeRotationY(e.eixo === 'z' ? 0 : -Math.PI / 2)).multiply(E4.makeTranslation(e.lado * (ESTANTE.recuo - ESTANTE.fundo / 2), Math.abs(treme), 0)).multiply(E4.makeRotationZ(giro)).multiply(E4.makeTranslation(e.lado * ESTANTE.fundo / 2, 0, 0));
      this.est.aco.setMatrixAt(n, M4); this.est.luz.setMatrixAt(n++, M4);
    }
    for (const m of Object.values(this.est)) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  }

  // ---- Ciladas: cabo na altura da canela entre dois grampos, com uma luz vermelha que pisca
  montarCiladas() {
    const b = (x, y, a, c, d) => new THREE.BoxGeometry(a, c, d).translate(x, y, 0), n = 8, cabo = mergeGeometries([b(0, 0.24, T, 0.018, 0.018), b(0, 0.17, T, 0.012, 0.012), b(-T / 2 + 0.05, 0.15, 0.1, 0.3, 0.12), b(T / 2 - 0.05, 0.15, 0.1, 0.3, 0.12)]), led = mergeGeometries([b(-T / 2 + 0.11, 0.25, 0.03, 0.05, 0.05), b(T / 2 - 0.11, 0.25, 0.03, 0.05, 0.05)]);
    this.cil = { cabo: new THREE.InstancedMesh(cabo, new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.5, metalness: 0.5, emissive: 0x240300 }), n), led: new THREE.InstancedMesh(led, new THREE.MeshBasicMaterial({ color: 0xff2010 }), n) }; for (const m of Object.values(this.cil)) { m.count = 0; m.frustumCulled = false; this.cena.add(m); } this.chaveCil = '';
  }
  atualizarCiladas(dt) {
    const l = this.jogo.mundo.ciladas; this.cilT = (this.cilT || 0) + dt; this.cil.led.material.color.setHex(this.cilT % 1.4 < 0.7 ? 0xff2010 : 0x4a0804); const ch = l.map(c => c.vao).join(); if (ch === this.chaveCil) return; this.chaveCil = ch;
    l.slice(0, 8).forEach((c, i) => { M4.makeRotationY(c.eixo === 'z' ? 0 : Math.PI / 2).setPosition(c.x, 0, c.z); for (const m of Object.values(this.cil)) m.setMatrixAt(i, M4); }); for (const m of Object.values(this.cil)) { m.count = Math.min(8, l.length); m.instanceMatrix.needsUpdate = true; }
  }

  // ---- Interior dos buracos. Os de uma partida salva já nascem com o entulho no chão.
  atualizarFuros(agora) {
    const M = this.jogo.mundo, n = M.paredes.length + M.tetos.length; if (n === this.nFuros) return;
    this.vistos ??= new Set(); this.furos = [];
    for (const p of M.paredes) {
      const c = centro(p.c, p.l); this.furos.push(new THREE.Vector4(c.x, c.z, p.vertical ? 0 : 1, 1)); const ch = `p${p.c},${p.l}`; if (this.vistos.has(ch)) continue; this.vistos.add(ch);
      const g = amassar(new THREE.BoxGeometry(2.45, 2.6, T - 0.04, 6, 6, 5), 0.09), idx = [...g.index.array], fora = g.groups.filter(q => q.materialIndex < 4).flatMap(q => idx.slice(q.start, q.start + q.count)); g.setIndex(fora); g.clearGroups();
      const m = new THREE.Mesh(g, this.matFuro); m.position.set(c.x, 1.28, c.z); if (!p.vertical) m.rotation.y = Math.PI / 2; m.receiveShadow = true; this.cena.add(m);
      this.quebrar(26, c.x, 1.2, c.z, { parado: !agora, espalha: 1.1, tam: 0.3 }); if (agora) this.poeira(c.x, 1.2, c.z, 40, 1.2);
    }
    for (const t of M.tetos) {
      this.furos.push(new THREE.Vector4(t.x, t.z, t.altura, 2)); const ch = `t${t.x},${t.z}`; if (this.vistos.has(ch)) continue; this.vistos.add(ch);
      const m = new THREE.Mesh(amassar(new THREE.CylinderGeometry(1.3, 1.22, 2.6, 18, 5, true), 0.1), this.matFuro); m.position.set(t.x, t.altura + 1.28, t.z); this.cena.add(m);
      this.quebrar(18, t.x, t.altura - 0.3, t.z, { parado: !agora, espalha: 0.9, tam: 0.26, vel: 0.9 }); if (agora) this.poeira(t.x, t.altura - 0.4, t.z, 34, 0.8);
    }
    this.nFuros = n;
  }

  // Poucos buracos por vez no material: os mais perto da câmera, até onde a névoa deixa ver.
  escolherFuros() { const j = this.jogo.jogador; if (!this.furos?.length) { furos.n.value = 0; return; } const l = this.furos.map(f => [f, Math.hypot(f.x - j.x, f.y - j.z)]).filter(q => q[1] < 26).sort((a, b) => a[1] - b[1]).slice(0, MAXB); l.forEach(([f], i) => furos.b.value[i].copy(f)); furos.n.value = l.length; }

  poseObjeto(o) { // arremessado, gira em torno do próprio meio
    const Y = o.giro + o.id * 0.7 % 0.5; M4.makeRotationY(Y); if (o.y > 0 || Math.abs(o.rolo) > 0.01) { const eixo = new THREE.Vector3(o.vz, 0, -o.vx); if (eixo.lengthSq() > 0.01) o.eixo = eixo.normalize(); M4.premultiply(new THREE.Matrix4().makeTranslation(0, -0.45, 0)).premultiply(new THREE.Matrix4().makeRotationAxis(o.eixo || new THREE.Vector3(1, 0, 0), o.rolo)); return M4.premultiply(new THREE.Matrix4().makeTranslation(o.x, o.y + 0.45, o.z)); }
    return M4.setPosition(o.x, 0, o.z);
  }
  // ---- Eventos das regras viram imagem
  evento(e) {
    const M = this.jogo.mundo, s = this.jogo.sentinela, teto = p => M.jogo.salaDe(p) && (this.jogo.lampadas.find(l => l.sala === M.jogo.salaDe(p))?.altura ?? 2.9);
    switch (e.tipo) {
      case 'cava': { const y = teto(s) || 2.9; this.poeira(s.x, y - 0.2, s.z, 3, 0.5); if (Math.random() < 0.6) this.quebrar(1, s.x, y - 0.3, s.z, { espalha: 0.5, tam: 0.12, vel: 0.6 }); break; }
      case 'forro': { const y = teto(s); if (y) this.poeira(s.x, y - 0.15, s.z, 3, 0.25); break; }
      case 'rompe': { const y = teto(s) || 2.9; this.poeira(s.x, y - 0.2, s.z, 6, 0.6); this.quebrar(2, s.x, y - 0.2, s.z, { espalha: 0.6, tam: 0.14, vel: 0.5 }); break; }
      case 'impacto': { const x = s.x + Math.sin(s.dir) * 1.2, z = s.z + Math.cos(s.dir) * 1.2; this.poeira(x, 1.5, z, 8, 0.6); this.quebrar(2, x, 1.4, z, { espalha: 0.4, tam: 0.12, vel: 1.2 }); break; }
      case 'caiu': this.poeira(s.x, 0.3, s.z, 26, 0.9); break;
      case 'eletrico': { const b = s.braco?.alvo; if (b) this.faisca(b.x, b.y, b.z, 10); break; }
      case 'fioArrancado': this.faisca(e.circuito.x, e.circuito.y, e.circuito.z, 34); break;
      case 'lampadaQuebrada': this.faisca(e.lampada.x, e.lampada.altura - 0.2, e.lampada.z, 40); this.quebrar(10, e.lampada.x, e.lampada.altura - 0.2, e.lampada.z, { cor: 0xcfd8dc, tam: 0.07, vel: 1.4, espalha: 0.3, chato: 0.2 }); break;
      case 'armarioQuebrado': this.quebrar(8, e.armario.entrada.x, 1, e.armario.entrada.z, { cor: 0x33453f, tam: 0.2, chato: 0.12 }); break;
      case 'arrancaPorta': { const a = e.armario, x = a.x - a.dx * 0.45, z = a.z - a.dz * 0.45; for (const y of [0.4, 1.1, 1.9]) this.faisca(x - a.dz * 0.36, y, z + a.dx * 0.36, 9); this.poeira(x, 1.2, z, 12, 0.5); this.quebrar(6, x, 1.3, z, { cor: 0x3f5a52, tam: 0.09, chato: 0.3, vel: 1.3 }); break; }
      case 'objetoLancado': this.poeira(e.objeto.x, 0.6, e.objeto.z, 10, 0.5); this.quebrar(3, e.objeto.x, 0.7, e.objeto.z, { cor: e.objeto.tipo === 'caixa' ? 0x7a5c3a : 0x7c8488, tam: 0.12, chato: 0.2 }); break;
      case 'objetoBateu': if (e.forca > 0.3) this.poeira(e.objeto.x, 0.2, e.objeto.z, 7, 0.4); break;
      case 'objetoQuebrado': this.quebrar(14, e.objeto.x, 0.6, e.objeto.z, { cor: e.objeto.tipo === 'caixa' ? 0x7a5c3a : 0x7c8488, tam: 0.3, chato: 0.18 }); this.poeira(e.objeto.x, 0.5, e.objeto.z, 8); break;
      case 'estanteCaiu': this.poeira(e.estante.x, 0.3, e.estante.z, 26, 0.9); this.faisca(e.estante.x, 0.5, e.estante.z, 22); this.quebrar(5, e.estante.x, 0.6, e.estante.z, { cor: 0x2b3238, tam: 0.12, chato: 0.25 }); break;
      case 'estanteGolpe': this.tremeEst.set(e.estante, 0.22); this.faisca(e.estante.x, 0.6, e.estante.z, 12); this.quebrar(2, e.estante.x, 0.6, e.estante.z, { cor: 0x2b3238, tam: 0.14, chato: 0.25 }); break;
      case 'estanteQuebrada': this.quebrar(24, e.estante.x, 0.4, e.estante.z, { cor: 0x2b3238, tam: 0.28, chato: 0.2, vel: 2.2 }); this.poeira(e.estante.x, 0.4, e.estante.z, 22, 0.9); this.faisca(e.estante.x, 0.5, e.estante.z, 30); break;
      case 'garraTeto': this.poeira(s.x, Math.max(0.5, s.y), s.z, 3, 0.3); if (Math.random() < 0.5) this.quebrar(1, s.x, Math.max(0.5, s.y - 0.1), s.z, { espalha: 0.3, tam: 0.06, vel: 0.4 }); break;
      case 'despencou': this.poeira(s.x, 0.4, s.z, 26, 0.9); this.quebrar(6, s.x, 2, s.z, { espalha: 0.6, tam: 0.12 }); break;
      case 'ciladaPegou': case 'ciladaSolta': this.faisca(e.x, 0.25, e.z, 26); break;
      case 'gradeDuto': this.poeira(e.ponta.x - e.ponta.dx * 0.3, 0.5, e.ponta.z - e.ponta.dz * 0.3, 8, 0.4); break;
      case 'batidaDuto': for (const p of e.duto.pontas) this.poeira(p.x - p.dx * 0.15, 0.9, p.z - p.dz * 0.15, 1, 0.3); break;
      case 'farejaMedo': case 'fareja': { const c = Math.cos(s.dir), k = Math.sin(s.dir); this.soltar(3, s.x + k * 0.9, 0.7, s.z + c * 0.9, { cor: [0.5, 0.55, 0.6], sobe: 0.1, tam: 0.12, vida: 0.7, a: 0.22, vel: 0.25, espalha: 0.15 }); break; }
    }
  }
  tick(dt, altura) {
    // Vapor do medo saindo pelas frestas do armário: mais denso a cada estágio.
    const j = this.jogo.jogador, e = j.escondido; if (e && j.estagio && dt && (this.suorT = (this.suorT || 0) - dt) <= 0) { this.suorT = 0.75 / j.estagio; this.soltar(1, e.x - e.dx * 0.95, 1.5, e.z - e.dz * 0.95, { cor: [0.42, 0.5, 0.16], sobe: 0.05, tam: 0.3, vida: 2.6, a: 0.07 + 0.05 * j.estagio, vel: 0.14, espalha: 0.3 }); }
    this.atualizarInterruptores(); this.atualizarZonas(); this.atualizarObjetos(); this.atualizarEstantes(dt); this.atualizarCiladas(dt); this.atualizarFuros(this.rodando); this.escolherFuros(); this.rodando = true; this.pontos.material.uniforms.alt.value = altura;
    const { position: A, cor: C, tam: S } = this.pontos.geometry.attributes;
    this.P.forEach((p, i) => { if (p.vida > 0) { p.vida -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt; const f = Math.max(0, p.vida / p.total); A.setXYZ(i, p.x, p.y, p.z); C.setXYZW(i, ...p.cor, p.a * Math.min(1, f * 1.6)); S.setX(i, p.tam * (1 + p.cresce * (1 - f) * 3)); } else S.setX(i, 0), C.setW(i, 0); });
    A.needsUpdate = C.needsUpdate = S.needsUpdate = true; let mexeu = false;
    this.D.forEach((d, i) => { if (d.quieto) return; mexeu = true; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.gx * dt; if (d.y < d.sy * 0.4) { d.y = d.sy * 0.4; if (Math.abs(d.vy) < 1 || !dt) d.quieto = true; d.vy *= -0.3; d.vx *= 0.5; d.vz *= 0.5; d.gx *= 0.4; if (d.quieto) d.rx = Math.round(d.rx / Math.PI) * Math.PI + r(-0.2, 0.2); } this.destrocos.setMatrixAt(i, M4.compose(V.set(d.x, d.y, d.z), Q.setFromEuler(EU.set(d.rx, d.ry, 0, 'YXZ')), W.set(d.sx, d.sy, d.sz))); });
    if (mexeu) this.destrocos.instanceMatrix.needsUpdate = true;
  }
}
