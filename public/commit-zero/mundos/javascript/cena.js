// A Cúpula em 3D, vista de lado. Só mostra o estado que o operário manda; não decide nada.
import * as THREE from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
const AMARELO = 0xffd43b, ROXO = 0x9a4dff, CORES = { azul: 0x2f9bff, vermelha: 0xff3540, verde: 0x3ddc6a, pedra: AMARELO }, ALTO = 0.92, PROF = 2.4, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Vector3(), COR = new THREE.Color();
const suave = (a, b, k) => a + (b - a) * k, brilho = (cor, f = 1, op = 1) => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: f, roughness: 0.35, transparent: op < 1, opacity: op, depthWrite: op === 1 });
// Fachada com janelas acesas: um ladrilho de 4 x 4 blocos.
function fachada() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (r() < 0.42) { g.globalAlpha = 0.25 + r() * 0.75; g.fillStyle = r() < 0.6 ? '#ffc63a' : '#9a4dff'; g.fillRect(x * 32 + 8, y * 32 + 9, 16, 13); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class CenaCupula {
  constructor(tela, regua, { leve, quem = 'anne' } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: !leve, alpha: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.5 : 2)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.2;
    this.tela = tela; this.regua = regua; this.g2 = regua.getContext('2d'); this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 160); this.cena.add(new THREE.HemisphereLight(0xcab8ff, 0x1a0f30, 1.7)); this.t = 0; this.treme = 0; this.zoom = 1;
    this.sol = new THREE.DirectionalLight(0xfff0cf, 2.8); this.sol.castShadow = true; this.sol.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048); Object.assign(this.sol.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 50 }); this.sol.shadow.bias = -0.0008; this.sol.shadow.normalBias = 0.03; this.cena.add(this.sol, this.sol.target);
    this.tex = fachada(); this.mPedra = new THREE.MeshStandardMaterial({ color: 0x231a3a, roughness: 0.6, metalness: 0.3, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.38 }); this.fase = new THREE.Group(); this.cena.add(this.fase); this.blocos = new Map(); this.moedas = []; this.pos = []; this.longe(); this.criarSentinela();
    this.po = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }), 100); this.po.count = 0; this.po.frustumCulled = false; this.po.setColorAt(0, COR.setHex(AMARELO)); this.cena.add(this.po);
    this.heroi = new THREE.Group(); this.corpo = new THREE.Group(); this.heroi.add(this.corpo); this.cena.add(this.heroi); this.virada = 0; this.lado = 1; this.reserva = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 6, 14), brilho(AMARELO, 0.4)); this.corpo.add(this.reserva); this.vestir(quem).catch(e => console.error('Personagem não carregou:', e));
  }
  // Prédios ao fundo, para dar profundidade.
  longe() {
    const n = 70, g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 4); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x07040f, roughness: 1, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.055 }), n); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const z = -9 - r() * 26, h = 8 + r() * 20; m.setMatrixAt(i, M.compose(V.set(-25 + r() * 95, h / 2 - 15, z), Q.identity(), E.set(2.5 + r() * 3.5, h, 3))); } m.frustumCulled = false; this.cena.add(m);
  }
  criarSentinela() {
    const g = new THREE.Group(), casco = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 18), new THREE.MeshStandardMaterial({ color: 0x2a2140, roughness: 0.35, metalness: 0.6 })), anel = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 10, 44), brilho(ROXO, 1.6)), olho = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff2030, toneMapped: false })); casco.scale.y = 0.82; olho.position.z = 0.48; casco.castShadow = true; anel.position.z = 0.1; g.add(casco, anel, olho); g.visible = false; this.sent = { g, anel, olho, pulso: 0 }; this.cena.add(g);
  }
  // O personagem escolhido no Linux corre aqui também, com os mesmos movimentos.
  async vestir(quem) {
    const l = new GLTFLoader(), url = n => new URL(`../linux/jogadores/${n}.glb?v=105`, import.meta.url).href, [mov, { scene: m }] = await Promise.all([l.loadAsync(url('movimentos')), l.loadAsync(url(quem))]), ossos = {};
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } if (o.isBone) ossos[o.name.replace('mixamorig', '')] = o; }); m.updateMatrixWorld(true); const alto = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y || 1.6, k = ossos.Hips.position.y / mov.scene.getObjectByName('mixamorigHips').position.y;
    this.mix = new THREE.AnimationMixer(m); this.acoes = {}; for (const c of mov.animations) { if (!['idle_lant', 'correr_lant'].includes(c.name)) continue; const t = c.tracks.filter(t => ossos[t.name.split('.')[0].replace('mixamorig', '')] && (t.name.endsWith('.quaternion') || t.name === 'mixamorigHips.position')).map(t => { t = t.clone(); if (t.name.endsWith('.position')) t.values = t.values.map(v => v * k); return t; }); this.acoes[c.name] = this.mix.clipAction(new THREE.AnimationClip(c.name, c.duration, t)); }
    this.acoes.idle_lant.play(); this.acoes.correr_lant.play().setEffectiveWeight(0); this.corre = 0; m.scale.setScalar(1.3 / alto); m.position.y = -ALTO / 2; this.corpo.remove(this.reserva); this.corpo.add(m); this.pronto = true;
  }
  limpar() { this.fase.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== this.mPedra) o.material.dispose(); }); this.fase.clear(); this.blocos.clear(); this.moedas = []; this.pos = []; }
  montar(e, saida) {
    this.limpar(); const g = new THREE.Group(), aro = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 10, 44), brilho(AMARELO, 1.6)), luz = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 7, 30, 1, true), new THREE.MeshBasicMaterial({ color: AMARELO, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); aro.rotation.x = Math.PI / 2; aro.position.y = 0.05; luz.position.y = 3.5; g.add(aro, luz); g.position.set(saida[0], saida[1], 0); this.fase.add(g); this.luz = luz; this.saida = saida;
    this.porta = null; if (e.porta) { const p = new THREE.Group(); for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 14), brilho(0xff3540, 1.5)); b.position.set(0, 7, i * 0.45); p.add(b); } p.position.x = e.porta.x; this.fase.add(p); this.porta = p; }
    this.foco = null; this.virada = e.g < 0 ? 1 : 0; this.sent.g.visible = false; this.mostrar(e); this.enquadrar();
  }
  bloco([id, , , l, a, cor, solida]) {
    let b = this.blocos.get(id); const ch = `${l},${a},${cor}`; if (b?.ch === ch) return b; if (b) { this.fase.remove(b.g); b.g.traverse(o => { o.geometry?.dispose(); if (o.material !== this.mPedra) o.material?.dispose(); }); }
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(l, a, PROF), pedra = cor === 'pedra', hex = CORES[cor] || CORES.azul; if (pedra) { const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > 0.5 ? u.setXY(i, 0.01, 0.01) : u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / 4 + id * 0.3, p.getY(i) / 4); }
    const corpo = new THREE.Mesh(geo, pedra ? this.mPedra : new THREE.MeshStandardMaterial({ color: COR.setHex(hex).clone().multiplyScalar(0.3), roughness: 0.4, metalness: 0.3, emissive: hex, emissiveIntensity: 0.2, transparent: true })); corpo.castShadow = corpo.receiveShadow = true; corpo.position.y = -a / 2;
    const fio = new THREE.Mesh(new THREE.BoxGeometry(l, 0.07, 0.07), brilho(hex, pedra ? 0.9 : 1.5)); fio.position.set(0, -0.035, PROF / 2 + 0.01); const linhas = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: pedra ? 0.35 : 0.9 })); linhas.position.y = -a / 2; g.add(corpo, fio, linhas); this.fase.add(g); b = { g, corpo, fio, ch, op: solida ? 1 : 0, pedra }; this.blocos.set(id, b); return b;
  }
  mostrar(e) {
    this.e = e; for (const p of e.p) { const b = this.bloco(p); b.g.position.set(p[1] + p[3] / 2, p[2], 0); b.solida = p[6]; }
    while (this.moedas.length < e.m.length) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 26), brilho(AMARELO, 0.8)); o.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(o); this.fase.add(g); this.moedas.push(g); } this.moedas.forEach((o, i) => { o.visible = i < e.m.length; if (o.visible) o.position.set(e.m[i][0], e.m[i][1], 0); });
  }
  evento(v, calmo) {
    const j = this.e.j, p = V.set(j[0], j[1] + ALTO / 2, 0); if (v.tipo === 'caiu') { this.estourar(p, 0xff5055, 24); if (!calmo) this.treme = 0.3; } else if (v.tipo === 'moeda') this.estourar(p, AMARELO, 14); else if (v.tipo === 'venceu') this.estourar(p, AMARELO, 60); else if (v.tipo === 'pisou') this.estourar(p.setY(j[1]), 0xcab8ff, 5, 0.4); else if (v.tipo === 'regra') { this.sent.pulso = 1; this.estourar(this.sent.g.position, 0xff3540, 18); }
  }
  estourar(p, cor, n, f = 1) { for (let i = 0; i < n && this.pos.length < 100; i++) { const a = Math.random() * 6.28, v = (1 + Math.random() * 3) * f; this.pos.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * v, Math.sin(a) * v + 2 * f, (Math.random() - 0.5) * 2), t: 0.4 + Math.random() * 0.5, cor }); } }
  enquadrar() {
    const w = this.tela.clientWidth, h = this.tela.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.r.setSize(w, h, false); const pr = Math.min(devicePixelRatio, 2); this.regua.width = w * pr; this.regua.height = h * pr; this.g2.setTransform(pr, 0, 0, pr, 0, 0); this.cam.aspect = w / h; const f = Math.tan(this.cam.fov * Math.PI / 360); this.d = Math.max(12.5 / 2 / f, 14.5 / 2 / f / this.cam.aspect); this.cam.updateProjectionMatrix();
  }
  // Ponto da frente das plataformas -> tela, e o contrário.
  tela2(x, y) { V.set(x, y, PROF / 2).project(this.cam); return [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h]; }
  mundo(px, py) { V.set(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.cam).sub(this.cam.position); const k = (PROF / 2 - this.cam.position.z) / V.z; return [this.cam.position.x + V.x * k, this.cam.position.y + V.y * k]; }
  achar(px, py) { const [x, y] = this.mundo(px, py); return this.e?.p.find(p => x > p[1] && x < p[1] + p[3] && y < p[2] + 0.15 && y > p[2] - p[4]); }
  rotular() {
    const g = this.g2, { w, h } = this; g.clearRect(0, 0, w, h); const [x0, y1] = this.mundo(0, 0), [x1, y0] = this.mundo(w, h), claro = '#d8cdf5'; g.fillStyle = 'rgba(10,6,22,.78)'; g.fillRect(0, h - 24, w, 24); g.font = '500 14px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = claro;
    const passo = w / (x1 - x0) < 22 ? 4 : 2; for (let x = Math.max(0, Math.ceil(x0 / passo) * passo); x < x1; x += passo) { const [px] = this.tela2(x, y0); g.globalAlpha = 0.13; g.fillRect(px, 0, 1, h - 24); g.globalAlpha = 1; if (px > 42) g.fillText(x, px, h - 11); } g.textAlign = 'left'; g.fillStyle = '#ffd43b'; g.fillText('x', 8, h - 11);
    for (let y = Math.max(0, Math.ceil(y0 / 2) * 2); y < y1; y += 2) { const [, py] = this.tela2(0, y); if (py < 96 || py > h - 34) continue; g.fillStyle = claro; g.globalAlpha = 0.13; g.fillRect(0, py, w, 1); g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = '#0a0616'; g.strokeText(`y ${y}`, 8, py); g.fillText(`y ${y}`, 8, py); }
    g.textAlign = 'center'; g.font = '500 15px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace'; for (const p of this.e.p) if (p[7]) { const [px, py] = this.tela2(p[1] + p[3] / 2, p[2] - Math.min(p[4], 0.5)); g.strokeStyle = '#0a0616'; g.lineWidth = 5; g.strokeText(p[7], px, py + 16); g.fillStyle = '#ffd43b'; g.fillText(p[7], px, py + 16); }
  }
  desenhar(dt, calmo) {
    const e = this.e; if (!e || !this.w) return; this.t += dt; const t = this.t, k = Math.min(1, dt * 12), [x, y, vx, vy, lado, chao] = e.j;
    this.virada = suave(this.virada, e.g < 0 ? 1 : 0, Math.min(1, dt * 14)); this.lado = suave(this.lado, lado, k); this.heroi.position.set(x, y + ALTO / 2, 0); this.corpo.rotation.set(0, this.lado * 1.25, 0); this.heroi.rotation.x = this.virada * Math.PI;
    if (this.pronto) { const an = chao ? Math.min(1, Math.abs(vx) / 2.5) : 1; this.corre = suave(this.corre, an, k); const C = this.acoes.correr_lant, I = this.acoes.idle_lant; C.setEffectiveWeight(this.corre); I.setEffectiveWeight(1 - this.corre); C.timeScale = chao ? Math.max(0.6, Math.min(2.3, Math.abs(vx) / 2.6)) : 0.25; if (I.time > 0.5) I.time = 0; I.timeScale = 0.2; this.mix.update(dt); }
    for (const b of this.blocos.values()) { b.op = suave(b.op, b.solida ? 1 : 0, k); if (!b.pedra) { b.corpo.material.opacity = 0.12 + b.op * 0.88; b.corpo.castShadow = b.op > 0.5; b.fio.visible = b.op > 0.3; } } this.moedas.forEach((o, i) => { o.rotation.y = t * 2.4 + i; });
    if (this.porta) { const a = e.porta.aberta; this.porta.position.y = suave(this.porta.position.y, a ? -15 : 0, Math.min(1, dt * 4)); this.porta.visible = this.porta.position.y > -14.5; } if (this.luz) this.luz.material.opacity = 0.2 + (calmo ? 0 : Math.sin(t * 2.4) * 0.06);
    const S = this.sent; S.g.visible = !!e.sent; if (S.g.visible) { const ax = x + 2.4, ay = Math.max(y, 0) + 4.4; if (!S.vista) S.g.position.set(ax, ay + 4, -0.5); S.g.position.x = suave(S.g.position.x, ax, dt * 2.5); S.g.position.y = suave(S.g.position.y, ay + (calmo ? 0 : Math.sin(t * 2) * 0.2), dt * 3); S.g.lookAt(x, y + 0.5, 3); S.anel.scale.setScalar(1 + S.pulso * 0.25); S.pulso = Math.max(0, S.pulso - dt * 1.6); S.olho.scale.setScalar(1 + S.pulso * 0.7); } S.vista = S.g.visible;
    this.pos = this.pos.filter(q => (q.t -= dt) > 0); this.po.count = this.pos.length; this.pos.forEach((q, i) => { q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); this.po.setMatrixAt(i, M.compose(q.p, Q.identity(), E.setScalar(Math.min(1, q.t * 2.5)))); this.po.setColorAt(i, COR.setHex(q.cor)); }); this.po.instanceMatrix.needsUpdate = true; this.po.instanceColor.needsUpdate = true;
    const meio = this.d * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect, ax = Math.max(meio - 1.5, x + 1.8), ay = Math.max(2.7, Math.min(y, 14) + 1.4); if (!this.foco || Math.hypot(ax - this.foco.x, ay - this.foco.y) > 25) this.foco = { x: ax, y: ay }; this.foco.x = suave(this.foco.x, ax, Math.min(1, dt * 5)); this.foco.y = suave(this.foco.y, ay, Math.min(1, dt * 3.5));
    if (this.treme > 0) this.treme -= dt; this.cam.position.set(this.foco.x + (this.treme > 0 ? Math.sin(t * 70) * this.treme * 0.5 : 0), this.foco.y + 1.6, this.d); this.cam.lookAt(this.foco.x, this.foco.y, 0); this.cam.updateMatrixWorld(); this.sol.target.position.set(this.foco.x, 0, 0); this.sol.position.set(this.foco.x - 7, 16, 12);
    this.r.render(this.cena, this.cam); this.rotular();
  }
}
