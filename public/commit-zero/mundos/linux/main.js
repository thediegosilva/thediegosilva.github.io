import { Jogo, SALAS } from './logica.js?v=104';
import { INTENCOES } from './mente.js?v=104';
import { Terminal } from './terminal.js?v=104';
import { Cena } from './cena.js?v=104';
import { Audio3D, SUSTO } from './audio.js?v=104';
import { Consultor } from './ia.js?v=104';
import { Rede, limparCodigo } from './rede.js?v=104';
import { Grupo, semear, PERSONAGENS } from './grupo.js?v=104';
import { AJUSTES } from './ajustes.js?v=104';
import { Microfone } from './microfone.js?v=104';
import { criarMenus } from '../menu/menu.js?v=104';
import { criarAlavanca } from '../menu/alavanca.js?v=104';

const $ = id => document.getElementById(id);
const toque = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('toque');
document.body.classList.toggle('toque', toque);
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } };
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };

// ---- Cooperativo: ?sala=nova cria uma sala, ?sala=ABCDEF entra nela. Sem isso, tudo segue como jogador único.
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), urlSalas = AJUSTES.rede.servidor || (local ? '/api/sala' : ''), pedida = new URLSearchParams(location.search).get('sala');
let rede = null, erroSala = '';
if (pedida !== null && urlSalas) {
  rede = new Rede(urlSalas); const c = pedida === 'nova' ? '' : limparCodigo(pedida);
  try { if (pedida !== 'nova' && c.length !== 6) throw new Error('O código tem 6 letras.'); await rede.reservar(c); } catch (e) { erroSala = e.message; rede = null; }
}
const irPara = sala => { const u = new URL(location.href); sala ? u.searchParams.set('sala', sala) : u.searchParams.delete('sala'); location.href = u; };
const lembranca = rede ? null : (() => { try { return JSON.parse(ler('gdr.linux.cerebro30')); } catch { return null; } })();
const partida = rede ? null : (() => { try { return JSON.parse(ler('gdr.linux.partida')); } catch { return null; } })();
let quero = Math.max(0, PERSONAGENS.findIndex(p => p.id === ler('gdr.quem')));
let jogo = new Jogo(rede ? semear(rede.codigo) : Math.random, lembranca, partida), grupo = null;
if (rede) { jogo.rng = Math.random; grupo = new Grupo(jogo, rede, quero); }
const AULAS_FEITAS = 'gdr.linux.aulas', novoTerminal = g => new Terminal(g, { feitas: (ler(AULAS_FEITAS) || '').split(',').filter(Boolean), aoAvancar: f => guardar(AULAS_FEITAS, f.join()) });
let term = novoTerminal(jogo), cena, treino = false;
const som = new Audio3D();
// O Gemini só existe quando há um servidor por trás (a chave mora nele). No github.io puro fica desligado.
const consultor = new Consultor(jogo, local && (!rede || rede.anfitriao) ? '/api/perseguidor' : ''); consultor.ligar().then(on => { $('avisoIA').hidden = !on; });
try { cena = new Cena($('jogo'), jogo, { leve: toque, grupo }); }
catch (e) { console.error(e); $('semWebgl').hidden = false; }
$('jogar').disabled = true;
if (cena) {
  const rotulo = partida ? 'Continuar de onde parou' : $('jogar').textContent; $('jogar').textContent = 'Carregando...';
  cena.carregar(f => { $('jogar').textContent = `Carregando ${Math.min(99, Math.round(f * 100))}%`; })
    .then(() => { $('jogar').textContent = rede ? 'Entrar no mapa' : rotulo; $('jogar').disabled = false; if (!document.querySelector('.camada:not([hidden])')) menus.focar($('jogar')); })
    .catch(e => { console.error(e); $('jogar').textContent = 'Falhou ao carregar. Recarregue a página.'; });
}

let modo = 'menu'; // menu | jogo | pausa | morte | fim
let terminalAberto = false, susto = 0, fimAviso = 0, tempoPassos = 0, tempoRobo = 0, tempoSalvar = 0, fimLegenda = 0, fimSala = 0, painel = false;
const teclas = new Set(), virtual = { frente: 0, lado: 0, correr: false };
// ---- Microfone: opcional. Ligado, a voz de quem joga vira barulho no lugar onde a pessoa está.
const mic = new Microfone(), semMic = { negado: 'O navegador não liberou o microfone.\nClique no cadeado ao lado do endereço para permitir.', 'sem-microfone': 'Não achei nenhum microfone neste aparelho.', ocupado: 'O microfone não respondeu. Veja se outro programa está usando.', 'sem-suporte': 'Este navegador não libera o microfone nesta página.' };
let micAlto = 0, micT = 0, dicaMic = false, dicaCilada = false;
async function ligarMic(noMenu) {
  if (noMenu) menus.ajudar('O navegador vai pedir permissão para usar o microfone.');
  const erro = await mic.ligar(); if (erro === 'cancelado') return; if (!erro) { mic.escutar(modo === 'jogo'); if (noMenu) menus.ajudar('Pronto: o Dog ouve a sua voz.\nUse fone e veja o medidor no canto da tela.'); return; }
  menus.definir('microfone', 0); if (noMenu) menus.ajudar(semMic[erro]); else avisar(semMic[erro], 'erro', 5);
}
mic.aoCair = () => { menus.definir('microfone', 0); avisar('O microfone foi desconectado.', 'erro', 4); };
function ouvirMic(dt) {
  mic.escutar(modo === 'jogo'); if (!mic.ligado || modo !== 'jogo') return; micAlto = Math.max(micAlto, mic.ler(dt, opcoes.microsens)); if ((micT -= dt) > 0) return; micT = AJUSTES.microfone.cada;
  if (micAlto) jogo.falar(micAlto); micAlto = 0;
}
let menusProntos = false;
const menus = criarMenus({
  aoMostrar: id => som.fimDeJogo(id === 'morte'),
  toque, ajustes: ['sens', 'inverte', 'brilho', 'tela', 'volume', 'microfone', 'microsens', 'dificuldade', 'calmo'], continuar: () => { jogar(); menus.lembrarMouse(avisar); }, pausar: () => pausar(), aoMudar(id, v) { if (id === 'volume') som.setVolume(v); if (id === 'dificuldade') jogo.absoluto = !!v; if (id === 'microfone' && menusProntos) v ? ligarMic(true) : mic.desligar(); },
  acoes: rede ? [] : [{ aba: 'JOGO', secao: 'Dog', nome: 'Fazer o Dog esquecer', desc: 'O Dog aprende o seu jeito de jogar e guarda isso só neste navegador.', pergunta: ['Fazer o Dog esquecer você?', 'Ele volta a não conhecer os seus hábitos.'], acao: () => { jogo.diretor.esquecer(); salvarCerebro(); }, feito: 'Pronto: ele não lembra mais de você.' }],
  pausa: { selo: 'PROCESSO SUSPENSO', itens: [
    { nome: 'Continuar', desc: 'Fecha o menu e volta ao jogo.', acao: () => { jogar(); menus.lembrarMouse(avisar); } },
    { nome: 'Reiniciar', desc: 'Apaga esta partida e recomeça do início.', pergunta: ['Recomeçar do início?', 'As portas abertas e os fragmentos desta partida serão perdidos.'], acao: () => { apagarPartida(); location.reload(); } },
    { nome: 'Como jogar', desc: 'Controles, terminal e como escapar do Dog.', acao: () => menus.abrir('como') },
    { nome: 'Opções', desc: 'Controles, vídeo, áudio e acessibilidade.', acao: () => menus.abrir('opcoes') },
    { nome: 'Sair para o mapa', desc: 'Portas abertas e fragmentos ficam salvos.', pergunta: ['Sair para o mapa?', 'Portas abertas e fragmentos ficam salvos.'], acao: () => { salvarPartida(); location.href = '../../#linux'; } },
  ] },
}), opcoes = menus.valores, { mostrar } = menus; menusProntos = true;

