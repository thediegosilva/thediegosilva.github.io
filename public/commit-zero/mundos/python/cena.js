// O tabuleiro em 3D. Só reproduz os quadros que o motor gravou; não decide nada.
import * as THREE from '../../vendor/three/three.module.js';
const AZUL = 0x3776ab, AMARELO = 0xffd43b, V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UM = new THREE.Vector3(1, 1, 1);
const brilho = (cor, f = 1) => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: f, roughness: 0.35 });
export class CenaCobra {
  constructor(tela, { leve } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: !leve, alpha: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.5 : 2)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    this.tela = tela; this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 200); this.cena.add(new THREE.HemisphereLight(0x9cc4ff, 0x0a1230, 1.5));
    this.sol = new THREE.DirectionalLight(0xffffff, 2.6); this.sol.castShadow = true; this.sol.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048); Object.assign(this.sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); this.sol.shadow.bias = -0.0006; this.cena.add(this.sol, this.sol.target);
    this.mesa = new THREE.Group(); this.cena.add(this.mesa); this.particulas = []; this.t = 0; this.treme = 0;
    this.cobra = this.criarCobra(0.36, [AZUL, AMARELO], 60); this.gigante = this.criarCobra(0.5, [0x7a1420, 0x2a0810], 24, true); this.cena.add(this.cobra.g, this.gigante.g);
    const po = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffffff }), 90); po.count = 0; po.frustumCulled = false; po.setColorAt(0, new THREE.Color()); this.po = po; this.cena.add(po);
  }
  // Corpo de contas que se encostam; a cabeça tem olhos e língua.
  criarCobra(raio, cores, max, brava = false) {
    const g = new THREE.Group(), n = max * 3, corpo = new THREE.InstancedMesh(new THREE.SphereGeometry(raio, 18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.15 }), n), cor = new THREE.Color(); for (let i = 0; i < n; i++) corpo.setColorAt(i, cor.setHex(cores[Math.floor(i / 3) % 2])); corpo.castShadow = true; corpo.frustumCulled = false;
    const cab = new THREE.Group(), cr = new THREE.Mesh(new THREE.SphereGeometry(raio * 1.22, 24, 16), new THREE.MeshStandardMaterial({ color: cores[0], roughness: 0.35, metalness: 0.15 })); cr.scale.set(1, 0.82, 1.22); cr.castShadow = true; cab.add(cr);
    for (const k of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(raio * 0.3, 14, 10), brava ? brilho(0xff3a20, 2.4) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })); o.position.set(k * raio * 0.55, raio * 0.62, raio * 0.72); cab.add(o); if (!brava) { const p = new THREE.Mesh(new THREE.SphereGeometry(raio * 0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0x04060c })); p.position.set(k * raio * 0.57, raio * 0.72, raio * 0.93); cab.add(p); } }
    const lin = new THREE.Mesh(new THREE.BoxGeometry(raio * 0.14, raio * 0.06, raio * 0.9), new THREE.MeshBasicMaterial({ color: 0xff4d6d })); lin.position.set(0, -raio * 0.1, raio * 1.6); cab.add(lin); g.add(corpo, cab); g.visible = false; return { g, corpo, cab, lin, raio, dir: 0 };
  }
  // Monta o mapa de um teste.
  montar(m, quadro) {
    this.mesa.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.mesa.clear(); this.particulas = []; const A = m.length, L = m[0].length; this.A = A; this.L = L; const pos = (x, y) => [x - (L - 1) / 2, y - (A - 1) / 2]; this.pos = pos;
    const chao = [], parede = []; m.forEach((l, y) => [...l].forEach((c, x) => (c === '#' ? parede : chao).push([x, y])));
    const casa = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.3, 0.95), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), chao.length), cor = new THREE.Color(); chao.forEach(([x, y], i) => { const [a, b] = pos(x, y); casa.setMatrixAt(i, M.makeTranslation(a, -0.15, b)); casa.setColorAt(i, cor.setHex((x + y) % 2 ? 0x2b4a86 : 0x3a62ad)); }); casa.receiveShadow = true;
    const h = ([x, y]) => 0.55 + ((x * 7 + y * 13) % 5) * 0.09, bl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.97, 1, 0.97), new THREE.MeshStandardMaterial({ color: 0x18306a, roughness: 0.45, metalness: 0.35 }), parede.length), topo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: 0x142a5c, roughness: 0.4, metalness: 0.4, emissive: 0x0d2a66, emissiveIntensity: 0.55 }), parede.length);
    parede.forEach((p, i) => { const [a, b] = pos(...p), k = h(p); bl.setMatrixAt(i, M.compose(V.set(a, k / 2 - 0.3, b), Q.identity(), new THREE.Vector3(1, k + 0.3, 1))); topo.setMatrixAt(i, M.makeTranslation(a, k - 0.13, b)); }); bl.castShadow = bl.receiveShadow = true; this.mesa.add(casa, bl, topo);
    this.frutas = new Map(); this.ruins = []; this.portao = this.torre = null; m.forEach((l, y) => [...l].forEach((c, x) => { const [a, b] = pos(x, y);
      if (c === 'x') { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), brilho(0xe0252f, 0.9)); o.position.set(a, 0.42, b); o.castShadow = true; this.mesa.add(o); this.ruins.push(o); }
      if (c === 'P') { const g = new THREE.Group(); for (let i = -2; i <= 2; i++) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1), brilho(AMARELO, 0.6)); e.position.set(0, 0.55, i * 0.2); e.castShadow = true; g.add(e); } g.position.set(a, 0, b); this.mesa.add(g); this.portao = g; }
      if (c === 'S') { const g = new THREE.Group(), base = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 40), brilho(AMARELO, 1.4)), luz = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 3.2, 28, 1, true), new THREE.MeshBasicMaterial({ color: AMARELO, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); base.rotation.x = Math.PI / 2; base.position.y = 0.04; luz.position.y = 1.6; g.add(base, luz); g.position.set(a, 0, b); this.mesa.add(g); this.torre = { g, base, luz }; }
    }));
    this.cobra.dir = m.some(l => /[*.x]C/.test(l)) && !m.some(l => /C[*.xP]/.test(l)) ? -Math.PI / 2 : Math.PI / 2; this.gigante.dir = Math.PI / 2; this.enquadrar(); this.mostrar(quadro, quadro, 1);
  }
  enquadrar() {
    const w = this.tela.clientWidth, h = this.tela.clientHeight; if (!w || !h || !this.L) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; const incl = 0.98, f = Math.tan(this.cam.fov * Math.PI / 360), alto = (this.A * Math.sin(incl) + 1.8) / 2 / f, largo = (this.L + 1) / 2 / f / this.cam.aspect + this.A * 0.28, d = Math.max(alto, largo, 7) * 1.1;
    this.base = new THREE.Vector3(0, Math.sin(incl) * d, Math.cos(incl) * d); this.cam.position.copy(this.base); this.cam.lookAt(0, 0, 0); this.cam.updateProjectionMatrix(); this.sol.position.set(-6, 14, 5);
  }
  // Entre dois quadros: k vai de 0 a 1.
  mostrar(a, b, k) {
    this.serpentear(this.cobra, a.c, b.c, k); this.gigante.g.visible = b.g.length > 0; if (b.g.length) this.serpentear(this.gigante, a.g, b.g, k);
    const tem = new Set((k < 0.6 ? a : b).f.map(p => p.join())); for (const [id, o] of this.frutas) if (!tem.has(id)) { this.estourar(o.position, 0x59b8ff); this.mesa.remove(o); this.frutas.delete(id); }
    for (const id of tem) if (!this.frutas.has(id)) { const [x, z] = this.pos(...id.split(',').map(Number)), o = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16), new THREE.MeshStandardMaterial({ color: 0x18c8ff, emissive: 0x0090e0, emissiveIntensity: 0.75, roughness: 0.25 })); o.position.set(x, 0.4, z); o.castShadow = true; o.nasce = 0; this.mesa.add(o); this.frutas.set(id, o); }
    if (this.portao) this.portao.abre = !b.p;
  }
  serpentear(S, a, b, k) {
    S.g.visible = true; const P = (c, i) => this.pos(...c[Math.min(i, c.length - 1)]), pts = b.map((_, i) => { const p = P(a, i), q = P(b, i); return new THREE.Vector3(p[0] + (q[0] - p[0]) * k, S.raio * 0.95, p[1] + (q[1] - p[1]) * k); }), n = (pts.length - 1) * 3 + 1; S.corpo.count = n;
    for (let i = 0; i < n; i++) { const j = Math.floor(i / 3), f = i % 3 / 3; V.copy(pts[j]); if (f) V.lerp(pts[j + 1], f); const e = 1 - 0.45 * Math.max(0, i / Math.max(6, n) - 0.35); S.corpo.setMatrixAt(i, M.compose(V, Q.identity(), UM.clone().multiplyScalar(e))); } S.corpo.instanceMatrix.needsUpdate = true;
    const p0 = P(a, 0), q0 = P(b, 0), dx = q0[0] - p0[0], dz = q0[1] - p0[1]; let alvo = null; if (Math.abs(dx) + Math.abs(dz) > 0.01) { alvo = Math.atan2(dx, dz); if (S === this.gigante && pts.length > 1 && pts[1].distanceTo(pts[0]) > 0.1) alvo = Math.atan2(pts[0].x - pts[1].x, pts[0].z - pts[1].z); }
    if (alvo !== null) { let d = alvo - S.dir; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; S.dir += d * Math.min(1, 0.3 + k); } S.cab.position.copy(pts[0]); S.cab.position.y += S.raio * 0.12; S.cab.rotation.y = S.dir;
  }
  estourar(p, cor, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2.2; this.particulas.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * v, 2 + Math.random() * 2.5, Math.sin(a) * v), t: 0.5 + Math.random() * 0.4, cor }); } if (this.particulas.length > 90) this.particulas.splice(0, this.particulas.length - 90); }
  bater(calmo) { if (!calmo) this.treme = 0.35; this.estourar(this.cobra.cab.position, 0xff5055, 22); }
  festa() { if (this.torre) this.estourar(this.torre.g.position, AMARELO, 40); else this.estourar(this.cobra.cab.position, AMARELO, 60); }
  desenhar(dt, calmo) {
    if (!this.base) return; this.t += dt; const t = this.t; for (const o of this.frutas?.values() || []) { o.nasce = Math.min(1, o.nasce + dt * 4); o.scale.setScalar(o.nasce); o.position.y = 0.42 + (calmo ? 0 : Math.sin(t * 3 + o.position.x) * 0.06); } for (const o of this.ruins || []) o.rotation.y = t * 1.6;
    if (this.portao) this.portao.position.y += ((this.portao.abre ? -1.3 : 0) - this.portao.position.y) * Math.min(1, dt * 6); if (this.torre) this.torre.luz.material.opacity = 0.15 + (calmo ? 0 : Math.sin(t * 2.4) * 0.05); this.cobra.lin.visible = t % 1.7 < 0.35; this.gigante.lin.visible = t % 1.1 < 0.4;
    const c = new THREE.Color(); this.particulas = this.particulas.filter(q => (q.t -= dt) > 0); this.po.count = this.particulas.length; this.particulas.forEach((q, i) => { q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); this.po.setMatrixAt(i, M.compose(q.p, Q.identity(), UM.clone().multiplyScalar(Math.min(1, q.t * 2.5)))); this.po.setColorAt(i, c.setHex(q.cor)); }); this.po.instanceMatrix.needsUpdate = true; if (this.po.instanceColor) this.po.instanceColor.needsUpdate = true;
    this.cam.position.copy(this.base); if (this.treme > 0) { this.treme -= dt; this.cam.position.x += Math.sin(t * 70) * this.treme * 0.4; } this.r.render(this.cena, this.cam);
  }
}
