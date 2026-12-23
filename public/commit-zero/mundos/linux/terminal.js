// O terminal do jogador: os comandos do jogo (portas, processos) por cima do shell de estudo (shell.js) e das aulas (aulas.js).
import { Shell, CASA } from './shell.js?v=104';
import { Professor, AULAS } from './aulas.js?v=104';
const AJUDA = [
  ['ls', 'lista arquivos, portas e a direção delas (→)'],
  ['cd / cat / cp / mv / rm', 'entra na pasta, lê, copia, move, apaga'],
  ['chmod +x NOME', 'dá permissão: a porta abre, o script roda'],
  ['ps / kill PID', 'lista e derruba processos (até o Dog, por 8 s)'],
  ['sudo COMANDO', 'executa como root (pede a senha)'],
  ['grep TEXTO ARQ', 'acha linhas · find . -name "*.txt" acha arquivos'],
  ['a | b   a > arq', 'liga comandos · guarda a saída num arquivo'],
  ['nano ARQ / ./ARQ', 'escreve um script / roda o script'],
  ['aula / aula N', 'lição atual / escolhe a lição'],
  ['clear / exit', 'limpa / fecha o terminal'],
];
const COMANDOS = ['ls', 'cd ', 'cat ', 'chmod +x ', 'ps', 'kill ', 'sudo ', 'grep ', 'find . -name ', 'echo ', 'wc -l ', 'nano ', 'aula', 'clear', 'exit', 'help'];

