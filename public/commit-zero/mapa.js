import { MUNDOS, ORDEM } from './mundos.js?v=105';
import { DESAFIOS } from './desafios.js?v=105';
import { ENSINO, TRILHA } from './ensino.js?v=105';
import * as musica from './musica.js?v=105';

const $ = s => document.querySelector(s), raiz = document.documentElement, N = ORDEM.length;
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } }, guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } }, guardado = k => ler(k) === '1';
const poucoMovimento = matchMedia('(prefers-reduced-motion: reduce)'), calmo = { get matches() { return ler('gdr.calmo') === null ? poucoMovimento.matches : +ler('gdr.calmo') > 0; } }; // a mesma opção do menu das fases
const limitar = (v, a, b) => Math.max(a, Math.min(b, v)), aprox = (a, b, k) => a + (b - a) * k, volta = v => (v % N + N) % N;
const LISTA = ORDEM.map(id => MUNDOS.find(m => m.id === id)); // os mundos, na ordem do carrossel

// ---- Números de verdade: moedas = desafios vencidos; cristais = mundos libertados; raios = desafios prontos que faltam vencer
const venceu = f => !!f.livre && guardado(f.livre), prontas = LISTA.map(m => ({ ...DESAFIOS[m.id], mundo: m.nome })).filter(f => f.url);
const vencidas = prontas.filter(venceu).length, livres = LISTA.map(m => venceu(DESAFIOS[m.id])), libertos = livres.filter(Boolean).length;
// XP: tudo que dá pontos fica nesta lista. Cada nível pede 1.000 XP.
const XP_NIVEL = 1000, num = n => n.toLocaleString('pt-BR'), esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), CHAVE_HISTORIA = 'gdr.historia.1'; // nova temporada: mude o número
const premios = () => [{ nome: 'Ver a história da temporada', sub: 'Temporada 1', xp: 100, feito: guardado(CHAVE_HISTORIA) }, ...prontas.map(f => ({ nome: `Libertar ${f.mundo}`, sub: f.nome, xp: 750, feito: venceu(f) }))];
const apelido = () => ler('gdr.nome') || 'Jogador';
function atualizar() {
  const xp = premios().reduce((t, p) => t + (p.feito ? p.xp : 0), 0), nivel = 1 + Math.floor(xp / XP_NIVEL), resto = xp % XP_NIVEL;
  $('#perfil .nome b').textContent = apelido(); $('#perfil .escudo b').textContent = nivel; $('#perfil .xp em').textContent = `${num(resto)} / ${num(XP_NIVEL)} XP`; $('#perfil .xp i').style.width = `${resto / XP_NIVEL * 100}%`;
  $('#perfil').ariaLabel = `${apelido()}, nível ${nivel}, ${resto} de ${XP_NIVEL} XP. Editar perfil`; $('.aviso').hidden = guardado('gdr.eventos.1');
}
for (const [id, n, t] of [['#moedas', vencidas, 'Desafios vencidos'], ['#cristais', libertos, 'Mundos libertados'], ['#raios', prontas.length - vencidas, 'Desafios para jogar']]) { $(`${id} b`).textContent = num(n); $(id).ariaLabel = `${t}: ${n}`; $(id).title = t; }