function avisar(texto, classe = '', seg = 3.5) { const a = $('aviso'); a.textContent = texto; a.className = classe; a.style.opacity = 1; fimAviso = performance.now() + seg * 1000; }
// O que ele aprendeu sobre você fica guardado neste navegador.
const salvarCerebro = () => { if (rede) return; tempoSalvar = 0; guardar('gdr.linux.cerebro30', JSON.stringify(jogo.diretor.salvar())); };
const salvarPartida = () => rede || guardar('gdr.linux.partida', JSON.stringify(jogo.exportar()));
const apagarPartida = () => { if (rede) return; try { localStorage.removeItem('gdr.linux.partida'); } catch { /* modo privado */ } };
if (partida) $('novo').hidden = false;
$('novo').onclick = () => menus.perguntar(['Começar do zero?', 'As portas abertas e os fragmentos desta partida serão perdidos.'], () => { apagarPartida(); location.reload(); });
function legendar(texto, tipo, seg) { const l = $('legenda'); l.textContent = texto; l.className = tipo; l.style.opacity = 1; fimLegenda = performance.now() + seg * 1000; }

// ---- Entrar, pausar e sair
function travarMouse() { if (!toque) { try { $('jogo').requestPointerLock()?.catch?.(() => {}); } catch { /* segue com arrastar */ } } }
function jogar() {
  if (!cena?.dog) return;
  som.iniciar(); som.pausar(false);
  const novo = modo === 'menu'; if (novo) { grupo?.jogarCom(grupo.quem.get(grupo.id) ?? quero); $('elenco').hidden = true; } modo = 'jogo'; mostrar(null); travarMouse(); if (opcoes.microfone && !mic.ligado) ligarMic(false);
  if (novo && rede) avisar('Separem-se para achar os fragmentos. Quem cair pode ser levantado por um amigo.', '', 7);
  else if (novo && !partida) avisar(toque ? 'Toque em TERMINAL e leia: cat nota.txt' : 'Aperte T para abrir o terminal e leia: cat nota.txt', '', 7);
}
function pausar() {
  if (modo !== 'jogo') return;
  modo = 'pausa'; salvarCerebro(); fecharTerminal(); teclas.clear(); virtual.frente = virtual.lado = 0; if (!rede) som.pausar(true); // com amigos o mundo não para
  $('jogar').textContent = 'Continuar'; mostrar(rede ? 'menu' : 'pausa'); // com amigos, a pausa mostra a sala
}
$('jogar').onclick = jogar;
$('renascer').onclick = () => { jogo.renascer(); susto = 0; modo = 'jogo'; mostrar(null); travarMouse(); avisar('Portas destrancadas e fragmentos foram mantidos.'); };
$('denovo').onclick = () => location.reload();
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !toque && !(rede && !document.hasFocus())) pausar(); });
const largou = () => { if (rede) { teclas.clear(); virtual.frente = virtual.lado = 0; } else pausar(); };
addEventListener('blur', largou);
document.addEventListener('visibilitychange', () => document.hidden && largou());

