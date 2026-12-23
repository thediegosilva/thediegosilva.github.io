// Um Bash pequeno, feito para ensinar: pastas, arquivos, aspas, variáveis, $(...), *, |, >, >>, ;, &&, ||, for e scripts.
// Não toca no computador de ninguém: os arquivos existem só dentro do jogo.
export const CASA = '/srv/datacenter';
const MAX = 400; // passos por linha digitada: um laço sem fim não trava a página

// ---- Leitura: texto -> palavras e operadores. Cada palavra é uma lista de pedaços { t, q }: q = aspas simples, duplas ou nenhuma.
export function ler(txt) {
  const T = []; let i = 0, pal = null; const abre = () => (pal ??= []), junta = () => { if (pal) T.push({ pal }); pal = null; }, solto = c => { abre(); const u = pal.at(-1); u && u.q === '' ? u.t += c : pal.push({ t: c, q: '' }); };
  while (i < txt.length) {
    const c = txt[i];
    if (c === '#' && !pal) { while (i < txt.length && txt[i] !== '\n') i++; continue; }
    if (c === '\\' && i + 1 < txt.length) { abre().push({ t: txt[i + 1], q: "'" }); i += 2; continue; }
    if (c === "'" || c === '"') { const f = txt.indexOf(c, i + 1); if (f < 0) throw Error(`faltou fechar as aspas ${c}`); abre().push({ t: txt.slice(i + 1, f), q: c }); i = f + 1; continue; }
    if (c === '$' && txt[i + 1] === '(') { let n = 0, k = i + 1; do { if (txt[k] === '(') n++; if (txt[k] === ')') n--; k++; } while (n && k <= txt.length); if (n) throw Error('faltou fechar o parêntese de $('); solto(txt.slice(i, k)); i = k; continue; }
    if (/[ \t\r]/.test(c)) { junta(); i++; continue; }
    const op = /^(&&|\|\||>>|[|>;\n])/.exec(txt.slice(i)); if (op) { junta(); T.push({ op: op[0] === '\n' ? ';' : op[0] }); i += op[0].length; continue; }
    solto(c); i++;
  }
  junta(); return T;
}
const nua = t => (t?.pal?.length === 1 && t.pal[0].q === '' ? t.pal[0].t : null);
// ---- Árvore: lista de { liga, canos: [{ pals, para, soma } | { laco }] }
function montar(T, ate = null) {
  const lista = []; let liga = ';';
  while (T.length) {
    if (T[0].op === ';') { T.shift(); liga = ';'; continue; }
    if (ate && nua(T[0]) === ate) { T.shift(); return lista; }
    const canos = [];
    for (;;) {
      const p = nua(T[0]);
      if (p === 'for') {
        T.shift(); const v = nua(T.shift()); if (!/^[A-Za-z_]\w*$/.test(v || '') || nua(T.shift()) !== 'in') throw Error('use: for NOME in LISTA; do COMANDOS; done'); const itens = []; while (T[0]?.pal) itens.push(T.shift().pal); while (T[0]?.op === ';') T.shift(); if (nua(T.shift()) !== 'do') throw Error('faltou o "do" do for'); canos.push({ laco: { v, itens, corpo: montar(T, 'done') } });
      } else {
        const c = { pals: [], para: null, soma: false }; while (T.length && (T[0].pal || T[0].op[0] === '>')) { const t = T.shift(); if (t.pal) c.pals.push(t.pal); else { if (!T[0]?.pal) throw Error(`faltou o nome do arquivo depois de ${t.op}`); c.soma = t.op === '>>'; c.para = T.shift().pal; } }
        if (!c.pals.length && !c.para) throw Error(`comando incompleto perto de "${T[0]?.op || 'fim'}"`); canos.push(c);
      }
      if (T[0]?.op !== '|') break; T.shift(); if (!T.length) throw Error('faltou um comando depois de |');
    }
    lista.push({ liga, canos }); if (T.length) { const o = T[0].op; if (!o) throw Error('comando incompleto'); T.shift(); liga = o; if (o !== ';' && !T.length) throw Error(`faltou um comando depois de ${o}`); }
  }
  if (ate) throw Error(`faltou o "${ate}" do for`); return lista;
}
const curinga = (p, ponto = false) => new RegExp(`^${ponto ? '' : '(?!\\.)'}${p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')}$`);

