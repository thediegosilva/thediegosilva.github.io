// Música dos menus: a da tela inicial e a do mapa dos mundos. Arquivos e pontos de loop vêm de ferramentas/preparar-musicas.py.
// O navegador só libera som depois de um toque ou tecla; `presa()` diz se ainda está esperando por isso.
const FAIXAS = { abertura: { volta: [.3, 63.0926] }, mundos: { volta: [53.6014, 130.4014] } }, NIVEL = .75;
const Som = window.AudioContext || window.webkitAudioContext, baixadas = {}, falhou = {};
let x = null, geral = null, atual = null, quer = null, volume = .8, soltou = -1e9;
const baixar = n => baixadas[n] ||= fetch(new URL(`musicas/${n}.mp3?v=105`, import.meta.url)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => x.decodeAudioData(b)).catch(() => { delete baixadas[n]; falhou[n] = true; return null; });
function abrir() {
  if (x || !Som) return !!x; x = new Som(); geral = x.createGain(); geral.gain.value = volume * NIVEL; geral.connect(x.destination);
  if (x.state !== 'running') x.addEventListener('statechange', () => { if (x.state === 'running') soltou = performance.now(); }, { once: true });
  document.addEventListener('visibilitychange', () => { document.hidden ? x.suspend() : x.resume().catch(() => {}); });
  const soltar = () => { if (x.state !== 'running' && !document.hidden) x.resume().catch(() => {}); }; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, soltar, true); return true;
}
export function parar(seg = .8) { quer = null; if (!atual) return; const { s, g } = atual, t = x.currentTime; atual = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, seg / 4); s.stop(t + seg * 1.5); }
export async function tocar(nome, entra = .05) {
  if (quer === nome || !abrir()) return; parar(); quer = nome; const b = await baixar(nome); if (!b || quer !== nome) return;
  const s = x.createBufferSource(), g = x.createGain(), t = x.currentTime; s.buffer = b; s.loop = true; [s.loopStart, s.loopEnd] = FAIXAS[nome].volta;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + entra); s.connect(g).connect(geral); s.start(); atual = { s, g };
  if (nome === 'mundos') delete baixadas.abertura; // libera a memória da outra
}
export function mudarVolume(v) { volume = v; if (geral) geral.gain.setTargetAtTime(v * NIVEL, x.currentTime, .02); }
// Conta como presa também se acabou de ser solta: o som é liberado no mesmo toque, um instante antes do clique.
export const presa = () => !!x && (x.state !== 'running' || performance.now() - soltou < 500) && volume > 0 && !falhou[quer];