// ---- Terminal
function escrever(t, c = '') {
  const d = document.createElement('div'); d.textContent = t; d.className = c; $('saida').append(d);
  while ($('saida').childElementCount > 120) $('saida').firstChild.remove();
  $('saida').scrollTop = $('saida').scrollHeight;
}
function prompt() { $('prompt').textContent = term.pedindoSenha ? '[sudo] senha:' : `resistencia@host:${term.sh.curto()}$`; }
function abrirTerminal() {
  if (terminalAberto || modo !== 'jogo' || jogo.jogador.caido) return;
  terminalAberto = true; document.body.classList.add('digitando'); teclas.clear(); virtual.frente = virtual.lado = 0; $('terminal').hidden = false; $('cmd').value = '';
  prompt(); sugerir(); if (!toque) $('cmd').focus();
}
function fecharTerminal() { fecharEditor(); if (treino) return sairDoTreino(); terminalAberto = false; document.body.classList.remove('digitando'); $('terminal').hidden = true; term.pendente = null; $('cmd').blur(); }
// Editor de arquivos (nano)
let editando = null;
function abrirEditor({ nome, texto }) { editando = nome; $('nomeArq').textContent = `nano ${nome}`; $('texto').value = texto; $('editor').hidden = false; $('linha').hidden = true; $('texto').focus(); }
function fecharEditor(salva) { if (!editando) return; if (salva) term.gravar(editando, $('texto').value).forEach(([t, c]) => escrever(t, c)); if (salva && !treino && !rede) salvarPartida(); editando = null; $('editor').hidden = true; $('linha').hidden = false; $('cmd').focus(); }
$('bSalvar').onclick = () => fecharEditor(true); $('bLargar').onclick = () => fecharEditor(false);
$('texto').onkeydown = e => { e.stopPropagation(); som.ctx && som.tecla(); if (e.key === 'Escape') { e.preventDefault(); fecharEditor(false); } else if (e.ctrlKey && /^[sox]$/i.test(e.key)) { e.preventDefault(); fecharEditor(true); } else if (e.key === 'Tab') { e.preventDefault(); $('texto').setRangeText('  ', $('texto').selectionStart, $('texto').selectionEnd, 'end'); } };
// Treino: o mesmo terminal, num datacenter à parte, sem o Dog e com a senha completa.
function treinar() {
  const g = new Jogo(); g.treino = true; g.moverSentinela = () => {}; g.fragmentos.forEach(f => { f.pego = true; }); const p = g.portas.find(q => q.raiz); Object.assign(g.jogador, { x: p.x, z: p.z });
  treino = true; term = novoTerminal(g); document.body.classList.add('treino'); $('terminal').hidden = false; $('saida').textContent = ''; $('cmd').value = '';
  escrever('TREINO: aqui o Dog não entra. Erre à vontade.', 'fraco'); [...term.prof.lista(), ...term.prof.mostrar()].forEach(([t, c]) => escrever(t, c)); prompt(); sugerir(); $('cmd').focus();
}
function sairDoTreino() { treino = false; term = novoTerminal(jogo); document.body.classList.remove('treino'); $('terminal').hidden = true; $('saida').textContent = ''; menus.focar($('treinar')); }
$('treinar').onclick = treinar;
const historico = []; let iHist = 0;
function rodar(linha) {
  if (!linha.trim() && !term.pedindoSenha) { fecharTerminal(); return; }
  escrever(`${$('prompt').textContent} ${linha}`, 'fraco');
  if (!term.pedindoSenha) { historico.push(linha); iHist = historico.length; }
  const r = term.executar(linha);
  if (r.limpar) $('saida').textContent = '';
  r.linhas.forEach(([t, c]) => escrever(t, c));
  if (!treino && !rede) salvarPartida();
  if (treino && term.jogo.portas.some(p => p.raiz && p.perm) && !term.passou) { term.passou = true; escrever('PASSOU NA PROVA! Você já sabe abrir a porta-11. Agora faça isso com o Dog atrás.', 'ok'); }
  if (r.sair) fecharTerminal(); else { prompt(); sugerir(); if (r.editar) abrirEditor(r.editar); }
}
// Teclado do celular aberto: --vv é a altura que sobra, e o terminal encolhe para caber nela.
if (toque && window.visualViewport) { const medir = () => document.documentElement.style.setProperty('--vv', `${visualViewport.height}px`); visualViewport.addEventListener('resize', medir); medir(); }
// Atalhos de toque: evitam digitar comandos longos no celular.
function sugerir() {
  if (!toque) return;
  const g = term.jogo, p = treino ? null : jogo.portaProxima(6), s = [];
  if (term.pedindoSenha) { if (g.pegos() === g.fragmentos.length) s.push(g.senha); }
  else {
    s.push('ls', 'ps', 'aula', treino ? 'cat prova.txt' : 'cat nota.txt');
    if (p && !p.perm) s.unshift(p.raiz ? 'cat prova.txt' : `chmod +x ${p.nome}`);
    if (p?.proc) s.unshift(`kill ${p.pid}`);
    if (!treino && jogo.sentinela.desperta) s.push(`kill ${jogo.sentinela.pid}`);
    s.push('exit');
  }
  $('sugestoes').replaceChildren(...s.map(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => rodar(c); return b; }));
}
$('linha').onsubmit = e => { e.preventDefault(); const v = $('cmd').value; $('cmd').value = ''; rodar(v); };
$('cmd').onkeydown = e => {
  e.stopPropagation(); som.ctx && som.tecla();
  if (e.key === 'Tab') { e.preventDefault(); $('cmd').value = term.completar($('cmd').value); }
  else if (e.key === 'Escape') fecharTerminal();
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); iHist = Math.max(0, Math.min(historico.length, iHist + (e.key === 'ArrowUp' ? -1 : 1))); $('cmd').value = historico[iHist] || ''; }
};

// ---- Controles
const acoes = {
  porta: () => { if (jogo.jogador.caido) return; if (!jogo.usar()) avisar('Nada ao alcance.', '', 1.5); },
  luz: () => { const j = jogo.jogador; if (j.escondido || j.caido) return; if (!j.lanterna && j.bateria < 0.05) return avisar('Bateria vazia. Espere recarregar.'); j.lanterna = !j.lanterna; som.tecla(); },
  agachar: () => { if (!jogo.jogador.escondido && !jogo.jogador.duto && !jogo.jogador.caido) jogo.jogador.agachado = !jogo.jogador.agachado; },
};
addEventListener('keydown', e => {
  if (modo !== 'jogo' || terminalAberto || e.repeat) return; if (jogo.jogador.caido) return;
  if (e.code === 'KeyT' || e.code === 'Enter') { e.preventDefault(); return abrirTerminal(); }
  if (e.code === 'KeyE') acoes.porta(); else if (e.code === 'KeyF') acoes.luz(); else if (e.code === 'KeyC') acoes.agachar(); else if (e.code === 'KeyN') $('painel').hidden = !(painel = !painel);
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  teclas.add(e.code);
});
addEventListener('keyup', e => teclas.delete(e.code));
function olhar(dx, dy, k) { const j = jogo.jogador; j.yaw -= dx * k * opcoes.sens; j.pitch = Math.max(-1.4, Math.min(1.4, j.pitch - (opcoes.inverte ? -dy : dy) * k * opcoes.sens));
  if (j.duto) { j.yaw = Math.max(-0.55, Math.min(0.55, j.yaw)); j.pitch = Math.max(-0.4, Math.min(0.4, j.pitch)); }
  if (j.escondido) { // pela fresta só dá para olhar um pouco para os lados
    const c = Math.atan2(j.escondido.dx, j.escondido.dz), g = Math.atan2(Math.sin(j.yaw - c), Math.cos(j.yaw - c));
    j.yaw = c + Math.max(-0.7, Math.min(0.7, g)); j.pitch = Math.max(-0.5, Math.min(0.5, j.pitch));
  }
}
addEventListener('mousemove', e => { if (modo === 'jogo' && !toque && (document.pointerLockElement || e.buttons)) olhar(e.movementX, e.movementY, 0.0022); });
$('jogo').addEventListener('click', () => { if (modo === 'jogo' && !toque) { if (!document.pointerLockElement) travarMouse(); if (terminalAberto) $('cmd').focus(); } });

const dedos = new Map(), alavanca = toque ? criarAlavanca() : null;
$('jogo').addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || toque) dedos.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, move: e.clientX < innerWidth * 0.45 }); if (toque && e.clientX < innerWidth * 0.45) alavanca.mover(e.clientX, e.clientY, e.clientX, e.clientY); });
addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId); if (!d || modo !== 'jogo') return;
  if (d.move) { const lim = v => Math.max(-1, Math.min(1, v / 50)); virtual.lado = lim(e.clientX - d.x0); virtual.frente = -lim(e.clientY - d.y0); alavanca?.mover(d.x0, d.y0, e.clientX, e.clientY); }
  else olhar(e.clientX - d.x, e.clientY - d.y, 0.0055);
  d.x = e.clientX; d.y = e.clientY;
});
const soltar = e => { if (dedos.get(e.pointerId)?.move) { virtual.frente = virtual.lado = 0; alavanca?.soltar(); } dedos.delete(e.pointerId); };
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
$('bTerm').onclick = () => (terminalAberto ? fecharTerminal() : abrirTerminal());
$('bPorta').onclick = acoes.porta; $('bLuz').onclick = acoes.luz; $('bAgachar').onclick = acoes.agachar; $('bPausa').onclick = pausar;
$('bCorrer').onclick = () => { virtual.correr = !virtual.correr; $('bCorrer').classList.toggle('ativo', virtual.correr); };

