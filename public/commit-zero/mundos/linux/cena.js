// Visual 3D do complexo. As 30 salas e os móveis são modelados no Blender (ferramentas/criar-salas.py -> salas.glb).
import * as THREE from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/libs/meshopt_decoder.module.js';
import { T, centro } from './logica.js?v=104';
import { SALAS, MOVEIS, PONTOS } from './salas.js?v=104';
import { Efeitos, furar, sombraFurada } from './efeitos.js?v=104';

import { AJUSTES } from './ajustes.js?v=104';
import { Amigos } from './amigos.js?v=104';
import { Tunel } from './duto.js?v=104';
const ALTURA = 2.9, TAM_SALAS = 5527652;

function tela(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const r = (a, b) => a + Math.random() * (b - a);
function sujar(g, w, h, n, cor) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cor},${r(0.02, 0.12)})`; g.fillRect(r(0, w), r(0, h), r(1, 26), r(1, 5)); }
}

// Frente do armário: um só desenho para todos.
const texArmario = () => tela(256, 512, (g, w, h) => {
  g.fillStyle = '#3f5a52'; g.fillRect(0, 0, w, h); sujar(g, w, h, 700, '0,0,0'); sujar(g, w, h, 200, '150,190,175');
  g.strokeStyle = '#16211e'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
  for (const y0 of [54, 400]) for (let i = 0; i < 6; i++) { g.fillStyle = '#080c0b'; g.fillRect(52, y0 + i * 13, w - 104, 6); g.fillStyle = 'rgba(190,225,212,.28)'; g.fillRect(52, y0 + 6 + i * 13, w - 104, 2); }
  g.fillStyle = '#d9ddd0'; g.fillRect(78, 168, 100, 46); g.fillStyle = '#14201c'; g.font = 'bold 32px monospace'; g.textAlign = 'center'; g.fillText('/tmp', 128, 202);
  g.fillStyle = '#0d1412'; g.fillRect(206, 236, 20, 66); g.fillStyle = '#aab5b0'; g.fillRect(211, 244, 10, 50);
  for (let i = 0; i < 6; i++) { const x = r(12, w - 20), l = r(30, 120), d = g.createLinearGradient(0, h - l, 0, h); d.addColorStop(0, 'rgba(96,44,18,0)'); d.addColorStop(1, 'rgba(96,44,18,.6)'); g.fillStyle = d; g.fillRect(x, h - l, r(4, 14), l); }
});
// O Dog de Pelúcia: modelo com esqueleto e movimentos feitos por ferramentas/preparar-dog.py. (O Bicudo mora na Vigília.)
const ESCALA = 2.4; // o modelo tem 1 m de altura; vira 2,4 m
const VEL_ANDAR = 0.467 * ESCALA, VEL_CORRER = 1.049 * ESCALA; // velocidade em que o pé não escorrega
const QUAT = new THREE.Quaternion(), EIXO = new THREE.Euler();
const UMA_VEZ = new Set(['grito', 'soco', 'cair', 'levantar']);
async function criarDog(aoCarregar) {
  const { scene: modelo, animations } = await new GLTFLoader().loadAsync('dog.glb?v=104', aoCarregar);
  const g = new THREE.Group(); g.add(modelo); modelo.scale.multiplyScalar(ESCALA);
  modelo.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.envMapIntensity = 0; o.material.metalness = 0; o.material.color.setScalar(0.6); } });
  g.updateMatrixWorld(true);
  let cabeca, queixo; const ossos = {}, pele = []; modelo.traverse(o => { if (o.isBone) ossos[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isMesh) { o.material.emissive = new THREE.Color(0); o.material.emissiveMap = o.material.map; pele.push(o.material); } if (o.isBone && /Head$/.test(o.name)) cabeca = o; if (o.isBone && o.name === 'Jaw') queixo = o; });
  // Brilho dos olhos, preso ao osso da cabeça.
  const olhos = [[0.043, 0xff3a08], [-0.039, 0xff3a08]].map(([x, cor]) => {
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho(), color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    cabeca.add(o); o.position.copy(cabeca.worldToLocal(new THREE.Vector3(x, 0.873, 0.112).multiplyScalar(ESCALA)));
    o.scale.setScalar(0.075 / cabeca.getWorldScale(new THREE.Vector3()).x); return o;
  });
  const luz = new THREE.PointLight(0xff1a10, 4, 6, 1.8); luz.position.set(0, 1.9, 0.9); g.add(luz);
  const mixer = new THREE.AnimationMixer(modelo), acoes = {};
  for (const c of animations) {
    const a = acoes[c.name] = mixer.clipAction(c);
    if (UMA_VEZ.has(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
  }
  const braco = l => { const b = ['Arm', 'ForeArm', 'Hand'].map(n => ossos[l + n]); return { b, rest: b.map(o => o.position.clone()), k: 0 }; };
  const pontaNariz = cabeca.worldToLocal(new THREE.Vector3(0, 0.83, 0.2).multiplyScalar(ESCALA));
  return { g, pontaNariz, cabeca, queixo, ossos, pele, bracos: [braco('Left'), braco('Right')], olhar: 0, fechado: queixo.quaternion.clone(), reto: cabeca.getWorldQuaternion(new THREE.Quaternion()), boca: 0, olhos, luz, mixer, acoes, atual: null };
}
let texBrilho;
const brilho = () => texBrilho ??= tela(64, 64, (g, w) => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, '#fff'); d.addColorStop(0.18, 'rgba(255,255,255,.75)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w); });

export class Cena {
  constructor(canvas, jogo, { leve = false, grupo = null } = {}) {
    this.jogo = jogo;
    const R = this.render = new THREE.WebGLRenderer({ canvas, antialias: !leve, powerPreference: 'high-performance' });
    R.shadowMap.enabled = !leve; R.shadowMap.type = THREE.PCFShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
    this.proporcao = Math.min(devicePixelRatio, leve ? 1.25 : 1.75);
    const s = this.cena = new THREE.Scene();
    s.background = new THREE.Color(0x030306); s.fog = new THREE.FogExp2(0x030306, 0.062);
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.05, 60); this.camera.rotation.order = 'YXZ'; s.add(this.camera);
    this.hemi = new THREE.HemisphereLight(0x7480a8, 0x2a2226, 0.62); s.add(this.hemi);

    const luz = this.lanterna = new THREE.SpotLight(0xfff0d8, 60, 22, 0.52, 0.55, 1.5);
    luz.position.set(0.22, -0.2, 0); luz.target.position.set(0, 0, -6);
    luz.castShadow = !leve; luz.shadow.mapSize.set(1024, 1024); luz.shadow.camera.near = 0.3; luz.shadow.bias = -0.002;
    this.camera.add(luz, luz.target);
    this.montarPredio(); this.montarPortas(); this.montarFragmentos(); this.efeitos = new Efeitos(s, this.jogo, leve); this.tunel = new Tunel(s, this.jogo, tela); if (grupo) { this.grupo = grupo; this.amigos = new Amigos(s, leve); }
    this.balanco = 0; this.quadros = 0; this.somaQuadros = 0;
    this.redimensionar(); addEventListener('resize', () => this.redimensionar());
  }

  async carregar(aoCarregar) {
    const partes = [0, 0], tam = [3093264, TAM_SALAS], avisa = i => e => { partes[i] = Math.min(e.loaded, tam[i]); aoCarregar((partes[0] + partes[1]) / (tam[0] + tam[1])); };
    [this.dog] = await Promise.all([criarDog(avisa(0)), this.carregarSalas(avisa(1)), this.amigos?.carregar()]);
    this.cena.add(this.dog.g); this.salas.forEach(q => { q.g.visible = true; }); this.render.compile(this.cena, this.camera);
  }
  // Junta a casca e os móveis de cada sala por material: poucas chamadas de desenho, e só as salas perto aparecem.
  async carregarSalas(aoCarregar) {
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('salas.glb?v=104', aoCarregar);
    scene.updateMatrixWorld(true);
    const pecas = {}, mats = {}, aceso = new Set(['luz', 'tela']);
    scene.traverse(o => {
      if (!o.isMesh) return;
      let dono = o; while (dono && !/^(sala|movel)_/.test(dono.name)) dono = dono.parent;
      if (!dono) return;
      const nome = o.material.name; (pecas[dono.name] ??= []).push({ geo: o.geometry, matriz: o.matrixWorld, nome });
      if (mats[nome]) return;
      if (aceso.has(nome)) mats[nome] = new THREE.MeshBasicMaterial({ vertexColors: true, map: o.material.map });
      else { const m = mats[nome] = o.material; m.vertexColors = true; m.envMapIntensity = 0; for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 4; if (nome === 'vidro') m.depthWrite = false; }
      furar(mats[nome]);
    });
    this.matTela = mats.tela;
    const giro = new THREE.Matrix4(), p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), M = new THREE.Matrix4();
    this.salas = SALAS.map(s => {
      const lotes = {}, junta = (nome, m) => { for (const q of pecas[nome] || []) (lotes[q.nome] ??= []).push({ geo: q.geo, m: m ? new THREE.Matrix4().multiplyMatrices(m, q.matriz) : q.matriz }); };
      junta('sala_' + s.id);
      for (const v of MOVEIS) if (v.sala === s.id) junta('movel_' + v.tipo.charCodeAt(0), new THREE.Matrix4().makeRotationY(v.giro * Math.PI / 2).setPosition((v.c + v.larg / 2) * T, 0, (v.l + 0.5) * T));
      const g = new THREE.Group();
      for (const [nome, lista] of Object.entries(lotes)) {
        let nv = 0, ni = 0; for (const { geo } of lista) { nv += geo.attributes.position.count; ni += geo.index.count; }
        const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), cor = new Uint8Array(nv * 4), ind = new Uint32Array(ni); let v0 = 0, i0 = 0;
        for (const { geo, m } of lista) {
          const { position: P, normal: N, uv: U, color: C } = geo.attributes; nm.getNormalMatrix(m);
          for (let i = 0; i < P.count; i++) {
            const k = v0 + i; p.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
            pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z; nor[k * 4] = n.x * 127; nor[k * 4 + 1] = n.y * 127; nor[k * 4 + 2] = n.z * 127;
            if (U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); }
            cor[k * 4] = C ? C.getX(i) * 255 : 255; cor[k * 4 + 1] = C ? C.getY(i) * 255 : 255; cor[k * 4 + 2] = C ? C.getZ(i) * 255 : 255; cor[k * 4 + 3] = 255;
          }
          const I = geo.index; for (let i = 0; i < I.count; i++) ind[i0 + i] = I.getX(i) + v0;
          v0 += P.count; i0 += I.count;
        }
        const b = new THREE.BufferGeometry();
        b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(cor, 4, true)); b.setIndex(new THREE.BufferAttribute(ind, 1));
        const o = new THREE.Mesh(b, mats[nome]); o.castShadow = !aceso.has(nome) && nome !== 'vidro'; o.receiveShadow = !aceso.has(nome); o.customDepthMaterial = sombraFurada; o.matrixAutoUpdate = false; g.add(o);
      }
      this.cena.add(g); return { g, x0: s.c0 * T, z0: s.l0 * T, x1: (s.c1 + 1) * T, z1: (s.l1 + 1) * T };
    });
  }

  montarPredio() {
    const s = this.cena;
    this.montarArmarios();
    this.lampadas = this.jogo.lampadas.map(p => {
      const cor = new THREE.Color(p.cor), mat = new THREE.MeshBasicMaterial({ color: p.cor });
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.16), mat); m.position.set(p.x, p.altura - 0.135, p.z); s.add(m);
      return { x: p.x, z: p.z, y: p.altura, cor, regra: p, mat, fase: r(0, 50), ruim: Math.random() < 0.45 };
    });
    // Poucas luzes reais, sempre nas lâmpadas mais próximas; a névoa esconde a troca.
    this.luzes = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.45); s.add(l); return l; });

    const nota = tela(256, 160, (g, w, h) => { g.fillStyle = '#d8d0b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a0f0f'; g.font = 'bold 34px monospace'; g.fillText('LEIA:', 20, 50); g.fillStyle = '#222'; g.font = '26px monospace'; g.fillText('cat nota.txt', 20, 95); g.fillText('(tecla T)', 20, 132); });
    const papel = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ map: nota, emissive: 0xffffff, emissiveMap: nota, emissiveIntensity: 0.25 }));
    const n = centro(...PONTOS.nota); papel.position.set(n.x, 1.55, n.z - T / 2 + 0.04); s.add(papel);

    const saida = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 2.5), new THREE.MeshBasicMaterial({ color: 0xd8fff0, fog: false }));
    const x = centro(...PONTOS.saida); saida.position.set(x.x, 1.25, x.z - T / 2 + 0.03); s.add(saida);
  }

  // A face de dentro da porta não é desenhada: é por ela que se espia.
  // Todos iguais: corpo e porta instanciados com os mesmos materiais.
  montarArmarios() {
    const lista = this.jogo.esconderijos, aco = new THREE.MeshStandardMaterial({ color: 0x33453f, roughness: 0.6, metalness: 0.45 });
    const frente = new THREE.MeshStandardMaterial({ map: texArmario(), roughness: 0.55, metalness: 0.4 });
    for (const [geo, mat, y, z] of [[new THREE.BoxGeometry(0.84, 2.1, 0.8), [aco, aco, aco, aco, new THREE.MeshBasicMaterial({ color: 0x020303 }), aco], 1.05, 0], [new THREE.BoxGeometry(0.76, 1.96, 0.04), [aco, aco, aco, aco, frente, new THREE.MeshBasicMaterial({ visible: false })], 1.07, 0.41]]) {
      const m = new THREE.InstancedMesh(geo, mat, lista.length), M = new THREE.Matrix4();
      lista.forEach((e, i) => m.setMatrixAt(i, M.makeRotationY(Math.atan2(-e.dx, -e.dz)).setPosition(e.x - e.dx * z, y, e.z - e.dz * z)));
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.cena.add(m); (this.pecasArmario ??= []).push({ m, y, z });
    }
    this.chaveArm = ''; const dentro = new THREE.MeshStandardMaterial({ color: 0x26342f, roughness: 0.7, metalness: 0.4 });
    this.portaSolta = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.96, 0.04, 1, 4, 1), [aco, aco, aco, aco, frente, dentro]); this.portaSolta.castShadow = this.portaSolta.receiveShadow = true; this.portaSolta.visible = false; this.cena.add(this.portaSolta); this.voo = null;
  }
  // Armário destruído: corpo amassado e torto, porta caída na frente.
  atualizarArmarios() {
    const lista = this.jogo.esconderijos, A = this.jogo.sentinela.anim === 'arrancar' ? this.jogo.sentinela.arranque : null, forca = A && !A.e.quebrado ? Math.max(0, (A.f - AJUSTES.porta.puxa) / (AJUSTES.porta.arranca - AJUSTES.porta.puxa)) : 0, ch = lista.map(e => +e.quebrado).join('') + (this.voo ? 'v' + this.voo.e.id : ''); if (ch === this.chaveArm && !forca && !this.forcava) return; this.chaveArm = ch; this.forcava = forca > 0; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), k = new THREE.Vector3();
    this.pecasArmario.forEach(({ m, y, z }, porta) => { lista.forEach((e, i) => { const giro = Math.atan2(-e.dx, -e.dz);
      const puxa = forca && A.e === e ? forca : 0, t = puxa * 0.02;
      if (!e.quebrado && !puxa) M.makeRotationY(giro).setPosition(e.x - e.dx * z, y, e.z - e.dz * z);
      else if (!e.quebrado) M.compose(p.set(e.x - e.dx * (z + (porta ? 0.09 * puxa * puxa : 0.02 * puxa)) + r(-t, t), y + r(-t, t) * 0.5, e.z - e.dz * (z + (porta ? 0.09 * puxa * puxa : 0.02 * puxa)) + r(-t, t)), q.setFromEuler(new THREE.Euler(porta ? 0.09 * puxa * puxa : 0.015 * puxa, giro, r(-t, t), 'YXZ')), k.set(1, 1, 1)); // a chapa cede para fora, tremendo
      else if (porta) this.voo?.e === e ? M.makeScale(0, 0, 0) : this.poseCaida(e, M, p, q, k);
      else M.compose(p.set(e.x, y, e.z), q.setFromEuler(new THREE.Euler(0.02, giro + 0.03, 0.03, 'YXZ')), k.set(1.02, 1, 0.98));
      m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; });
  }
  // A porta arrancada no chão, de frente para cima.
  poseCaida(e, M, p, q, k) { const c = this.jogo.quedaDaPorta(e); return M.compose(p.set(c.x, 0.05, c.z), q.setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.02, Math.atan2(-e.dx, -e.dz) + (e.id * 1.7 % 2 - 1) * 0.8, 0, 'YXZ')), k.set(1, 1, 1)); }
  // Da mão dele ao chão: sai junto com o puxão, gira no ar, bate e assenta.
  arrancar(e) {
    const giro = Math.atan2(-e.dx, -e.dz), fim = new THREE.Matrix4(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), k = new THREE.Vector3(); this.poseCaida(e, fim, p1, q1, k); const lado = this.jogo.quedaDaPorta(e).lado;
    this.voo = { e, t: 0, p0: new THREE.Vector3(e.x - e.dx * 0.5, 1.07, e.z - e.dz * 0.5), pm: new THREE.Vector3(e.x - e.dx * 0.95 - e.dz * lado * 0.75, 1.35, e.z - e.dz * 0.95 + e.dx * lado * 0.75), p1, q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.09, giro, 0, 'YXZ')), qm: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, giro - lado * 0.9, lado * 0.5, 'YXZ')), q1, eixo: new THREE.Vector3(e.dx, 0.25, e.dz).normalize(), lado }; this.portaSolta.visible = true;
  }
  tickPorta(dt) {
    const V = this.voo; if (!V) return; if (!V.e.quebrado) { this.voo = null; this.portaSolta.visible = false; return; }
    V.t += dt; const m = this.portaSolta, a = 0.24, b = 0.62;
    if (V.t < a) { const k = V.t / a, f = k * (2 - k); m.position.lerpVectors(V.p0, V.pm, f); m.quaternion.slerpQuaternions(V.q0, V.qm, f); }
    else if (V.t < a + b) { const k = (V.t - a) / b; m.position.lerpVectors(V.pm, V.p1, k); m.position.y = V.pm.y + (V.p1.y - V.pm.y) * k * k + 0.55 * Math.sin(Math.PI * k) * (1 - k * 0.4); m.quaternion.slerpQuaternions(V.qm, V.q1, k * k).premultiply(new THREE.Quaternion().setFromAxisAngle(V.eixo, V.lado * Math.PI * 2 * k)); }
    else { const k = (V.t - a - b) / 0.3; if (!V.caiu) { V.caiu = true; this.efeitos.poeira(V.p1.x, 0.15, V.p1.z, 16, 0.6); } m.position.copy(V.p1); m.position.y += Math.max(0, 0.1 * Math.sin(Math.PI * Math.min(1, k))); m.quaternion.copy(V.q1); if (k >= 1) { this.voo = null; m.visible = false; } }
  }
  montarPortas() {
    this.portas = this.jogo.portas.map(p => {
      const tex = tela(256, 256, (g, w, h) => {
        g.fillStyle = p.raiz ? '#4a1216' : '#3b3f4a'; g.fillRect(0, 0, w, h); sujar(g, w, h, 500, '0,0,0');
        g.strokeStyle = '#15161a'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#d6a018'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 36, 205); g.lineTo(i * 36 + 18, 205); g.lineTo(i * 36, 232); g.lineTo(i * 36 - 18, 232); g.fill(); }
        g.fillStyle = '#e8e8f0'; g.textAlign = 'center'; g.font = 'bold 36px monospace'; g.fillText(p.nome, w / 2, 110);
        if (p.raiz) { g.fillStyle = '#ff5a5a'; g.font = 'bold 30px monospace'; g.fillText('ROOT', w / 2, 155); }
      });
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); if (!p.vertical) g.rotation.y = Math.PI / 2;
      const folha = new THREE.Mesh(new THREE.BoxGeometry(T, ALTURA, 0.22), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.45 }));
      folha.position.y = ALTURA / 2; folha.castShadow = folha.receiveShadow = true;
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
      const faixa = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.4), mat); faixa.position.y = 2.5;
      g.add(folha, faixa); this.cena.add(g);
      return { p, folha, mat };
    });
  }
  montarFragmentos() {
    this.frags = this.jogo.fragmentos.map(f => {
      const g = new THREE.Group(); g.position.set(f.x, 1.1, f.z);
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0x5dffa0 })));
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.27), new THREE.MeshBasicMaterial({ color: 0x5dffa0, wireframe: true })));
      const luz = new THREE.PointLight(0x3dff90, 5, 6, 1.7); g.add(luz);
      this.cena.add(g); return { f, g, luz };
    });
  }

  redimensionar() {
    const w = innerWidth, h = innerHeight;
    this.render.setPixelRatio(this.proporcao); this.render.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w < h ? 88 : 74; this.camera.updateProjectionMatrix();
  }
  // Se o aparelho não acompanha, reduz resolução e depois sombras.
  ajustarQualidade(dt) {
    this.somaQuadros += dt;
    if (++this.quadros < 90) return;
    const media = this.somaQuadros / this.quadros; this.quadros = this.somaQuadros = 0;
    if (media < 1 / 40) return;
    if (this.proporcao > 0.8) { this.proporcao = Math.max(0.75, this.proporcao * 0.75); this.redimensionar(); }
    else if (this.lanterna.castShadow) this.lanterna.castShadow = false;
  }

  // `falso`: no cooperativo o susto é só na tela da vítima, e o Dog de verdade continua no lugar dele.
  desenhar(dt, tempo, { calmo, susto = 0, falso = null } = {}) {
    const g = this.jogo, j = g.jogador, s = falso || g.sentinela, chao = j.caido && !susto, cam = this.camera;
    this.balanco += j.andando * dt * 2.6;
    const amp = calmo ? 0 : j.andando ? 0.035 : 0;
    this.altura = (this.altura ?? 1.62) + ((chao ? 0.3 : (j.agachado ? 0.95 : 1.62) + (j.escalando ? 0.42 : 0)) - (this.altura ?? 1.62)) * Math.min(1, dt * (chao ? 5 : 9)); this.tomba = (this.tomba || 0) + ((chao ? 0.42 : 0) - (this.tomba || 0)) * Math.min(1, dt * 5);
    // Primeira pessoa sempre: a câmera fica nos olhos; os cérebros não mexem nela.
    cam.position.set(j.x, this.altura + Math.sin(this.balanco * 2) * amp, j.z);
    cam.rotation.set(j.pitch, j.yaw, this.tomba + (calmo ? 0 : Math.sin(this.balanco) * amp * 0.25));

    const noTunel = this.tunel.olhar(cam, j, dt, calmo); this.hemi.intensity = noTunel ? 0.1 : 0.62;
    const fraca = j.bateria < 0.15 && !calmo && Math.sin(tempo * 31) > 0.5 ? 0.35 : 1;
    this.lanterna.intensity = susto ? 7 : j.lanterna ? (noTunel ? 22 : 60) * fraca : 0;

    for (const l of this.lampadas) {
      const brilha = calmo ? 1 : l.ruim ? (Math.sin(tempo * 9 + l.fase) + Math.sin(tempo * 23 + l.fase * 2) > -0.5 ? 1 : 0.12) : 0.85 + Math.sin(tempo * 2 + l.fase) * 0.15;
      // Acesa: branca, forte e firme (zona segura). Sem interruptor: só a emergência, fraca. Quebrada: nada.
      const f = !l.regra.inteira ? 0 : l.regra.acesa ? 1.9 : 0.24 * brilha;
      l.f = f; l.d = Math.hypot(l.x - j.x, l.z - j.z) - (l.regra.acesa ? 5 : 0) + (l.regra.inteira ? 0 : 99); l.tom ??= l.cor.clone().lerp(new THREE.Color(1, 1, 1), 0.6); l.luz = l.regra.acesa ? l.tom : l.cor; l.mat.color.copy(l.luz).multiplyScalar(l.regra.acesa ? 1.5 : f);
    }
    const perto = [...this.lampadas].sort((a, b) => a.d - b.d);
    this.luzes.forEach((luz, i) => { const l = perto[i]; luz.position.set(l.x, l.y - 0.4, l.z); luz.color.copy(l.luz); luz.intensity = 19 * (l.y > 3 ? 1.5 : 1) * l.f * Math.max(0, Math.min(1, (17 - l.d) / 6)); });
    for (const q of this.salas || []) { const dx = Math.max(q.x0 - j.x, 0, j.x - q.x1), dz = Math.max(q.z0 - j.z, 0, j.z - q.z1); q.g.visible = !noTunel && dx * dx + dz * dz < 30 * 30; }
    if (this.matTela) this.matTela.color.setScalar(calmo ? 0.9 : 0.85 + Math.sin(tempo * 5) * 0.12);

    for (const { p, folha, mat } of this.portas) {
      const ergue = s.forcando > 0 && s.portaForcada === p ? (s.forcando / 3.5) ** 2 * 0.3 : 0; folha.position.y = ALTURA / 2 + Math.max(ergue, p.abertura * (ALTURA - 0.12)); folha.visible = p.abertura < 0.98;
      const treme = s.forcando > 0 && Math.hypot(s.x - p.x, s.z - p.z) < 3.8; folha.position.x = treme ? r(-0.03, 0.03) : 0;
      mat.color.setHex(p.aberta || g.destrancada(p) ? 0x30ff70 : p.proc ? 0xffa010 : 0xff2020);
    }
    for (const { f, g: grupo, luz } of this.frags) { grupo.visible = !f.pego; luz.intensity = f.pego ? 0 : 5; grupo.rotation.y = tempo * 1.4; grupo.position.y = 1.1 + Math.sin(tempo * 2) * 0.07; }

    if (this.dog) { this.dog.noTunel = noTunel; this.animarDog(dt, tempo, s, susto, calmo); this.tunel.dog(this.dog, cam, j, s, susto, dt, tempo); }
    this.tunel.tick(dt, tempo, calmo);
    this.amigos?.tick(dt, this.jogo.outros, this.camera); this.tickPorta(dt); this.atualizarArmarios(); this.efeitos.tick(dt, this.render.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)));
    if (j.escondido && s.anim === 'arrancar' && s.arranque?.e === j.escondido && !calmo && !susto) { const f = s.fase, K = AJUSTES.porta, m = f < K.puxa ? 0.006 : f < K.arranca ? 0.022 : f < K.solta ? 0.03 * (K.solta - f) / (K.solta - K.arranca) : 0; cam.position.x += r(-m, m); cam.position.y += r(-m, m); cam.rotation.z += r(-m, m) * 0.8; }
    if (j.agarrado && !calmo && !susto) { cam.rotation.z += Math.sin(tempo * 23) * 0.03; cam.position.y += Math.sin(tempo * 31) * 0.02; }
    // No armário o olho se acostuma ao escuro.
    const exp = j.escondido && !susto ? 2.6 : 1.25; this.render.toneMappingExposure += (exp - this.render.toneMappingExposure) * Math.min(1, dt * 1.5);
    this.render.render(this.cena, cam);
  }
  tocar(nome, vel = 1, mistura = 0.25) {
    const B = this.dog, a = B.acoes[nome];
    if (B.atual !== nome) {
      a.reset().play(); if (B.atual) a.crossFadeFrom(B.acoes[B.atual], mistura, false);
      B.atual = nome;
    }
    a.timeScale = vel;
  }
  // Gira um osso no espaço do mundo, sem depender dos eixos dele.
  girar(osso, eixo, ang) { osso.parent.getWorldQuaternion(QUAT); eixo = eixo.clone().applyQuaternion(QUAT.invert()); osso.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(eixo, ang)); }
  apontar(osso, filho, alvo, peso) {
    osso.updateWorldMatrix(true, true); const de = filho.getWorldPosition(new THREE.Vector3()), o = osso.getWorldPosition(new THREE.Vector3()); de.sub(o).normalize();
    const giro = new THREE.Quaternion().setFromUnitVectors(de, alvo.clone().sub(o).normalize()), mundo = osso.getWorldQuaternion(new THREE.Quaternion()); giro.slerp(new THREE.Quaternion(), 1 - peso);
    osso.quaternion.copy(osso.parent.getWorldQuaternion(QUAT).invert()).multiply(giro).multiply(mundo); return o;
  }
  // Gestos por cima do movimento: cabeça que encara e inclina, corpo que curva para farejar, braços que esticam, mãos nos olhos e pele queimando.
  gestos(dt, tempo, s, A, dobra, calmo) {
    const B = this.dog, eixoX = new THREE.Vector3(Math.cos(s.dir), 0, -Math.sin(s.dir)), eixoY = new THREE.Vector3(0, 1, 0), eixoZ = new THREE.Vector3(Math.sin(s.dir), 0, Math.cos(s.dir));
    B.dobra = (B.dobra || 0) + (dobra - (B.dobra || 0)) * Math.min(1, dt * 5);
    B.g.updateMatrixWorld(true);
    if (Math.abs(B.dobra) > 0.01) { this.girar(B.ossos.Spine, eixoX, B.dobra * 0.6); this.girar(B.ossos.Spine2, eixoX, B.dobra * 0.6); this.girar(B.cabeca, eixoX, A === 'farejar' || A === 'rastro' ? Math.sin(tempo * 9) * 0.12 - B.dobra * 0.35 : -B.dobra * 0.5); this.girar(B.cabeca, eixoY, Math.sin(tempo * 2.3) * 0.45 * B.dobra); }
    const encara = s.foco && ['pensar', 'espreita', 'mirar', 'puxar'].includes(A); B.olhar += ((encara ? 1 : 0) - B.olhar) * Math.min(1, dt * 4);
    if (B.olhar > 0.01) {
      if (s.foco) { const g = Math.atan2(s.foco.x - s.x, s.foco.z - s.z) - s.dir; B.rumo = Math.max(-1, Math.min(1, Math.atan2(Math.sin(g), Math.cos(g)))); B.tomba = A === 'pensar' ? 0.42 * Math.sin(Math.min(1, (this.jogo.arquiteto.pensa?.t || 0) * 1.4) * Math.PI / 2) * (this.jogo.sentinela.pid % 2 ? 1 : -1) : 0; }
      B.g.updateMatrixWorld(true); B.cabeca.parent.getWorldQuaternion(QUAT).invert(); const alvo = QUAT.clone().multiply(B.g.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, B.rumo || 0, B.tomba || 0, 'YXZ'))).multiply(B.reto);
      B.cabeca.quaternion.slerp(alvo, B.olhar);
    }
    // Braços: apontam para o alvo e a malha alonga até ele. `k` vem das regras: quanto do caminho a mão já fez.
    // Porta de sala: enfia as mãos por baixo e ergue.
    const P = s.forcando > 0 && !s.braco && s.portaForcada, u = P && s.forcando / 3.5, dp = P && (Math.hypot(P.x - s.x, P.z - s.z) || 1);
    const cego = A === 'cego', empurra = A === 'empurrar', b = P ? { alvo: { x: P.x - (P.x - s.x) / dp * 0.2, y: 0.35 + u * u * 0.5, z: P.z - (P.z - s.z) / dp * 0.2 }, k: Math.min(1, u * 5), dois: true, treme: u > 0.2 } : s.braco; let lado = B.lado ?? 0;
    if (b && !B.tinha) { const x = (b.alvo.x - s.x) * Math.cos(s.dir) - (b.alvo.z - s.z) * Math.sin(s.dir); lado = B.lado = x > 0 ? 0 : 1; } B.tinha = !!b;
    B.bracos.forEach((q, i) => {
      const usa = b && (b.dois || i === lado), quer = usa || cego || empurra ? 1 : 0; q.k += (quer - q.k) * Math.min(1, dt * (quer ? 9 : 5)); q.b.forEach((o, n) => { if (n) o.position.copy(q.rest[n]); }); q.f = q.f || 1;
      if (q.k < 0.01) { q.f = 1; return; }
      if (usa) q.alvo = new THREE.Vector3(b.alvo.x, b.alvo.y, b.alvo.z).addScaledVector(eixoX, b.dois ? (i ? -0.35 : 0.35) : 0);
      else if (cego) q.alvo = B.cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(eixoZ, 0.42).addScaledVector(eixoX, i ? -0.13 : 0.13).add(new THREE.Vector3(0, 0.22, 0));
      else if (empurra) q.alvo = new THREE.Vector3(s.x, 1.05, s.z).addScaledVector(eixoZ, 0.95).addScaledVector(eixoX, i ? -0.3 : 0.3);
      if (!q.alvo) return; const [um, dois, mao] = q.b, peso = q.k, treme = !calmo && b?.treme ? 0.06 : 0;
      um.updateWorldMatrix(true, true); const ombro = um.getWorldPosition(new THREE.Vector3()), L = ombro.distanceTo(dois.getWorldPosition(new THREE.Vector3())) + dois.getWorldPosition(new THREE.Vector3()).distanceTo(mao.getWorldPosition(new THREE.Vector3())), D = ombro.distanceTo(q.alvo), k = usa ? b.k : 1;
      const f = Math.max(1, (D * k - 0.2) / L); q.f += (f - q.f) * Math.min(1, dt * 22); dois.position.multiplyScalar(q.f); mao.position.multiplyScalar(q.f);
      const alvo = q.alvo.clone(); if (treme) alvo.add(new THREE.Vector3(Math.sin(tempo * 43) * treme, Math.sin(tempo * 37) * treme, Math.sin(tempo * 51) * treme));
      const curva = alvo.clone().lerp(ombro, 0.5).addScaledVector(eixoY, usa ? 0.12 * Math.sin(tempo * 5) * Math.min(1, q.f - 1) - 0.05 * q.f : -0.25); // cotovelo mole: braço de pelúcia comprido demais
      this.apontar(um, dois, curva, peso); this.apontar(dois, mao, alvo, peso); mao.updateWorldMatrix(true, true); this.apontar(mao, mao.children[0] || mao, alvo.clone().addScaledVector(alvo.clone().sub(ombro).normalize(), 0.6), peso * 0.8);
    });
    if (A === 'pensar' && !calmo) for (const q of B.bracos) this.girar(q.b[2], eixoX, Math.sin(tempo * 47 + q.k) * 0.07 + Math.sin(tempo * 29) * 0.05); // dedos tremendo
    // Pele: brasa enquanto queima, chamuscada conforme perde vigor.
    const chama = s.queima * (0.75 + 0.25 * Math.sin(tempo * 21) * Math.sin(tempo * 13)), tom = 0.6 * (0.45 + 0.55 * this.jogo.cerebro.vigor);
    for (const m of B.pele) { m.emissive.setRGB(3.2 * chama, 0.75 * chama, 0.08 * chama); m.color.setScalar(tom); }
    if (s.queima > 0.05 && !s.forro && (B.fumo = (B.fumo || 0) - dt) <= 0) { B.fumo = 0.06; const p = B.ossos[['Head', 'Spine2', 'LeftArm', 'RightArm', 'Spine'][Math.floor(Math.random() * 5)]].getWorldPosition(new THREE.Vector3()); this.efeitos.fumaca(p, 1); if (s.queima > 0.3) this.efeitos.brasa(p, 2); }
  }
  // O focinho nunca entra em armário, móvel ou parede: se a pose passa do espaço livre à frente, o corpo recua só o que falta.
  folga(dt, s, livre) {
    const B = this.dog, g = this.jogo, ux = Math.sin(s.dir), uz = Math.cos(s.dir); let falta = 0;
    if (!livre) {
      B.g.updateMatrixWorld(true); const h = B.focinho ??= new THREE.Vector3(), nariz = B.cabeca.localToWorld(h.copy(B.pontaNariz)), topo = B.cabeca.getWorldPosition(new THREE.Vector3());
      const ate = Math.max(...[nariz, topo].map(p => (p.x - s.x) * ux + (p.z - s.z) * uz)) + 0.14; let d = 0; while (d < 1.8 && !g.dentroDeAlgo(s.x + ux * d, s.z + uz * d)) d += 0.05;
      if (d < 1.8) falta = Math.max(0, Math.min(0.9, ate - d)); if (falta && g.dentroDeAlgo(s.x - ux * (falta + 0.3), s.z - uz * (falta + 0.3))) falta *= 0.4;
    }
    B.recuo = (B.recuo || 0) + (falta - (B.recuo || 0)) * Math.min(1, dt * 14); B.g.position.x -= ux * B.recuo; B.g.position.z -= uz * B.recuo; if (B.recuo > 0.001) B.g.updateMatrixWorld(true);
  }
  animarDog(dt, tempo, s, susto, calmo) {
    const B = this.dog, dorme = !s.desperta, caido = s.estado === 'atordoada', dur = n => B.acoes[n].getClip().duration;
    B.g.position.set(s.x, susto ? -0.3 : s.y, s.z); const A = susto || dorme || caido ? '' : s.anim, dobra = { farejar: 0.75, armar: 1, rastro: 0.5, forro: 1, puxar: 0.12, mirar: 0.15, parede: 0.1, entraDuto: 1.25, saiDuto: 1.1, arrancar: s.fase < AJUSTES.porta.puxa ? 0.3 : s.fase < AJUSTES.porta.arranca ? -0.28 : s.fase < AJUSTES.porta.solta ? -0.45 : 0.55 }[A] ?? (s.forcando > 0 ? 0.75 - 0.35 * s.forcando / 3.5 : 0); // na captura, a boca fica na altura dos olhos
    // Parede: de pé, subindo rente a ela. Teto: de barriga para cima no concreto, cabeça para a frente, olhando para baixo.
    const alto = !susto && !dorme && !s.forro && (/^(escalar|rastejar|despencar)$/.test(A) || s.y > 0.6), deitado = A === 'rastejar' ? 1 : 0; B.teto = (B.teto || 0) + (deitado - (B.teto || 0)) * Math.min(1, dt * (alto ? 6 : 14)); if (!alto && B.teto < 0.02) B.teto = 0; const L = B.teto;
    B.g.rotation.set(-L * Math.PI / 2, s.dir + L * Math.PI, 0, 'YXZ');
    if (alto) B.g.position.set(s.x - Math.sin(s.dir) * 1.15 * L, Math.max(0, s.y - (1 - L) * 2), s.z - Math.cos(s.dir) * 1.15 * L);
    if (susto) this.tocar('parado', 2.5, 0.05);
    else if (dorme) this.tocar('parado', 0);
    else if (caido) s.atordoada > 2.4 ? this.tocar('cair', 1.7, 0.12) : this.tocar('levantar', dur('levantar') / 2.4, 0.2);
    else if (s.soco && !A) { if (this.golpe !== s.soco) { this.golpe = s.soco; if (B.atual === 'soco') B.acoes.soco.reset(); } this.tocar('soco', dur('soco') / s.soco.dur, 0.08); }
    else if (A === 'dor') this.tocar('dor', 1.8, 0.12);
    else if (A === 'furia') this.tocar('grito', dur('grito') / 0.95, 0.12);
    else if (A === 'parede' || A === 'destruir') { if (!/^porta/.test(B.atual)) this.murro = Math.random() < 0.5 ? 'porta1' : 'porta2'; this.tocar(this.murro, 1.5); }
    else if (A === 'empurrar') this.tocar('andar', 0.9);
    else if (A === 'forro') this.tocar('andar', 1.2);
    else if (A === 'escalar' || A === 'rastejar') this.tocar('andar', 2.1);
    else if (A === 'armar') this.tocar('parado', 1.4, 0.3);
    else if (A && !s.vel) this.tocar('parado', A === 'pensar' || A === 'espreita' || A === 'arrancar' ? 0.35 : 1.6, 0.3);
    else if (s.gritando > 0) this.tocar('grito', dur('grito') / 1.6, 0.15);
    else if (s.forcando) this.tocar('parado', 1.6, 0.3);
    else if (s.batendo > 0) { if (!/^porta/.test(B.atual)) this.murro = Math.random() < 0.5 ? 'porta1' : 'porta2'; this.tocar(this.murro, 1.1); }
    else if (s.vel > 3.1) this.tocar('correr', s.vel / VEL_CORRER);
    else if (s.vel) this.tocar('andar', s.vel / VEL_ANDAR);
    else this.tocar('parado');
    B.mixer.update(dt);
    this.gestos(dt, tempo, s, A, dobra, calmo); this.folga(dt, s, susto || dorme || caido || s.forro || alto || /Duto$/.test(A));
    if (susto) { // no bote ele encara o jogador, de queixo erguido e tremendo
      const treme = calmo ? 0 : 0.05; EIXO.set(-0.12 + Math.sin(tempo * 47) * treme, Math.sin(tempo * 39) * treme, Math.sin(tempo * 31) * treme * 2);
      B.g.updateMatrixWorld(true); B.cabeca.parent.getWorldQuaternion(QUAT).invert();
      B.cabeca.quaternion.copy(QUAT).multiply(B.g.quaternion).multiply(QUAT.setFromEuler(EIXO)).multiply(B.reto);
    }
    // A boca abre no grito, no bote e um pouco na corrida.
    const abre = A === 'arrancar' ? (s.fase > AJUSTES.porta.arranca ? 0.45 : 0.15) : A === 'dor' || A === 'furia' ? 0.5 : A === 'mirar' ? 0.35 : A === 'pensar' ? 0.06 + Math.max(0, Math.sin(tempo * 1.7)) * 0.07 : susto ? 0.5 + (calmo ? 0 : Math.sin(tempo * 38) * 0.08) : s.gritando > 0 ? 0.5 : !dorme && !caido && s.vel > 3.1 ? 0.2 + Math.sin(tempo * 9) * 0.08 : 0;
    B.boca += (abre - B.boca) * Math.min(1, dt * 14); B.queixo.quaternion.copy(B.fechado); B.queixo.rotateX(B.boca);
    const apagado = dorme || (s.forro && !B.noTunel) || (s.oculto && !susto) || (caido && s.atordoada > 1.2), pisca = !calmo && Math.sin(tempo * 13) + Math.sin(tempo * 31) > 1.75 ? 0.25 : 1;
    for (const o of B.olhos) { o.visible = !apagado; o.material.opacity = pisca; }
    B.luz.intensity = apagado ? 0 : susto ? 1.2 : s.estado === 'perseguir' ? 6 : 3;
  }
}