export class Shell {
  constructor(arquivos) { this.pasta = CASA; this.vars = {}; this.padrao = arquivos; this.arq = new Map(Object.entries(arquivos).map(([k, v]) => [`${CASA}/${k}`, { x: false, raiz: false, ...v }])); this.arq.set(CASA, { dir: true }); for (const k of [...this.arq.keys()]) { let p = k; while ((p = p.slice(0, p.lastIndexOf('/'))).length >= CASA.length) if (!this.arq.has(p)) this.arq.set(p, { dir: true }); } }
  // Só o que o jogador mudou vai para o arquivo salvo.
  exportar() { const n = {}, ini = new Shell(this.padrao).arq; for (const [k, v] of this.arq) { const o = ini.get(k); if (!o || o.texto !== v.texto || !!o.x !== !!v.x) n[k] = v.dir ? 1 : [v.texto, +!!v.x, +!!v.raiz]; } return { n, fora: [...ini.keys()].filter(k => !this.arq.has(k)) }; }
  importar(d) { if (!d || typeof d !== 'object') return; for (const k of d.fora || []) if (k !== CASA) this.arq.delete(k); for (const [k, v] of Object.entries(d.n || {})) if (k.startsWith(`${CASA}/`)) this.arq.set(k, v === 1 ? { dir: true } : { texto: String(v[0]), x: !!v[1], raiz: !!v[2] }); }
  caminho(p) { const partes = (p === '~' || p.startsWith('~/') ? CASA + p.slice(1) : p.startsWith('/') ? p : `${this.pasta}/${p}`).split('/'), r = []; for (const q of partes) { if (!q || q === '.') continue; if (q === '..') r.pop(); else r.push(q); } return `/${r.join('/')}`; }
  curto(p = this.pasta) { return p === CASA ? '~' : p.replace(`${CASA}/`, '~/'); }
  get(p) { return this.arq.get(this.caminho(p)); }
  dentro(p) { const c = this.caminho(p); return [...this.arq].filter(([k]) => k.startsWith(`${c}/`) && !k.slice(c.length + 1).includes('/')).map(([k, v]) => ({ nome: k.slice(c.length + 1), ...v })).sort((a, b) => a.nome.localeCompare(b.nome)); }
  escrever(p, texto, soma = false) {
    const c = this.caminho(p), a = this.arq.get(c), pai = this.arq.get(c.slice(0, c.lastIndexOf('/'))); if (a?.dir) throw Error(`${p}: é uma pasta`); if (!pai?.dir) throw Error(`${p}: a pasta não existe`); if (a?.raiz && !this.root) throw Error(`${p}: permissão negada`); if (texto.length > 20000 || (!a && this.arq.size > 200)) throw Error('disco cheio');
    this.arq.set(c, { x: false, raiz: false, ...a, texto: soma && a ? a.texto + texto : texto });
  }