// ---- Eventos da simulação
function lado(o) { const j = jogo.jogador, dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1; return (Math.cos(j.yaw) * dx - Math.sin(j.yaw) * dz) / d; }
let dicaLuz = !!partida, dicaDuto = !!partida;
const perto = (o = jogo.sentinela) => [som.longe(jogo.distancia(o)), lado(o)];
const reagir = {
  porta: e => som.porta(lado(e.porta)),
  salvou: () => { som.ok(); salvarPartida(); avisar('Backup feito. Você volta daqui se ele te pegar.', 'ok', 4); },
  sala: e => { const a = $('sala'); a.textContent = e.sala.nome; a.style.opacity = 1; fimSala = performance.now() + 2600; },
  negada: e => { som.negado(); avisar(e.porta.proc ? `${e.porta.nome} está em uso por um processo. Terminal: ps` : `${e.porta.nome}: permissão negada. Terminal: ${e.porta.raiz ? 'cat prova.txt' : `chmod +x ${e.porta.nome}`}`, 'erro', 5); },
  aviso: e => avisar(e.texto),
  destrancou: e => { salvarPartida(); som.ok(); avisar(`${e.porta.nome} destrancada. ${toque ? 'Toque em USAR' : 'Aperte E'} para abrir.`, 'ok'); },
  despertar: () => { som.pancada(); setTimeout(() => som.pancada(), 500); avisar('Alguma coisa acordou.', 'erro', 4); },
  fragmento: e => { salvarPartida(); som.ok(); avisar(jogo.pegos() === jogo.fragmentos.length ? 'Senha completa! A porta-11 pede um script seu. Terminal: cat prova.txt' : `Fragmento da senha: ${e.frag.texto}  (${jogo.pegos()}/${jogo.fragmentos.length})`, 'ok', 6); },
  pensamento: e => { legendar(e.texto, 'pensa', e.seg); },
  batida: e => { if (e.vol > 0.03) som.coracao(e.vol, 1 + jogo.mente.nivel * 0.05); },
  susto: e => som.sobressalto(e.forca * (opcoes.calmo ? 0.25 : 0.8)),
  suspiro: () => som.suspiro(),
  // ---- Grupo
  pego: e => {
    if (e.id !== grupo.id) { som.pancada(); avisar(`${grupo.nome(e.id)} caiu! Levante com ${toque ? 'USAR' : 'E'}.`, 'erro', 5); return listar(); }
    const j = jogo.jogador; fecharTerminal(); teclas.clear(); virtual.frente = virtual.lado = 0; bote = SUSTO; j.pitch = 0.04; som.susto(opcoes.calmo); listar();
  },
  levantou: e => { som.ok(); listar(); avisar(e.id === grupo.id ? `${grupo.nome(e.por)} te levantou. CORRA!` : `${grupo.nome(e.id)} está de pé de novo.`, 'ok', 3); },
  todosCairam: () => { som.desligar(); avisar('Todos caíram. O processo vai reiniciar...', 'erro', 6); },
  queda: () => { som.pancada(); avisar('Você tropeçou!', 'erro', 1.5); },
  armario: () => som.armario(),
  apagao: () => { som.desligar(); },
  esquivou: () => { som.chiado(500, 0.25, 0.5, lado(jogo.sentinela)); avisar('Ele desviou e trocou de PID!', 'erro', 2.5); },
  // ---- Dutos
  gradeDuto: e => { if (e.jogador) som.grade(0.9, 0); else { const [v, p] = perto(e.ponta); som.grade(v * 1.3, p); } if (e.jogador && !e.saiu && !dicaDuto) { dicaDuto = true; avisar(toque ? 'Se ouvir batidas à frente, puxe para trás e volte.' : 'Se ouvir batidas à frente, segure S e volte.', 'erro', 4); } },
  maoDuto: () => som.maoDuto(),
  batidaDuto: e => { const j = jogo.jogador; if (j.duto?.d === e.duto && j.duto.gap != null) return som.batidaDuto(1.25 - Math.min(1, Math.abs(j.duto.gap)) * 0.8, 0); const p = [...e.duto.pontas].sort((a, b) => jogo.distancia(a) - jogo.distancia(b))[0], [v, l] = perto(p); som.batidaDuto(v * 0.9, l); },
  dutoTampado: () => avisar('Ele caiu no meio do duto e tampou a passagem. Voltando...', 'erro', 3), luzNoDuto: e => { const [v, p] = perto(e.ponta); som.rosnado(v, p); },
  // ---- Arquiteto: cada ação física tem som, com volume e lado conforme o lugar
  interruptor: e => { som.clique(e.ligado); if (e.conserto) salvarPartida(); if (e.ligado && !dicaLuz) { dicaLuz = true; avisar('Luz de sala queima o perseguidor. Fique dentro do círculo claro.', 'ok', 5); } },
  disjuntor: e => { som.desligar(); avisar(`A rede não aguenta mais de duas salas: ${e.circuito.nome} apagou.`, 'erro', 3.5); },
  consertando: () => avisar(`Religando o fio... não se mexa.`, '', 3.2),
  queimou: () => { const [v, p] = perto(); som.dor(v, p); },
  ofuscado: () => { const [v, p] = perto(); som.rosnado(v * 1.2, p, 62, 1.2); avisar('A lanterna o cegou. Mexa-se!', 'ok', 2); },
  pensando: () => { const [v, p] = perto(); som.rosnado(v, p, 42, 2.2); setTimeout(() => modo === 'jogo' && jogo.sentinela.estado === 'pensar' && som.estalo(v * 0.5, p), 900); },
  estica: () => { const [v, p] = perto(); som.elastico(v, p); }, bote: () => { const [v, p] = perto(); som.chiado(1800, 0.25, v, p); },
  agarrou: () => { som.pancada(); som.sobressalto(opcoes.calmo ? 0.2 : 0.7); avisar(toque ? 'ELE TE PEGOU! Toque em USAR sem parar' : 'ELE TE PEGOU! Aperte E sem parar', 'erro', 2.5); },
  luta: () => som.chiado(500, 0.09, 0.5), soltou: () => { som.pancada(); avisar('Você se soltou. CORRA!', 'ok', 2); },
  eletrico: () => { const [v, p] = perto(); som.faisca(v, p); }, fioArrancado: e => { const [v, p] = perto(e.circuito); som.faisca(v * 1.4, p); som.desligar(); avisar(`Ele arrancou o fio: ${e.circuito.nome}. Dá para religar no interruptor.`, 'erro', 4); },
  lampadaQuebrada: e => { const [v, p] = perto(e.lampada); som.vidro(v, p); avisar('Ele quebrou a lâmpada. Essa luz não volta.', 'erro', 3.5); },
  cava: () => { const [v, p] = perto(); som.garra(v, p); }, rompe: () => { const [v, p] = perto(); som.garra(v * 1.3, p); som.batida(60, 0.3, v, p); }, forro: () => { const [v, p] = perto(); som.rastejo(v, p); },
  tetoQuebrado: e => { const [v, p] = perto(e.teto); som.desaba(v, p); }, caiu: () => { const [v, p] = perto(); som.desaba(v * 0.8, p); },
  impacto: () => { const [v, p] = perto(); som.murro(p); som.batida(52, 0.4, v, p); }, paredeQuebrada: e => { const [v, p] = perto(e.parede); som.desaba(v * 1.3, p); salvarPartida(); },
  armouMurro: () => { const [v, p] = perto(); som.rosnado(v * 0.8, p, 70, 0.4); },
  objetoLancado: e => { const [v, p] = perto(e.objeto); som.murro(p); som.batida(70, 0.35, v, p); },
  objetoBateu: e => { const [v, p] = perto(e.objeto), k = v * Math.min(1, e.forca + 0.2); som.batida(e.objeto.tipo === 'caixa' ? 105 : 210, 0.22, k, p, 'triangle'); som.chiado(e.objeto.tipo === 'caixa' ? 800 : 2400, 0.16, 0.7 * k, p); },
  atingido: () => { som.pancada(); avisar('O que ele arremessou te acertou!', 'erro', 2); },
  arrasta: e => { const [v, p] = perto(e.objeto || e); som.arrasta(v * 0.7, p); }, objetoQuebrado: e => { const [v, p] = perto(e.objeto); som.pancada(p); },
  farejaMedo: () => { const [v, p] = perto(); som.cheiraMedo(v, p); },
  cheiro: e => { if (e.subiu) legendar(['', 'Estou suando frio.', 'Esse cheiro de medo é meu. Preciso sair.', 'Ele me sente de longe. Sair AGORA.'][e.estagio], 'pensa', 3.5); },
  fareja: () => { const [v, p] = perto(); som.cheira(v, p); }, murroArmario: () => som.arrombaArmario(lado(jogo.sentinela)), armarioQuebrado: e => { const [v, p] = perto(e.armario); if (v > 0.4 && !jogo.jogador.escondido) avisar('Esse armário não serve mais.', '', 2.5); },
  grito: () => { const s = jogo.sentinela; som.grito(jogo.distancia(s), lado(s)); },
  agarraPorta: e => { const [v, p] = perto(e.armario); som.unhas(v * 1.3, p); som.rosnado(v, p, 50, 1.2); }, forcaPorta: e => { const [v, p] = perto(e.armario); som.metalCedendo(v * 1.3, p); },
  arrancaPorta: e => { const [v, p] = perto(e.armario); som.rasgo(Math.max(0.15, v), p); setTimeout(() => som.portaCai(v, lado(e.queda)), 850); },
  batendo: () => { const s = jogo.sentinela, no = false; if (s.estado === 'abrir') return; [300, 1100, 1900].forEach(t => setTimeout(() => modo === 'jogo' && s.batendo > 0 && (no ? som.arrombaArmario(lado(s)) : som.murro(lado(s))), t)); },
  avistou: e => { const s = jogo.sentinela; e.grito ? som.grito(jogo.distancia(s), lado(s)) : som.avistou(); avisar('ELE TE VIU', 'erro', 1.6); },
  perdeu: () => avisar('Ele perdeu você de vista...', '', 2.5),
  forcando: e => { [200, 1250, 2300].forEach(t => setTimeout(() => { if (modo !== 'jogo' || !jogo.sentinela.forcando) return; const [v, p] = perto(e.porta); som.metalCedendo(v * 1.2, p); }, t)); },
  arrombou: e => som.porta(lado(e.porta)),
  atordoou: () => som.desligar(),
  reiniciou: () => avisar('O Dog levantou.', 'erro'),
  // ---- Perseguição longa, estantes e voz
  furia: e => { const [v, p] = perto(); som.furia(v, p, e.nivel); avisar(['Ele está ficando furioso. Quebre a linha de visão!', 'Ele está mais rápido que você!', 'FÚRIA TOTAL. ESCONDA-SE!'][e.nivel - 1], 'erro', 2.5); },
  estanteCaindo: e => { const [v, p] = perto(e.estante); som.estanteRange(v, p); }, estanteCaiu: e => { const [v, p] = perto(e.estante); som.estanteCai(v, p); },
  estanteGolpe: e => { const [v, p] = perto(e.estante); som.estanteGolpe(v, p); }, estanteQuebrada: e => { const [v, p] = perto(e.estante); som.estanteCai(v * 0.9, p); som.rosnado(v, p, 52, 1); },
  esmagado: () => { const [v, p] = perto(); som.dor(v, p); avisar('Acertou em cheio! Fuja enquanto ele levanta.', 'ok', 2.5); }, escala: () => som.maoDuto(),
  // ---- Estrategista: ciladas, escalada e distrações (a distração não avisa que é uma)
  ciladaArmada: e => { const [v, p] = perto(e); som.cabo(v, p); }, ciladaSolta: () => { som.cabo(0.8, 0); avisar('Cilada desarmada.', 'ok', 2); },
  ciladaPegou: () => { som.ciladaDispara(); avisar(dicaCilada ? 'Cilada! Ele sabe onde você está.' : 'CILADA! Ele sabe onde você está. Agachado você passa por cima do cabo.', 'erro', 4.5); dicaCilada = true; },
  escalou: () => { const [v, p] = perto(); som.garra(v, p); }, garraTeto: () => { const [v, p] = perto(); som.garraTeto(v * 1.2, p); },
  despencou: () => { const [v, p] = perto(); som.desaba(v, p); som.dor(v, p); avisar('Ele despencou do teto. CORRA!', 'ok', 2.5); },
  ouviuVoz: () => { const [v, p] = perto(); som.rosnado(Math.max(0.25, v), p, 48, 1.3); avisar(dicaMic ? 'Ele ouviu a sua voz.' : 'Ele ouviu a sua voz! Fique em silêncio.', 'erro', 3); dicaMic = true; },
  semBateria: () => avisar('A lanterna morreu.', 'erro'),
  alarme: () => { som.alarme(); avisar('ALARME! Ele sabe onde você está. Saia!', 'erro', 5); },
  morte: () => {
    const j = jogo.jogador; if (j.escondido) { const e = j.escondido; if (!e.quebrado) { j.x = e.entrada.x; j.z = e.entrada.z; } j.escondido = null; } // sem a porta, o bote é ali dentro mesmo
    $('causa').textContent = j.duto?.pego === 'grade' ? 'Ele estava esperando do outro lado da grade.' : j.duto ? 'Ele vinha pelo mesmo duto. Não tinha para onde fugir.' : 'Segmentation fault (core dumped)';
    document.body.classList.remove('jogando'); modo = 'morte'; susto = SUSTO; salvarCerebro(); salvarPartida(); fecharTerminal(); teclas.clear(); som.respirar(0, 0, 0); $('legenda').style.opacity = 0; som.susto(opcoes.calmo); som.setTensao(0); },
  venceu: () => {
    modo = 'fim'; apagarPartida(); salvarCerebro(); fecharTerminal(); som.respirar(0, 0, 0); som.setTensao(0); som.ok();
    const t = Math.round(jogo.tempo), melhor = +ler('gdr.linux.tempo') || Infinity;
    guardar('gdr.linux.livre', '1'); if (rede) { $('resultado').textContent = `O grupo escapou em ${Math.floor(t / 60)}min ${String(t % 60).padStart(2, '0')}s · Recomeços ${jogo.mortes}`; mostrar('fim'); document.exitPointerLock?.(); return; }
    if (t < melhor) guardar('gdr.linux.tempo', t);
    const f = s => `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s`;
    $('resultado').textContent = `Tempo ${f(t)} · Mortes ${jogo.mortes}${t < melhor ? ' · Novo recorde!' : ` · Recorde ${f(melhor)}`}`;
    mostrar('fim'); document.exitPointerLock?.();
  },
};

