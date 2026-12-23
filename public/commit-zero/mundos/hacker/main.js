import { Periferia, K } from './logica.js?v=105';
import { CenaHacker } from './cena.js?v=105';
import { MAPA, LARG, ALT, T, TERMINAIS, SAIDA, PILHAS } from './planta.js?v=105';
import { FALAS, sortear } from './falas.js?v=105';
import { Audio3D } from '../linux/audio.js?v=105';
import { criarMenus } from '../menu/menu.js?v=105';
import { criarAlavanca } from '../menu/alavanca.js?v=105';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), toque = matchMedia('(pointer: coarse)').matches || Q.has('toque'); document.body.classList.toggle('toque', toque);
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } }, guardar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* modo privado */ } };
const SALVO = 'gdr.hacker.periferia.partida', som = new Audio3D();
const menus = criarMenus({
  aoMostrar: id => som.fimDeJogo(id === 'morte'),
  toque, ajustes: ['sens', 'inverte', 'brilho', 'tela', 'volume', 'calmo'], continuar: () => continuar(),
  aoMudar(id, v) { if (id !== 'volume') return; if (som.ctx) { som.mestre.gain.cancelScheduledValues(0); if (saidaVoz) saidaVoz.gain.value = v; } som.setVolume(v); },
  pausa: { selo: 'PERIFERIA', itens: [
    { nome: 'Continuar', desc: 'Fecha o menu e volta ao jogo.', acao: () => continuar() },
    { nome: 'Reiniciar', desc: 'Recomeça da última antena invadida.', pergunta: ['Reiniciar da última antena?', 'O que você fez depois dela será perdido.'], acao: () => { fecharDeck(); jogo.recomecar(); entrar(); } },
    { nome: 'Como jogar', desc: 'Controles, invasão à distância e como escapar dos robôs.', acao: () => menus.abrir('como') },
    { nome: 'Opções', desc: 'Controles, vídeo, áudio e acessibilidade.', acao: () => menus.abrir('opcoes') },
    { nome: 'Sair para o mapa', desc: 'As antenas invadidas ficam salvas.', pergunta: ['Sair para o mapa?', 'As antenas invadidas ficam salvas. Você volta da última.'], acao: () => { salvar(); location.href = '../../#hacker'; } },
  ] },
}), opcoes = menus.valores, { mostrar } = menus;
if (toque) $('deckSair').textContent = 'Largar';
let salvo = null; try { salvo = JSON.parse(ler(SALVO)); } catch { /* partida ilegível: começa do zero */ }
let jogo = new Periferia(Math.random, salvo), cena, modo = 'menu', pronta = false, fimAviso = 0, tCoracao = 0, alvo = null;
const comecou = () => jogo.tempo > 0 || jogo.hackeados.some(Boolean), rotulo = () => { $('jogar').textContent = comecou() ? 'Continuar' : 'Invadir a Periferia'; $('novo').hidden = !comecou(); };
try { cena = new CenaHacker($('jogo'), { leve: toque }); } catch (e) { console.error(e); $('semWebgl').hidden = false; $('jogar').hidden = true; }
if (cena) Promise.race([document.fonts?.load('700 84px "Barlow Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => cena.carregar(f => { $('jogar').textContent = `Carregando ${Math.min(99, Math.round(f * 100))}%`; })).then(() => { pronta = true; $('jogar').disabled = false; rotulo(); if (!document.querySelector('.camada:not([hidden])')) menus.focar($('jogar')); }).catch(e => { console.error(e); $('jogar').textContent = 'Falhou ao carregar. Recarregue a página.'; });
function avisar(t, classe = '', seg = 4) { $('aviso').textContent = t; $('aviso').className = classe; $('aviso').style.opacity = 1; fimAviso = performance.now() + seg * 1000; }
function travar() { if (!toque) { try { $('jogo').requestPointerLock()?.catch?.(() => {}); } catch { /* segue sem travar */ } } }

let chuva = null; const vozes = FALAS.map(f => [f.id, fetch(new URL(`falas/${f.id}.mp3?v=105`, import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]); // baixa já no menu, para a primeira fala não atrasar
function ligarSom() { som.iniciar(); som.pausar(false); if (!som.ctx || chuva) return; const s = som.fonteRuido(true), f = som.ctx.createBiquadFilter(), g = som.ctx.createGain(); f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = 0.05; s.connect(f).connect(g).connect(som.mestre); s.start(); chuva = s;
  for (const [id, b] of vozes) b.then(b => b && som.ctx.decodeAudioData(b)).then(b => { if (b) som.gravados['fala_' + id] = b; }).catch(() => {}); }
function continuar() { entrar(); if (jogo.invasao) abrirDeck(); else menus.lembrarMouse(avisar); }
function entrar() { modo = 'jogo'; ligarSom(); mostrar(null); travar(); soltar(); }
$('jogar').onclick = () => { const novo = !comecou(); if (novo) jogo.recomecar(); entrar(); if (novo) avisar(toque ? 'Agache e siga o farol vermelho da antena.' : 'Agache com C. Siga o farol vermelho da antena.', '', 7); };
$('novo').onclick = () => menus.perguntar(['Começar do zero?', 'As antenas invadidas serão perdidas.'], recomeco); $('denovo').onclick = () => recomeco();
function recomeco() { guardar(SALVO, null); jogo = new Periferia(); modo = 'menu'; fecharDeck(); entrar(); }
$('renascer').onclick = () => { jogo.recomecar(); entrar(); };
function pausar() { if (modo !== 'jogo' || jogo.pego) return; modo = 'pausa'; som.pausar(true); mostrar('pausa'); $('deck').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); }
const salvar = () => guardar(SALVO, JSON.stringify(jogo.exportar()));
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !toque && !jogo.invasao) pausar(); }); addEventListener('blur', pausar); document.addEventListener('visibilitychange', () => document.hidden && pausar()); addEventListener('pagehide', () => { if (comecou() && !jogo.venceu) salvar(); });

// ---- Controles
const teclas = new Set(), botao = { corre: false, agacha: false }, dedos = new Map(); let agacha = false; const soltar = () => { teclas.clear(); dedos.clear(); };
const girar = (dx, dy) => { if (jogo.pego || jogo.invasao) return; const p = jogo.jogador; p.yaw -= dx; p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - (opcoes.inverte ? -dy : dy))); };
addEventListener('keydown', e => {
  if (modo !== 'jogo' || e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(c)) e.preventDefault(); teclas.add(c); if (e.repeat) return;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (n) jogo.digitar(+n[1] - 1); else if (c === 'KeyE') jogo.usar(); else if (c === 'KeyQ') jogo.invadir(); else if (c === 'KeyC') agacha = !agacha; else if (c === 'Escape') { if (jogo.invasao) jogo.usar(); else pausar(); }
});
addEventListener('keyup', e => teclas.delete(e.code)); document.addEventListener('mousemove', e => { if (modo === 'jogo' && document.pointerLockElement) girar(e.movementX * 0.0021 * opcoes.sens, e.movementY * 0.0021 * opcoes.sens); });
$('jogo').addEventListener('mousedown', e => { if (toque || modo !== 'jogo' || jogo.invasao) return; if (!document.pointerLockElement) travar(); else if (e.button === 0) jogo.invadir(); }); $('jogo').addEventListener('contextmenu', e => e.preventDefault());
const alavanca = toque ? criarAlavanca(55) : null;
$('jogo').addEventListener('pointerdown', e => { if (toque && e.clientX < innerWidth * 0.45) alavanca.mover(e.clientX, e.clientY, e.clientX, e.clientY); if (toque) dedos.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, anda: e.clientX < innerWidth * 0.45 }); });
addEventListener('pointermove', e => { const d = dedos.get(e.pointerId); if (!d || modo !== 'jogo') return; if (!d.anda) girar((e.clientX - d.x) * 0.0055 * opcoes.sens, (e.clientY - d.y) * 0.0055 * opcoes.sens); else alavanca?.mover(d.x0, d.y0, e.clientX, e.clientY); d.x = e.clientX; d.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (dedos.get(e.pointerId)?.anda) alavanca?.soltar(); dedos.delete(e.pointerId); });
$('bPausa').onclick = pausar; $('bUsar').onclick = $('deckSair').onclick = () => { if (modo === 'jogo') jogo.usar(); }; $('bHack').onclick = () => { if (modo === 'jogo') jogo.invadir(); }; $('bAgachar').onclick = () => { agacha = !agacha; if (agacha) { botao.corre = false; $('bCorrer').classList.remove('ativo'); } }; $('bCorrer').onclick = () => { botao.corre = !botao.corre; $('bCorrer').classList.toggle('ativo', botao.corre); };
function entrada() {
  const t = c => +teclas.has(c), e = { frente: Math.max(t('KeyW'), t('ArrowUp')) - Math.max(t('KeyS'), t('ArrowDown')), lado: Math.max(t('KeyD'), t('ArrowRight')) - Math.max(t('KeyA'), t('ArrowLeft')), corre: teclas.has('ShiftLeft') || teclas.has('ShiftRight') || botao.corre };
  for (const d of dedos.values()) if (d.anda) { const x = (d.x - d.x0) / 55, y = (d.y - d.y0) / 55; if (Math.hypot(x, y) > 0.2) { e.lado = Math.max(-1, Math.min(1, x)); e.frente = Math.max(-1, Math.min(1, -y)); } }
  if (e.corre && (e.frente || e.lado)) agacha = false; e.agacha = agacha || teclas.has('ControlLeft'); $('bAgachar').classList.toggle('ativo', agacha); return e;
}

