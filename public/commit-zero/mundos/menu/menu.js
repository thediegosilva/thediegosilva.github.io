// Menus das fases (início, pausa, opções, confirmação, derrota e vitória), no estilo do menu de pausa do Anne Open Up:
// título no centro, lista enxuta, barra de aço no item escolhido, a explicação dele embaixo e as teclas no rodapé.
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } }, ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
const el = (tag, classe = '', texto = '') => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
const poucoMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches, porcento = v => `${Math.round(v * 100)}%`;

// Todos os ajustes que existem. Cada fase diz quais usa. Ficam guardados neste navegador e valem para todas as fases.
const AJUSTES = {
  sens: { aba: 'CONTROLES', secao: 'Visão', nome: 'Sensibilidade', min: 0.3, max: 2.5, passo: 0.1, padrao: 1, mostra: v => v.toFixed(1), desc: 'Velocidade com que a visão gira.\nSe parece pesada, aumente. Se passa do ponto, diminua.' },
  inverte: { aba: 'CONTROLES', secao: 'Visão', nome: 'Inverter eixo vertical', escolhas: ['Não', 'Sim'], padrao: 0, desc: 'Mover para cima faz olhar para baixo, como em simuladores de voo.' },
  brilho: { aba: 'VÍDEO', secao: 'Imagem', nome: 'Brilho', min: 0.7, max: 1.6, passo: 0.05, padrao: 1, mostra: porcento, desc: 'Aumente se não enxerga nada no escuro.\nO jogo foi feito para 100%.' },
  tela: { aba: 'VÍDEO', secao: 'Tela', nome: 'Tela cheia', escolhas: ['Não', 'Sim'], padrao: 0, desc: 'Esconde o navegador e deixa só o jogo.' },
  volume: { aba: 'ÁUDIO', secao: 'Geral', nome: 'Volume', min: 0, max: 1, passo: 0.05, padrao: 0.8, mostra: porcento, desc: 'Volume de todos os sons do jogo.\nMelhor com fone.' },
  microfone: { aba: 'ÁUDIO', secao: 'Microfone', nome: 'O Dog ouve a sua voz', escolhas: ['Não', 'Sim'], padrao: 0, desc: 'Falar, gritar ou fazer barulho de verdade entrega onde você está.\nNada é gravado nem enviado: o volume é medido aqui e esquecido na hora.\nUse fone, para o som do jogo não entrar no microfone.' },
  microsens: { aba: 'ÁUDIO', secao: 'Microfone', nome: 'Sensibilidade do microfone', min: 0.4, max: 1.8, passo: 0.1, padrao: 1, mostra: v => v.toFixed(1), desc: 'Se o Dog ouve até a sua respiração, diminua.\nSe só ouve gritos, aumente.' },
  dificuldade: { aba: 'JOGO', secao: 'Dog', nome: 'Inteligência', escolhas: ['Implacável', 'Absoluto'], padrao: 0, desc: 'Implacável: usa todos os cérebros, mas às vezes te deixa respirar.\nAbsoluto: nunca te dá descanso, planeja duas vezes mais rápido e arma mais ciladas. Boa sorte.' },
  calmo: { aba: 'ACESSIBILIDADE', secao: 'Conforto', nome: 'Reduzir flashes e sustos', escolhas: ['Não', 'Sim'], padrao: +poucoMovimento, desc: 'Diminui luzes piscando, tremor da tela e o volume dos sustos.' },
};