function hud() {
  const j = jogo.jogador, n = jogo.pegos();
  $('linhaMic').hidden = !mic.ligado; if (mic.ligado) { $('mic').style.width = `${mic.nivel * 100}%`; $('mic').classList.toggle('baixo', mic.nivel > 0.04); }
  $('bateria').style.width = `${j.bateria * 100}%`; $('bateria').classList.toggle('baixo', j.bateria < 0.15);
  const nivelC = ['', 'leve', 'forte', 'INSUPORTÁVEL'][j.estagio]; $('linhaCheiro').hidden = j.cheiro < 4; $('nomeCheiro').textContent = nivelC ? `medo ${nivelC}` : 'medo'; $('cheiro').style.width = `${j.limites ? Math.min(100, j.cheiro / j.limites[2] * 100) : 0}%`; $('cheiro').className = `n${j.estagio}`;
  $('frags').textContent = `senha root ${n}/${jogo.fragmentos.length}`;
  $('objetivo').textContent = j.caido ? 'Caído: espere um amigo' : rede && jogo.alarme ? 'FUJAM juntos pela porta-11' : !jogo.sentinela.desperta ? 'Abra a porta-01' : jogo.alarme ? 'FUJA pela porta-11' : n < jogo.fragmentos.length ? 'Encontre os fragmentos da senha (use ls)' : 'Abra a porta-11 com o seu script (cat prova.txt)';
  const T = j.duto; $('tunel').style.opacity = !T ? Math.max(0, 1 - (jogo.tempo - j.saiuDuto) / 0.45) : T.t < 0.3 ? T.t / 0.3 : T.fim ? T.fim / 0.25 : Math.max(0, 1 - (T.t - 0.3) / 0.45);
  const { armario, porta: p, interruptor: q, duto: v, estante, cilada } = jogo.alvoDeUso(), usar = toque ? 'USAR' : '[E]';
  const sos = grupo && !j.caido && !j.escondido && !j.duto && grupo.caidoPerto();
  $('dica').textContent = jogo.semSaida(j.escondido) || j.caido ? '' : j.socorro ? `Levantando ${'█'.repeat(Math.ceil(j.socorro.t / AJUSTES.grupo.socorro * 8))} não se mexa` : sos && !j.agarrado ? `${usar} levantar ${sos.nome}` : j.agarrado ? `${usar} ${'█'.repeat(Math.ceil(j.agarrado.forca * 5))} SOLTE-SE` : terminalAberto ? '' : T ? (toque ? 'puxe para trás: voltar' : '[S] voltar') : v ? (jogo.mundo.dutoLivre(v.d) ? `${usar} entrar no duto → ${v.d.pontas[1 - v.de].nome}${jogo.sentinela.duto?.d === v.d ? ' · ALGO BATE LÁ DENTRO' : ''}` : `grade parafusada → ${v.d.pontas[1 - v.de].nome}`) : j.conserto ? `religando ${Math.round(j.conserto.t / 3.5 * 100)}%` : j.escondido ? `${usar} sair do armário` : cilada ? `${usar} desarmar a cilada` : estante ? `${usar} derrubar a estante` : q ? (!q.lampadas.some(l => l.inteira) ? 'lâmpada em cacos' : !q.fio ? `${usar} religar o fio` : `${usar} ${q.ligado ? 'apagar' : 'acender'} a luz`) : armario ? `${usar} esconder no armário` : !p ? '' : jogo.destrancada(p) ? `${usar} ${p.aberta ? 'fechar' : 'abrir'} ${p.nome}` : `${toque ? 'TERMINAL' : '[T] terminal'} · ${p.nome} trancada`;
  if (performance.now() > fimAviso) $('aviso').style.opacity = 0;
  if (performance.now() > fimLegenda) $('legenda').style.opacity = 0;
  if (performance.now() > fimSala) $('sala').style.opacity = 0;
  document.body.classList.toggle('escondido', !!j.escondido && !j.escondido.quebrado);
  if (painel) {
    const C = jogo.cerebro, s = jogo.sentinela, m = jogo.mente, D = jogo.diretor, pc = v => `${Math.round(v * 100)}%`;
    $('painel').textContent = !s.desperta ? 'DOG\ndormindo' : `DOG  ${s.estado}\ntática   ${C.tatica}${C.passo ? ` > ${C.passo.tipo} (${C.passoI + 1}/${C.plano.length})` : ''}\nemoção   ${C.emocao}\nvigor    ${pc(C.vigor)} (fase ${C.fase})\npensa    ${C.pensamento || '...'}${C.alerta ? `\nsuperv.  ${C.alerta}` : ''}\nhábitos  esconde ${pc(D.perfil.habitoEsconder)} · corre ${pc(D.perfil.habitoCorrer)} · kill ${pc(D.perfil.habitoAtirar)}\nDIRETOR  ${D.fase} · tensão ${pc(D.tensao)} · pressão ${D.pressao.toFixed(2)}`;
    { const M = C.crenca.concluir(), nome = id => SALAS.find(q => q.id === id)?.nome || '?', E = jogo.estrategista, f = Object.entries(D.perfil.fugas).sort((a, b) => b[1] - a[1])[0]; $('painel').textContent += `\n\nMAPA MENTAL (onde ele ACHA que você está)\n${Object.entries(M.salas).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `  ${pc(v)} ${nome(k)}`).join('\n')}${M.chance > 0.08 ? `\n  ${pc(M.chance)} dentro de um armário de ${nome(jogo.salaDe(M.armario.entrada))}` : ''}\nPLANO    ${E.texto || 'observando'}\nsua fuga preferida: ${f ? { estante: 'estantes', armario: 'armários', duto: 'dutos', lanterna: 'lanterna', luz: 'luz de sala' }[f[0]] : 'ainda não sabe'} · sua frustração ${pc(D.frustra)}`; }
    $('painel').textContent += `\n\nARQUITETO ${s.estado}${jogo.arquiteto.acao ? ` > ${jogo.arquiteto.acao.nome} (${jogo.arquiteto.acao.i + 1}/${jogo.arquiteto.acao.passos.length})` : ''}\nseu cheiro ${Math.round(j.cheiro)} s, estágio ${j.estagio}${j.limites ? ` (limites ${j.limites.map(Math.round).join('/')})` : ''}\nraiva ${pc(C.E.raiva)} · medo ${pc(C.E.medo)} · frustração ${pc(C.E.frustracao)}${jogo.arquiteto.opcoes.slice(0, 4).map(o => `\n  ${o.nota.toFixed(2)}  ${o.nome}`).join('')}\n\nIA       ${consultor.situacao}${consultor.provedor ? ` [${consultor.provedor}]` : ''}${consultor.pedindo ? ' · consultando' : ''}${consultor.fala ? `\n  "${consultor.fala}"` : ''}\n\nVOCÊ     ${m.perigo} · ${INTENCOES[m.intencao]}\ncoração  ${Math.round(m.bpm)} bpm · pânico ${pc(m.panico)}\nestresse ${pc(m.estresse)} · coragem ${pc(m.coragem)}${m.conflito ? `\ncorpo    ${m.conflito}` : ''}${j.escondido ? `\nar       ${pc(m.ar)}${m.prende ? ' (prendendo)' : ''}` : ''}`;
  }
}
function sons(dt) {
  const j = jogo.jogador, s = jogo.sentinela, d = jogo.distancia(s);
  if (j.andando && !j.agachado) { tempoPassos -= dt * j.andando; if (tempoPassos <= 0) { tempoPassos = 1.6; som.passo(j.correndo); } }
  if (s.vel && !s.forro && !(s.y > 1)) { tempoRobo -= dt * s.vel; if (tempoRobo <= 0) { tempoRobo = s.vel > 3.1 ? 1.65 : 1.2; som.passoBicudo(d, lado(s), s.passoVol); } }
  const medo = !s.desperta || s.estado === 'atordoada' ? 0 : s.estado === 'perseguir' || s.estado === 'abrir' ? 1 : s.oculto ? 0 : Math.max(0, 1 - d / 16) * 0.65;
  som.setTensao(medo);
  const m = jogo.mente; som.respirar(dt, m.respiracao, m.respHz);
  $('medo').style.opacity = Math.max(medo * 0.7, m.panico * 0.8) * (opcoes.calmo ? 0.8 : 0.78 + 0.22 * m.pulso);
  if ((tempoSalvar += dt) > 30) salvarCerebro();
}

