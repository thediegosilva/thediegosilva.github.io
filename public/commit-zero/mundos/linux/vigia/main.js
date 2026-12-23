import { Vigia, SEG_HORA, NOITES, NOMES } from './logica.js?v=102';
import { CenaVigia } from './cena.js?v=102';
import { SALAS, sala } from './planta.js?v=102';
import { desenharMapa, atualizarMapa } from './mapa.js?v=102';
import { Audio3D, SUSTO } from '../audio.js?v=102';
import { criarMenus } from '../../menu/menu.js?v=102';

const $ = id => document.getElementById(id), toque = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('toque');
document.body.classList.toggle('toque', toque);
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } }, guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } };
const som = new Audio3D(), continuar = () => { modo = 'jogo'; som.pausar(false); mostrar(null); };
const menus = criarMenus({
  aoMostrar: id => som.fimDeJogo(id === 'morte'),
  toque, ajustes: ['brilho', 'tela', 'volume', 'calmo'], continuar, aoMudar(id, v) { if (id === 'volume') som.setVolume(v); },
  pausa: { selo: 'VIGÍLIA', itens: [
    { nome: 'Continuar', desc: 'Fecha o menu e volta ao jogo.', acao: continuar },
    { nome: 'Reiniciar a noite', desc: 'Volta para a meia-noite.', pergunta: ['Reiniciar esta noite?', 'Você volta para a meia-noite.'], acao: () => comecar() },
    { nome: 'Como sobreviver', desc: 'Quem vem atrás de você e como parar cada um.', acao: () => menus.abrir('como') },
    { nome: 'Opções', desc: 'Vídeo, áudio e acessibilidade.', acao: () => menus.abrir('opcoes') },
    { nome: 'Escolher outra noite', desc: 'Volta ao início da Vigília.', pergunta: ['Abandonar esta noite?', 'As noites vencidas ficam salvas.'], acao: () => { modo = 'menu'; rotulo(); mostrar('menu'); } },
    { nome: 'Sair para o mapa', desc: 'As noites vencidas ficam salvas.', pergunta: ['Sair para o mapa?', 'Esta noite será perdida. As vencidas ficam salvas.'], acao: () => { location.href = '../../../#devops'; } },
  ] },
}), opcoes = menus.valores, { mostrar } = menus;

let liberada = Math.min(NOITES, Math.max(1, +ler('gdr.linux.vigia.noite') || 1)), noite = liberada, jogo = new Vigia(noite), cena, modo = 'menu', fimAviso = 0, tPasso = {}, tRosna = 3, tRoer = 0, tCoracao = 0, fimSusto = 0, caixinha = null, pronta = false;
try { cena = new CenaVigia($('jogo'), { leve: toque }); } catch (e) { console.error(e); $('semWebgl').hidden = false; $('jogar').hidden = true; }
const rotulo = () => { $('jogar').textContent = `Começar a noite ${noite}`; };
cena?.carregar(f => { $('jogar').textContent = `Carregando ${Math.min(99, Math.round(f * 100))}%`; }).then(() => { pronta = true; $('jogar').disabled = false; rotulo(); if (!document.querySelector('.camada:not([hidden])')) menus.focar($('jogar')); }).catch(e => { console.error(e); $('jogar').textContent = 'Falhou ao carregar. Recarregue a página.'; });
function botoesNoite() {
  $('noites').replaceChildren(...Array.from({ length: NOITES }, (_, i) => { const b = document.createElement('button'); b.textContent = `Noite ${i + 1}`; b.disabled = i + 1 > liberada; b.className = 'item'; b.dataset.desc = i + 1 > liberada ? '' : `Escolhe a noite ${i + 1}.`; b.setAttribute('aria-pressed', i + 1 === noite); b.onclick = () => { noite = i + 1; botoesNoite(); if (pronta) rotulo(); menus.focar($('noites').children[i]); }; return b; }));
}
botoesNoite(); desenharMapa($('mapa'), id => jogo.verCamera(id));
function avisar(t, classe = '', seg = 4) { const a = $('aviso'); a.textContent = t; a.className = classe; a.style.opacity = 1; fimAviso = performance.now() + seg * 1000; }