// config: { toque, ajustes: [ids], acoes: [{ aba, secao, nome, desc, botao, acao }], aoMudar(id, valor), pausa: { titulo, selo, itens: [{ nome, desc, acao, pergunta?: [texto, detalhe] }] }, continuar(), pausar() }
export function criarMenus(config) {
  const { toque } = config, valores = {}, lista = config.ajustes.filter(id => id !== 'tela' || document.fullscreenEnabled); let sel = null, antes = [];
  for (const id of lista) { const a = AJUSTES[id], s = id === 'tela' ? null : parseFloat(ler('gdr.' + id)); valores[id] = Number.isFinite(s) ? s : a.padrao; }

  // ---- Sons: um contexto só do menu, porque o do jogo fica parado na pausa.
  let ctx = null; const gravados = {};
  function soar(nome, v = 0.5, tom = 1) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    if (!ctx) { ctx = new C(); for (const n of ['passar', 'escolher', 'voltar']) gravados[n] = fetch(new URL(`${n}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => null); }
    ctx.resume(); gravados[nome].then(b => { if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = tom; g.gain.value = v * (valores.volume ?? 0.8); s.connect(g).connect(ctx.destination); s.start(); });
  }

  // ---- Telas
  const rodape = (tela, teclas) => { const r = el('footer', 'rodape'), d = el('p', 'desc'), t = el('p', 'atalhos'); for (const [tecla, nome, acao] of teclas) { const b = el('button', 'atalho'); b.type = 'button'; b.tabIndex = -1; if (tecla) b.append(el('kbd', '', tecla)); b.append(nome); if (acao) b.onclick = acao; else b.disabled = true; t.append(b); } r.append(d, t); tela.append(r); return r; };
  const criarTela = (id, classe) => { const t = el('section', 'tela ' + classe); t.id = id; t.hidden = true; document.body.append(t); return t; };
  const item = ({ nome, desc = '', acao, pergunta }) => { const b = el('button', 'item', nome); b.type = 'button'; b.dataset.desc = desc; b.onclick = () => (pergunta ? perguntar(pergunta, acao) : acao()); return b; };

  const pausa = criarTela('pausa', 'curta'), miolo = el('div', 'miolo'), nav = el('nav', 'lista'); pausa.setAttribute('role', 'dialog'); pausa.setAttribute('aria-label', 'Pausa');
  miolo.append(el('p', 'selo', config.pausa.selo), el('h1', '', config.pausa.titulo || 'MENU DE PAUSA'), nav); pausa.append(miolo);
  nav.append(...config.pausa.itens.map(item));
  for (const t of document.querySelectorAll('.tela')) if (!t.classList.contains('camada')) rodape(t, [['Enter', 'Confirmar'], ...(t === pausa ? [['Esc', 'Fechar', () => voltar()]] : [])]);
  for (const t of document.querySelectorAll('.tela.camada')) rodape(t, [['Esc', 'Voltar', () => voltar()]]);

  // ---- Opções
  const opcoes = criarTela('opcoes', 'camada cheia'), abas = el('div', 'abas'), corpo = el('div', 'corpo'), linhas = el('div', 'linhas'), ajuda = el('div', 'ajuda'); let aba = 0; const nomes = [...new Set([...lista.map(id => AJUSTES[id].aba), ...(config.acoes || []).map(a => a.aba)])];
  opcoes.setAttribute('role', 'dialog'); opcoes.setAttribute('aria-label', 'Opções'); abas.setAttribute('role', 'tablist'); corpo.append(linhas, ajuda);
  const tq = el('kbd', '', 'Q'), te = el('kbd', '', 'E'), faixa = el('div', 'faixa'); faixa.append(tq, abas, te); opcoes.append(el('h2', '', 'OPÇÕES'), faixa, corpo);
  rodape(opcoes, [['R', 'Redefinir categoria', () => redefinir()], ['Esc', 'Voltar', () => voltar()]]);
  function mudar(id, v, som = true) {
    const a = AJUSTES[id]; v = a.escolhas ? (v + a.escolhas.length) % a.escolhas.length : Math.round(Math.min(a.max, Math.max(a.min, v)) / a.passo) * a.passo; v = +v.toFixed(3); if (v === valores[id]) return; valores[id] = v;
    if (id === 'tela') { (v ? document.documentElement.requestFullscreen() : document.fullscreenElement ? document.exitFullscreen() : Promise.resolve())?.catch?.(() => { valores.tela = +!!document.fullscreenElement; pintar(id); }); } else guardar('gdr.' + id, v);
    aplicar(id); pintar(id); if (som) soar('passar', 0.35, 1.1);
  }
  const aplicar = id => { if (id === 'brilho') document.getElementById('jogo').style.filter = valores.brilho === 1 ? '' : `brightness(${valores.brilho})`; config.aoMudar?.(id, valores[id]); };
  const pintores = {}, pintar = id => pintores[id]?.();
  document.addEventListener('fullscreenchange', () => { if ('tela' in valores) { valores.tela = +!!document.fullscreenElement; pintar('tela'); } });
  function linha(id) {
    const a = AJUSTES[id], l = el('div', 'linha'), seta = (t, k) => { const b = el('button', 'seta', t); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', k < 0 ? 'Diminuir' : 'Aumentar'); b.onclick = () => { l.querySelector('.foco').focus(); mudar(id, valores[id] + k * (a.escolhas ? 1 : a.passo)); }; return b; }; l.dataset.id = id; l.append(el('span', 'nome', a.nome));
    if (a.escolhas) {
      const v = el('button', 'foco valor'), t = el('span'), s = el('i'); v.type = 'button'; s.append(...a.escolhas.map(() => el('b'))); v.append(t, s); v.onclick = () => mudar(id, valores[id] + 1); l.append(seta('‹', -1), v, seta('›', 1)); l.classList.add('escolha');
      pintores[id] = () => { t.textContent = a.escolhas[valores[id]]; v.setAttribute('aria-label', `${a.nome}: ${a.escolhas[valores[id]]}`); [...s.children].forEach((b, i) => b.classList.toggle('on', i === valores[id])); };
    } else {
      const r = el('input', 'foco'), n = el('span', 'numero'); Object.assign(r, { type: 'range', min: a.min, max: a.max, step: a.passo }); r.setAttribute('aria-label', a.nome); r.oninput = () => mudar(id, +r.value); l.append(seta('−', -1), r, seta('+', 1), n);
      pintores[id] = () => { r.value = valores[id]; n.textContent = a.mostra(valores[id]); r.setAttribute('aria-valuetext', n.textContent); };
    }
    pintar(id); return l;
  }
  function pintarAba(som) {
    abas.replaceChildren(...nomes.map((n, i) => { const b = el('button', '', n); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === aba); b.onclick = () => irAba(i); return b; })); linhas.replaceChildren(); let secao = null; const por = [...lista.map(id => ({ id, ...AJUSTES[id] })), ...(config.acoes || [])].filter(a => a.aba === nomes[aba]);
    for (const a of por) {
      if (a.secao !== secao) linhas.append(el('h3', '', secao = a.secao)); if (a.id) { linhas.append(linha(a.id)); continue; }
      const b = el('button', 'linha acao foco', a.nome); b.type = 'button'; b.dataset.desc = a.desc; b.onclick = () => perguntar(a.pergunta, () => { a.acao(); ajudar(a.feito); }); linhas.append(b);
    }
    abas.children[aba].scrollIntoView({ block: 'nearest', inline: 'center' }); focar(); if (som) soar('passar', 0.45);
  }
  const irAba = i => { aba = (i + nomes.length) % nomes.length; pintarAba(true); }, redefinir = () => { for (const id of lista) if (AJUSTES[id].aba === nomes[aba]) mudar(id, AJUSTES[id].padrao, false); soar('passar', 0.5, 0.75); };
  const ajudar = t => ajuda.replaceChildren(...String(t || '').split('\n').map(p => el('p', '', p)));

  // ---- Tem certeza?
  const caixa = criarTela('pergunta', 'camada'), dentro = el('div', 'caixa'), q = el('h2'), sub = el('p'), dois = el('div', 'dois'); let sim = null; caixa.setAttribute('role', 'alertdialog'); caixa.setAttribute('aria-labelledby', 'perguntaTexto'); q.id = 'perguntaTexto';
  const bSim = item({ nome: 'Sim', acao: () => { const f = sim; fecharCamada(); f(); } }), bNao = item({ nome: 'Não', acao: () => voltar() }); dois.append(bSim, bNao); dentro.append(q, sub, dois); caixa.append(dentro);
  function perguntar([texto, detalhe], acao) { q.textContent = texto; sub.textContent = detalhe; sim = acao; abrir('pergunta', bNao); }

  // ---- Camadas: a última tela visível é a que manda.
  const topo = () => [...document.querySelectorAll('.tela:not([hidden])')].at(-1), alvos = t => [...(t?.querySelectorAll('.item, .foco') || [])].filter(b => !b.disabled && b.offsetParent);
  const focar = quem => { const a = quem || alvos(topo())[0]; if (a) a.focus({ preventScroll: true }); else document.activeElement?.blur?.(); };
  function abrir(id, quem) { const t = document.getElementById(id); antes.push([t, document.activeElement]); document.body.append(t); t.hidden = false; t.scrollTop = 0; if (id === 'opcoes') { aba = 0; pintarAba(); } focar(quem); soar('passar', 0.6, 0.8); }
  function fecharCamada() { const [t, quem] = antes.pop() || []; if (!t) return false; t.hidden = true; if (quem?.isConnected) focar(quem); return true; }
  function voltar() { if (fecharCamada()) soar('voltar'); else if (topo() === pausa) { soar('voltar'); config.continuar(); } }
  function mostrar(id) {
    config.aoMostrar?.(id);
    while (antes.length) antes.pop()[0].hidden = true; for (const t of ['menu', 'pausa', 'morte', 'fim']) { const e = document.getElementById(t); if (e) e.hidden = t !== id; } // nem toda fase tem derrota
    document.body.classList.toggle('jogando', !id); if (!id) { document.activeElement?.blur?.(); return; }
    document.getElementById(id).scrollTop = 0; focar(); if (id === 'pausa') soar('passar', 0.6, 0.8);
  }
  document.addEventListener('focusin', e => {
    const b = e.target.closest?.('.item, .foco'); if (!b || !b.closest('.tela')) return; const novo = b.closest('.linha') || b; if (sel !== novo) { sel?.classList.remove('sel'); sel = novo; novo.classList.add('sel'); }
    const t = b.closest('.tela'), d = t.querySelector('.desc'); if (t === opcoes) { const a = AJUSTES[novo.dataset.id]; ajudar(a ? a.desc + (a.escolhas ? '' : `\n(Padrão: ${a.mostra(a.padrao)})`) : novo.dataset.desc); } else if (d) d.textContent = b.dataset.desc || '';
  });
  document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || document.pointerLockElement) return; const b = e.target.closest?.('.item, .linha'), f = b?.matches('.foco, .item') ? b : b?.querySelector('.foco'); if (f && !f.disabled && b !== sel && topo()?.contains(b)) { f.focus({ preventScroll: true }); soar('passar', 0.3, 0.95 + Math.random() * 0.1); } });
  document.addEventListener('click', e => { if (e.target.closest?.('.item')) soar('escolher', 0.4); }, true);
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return; const t = topo(), c = e.code, escreve = e.target.matches?.('input:not([type=range]), textarea');
    if (!t) { if (c === 'Escape' && config.pausar && !escreve && !e.repeat) { e.stopImmediatePropagation(); config.pausar(); } return; } if (escreve && c !== 'Escape') return;
    const f = alvos(t), i = f.indexOf(document.activeElement), dir = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[c], lado = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[c]; let fez = true;
    if (c === 'Escape') { if (!e.repeat) voltar(); } else if (dir && !f.length) t.scrollBy({ top: dir * 90 }); else if (dir) { const n = f[i < 0 ? 0 : (i + dir + f.length) % f.length]; n.focus(); n.scrollIntoView({ block: 'nearest' }); soar('passar', 0.4, 0.95 + Math.random() * 0.1); }
    else if (lado && t === caixa) { focar(i === 0 ? bNao : bSim); soar('passar', 0.4); } else if (lado && t === opcoes) { const id = sel?.dataset.id; if (id) mudar(id, valores[id] + lado * (AJUSTES[id].escolhas ? 1 : AJUSTES[id].passo)); }
    else if (t === opcoes && !e.repeat && (c === 'KeyQ' || c === 'KeyE')) irAba(aba + (c === 'KeyE' ? 1 : -1)); else if (t === opcoes && c === 'KeyR') redefinir(); else fez = false;
    if (fez) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  for (const b of document.querySelectorAll('[data-abre]')) b.onclick = () => abrir(b.dataset.abre);
  for (const b of document.querySelectorAll('[data-volta]')) b.onclick = () => voltar();
  for (const id of lista) if (id !== 'tela') aplicar(id); focar();
  // Depois do Esc o navegador nega a trava do mouse por um instante: aí é preciso clicar no jogo.
  const lembrarMouse = avisar => { if (!toque) setTimeout(() => { if (!document.pointerLockElement && document.body.classList.contains('jogando')) avisar('Clique na tela para olhar em volta.', '', 4); }, 500); };
  return { valores, mostrar, abrir, focar, perguntar, lembrarMouse, definir: (id, v) => mudar(id, v, false), ajudar };
}
