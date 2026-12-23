// DUTOS na tela: as grades nas salas e o túnel de metal visto pelos olhos do jogador (montado longe do prédio, como no jogo da Anne).
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
const L = 11, W = 1.15, H = 0.92, FUNDO = -40, OLHO = 0.44, BOCA = 1.92; // BOCA: altura da boca do Dog em pé
const caixa = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export class Tunel {
  constructor(cena, jogo, tela) {
    this.jogo = jogo; this.t = 0; this.bote = 0;
    const chapa = tela(256, 256, (g, w, h) => {
      g.fillStyle = '#6f6b66'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.35 ? '120,62,28' : Math.random() < 0.5 ? '20,20,22' : '190,190,185'},${Math.random() * 0.13})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 30, 1 + Math.random() * 5); }
      for (const x of [8, 248]) for (let y = 12; y < h; y += 29) { g.fillStyle = '#2b2a29'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = '#9a968f'; g.beginPath(); g.arc(x - 1, y - 1, 2.2, 0, 7); g.fill(); }
      for (let i = 0; i < 9; i++) { const x = Math.random() * w, c = 30 + Math.random() * 90, d = g.createLinearGradient(0, 0, 0, c); d.addColorStop(0, 'rgba(96,44,18,.55)'); d.addColorStop(1, 'rgba(96,44,18,0)'); g.fillStyle = d; g.fillRect(x, 0, 5 + Math.random() * 14, c); }
    });
    const aco = new THREE.MeshStandardMaterial({ map: chapa, roughness: 0.6, metalness: 0.35, color: 0xb8b4ae }), escuro = new THREE.MeshStandardMaterial({ color: 0x3a3835, roughness: 0.65, metalness: 0.4 }), nada = new THREE.MeshBasicMaterial({ color: 0x000000 });
    // Túnel: corre para -z; a câmera olha para -z com yaw 0.
    const T = this.g = new THREE.Group(); T.position.set(0, FUNDO, 0); T.visible = false; cena.add(T);
    const uv = (geo, k) => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k[0], u.getY(i) * k[1]); return geo; };
    const c = L + 2, z = -L / 2, planos = [
      uv(new THREE.PlaneGeometry(c, W).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, z), [c / 1.15, 1]), uv(new THREE.PlaneGeometry(c, W).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, H, z), [c / 1.15, 1]),
      uv(new THREE.PlaneGeometry(c, H).rotateY(Math.PI / 2).translate(-W / 2, H / 2, z), [c / 1.15, 1]), uv(new THREE.PlaneGeometry(c, H).rotateY(-Math.PI / 2).translate(W / 2, H / 2, z), [c / 1.15, 1])];
    T.add(new THREE.Mesh(mergeGeometries(planos), aco));
    const anel = []; for (let k = 0; k < 10; k++) { const a = -0.35 - k * 1.15; anel.push(caixa(W, 0.035, 0.06, 0, 0.0175, a), caixa(W, 0.035, 0.06, 0, H - 0.0175, a), caixa(0.035, H, 0.06, -W / 2 + 0.0175, H / 2, a), caixa(0.035, H, 0.06, W / 2 - 0.0175, H / 2, a)); }
    anel.push(caixa(0.05, 0.26, 0.7, -W / 2 + 0.02, 0.3, -4.4), caixa(0.05, 0.2, 0.5, W / 2 - 0.02, 0.55, -8.1)); // amassados
    T.add(new THREE.Mesh(mergeGeometries(anel), escuro));
    const fim = []; for (let k = 0; k < 7; k++) fim.push(caixa(W, 0.045, 0.04, 0, 0.07 + k * (H - 0.14) / 6, -L)); fim.push(caixa(0.07, H, 0.05, -W / 2 + 0.035, H / 2, -L), caixa(0.07, H, 0.05, W / 2 - 0.035, H / 2, -L)); this.fim = new THREE.Mesh(mergeGeometries(fim), escuro); T.add(this.fim);
    for (const q of [-L - 0.95, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), nada); m.position.set(0, H / 2, q); if (q > 0) m.rotation.y = Math.PI; T.add(m); }
    this.luz = new THREE.PointLight(0x8c9ecc, 0, 3.4, 1.6); T.add(this.luz); // o mínimo para distinguir as paredes

    // Grades nas salas: moldura, buraco escuro, tampa articulada em cima e placa com o destino.
    const pontas = this.pontas = jogo.mundo.dutos.flatMap(d => d.pontas.map((p, i) => ({ d, p, giro: Math.atan2(-p.dx, -p.dz), abre: 0, destino: d.pontas[1 - i].nome })));
    const moldura = mergeGeometries([caixa(1.16, 0.09, 0.1, 0, 0.92, 0.03), caixa(1.16, 0.09, 0.1, 0, 0.08, 0.03), caixa(0.09, 0.93, 0.1, -0.535, 0.5, 0.03), caixa(0.09, 0.93, 0.1, 0.535, 0.5, 0.03)]);
    const barras = []; for (let k = 0; k < 8; k++) barras.push(new THREE.BoxGeometry(0.98, 0.055, 0.02).rotateX(-0.6).translate(0, -0.06 - k * 0.1, 0)); barras.push(caixa(0.04, 0.78, 0.025, -0.47, -0.4, 0), caixa(0.04, 0.78, 0.025, 0.47, -0.4, 0), caixa(0.03, 0.78, 0.025, 0, -0.4, 0));
    const claro = new THREE.MeshStandardMaterial({ map: chapa, color: 0xcfcac2, roughness: 0.5, metalness: 0.35 }), cria = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, pontas.length); m.frustumCulled = false; m.receiveShadow = true; cena.add(m); return m; };
    const M = new THREE.Matrix4(), base = q => M.makeRotationY(q.giro).setPosition(q.p.x - q.p.dx * 0.03, 0, q.p.z - q.p.dz * 0.03), fixa = cria(moldura, claro), furo = cria(new THREE.PlaneGeometry(1, 0.8).translate(0, 0.5, 0.012), nada); this.tampa = cria(mergeGeometries(barras), claro);
    pontas.forEach((q, i) => { fixa.setMatrixAt(i, base(q)); furo.setMatrixAt(i, base(q));
      const placa = tela(512, 96, (g, w, h) => { g.fillStyle = '#c9a21c'; g.fillRect(0, 0, w, h); g.fillStyle = '#17140a'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#f0c93a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 40px monospace'; g.fillText(`→ ${q.destino}`, w / 2, h / 2 + 2, w - 40); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.21), new THREE.MeshStandardMaterial({ map: placa, emissive: 0xffffff, emissiveMap: placa, emissiveIntensity: 0.22, roughness: 0.7 })); m.position.set(q.p.x - q.p.dx * 0.05, 1.12, q.p.z - q.p.dz * 0.05); m.rotation.y = q.giro; cena.add(m); });
    this.M = M; this.pose();
  }
  pose() {
    const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1);
    this.pontas.forEach((o, i) => { const t = o.treme || 0; e.set(-1.35 * Math.sin(Math.min(1, o.abre) * Math.PI / 2) + t * (Math.random() - 0.5) * 0.12, o.giro, t * (Math.random() - 0.5) * 0.05); this.tampa.setMatrixAt(i, this.M.compose(p.set(o.p.x - o.p.dx * 0.1, 0.92, o.p.z - o.p.dz * 0.1), q.setFromEuler(e), um)); });
    this.tampa.instanceMatrix.needsUpdate = true;
  }
  abrir(ponta) { const o = this.pontas.find(q => q.p === ponta); if (o) o.abre = 1.6; }
  tick(dt, tempo, calmo) {
    let mexeu = false; const D = this.jogo.sentinela.duto?.d;
    for (const o of this.pontas) { const t = D === o.d && !calmo ? 1 : D === o.d ? 0.3 : 0; if (o.abre > 0 || t || o.treme) mexeu = true; o.treme = t; o.abre = Math.max(0, o.abre - dt * 1.3); }
    if (mexeu) this.pose();
  }
  // Dentro do duto a câmera vem para cá: balanço das mãos, avanço em arrancos.
  olhar(cam, j, dt, calmo) {
    const D = j.duto, dentro = !!D && D.t >= 0.3; this.g.visible = dentro; if (!dentro) { this.t = this.bote = 0; return false; }
    if (!D.pego) this.t += dt * (D.re ? 0.7 : 1); const f = 2 * Math.PI * 1.55 * this.t, k = calmo ? 0.25 : 1;
    this.z = Math.min(0.3, 0.25 - (L - 1.5) * D.u + 0.09 * Math.sin(f) * k);
    cam.position.set(Math.sin(f / 2 + 0.7) * 0.04 * k, FUNDO + OLHO + 0.032 * Math.abs(Math.sin(f / 2)) * k, this.z);
    cam.rotation.set(j.pitch - 0.06 * !D.pego + 0.028 * Math.sin(f) * k, j.yaw + 0.028 * Math.sin(f / 2 + 0.7) * k, 0.045 * Math.sin(f / 2) * k);
    this.luz.position.set(0, OLHO, this.z - 0.3); this.luz.intensity = j.lanterna ? 0.5 : 0.95; this.fim.visible = !(D.pego === 'grade' && this.bote > 0.1);
    return true;
  }
  // O Dog no túnel: olhos se aproximando no escuro e, no encontro, o bote.
  dog(B, cam, j, s, susto, dt, tempo) {
    const D = j.duto; if (!(D && D.t >= 0.3)) { B.g.visible = !s.duto; if (s.anim === 'entraDuto' || s.anim === 'saiDuto') { const e = s.anim === 'entraDuto', f = e ? s.fase : 1 - s.fase, k = f * f * (3 - 2 * f), l = e ? 1 : -1; B.g.position.x += Math.sin(s.dir) * 1.15 * k * l; B.g.position.z += Math.cos(s.dir) * 1.15 * k * l; B.g.position.y -= 0.75 * k; } return; }
    let d = null; const y = FUNDO + OLHO - BOCA - (susto ? 0.1 : 0);
    if (susto) { this.bote += dt; const k = Math.min(1, this.bote / 0.42), de = Math.min(3.4, this.z + L + 0.5); d = de + (1.12 - de) * k * k; }
    else if (s.duto?.d === D.d && D.gap > 0) d = Math.max(0.8, D.gap * L);
    B.g.visible = d !== null; if (d === null) return;
    B.g.position.set(susto ? 0 : Math.sin(tempo * 5) * 0.07, y - 0.02 + (susto ? 0 : Math.abs(Math.sin(tempo * 5)) * 0.05), this.z - d); B.g.rotation.y = 0;
  }
}