// Com a porta sendo arrancada, o olhar de quem está dentro vai para ela.
function olharParaPorta(dt) {
  const j = jogo.jogador, s = jogo.sentinela, e = j.escondido; if (!e || s.arranque?.e !== e || s.anim !== 'arrancar' || s.fase < 0.3) return;
  const c = Math.atan2(e.dx, e.dz), k = Math.min(1, dt * 5); j.yaw += Math.atan2(Math.sin(c - j.yaw), Math.cos(c - j.yaw)) * k; j.pitch += (0.06 - j.pitch) * k;
}
// ---- Sala: painel do menu, lista de jogadores e passos dos amigos
// Escolha do personagem: na sala cada um é de uma pessoa só.
for (const [i, p] of PERSONAGENS.entries()) {
  const b = document.createElement('button'), f = new Image(), n = document.createElement('span'); b.type = 'button'; f.src = `jogadores/${p.id}.webp?v=104`; f.alt = ''; f.width = 600; f.height = 800; n.textContent = p.nome; b.append(f, n); $('fotos').append(b);
  b.onclick = () => { quero = i; guardar('gdr.quem', p.id); if (grupo) grupo.jogarCom(i); elenco(); };
}
function elenco() {
  const eu = grupo ? grupo.quem.get(grupo.id) ?? -1 : quero; [...$('fotos').children].forEach((b, i) => { const d = grupo?.donoDe(i), outro = d !== undefined && d !== grupo?.id; b.setAttribute('aria-pressed', i === eu); b.disabled = outro && grupo.firmes.has(d); b.lastChild.textContent = PERSONAGENS[i].nome + (i === eu ? ' · você' : outro ? ` · jogador ${d + 1}` : ''); });
}
const listar = () => {
  elenco();
  const todos = rede ? [{ id: rede.id, nome: `${grupo.nome(rede.id)} (você)` }, ...grupo.amigos.values()].sort((a, b) => a.id - b.id) : [], no = todos.filter(a => grupo.caidos.has(a.id)).map(a => a.nome);
  $('jogadores').textContent = todos.map(a => a.nome + (a.id === 0 ? ' · criou a sala' : '')).join('\n'); $('grupo').textContent = rede ? `sala ${rede.codigo} · ${todos.length} na partida${no.length ? `\nCAÍDO: ${no.join(', ')}` : ''}` : '';
};
if (urlSalas) { $('coop').hidden = false; if (!rede) { $('amigos').hidden = false; $('telaCoop').querySelector('.miolo').append($('coop')); } }
$('erroSala').textContent = erroSala; if (erroSala) { history.replaceState(null, '', location.pathname); menus.abrir('telaCoop'); }
$('criarSala').onclick = () => irPara('nova'); $('sairSala').onclick = () => { rede?.sair(); irPara(''); };
$('entrarSala').onsubmit = e => { e.preventDefault(); const c = limparCodigo($('codigo').value); if (c.length === 6) irPara(c); else $('erroSala').textContent = 'O código tem 6 letras.'; };
$('codigo').oninput = e => { e.target.value = limparCodigo(e.target.value); };
if (rede) {
  $('semSala').hidden = true; $('comSala').hidden = $('grupo').hidden = false; $('codigoSala').textContent = rede.codigo; $('amigos').hidden = true; $('menu').querySelector('h1').textContent = 'SALA ABERTA';
  $('copiar').onclick = async () => { const u = new URL(location.href); u.search = `?sala=${rede.codigo}`; try { await navigator.clipboard.writeText(u.href); $('copiar').textContent = 'Convite copiado'; } catch { $('copiar').textContent = u.href; } };
  const caiu = texto => { $('erroSala').textContent = texto; $('estadoSala').textContent = ''; if (modo === 'jogo') { pausar(); document.exitPointerLock?.(); } $('jogar').hidden = true; };
  grupo.fora = true; grupo.aoMudar = (o, a) => { listar(); if (o === 'vida') { bote = 0; if (modo === 'jogo') avisar('O processo reiniciou. Portas destrancadas e fragmentos foram mantidos.', 'ok', 4); return; } if (o === 'quem') return; if (o === 'pronto') { $('estadoSala').textContent = ''; return; } $('estadoSala').textContent = ''; if (modo === 'jogo') { avisar(o === 'entrou' ? `${a.nome} entrou.` : `${a.nome} saiu.`, o === 'entrou' ? 'ok' : '', 3); } };
  grupo.aoRecusar = t => { rede.sair(); caiu(t); }; rede.aoFechar = () => caiu('Quem criou a sala saiu. A partida acabou.');
  $('estadoSala').textContent = rede.anfitriao ? 'Mande o código para um amigo. Ele pode entrar a qualquer momento.' : 'Conectando...';
  rede.ligar().catch(e => caiu(e.message));
  // Aba escondida: o navegador para de desenhar, mas a partida dos outros depende desta. Um relógio à parte mantém o mundo andando.
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); let ult = performance.now();
  w.onmessage = () => { const t = performance.now(), dt = Math.min(0.5, (t - ult) / 1000); ult = t; if (!document.hidden || !['menu', 'jogo', 'pausa'].includes(modo)) return; for (let r = dt; r > 0.001; r -= 0.05) mundoGrupo(Math.min(0.05, r)); escoar(); };
}
listar();
function passosAmigos(dt) { for (const a of jogo.outros) { if (a.agachado || a.vel < 0.4 || a.escondido >= 0 || a.duto) continue; if ((a.passo = (a.passo ?? 1) - a.vel * dt) <= 0) { a.passo = 1.6; som.passoAmigo(jogo.distancia(a), lado(a), a.correndo); } } }
let bote = 0; // susto de quem foi pego, no cooperativo
function mundoGrupo(dt, entrada = {}) { grupo.fora = modo === 'menu'; grupo.tick(dt); if (cena?.dog) { jogo.atualizar(dt, entrada); if (grupo.presa) grupo.com(grupo.presa, () => consultor.tick(dt)); } }
function escoar() {
  for (const e of jogo.eventos.splice(0)) {
    grupo?.contar(e);
    if (grupo?.alheio(e)) { if (e.tipo === 'avistou') { const s = jogo.sentinela; if (e.grito) som.ctx && som.grito(jogo.distancia(s), lado(s)); if (modo === 'jogo' && bote <= 0) avisar(`Ele viu ${grupo.nome(e.para)}!`, 'erro', 1.8); } else if (e.tipo === 'agarrou' && modo === 'jogo') avisar(`Ele agarrou ${grupo.nome(e.para)}!`, 'erro', 2.5); }
    else if (som.ctx || !grupo) reagir[e.tipo]?.(e);
    cena.efeitos.evento(e); if (e.tipo === 'gradeDuto') cena.tunel.abrir(e.ponta); if (e.tipo === 'arrancaPorta') cena.arrancar(e.armario);
  }
}
let antes = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const real = (agora - antes) / 1000, dt = Math.min(0.05, real); antes = agora;
  if (rede && modo === 'menu') mundoGrupo(dt);
  if (modo === 'jogo' || (rede && modo === 'pausa')) {
    jogo.jogador.terminal = terminalAberto;
    const k = c => teclas.has(c), livre = !terminalAberto && modo === 'jogo';
    const entrada = livre && !jogo.jogador.caido ? {
      frente: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) + virtual.frente,
      lado: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + virtual.lado,
      correr: k('ShiftLeft') || k('ShiftRight') || virtual.correr,
    } : {};
    if (rede) mundoGrupo(dt, entrada); else { jogo.atualizar(dt, entrada); consultor.tick(dt); }
    olharParaPorta(dt); sons(dt);
    if (rede) passosAmigos(dt); hud(); if (real < 0.5) cena.ajustarQualidade(real);
  }
  if (modo !== 'jogo') document.body.classList.remove('escondido');
  if (modo === 'morte' && susto > 0) {
    // Vira a câmera para o rosto dele antes da tela de morte.
    const j = jogo.jogador, s = jogo.sentinela;
    if (j.duto) { j.yaw = j.pitch = 0; s.dir = 0; s.vel = 0; $('tunel').style.opacity = 0; if ((susto -= dt) <= 0) { mostrar('morte'); document.exitPointerLock?.(); } }
    else { if (Math.hypot(s.x - j.x, s.z - j.z) < 0.3) { s.x = j.x - Math.sin(j.yaw); s.z = j.z - Math.cos(j.yaw); }
    const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz) || 1;
    j.yaw = Math.atan2(-dx, -dz); j.pitch = 0.04 + (opcoes.calmo ? 0 : (Math.random() - 0.5) * 0.06); j.andando = 0; j.agachado = false;
    s.dir = Math.atan2(-dx, -dz); s.vel = 0; s.x = j.x + dx / d * 0.9; s.z = j.z + dz / d * 0.9;
    if ((susto -= dt) <= 0) { mostrar('morte'); document.exitPointerLock?.(); } }
  }
  ouvirMic(dt); escoar(); let falso = null;
  if (bote > 0 && modo !== 'fim') { bote -= dt; const j = jogo.jogador, y = j.yaw; falso = Object.assign(Object.create(jogo.sentinela), { x: j.x - Math.sin(y) * 0.9, z: j.z - Math.cos(y) * 0.9, y: 0, dir: y, vel: 0, anim: '', estado: 'perseguir', desperta: true, forro: false, duto: null, oculto: false, braco: null, soco: null, forcando: 0, batendo: 0, gritando: 0 }); if (bote <= 0) avisar('Você caiu. Espere um amigo te levantar.', 'erro', 6); }
  cena.desenhar(modo === 'pausa' && !rede ? 0 : dt, agora / 1000, { calmo: opcoes.calmo, susto: modo === 'morte' || !!falso, falso });
}
if (cena) requestAnimationFrame(quadro);
if (new URLSearchParams(location.search).has('debug')) window.__gdr = { mic, get opcoes() { return menus; }, get jogo() { return jogo; }, get cena() { return cena; }, get modo() { return modo; }, rodar, rede, grupo };
