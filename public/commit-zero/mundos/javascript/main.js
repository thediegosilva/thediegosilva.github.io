import { AULAS, PROVA, COMANDOS } from './niveis.js?v=104';
import { CenaCupula } from './cena.js?v=104';
import { Audio3D } from '../linux/audio.js?v=104';
import { criarEditor } from '../estudo/editor.js?v=104';
import { criarCurso } from '../estudo/curso.js?v=104';
import { criarMenus } from '../menu/menu.js?v=104';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), toque = matchMedia('(pointer: coarse)').matches || Q.has('toque'); document.body.classList.toggle('toque', toque);
const som = new Audio3D(), FIM = AULAS.length, curso = criarCurso({ chave: 'javascript', AULAS, prova: 'Enfrentar o Sentinela', abrir: (i, k) => { abrir(i, k); entrar(); } }), NORMAL = { pulo: 2, velocidade: 5, gravidade: 30 };
let modo = 'menu', a = 0, p = 0, nivel, cena, estado = null, acabou = false, logs = [], rodando = false;
const RE = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?|`(?:[^`\\]|\\.)*`?)|(___)|\b(async|await|break|case|catch|class|const|continue|default|do|else|false|finally|for|function|if|in|let|new|null|of|return|switch|this|throw|true|try|typeof|undefined|var|while)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)(?=\()/g;
const editor = criarEditor({ RE, recuo: 2, abre: /[{([]\s*(\/\/.*)?$/, fecha: /[})\]]/, comandos: COMANDOS, aoMudar: () => { if (acabou) { acabou = false; botao(); } }, atalhos: [['⇥', '  '], ['{ }', '{}', 1], ['( )', '()', 1], ['=>', ' => '], ['=', ' = '], ['===', ' === '], [';', ';'], ["' '", "''", 1], ['.', '.'], ['[ ]', '[]', 1]] }), { marcar, pintar } = editor;
const id = () => curso.id(a, p), escrevendo = () => document.activeElement === $('codigo');
const menus = criarMenus({
  toque, ajustes: ['brilho', 'tela', 'volume', 'calmo'], continuar: () => entrar(), aoMudar: (k, v) => { if (k === 'volume') som.setVolume(v); },
  pausa: { selo: 'A CÚPULA', itens: [
    { nome: 'Continuar', desc: 'Volta ao jogo.', acao: () => entrar() }, { nome: 'Aulas', desc: 'Escolha outra aula ou a prova.', acao: () => menus.abrir('aulas') }, { nome: 'Como jogar', desc: 'Como jogar e escrever o código.', acao: () => menus.abrir('como') }, { nome: 'Opções', desc: 'Vídeo, áudio e acessibilidade.', acao: () => menus.abrir('opcoes') },
    { nome: 'Sair para o mapa', desc: 'Seu código e as aulas feitas ficam salvos.', acao: () => { location.href = '../../#javascript'; } }] },
}), opcoes = menus.valores;
let quem = 'anne'; try { const q = localStorage.getItem('gdr.quem'); if (['anne', 'lucas', 'zoe', 'mike'].includes(q)) quem = q; } catch { /* modo privado */ }
try { cena = new CenaCupula($('jogo'), $('regua'), { leve: toque, quem }); } catch (e) { console.error(e); $('semWebgl').hidden = false; $('jogar').hidden = true; }

// ---- O mundo, num operário à parte. Um passo por quadro: só pede o próximo quando o anterior chegou.
let operario, vivo = false, livre = true, esperou = 0, n = 0;
function ligar() {
  vivo = false; operario = new Worker(new URL('operario.js?v=104', import.meta.url), { type: 'module' }); operario.onerror = e => { console.error(e.message); avisar('O jogo não carregou. Recarregue a página.', 'erro'); };
  operario.onmessage = ({ data: d }) => { vivo = true; if (d.n !== n) return; livre = true; esperou = 0; estado = d.e; estado.sent = rodando && !!nivel.mapa.sentinela; if (d.abriu) cena?.montar(estado, d.saida); else cena?.mostrar(estado); placar(); d.ev.forEach(evento); };
}
function pedir(m) { n++; livre = false; esperou = 0; operario.postMessage({ ...m, n }); }
const mandar = codigo => pedir({ t: 'abrir', a, p, codigo });
function rodar() {
  som.iniciar(); som.tecla(); acabou = false; logs = []; rodando = true; botao(); marcar(null); guardarCodigo(); falar('', ''); avisar(''); mandar($('codigo').value); jogar();
}
function evento(v) {
  cena?.evento(v, opcoes.calmo); const t = v.tipo;
  if (t === 'log') { logs.push(v.texto); falar(logs.slice(-60).join('\n'), $('saida').className); } else if (t === 'pulo') som.batida(300, 0.13, 0.12, 0, 'triangle', 560); else if (t === 'pisou') som.passo(false); else if (t === 'moeda') som.batida(880, 0.16, 0.2, 0, 'triangle', 1320); else if (t === 'criou') som.batida(500, 0.07, 0.07, 0, 'triangle', 640);
  else if (t === 'caiu') { som.batida(170, 0.3, 0.3, 0, 'sawtooth', 60); if (!rodando && estado.mortes % 3 === 2) avisar('Do jeito que está não dá para passar. Mude a regra no código e aperte Rodar.'); }
  else if (t === 'abriu') { som.ok(); avisar('A porta abriu!', 'ok'); } else if (t === 'negou') { som.negado(); avisar(v.texto, 'erro'); } else if (t === 'regra') { som.negado(); avisar(`O Sentinela mudou a regra: ${v.nome}`, 'erro'); }
  else if (t === 'erro') { rodando = false; som.negado(); marcar(v.linha || null, 'ruim'); const l = v.linha ? `Linha ${v.linha}: ` : ''; falar([...logs, `${l}${v.motivo || v.dica || ''}`, v.erro].filter(Boolean).join('\n'), 'erro'); avisar(v.motivo || v.dica || 'O programa deu erro. Veja a linha marcada.', 'erro'); }
  else if (t === 'venceu') concluir();
}
function concluir() {
  som.ok(); curso.concluir(id()); if (nivel.prova) return setTimeout(() => { modo = 'fim'; const f = curso.falta(); $('resultado').textContent = `Seu programa desfez cada regra do Sentinela e abriu a porta, sem ajuda. Isso é programar.${f ? ` Ainda há ${f} passos de aula para fazer.` : ' Você completou o curso inteiro.'}`; menus.mostrar('fim'); }, 1400);
  acabou = true; botao(); avisar(toque ? 'Passou! Toque em Próximo.' : 'Passou! Aperte Enter.', 'ok'); falar([...logs, 'Passou.'].join('\n'), 'ok');
}
const proximo = () => { const [i, k] = p < 2 ? [a, p + 1] : [a + 1, 0]; abrir(i, k); if (!toque) $('codigo').focus(); };
function botao() { $('rodar').textContent = acabou ? 'Próximo' : 'Rodar'; } $('rodar').onclick = () => (acabou ? proximo() : rodar());
// ---- Fase
function abrir(i, k) {
  a = Math.min(i, FIM); p = a === FIM ? 0 : k; nivel = a === FIM ? PROVA : AULAS[a].passos[p]; acabou = rodando = false; logs = []; botao(); $('onde').textContent = a === FIM ? 'Prova final, sem ajuda' : `Aula ${a + 1} de ${FIM}: ${AULAS[a].nome} · passo ${p + 1} de 3`; $('titulo').textContent = nivel.titulo; $('texto').textContent = nivel.texto;
  $('codigo').value = curso.rascunho(id()) ?? nivel.codigo; pintar(); marcar(null); falar(nivel.codigo ? '' : 'Escreva seu programa acima e aperte Rodar.', ''); avisar(''); $('bDica').hidden = !nivel.dica && !nivel.codigo.includes('___'); mandar();
}
function jogar() { $('jogo').focus({ preventScroll: true }); } function entrar() { modo = 'jogo'; som.iniciar(); som.pausar(false); menus.mostrar(null); cena?.enquadrar(); jogar(); }
$('jogar').onclick = () => { abrir(...curso.proxima()); entrar(); }; $('deNovo').onclick = () => { abrir(FIM, 0); entrar(); }; $('bPausa').onclick = () => { modo = 'pausa'; soltar(); guardarCodigo(); som.pausar(true); menus.mostrar('pausa'); };
$('bZerar').onclick = () => { curso.guardar(id(), null); abrir(a, p); }; $('bDica').onclick = () => falar(nivel.dica || 'Leia o texto da aula de novo: o que falta no ___ está nele.', '');
const guardarCodigo = () => curso.guardar(id(), $('codigo').value !== nivel.codigo ? $('codigo').value : null);
function falar(t, c) { $('saida').textContent = t; $('saida').className = c; $('saida').scrollTop = 1e6; } function avisar(t, c = '') { $('aviso').textContent = t; $('aviso').className = c; }
let visto = ''; function placar() {
  const r = estado.r, f = v => String(Math.round(v * 10) / 10), t = Object.entries(NORMAL).map(([k, v]) => `<span class="${r[k] === v ? '' : estado.sent ? 'ruim' : 'mudou'}">${k} <b>${f(r[k])}</b></span>`).join(''); if (t !== visto) $('regras').innerHTML = visto = t;
  const o = `x ${Math.round(estado.j[0])}  y ${Math.max(0, Math.round(estado.j[1]))}`; if ($('onde2').textContent !== o) $('onde2').textContent = o; const d = escrevendo() ? 'Escrevendo. Esc volta ao jogo.' : '← → correr · Espaço pular · E editar'; if ($('foco').textContent !== d) $('foco').textContent = d;
}
// ---- Controles
const aperta = new Set(); let pulso = false; const soltar = () => { aperta.clear(); pulso = false; document.querySelectorAll('#toques .on').forEach(b => b.classList.remove('on')); };
const TECLAS = { ArrowLeft: 'E', KeyA: 'E', ArrowRight: 'D', KeyD: 'D', Space: 'P', ArrowUp: 'P', KeyW: 'P' }, press = q => { if (q === 'P' && !aperta.has('P')) pulso = true; aperta.add(q); };
addEventListener('keydown', e => {
  if (modo !== 'jogo') return; if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return $('rodar').click(); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return escrevendo() ? jogar() : $('bPausa').click(); } if (![document.body, $('jogo')].includes(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return;
  const q = TECLAS[e.code]; if (q) { e.preventDefault(); if (!e.repeat) press(q); } else if (e.code === 'KeyE') { e.preventDefault(); soltar(); $('codigo').focus(); } else if (e.code === 'KeyR' && !e.repeat) rodando || acabou ? rodar() : mandar(); else if (e.key === 'Enter' && acabou && !e.repeat) { e.preventDefault(); proximo(); }
}, true);
addEventListener('keyup', e => { const q = TECLAS[e.code]; if (q) aperta.delete(q); }); addEventListener('blur', soltar); $('codigo').addEventListener('focus', soltar);
for (const [b, q] of [['tE', 'E'], ['tD', 'D'], ['tP', 'P']]) { const el = $(b), larga = () => { aperta.delete(q); el.classList.remove('on'); }; el.addEventListener('pointerdown', e => { e.preventDefault(); if (escrevendo()) $('codigo').blur(); el.setPointerCapture(e.pointerId); press(q); el.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, larga); el.oncontextmenu = e => e.preventDefault(); }
// O objeto da plataforma embaixo do mouse (ou do dedo), escrito como no código.
const olhar = e => { const r = $('jogo').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, q = modo === 'jogo' && cena?.w ? cena.achar(x, y) : null, o = $('objeto'); o.hidden = !q; if (!q) return; const f = v => Math.round(v * 10) / 10; o.textContent = `{ ${q[7] ? `nome: '${q[7]}', ` : ''}x: ${f(q[1])}, y: ${f(q[2])}, largura: ${f(q[3])}, cor: '${q[5]}', solida: ${!!q[6]} }`; o.style.left = `${Math.max(4, Math.min(x + 14, r.width - 326))}px`; o.style.top = `${Math.max(4, y - 62)}px`; };
$('jogo').addEventListener('pointermove', olhar); $('jogo').addEventListener('pointerdown', olhar); $('jogo').addEventListener('pointerleave', () => { $('objeto').hidden = true; });

addEventListener('resize', () => cena?.enquadrar()); new ResizeObserver(() => cena?.enquadrar()).observe($('area')); addEventListener('pagehide', () => nivel && guardarCodigo()); document.addEventListener('visibilitychange', () => { if (document.hidden) soltar(); });
const [i0, k0] = curso.proxima(); $('jogar').textContent = curso.feitas.size ? (i0 === FIM ? 'Ir para a prova' : `Continuar: aula ${i0 + 1}`) : 'Começar'; som.setVolume(opcoes.volume); curso.pintar(); ligar(); abrir(i0, k0); menus.focar($('jogar'));
let antes = performance.now(); function laco(t) {
  requestAnimationFrame(laco); const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
  if (!livre && (esperou += dt) > (vivo ? 2.5 : 20)) { const foi = vivo; operario.terminate(); ligar(); rodando = false; mandar(); if (foi) { avisar('Seu programa travou e foi parado. Algum laço não termina?', 'erro'); som.negado(); } }
  else if (livre && modo === 'jogo') { const lado = (aperta.has('D') ? 1 : 0) - (aperta.has('E') ? 1 : 0); pedir({ t: 'tick', dt, tecla: { lado, pular: aperta.has('P') || pulso } }); pulso = false; }
  cena?.desenhar(dt, opcoes.calmo);
} requestAnimationFrame(laco);
if (Q.has('debug')) window.__js = { abrir, rodar, get estado() { return estado; }, get acabou() { return acabou; }, get vivo() { return vivo; }, cena, curso };