// ---- Painéis: cada botão do HUD abre o seu
const linha = (icone, a, b, fim, feita) => `<li class="${feita ? 'feita' : ''}"><img src="img/hud/${icone}.webp?v=105" alt=""><span><b>${a}</b><small>${b}</small></span><em>${fim}</em></li>`;
const COMANDOS = [['ls', 'Lista o que existe na pasta. Na fase, mostra as portas e os arquivos por perto.'], ['cat nota.txt', 'Mostra o texto de um arquivo. É assim que você lê as notas.'], ['chmod +x porta-01', 'Dá permissão para executar (o "x" vem de execute). Na fase, libera a porta.'], ['ps', 'Lista os programas em execução, cada um com seu número: o PID.'], ['kill 1234', 'Encerra o programa que tem aquele PID. Até o Dog cai, por uns segundos.'], ['sudo comando', 'Executa como administrador (root) e pede a senha.']];
const PAINEIS = {
  perfil: ['Seu perfil', () => `<form id="fNome"><label for="iNome">Nome do jogador</label><input id="iNome" maxlength="14" autocomplete="off" spellcheck="false" value="${esc(apelido())}"><button>Salvar</button></form><p>Fica guardado só neste aparelho. Cada nível pede ${num(XP_NIVEL)} XP.</p>`],
  mundos: ['Mundos', () => `<div class="grade">${LISTA.map((m, i) => `<button type="button" data-ir="${i}" class="${i === sel ? 'atual' : ''}"><img src="img/ilhas/${m.id}.webp?v=105" alt="" loading="lazy"><b>${curto(m.nome)}</b><small class="${DESAFIOS[m.id].url ? 'ja' : ''}">${livres[i] ? 'Libertado' : DESAFIOS[m.id].url ? 'Jogar' : 'Em breve'}</small></button>`).join('')}</div>`],
  eventos: ['Eventos', () => { guardar('gdr.eventos.1', '1'); return `<ul>${linha('eventos', 'Temporada 1', 'Acontecendo agora: liberte o Linux, o Python, o JavaScript, o DevOps, o Hacker e o Game Dev', 'Ativa', true)}</ul><button type="button" id="verHistoria">Ver a história</button>`; }],
  recompensas: ['Recompensas', () => `<ul>${premios().map(p => linha('recompensas', p.nome, p.sub, p.feito ? `+${p.xp} XP ✓` : `${p.xp} XP`, p.feito)).join('')}</ul>`],
  conquistas: ['Conquistas', () => `<ul>${prontas.map(f => linha('conquistas', f.nome, f.mundo, venceu(f) ? 'Vencida' : 'Falta vencer', venceu(f))).join('')}</ul><div class="soma">${[['moeda', vencidas, 'Desafios vencidos'], ['cristal', libertos, 'Mundos libertados'], ['raio', prontas.length - vencidas, 'Desafios para jogar']].map(([i, n, t]) => `<span><img src="img/hud/${i}.webp?v=105" alt=""><b>${n}</b>${t}</span>`).join('')}</div>`],
  config: ['Configurações', () => { const v = parseFloat(ler('gdr.volume')); return `<label class="opcao">Volume <input type="range" id="cVolume" min="0" max="1" step="0.05" value="${Number.isFinite(v) ? v : 0.8}"></label><label class="opcao">Reduzir flashes e sustos <input type="checkbox" id="cCalmo" ${calmo.matches ? 'checked' : ''}></label><label class="opcao">Tela cheia <input type="checkbox" id="cTela" ${document.fullscreenElement ? 'checked' : ''} ${document.fullscreenEnabled ? '' : 'disabled'}></label><button type="button" id="cAbertura">Voltar à abertura</button>`; }],
  aprender: ['Aprenda Programação', () => `<p>Cada mundo é uma matéria. Esta é a ordem para quem está começando do zero.</p><ol class="trilha">${TRILHA.map(id => { const m = MUNDOS.find(q => q.id === id), e = ENSINO[id], f = DESAFIOS[id]; return `<li><details ${id === LISTA[sel].id ? 'open' : ''}><summary><img src="img/ilhas/${id}.webp?v=105" alt="" loading="lazy"><span><b>${curto(m.nome)}</b><small>${e.tema}</small></span><em>${venceu(f) ? 'Libertado' : e.ja ? 'Já ensina' : f.url ? 'Jogável, aulas em breve' : 'Em breve'}</em></summary>${e.ja ? `<p><strong>Já dá para aprender:</strong> ${e.ja.join(', ')}.</p>` : ''}<ul>${e.aulas.map(a => `<li>${a}</li>`).join('')}</ul><p><strong>Prova final:</strong> ${e.prova}.</p></details></li>`; }).join('')}</ol><h3>Comandos do Linux</h3><p>São de verdade: funcionam em qualquer Linux e são a sua arma no Processo Órfão.</p><dl>${COMANDOS.map(([c, t]) => `<dt>${c}</dt><dd>${t}</dd>`).join('')}</dl><a class="acao" href="mundos/linux/">Treinar no Processo Órfão</a>`],
  breve: ['Em breve', () => { const m = LISTA[sel], f = DESAFIOS[m.id], e = ENSINO[m.id]; return `<img class="grande" src="img/ilhas/${m.id}.webp?v=105" alt=""><p class="meio"><strong>${f.nome}</strong><br>${f.desc}</p><p class="meio">Vai ensinar: ${e.tema}.</p>`; }],
  loja: ['Loja', () => '<img class="grande" src="img/hud/loja.webp?v=105" alt=""><p class="meio">A loja ainda está em construção.</p>'],
  inventario: ['Inventário', () => '<img class="grande" src="img/hud/inventario.webp?v=105" alt=""><p class="meio">Sua mochila está vazia. O inventário ainda está em construção.</p>'],
};
const painel = $('#painel');
function abrirPainel(id) { const [titulo, corpo] = PAINEIS[id]; $('#pTitulo').textContent = titulo; $('#pCorpo').innerHTML = corpo(); painel.dataset.tipo = id; atualizar(); painel.showModal(); painel.scrollTop = 0; }
document.querySelectorAll('[data-painel]').forEach(b => { b.onclick = () => abrirPainel(b.dataset.painel); });
$('#pFechar').onclick = () => painel.close();
painel.addEventListener('click', e => {
  if (e.target === painel) return painel.close();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ir) { painel.close(); ir(+b.dataset.ir); } else if (b.id === 'cAbertura') location.assign(location.pathname + location.search); else if (b.id === 'verHistoria') verHistoria();
});
painel.addEventListener('submit', e => { e.preventDefault(); const n = $('#iNome').value.trim().slice(0, 14); guardar('gdr.nome', n || 'Jogador'); atualizar(); painel.close(); });
painel.addEventListener('input', e => {
  const { id, value, checked } = e.target;
  if (id === 'cVolume') { guardar('gdr.volume', value); musica.mudarVolume(+value); } else if (id === 'cCalmo') { guardar('gdr.calmo', checked ? '1' : '0'); raiz.classList.toggle('calmo', checked); }
  else if (id === 'cTela') (checked ? raiz.requestFullscreen() : document.exitFullscreen()).catch(() => { e.target.checked = !checked; });
});
raiz.classList.toggle('calmo', calmo.matches); atualizar();