// Os arquivos do datacenter. Mudam a cada partida (pela senha), então a resposta da prova não dá para decorar.
export function arquivosDe(senha) {
  let h = 7; for (const c of senha) h = (h * 31 + c.charCodeAt(0)) >>> 0; const sorte = n => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) % n; };
  const setor = 'abcd'[sorte(4)], trava = `cofre/setor-${setor}/trava-${100 + sorte(900)}.lock`, pato = `cofre/setor-${'abcd'[('abcd'.indexOf(setor) + 1 + sorte(3)) % 4]}/bilhete.txt`;
  const log = Array.from({ length: 36 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'} ${['porta-0' + (1 + sorte(9)), 'SAIDA'][+(i % 7 === 3)]} ${['ABERTA', 'FECHADA', 'ERRO sem permissao', 'ERRO em uso'][sorte(4)]}`); log[1] = '00:30 porta-02 ERRO em uso'; log[2] = '01:00 porta-01 ABERTA';
  const f = {
    'nota.txt': { texto: NOTA.map(l => l[0]).join('\n') + '\n' },
    'prova.txt': { texto: PROVA.join('\n') + '\n' },
    'segredo.txt': { raiz: true, texto: 'RELATÓRIO DO ROOT\nO Dog foi um brinquedo. O Dr. Insano deu a ele 15 cérebros e nenhuma saída.\n' },
    'logs/turno.txt': { texto: 'Turno da noite: 1 pessoa. Turno do dia: ninguém voltou.\n' }, 'logs/portas.log': { texto: log.join('\n') + '\n' },
    'ferramentas/lampada.sh': { texto: 'echo A lampada piscou.\n' }, 'ferramentas/alarme.sh': { texto: 'echo ALARME DE TESTE\n' }, [trava]: { texto: 'enquanto este arquivo existir, a porta-11 fica presa\n' },
  };
  for (const s of 'abcd') { f[`cofre/setor-${s}/inventario.txt`] = { texto: `caixas: ${sorte(90)}\ncabos: ${sorte(90)}\n` }; f[`cofre/setor-${s}/bilhete.txt`] ??= { texto: 'nada aqui\n' }; } f[pato] = { texto: 'o patinho do cientista passou por este setor\n' };
  return { arquivos: f, trava };
}
const NOTA = [
  ['Se está lendo isto, você acordou. Eu não consegui sair.'],
  ['As portas obedecem ao terminal: chmod +x porta-01'],
  ['Umas estão presas por processos. ps mostra, kill solta.'],
  ['São 30 salas. A saída é a porta-11, do root: a senha está em 6 fragmentos.'],
  ['A porta-11 só obedece a um script seu. Leia prova.txt. Se não sabe, digite: aula', 'ok'],
  ['O Dog vê a sua lanterna. Ele ouve você correr.', 'erro'],
  ['LUZ DE SALA o queima. O interruptor fica na parede; a rede só aguenta 2 salas.', 'ok'],
  ['Mas ele arranca fio, quebra lâmpada, parede e teto para chegar em você.', 'erro'],
  ['A lanterna nos olhos só o cega por instantes.'],
  ['Os pontos de backup salvam: enfermaria, laboratório e gerador.'],
  ['Os dutos cortam caminho entre salas distantes. Ele também usa: escute as batidas no metal antes de entrar.', 'erro'],
  ['Os armários escondem. Mas ele aprende onde você se esconde.', 'erro'],
  ['E ele fareja MEDO: quanto mais tempo no armário, mais longe ele sente. Saia para o cheiro sumir.', 'erro'],
];
const PROVA = [
  'PROVA FINAL: a porta-11 só obedece a um script do root.',
  'Escreva um script (nano abrir.sh) que faça, nesta ordem:',
  '1. apague o arquivo de trava que termina em .lock, escondido em cofre',
  '2. guarde em codigo.txt só as linhas de logs/portas.log que têm SAIDA',
  '3. dê permissão de execução à porta-11',
  'Pode escrever antes, em lugar seguro. Rode perto da porta-11, com sudo.',
];
const SETAS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

export class Terminal {
  constructor(jogo, { feitas, aoAvancar } = {}) {
    this.jogo = jogo; this.pendente = null; const { arquivos, trava } = arquivosDe(jogo.senha); this.trava = trava; this.sh = new Shell(arquivos); this.sh.importar(jogo.arquivos); jogo.arquivosDoTerminal = () => this.sh.exportar();
    this.fantasma = 300 + (jogo.senha.charCodeAt(0) * 7) % 600; this.prof = new Professor(feitas, aoAvancar); this.pediuAula = false;
    this.sh.extras = () => [...jogo.portas.map(p => p.nome), ...jogo.fragmentos.flatMap((f, i) => (f.pego ? [`fragmento-${i + 1}`] : []))]; this.sh.comando = (args, ent, ctx, diz, cano) => { const r = this.comando(args, ent, ctx, diz, cano); return r; };
  }
  get pedindoSenha() { return !!this.pendente; }

  seta(o) {
    const j = this.jogo.jogador, dx = o.x - j.x, dz = o.z - j.z;
    const frente = -Math.sin(j.yaw) * dx - Math.cos(j.yaw) * dz, lado = Math.cos(j.yaw) * dx - Math.sin(j.yaw) * dz;
    return SETAS[(Math.round(Math.atan2(lado, frente) / (Math.PI / 4)) + 8) % 8];
  }
  completar(txt) {
    const i = Math.max(txt.lastIndexOf(' '), txt.lastIndexOf('|')) + 1, fim = txt.slice(i), b = fim.lastIndexOf('/') + 1, primeiro = !txt.slice(0, i).trim() || /[|;&]\s*$/.test(txt.slice(0, i));
    const nomes = this.sh.dentro(fim.slice(0, b) || '.').map(f => fim.slice(0, b) + f.nome + (f.dir ? '/' : '')).concat(b ? [] : this.jogo.portas.map(p => p.nome), b ? [] : this.jogo.fragmentos.map((_, k) => `fragmento-${k + 1}`));
    const ops = (primeiro && !b ? COMANDOS : nomes).filter(n => n.startsWith(fim)); if (!fim || !ops.length) return txt;
    let c = ops[0]; for (const o of ops) while (!o.startsWith(c)) c = c.slice(0, -1); return txt.slice(0, i) + c;
  }

  // Devolve { linhas: [[texto, classe]], limpar?, sair?, editar?: { nome, texto } }
  executar(entrada) {
    const g = this.jogo; this.extra = {};
    if (this.pendente) {
      const cmd = this.pendente; this.pendente = null;
      if (entrada.trim().toLowerCase() !== g.senha) { g.diretor.avisar('sudo', g.jogador); g.ruido(30); return { linhas: [['sudo: senha incorreta. O incidente foi relatado ao Dog.', 'erro']] }; }
      return this.rodar(cmd, true);
    }
    const linha = entrada.trim(), s = /(^|[|;&]\s*)sudo(\s+\S|\s*$)/.exec(linha);
    if (s && !s[2].trim()) return { linhas: [['uso: sudo COMANDO', '']] };
    if (s) { this.pendente = linha; return { linhas: [[`fragmentos da senha: ${g.fragmentos.map(f => (f.pego ? f.texto : '???')).join(' ')}`, 'fraco'], ['[sudo] senha (tudo junto):', '']] }; }
    return this.rodar(linha, false);
  }
  rodar(linha, liberado) {
    if (!linha) return { linhas: [] }; this.liberado = liberado; const L = this.sh.executarLinha(linha, { root: false, script: null }), certo = this.sh.ok; this.liberado = false; this.jogo.mudouArquivos?.();
    if (!/^aula\b/.test(linha)) { const d = this.prof.conferir({ linha, sai: L.map(l => l[0]).join('\n'), certo, sh: this.sh, t: this }); if (d.length && (this.pediuAula || this.jogo.treino)) L.push(...d); }
    return { linhas: L, ...this.extra };
  }
  // Salvar do editor (nano).
  gravar(nome, texto) { try { this.sh.root = false; this.sh.escrever(nome, texto.replace(/\r/g, '').replace(/\n*$/, '\n')); this.jogo.mudouArquivos?.(); return [[`${nome} salvo.${this.sh.get(nome).x ? '' : ` Para rodar: chmod +x ${nome} e depois ./${nome}`}`, 'ok']]; } catch (e) { return [[`nano: ${e.message}`, 'erro']]; } }
  // A prova: devolve o que ainda falta para a porta-11 obedecer, ou null.
  faltaNaProva(ctx) {
    if (!ctx.script) return 'a porta-11 só obedece a um script. Leia: cat prova.txt'; if (this.sh.get(`~/${this.trava}`)) return 'a trava .lock ainda existe. Apague dentro do script, antes do chmod';
    const certo = this.sh.get('~/logs/portas.log')?.texto.split('\n').filter(l => l.includes('SAIDA')).join('\n'), tem = this.sh.get('~/codigo.txt')?.texto.trim(); if (certo === undefined) return 'logs/portas.log sumiu. Comece a fase de novo para recuperar'; if (tem === undefined) return 'codigo.txt não existe em ~'; return tem === certo ? null : 'codigo.txt não tem só as linhas com SAIDA';
  }

  comando(args, ent, ctx, diz, cano) {
    const g = this.jogo, root = ctx.root, naCasa = this.sh.pasta === CASA, [cmd, ...r] = args; args = r; const limpo = a => (a || '').replace(/^\.\//, '');
    switch (cmd) {
      case 'help': case 'man': AJUDA.forEach(([a, b]) => diz(`${a.padEnd(24)} ${b}`)); return true;
      case 'clear': this.extra.limpar = true; return true;
      case 'exit': this.extra.sair = true; return true;
      case 'whoami': diz(root ? 'root' : 'resistencia'); return true;
      case 'uname': diz('Linux sentinela-host 6.6.6-medo x86_64'); return true;
      case 'vim': diz('Você não quer ficar preso em DOIS lugares. Use nano.', 'fraco'); return true;
      case 'aula': case 'aulas': this.pediuAula = true; (args[0] ? this.prof.ir(+args[0]) : [...this.prof.lista(), ...this.prof.mostrar()]).forEach(l => diz(...l)); return true;
      case 'nano': { const a = args[0]; if (!a) { diz('uso: nano ARQUIVO', 'erro'); return false; } const f = this.sh.get(a); if (f?.dir) { diz(`nano: ${a}: é uma pasta`, 'erro'); return false; } if (f?.raiz && !root) { diz(`nano: ${a}: permissão negada`, 'erro'); return false; } this.extra.editar = { nome: a, texto: f?.texto || '' }; return true; }
      case 'sudo': if (!args.length) { diz('uso: sudo COMANDO'); return false; } if (!this.liberado && !root) { diz('sudo: dentro de um script, rode o script inteiro com sudo', 'erro'); return false; } return this.comando(args, ent, { ...ctx, root: true }, diz, cano);
      case 'ls': {
        const alvo = args.find(a => !a.startsWith('-')), longo = args.some(a => /^-\w*l/.test(a)), f = alvo && this.sh.get(alvo); if (alvo && !f && !g.portas.some(p => p.nome === alvo)) { diz(`ls: ${alvo}: não existe`, 'erro'); return false; }
        const mostra = q => diz(longo ? `${q.dir ? 'd' : '-'}rw${q.dir || q.x ? 'x' : '-'} ${q.raiz ? 'root' : 'user'}  ${q.nome}${q.dir ? '/' : ''}` : q.nome + (q.dir ? '/' : ''));
        if (f && !f.dir) { mostra({ ...f, nome: alvo }); return true; } this.sh.dentro(alvo || '.').forEach(mostra); if (this.sh.caminho(alvo || '.') !== CASA) return true;
        const itens = g.portas.map(p => {
          const st = p.aberta ? 'aberta' : g.destrancada(p) ? 'destrancada' : p.proc ? `em uso por ${p.proc}` : 'sem permissão';
          return { o: p, t: `-rw${p.perm ? 'x' : '-'} ${p.raiz ? 'root' : 'user'}  ${p.nome}`, st };
        });
        g.fragmentos.forEach((f, i) => { if (!f.pego) itens.push({ o: f, t: `-r-- user  fragmento-${i + 1}`, st: `em ${f.sala}/` }); });
        g.salvamentos.forEach((v, i) => itens.push({ o: v, t: `-rw- user  backup-${i + 1}`, st: `salva em ${v.sala}/` }));
        itens.push({ o: g.saida, t: 'drwx root  saida/', st: 'liberdade' });
        itens.map(i => ({ ...i, d: g.distancia(i.o) })).sort((a, b) => a.d - b.d).slice(0, 8)
          .forEach(i => diz(`${i.t.padEnd(24)} ${this.seta(i.o)} ${String(Math.round(i.d)).padStart(2)}m  ${i.st}`));
        return true;
      }
      case 'ps': case 'top': {
        diz('  PID  PROCESSO', 'fraco'); if (this.fantasma) diz(`${String(this.fantasma).padStart(5)}  fantasma  → gasta energia à toa`);
        g.portas.filter(p => p.proc).forEach(p => diz(`${String(p.pid).padStart(5)}  ${p.proc}  → trava ${p.nome}`));
        const s = g.sentinela;
        if (s.desperta) diz(`${String(s.pid).padStart(5)}  dog     [${s.oculto ? 'sumiu do radar' : `${s.estado === 'plano' ? 'planejando' : s.estado}] a ${Math.round(g.distancia(s))}m ${this.seta(s)}`}${s.oculto ? ']' : ''}`, 'erro');
        else diz(`${String(s.pid).padStart(5)}  dog     [dormindo]`, 'fraco');
        return true;
      }
      case 'kill': case 'pkill': case 'killall': {
        const alvo = args.filter(a => !a.startsWith('-')).pop();
        if (!alvo) { diz('uso: kill PID   (descubra o PID com ps)'); return false; }
        if (this.fantasma && (String(this.fantasma) === alvo || (cmd !== 'kill' && alvo === 'fantasma'))) { this.fantasma = 0; diz('fantasma encerrado.', 'ok'); return true; }
        const porta = g.portas.find(p => p.proc && (String(p.pid) === alvo || (cmd !== 'kill' && p.proc === alvo)));
        const s = g.sentinela;
        if (porta) {
          diz(`${porta.proc} encerrado. ${porta.nome} não está mais em uso.`, 'ok');
          if (porta.proc === 'vigia.sh') g.diretor.avisar('vigia.sh', g.jogador); // o processo avisa a rede antes de cair
          porta.proc = null; g.liberou(porta);
        } else if (String(s.pid) === alvo || (cmd !== 'kill' && alvo === 'dog')) {
          if (!s.desperta) diz('dog: já está dormindo. Não o acorde.', 'fraco');
          else if (g.recargaKill > 0) diz(`kill: sinal bloqueado por mais ${Math.ceil(g.recargaKill)} s`, 'erro');
          else { const n = g.atordoar(); diz(`dog derrubado${n < 8 ? ', mas ele se defendeu' : ''}. Ele levanta em ${n} s. CORRE.`, 'ok'); }
        } else diz(`kill: (${alvo}) - processo não encontrado`, 'erro');
        return true;
      }
      case 'chmod': {
        const [modo, arq] = args;
        if (!arq) { diz('uso: chmod +x NOME'); return false; } const arqv = this.sh.get(arq); if (arqv && !arqv.dir) { if (arqv.raiz && !root) { diz(`chmod: ${arq}: operação não permitida. Use sudo.`, 'erro'); return false; } if (/^[ugoa]*-[rw]*x$/.test(modo)) { arqv.x = false; return true; } if (!/^([ugo]*a?\+[rw]*x|[0-7]?7[0-7]{2})$/.test(modo)) { diz(`chmod: '${modo}' não dá permissão de execução (x)`, 'erro'); return false; } arqv.x = true; return true; }
        const p = g.portas.find(q => q.nome === arq.replace(/^\.\//, '').replace(/^porta-(\d)$/, 'porta-0$1'));
        if (!p) { diz(`chmod: não foi possível acessar '${arq}': arquivo inexistente`, 'erro'); return false; }
        if (!/^([ugo]*a?\+[rw]*x|[0-7]?7[0-7]{2})$/.test(modo)) { diz(`chmod: '${modo}' não dá permissão de execução (x)`, 'erro'); return false; }
        if (g.distancia(p) > 6) { diz(`chmod: ${p.nome} fora de alcance, chegue mais perto`, 'erro'); return false; }
        if (p.raiz && !root) { diz(`chmod: ${p.nome}: operação não permitida. O dono é root: use sudo.`, 'erro'); return false; }
        if (p.perm) { diz(`${p.nome} já tem permissão${p.proc ? `, mas está em uso por ${p.proc} (veja: ps)` : ''}.`); return true; }
        if (p.raiz) { const falta = this.faltaNaProva(ctx); if (falta) { diz(`chmod: ${p.nome}: ${falta}`, 'erro'); return false; } }
        p.perm = true;
        diz(`${p.nome}: permissão de execução concedida.`, 'ok');
        if (p.proc) diz(`Ainda em uso por ${p.proc} (veja: ps)`, 'erro');
        g.liberou(p);
        return true;
      }
      case 'cat': {
        const frag = args.length && args.every(a => /^(\.\/)?fragmento-[1-9]$/.test(a)) && naCasa;
        if (frag) { let ok = true; for (const a of args.map(limpo)) { const f = g.fragmentos[a.slice(-1) - 1]; if (f?.pego) diz(f.texto, cano ? '' : 'ok'); else { diz(`cat: ${a}: você ainda não o encontrou`, 'erro'); ok = false; } } return ok; }
        if (args.length === 1 && !cano && this.sh.caminho(args[0]) === `${CASA}/nota.txt` && this.sh.get(args[0])) { NOTA.forEach(l => diz(...l)); return true; }
      } // falls through: arquivo comum
      default: {
        const q = this.sh.basico([cmd, ...args], ent, ctx, diz); if (q !== undefined) return q;
        if (/^(\.\/)?porta-\d\d$/.test(cmd)) { diz('Use a tecla E perto da porta para abri-la.', 'fraco'); return true; }
        diz(`${cmd}: comando não encontrado (tente help)`, 'erro'); return false;
      }
    }
  }
}