const EXTRAS = ['porta', 'roer', 'caixinha', 'tranca'];
function ligarSom() {
  const novo = !som.ctx; som.iniciar(); if (!novo || !som.ctx) return;
  for (const n of EXTRAS) fetch(new URL(`sons/${n}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => som.ctx.decodeAudioData(b)).then(b => { som.gravados['v_' + n] = b; }).catch(() => {});
}
const pan = l => (l === 'e' ? -0.8 : l === 'd' ? 0.8 : 0), tocar = (n, v, p = 0, tom = 1) => som.ctx && som.gravado('v_' + n, v, p, tom);
function comecar() {
  jogo = new Vigia(noite); cena.susto = null; for (const q of Object.values(cena.gente)) q.zona = null;
  modo = 'jogo'; ligarSom(); som.pausar(false); mostrar(null);
  if (noite === 1) avisar(toque ? 'Toque nos botões. Confira as luzes e as câmeras.' : 'Q e E acendem os corredores. Espaço abre as câmeras.', '', 7);
}
function pausar() { if (modo !== 'jogo') return; modo = 'pausa'; som.pausar(true); mostrar('pausa'); }
$('jogar').onclick = () => comecar();
$('denovoNoite').onclick = comecar; $('proxima').onclick = () => { if (noite < NOITES) noite++; botoesNoite(); comecar(); };
$('bPausa').onclick = pausar; addEventListener('blur', pausar); document.addEventListener('visibilitychange', () => document.hidden && pausar());

// ---- Controles
for (const b of document.querySelectorAll('[data-porta]')) b.onclick = () => jogo.porta(b.dataset.porta);
for (const b of document.querySelectorAll('[data-luz]')) b.onclick = () => jogo.luz(b.dataset.luz);
$('bCam').onclick = $('bFechar').onclick = () => jogo.alternarMonitor(); $('bSirene').onclick = () => jogo.tocarSirene();
$('painelVigia').addEventListener('click', e => e.target.closest('button')?.blur()); // para o Espaço não apertar o botão de novo
addEventListener('keydown', e => {
  if (modo !== 'jogo' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code;
  if (c === 'Space') { e.preventDefault(); jogo.alternarMonitor(); }
  else if (c === 'KeyA') jogo.porta('e'); else if (c === 'KeyD') jogo.porta('d'); else if (c === 'KeyQ') jogo.luz('e'); else if (c === 'KeyE') jogo.luz('d');
  else if (c === 'KeyF') jogo.tocarSirene(); else if (c === 'Escape') { jogo.monitor ? jogo.alternarMonitor() : pausar(); }
  else if (/^(Digit|Numpad)[1-8]$/.test(c)) { if (!jogo.monitor) jogo.alternarMonitor(); jogo.verCamera(SALAS[+c.slice(-1) - 1].id); }
});
let dedo = null, giro = 0;
const tela = $('jogo');
addEventListener('pointermove', e => {
  if (modo !== 'jogo' || !cena) return;
  if (e.pointerType === 'mouse') { giro = (e.clientX / innerWidth * 2 - 1) * 1.15; cena.olhar(giro); tela.style.cursor = pronta && !jogo.monitor && cena.apontar(e.clientX, e.clientY) ? 'pointer' : ''; }
  else if (dedo?.id === e.pointerId) { giro = Math.max(-1, Math.min(1, giro - (e.clientX - dedo.x) / innerWidth * 2.4)); dedo.x = e.clientX; cena.olhar(giro); }
});
tela.addEventListener('pointerdown', e => { dedo = { id: e.pointerId, x: e.clientX, x0: e.clientX }; });
tela.addEventListener('pointerup', e => { if (modo === 'jogo' && !jogo.monitor && dedo && Math.abs(e.clientX - dedo.x0) < 10) { const b = cena.apontar(e.clientX, e.clientY); if (b) jogo[b.acao](b.lado); } dedo = null; });

// ---- O que acontece
const DICAS = { bicudo: 'Confira a luz dos dois corredores antes de abrir as câmeras. Se o Bicudo estiver na porta, feche e espere ele desistir.', dog: 'O Dog trava quando você olha para ele na câmera. O rosnado avisa que ele está perto.', rato: 'Olhe os Geradores (câmera 6) de vez em quando e toque a sirene. Se ouvir a corrida, feche aquela porta.' };
// Em tela estreita só cabe uma porta: a visão vira para o lado que foi usado.
const virar = l => { if (cena.giroMax > 0.2) { giro = l === 'e' ? -1 : 1; cena.olhar(giro); } };
const reagir = {
  porta: e => { virar(e.lado); tocar('porta', 0.8, pan(e.lado), e.fechada ? 1.15 : 0.9); if (e.fechada) som.pancada(pan(e.lado)); },
  luz: e => { if (!e.liga) return; virar(e.lado); som.tecla(); if (e.quem) som.sobressalto(opcoes.calmo ? 0.25 : 0.8); },
  monitor: e => { som.chiado(3200, 0.22, 0.25); document.body.classList.toggle('noMonitor', e.aberto); $('monitor').hidden = !e.aberto; cena.troca = opcoes.calmo ? 0.3 : 0.9; },
  camera: () => { som.chiado(2600, 0.1, 0.2); som.tecla(); cena.troca = opcoes.calmo ? 0.25 : 0.7; },
  moveu: e => { if (e.quem !== 'rato' && e.lado) tPasso[e.quem] = 5; if (jogo.vendo(e.de) || jogo.vendo(e.para)) som.chiado(1800, 0.8, 0.22); },
  chegou: e => { tPasso[e.quem] = 3; },
  roendo: () => { tRoer = 0; if (noite === 1) avisar('Tem algo roendo os cabos dos Geradores. Câmera 6!', 'erro', 5); },
  corrida: e => { avisar('Tem algo CORRENDO!', 'erro', 2.2); for (let i = 0; i < 9; i++) setTimeout(() => modo === 'jogo' && som.passoBicudo(9 - i, pan(e.lado), 1.3), 250 + i * 330); },
  trombou: e => { som.murro(pan(e.lado)); som.pancada(pan(e.lado)); avisar('Bateu na porta. A bateria sentiu.', '', 2.5); },
  bateu: e => som.murro(pan(e.lado)),
  desistiu: e => { tPasso[e.quem] = 2.2; avisar(`${NOMES[e.quem]} foi embora.`, 'ok', 2.5); },
  sirene: e => { for (let i = 0; i < 3; i++) som.batida(700, 0.4, 0.2, 0, 'square', 420, i * 0.42); if (e.dog) avisar('O Dog não liga para a sirene.', 'erro', 3); else if (e.fugiu.length) avisar(`${e.fugiu.map(q => NOMES[q]).join(' e ')} fugiu!`, 'ok', 2.5); },
  hora: e => { som.ok(); avisar(`${String(e.hora).padStart(2, '0')}:00`, '', 2); },
  apagao: () => { som.desligar(); som.setTensao(0); avisar('A bateria acabou.', 'erro', 3); document.body.classList.remove('noMonitor'); $('monitor').hidden = true; },
  olhos: e => { if (som.ctx && som.gravados.v_caixinha) { const s = caixinha = som.ctx.createBufferSource(); s.buffer = som.gravados.v_caixinha; s.loop = true; s.playbackRate.value = 0.82; s.connect(som.saida(0.5, pan(e.lado))); s.start(); } },
  morte: e => {
    modo = 'morte'; caixinha?.stop(); caixinha = null; document.body.classList.remove('jogando', 'noMonitor'); $('monitor').hidden = true; cena.assustar(e.quem, e.lado); fimSusto = SUSTO; som.setTensao(0); som.susto(opcoes.calmo);
    $('matou').textContent = `${NOMES[e.quem]} te pegou`; $('dicaMorte').textContent = jogo.apagao ? 'A bateria acabou. Feche as portas só quando tiver alguém nelas.' : DICAS[e.quem];
  },
  venceu: () => {
    modo = 'fim'; caixinha?.stop(); caixinha = null; som.setTensao(0); som.ok(); document.body.classList.remove('noMonitor'); $('monitor').hidden = true;
    const ultima = noite === NOITES; if (!ultima && noite + 1 > liberada) { liberada = noite + 1; guardar('gdr.linux.vigia.noite', liberada); } if (ultima) guardar('gdr.linux.vigia.livre', '1');
    $('resultado').textContent = ultima ? 'Você sobreviveu às três noites. A Vigília acabou.' : `Noite ${noite} vencida com ${Math.ceil(jogo.energia)}% de bateria.`; $('proxima').hidden = ultima; mostrar('fim'); botoesNoite();
  },
};
function sons(dt) {
  let medo = 0;
  for (const g of Object.values(jogo.gente)) {
    const l = pan(g.sala.endsWith('_e') ? 'e' : g.sala.endsWith('_d') ? 'd' : ''), perto = g.sala.startsWith('porta_') ? 1 : g.sala.startsWith('corr_') ? 0.55 : 0; medo = Math.max(medo, perto);
    if (tPasso[g.id] > 0) { const a = Math.floor(tPasso[g.id] / 0.62); tPasso[g.id] -= dt; if (Math.floor(tPasso[g.id] / 0.62) !== a) som.passoBicudo(g.sala.startsWith('porta_') ? 5 : 12, l); }
    if (g.id === 'dog' && perto && !jogo.apagao && (tRosna -= dt) <= 0) { tRosna = 3.5 + Math.random() * 3; som.rosnado(perto, l, 42 + Math.random() * 10, 1.4); }
  }
  if (jogo.roendo && (tRoer -= dt) <= 0) { tRoer = 1.6 + Math.random(); tocar('roer', jogo.vendo('geradores') ? 0.7 : 0.28, 0, 0.9 + Math.random() * 0.4); }
  if (jogo.energia < 15 || jogo.apagao) { if ((tCoracao -= dt) <= 0) { tCoracao = jogo.apagao ? 0.85 : 1.2; som.coracao(0.6); } }
  som.setTensao(jogo.apagao ? 0.25 : medo * 0.6); $('medo').style.opacity = jogo.apagao ? 0.3 : medo * 0.25;
}
const texto = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function hud() {
  const m = Math.floor(jogo.tempo / SEG_HORA * 60), p = Math.ceil(jogo.energia); texto($('relogio'), `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')}`);
  texto($('qualNoite'), `Noite ${noite} de ${NOITES}`); texto($('pct'), `${p}%`); $('energia').classList.toggle('baixa', p < 20); document.body.classList.toggle('apagado', !!jogo.apagao);
  if (!$('uso').children.length) $('uso').innerHTML = '<b></b>'.repeat(5); [...$('uso').children].forEach((b, i) => b.classList.toggle('on', i < jogo.uso));
  for (const l of ['e', 'd']) { document.querySelector(`[data-porta=${l}]`).classList.toggle('on', jogo.portas[l]); document.querySelector(`[data-luz=${l}]`).classList.toggle('on', jogo.luzes[l]); }
  if (jogo.monitor) { const s = sala(jogo.camera); texto($('nomeCam'), `CAM ${s.num} · ${s.nome}`); atualizarMapa($('mapa'), jogo); const r = Math.ceil(jogo.sirene), t = r ? `Sirene em ${r}s` : 'Tocar sirene'; if ($('bSirene').dataset.t !== t) { $('bSirene').dataset.t = t; $('bSirene').innerHTML = `${r ? '' : '<kbd>F</kbd> '}${t}`; $('bSirene').disabled = r > 0; } }
  if (performance.now() > fimAviso) $('aviso').style.opacity = 0;
}
let antes = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro); const real = (agora - antes) / 1000, dt = Math.min(0.05, real); antes = agora; if (!pronta) return;
  if (modo === 'jogo') { jogo.atualizar(dt); sons(dt); if (real < 0.5) cena.ajustarQualidade(real); }
  for (const e of jogo.eventos.splice(0)) reagir[e.tipo]?.(e);
  if (modo === 'jogo') hud();
  if (modo === 'morte' && fimSusto > 0 && (fimSusto -= dt) <= 0) mostrar('morte');
  cena.desenhar(jogo, modo === 'pausa' ? 0 : dt, agora / 1000, { calmo: opcoes.calmo });
}
if (cena) requestAnimationFrame(quadro);
if (new URLSearchParams(location.search).has('debug')) window.__v = { get jogo() { return jogo; }, get cena() { return cena; }, get modo() { return modo; }, get pronta() { return pronta; } };
