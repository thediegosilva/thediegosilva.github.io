// Visual da fase 2: a sala do vigia, os cenários das câmeras (vigia.glb) e os três personagens.
import * as THREE from '../../../vendor/three/three.module.js';
import { GLTFLoader } from '../../../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../../vendor/three/libs/meshopt_decoder.module.js';
import { SALAS, VIGIA, PORTA_X, PORTA_H, FRENTE, sala } from './planta.js?v=102';
import { ladoDe } from './logica.js?v=102';

const TAM = { 'vigia.glb?v=102': 2463392, '../bicudo.glb': 2989648, '../dog.glb?v=102': 3093264, 'rato.glb?v=102': 770228 };
// altura do modelo na tela, velocidade de andar e correr (m/s) e altura dos olhos para a câmera do susto
const GENTE = { bicudo: { arq: '../bicudo.glb', escala: 2.75, anda: 1.5, corre: 3.5, susto: 1.15, luz: 13, face: 1.6 }, dog: { arq: '../dog.glb?v=102', escala: 2.1, anda: 1.35, passo: 1.38, corre: 3.4, susto: 1.1, luz: 3.4, face: 1.36, baixa: -0.7, dist: 0.7 }, rato: { arq: 'rato.glb?v=102', escala: 1, anda: 1.3, corre: 4.3, susto: 1, luz: 5, face: 1.32, dist: 1.12 } };
// Escuridão: quanto menor, mais escuro. ceu = luz geral, lampada = luzes da sala, foco = luz da própria câmera.
const CLARO = { camera: { ceu: 0.26, lampada: 0.5, foco: 9, brilho: 1.15 }, sala: { ceu: 0.2, lampada: 0.75, brilho: 1.15 } };
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E1 = new THREE.Euler(), rad = Math.PI / 180, mist = (a, b, k) => a + (b - a) * k, lim = (v, a, b) => Math.max(a, Math.min(b, v));

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = `
varying vec2 vUv; uniform sampler2D img; uniform float tempo, cam, ruido, escuro, brilho; uniform vec2 tam; uniform vec3 tom;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 c = vUv - .5; vec2 uv = .5 + c * (1. + cam * .1 * dot(c, c)) ;
  float faixa = step(.985 - ruido * .25, h(vec2(floor(uv.y * 34.), floor(tempo * 13.)))) * cam;
  uv.x += faixa * (h(vec2(floor(tempo * 21.), 3.)) - .5) * (.02 + ruido * .22);
  vec2 d = c * .0035 * cam;
  vec3 q = vec3(texture2D(img, uv + d).r, texture2D(img, uv).g, texture2D(img, uv - d).b);
  q = aces(q * brilho);
  float l = dot(q, vec3(.3, .59, .11)); q = mix(q, mix(vec3(l), q, .42) * tom, cam);
  float n = h(floor(vUv * tam / 2.) + fract(tempo) * 91.7);
  q += (n - .5) * mix(.012, .035, cam) * (.35 + 2. * l + cam); q = mix(q, vec3(n * n * .3), clamp(ruido, 0., 1.) * .8);
  q *= 1. - cam * .13 * (.5 + .5 * sin(vUv.y * tam.y * 1.6)); q *= 1. - dot(c, c) * mix(.75, 1.1, cam);
  q *= 1. - escuro; gl_FragColor = vec4(pow(max(q, 0.), vec3(1. / 2.2)), 1.);
}`;

