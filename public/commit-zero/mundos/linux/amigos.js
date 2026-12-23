// Os outros jogadores em 3D. Todos têm o esqueleto da Anne: usam os movimentos gravados dela e seguram a lanterna do mesmo jeito.
// Modelos feitos por ferramentas/preparar-jogador.py, já com a mão esquerda fechada e o nó "Lanterna" no lugar. Aqui só entram o olhar e o pulso.
import * as THREE from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import { PERSONAGENS } from './grupo.js?v=102';
const suave = (a, b, k) => a + (b - a) * k, Y = new THREE.Vector3(0, 1, 0), GRAU = Math.PI / 180, PULSO = 80 * GRAU;
// Metros por segundo que cada clipe anda na velocidade normal, no tamanho original da Anne (0,515 m de quadril).
const PASSADA = { andar_lant: 0.75, correr_lant: 1.97, andar_agach_lant: 0.75 };
const [q1, q2, q3, m1, v1, v2, v3] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

export class Amigos {
  constructor(cena, leve) {
    this.cena = cena; this.corpos = new Map(); this.modelos = [];
    // Uma lanterna acesa só: a do amigo mais perto. Fica sempre na cena (apagada) para não travar quando alguém entra.
    if (!leve) { this.foco = new THREE.SpotLight(0xfff0d8, 0, 16, 0.5, 0.6, 1.5); cena.add(this.foco, this.foco.target); }
  }
  async carregar() {
    const l = new GLTFLoader(), abrir = n => l.loadAsync(`jogadores/${n}.glb?v=102`), [mov, lamp, ...corpos] = await Promise.all(['movimentos', 'lanterna', ...PERSONAGENS.map(p => p.id)].map(abrir));
    const quadril = mov.scene.getObjectByName('mixamorigHips').position.y; lamp.scene.traverse(o => { if (o.isMesh) { o.material.envMapIntensity = 0; o.material.color.setScalar(0.7); } });
    this.modelos = corpos.map(({ scene: m }) => {
      const ossos = {}, mix = new THREE.AnimationMixer(m), acoes = {}; m.rotation.y = Math.PI; // o modelo olha para +z; o jogo, para -z
      m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.envMapIntensity = 0; o.material.color.setScalar(0.4); } if (o.isBone) ossos[o.name.replace('mixamorig', '')] = o; });
      const k = ossos.Hips.position.y / quadril, lanterna = m.getObjectByName('Lanterna'), vidro = new THREE.Mesh(new THREE.CircleGeometry(0.013, 16), new THREE.MeshBasicMaterial({ color: 0xfff2cf })); vidro.position.set(0, 0.052, 0.0246); lanterna.add(lamp.scene.clone(), vidro);
      // As rotações passam direto de um corpo para o outro; só a altura do quadril muda com o tamanho.
      for (const c of mov.animations) { const t = c.tracks.filter(t => ossos[t.name.split('.')[0].replace('mixamorig', '')] && (t.name.endsWith('.quaternion') || t.name === 'mixamorigHips.position')).map(t => { t = t.clone(); if (t.name.endsWith('.position')) t.values = t.values.map(v => v * k); return t; }); acoes[c.name] = mix.clipAction(new THREE.AnimationClip(c.name, c.duration, t)); }
      acoes.levantar_chao.setLoop(THREE.LoopOnce); acoes.levantar_chao.clampWhenFinished = true; return { m, ossos, mix, acoes, k, lanterna, vidro, alto: ossos.HeadTop_End ? ossos.Head.position.y : 0 };
    });
  }
  placa(nome, cor) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.font = 'bold 28px monospace'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText(nome, 128, 34); g.fillStyle = cor; g.fillText(nome, 128, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.9, 0.17, 1); return s;
  }
  criar(a) {
    const M = this.modelos[a.quem], g = new THREE.Group(); g.add(M.m); M.mix.stopAllAction(); M.m.rotation.y = Math.PI;
    const placa = this.placa(a.nome, `#${new THREE.Color(a.cor).getHexString()}`), sos = this.placa(`${a.nome} CAIU`, '#ff4a4a'); sos.material.depthTest = false; g.add(placa, sos); this.cena.add(g);
    const C = { g, M, quem: a.quem, placa, sos, clipe: '', x: a.x, z: a.z, vx: 0, vz: 0, lado: 0, pulso: 1, sobe: 0, baixo: 0, corre: false }; this.corpos.set(a.id, C); return C;
  }
  tirar(id) { const C = this.corpos.get(id); if (!C) return; C.g.remove(C.M.m); this.cena.remove(C.g); this.corpos.delete(id); for (const s of [C.placa, C.sos]) { s.material.map.dispose(); s.material.dispose(); } }
  tocar(C, nome, ritmo, tempo = 0.22) {
    const A = C.M.acoes, n = A[nome]; n.timeScale = ritmo; if (C.clipe === nome) return; const v = A[C.clipe], passo = PASSADA[nome] && PASSADA[C.clipe]; n.reset().play();
    if (v) { if (passo) n.time = v.time / v.getClip().duration * n.getClip().duration; n.crossFadeFrom(v, tempo, false); } C.clipe = nome; // andar <-> correr: entra no mesmo ponto do passo
  }
  // Gira um osso no mundo, por cima do que a animação fez.
  somar(o, giro) { o.parent.getWorldQuaternion(q3); o.quaternion.premultiply(q3).premultiply(giro).premultiply(q3.invert()); o.updateMatrixWorld(true); }
  mover(C, a, dt) {
    const { M, g } = C, k = Math.min(1, dt * 9); if (dt > 0) { const f = Math.min(1, dt * 10); C.vx = suave(C.vx, THREE.MathUtils.clamp((a.x - C.x) / dt, -6, 6), f); C.vz = suave(C.vz, THREE.MathUtils.clamp((a.z - C.z) / dt, -6, 6), f); } C.x = a.x; C.z = a.z;
    const v = a.vel, anda = v > 0.35 && !a.caido, s = Math.sin(a.yaw), c = Math.cos(a.yaw); C.corre = anda && !a.agachado && v > (C.corre ? 3.1 : 3.5);
    // Para onde as pernas vão em relação ao olhar: de lado o corpo gira, de costas o passo toca ao contrário.
    let d = anda ? Math.atan2(-(C.vx * c - C.vz * s), -(C.vx * s + C.vz * c)) : 0, re = 1; if (Math.abs(d) > 1.9) { d -= Math.sign(d) * Math.PI; re = -1; } C.lado = suave(C.lado, THREE.MathUtils.clamp(d, -1.2, 1.2), k);
    if (C.caiu && !a.caido) C.sobe = 1.35; C.caiu = a.caido; C.sobe = anda ? 0 : Math.max(0, C.sobe - dt);
    const nome = a.caido ? 'deitada' : C.sobe > 0 ? 'levantar_chao' : a.ajuda ? 'levantar' : anda ? (a.agachado ? 'andar_agach_lant' : C.corre ? 'correr_lant' : 'andar_lant') : a.agachado ? 'idle_agach_lant' : 'idle_lant';
    this.tocar(C, nome, PASSADA[nome] ? re * THREE.MathUtils.clamp(v / (PASSADA[nome] * M.k), 0.4, 2) : nome === 'levantar_chao' ? 1.9 : nome === 'levantar' ? 0.12 : 1, a.caido ? 0.4 : 0.22);
    if (nome === 'levantar' && M.acoes.levantar.time > 0.55) M.acoes.levantar.time = 0; // ajudando: fica ajoelhado
    if (nome === 'idle_lant') { const i = M.acoes.idle_lant; if (i.time > 0.55) i.time = 0.55; C.vai = i.time >= 0.55 ? -0.22 : i.time < 0.04 ? 0.22 : C.vai || 0.22; i.timeScale = C.vai; } // só o começo: depois ela olha para trás, e aqui quem olha é o jogador
    M.mix.update(dt); g.position.set(a.x, 0, a.z); g.rotation.y = a.yaw; M.m.rotation.y = Math.PI + C.lado; g.updateMatrixWorld(true);
    const chao = a.caido || C.sobe > 0 || a.ajuda; C.pulso = suave(C.pulso, chao ? 0 : 1, k); if (C.pulso < 0.02) return;
    // Tronco volta para o olhar; cabeça e costas acompanham para cima e para baixo.
    const O = M.ossos, dir = v1.set(c, 0, -s), p = THREE.MathUtils.clamp(a.pitch, -0.9, 0.9) * C.pulso; this.somar(O.Spine1, q1.setFromAxisAngle(Y, -C.lado * C.pulso)); this.somar(O.Spine2, q1.setFromAxisAngle(dir, p * 0.35)); this.somar(O.Head, q1.setFromAxisAngle(dir, p * 0.4));
    // Pulso da Anne: a lanterna fica em pé e a lente vira para onde ele olha, até onde um pulso alcança.
    const i = a.pitch * 0.7, z = v2.set(-s * Math.cos(i), Math.sin(i), -c * Math.cos(i)), x = v3.crossVectors(Y, z).normalize(); m1.makeBasis(x, v1.crossVectors(z, x), z); q1.setFromRotationMatrix(m1); M.lanterna.getWorldQuaternion(q2); q1.multiply(q2.invert());
    if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); const ang = 2 * Math.acos(Math.min(1, q1.w)); this.somar(O.LeftHand, q2.identity().slerp(q1, C.pulso * Math.min(1, PULSO / Math.max(ang, 1e-3)))); C.sobra = Math.max(0, ang - PULSO);
  }
  tick(dt, lista, camera) {
    for (const [id, C] of [...this.corpos]) if (!lista.some(a => a.id === id && a.quem === C.quem)) this.tirar(id);
    let perto = null, n = 18; if (!this.modelos.length) return;
    for (const a of lista) {
      if (!this.modelos[a.quem]) continue; // ainda não chegou quem ele escolheu
      const C = this.corpos.get(a.id) || this.criar(a); C.g.visible = a.escondido < 0 && !a.duto; if (!C.g.visible) { C.x = a.x; C.z = a.z; continue; }
      this.mover(C, a, dt); C.baixo = suave(C.baixo, a.agachado && !a.caido ? 1 : 0, Math.min(1, dt * 9)); C.M.vidro.visible = a.luz && !a.caido; const d = Math.hypot(a.x - camera.position.x, a.z - camera.position.z);
      C.placa.visible = !a.caido; C.sos.visible = !!a.caido; C.placa.position.y = (a.quem ? 1.78 : 1.72) - C.baixo * 0.42; C.sos.position.y = 0.8; C.placa.material.opacity = Math.max(0, Math.min(1, (14 - d) / 5)); C.sos.scale.set(0.9, 0.17, 1).multiplyScalar(Math.max(1, d / 7)); if (a.luz && !a.caido && d < n) { n = d; perto = { a, C }; }
    }
    if (!this.foco) return; this.foco.intensity = perto ? 45 : 0; if (!perto) return;
    // O facho sai da lente e vai para onde ele olha.
    const { a, C } = perto; C.M.vidro.getWorldPosition(this.foco.position); const h = Math.cos(a.pitch) * 6; this.foco.position.x -= Math.sin(a.yaw) * 0.03; this.foco.position.z -= Math.cos(a.yaw) * 0.03; this.foco.target.position.set(this.foco.position.x - Math.sin(a.yaw) * h, this.foco.position.y + Math.sin(a.pitch) * 6, this.foco.position.z - Math.cos(a.yaw) * h);
  }
}