// ---- Deck: os códigos da antena
function pintarDeck() {
  const v = jogo.invasao; if (!v) return; $('deckNome').textContent = `${TERMINAIS[v.i].id}: repita a sequência`; $('ordem').replaceChildren(...v.ordem.map((n, i) => { const b = document.createElement('b'); b.textContent = v.grade[n]; b.className = i < v.feito ? 'feito' : i === v.feito ? 'vez' : ''; return b; }));
  $('grade').replaceChildren(...v.grade.map((c, i) => { const b = document.createElement('button'); b.innerHTML = `<small>${i + 1}</small>${c}`; b.onclick = () => jogo.digitar(i); return b; })); $('deckDica').textContent = 'O mundo não para. Errar faz barulho.';
}
function abrirDeck() { $('deck').hidden = false; document.body.classList.add('no-deck'); pintarDeck(); if (document.pointerLockElement) document.exitPointerLock(); }
function fecharDeck() { $('deck').hidden = true; document.body.classList.remove('no-deck'); }

// ---- O que acontece
const lado = p => { const j = jogo.jogador, d = Math.hypot(p.x - j.x, p.z - j.z) || 1; return ((p.x - j.x) * Math.cos(j.yaw) - (p.z - j.z) * Math.sin(j.yaw)) / d * 0.85; }, dist = p => Math.hypot(p.x - jogo.jogador.x, p.z - jogo.jogador.z), R = e => jogo.robos[e.robo], vol = (p, m = 30) => Math.max(0, 1 - dist(p) / m) ** 1.3;
const servo = (v, p, sobe = true) => { som.batida(sobe ? 140 : 420, 0.5, 0.22 * v, p, 'sawtooth', sobe ? 420 : 90); som.batida(sobe ? 210 : 630, 0.4, 0.12 * v, p, 'square', sobe ? 640 : 130, 0.06); };
// ---- Falas dos robôs: uma de cada vez e sempre até o fim. O que é importante espera a vez; o que já passou da hora é descartado.
let fala = null, ultimaFala = '', fila = null; const FORCA = { desistiu: 0, suspeita: 0, truque: 1, perdeu: 1, religou: 1, flanco: 1, reforco: 2, laser: 2, beco: 2, fuga: 2, cobertura: 2, critico: 2, viu: 3, pego: 4 }, PRAZO = [0, 1200, 1600, 2500, 5000];
function falar(r, quando) {
  const agora = performance.now(), p = FORCA[quando]; if (r.estado === 'desligado' || (quando !== 'pego' && vol(r, 42) < 0.05)) return;
  if (fala && agora < fala.fim) { if (p > 0 && (!fila || p >= fila.p)) fila = { r, quando, p, ate: agora + PRAZO[p] }; return; } if (!p && fala && agora < fala.fim + 1500) return; dizer(r, quando);
}
// A voz tem saída própria, por cima de tudo: enquanto um robô fala, o resto do som abaixa.
let saidaVoz = null;
function alto(ganho, pan) {
  const x = som.ctx; if (!saidaVoz) { saidaVoz = x.createGain(); const l = x.createDynamicsCompressor(); l.threshold.value = -4; l.knee.value = 2; l.ratio.value = 20; l.attack.value = 0.002; l.release.value = 0.12; saidaVoz.connect(l).connect(x.destination); }
  saidaVoz.gain.value = som.volume; const g = x.createGain(), p = x.createStereoPanner(); g.gain.value = ganho; p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(saidaVoz); return g;
}
function dizer(r, quando) {
  const v = quando === 'pego' ? 1 : vol(r, 42), f = sortear(quando, ultimaFala), b = som.gravados?.['fala_' + f.id], tom = [1, 0.96, 0.98, 0.93, 0.95][r.id % 5]; ultimaFala = f.id; let s = null; // cada robô tem um tom, sempre para o grave
  if (b) { s = som.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = tom; s.connect(alto(0.75 + v * 0.5, lado(r) * 0.6)); s.start(); }
  fala = { r, som: s, fim: performance.now() + (b ? b.duration / tom : 1.4 + f.texto.length * 0.045) * 1000 }; $('fala').textContent = f.texto; $('fala').style.opacity = 1;
}
function cuidarFalas() {
  const agora = performance.now(); if (som.ctx) som.mestre.gain.setTargetAtTime(som.volume * (fala?.som && agora < fala.fim - 250 ? 0.38 : 1), som.ctx.currentTime, 0.07); if (fala?.r.estado === 'desligado' && agora < fala.fim) { const s = fala.som; if (s) { const t = som.ctx.currentTime; s.playbackRate.setValueAtTime(s.playbackRate.value, t); s.playbackRate.linearRampToValueAtTime(0.25, t + 0.7); s.stop(t + 0.7); } fala.fim = agora + 700; fala.r = { estado: '' }; } // desligado no meio da frase: a voz morre junto
  if (fila && (!fala || agora >= fala.fim + 60)) { const q = fila; fila = null; if (agora < q.ate && q.r.estado !== 'desligado' && (q.quando === 'pego' || !jogo.pego)) dizer(q.r, q.quando); }
  if (fala && agora > fala.fim + 350) $('fala').style.opacity = 0;
}
const DICAS = ['Agachado e no escuro você demora muito mais a ser visto.', 'Fugindo? Entre num beco e vire a esquina: ele não cabe, mas o laser das mãos alcança em linha reta.', 'Olhos brilhando: corra para o lado. Mãos erguidas: saia de perto de onde ele mirou, o tiro estoura.', 'Desligar o robô enquanto ele carrega o laser cancela o tiro.', 'Os alto-falantes azuis atraem os robôs, mas cada robô só cai uma vez em cada um.', 'Apague o poste antes de atravessar a luz.', 'Desligar um robô custa 2 de bateria e dura só alguns segundos.', 'As caixas só escondem quem está agachado. De perto, ele olha por cima.'];
const reagir = {
  passo: e => { if (!e.agachado) som.passo(e.corre); else som.chiado(500, 0.07, 0.06); },
  suspeita: e => { servo(vol(R(e)), lado(R(e))); falar(R(e), 'suspeita'); if (dist(R(e)) < 22) avisar('Um robô desconfiou de algo.', '', 2.5); },
  alerta: e => { const v = Math.max(0.35, vol(R(e))); for (let i = 0; i < 3; i++) som.batida(720, 0.26, 0.2 * v, lado(R(e)), 'square', 410, i * 0.28); servo(v * 1.4, lado(R(e))); falar(R(e), 'viu'); avisar('ELE TE VIU. Desvie dos lasers e fuja!', 'erro', 3); },
  perdeu: e => { falar(R(e), 'perdeu'); avisar('Ele perdeu você de vista. Continue escondido.', 'ok', 3); }, desistiu: e => { falar(R(e), 'desistiu'); servo(vol(R(e)), lado(R(e)), false); if (dist(R(e)) < 24) avisar('Ele desistiu e voltou para a ronda.', 'ok', 2.5); },
  murro: e => { som.murro(lado(R(e))); som.desaba(0.5 * vol(R(e)), lado(R(e))); if (!opcoes.calmo) cena.tremor = 1; },
  camera: e => { for (let i = 0; i < 4; i++) som.batida(980, 0.16, 0.16, lado(e), 'square', 940, i * 0.22); avisar('Uma câmera te viu e chamou os robôs.', 'erro', 3); },
  invadiu: e => { som.ok(); som.faisca(0.7 * Math.max(0.3, vol(e)), lado(e)); if (e.tipo === 'poste') som.desligar(); if (e.tipo === 'robo') { servo(1, lado(e), false); setTimeout(() => som.desaba(vol(e), lado(e)), 1500); } if (e.tipo === 'som') for (let i = 0; i < 8; i++) som.batida(i % 2 ? 520 : 760, 0.3, 0.3 * Math.max(0.3, vol(e)), lado(e), 'square', 500, i * 0.36); avisar({ poste: 'Poste apagado.', som: 'Alto-falante gritando. Eles vão olhar.', camera: 'Câmera desligada.', robo: 'Robô desligado por alguns segundos!' }[e.tipo], 'ok', 2.5); },
  carrega: e => {
    const r = R(e), m = e.laser === 'maos', c = K.laser[e.laser].carga, v = Math.max(0.25, vol(r)); falar(r, e.situacao);
    som.batida(m ? 90 : 300, c, 0.32 * v, lado(r), 'sawtooth', m ? 900 : 1700); som.batida(m ? 93 : 306, c, 0.2 * v, lado(r), 'square', m ? 940 : 1760);
  },
  laser: e => { const r = R(e), m = e.laser === 'maos', v = Math.max(0.35, vol(r)); som.batida(m ? 1100 : 2300, K.laser[e.laser].fogo, 0.5 * v, lado(r), 'sawtooth', m ? 110 : 480); som.chiado(m ? 900 : 3200, K.laser[e.laser].fogo, 0.8 * v, lado(r)); if (m) som.desaba(0.7 * v, lado(r)); if (!opcoes.calmo) cena.tremor = Math.max(cena.tremor, m ? 0.8 : 0.3); },
  atingido: e => { som.murro(0); som.faisca(0.9, 0); if (!opcoes.calmo) cena.tremor = 1.6; $('dano').style.transition = 'none'; $('dano').style.opacity = opcoes.calmo ? 0.35 : 0.85; requestAnimationFrame(() => requestAnimationFrame(() => { $('dano').style.transition = ''; $('dano').style.opacity = 0; })); },
  reforco: e => falar(R(e), 'reforco'), flanco: e => { falar(R(e), 'flanco'); if (dist(R(e)) < 30) avisar('Ele vai dar a volta no beco. Saia pelo mesmo lado que entrou!', 'erro', 4); }, truque: e => { falar(R(e), 'truque'); if (dist(R(e)) < 30) avisar('Esse robô já conhece o truque do alto-falante.', '', 2.5); },
  religou: e => { falar(R(e), 'religou'); servo(vol(R(e)), lado(R(e))); if (dist(R(e)) < 24) avisar('O robô religou.', 'erro', 2.5); }, semAlvo: () => som.negado(), semCarga: e => { som.negado(); avisar(`Falta bateria: custa ${e.custo}. Procure pilhas verdes.`, 'erro', 3); }, cheio: () => avisar('Bateria cheia.', '', 2),
  terminal: () => { som.clique(true); abrirDeck(); }, certo: () => { som.tecla(); som.batida(640, 0.08, 0.12, 0, 'triangle', 660); pintarDeck(); }, erro: () => { som.negado(); avisar('Código errado. Fez barulho!', 'erro', 2.5); $('deck').classList.add('errou'); setTimeout(() => $('deck').classList.remove('errou'), 350); pintarDeck(); }, largou: () => { fecharDeck(); travar(); },
  hackeado: e => { fecharDeck(); travar(); som.ok(); som.desligar(); salvar(); avisar(e.faltam ? `Antena invadida. Falta${e.faltam > 1 ? 'm' : ''} ${e.faltam}. Progresso salvo.` : 'Três antenas invadidas. O portão norte abriu: corra para lá!', 'ok', 5); },
  pilha: () => { som.ok(); avisar('Mais 2 de bateria.', 'ok', 2); }, trancada: e => { som.negado(); avisar(`Portão bloqueado. Falta${e.faltam > 1 ? 'm' : ''} ${e.faltam} antena${e.faltam > 1 ? 's' : ''}.`, 'erro', 3); },
  pego: e => { fecharDeck(); falar(R(e), 'pego'); $('comoMorreu').textContent = e.laser ? 'O laser te derrubou' : 'O Insano Bot te pegou'; som.murro(0); som.sustoReserva(opcoes.calmo); som.setTensao(0); $('dicaMorte').textContent = DICAS[(jogo.quedas - 1) % DICAS.length]; if (comecou()) salvar(); },
  venceu: () => { modo = 'fim'; som.setTensao(0); som.ok(); guardar('gdr.hacker.periferia.livre', '1'); guardar(SALVO, null); const s = Math.round(jogo.tempo); $('resultado').textContent = `${Math.floor(s / 60)} min ${s % 60} s, com ${jogo.quedas} queda${jogo.quedas === 1 ? '' : 's'}. As antenas agora transmitem para a Resistência.`; mostrar('fim'); if (document.pointerLockElement) document.exitPointerLock(); },
};
function pisou(r, d) { if (modo !== 'jogo') return; const v = Math.max(0, 1 - d / 26) ** 1.6; if (v < 0.01) return; som.passoBicudo(d, lado(r), r.anim === 'correr' ? 1.5 : 1.1); som.chapa(0.5 * v, lado(r), 0.55, 0.2); }