function halo() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export class CenaVigia {
  constructor(canvas, { leve = false } = {}) {
    const R = this.render = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.shadowMap.enabled = !leve; R.shadowMap.type = THREE.PCFShadowMap; this.proporcao = Math.min(devicePixelRatio, leve ? 1.1 : 1.5);
    const s = this.cena = new THREE.Scene(); s.background = new THREE.Color(0x010103); s.fog = new THREE.FogExp2(0x020206, 0.055);
    this.olho = new THREE.PerspectiveCamera(58, 1, 0.05, 40); this.olho.rotation.order = 'YXZ'; this.lente = new THREE.PerspectiveCamera(66, 1, 0.05, 40);
    this.ceu = new THREE.HemisphereLight(0x7480a8, 0x2a2226, 0.5); s.add(this.ceu);
    // Sempre as mesmas luzes, mudando de lugar: assim nada recompila ao trocar de câmera.
    this.luzes = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.5); s.add(l); return l; });
    const f = this.foco = new THREE.SpotLight(0xffffff, 0, 20, 0.85, 0.7, 1.4); f.castShadow = !leve; f.shadow.mapSize.set(1024, 1024); f.shadow.bias = -0.002; f.shadow.camera.near = 0.3; s.add(f, f.target);
    this.alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: leve ? 0 : 4 });
    this.pos = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, depthTest: false, uniforms: { img: { value: this.alvo.texture }, tempo: { value: 0 }, cam: { value: 0 }, ruido: { value: 0 }, escuro: { value: 0 }, brilho: { value: 1.35 }, tam: { value: new THREE.Vector2(1, 1) }, tom: { value: new THREE.Vector3(1, 1, 1) } } });
    this.quad = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pos); q.frustumCulled = false; this.quad.add(q); this.plana = new THREE.Camera();
    this.yaw = this.yawAlvo = 0; this.salas = {}; this.gente = {}; this.fecha = { e: 0, d: 0 }; this.quadros = this.soma = 0; this.raio = new THREE.Raycaster();
    this.redimensionar(); addEventListener('resize', () => this.redimensionar());
  }
  async carregar(aviso) {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), lido = {}, total = Object.values(TAM).reduce((a, b) => a + b);
    const pega = a => L.loadAsync(a, e => { lido[a] = Math.min(e.loaded, TAM[a]); aviso(Object.values(lido).reduce((x, y) => x + y, 0) / total); });
    const [casa, ...gente] = await Promise.all([pega('vigia.glb?v=102'), ...Object.values(GENTE).map(g => pega(g.arq))]);
    this.montarCasa(casa.scene); Object.keys(GENTE).forEach((id, i) => this.montarGente(id, gente[i]));
    this.montarPortas(); for (const o of Object.values(this.salas)) o.visible = true;
    this.render.compile(this.cena, this.olho);
  }
  montarCasa(raiz) {
    const mats = {}; raiz.updateMatrixWorld(true); const topo = [];
    raiz.traverse(o => {
      if (/^(sala_|porta$)/.test(o.name)) topo.push(o); if (!o.isMesh) return; const n = o.material.name;
      mats[n] ??= n === 'luz' || n === 'tela' ? new THREE.MeshBasicMaterial({ vertexColors: true, map: o.material.map }) : Object.assign(o.material, { vertexColors: true, envMapIntensity: 0 });
      if (n === 'tecido') mats[n].side = THREE.DoubleSide; if (n === 'vidro') mats[n].depthWrite = false;
      for (const t of [mats[n].map, mats[n].normalMap]) if (t) t.anisotropy = 4;
      o.material = mats[n]; o.castShadow = !/luz|tela|vidro/.test(n); o.receiveShadow = o.castShadow;
    });
    this.mats = mats;
    for (const o of topo) { if (o.name === 'porta') { this.folha = o; o.removeFromParent(); } else { this.salas[o.name.slice(5)] = o; this.cena.attach(o); } }
  }
  montarPortas() {
    this.folhas = {}; this.botoes = [];
    for (const [l, s] of [['e', -1], ['d', 1]]) {
      const g = new THREE.Group(); g.add(this.folha.clone()); g.position.set(s * PORTA_X, 0, FRENTE + 0.02); this.cena.add(g); this.folhas[l] = g;
      for (const [acao, y] of [['porta', 1.56], ['luz', 1.23]]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x300808 })); b.position.set(s * 1.56, y, FRENTE + 0.13);
        const area = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshBasicMaterial({ visible: false })); area.position.copy(b.position); area.position.z += 0.02; area.userData = { acao, lado: l }; this.cena.add(b, area); this.botoes.push({ b, area, acao, lado: l });
      }
    }
  }
  montarGente(id, { scene, animations }) {
    const g = new THREE.Group(), c = GENTE[id]; g.add(scene); scene.scale.multiplyScalar(c.escala);
    let cabeca, boca; scene.traverse(o => {
      if (o.isMesh) { if (!o.isSkinnedMesh) { o.visible = false; return; } o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.envMapIntensity = 0; o.material.metalness = Math.min(o.material.metalness, 0.4); if (id === 'bicudo') o.material.color.setScalar(0.75); if (id === 'dog') { o.material.metalness = 0; o.material.color.setScalar(0.6); o.material.side = THREE.DoubleSide; } }
      if (o.isBone && /Head$/.test(o.name)) cabeca = o; if (o.isBone && /^Jaw$/.test(o.name)) boca = o;
    });
    const mixer = new THREE.AnimationMixer(scene), acoes = Object.fromEntries(animations.map(a => [a.name, mixer.clipAction(a)]));
    // Olhos que brilham quando a energia acaba.
    const olhos = [-1, 1].map(() => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: id === 'dog' ? 0xff5a10 : 0xff3018, fog: false })); o.visible = false; this.cena.add(o); return o; });
    // O Dog tem os olhos acesos o tempo todo, presos à cabeça, como na fase 1.
    let brilho = null, reto = null; if (id === 'dog') { reto = new THREE.Quaternion(); g.updateMatrixWorld(true); cabeca.getWorldQuaternion(reto); const e = cabeca.getWorldScale(new THREE.Vector3()).x; brilho = [0.043, -0.039].map(x => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: 0xff3a08, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); cabeca.add(o); o.position.copy(cabeca.worldToLocal(new THREE.Vector3(x, 0.873, 0.112).multiplyScalar(c.escala))); o.userData.longe = o.position.clone(); o.userData.perto = cabeca.worldToLocal(new THREE.Vector3(x * 0.84, 0.849, 0.112).multiplyScalar(c.escala)); o.scale.setScalar(o.userData.lado = 0.075 / e); return o; }); }
    g.visible = false; this.cena.add(g); this.gente[id] = { brilho, reto, id, g, c, mixer, acoes, cabeca, boca, fechada: boca?.quaternion.clone(), olhos, atual: null, zona: null, alvo: new THREE.Vector4() };
  }
  redimensionar() {
    const w = innerWidth, h = innerHeight, p = this.proporcao; this.render.setPixelRatio(p); this.render.setSize(w, h, false); this.alvo.setSize(Math.round(w * p), Math.round(h * p)); this.pos.uniforms.tam.value.set(w, h);
    const a = w / h; this.olho.aspect = this.lente.aspect = a; this.olho.fov = a < 1 ? 74 : a > 2 ? 52 : 58; this.lente.fov = a < 1 ? 88 : 64; this.olho.updateProjectionMatrix(); this.lente.updateProjectionMatrix();
    const meio = Math.atan(Math.tan(this.olho.fov * rad / 2) * a); this.giroMax = Math.max(8 * rad, 43 * rad - meio);
  }
  ajustarQualidade(dt) {
    this.soma += dt; if (++this.quadros < 90) return; const m = this.soma / this.quadros; this.quadros = this.soma = 0;
    if (m < 1 / 40) return; if (this.proporcao > 0.75) { this.proporcao = Math.max(0.7, this.proporcao * 0.75); this.redimensionar(); } else this.foco.castShadow = false;
  }
  olhar(f) { this.yawAlvo = -lim(f, -1, 1) * this.giroMax; }
  // Qual botão da parede está sob o ponto (em pixels)?
  apontar(px, py) {
    this.raio.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.olho);
    return this.raio.intersectObjects(this.botoes.map(b => b.area))[0]?.object.userData || null;
  }

  lugar(j, id) {
    const p = j.gente[id], lado = ladoDe(p.sala), s = sala(lado ? 'corr_' + lado : p.sala), l = p.sala.startsWith('porta_') ? s.porta : s.pontos[id][Math.min(p.ponto, s.pontos[id].length - 1)];
    return { zona: s.id, x: s.ilha[0] + l[0], y: l[1], z: s.ilha[1] + l[2], dir: l[3] * rad, s };
  }
  tocar(q, nome, troca = 0.25, vel = 1) {
    const a = q.acoes[nome] || q.acoes.idle || q.acoes.parado; if (!a) return; a.timeScale = vel;
    if (q.atual === a) return; a.reset().fadeIn(troca).play(); q.atual?.fadeOut(troca); q.atual = a;
  }
  // Cada um entra andando pela porta da sala e vai até o seu ponto.
  moverGente(j, dt, tempo) {
    for (const [id, q] of Object.entries(this.gente)) {
      if (this.susto?.quem === id || (j.apagao && j.apagao.quem === id)) continue;
      const l = this.lugar(j, id), g = q.g, parado = id === 'dog' && j.monitor && j.camera === l.zona && !j.gente.dog.sala.startsWith('porta_');
      if (q.zona !== l.zona) { const e = l.s.entrada; if (q.zona) g.position.set(l.s.ilha[0] + e[0], e[1], l.s.ilha[1] + e[2]); else g.position.set(l.x, l.y, l.z); g.rotation.y = l.dir; q.zona = l.zona; }
      if (parado) { q.mixer.timeScale = 0; } else {
        q.mixer.timeScale = 1; const dx = l.x - g.position.x, dz = l.z - g.position.z, d = Math.hypot(dx, dz), corre = id === 'rato' && l.zona.startsWith('corr'), v = corre ? q.c.corre : q.c.anda;
        const alvoRato = corre ? { x: l.s.ilha[0], z: l.s.ilha[1] + 4.9 } : null;
        const tx = alvoRato ? alvoRato.x - g.position.x : dx, tz = alvoRato ? alvoRato.z - g.position.z : dz, td = Math.hypot(tx, tz);
        if (td > 0.06) { const k = Math.min(1, v * dt / td); g.position.x += tx * k; g.position.z += tz * k; g.position.y = mist(g.position.y, l.y, Math.min(1, dt * 5)); this.virar(g, Math.atan2(tx, tz), dt * 7); this.tocar(q, corre ? 'correr' : 'andar', 0.25, corre ? 1 : q.c.passo || 1); }
        else { this.virar(g, l.dir, dt * 4); g.position.y = l.y; const rói = id === 'rato' && l.zona === 'geradores' && j.gente.rato.ponto === 0, bate = j.gente[id].sala.startsWith('porta_') && j.portas[ladoDe(j.gente[id].sala)]; this.tocar(q, rói || bate ? (q.acoes.murro ? 'murro' : 'soco') : q.acoes.idle ? 'idle' : 'parado', 0.3, rói ? 1.5 : 1); }
        q.mixer.update(dt);
        this.abrirBoca(q, 0.06 + Math.max(0, Math.sin(tempo * 1.7)) * 0.1); // respira de boca aberta
      }
      for (const o of q.olhos) o.visible = false;
      if (q.brilho) for (const o of q.brilho) { o.scale.setScalar(o.userData.lado); o.position.copy(o.userData.longe); }
    }
  }
  virar(g, dir, k) { const d = Math.atan2(Math.sin(dir - g.rotation.y), Math.cos(dir - g.rotation.y)); g.rotation.y += d * Math.min(1, k); }
  // No bote ele encara você, de queixo erguido e tremendo (igual à fase 1).
  encarar(q, tempo, calmo) {
    const t = calmo ? 0 : 0.05; q.g.updateMatrixWorld(true); q.cabeca.parent.getWorldQuaternion(Q1).invert();
    q.cabeca.quaternion.copy(Q1).multiply(q.g.quaternion).multiply(Q2.setFromEuler(E1.set(-0.24 + Math.sin(tempo * 47) * t, Math.sin(tempo * 39) * t, Math.sin(tempo * 31) * t * 2))).multiply(q.reto);
  }
  abrirBoca(q, k) { if (q.boca) { q.boca.quaternion.copy(q.fechada); q.boca.rotateX(k); } }
  assustar(quem, lado) { this.susto = { quem, t: 0, lado: lado === 'e' ? -1 : 1 }; }

  desenhar(j, dt, tempo, { calmo = false } = {}) {
    const cam = j.monitor && !this.susto, vista = cam ? j.camera : 'vigia', sc = cam ? sala(j.camera) : VIGIA, U = this.pos.uniforms, morreu = !!j.apagao && !this.susto;
    this.moverGente(j, dt, tempo); this.yaw = mist(this.yaw, this.yawAlvo, Math.min(1, dt * 6));
    for (const [id, o] of Object.entries(this.salas)) o.visible = id === vista || (!cam && id.startsWith('corr'));
    for (const q of Object.values(this.gente)) q.g.visible = cam ? q.zona === j.camera : q.zona?.startsWith('corr') || this.susto?.quem === q.id;
    for (const l of ['e', 'd']) { const a = j.portas[l] ? 1 : 0; this.fecha[l] += lim(a - this.fecha[l], -dt * 2.6, dt * 4.5); this.folhas[l].position.y = (1 - this.fecha[l]) * (PORTA_H - 0.05); this.folhas[l].visible = !cam && this.fecha[l] > 0.01; }
    for (const { b, acao, lado } of this.botoes) { b.visible = !cam; const on = acao === 'porta' ? j.portas[lado] : j.luzes[lado]; b.material.color.setHex(j.apagao ? 0x0a0a0a : acao === 'porta' ? (on ? 0x30ff60 : 0xff2818) : on ? 0xffffff : 0x4060a0); }

    // Luz
    const pisca = (k, f) => (calmo ? 1 : Math.sin(tempo * 9 + k * 5) + Math.sin(tempo * 23 + k * 9) > f ? 1 : 0.35), rato = cam && j.camera === 'geradores' && j.roendo;
    this.luzes.forEach((luz, i) => {
      const l = sc.luzes[i]; luz.intensity = 0;
      if (l) { luz.position.set(sc.ilha[0] + l[0], l[1], sc.ilha[1] + l[2]); luz.color.setHex(l[3]); luz.intensity = l[4] * (cam ? CLARO.camera : CLARO.sala).lampada * pisca(i, rato ? -0.9 : cam ? -1.5 : -1.93) * (morreu ? 0 : 1); }
    });
    const f = this.foco, acesa = j.luzes.e ? -1 : j.luzes.d ? 1 : 0; f.intensity = 0; this.ceu.intensity = morreu ? 0.05 : cam ? CLARO.camera.ceu : CLARO.sala.ceu;
    if (cam) { const c = sc.camera; f.position.set(sc.ilha[0] + c[0], c[1] + 0.1, sc.ilha[1] + c[2]); f.target.position.set(sc.ilha[0] + c[3], c[4], sc.ilha[1] + c[5]); f.color.setHex(0xdfe8ff); f.intensity = CLARO.camera.foco; f.angle = 0.72; }
    else if (acesa) { f.position.set(acesa * PORTA_X, 2.6, FRENTE + 0.7); f.target.position.set(acesa * PORTA_X, 0.7, FRENTE - 2.6); f.color.setHex(0xfff0d0); f.intensity = 60 * pisca(3, -1.6); f.angle = 0.9; }

    // Câmera
    let C = this.olho, brilho = this.susto ? 1.35 : (cam ? CLARO.camera : CLARO.sala).brilho, escuro = 0;
    if (cam) { const c = sc.camera, L = C = this.lente, giro = calmo ? 0 : Math.sin(tempo * 0.35) * 0.09; L.position.set(sc.ilha[0] + c[0], c[1], sc.ilha[1] + c[2]); L.lookAt(sc.ilha[0] + c[3], c[4], sc.ilha[1] + c[5]); L.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), giro); }
    else { C.position.set(...VIGIA.olho); C.rotation.set(-0.045, this.yaw, 0); }
    if (morreu) this.olhosNoEscuro(j, dt, tempo, calmo);
    if (this.susto) {
      const s = this.susto, q = this.gente[s.quem], k = Math.min(1, (s.t += dt) / 0.34), g = q.g; q.zona = 'susto'; q.mixer.timeScale = 1; g.visible = true; for (const o of q.olhos) o.visible = false;
      const e = 1 - (1 - k) ** 3; g.position.set(mist(s.lado * 1.7, 0.02, e), 0, mist(-1.6, C.position.z - q.c.susto, e)); g.rotation.y = Math.atan2(C.position.x - g.position.x, C.position.z - g.position.z);
      this.tocar(q, q.reto ? 'parado' : 'grito', 0.08, q.reto ? 2.5 : 1.5); q.mixer.update(dt); if (q.reto) { this.encarar(q, tempo, calmo); for (const o of q.brilho) { o.scale.setScalar(o.userData.lado * 0.4); o.position.copy(o.userData.perto); } } this.abrirBoca(q, 0.5 + (calmo ? 0 : Math.sin(tempo * 38) * 0.08)); g.updateMatrixWorld(true);
      let p = q.cabeca.getWorldPosition(new THREE.Vector3()); s.sobe = mist(s.sobe ?? 0, Math.max(q.c.baixa || 0, q.c.face - p.y), Math.min(1, dt * 14)); g.position.y = s.sobe; p.y += s.sobe + 0.14; if (q.c.dist) { const z = (C.position.z - q.c.dist - p.z) * e; g.position.z += z; p.z += z; } g.updateMatrixWorld(true); C.lookAt(p); if (!calmo) { C.rotation.z += Math.sin(s.t * 61) * 0.05 * (1.4 - Math.min(1.2, s.t)); C.position.x += Math.sin(s.t * 83) * 0.015; }
      f.position.copy(C.position).add(new THREE.Vector3(0.2, 0.35, 0.1)); f.target.position.copy(p); f.color.setHex(0xffe8e0); f.intensity = calmo ? q.c.luz * 0.7 : q.c.luz; f.angle = 1; this.ceu.intensity = 0.25; for (const l of this.luzes) l.intensity *= 0.2;
    }
    U.tempo.value = tempo % 100; U.cam.value = cam ? 1 : 0; U.escuro.value = escuro; U.brilho.value = brilho; const c = cam && (calmo ? 0.25 : 1);
    U.ruido.value = cam ? Math.max(this.troca = Math.max(0, (this.troca || 0) - dt * 4), Math.min(1, j.interferencia * 1.6) * 0.95, rato ? 0.1 * c : 0) : 0; U.tom.value.set(cam ? 0.86 : 1, 1, cam ? 0.94 : 1);
    if (this.mats?.tela) this.mats.tela.color.setScalar(morreu ? 0.02 : 0.9); if (this.mats?.luz) this.mats.luz.color.setScalar(morreu ? 0.02 : 1);
    this.render.setRenderTarget(this.alvo); this.render.render(this.cena, C); this.render.setRenderTarget(null); this.render.render(this.quad, this.plana);
  }
  olhosNoEscuro(j, dt, tempo, calmo) {
    const a = j.apagao, q = this.gente[a.quem], s = sala('corr_' + a.lado), g = q.g; g.visible = false;
    q.zona = s.id; g.position.set(s.ilha[0], 0, FRENTE - 0.55); g.rotation.y = 0; this.tocar(q, q.acoes.idle ? 'idle' : 'parado'); q.mixer.timeScale = 1; q.mixer.update(dt); g.updateMatrixWorld(true);
    const p = q.cabeca.getWorldPosition(new THREE.Vector3()), on = a.fase === 1 && (calmo || Math.sin(tempo * 2.3) > -0.85);
    q.olhos.forEach((o, i) => { o.visible = on; if (q.brilho) q.brilho[i].getWorldPosition(o.position); else o.position.set(p.x + (i ? 0.075 : -0.075), p.y + 0.1, p.z + 0.2); });
  }
}