// ---- Ilhas: a luz atrás e a ilha que flutua. A imagem só é baixada quando a ilha chega perto (ou quando sobra tempo).
const els = LISTA.map((m, i) => {
  const el = document.createElement('a'); el.className = `mundo ${m.id}`; el.href = DESAFIOS[m.id].url || `#${m.id}`; el.draggable = false; el.ariaLabel = m.nome;
  el.style.setProperty('--cor', livres[i] ? '#2b8dff' : m.brilho || m.cor);
  el.innerHTML = `<span class="aura"></span><span class="anel tras"></span><span class="flutua" style="animation-duration:${6 + i * 7 % 5 * .7}s;animation-delay:${-i * 1.7}s"><img alt="" draggable="false"></span><span class="anel"></span>`;
  $('#mundos').append(el); return el;
});
const baixar = i => { const im = els[i].querySelector('img'); if (!im.src) im.src = `img/ilhas/${LISTA[i].id}.webp?v=105`; };

// ---- Mundo escolhido. Na placa e na grade, "Reino do Linux" vira "Linux".
const curto = nome => nome.replace(/^(Reino|Terras|Territórios|Domínio|Região|Império) d[aeo]s? /, '').replace(/ (de|do) (Software|Código)$/, '');
let sel = -1, pos = 0, posAlvo = 0, vel = 0;
function selecionar(i) {
  if (i === sel) return; sel = i; const m = LISTA[i], f = DESAFIOS[m.id], aberto = !!f.url, b = $('#jogar');
  els.forEach((el, k) => el.classList.toggle('sel', k === i));
$('#placa small').textContent = curto(m.nome);
  b.href = f.url || `#${m.id}`; b.classList.toggle('preso', !aberto); b.querySelector('b').textContent = aberto ? 'Jogar' : 'Em breve'; b.ariaLabel = aberto ? `Jogar ${m.nome}` : `${m.nome}, em breve`; b.querySelector('span use').setAttribute('href', aberto ? '#iPlay' : '#iCadeado');
}
// Vai até a ilha i pelo lado mais curto.
function ir(i) { posAlvo += volta(i - posAlvo + N / 2) - N / 2; posAlvo = Math.round(posAlvo); selecionar(volta(posAlvo)); }
const girar = d => { posAlvo = Math.round(posAlvo) + d; selecionar(volta(posAlvo)); };