  // ---- Execução. ctx = { root, script }
  expandir(pal, ctx) {
    const usa = (t, q) => (q === "'" ? t : t.replace(/\$\(((?:[^()]|\([^()]*\))*)\)|\$\{?(\w+|[#@])\}?/g, (_, c, v) => (c !== undefined ? this.rodar(montar(ler(c)), ctx, null).filter(l => l[1] !== 'erro').map(l => l[0]).join('\n') : (v in this.vars ? this.vars[v] : ''))));
    let sai = [''], glob = false, vazio = true; for (const { t, q } of pal) { const v = usa(t, q); if (q) { sai[sai.length - 1] += v; vazio = false; continue; } const ps = v.split(/\s+/); if (v) vazio = false; if (/[*?]/.test(t)) glob = true; sai[sai.length - 1] += ps[0]; sai.push(...ps.slice(1)); }
    if (vazio) return []; sai = sai.filter((s, i) => s || sai.length === 1 || pal[i]?.q);
    return !glob ? sai : sai.flatMap(s => { if (!/[*?]/.test(s)) return [s]; const i = s.lastIndexOf('/') + 1, r = curinga(s.slice(i)), a = [...this.dentro(s.slice(0, i) || '.').map(f => f.nome), ...(i || this.pasta !== CASA ? [] : this.extras?.() || [])].filter(n => r.test(n)).map(n => s.slice(0, i) + n); return a.length ? a : [s]; });
  }
  rodar(lista, ctx, entrada) {
    const sai = []; let ok = true;
    for (const { liga, canos } of lista) {
      if ((liga === '&&' && !ok) || (liga === '||' && ok)) continue; let ent = entrada;
      for (const [i, c] of canos.entries()) {
        if (++this.passos > MAX) throw Error('passos demais: o laço não termina?'); let L = [];
        if (c.laco) for (const v of c.laco.itens.flatMap(p => this.expandir(p, ctx))) { this.vars[c.laco.v] = v; L.push(...this.rodar(c.laco.corpo, ctx, ent)); ok = this.ok; }
        else {
          const args = c.pals.flatMap(p => this.expandir(p, ctx)), at = /^([A-Za-z_]\w*)=(.*)$/s.exec(args[0] || ''); if (at && args.length === 1) { this.vars[at[1]] = at[2]; ok = true; } else if (args.length) ok = this.comando(args, ent, ctx, (t, k = '') => L.push([t, k]), !!c.para || i < canos.length - 1) !== false;
          if (c.para) { const [f] = this.expandir(c.para, ctx); this.root = ctx.root; this.escrever(f, L.filter(l => l[1] !== 'erro').map(l => `${l[0]}\n`).join(''), c.soma); L = L.filter(l => l[1] === 'erro'); }
        }
        sai.push(...L.filter(l => l[1] === 'erro' || i === canos.length - 1)); ent = L.filter(l => l[1] !== 'erro').map(l => l[0]);
      }
    }
    this.ok = ok; return sai;
  }
  executarLinha(txt, ctx) { this.passos = 0; this.nivel = 0; try { return this.rodar(montar(ler(txt)), ctx, null); } catch (e) { this.ok = false; return [[`bash: ${e.message}`, 'erro']]; } }
  script(p, args, ctx, diz) {
    const a = this.get(p); if (!a) { diz(`bash: ${p}: arquivo inexistente`, 'erro'); return false; } if (a.dir) { diz(`bash: ${p}: é uma pasta`, 'erro'); return false; } if (!a.x) { diz(`bash: ${p}: permissão negada. Falta o x: chmod +x ${p}`, 'erro'); return false; }
    if (++this.nivel > 5) { this.nivel = 0; throw Error('um script está chamando a si mesmo'); }
    const antes = { ...this.vars }; args.forEach((v, i) => { this.vars[i + 1] = v; }); this.rodar(montar(ler(a.texto)), { ...ctx, script: p }, null).forEach(l => diz(...l)); this.vars = antes; this.nivel--; return this.ok;
  }

  // Comandos de arquivo e texto. Devolve undefined quando não conhece o comando.
  basico(args, ent, ctx, diz) {
    const [cmd, ...r] = args, op = r.filter(a => /^-\w/.test(a)).join(''), alvo = r.filter(a => !/^-\w/.test(a)), erro = t => { diz(`${cmd}: ${t}`, 'erro'); return false; }, linhas = t => (t === '' ? [] : t.replace(/\n$/, '').split('\n'));
    const abrir = p => { const f = this.get(p); if (!f) { erro(`${p}: arquivo inexistente`); return null; } if (f.dir) { erro(`${p}: é uma pasta`); return null; } if (f.raiz && !ctx.root) { erro(`${p}: permissão negada. O dono é root: use sudo`); return null; } return linhas(f.texto); };
    const fontes = ps => (ps.length ? ps.map(p => [p, abrir(p)]) : ent ? [['', ent]] : [['', (erro('diga qual arquivo ler'), null)]]);
    switch (cmd) {
      case 'pwd': diz(this.pasta); return true;
      case 'echo': diz((r[0] === '-n' ? r.slice(1) : r).join(' ')); return true;
      case 'true': return true; case 'false': return false;
      case 'cd': { const p = this.caminho(alvo[0] || '~'), a = this.arq.get(p); if (!a) return erro(CASA.startsWith(p) ? `${alvo[0]}: acima daqui só o root entra` : `${alvo[0]}: pasta inexistente`); if (!a.dir) return erro(`${alvo[0]}: não é uma pasta`); this.pasta = p; return true; }
      case 'cat': { let ok = true; for (const [, l] of fontes(alvo)) l ? l.forEach(t => diz(t)) : ok = false; return ok; }
      case 'head': case 'tail': { const n = +(/-n?\s*(\d+)/.exec(r.join(' '))?.[1] ?? 10), fs = fontes(alvo.filter((a, i) => !(/^\d+$/.test(a) && r[r.indexOf(a) - 1] === '-n'))); for (const [, l] of fs) { if (!l) return false; (cmd === 'head' ? l.slice(0, n) : n ? l.slice(-n) : []).forEach(t => diz(t)); } return true; }
      case 'wc': { for (const [p, l] of fontes(alvo)) { if (!l) return false; const v = { l: l.length, w: l.join(' ').split(/\s+/).filter(Boolean).length, c: l.join('\n').length + 1 }, q = 'lwc'.split('').filter(k => op.includes(k)); diz(`${(q.length ? q : ['l', 'w', 'c']).map(k => v[k]).join(' ')}${p ? ` ${p}` : ''}`); } return true; }
      case 'sort': case 'uniq': { const l = fontes(alvo).flatMap(([, x]) => x || []); if (cmd === 'sort') { const s = l.sort((a, b) => (op.includes('n') ? parseFloat(a) - parseFloat(b) || 0 : a < b ? -1 : a > b ? 1 : 0)); if (op.includes('r')) s.reverse(); s.forEach(t => diz(t)); return true; } const g = []; for (const t of l) g.at(-1)?.[0] === t ? g.at(-1)[1]++ : g.push([t, 1]); g.forEach(([t, n]) => diz(op.includes('c') ? `${String(n).padStart(4)} ${t}` : t)); return true; }
      case 'grep': {
        const [pad, ...ps] = alvo; if (pad === undefined) return erro('uso: grep TEXTO ARQUIVO'); let re; try { re = new RegExp(pad, op.includes('i') ? 'i' : ''); } catch { return erro('texto de busca inválido'); }
        const fs = op.includes('r') ? (ps.length ? ps : ['.']).flatMap(p => { const c = this.caminho(p); return [...this.arq].filter(([k, v]) => !v.dir && (k === c || k.startsWith(`${c}/`)) && (!v.raiz || ctx.root)).map(([k, v]) => [k.replace(`${this.pasta}/`, ''), linhas(v.texto)]); }) : fontes(ps); let achou = 0;
        for (const [p, l] of fs) { if (!l) continue; const nome = fs.length > 1 ? `${p}:` : '', m = l.map((t, i) => [t, i]).filter(([t]) => re.test(t) !== op.includes('v')); achou += m.length; if (op.includes('c')) diz(`${nome}${m.length}`); else m.forEach(([t, i]) => diz(`${nome}${op.includes('n') ? `${i + 1}:` : ''}${t}`)); } return achou > 0;
      }
      case 'find': {
        const base = r[0] && !r[0].startsWith('-') ? r[0] : '.', k = r.indexOf('-name'), t = r.indexOf('-type'); if (k >= 0 && !r[k + 1]) return erro('faltou o nome depois de -name'); if (!this.get(base)) return erro(`${base}: pasta inexistente`); const re = k >= 0 ? curinga(r[k + 1], true) : /./, c = this.caminho(base);
        for (const [q, v] of [...this.arq].sort(([a], [b]) => (a < b ? -1 : 1))) if ((q === c || q.startsWith(`${c}/`)) && re.test(q.slice(q.lastIndexOf('/') + 1)) && (t < 0 || (r[t + 1] === 'd') === !!v.dir)) diz(base.replace(/\/$/, '') + q.slice(c.length)); return true;
      }
      case 'seq': { const [a, b] = alvo.length > 1 ? alvo : [1, alvo[0]]; for (let i = +a, n = 0; i <= +b && n < 200; i++, n++) diz(String(i)); return true; }
      case 'touch': for (const p of alvo) if (!this.get(p)) this.escrever(p, ''); return alvo.length ? true : erro('uso: touch ARQUIVO');
      case 'mkdir': for (const p of alvo) { if (this.get(p)) return erro(`${p}: já existe`); const c = this.caminho(p); if (!this.arq.get(c.slice(0, c.lastIndexOf('/')))?.dir) return erro(`${p}: a pasta de fora não existe`); this.arq.set(c, { dir: true }); } return alvo.length ? true : erro('uso: mkdir PASTA');
      case 'cp': case 'mv': { const [a, b] = alvo; if (!b) return erro(`uso: ${cmd} ORIGEM DESTINO`); const f = this.get(a), l = abrir(a); if (!l) return false; const d = this.get(b)?.dir ? `${b}/${a.split('/').pop()}` : b; if (this.caminho(d) === this.caminho(a)) return erro('origem e destino são o mesmo arquivo'); this.root = ctx.root; this.escrever(d, f.texto); this.get(d).x = f.x; if (cmd === 'mv') this.arq.delete(this.caminho(a)); return true; }
      case 'rm': for (const p of alvo) { const f = this.get(p), c = this.caminho(p); if (!f) return erro(`${p}: arquivo inexistente`); if (f.dir) return erro(`${p}: é uma pasta. O datacenter não deixa apagar pastas`); if (f.raiz && !ctx.root) return erro(`${p}: permissão negada. O dono é root: use sudo`); this.arq.delete(c); } return alvo.length ? true : erro('uso: rm ARQUIVO');
      case 'bash': case 'sh': { const f = alvo[0] && this.get(alvo[0]); if (!f || f.dir) return erro(alvo[0] ? `${alvo[0]}: arquivo inexistente` : 'uso: bash SCRIPT'); const x = f.x; f.x = true; try { return this.script(alvo[0], alvo.slice(1), ctx, diz); } finally { f.x = x; } }
    }
    if (cmd.includes('/')) return this.script(cmd, r, ctx, diz); return undefined;
  }
}