// ---- Tela
const mapa = $('mapa').getContext('2d'), fundo = document.createElement('canvas'), E = 10; fundo.width = 400; fundo.height = 300; { const x = fundo.getContext('2d'); MAPA.forEach((l, y) => [...l].forEach((t, c) => { x.fillStyle = { '#': '#2a1517', '.': '#0b0d12', b: '#12333c', m: '#5a4630', v: '#4a3a3a' }[t]; x.fillRect(c * E, y * E, E, E); })); }
function pintarMapa(tempo) {
  const x = mapa, p = jogo.jogador, k = E / T, bola = (o, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(o.x * k, o.z * k, r, 0, 7); x.fill(); }; x.drawImage(fundo, 0, 0);
  TERMINAIS.forEach((t, i) => { bola(t, jogo.hackeados[i] ? 6 : 8 + Math.sin(tempo * 4) * 2, jogo.hackeados[i] ? '#2f8f5f' : '#ff4a3a'); }); PILHAS.forEach((q, i) => jogo.pilhas[i] && bola(q, 4, '#4dffa0')); bola(SAIDA, 8, jogo.todos ? '#4dffa0' : '#6a4a4a');
  // Robôs só aparecem de perto; depois da primeira antena invadida, sempre.
  const rede = jogo.hackeados.some(Boolean); for (const r of jogo.robos) { if (!rede && dist(r) > 26) continue; x.strokeStyle = x.fillStyle = r.estado === 'desligado' ? '#667' : r.estado === 'perseguir' || r.estado === 'grito' ? '#ff2a22' : r.estado === 'suspeita' ? '#ffb02e' : '#ff8a80'; if (r.estado !== 'desligado') { x.globalAlpha = 0.28; x.beginPath(); x.moveTo(r.x * k, r.z * k); x.arc(r.x * k, r.z * k, 45, Math.PI / 2 - r.dir - 0.7, Math.PI / 2 - r.dir + 0.7); x.fill(); x.globalAlpha = 1; } x.fillRect(r.x * k - 5, r.z * k - 5, 10, 10); }
  x.save(); x.translate(p.x * k, p.z * k); x.rotate(-p.yaw); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(-7, 8); x.fill(); x.restore();
}
const texto = (el, t) => { if (el.textContent !== t) el.textContent = t; }, NOMES = { poste: 'Apagar poste', som: 'Tocar alto-falante', camera: 'Desligar câmera', robo: 'Desligar robô' };
function hud(tempo) {
  const p = jogo.jogador, n = jogo.hackeados.filter(Boolean).length; texto($('objetivo'), jogo.todos ? 'Saia pelo portão norte' : `Invada as antenas: ${n} de 3`); $('folego').style.width = `${p.folego * 100}%`; $('folego').classList.toggle('baixo', p.cansado); $('vida').style.width = `${jogo.vida}%`; $('vida').classList.toggle('baixo', jogo.vida < 35);
  if ($('carga').children.length !== K.hack.max) $('carga').innerHTML = '<b></b>'.repeat(K.hack.max); [...$('carga').children].forEach((b, i) => b.classList.toggle('on', i < jogo.carga));
  const caca = jogo.robos.some(r => r.estado === 'perseguir' || r.estado === 'grito'), x = caca ? 1 : jogo.exposto; $('exposto').style.opacity = x > 0.03 ? 1 : 0; $('exposto').classList.toggle('visto', caca); $('exposto').querySelector('b').style.width = `${x * 100}%`; texto($('exposto').firstElementChild, caca ? 'CAÇADO' : 'Estão te vendo');
  alvo = jogo.invasao || jogo.pego ? null : jogo.alvoHack(); const el = $('alvo'), pos = alvo && cena.projetar(alvo.x, alvo.y, alvo.z); el.hidden = !pos; if (pos) { texto(el.firstElementChild, NOMES[alvo.tipo]); texto(el.lastElementChild, `${toque ? '' : 'Q · '}bateria ${alvo.custo}`); el.classList.toggle('caro', jogo.carga < alvo.custo); el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - 190, pos[0] + 18)))}px, ${Math.round(Math.max(70, Math.min(innerHeight - 70, pos[1] - 22)))}px)`; }
  const u = jogo.alvoUso(), t = u ? (toque ? '' : 'E · ') + { terminal: 'Invadir antena', pilha: 'Pegar pilha', saida: jogo.todos ? 'Sair' : 'Portão bloqueado' }[u.tipo] : ''; texto($('dica'), t); pintarMapa(tempo); if (performance.now() > fimAviso) $('aviso').style.opacity = 0; cuidarFalas();
}
function tensao(dt) { const c = jogo.robos.filter(r => r.estado !== 'desligado'), caca = c.some(r => r.estado === 'perseguir' || r.estado === 'grito'), perto = Math.max(0, 1 - Math.min(99, ...c.map(dist)) / 16), m = caca ? 1 : Math.max(jogo.exposto * 0.7, perto * 0.35); som.setTensao(m * 0.7); $('medo').style.opacity = caca ? 0.55 : jogo.exposto * 0.4; if (m > 0.5 && (tCoracao -= dt) <= 0) { tCoracao = caca ? 0.6 : 0.95; som.coracao(0.5); } }
let antes = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro); const real = (agora - antes) / 1000, dt = Math.min(0.05, real); antes = agora; if (!pronta) return; const rodando = modo === 'jogo';
  if (rodando) { jogo.atualizar(dt, entrada()); tensao(dt); if (real < 0.5) cena.ajustarQualidade(real); } else if (modo === 'menu' && !comecou()) { const t = jogo.tempo; jogo.jogador.x = -99; jogo.atualizar(dt); jogo.tempo = t; }
  for (const e of jogo.eventos.splice(0)) if (modo !== 'menu') reagir[e.tipo]?.(e);
  if (jogo.pego && modo === 'jogo' && jogo.pego.t > 1.25) { modo = 'morte'; mostrar('morte'); if (document.pointerLockElement) document.exitPointerLock(); }
  cena.desenhar(jogo, modo === 'pausa' ? 0 : dt, agora / 1000, { calmo: opcoes.calmo, menu: modo === 'menu', aoPisar: pisou }); if (rodando && modo === 'jogo') hud(agora / 1000);
}
if (cena) requestAnimationFrame(quadro);
if (Q.has('debug')) window.__h = { som, get jogo() { return jogo; }, get cena() { return cena; }, get modo() { return modo; }, get pronta() { return pronta; }, get alvo() { return alvo; }, get fala() { return fala; } };
