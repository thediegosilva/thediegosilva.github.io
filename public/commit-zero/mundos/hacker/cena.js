// Visual da Periferia: bairro à noite na chuva, montado por código a partir da planta, e os Insano Bots (robo.glb).
import * as THREE from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/libs/meshopt_decoder.module.js';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { clone } from '../../vendor/three/utils/SkeletonUtils.js';
import { T, LARG, ALT, celula, alturaEm, TERMINAIS, SAIDA, PILHAS, POSTES, CAIXAS_SOM, CAMERAS } from './planta.js?v=105';
import { K } from './logica.js?v=105';

const TAM_ROBO = 1178148, ESCALA = 3 / 0.931, ANDA = 0.636 * ESCALA, CORRE = 1.466 * ESCALA; // velocidade em que o pé não escorrega
const VERMELHO = 0xff2a22, lim = (v, a, b) => Math.max(a, Math.min(b, v)), mist = (a, b, k) => a + (b - a) * k;
const acaso = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

function tela(l, a, desenha) { const c = document.createElement('canvas'); c.width = l; c.height = a; desenha(c.getContext('2d'), l, a); return c; }
function textura(c, cor = true, rep = true) { const t = new THREE.CanvasTexture(c); if (cor) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const sujeira = (x, l, a, n, f = 0.12) => { for (let i = 0; i < n; i++) { const px = acaso(i, 1) * l, py = acaso(i, 2) * a, r = 6 + acaso(i, 3) * 60, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(0,0,0,${f * acaso(i, 4) * 2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); } };
// Cada parede: cor e relevo desenhados na mesma medida (4 m por repetição).
const PAREDES = {
  tijolo: (x, l, a, relevo) => { x.fillStyle = relevo ? '#333' : '#2b2422'; x.fillRect(0, 0, l, a); for (let j = 0; j < 32; j++) for (let i = -1; i < 12; i++) { const v = acaso(i, j), w = l / 12, h = a / 32; x.fillStyle = relevo ? `hsl(0 0% ${62 + v * 30}%)` : `hsl(${8 + v * 14} ${22 + v * 14}% ${17 + v * 11}%)`; x.fillRect(i * w + (j % 2 ? w / 2 : 0) + 1.5, j * h + 1.5, w - 3, h - 3); } },
  chapa: (x, l, a, relevo) => { for (let i = 0; i < l; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0), c = relevo ? ['#222', '#eee'] : ['#20262b', '#48525a']; g.addColorStop(0, c[0]); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[0]); x.fillStyle = g; x.fillRect(i, 0, 16, a); } if (!relevo) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${110 + acaso(i, 5) * 50},50,20,${0.1 + acaso(i, 6) * 0.3})`; x.fillRect(acaso(i, 7) * l, acaso(i, 8) * a, 3 + acaso(i, 9) * 14, 20 + acaso(i, 10) * 120); } x.fillStyle = relevo ? '#111' : '#14181b'; for (const y of [0, a / 2]) x.fillRect(0, y, l, 4); },
  concreto: (x, l, a, relevo) => { x.fillStyle = relevo ? '#aaa' : '#3a3b40'; x.fillRect(0, 0, l, a); for (let i = 0; i < 5000; i++) { const v = acaso(i, 11) * 40; x.fillStyle = relevo ? `rgba(0,0,0,.2)` : `rgba(${v + 40},${v + 40},${v + 48},.4)`; x.fillRect(acaso(i, 12) * l, acaso(i, 13) * a, 2, 2); } x.fillStyle = relevo ? '#333' : '#1d1e22'; for (const k of [0, 0.5]) { x.fillRect(k * l, 0, 4, a); x.fillRect(0, k * a, l, 4); } },
};

export class CenaHacker {
  constructor(canvas, { leve = false } = {}) {
    this.leve = leve; const R = this.render = new THREE.WebGLRenderer({ canvas, antialias: !leve, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
    R.shadowMap.enabled = !leve; R.shadowMap.type = THREE.PCFShadowMap; this.proporcao = Math.min(devicePixelRatio, leve ? 1.1 : 1.5);
    const s = this.cena = new THREE.Scene(); s.background = new THREE.Color(0x0b0509); s.fog = new THREE.FogExp2(0x10070b, 0.021); this.olho = new THREE.PerspectiveCamera(72, 1, 0.06, 220); this.olho.rotation.order = 'YXZ';
    s.add(this.ceu = new THREE.HemisphereLight(0x6f83b8, 0x3a1a1c, 0.62));
    const lua = this.lua = new THREE.DirectionalLight(0x8fa6e0, 0.75); lua.castShadow = !leve; lua.shadow.mapSize.set(2048, 2048); Object.assign(lua.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); lua.shadow.bias = -0.0008; lua.shadow.normalBias = 0.04; s.add(lua, lua.target);
    // Número fixo de luzes que mudam de lugar: nada recompila no meio do jogo.
    this.luzes = Array.from({ length: leve ? 3 : 6 }, () => { const l = new THREE.PointLight(0xffffff, 0, 17, 1.4); s.add(l); return l; }); this.luzRobo = Array.from({ length: leve ? 1 : 2 }, () => { const l = new THREE.PointLight(VERMELHO, 0, 9, 1.6); s.add(l); return l; });
    this.minha = new THREE.PointLight(0x9fb4e8, 1.1, 7, 1.5); s.add(this.minha);
    this.luzLaser = new THREE.PointLight(0xff4020, 0, 16, 1.4); s.add(this.luzLaser);
    this.quadros = this.soma = 0; this.v = new THREE.Vector3(); this.altura = K.jogador.olho; this.balanco = 0; this.redimensionar(); addEventListener('resize', () => this.redimensionar());
  }
  redimensionar() { const w = innerWidth, h = innerHeight; this.render.setPixelRatio(this.proporcao); this.render.setSize(w, h, false); this.olho.aspect = w / h; this.olho.fov = w < h ? 82 : 70; this.olho.updateProjectionMatrix(); }
  ajustarQualidade(dt) { this.soma += dt; if (++this.quadros < 90) return; const m = this.soma / this.quadros; this.quadros = this.soma = 0; if (m < 1 / 42) return; if (this.proporcao > 0.75) { this.proporcao = Math.max(0.7, this.proporcao * 0.8); this.redimensionar(); } else if (this.lua.castShadow) this.lua.castShadow = false; }

  async carregar(aviso) {
    this.ambiente(); this.bairro(); this.aparelhos(); this.horizonte(); this.chuva();
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('robo.glb?v=105', e => aviso(Math.min(1, e.loaded / TAM_ROBO))); this.montarRobos(scene, animations, 5);
    this.render.compile(this.cena, this.olho);
  }
  // Reflexo da rua molhada e do metal: um céu falso com néon.
  ambiente() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x05060b); const p = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.material.color.multiplyScalar(3); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    p(0xff2a20, 0, 3, -9, 8, 2); p(0x4a5a90, 9, 4, 2, 4, 2); p(0xff8a3a, -9, 2, 3, 3, 1.5); p(0x5a6a90, 0, 10, 0, 9, 9); p(0xff2a40, -5, 1, 8, 3, 1);
    const g = new THREE.PMREMGenerator(this.render); this.cena.environment = g.fromScene(s, 0.03).texture; this.cena.environmentIntensity = 0.5; g.dispose();
  }
  bairro() {
    const s = this.cena, mats = {}, geos = {}, cor = new THREE.Color();
    for (const [n, f] of Object.entries(PAREDES)) mats[n] = new THREE.MeshStandardMaterial({ map: textura(tela(512, 512, (x, l, a) => { f(x, l, a, false); sujeira(x, l, a, 40, 0.25); })), bumpMap: textura(tela(512, 512, (x, l, a) => f(x, l, a, true)), false), bumpScale: 1.6, roughness: 0.62, metalness: n === 'chapa' ? 0.45 : 0.05, vertexColors: true });
    mats.solido = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.35, vertexColors: true }); mats.brilho = new THREE.MeshBasicMaterial({ vertexColors: true });
    mats.janela = new THREE.MeshBasicMaterial({ vertexColors: true, map: textura(tela(256, 256, (x, l, a) => { const g = x.createRadialGradient(l * 0.55, a * 0.25, 8, l / 2, a / 2, 190); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#9a9a9a'); g.addColorStop(1, '#1c1c1c'); x.fillStyle = g; x.fillRect(0, 0, l, a); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${0.12 + acaso(i, 81) * 0.25})`; x.fillRect(i < 13 ? i * 5 : l - (i - 12) * 5, 0, 4, a); } x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(l * 0.62, a * 0.56, 36, a); x.beginPath(); x.arc(l * 0.62 + 18, a * 0.52, 15, 0, 7); x.fill(); x.fillStyle = '#060608'; x.fillRect(l / 2 - 5, 0, 10, a); x.fillRect(0, a * 0.42, l, 9); }), true, false) });
    const poe = (mat, g, c = 0xffffff) => { if (g.index) g = g.toNonIndexed(); cor.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cor.r; a[i * 3 + 1] = cor.g; a[i * 3 + 2] = cor.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (geos[mat] ??= []).push(g); };
    const caixa = (mat, x, y, z, w, h, d, c, giro = 0, uv = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (uv) { const u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w) / uv, u.getY(i) * (Math.abs(n.getY(i)) > 0.5 ? d : h) / uv); } if (giro) g.rotateY(giro); g.translate(x, y, z); poe(mat, g, c); };
    const cano = (x0, y0, z0, x1, y1, z1, r, c) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); poe('solido', g, c); };
    // Prédios: blocos irregulares de 3 por 3 células, cada um com altura e material próprios.
    const lote = (c, l) => [Math.floor((c + Math.floor(l / 3)) / 3), Math.floor(l / 3)], alt = (c, l) => { if (celula(c, l) !== '#') return 0; const [a, b] = lote(c, l), borda = c < 2 || l < 2 || c > LARG - 3 || l > ALT - 3; return (borda ? 9 : 5.5) + Math.floor(acaso(a, b, 1) * 4) * 1.9; }, tipo = (c, l) => ['tijolo', 'chapa', 'concreto'][Math.floor(acaso(...lote(c, l), 2) * 3)], tom = (c, l) => new THREE.Color().setHSL([0.02, 0.6, 0.08, 0.55][Math.floor(acaso(...lote(c, l), 3) * 4)], 0.16, 0.62 + acaso(...lote(c, l), 4) * 0.25).getHex();
    const placas = [['ROOT', '#ff3b30'], ['0xDEAD', '#ff6a2a'], ['SSH', '#35d0ff'], ['NULL', '#ff3b80'], ['PROXY', '#ffb02e'], ['LAN HOUSE', '#ff3b30'], ['BYTES 24H', '#4dffa0'], ['PORTA 22', '#ff3b30'], ['CAFÉ', '#ffb02e'], ['127.0.0.1', '#35d0ff']]; let nPlaca = 0; this.neons = [];
    for (let l = 0; l < ALT; l++) for (let c = 0; c < LARG; c++) {
      const h = alt(c, l); if (!h) continue; const x = (c + 0.5) * T, z = (l + 0.5) * T, m = tipo(c, l), k = tom(c, l);
      const teto = new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2); teto.translate(x, h, z); poe('solido', teto, 0x17161a);
      for (const [dc, dl, giro] of [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]]) {
        if (!(c + dc in Array(LARG).fill(0)) || l + dl < 0 || l + dl >= ALT) continue; const v = alt(c + dc, l + dl); if (v >= h) continue;
        const g = new THREE.PlaneGeometry(T, h - v), u = g.attributes.uv, eixo = dc ? l : c; for (let i = 0; i < 4; i++) u.setXY(i, (eixo + u.getX(i)) * T / 4, (v + u.getY(i) * (h - v)) / 4); g.rotateY(giro); g.translate(x + dc * T / 2, (h + v) / 2, z + dl * T / 2); poe(m, g, k);
        caixa('solido', x + dc * (T / 2 - 0.08), h + 0.14, z + dl * (T / 2 - 0.08), dc ? 0.2 : T, 0.3, dl ? 0.2 : T, 0x24232a); if (v) continue;
        const beco = celula(c + dc, l + dl) === 'b', px = x + dc * (T / 2 + 0.04), pz = z + dl * (T / 2 + 0.04), q = acaso(c, l, dc * 3 + dl); caixa('solido', x + dc * (T / 2 + 0.03), 0.16, z + dl * (T / 2 + 0.03), dc ? 0.1 : T, 0.32, dl ? 0.1 : T, 0x1b1a1f);
        for (let y = beco ? 4.4 : 3.9; y < h - 0.9; y += 2.4) { const r = acaso(c * 3 + dc, l * 5 + dl, y); if (r < 0.42) continue; const acesa = r > 0.8, w = 1.05; caixa('solido', px, y, pz, dc ? 0.12 : w + 0.16, 1.3, dl ? 0.12 : w + 0.16, 0x141318); caixa(acesa ? 'janela' : 'solido', px + dc * 0.04, y, pz + dl * 0.04, dc ? 0.1 : w, 1.12, dl ? 0.1 : w, acesa ? [0xb8351c, 0xc97a2a, 0x7c1a16, 0x2f6d8c][Math.floor(acaso(c, l, y + 5) * 4)] : 0x0c1016); if (!beco && r > 0.62 && r < 0.72) { caixa('solido', px + dc * 0.28, y - 0.95, pz + dl * 0.28, 0.7, 0.5, 0.7, 0x55585e); caixa('solido', px + dc * 0.64, y - 0.95, pz + dl * 0.64, dc ? 0.03 : 0.46, 0.4, dl ? 0.03 : 0.46, 0x202226); } }
        if (q > 0.86) cano(px + dc * 0.1 + dl * 0.7, 0, pz + dl * 0.1 + dc * 0.7, px + dc * 0.1 + dl * 0.7, h, pz + dl * 0.1 + dc * 0.7, 0.075, 0x4a3a32);
        if (beco) continue;
        if (q < 0.16) { caixa('solido', px, 1.12, pz, dc ? 0.14 : 1.2, 2.24, dl ? 0.14 : 1.2, 0x0f1013); caixa('solido', px + dc * 0.05, 1.08, pz + dl * 0.05, dc ? 0.12 : 1, 2.1, dl ? 0.12 : 1, [0x3a1512, 0x20303a, 0x33302a][Math.floor(q * 18)]); caixa('brilho', px + dc * 0.06, 2.42, pz + dl * 0.06, dc ? 0.08 : 0.7, 0.06, dl ? 0.08 : 0.7, 0xff5a3a); }
        else if (q < 0.24) { caixa('chapa', px + dc * 0.6, 2.85, pz + dl * 0.6, dc ? 1.25 : T, 0.07, dl ? 1.25 : T, 0xb0a8a0, 0, 4); cano(px + dc * 1.1, 2.82, pz + dl * 1.1, px, 2.3, pz, 0.03, 0x333333); }
        else if (q > 0.74 && q < 0.79 && nPlaca < 22) { const [t, cr] = placas[nPlaca++ % placas.length]; this.neon(t, cr, px + dc * 0.12, 3.05, pz + dl * 0.12, giro); }
      }
      if (acaso(c, l, 9) > 0.9) { const a = 2 + acaso(c, l, 10) * 5; cano(x, h, z, x, h + a, z, 0.05, 0x2a2a2e); for (let i = 1; i < 4; i++) cano(x - 0.5 / i, h + a * (0.5 + i * 0.13), z, x + 0.5 / i, h + a * (0.5 + i * 0.13), z, 0.02, 0x2a2a2e); caixa('brilho', x, h + a, z, 0.12, 0.12, 0.12, 0xff2010); }
      else if (acaso(c, l, 11) > 0.93) { const g = new THREE.CylinderGeometry(0.75, 0.75, 1.5, 14); g.translate(x, h + 1.1, z); poe('solido', g, 0x2d3036); }
    }
    // Cobertura
    for (let l = 0; l < ALT; l++) for (let c = 0; c < LARG; c++) {
      const t = celula(c, l), x = (c + 0.5) * T, z = (l + 0.5) * T, r = acaso(c, l, 20);
      if (t === 'm') { if (r < 0.5) { caixa('solido', x - 0.42, 0.62, z, 1.02, 1.25, 1.6, 0x4b3524); caixa('solido', x + 0.52, 0.5, z + 0.2, 0.8, 1, 1.25, 0x3a2b20); for (const y of [0.2, 1.05]) caixa('solido', x - 0.42, y, z, 1.08, 0.1, 1.66, 0x2a1e15); } else if (r < 0.8) { caixa('concreto', x, 0.62, z, 1.9, 1.25, 1.0, 0xc8c4bc, r > 0.65 ? Math.PI / 2 : 0, 4); caixa('solido', x, 1.0, z, r > 0.65 ? 1.04 : 1.94, 0.16, r > 0.65 ? 1.94 : 1.04, 0x9c5a12); } else { caixa('chapa', x, 0.58, z, 1.8, 1.05, 1.3, 0x6f9a74, 0, 4); caixa('solido', x, 1.16, z, 1.86, 0.1, 1.36, 0x1a221c); } }
      if (t === 'v') { const k = [0xc4553c, 0x4f7ea8, 0xb88b3e][Math.floor(acaso(l, Math.floor(c / 2)) * 3)]; caixa('chapa', x, 1.38, z, 2, 2.6, 1.9, k, 0, 4); for (const y of [0.1, 2.64]) caixa('solido', x, y, z, 2.02, 0.14, 1.98, 0x1b1b1f); }
    }
    // Fios cruzando a rua
    const fios = []; for (let i = 0; i < 46; i++) { const c = 2 + Math.floor(acaso(i, 31) * 34), linha = [2, 13, 24][i % 3], y = 5 + acaso(i, 33) * 2.2, x0 = c * T, z0 = linha * T, x1 = x0 + (acaso(i, 34) - 0.5) * 7, z1 = z0 + (linha === 24 ? 8 : 6); let a = null; for (let k = 0; k <= 10; k++) { const u = k / 10, p = [mist(x0, x1, u), y - Math.sin(u * Math.PI) * 0.7, mist(z0, z1, u)]; if (a) fios.push(...a, ...p); a = p; } }
    const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(fios, 3)); s.add(new THREE.LineSegments(gf, new THREE.LineBasicMaterial({ color: 0x050508 })));
    // Saída: portão de ferro no muro leste
    const sx = SAIDA.x + T / 2; caixa('solido', sx - 0.05, 2, SAIDA.z, 0.3, 4, 5.4, 0x18181c); this.portao = new THREE.Group(); for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.5, 0.12), new THREE.MeshStandardMaterial({ color: 0x6a6f78, metalness: 0.8, roughness: 0.4 })); b.position.set(sx - 0.26, 1.75, SAIDA.z - 2.2 + i * 0.4); this.portao.add(b); } s.add(this.portao);
    for (const [n, l] of Object.entries(geos)) { const o = new THREE.Mesh(mergeGeometries(l), mats[n]); o.castShadow = o.receiveShadow = !['brilho', 'janela'].includes(n); o.matrixAutoUpdate = false; s.add(o); }
    this.placaSaida = this.neon('BLOQUEADO', '#ff3b30', sx - 0.32, 4.4, SAIDA.z, -Math.PI / 2, 3.4);
    // Chão molhado
    const asf = tela(1024, 1024, (x, l, a) => { x.fillStyle = '#26262b'; x.fillRect(0, 0, l, a); for (let i = 0; i < 16000; i++) { const v = 20 + acaso(i, 41) * 50; x.fillStyle = `rgba(${v},${v},${v + 5},.5)`; x.fillRect(acaso(i, 42) * l, acaso(i, 43) * a, 2, 2); } sujeira(x, l, a, 60, 0.3); x.strokeStyle = '#111115'; x.lineWidth = 2; for (let i = 0; i < 16; i++) { x.beginPath(); let px = acaso(i, 44) * l, py = acaso(i, 45) * a; x.moveTo(px, py); for (let k = 0; k < 9; k++) x.lineTo(px += (acaso(i, k, 46) - 0.5) * 90, py += (acaso(i, k, 47) - 0.5) * 90); x.stroke(); } });
    const agua = tela(512, 512, (x, l, a) => { x.fillStyle = '#c4c4c4'; x.fillRect(0, 0, l, a); for (let i = 0; i < 46; i++) { const px = acaso(i, 51) * l, py = acaso(i, 52) * a, r = 14 + acaso(i, 53) * 60; for (const [ox, oy] of [[0, 0], [l, 0], [-l, 0], [0, a], [0, -a]]) { const g = x.createRadialGradient(px + ox, py + oy, r * 0.5, px + ox, py + oy, r); g.addColorStop(0, '#141414'); g.addColorStop(1, 'rgba(60,60,60,0)'); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } } });
    const ta = textura(asf), tw = textura(agua, false); ta.repeat.set(LARG * T / 9, ALT * T / 9); tw.repeat.set(LARG * T / 17, ALT * T / 17);
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(LARG * T, ALT * T).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ta, roughnessMap: tw, roughness: 0.95, metalness: 0.15, envMapIntensity: 1.6 })); chao.position.set(LARG * T / 2, 0, ALT * T / 2); chao.receiveShadow = true; s.add(chao);
  }
  neon(texto, cor, x, y, z, giro, larg = 0) {
    const c = tela(512, 128, (g, l, a) => { g.fillStyle = '#0b0709'; g.fillRect(0, 0, l, a); g.strokeStyle = cor; g.lineWidth = 5; g.strokeRect(8, 8, l - 16, a - 16); let tam = 88; do g.font = `700 ${tam -= 4}px "Barlow Condensed", sans-serif`; while (g.measureText(texto).width > l - 56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = cor; g.shadowBlur = 24; g.fillStyle = cor; for (let i = 0; i < 2; i++) g.fillText(texto, l / 2, a / 2 + 4); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(texto, l / 2, a / 2 + 4); });
    const w = larg || 1.9, m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: textura(c, true, false) })); m.position.set(x, y, z); m.rotation.y = giro; this.cena.add(m); const n = { m, cor: new THREE.Color(cor), x: x + Math.sin(giro) * 0.8, y: y - 0.2, z: z + Math.cos(giro) * 0.8, forca: 5, pisca: acaso(x, z) > 0.7 }; this.neons.push(n); return n;
  }
  brilho(cor, tam) { this.halo ??= textura(tela(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), true, false); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(tam); return s; }
  aparelhos() {
    const s = this.cena, ferro = new THREE.MeshStandardMaterial({ color: 0x33353b, metalness: 0.7, roughness: 0.45 }), M = (g, m = ferro) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
    this.brilhando = {};
    // Encosta o aparelho na parede ou no canto mais próximo.
    const parede = (p, r = 0.75) => { const c = Math.floor(p.x / T), l = Math.floor(p.z / T); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (celula(c + a, l + b) === '#') return [p.x + a * r, p.z + b * r, Math.atan2(-a, -b)]; return [p.x, p.z, 0]; };
    for (const p of POSTES) { const g = new THREE.Group(), [x, z, dir] = parede(p), h = p.y + 0.3; const haste = M(new THREE.CylinderGeometry(0.06, 0.09, h, 8)); haste.position.y = h / 2; const braco = M(new THREE.BoxGeometry(0.07, 0.07, 1.1)); braco.position.set(0, h, 0.5); const cab = M(new THREE.BoxGeometry(0.34, 0.12, 0.6)); cab.position.set(0, h - 0.04, 1); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.5), new THREE.MeshBasicMaterial({ color: 0xffc890 })); lamp.position.set(0, h - 0.11, 1); const halo = this.brilho(0xff9a50, 2.4); halo.position.copy(lamp.position); halo.material.opacity = 0.7;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, h, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9a50, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cone.position.set(0, h / 2 - 0.1, 1); g.add(haste, braco, cab, lamp, halo, cone); g.position.set(x, 0, z); g.rotation.y = dir; s.add(g); this.brilhando[p.id] = { lamp, halo, cone, luz: { x: x + Math.sin(dir), y: h - 0.4, z: z + Math.cos(dir), cor: new THREE.Color(0xffa560), forca: 26 } }; }
    for (const p of CAIXAS_SOM) { const g = new THREE.Group(), [x, z, dir] = parede(p, 0.8), h = M(new THREE.CylinderGeometry(0.34, 0.1, 0.5, 14, 1, true)); h.material = ferro.clone(); h.material.side = THREE.DoubleSide; h.rotation.x = Math.PI / 2 + 0.25; const aro = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 20), new THREE.MeshBasicMaterial({ color: 0x35d0ff })); aro.position.set(0, -0.06, 0.25); aro.rotation.x = 0.25; const poste = M(new THREE.CylinderGeometry(0.05, 0.07, p.y, 7)); poste.position.set(0, -p.y / 2, -0.15); g.add(h, aro, poste); g.position.set(x, p.y, z); g.rotation.y = dir; s.add(g); this.brilhando[p.id] = { aro }; }
    this.cams = CAMERAS.map(p => { const [x, z] = parede(p, 0.7), b = M(new THREE.CylinderGeometry(0.05, 0.08, p.y, 7)); b.position.set(x, p.y / 2, z); const g = new THREE.Group(), corpo = M(new THREE.BoxGeometry(0.26, 0.24, 0.62)), olho = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: VERMELHO })), halo = this.brilho(VERMELHO, 0.9); olho.position.z = halo.position.z = 0.33; g.add(corpo, olho, halo); g.position.set(x, p.y, z); g.rotation.order = 'YXZ'; g.rotation.x = 0.35; s.add(b, g); return { g, olho, halo, leque: this.leque(K.camera.abertura, 14) }; });
    this.terms = TERMINAIS.map(p => { const g = new THREE.Group(), base = M(new THREE.BoxGeometry(0.8, 1.05, 0.5)); base.position.y = 0.52; const tl = tela(256, 160, () => {}), t = textura(tl, true, false), tt = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ map: t })); tt.position.set(0, 1.28, 0.12); tt.rotation.x = -0.35; const cx = M(new THREE.BoxGeometry(0.82, 0.55, 0.1)); cx.position.set(0, 1.27, 0.05); cx.rotation.x = -0.35;
      const torre = M(new THREE.CylinderGeometry(0.05, 0.12, 15, 8)); torre.position.set(0, 7.5, -0.5); g.add(base, cx, tt, torre); for (let i = 0; i < 7; i++) { const b = M(new THREE.BoxGeometry(1.5 - i * 0.18, 0.05, 0.05)); b.position.set(0, 5 + i * 1.5, -0.5); b.rotation.y = i * 0.8; g.add(b); } const farol = this.brilho(VERMELHO, 5); farol.position.set(0, 15.2, -0.5); farol.material.fog = false; g.add(farol); g.position.set(p.x, 0, p.z - 0.3); s.add(g); return { tl, t, farol, luz: { x: p.x, y: 1.6, z: p.z + 0.5, cor: new THREE.Color(VERMELHO), forca: 5 }, pintado: null }; });
    this.pilhas = PILHAS.map(p => { const g = new THREE.Group(), b = M(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 14)), f = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 14), new THREE.MeshBasicMaterial({ color: 0x4dffa0 })), h = this.brilho(0x4dffa0, 1.6); g.add(b, f, h); g.position.set(p.x, 0.7, p.z); s.add(g); return g; });
  }
  horizonte() {
    const g = [], poe = (x, h, z, r, ponta) => { const c = new THREE.CylinderGeometry(r * 0.8, r, h, 8); c.translate(x, h / 2, z); g.push(c); if (ponta) { const p = new THREE.ConeGeometry(r * 1.05, ponta, 8); p.translate(x, h + ponta / 2, z); g.push(p); } };
    poe(0, 46, 0, 9, 26); for (const [x, h, z] of [[-13, 34, 3], [13, 34, 3], [-22, 25, 6], [22, 25, 6], [-7, 40, 8], [7, 40, 8], [-30, 17, 4], [30, 17, 4]]) poe(x, h, z, 4, 13); poe(0, 16, 0, 34, 0);
    const torre = new THREE.Mesh(mergeGeometries(g), new THREE.MeshBasicMaterial({ color: 0x1c060a, fog: false })); torre.position.set(LARG * T / 2, 0, -78); this.cena.add(torre); const h = this.brilho(0xff1c18, 120); h.position.set(LARG * T / 2, 42, -95); h.material.fog = false; h.material.opacity = 0.55; this.cena.add(h); const o = this.brilho(0xff3020, 16); o.position.set(LARG * T / 2, 44, -66); o.material.fog = false; this.cena.add(o);
    const jan = []; for (let i = 0; i < 170; i++) jan.push(LARG * T / 2 + (acaso(i, 61) - 0.5) * 60, 5 + acaso(i, 62) ** 2 * 40, -60 - acaso(i, 63) * 4); const gj = new THREE.BufferGeometry(); gj.setAttribute('position', new THREE.Float32BufferAttribute(jan.filter((_, i, a) => { const k = Math.floor(i / 3) * 3; return Math.abs(a[k] - LARG * T / 2) < 34 - a[k + 1] * 0.6; }), 3)); this.cena.add(new THREE.Points(gj, new THREE.PointsMaterial({ color: 0xff3a28, size: 0.7, fog: false })));
  }
  chuva() {
    const n = this.leve ? 500 : 1500, p = new Float32Array(n * 6), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = acaso(i, 71) * 30, y = acaso(i, 72) * 14, z = acaso(i, 73) * 30; p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('fim', new THREE.BufferAttribute(k, 1)); this.gotas = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: new THREE.Vector3() } }, vertexShader: 'attribute float fim; uniform float t; uniform vec3 o; varying float a; void main() { vec3 p = position; p.y -= t * 17.; p.xz += vec2(t * 1.3, 0.); vec3 c = vec3(15., 7., 15.); p = mod(p - o + c, vec3(30., 14., 30.)) - c + o; p.y += fim * .42; p.x -= fim * .03; a = (1. - fim * .8) * smoothstep(15., 5., distance(p.xz, o.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float a; void main() { gl_FragColor = vec4(.62, .68, .82, a * .26); }' })); this.gotas.frustumCulled = false; this.cena.add(this.gotas);
  }
  // Leque no chão que mostra até onde o robô ou a câmera enxerga.
  leque(abertura, alcance) {
    const n = this.leve ? 18 : 30, g = new THREE.BufferGeometry(), p = new Float32Array((n + 1) * 2 * 3), c = new Float32Array((n + 1) * 2 * 3), i = []; for (let k = 0; k < n; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = 2; this.cena.add(m); return { m, n, abertura, alcance };
  }
  pintarLeque(L, x, z, dir, cor, forca) {
    const p = L.m.geometry.attributes.position, c = L.m.geometry.attributes.color;
    for (let k = 0; k <= L.n; k++) { const a = dir + (k / L.n * 2 - 1) * L.abertura, s = Math.sin(a), o = Math.cos(a); let d = 0.6; while (d < L.alcance && alturaEm(x + s * d, z + o * d) < 2) d += 0.3; const f0 = forca * 0.5, f1 = forca * 0.5 * Math.max(0, 1 - d / L.alcance) ** 1.2; p.setXYZ(k * 2, x + s * 0.5, 0.05, z + o * 0.5); p.setXYZ(k * 2 + 1, x + s * d, 0.05, z + o * d); c.setXYZ(k * 2, cor.r * f0, cor.g * f0, cor.b * f0); c.setXYZ(k * 2 + 1, cor.r * f1, cor.g * f1, cor.b * f1); }
    p.needsUpdate = c.needsUpdate = true;
  }
  montarRobos(cena, animacoes, n) {
    this.robos = Array.from({ length: n }, () => {
      const g = new THREE.Group(), o = clone(cena), ossos = {}, brilho = { value: 1 }, corOlho = { value: new THREE.Color(1, 0.05, 0.03) }; g.add(o); o.scale.multiplyScalar(ESCALA); let cabeca, peito;
      g.updateMatrixWorld(true);
      // Direções medidas na pose de braços abertos (de frente para +z, palmas para baixo), guardadas no eixo de cada osso.
      const local = (b, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert());
      o.traverse(q => { if (q.isBone) { const n = q.name.replace(/^mixamorig:?/, ''); if (/^(Head|(Left|Right)(Arm|ForeArm|Hand))$/.test(n)) { const l = n.startsWith('Left') ? 1 : -1; ossos[n] = { b: q, eixo: n === 'Head' ? local(q, 0, 0, 1) : local(q, l, 0, 0), palma: local(q, 0, -1, 0), pontos: n === 'Head' ? [-1, 1].map(s => local(q, s * 0.019, 0.038, 0.062).multiplyScalar(ESCALA)) : [local(q, l * 0.05, -0.035, 0).multiplyScalar(ESCALA)] }; } } if (q.isBone && /Head$/.test(q.name)) cabeca = q; if (q.isBone && /Spine2$/.test(q.name)) peito = q; if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; const m = q.material = q.material.clone(); m.envMapIntensity = 2.2; m.color.setRGB(1.35, 1.5, 1.7);
        // As partes vermelhas da pintura (olhos, peito, visores) acendem de verdade.
        m.onBeforeCompile = s => { s.uniforms.aceso = brilho; s.uniforms.corOlho = corOlho; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float aceso; uniform vec3 corOlho;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat verm = diffuseColor.r - 1.7 * max(diffuseColor.g, diffuseColor.b); totalEmissiveRadiance += corOlho * smoothstep(.12, .3, verm) * aceso * 5.;'); }; m.customProgramCacheKey = () => 'insano'; });
      const mixer = new THREE.AnimationMixer(o), acoes = Object.fromEntries(animacoes.map(a => [a.name, mixer.clipAction(a)])); for (const a of ['cair', 'levantar', 'grito']) { acoes[a].setLoop(THREE.LoopOnce); acoes[a].clampWhenFinished = true; }
      this.cena.add(g); const halo = this.brilho(VERMELHO, 0.75); this.cena.add(halo); return { g, mixer, acoes, atual: null, cabeca, peito, halo, brilho, corOlho, ossos, mira: 0, raios: this.criarRaios(), leque: this.leque(K.robo.abertura, K.robo.alcance), pe: 0 };
    });
  }
  // ---- Lasers: dois feixes por robô (um de cada olho ou de cada palma) que se encontram no alvo.
  criarRaios() {
    this.geoRaio ??= new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); // Forte no meio e sumindo na borda, como luz.
    const mat = (c, o, p) => new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { c: { value: new THREE.Color(c) }, o: { value: o }, p: { value: p } }, vertexShader: 'varying vec3 n, v; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); vec3 e = normalize((modelViewMatrix * vec4(0., 0., 1., 0.)).xyz); n = normalize(normalMatrix * normal); v = normalize(-q.xyz); v = normalize(v - e * dot(v, e)); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 c; uniform float o, p; varying vec3 n, v; void main() { gl_FragColor = vec4(c * 1.4, o * pow(max(dot(normalize(n), normalize(v)), 0.), p)); }' });
    const feixes = [0, 1].map(() => { const f = [mat(0xfff2ea, 1, 1), mat(0xff3a1c, 0.8, 2), mat(0xff1408, 0.5, 3)].map(m => { const o = new THREE.Mesh(this.geoRaio, m); o.frustumCulled = o.visible = false; this.cena.add(o); return o; }), h = this.brilho(0xff5a30, 1); h.material.fog = false; h.visible = false; this.cena.add(h); return { f, h }; });
    const fim = this.brilho(0xff6a3a, 3); fim.material.fog = false; fim.visible = false; this.cena.add(fim); return { feixes, fim };
  }
  // Gira o osso no mundo até o eixo dele apontar para a direção pedida.
  apontar(o, dir, k, eixo = o.eixo) { const b = o.b, m = b.getWorldQuaternion(new THREE.Quaternion()), a = eixo.clone().applyQuaternion(m), q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a.normalize(), dir), k).multiply(m); b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); b.updateMatrixWorld(true); }
  mirar(q, r, dt, tempo, calmo) {
    const a = r.ataque, R = q.raios, H = q.ossos, mudar = (v, alvo, vel) => mist(v, alvo, Math.min(1, dt * vel)); q.mira = mudar(q.mira, a?.tipo === 'maos' ? 1 : 0, 7); q.olha = mudar(q.olha || 0, a ? 1 : 0, 8); if (a) q.alvo = new THREE.Vector3(a.x, a.y, a.z);
    for (const f of R.feixes) { f.h.visible = false; for (const m of f.f) m.visible = false; } R.fim.visible = false; if (!q.alvo || (q.olha < 0.01 && q.mira < 0.01)) return; q.g.updateMatrixWorld(true);
    const ate = o => q.alvo.clone().sub(o.b.getWorldPosition(new THREE.Vector3())).normalize(); this.apontar(H.Head, ate(H.Head), q.olha);
    if (q.mira > 0.01) for (const l of ['Left', 'Right']) { const d = ate(H[l + 'Arm']); this.apontar(H[l + 'Arm'], d, q.mira); this.apontar(H[l + 'ForeArm'], ate(H[l + 'ForeArm']), q.mira); this.apontar(H[l + 'Hand'], new THREE.Vector3(-d.x * 0.25, 1, -d.z * 0.25).normalize(), q.mira); this.apontar(H[l + 'Hand'], d, q.mira, H[l + 'Hand'].palma); }
    if (!a) return; const maos = a.tipo === 'maos', K_ = K.laser[a.tipo], fogo = a.fase === 'fogo', c = fogo ? 1 : Math.min(1, a.t / K_.carga), treme = calmo ? 1 : 0.85 + 0.15 * Math.sin(tempo * 90), fecha = fogo ? Math.min(1, a.t / 0.05, Math.max(0, (K_.fogo - a.t) / 0.12)) : 0, larg = (maos ? 0.075 : 0.026) * treme * fecha;
    R.feixes.forEach((f, i) => {
      const o = maos ? H[i ? 'Right' + 'Hand' : 'LeftHand'] : H.Head, p = o.b.localToWorld((maos ? o.pontos[0] : o.pontos[i]).clone().divideScalar(ESCALA * this.escalaOsso(o.b))); f.h.visible = true; f.h.position.copy(p); f.h.scale.setScalar((maos ? 0.3 + 1.3 * c * c : 0.15 + 0.5 * c) * treme * (fogo ? 1.5 : 1)); f.h.material.opacity = 0.35 + 0.65 * c;
      if (i === 0) { this.luzLaser.position.copy(p); this.luzLaser.intensity = Math.max(this.luzLaser.intensity, c * (maos ? 14 : 6)); }
      if (fogo && a.fim) { const alvo = new THREE.Vector3(a.fim.x, a.fim.y, a.fim.z), d = alvo.distanceTo(p); f.f.forEach((m, k) => { m.visible = true; m.position.copy(p); m.lookAt(alvo); const w = larg * [1, 2.6, 6][k]; m.scale.set(w, w, d); }); }
    });
    if (fogo && a.fim) { R.fim.visible = true; R.fim.position.set(a.fim.x, a.fim.y, a.fim.z); R.fim.scale.setScalar((maos ? 5 : 2) * fecha * treme); this.luzLaser.position.set(a.fim.x, a.fim.y + 0.3, a.fim.z); this.luzLaser.intensity = (maos ? 45 : 18) * fecha; this.faiscar(a.fim, maos ? 5 : 2); }
  }
  escalaOsso(b) { return b.getWorldScale(new THREE.Vector3()).x / ESCALA; }
  faiscar(p, n) {
    if (!this.fagulhas) { const m = 120, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3).fill(-99), 3)); this.fagulhas = { m, i: 0, v: new Float32Array(m * 3), o: new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffa050, size: 0.07, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })) }; this.fagulhas.o.frustumCulled = false; this.cena.add(this.fagulhas.o); }
    const F = this.fagulhas, a = F.o.geometry.attributes.position; for (; n--; F.i = (F.i + 1) % F.m) { a.setXYZ(F.i, p.x, p.y, p.z); F.v.set([(Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7], F.i * 3); }
  }
  tocar(q, nome, vel) { const a = q.acoes[nome]; a.timeScale = vel; if (q.atual === a) return; a.reset().fadeIn(0.22).play(); q.atual?.fadeOut(0.22); q.atual = a; }

  // aoPisar(robo): a cada pé no chão, para o som e o tremor.
  desenhar(j, dt, tempo, { calmo = false, menu = false, aoPisar } = {}) {
    const p = j.jogador, C = this.olho, cores = this.cores ??= { calmo: new THREE.Color(1, 0.12, 0.08), duvida: new THREE.Color(1, 0.6, 0.05), caca: new THREE.Color(1, 0.02, 0.02) };
    this.altura = mist(this.altura, p.agachado ? K.jogador.olhoBaixo : K.jogador.olho, Math.min(1, dt * 9)); this.tremor = Math.max(0, (this.tremor || 0) - dt * 2.2);
    if (menu) { const a = Math.sin(tempo * 0.05) * 0.3; C.position.set(31, 2.1, 51.6); C.rotation.set(0.1, 0.35 + a, 0); }
    else { this.balanco += p.vel * dt * 3.6; const b = calmo ? 0 : Math.min(1, p.vel / 3); C.position.set(p.x, this.altura + Math.sin(this.balanco) * 0.026 * b, p.z); C.rotation.set(p.pitch + (calmo ? 0 : Math.sin(tempo * 47) * this.tremor * 0.012), p.yaw, 0); }
    const foco = C.position; this.luzLaser.intensity = 0;
    this.robos.forEach((q, i) => {
      const r = j.robos[i], g = q.g, d = Math.hypot(r.x - foco.x, r.z - foco.z); g.position.set(r.x, 0, r.z); g.rotation.y = r.dir; g.visible = d < 75; const off = r.estado === 'desligado', caca = r.estado === 'perseguir' || r.estado === 'grito', cor = caca ? cores.caca : r.estado === 'suspeita' ? cores.duvida : cores.calmo;
      this.tocar(q, r.anim, r.anim === 'andar' ? Math.max(0.3, r.vel / ANDA) : r.anim === 'correr' ? Math.max(0.4, r.vel / CORRE) : r.anim === 'grito' ? 2.4 : r.anim === 'soco' ? 1.4 : 1); q.mixer.update(dt);
      this.mirar(q, r, dt, tempo, calmo); q.brilho.value = off ? 0 : r.ataque?.tipo === 'olhos' ? 3 : caca ? 1.6 + (calmo ? 0 : Math.sin(tempo * 18) * 0.5) : 0.9; q.corOlho.value.copy(cor); q.cor = cor; q.off = off; q.d = d;
      q.halo.visible = !off && !j.pego && d < 60; if (q.halo.visible) { q.cabeca.getWorldPosition(this.v); q.halo.position.set(this.v.x + Math.sin(r.dir) * 0.35, this.v.y + 0.12, this.v.z + Math.cos(r.dir) * 0.35); q.halo.material.color.copy(cor); q.halo.material.opacity = caca ? 0.9 : 0.5; }
      const L = q.leque; L.m.visible = !off && !menu && !r.ataque && d < 48; if (L.m.visible) this.pintarLeque(L, r.x, r.z, r.dir, cor, caca ? 0.4 : r.estado === 'suspeita' ? 0.28 : 0.17);
      if ((r.anim === 'andar' || r.anim === 'correr') && r.vel > 0.2) { const a = q.atual, meio = Math.floor(a.time / a.getClip().duration * 2); if (meio !== q.pe) { q.pe = meio; aoPisar?.(r, d); if (!calmo && d < 12) this.tremor = Math.max(this.tremor, (1 - d / 12) * (r.anim === 'correr' ? 1 : 0.6)); } }
    });
    if (this.fagulhas) { const F = this.fagulhas, a = F.o.geometry.attributes.position; for (let i = 0; i < F.m; i++) { if (a.getY(i) < 0) continue; F.v[i * 3 + 1] -= 11 * dt; a.setXYZ(i, a.getX(i) + F.v[i * 3] * dt, a.getY(i) + F.v[i * 3 + 1] * dt, a.getZ(i) + F.v[i * 3 + 2] * dt); } a.needsUpdate = true; }
    // Pego: a visão vira para o rosto dele.
    if (j.pego && !menu) { const q = this.robos[j.pego.robo], k = Math.min(1, j.pego.t / 0.3); q.cabeca.getWorldPosition(this.v); const dx = this.v.x - C.position.x, dy = this.v.y + 0.1 - C.position.y, dz = this.v.z - C.position.z, yaw = Math.atan2(-dx, -dz); C.rotation.y = p.yaw + Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * k; C.rotation.x = mist(p.pitch, Math.atan2(dy, Math.hypot(dx, dz)), k); if (!calmo && j.pego.t > 0.35) C.rotation.z = Math.min(0.5, (j.pego.t - 0.35) * 1.4); }

    const cand = []; for (const o of j.postes) { const b = this.brilhando[o.id], on = !o.off; b.lamp.material.color.setHex(on ? 0xffd8b0 : 0x101014); b.halo.visible = b.cone.visible = on; if (on) cand.push(b.luz); }
    for (const o of j.sons) this.brilhando[o.id].aro.material.color.setHex(o.off ? (Math.sin(tempo * 25) > 0 ? 0xffffff : 0x35d0ff) : 0x1b88ac);
    this.cams.forEach((c, i) => { const o = j.cameras[i]; c.g.rotation.y = o.dir; const on = !o.off, cor = o.alerta > 0.05 ? cores.duvida : cores.calmo; c.olho.material.color.copy(on ? cor : c.preto ??= new THREE.Color(0x080808)); c.halo.visible = on; c.leque.m.visible = on && !menu && Math.hypot(o.x - foco.x, o.z - foco.z) < 40; if (c.leque.m.visible) this.pintarLeque(c.leque, c.g.position.x, c.g.position.z, o.dir, cor, 0.3 + o.alerta * 0.3); });
    this.terms.forEach((t, i) => { const ok = j.hackeados[i]; if (t.pintado !== ok) { t.pintado = ok; const x = t.tl.getContext('2d'), c = ok ? '#4dffa0' : '#ff4a3a'; x.fillStyle = ok ? '#04140c' : '#160405'; x.fillRect(0, 0, 256, 160); x.fillStyle = c; x.font = '26px "VT323", monospace'; ['> ' + TERMINAIS[i].id.toLowerCase().replace(' ', '_'), ok ? 'acesso: root' : 'acesso: negado', ok ? '[ INVADIDA ]' : '[ E ] invadir'].forEach((s, k) => x.fillText(s, 16, 40 + k * 42)); t.t.needsUpdate = true; t.farol.material.color.set(c); t.luz.cor.set(c); } t.farol.material.opacity = 0.45 + 0.45 * Math.sin(tempo * 2.4 + i); cand.push(t.luz); });
    this.pilhas.forEach((g, i) => { g.visible = j.pilhas[i]; g.rotation.y = tempo; g.position.y = 0.7 + Math.sin(tempo * 2 + i) * 0.06; });
    for (const n of this.neons) { const f = n.pisca && !calmo && Math.sin(tempo * 31 + n.x) * Math.sin(tempo * 7 + n.z) > 0.72 ? 0.25 : 1; n.m.material.color.setScalar(f); cand.push(n); }
    if (this.aberto !== j.todos) { this.aberto = j.todos; const n = this.placaSaida; this.cena.remove(n.m); this.neons.splice(this.neons.indexOf(n), 1); this.placaSaida = this.neon(j.todos ? 'SAÍDA LIVRE' : 'BLOQUEADO', j.todos ? '#4dffa0' : '#ff3b30', n.m.position.x, n.m.position.y, n.m.position.z, n.m.rotation.y, 3.4); }
    this.portao.position.y = mist(this.portao.position.y, j.todos ? 3.3 : 0, Math.min(1, dt * 0.8));

    // Luzes de verdade só para o que está perto, entrando e saindo aos poucos.
    for (const c of cand) c.dist = Math.hypot(c.x - foco.x, c.z - foco.z); cand.sort((a, b) => a.dist - b.dist); const corte = Math.min(34, cand[this.luzes.length]?.dist ?? 34);
    this.luzes.forEach((l, i) => { const c = cand[i]; if (!c) { l.intensity = 0; return; } l.position.set(c.x, c.y, c.z); l.color.copy(c.cor); l.intensity = c.forca * lim((corte - c.dist) / 4, 0, 1); });
    const pr = this.robos.filter(q => !q.off).sort((a, b) => a.d - b.d); this.luzRobo.forEach((l, i) => { const q = pr[i]; if (!q) { l.intensity = 0; return; } l.position.set(q.g.position.x + Math.sin(q.g.rotation.y) * 1.1, 2, q.g.position.z + Math.cos(q.g.rotation.y) * 1.1); l.color.copy(q.cor); l.intensity = 5 * q.brilho.value; });
    this.minha.position.copy(foco); const passo = 52 / 2048 * 8, lx = Math.round(foco.x / passo) * passo, lz = Math.round(foco.z / passo) * passo; this.lua.target.position.set(lx, 0, lz); this.lua.position.set(lx + 14, 40, lz + 18);
    this.gotas.material.uniforms.t.value = tempo % 600; this.gotas.material.uniforms.o.value.copy(foco); this.render.render(this.cena, C);
  }
  // Onde um ponto do mundo aparece na tela, em pixels.
  projetar(x, y, z) { this.v.set(x, y, z).project(this.olho); return this.v.z > 1 ? null : [(this.v.x + 1) / 2 * innerWidth, (1 - this.v.y) / 2 * innerHeight]; }
}
