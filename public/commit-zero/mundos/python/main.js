import { AULAS, PROVA, COMANDOS } from './niveis.js?v=105';
import { CenaCobra } from './cena.js?v=105';
import { Audio3D } from '../linux/audio.js?v=105';
import { criarEditor } from '../estudo/editor.js?v=105';
import { criarCurso } from '../estudo/curso.js?v=105';
import { criarMenus } from '../menu/menu.js?v=105';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), toque = matchMedia('(pointer: coarse)').matches || Q.has('toque'); document.body.classList.toggle('toque', toque);
const som = new Audio3D(), FIM = AULAS.length, curso = criarCurso({ chave: 'python', AULAS, prova: 'Enfrentar a serpente gigante', abrir: (i, k) => { abrir(i, k); entrar(); } }), { feitas, proxima } = curso;
const RE = /(#[^\n]*)|('(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?)|(___)|\b(and|as|break|continue|def|elif|else|except|False|for|from|if|import|in|is|not|None|or|pass|return|True|try|while|with|class|finally|lambda|raise)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)(?=\()/g;
const editor = criarEditor({ RE, recuo: 4, abre: /:\s*(#.*)?$/, comandos: COMANDOS, aoMudar: () => { if (acabou) { acabou = null; botao(); } }, atalhos: [['⇥', '    '], [':', ':'], ['( )', '()', 1], ["' '", "''", 1], ['=', ' = '], ['==', ' == '], ['andar', "andar('')", 2], ['olhar', "olhar('')", 2], ['[ ]', '[]', 1]] }), { marcar, pintar } = editor;
let modo = 'menu', a = 0, p = 0, nivel, cena, resultado = null, ve = 0, quadro = 0, tocando = false, acabou = null, pedido = 0, dicas = 0;
const id = () => curso.id(a, p);
const menus = criarMenus({
  toque, ajustes: ['brilho', 'tela', 'volume', 'calmo'], continuar: () => entrar(), aoMudar: (k, v) => { if (k === 'volume') som.setVolume(v); },
  pausa: { selo: 'TORRE DA SERPENTE', itens: [
    { nome: 'Continuar', desc: 'Volta ao seu código.', acao: () => entrar() }, { nome: 'Aulas', desc: 'Escolha outra aula ou a prova.', acao: () => menus.abrir('aulas') }, { nome: 'Como jogar', desc: 'Como escrever e rodar o código.', acao: () => menus.abrir('como') }, { nome: 'Opções', desc: 'Vídeo, áudio e acessibilidade.', acao: () => menus.abrir('opcoes') },
    { nome: 'Sair para o mapa', desc: 'Seu código e as aulas feitas ficam salvos.', acao: () => { location.href = '../../#python'; } }] },
}), opcoes = menus.valores;
try { cena = new CenaCobra($('jogo'), { leve: toque }); } catch (e) { console.error(e); $('semWebgl').hidden = false; $('jogar').hidden = true; }

// ---- O Python, num operário à parte. Se o código travar por 8 s, ele é trocado por um novo.
let operario, vivo = false, espera = null;
function ligar() {
  vivo = false; botao(); operario = new Worker(new URL('operario.js?v=105', import.meta.url), { type: 'module' });
  operario.onmessage = ({ data: d }) => { if (d.pronto) { vivo = true; botao(); } else if (d.falhou) { $('rodar').textContent = 'O Python não carregou. Recarregue'; console.error(d.falhou); } else if (d.id === pedido) { clearTimeout(espera); espera = null; botao(); d.quebrou ? falar(`O Python parou: ${d.quebrou}`, 'erro') : receber(d.r); } };
  operario.onerror = e => { console.error(e.message); $('rodar').textContent = 'O Python não carregou. Recarregue'; };
}
function botao() { const b = $('rodar'); b.disabled = !vivo || !!espera; b.textContent = !vivo ? 'Ligando o Python...' : espera ? 'Rodando...' : 'Rodar'; }
function rodar() {
  if (!vivo || espera) return; som.iniciar(); som.tecla(); parar(); marcar(null); guardarCodigo(); falar('', ''); avisar(''); pedido++;
  espera = setTimeout(() => { espera = null; pedido++; operario.terminate(); ligar(); falar('Seu programa demorou demais e foi parado. Algum laço não termina?', 'erro'); som.negado(); }, 8000); botao(); operario.postMessage({ id: pedido, nivel: { mapas: nivel.mapas, exige: nivel.exige }, codigo: $('codigo').value });
}
function receber(r) { resultado = r; const ruim = r.findIndex(x => !x.ok); assistir(ruim < 0 ? 0 : ruim); }
// ---- Reprodução
function assistir(i) {
  if (!cena) return concluir(); ve = i; quadro = 0; acabou = null; cena.montar(nivel.mapas[i].m, resultado ? resultado[i].quadros[0] : inicio(nivel.mapas[i])); pintarTestes(); if (resultado) { tocando = true; falar(resultado[i].texto.join('\n'), ''); $('saida').textContent = ''; }
}
const inicio = m => { const c = [], f = m.frutas ? [m.frutas[0]] : []; let pr = false; m.m.forEach((l, y) => [...l].forEach((q, x) => { if (q === 'C') c.push([x, y]); if (q === '*') f.push([x, y]); if (q === 'P') pr = true; })); return { c, f, g: m.gigante ? Array.from({ length: m.tam }, (_, i) => m.gigante[(m.gigante.length - i) % m.gigante.length]) : [], p: pr }; };
function parar() { tocando = false; resultado = null; }
function avancar(dt) {
  const q = resultado[ve].quadros, vel = Math.max(5, Math.min(26, q.length / 9)), antes = Math.floor(quadro); quadro = Math.min(q.length - 1, quadro + dt * vel); const i = Math.floor(quadro), b = q[Math.min(i + 1, q.length - 1)];
  for (let k = antes + 1; k <= i; k++) { if (q[k].ev === 'comeu') som.batida(520 + 60 * q[k].c.length, 0.14, 0.25, 0, 'triangle', 780 + 60 * q[k].c.length); else if (q[k].ev === 'abriu') som.ok(); else if (q[k].c.join() !== q[k - 1].c.join()) som.batida(150, 0.04, 0.07, 0, 'triangle', 120); }
  cena.mostrar(q[i], b, quadro - i); marcar(b.l || null, 'agora'); const t = resultado[ve].texto.slice(0, b.t).join('\n'); if ($('saida').textContent !== t) { $('saida').textContent = t; $('saida').scrollTop = 1e6; } $('frutas').textContent = nivel.prova ? `frutas ${b.c.length - 1}/5` : '';
  if (quadro >= q.length - 1) { tocando = false; concluir(); }
}
function concluir() {
  const r = resultado[ve]; if (!r.ok) {
    marcar(r.linha || null, 'ruim'); const onde = resultado.length > 1 && ve ? `Funcionou no teste ${ve}, mas falhou no teste ${ve + 1}. ` : ''; if (r.quadros.at(-1).ev === 'bateu') cena?.bater(opcoes.calmo); som.negado();
    falar([...r.texto, r.erro ? `${r.linha ? `Linha ${r.linha}: ` : ''}${r.dica || ''}\n${r.erro}` : `${r.linha ? `Linha ${r.linha}: ` : ''}${r.motivo}`].join('\n'), 'erro'); return avisar(onde + (r.motivo || r.dica || 'O programa deu erro. Veja a linha marcada.'), 'erro');
  }
  marcar(null); const seg = resultado.findIndex((x, i) => i > ve); if (seg > 0 && !acabou && resultado.every(x => x.ok)) { return setTimeout(() => { if (resultado && !tocando) assistir(seg); }, 450); }
  if (!resultado.every(x => x.ok)) return; cena?.festa(); som.ok(); const novo = !feitas.has(id()); curso.concluir(id());
  if (nivel.prova) { return setTimeout(() => { modo = 'fim'; const falta = FIM * 3 - [...feitas].filter(x => x !== 'prova').length; $('resultado').textContent = `Seu programa venceu a serpente gigante nos três campos, sem ajuda. Isso é programar.${falta ? ` Ainda há ${falta} passos de aula para fazer.` : ' Você completou o curso inteiro.'}`; menus.mostrar('fim'); }, 1600); }
  falar([...resultado[ve].texto, `Passou em ${resultado.length > 1 ? `todos os ${resultado.length} testes` : 'tudo'}.`].join('\n'), 'ok'); avisar(novo ? 'Passou! Aperte Próximo.' : 'Passou!', 'ok'); acabou = true; $('rodar').textContent = 'Próximo'; $('rodar').focus({ preventScroll: true });
}
$('rodar').onclick = () => { if (acabou) { const [i, k] = p < 2 ? [a, p + 1] : [a + 1, 0]; abrir(i, k); } else rodar(); };
// ---- Nível
function abrir(i, k) {
  parar(); acabou = null; dicas = 0; a = Math.min(i, FIM); p = a === FIM ? 0 : k; nivel = a === FIM ? PROVA : AULAS[a].passos[p]; $('onde').textContent = a === FIM ? 'Prova final, sem ajuda' : `Aula ${a + 1} de ${FIM}: ${AULAS[a].nome} · passo ${p + 1} de 3`; $('titulo').textContent = nivel.titulo; $('texto').textContent = nivel.texto;
  $('codigo').value = curso.rascunho(id()) ?? nivel.codigo; pintar(); marcar(null); falar(nivel.codigo ? '' : 'Escreva seu programa acima e aperte Rodar.', ''); avisar(''); $('frutas').textContent = ''; $('bDica').hidden = !nivel.dica && !nivel.codigo.includes('___'); botao(); assistir(0);
}
function entrar() { modo = 'jogo'; som.iniciar(); som.pausar(false); menus.mostrar(null); cena?.enquadrar(); if (!toque) $('codigo').focus(); }
$('jogar').onclick = () => { abrir(...proxima()); entrar(); }; $('deNovo').onclick = () => { abrir(FIM, 0); entrar(); }; $('bPausa').onclick = () => { modo = 'pausa'; guardarCodigo(); som.pausar(true); menus.mostrar('pausa'); };
$('bZerar').onclick = () => { $('codigo').value = nivel.codigo; curso.guardar(id(), null); parar(); acabou = null; pintar(); marcar(null); falar('', ''); avisar(''); botao(); assistir(0); };
$('bDica').onclick = () => { const d = ['Leia o texto da aula de novo e procure o valor que falta. Ele aparece no exemplo ou no mapa.', nivel.dica].filter(Boolean); falar(nivel.dica ? nivel.dica : d[0], ''); dicas++; };
const guardarCodigo = () => curso.guardar(id(), $('codigo').value !== nivel.codigo ? $('codigo').value : null);
function falar(t, c) { $('saida').textContent = t; $('saida').className = c; $('saida').scrollTop = 1e6; } function avisar(t, c = '') { $('aviso').textContent = t; $('aviso').className = c; }
function pintarTestes() { $('testes').replaceChildren(...(nivel.mapas.length < 2 ? [] : nivel.mapas.map((_, i) => { const b = document.createElement('button'), r = resultado?.[i]; b.type = 'button'; b.className = `${r ? (r.ok ? 'ok' : 'nao') : ''}${i === ve ? ' ve' : ''}`; b.textContent = `Teste ${i + 1}${r ? (r.ok ? ' ✓' : ' ✗') : ''}`; b.onclick = () => { const fim = acabou; if (!resultado || tocando || resultado[i]) { tocando = false; assistir(i); acabou = fim; } }; return b; }))); }
const pintarLista = () => curso.pintar();
addEventListener('keydown', e => { if (modo !== 'jogo') return; if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('rodar').click(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); $('bPausa').click(); } }, true);
addEventListener('resize', () => cena?.enquadrar()); new ResizeObserver(() => cena?.enquadrar()).observe($('area')); addEventListener('pagehide', () => nivel && guardarCodigo());
const [i0, k0] = proxima(); $('jogar').textContent = feitas.size ? (i0 === FIM ? 'Ir para a prova' : `Continuar: aula ${i0 + 1}`) : 'Começar'; som.setVolume(opcoes.volume); pintarLista(); abrir(i0, k0); ligar(); menus.focar($('jogar'));
let antes = performance.now(); function laco(t) { requestAnimationFrame(laco); const dt = Math.min(0.05, (t - antes) / 1000); antes = t; if (tocando && modo === 'jogo') avancar(dt); cena?.desenhar(dt, opcoes.calmo); } requestAnimationFrame(laco);
if (Q.has('debug')) window.__py = { abrir, rodar, get resultado() { return resultado; }, get acabou() { return acabou; }, get vivo() { return vivo; }, cena, feitas };