// ---- Tamanhos. --k é a escala da interface: 1 = desenho original, de 1672 x 941.
let lado = 1, passo = 1, meio = [0, 0];
function enquadrar() {
  const w = innerWidth, h = innerHeight, retrato = w < h, k = retrato ? Math.min(w / 750, h / 1240) : Math.max(Math.min(w / 1672, h / 941), Math.min(w / 1672, 0.52)), css = (n, v) => raiz.style.setProperty(n, `${v.toFixed(2)}px`);
  raiz.classList.toggle('empe', retrato); raiz.classList.toggle('miudo', !retrato && k < 0.6); css('--k', k); let botao;
  if (retrato) {
    const topo = $('#placa').getBoundingClientRect().bottom, base = $('#canto').getBoundingClientRect().top - 8, alt = base - topo; lado = Math.min(w * 1.1, alt * 0.9); passo = w * 0.72;
    meio = [w / 2, topo + Math.max(0, alt - lado * 1.12) / 2 + lado * 0.46]; botao = Math.min(meio[1] + lado * 0.47, base - 95 * k);
  } else { lado = Math.min(h * 0.81, w * 0.456); passo = Math.min(w * 0.338, h * 0.8); meio = [w * 0.5, h * 0.477]; botao = Math.min(meio[1] + lado * 0.437, h - 100 * k); }
  css('--l', lado); css('--by', botao); css('--sy', meio[1] + lado * 0.02); colocar(true);
}
// A ilha do meio é a maior; as vizinhas ficam menores e um pouco mais escuras.
let colocado = null;
function colocar(forca = false) {
  if (!forca && pos === colocado) return; colocado = pos;
  els.forEach((el, i) => {
    const d = volta(i - pos + N / 2) - N / 2, a = Math.abs(d), e = (LISTA[i].id === 'linux' ? 1 : 0.87) * (1 - Math.min(a, 1) * 0.28), o = limitar(2.6 - a, 0, 1); if (a < 2.5) baixar(i);
    el.style.transform = `translate3d(${(meio[0] + d * passo - lado / 2).toFixed(1)}px, ${(meio[1] - lado / 2).toFixed(1)}px, 0) scale(${e.toFixed(3)})`;
    el.style.opacity = o; el.style.visibility = o < 0.02 ? 'hidden' : ''; el.style.zIndex = 9 - Math.round(a); el.style.setProperty('--luz', (1 - Math.min(a, 1) * 0.22).toFixed(2));
  });
}

// ---- Entrada
let arrasto = null, arrastou = false, zoom = null;
addEventListener('pointermove', e => {
  if (arrasto?.id !== e.pointerId) return;
  const dx = e.clientX - arrasto.x; if (Math.abs(e.clientX - arrasto.x0) > 8) arrastou = true;
  if (arrastou) { pos -= dx / passo; posAlvo = pos; vel = dx; } arrasto.x = e.clientX;
}, { passive: true });
$('#palco').addEventListener('pointerdown', e => { arrastou = false; vel = 0; if (!zoom && e.button === 0) arrasto = { id: e.pointerId, x: e.clientX, x0: e.clientX, p0: Math.round(pos) }; });
const soltar = e => {
  if (arrasto?.id !== e.pointerId) return; const { p0 } = arrasto; arrasto = null; if (!arrastou) return;
  let alvo = Math.round(pos - vel * 4 / passo); if (alvo === p0 && Math.abs(pos - p0) > 0.12) alvo += Math.sign(pos - p0);
  posAlvo = limitar(alvo, Math.round(pos) - 2, Math.round(pos) + 2); selecionar(volta(posAlvo));
};
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar); addEventListener('resize', enquadrar);

function entrar(i) {
  if (zoom) return; const { id } = LISTA[i], { url } = DESAFIOS[id]; if (!url) return abrirPainel('breve'); // sem jogo ainda: diz o que vem aí
  const abrir = () => { history.replaceState(null, '', `#${id}`); location.href = url; }; musica.parar(.8); // o Voltar do navegador cai na mesma ilha
  if (calmo.matches) return abrir();
  pos = posAlvo; zoom = { t: 0 }; raiz.classList.add('entrando'); els[i].classList.add('alvo'); setTimeout(abrir, 850);
}
const especial = e => e.ctrlKey || e.metaKey || e.shiftKey;
els.forEach((el, i) => {
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) ir(i); });
  el.addEventListener('click', e => { if (especial(e)) return; e.preventDefault(); if (arrastou) { arrastou = false; return; } sel === i ? entrar(i) : ir(i); });
});
$('#jogar').addEventListener('click', e => { if (especial(e)) return; e.preventDefault(); entrar(sel); });
$('#ant').onclick = () => girar(-1); $('#prox').onclick = () => girar(1);
addEventListener('keydown', e => { if (especial(e) || e.altKey || !começou || zoom || painel.open || $('#jogo').inert || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); girar(e.key === 'ArrowRight' ? 1 : -1); $('#jogar').focus({ preventScroll: true }); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // voltou pelo histórico: refaz o estado

// ---- Brasas
if (!calmo.matches) $('#brasas').innerHTML = Array.from({ length: 22 }, () => {
  const r = (a, b) => a + Math.random() * (b - a);
  return `<i style="left:${r(0, 100)}%;--t:${r(2, 4.5)}px;--v:${r(-90, 90)}px;--c:${['255 60 60', '150 90 255', '70 150 255'][Math.random() * 3 | 0]};animation-duration:${r(9, 19)}s;animation-delay:${-r(0, 19)}s"></i>`;
}).join('');

// ---- Laço único de animação
let começou = false, antes = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora; if (!começou) return;
  if (!arrasto) { pos = calmo.matches ? posAlvo : aprox(pos, posAlvo, 1 - Math.exp(-dt * 9)); if (Math.abs(pos - posAlvo) < 0.0005) pos = posAlvo; }
  colocar();
  if (zoom) { // voa até a ilha escolhida
    zoom.t = Math.min(1, zoom.t + dt / 0.85); const z = 1 + zoom.t ** 3 * 4, s = zoom.t ** 2, [x, y] = meio, dx = aprox(x, innerWidth / 2, s) - x * z, dy = aprox(y, innerHeight / 2, s) - y * z;
    $('#palco').style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${z.toFixed(4)})`; $('#veu').style.opacity = Math.max(0, (zoom.t - 0.5) / 0.5);
  }
}
// O endereço diz em qual ilha parar: é para onde as fases voltam (#linux, #hacker...).
function sincronizar() { const i = ORDEM.indexOf(location.hash.slice(1)); if (i >= 0) { ir(i); pos = posAlvo; } }
addEventListener('hashchange', sincronizar);
function começar() { começou = true; atualizar(); raiz.classList.add('ativo'); setTimeout(() => LISTA.forEach((_, i) => baixar(i)), 3500); }

selecionar(0); enquadrar(); document.fonts?.ready.then(enquadrar); requestAnimationFrame(quadro);

// ---- História da temporada: passa sozinha na primeira vez e fica no painel de Eventos
const historiaVista = () => { try { return localStorage.getItem(CHAVE_HISTORIA) === '1'; } catch { return false; } };
async function historia(aoSair) {
  try {
    const h = await import('./historia/historia.js?v=105');
    await h.contar({ aoSair() { try { guardar(CHAVE_HISTORIA, '1'); } catch { /* */ } aoSair?.(); } });
  } catch (e) { console.error(e); aoSair?.(); } // sem a história, o jogo abre do mesmo jeito
}
async function verHistoria() { painel.close(); $('#jogo').inert = true; musica.parar(.5); await historia(() => { $('#jogo').inert = false; atualizar(); musica.tocar('mundos', 1.2); }); $('#menu button').focus({ preventScroll: true }); }

// ---- Abertura: qualquer tecla, clique ou toque leva ao mapa (na primeira vez, passando pela história)
const abertura = $('#abertura'); { const v = parseFloat(ler('gdr.volume')); if (Number.isFinite(v)) musica.mudarVolume(v); }
if (raiz.classList.contains('sem-abertura')) { começar(); sincronizar(); musica.tocar('mundos', 1.2); }
else {
  $('#jogo').inert = true;
  musica.tocar('abertura'); let ouviu = false; // com o som preso pelo navegador, o primeiro toque liga a música e o segundo entra
  const mostrarMapa = () => { musica.tocar('mundos', 1.2); abertura.classList.add('sair'); $('#jogo').inert = false; começar(); setTimeout(() => { abertura.hidden = true; }, 750); };
  const sair = () => {
    if (!ouviu && musica.presa()) { ouviu = true; $('.tecla .pc').textContent = 'Press again to enter'; $('.tecla .tq').textContent = 'Toque de novo para entrar'; return; }
    musica.parar(.8);
    removeEventListener('keydown', tecla); abertura.removeEventListener('click', sair);
    historiaVista() ? mostrarMapa() : historia(mostrarMapa);
  };
  if (!historiaVista()) import('./historia/historia.js?v=105').then(h => h.preparar()).catch(() => {}); // já vai baixando enquanto a pessoa olha a abertura
  const tecla = e => {
    if (e.ctrlKey || e.altKey || e.metaKey || /^(F\d+|Shift|Control|Alt|AltGraph|Meta|Dead)$/.test(e.key)) return; // deixa F5, F11 e atalhos em paz
    e.preventDefault(); sair();
  };
  addEventListener('keydown', tecla);
  abertura.addEventListener('click', sair);
}
