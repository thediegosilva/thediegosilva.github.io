// AULAS DO TERMINAL: 7 assuntos, cada um em 3 passos: ver funcionando, completar e escrever sozinho. ok(e) confere o RESULTADO.
// e = { linha, sai (texto que apareceu), certo (o comando funcionou), sh (os arquivos), t (terminal) }
const tem = (e, ...r) => e.certo && r.every(x => x.test(e.linha));
export const AULAS = [
  { nome: 'Pastas e arquivos', passos: [
    ['ls mostra o que há na pasta. Digite: ls logs', e => tem(e, /^ls\s+(\.\/)?logs\/?$/)],
    ['cd entra numa pasta. Complete e digite: cd ____ (entre em logs)', e => e.certo && e.sh.curto() === '~/logs'],
    ['Sozinho: leia o arquivo turno.txt, que está dentro de logs. (cat mostra o texto, cd .. volta uma pasta)', e => e.certo && /cat\b/.test(e.linha) && e.sai.includes('Turno da noite')]] },
  { nome: 'Permissões', passos: [
    ['Sem a permissão x, um programa não roda. Volte com cd ~ e tente: ./ferramentas/lampada.sh', e => /lampada\.sh/.test(e.linha) && /permissão negada/.test(e.sai)],
    ['chmod +x dá a permissão. Complete: chmod +x ferramentas/____', e => !!e.sh.get('~/ferramentas/lampada.sh')?.x],
    ['Sozinho: faça o alarme.sh, da pasta ferramentas, funcionar e rode ele.', e => e.certo && e.sai.includes('ALARME DE TESTE')]] },
  { nome: 'Processos', passos: [
    ['Todo programa aberto é um processo com um número, o PID. Digite: ps', e => tem(e, /^ps\b/)],
    ['Filtre a lista: ps | grep ____ (procure por dog)', e => tem(e, /^ps\b.*\|\s*grep\s+(-i\s+)?["']?dog/i)],
    ['Sozinho: um processo chamado fantasma gasta a energia. Ache o PID dele e encerre com kill.', e => e.t.fantasma === 0]] },
  { nome: 'Administrador', passos: [
    ['Alguns arquivos são do root. Tente: cat segredo.txt', e => /segredo/.test(e.linha) && /permissão negada/.test(e.sai)],
    ['sudo executa como root e pede a senha. Complete: sudo ____ segredo.txt', e => e.certo && e.sai.includes('RELATÓRIO DO ROOT')],
    ['Sozinho: copie segredo.txt para copia.txt usando sudo e cp.', e => !!e.sh.get('~/copia.txt')?.texto.includes('RELATÓRIO DO ROOT')]] },
  { nome: 'Busca', passos: [
    ['grep acha linhas com um texto. Digite: grep ERRO logs/portas.log', e => tem(e, /^grep\b.*ERRO/) && e.sai.includes('ERRO')],
    ['find acha arquivos pelo nome. O * vale por qualquer coisa. Complete: find . -name "*.____" (ache os .lock)', e => tem(e, /^find\b.*-name/) && /\.lock/.test(e.sai)],
    ['Sozinho: descubra em qual arquivo da pasta cofre está escrita a palavra patinho. (grep -r procura em todos)', e => tem(e, /grep\b/) && /patinho/.test(e.sai) && /setor-/.test(e.sai + e.linha + e.sh.pasta)]] },
  { nome: 'Juntar comandos', passos: [
    ['O | entrega a saída de um comando ao próximo. wc -l conta linhas. Digite: grep ERRO logs/portas.log | wc -l', e => tem(e, /\|\s*wc\s+-l/) && /^\d+$/.test(e.sai.trim())],
    ['O > guarda a saída num arquivo. Complete: grep ERRO logs/portas.log > ____ (dê o nome erros.txt)', e => { const f = e.sh.get('~/erros.txt'); return !!f?.texto && f.texto.trim().split('\n').every(l => l.includes('ERRO')); }],
    ['Sozinho: crie quantos.txt só com o número de linhas que têm ABERTA em logs/portas.log.', e => e.sh.get('~/quantos.txt')?.texto.trim() === String(e.sh.get('~/logs/portas.log').texto.split('\n').filter(l => l.includes('ABERTA')).length)]] },
  { nome: 'Primeiro script', passos: [
    ['Script é um arquivo com comandos. Digite: echo "echo Estou vivo" > oi.sh', e => /echo\s+\S/.test(e.sh.get('~/oi.sh')?.texto || '')],
    ['Dê a permissão e rode. Complete: chmod +x oi.sh && ./____', e => tem(e, /oi\.sh/) && !!e.sh.get('~/oi.sh')?.x && /\.\/oi\.sh|~\/oi\.sh/.test(e.linha)],
    ['Sozinho: com nano conta.sh, escreva um for que mostre os números de 1 a 5, um por linha. Depois rode.', e => { const m = /([\w./~-]*conta\.sh)/.exec(e.linha); return !!m && e.certo && /\bfor\b/.test(e.sh.get('~/conta.sh')?.texto || '') && e.sai.trim().split(/\s+/).join() === '1,2,3,4,5'; }]] },
];
export const TOTAL = AULAS.reduce((n, a) => n + a.passos.length, 0);
export class Professor {
  constructor(feitas = [], aoAvancar = () => {}) { this.feitas = new Set(feitas); this.aoAvancar = aoAvancar; this.atual = Math.max(0, AULAS.findIndex((_, a) => this.passo(a) < 3)); if (this.completo) this.atual = AULAS.length - 1; }
  passo(a) { let p = 0; while (p < 3 && this.feitas.has(`${a}.${p}`)) p++; return p; }
  get completo() { return this.feitas.size >= TOTAL; }
  mostrar() { const a = this.atual, p = this.passo(a); return p > 2 ? [[`Aula ${a + 1}, ${AULAS[a].nome}: concluída.`, 'ok'], ...(this.completo ? [['Você fez todas. Agora leia: cat prova.txt', 'ok']] : [])] : [[`AULA ${a + 1} de ${AULAS.length}: ${AULAS[a].nome} (passo ${p + 1} de 3)`, 'ok'], [AULAS[a].passos[p][0]]]; }
  lista() { return AULAS.map((a, i) => [`${'●'.repeat(this.passo(i)).padEnd(3, '○')}  ${i + 1}. ${a.nome}`, i === this.atual ? 'ok' : '']); }
  ir(n) { if (!AULAS[n - 1]) return [[`aula: escolha de 1 a ${AULAS.length}`, 'erro']]; this.atual = n - 1; return this.mostrar(); }
  conferir(e) {
    const a = this.atual, p = this.passo(a); if (p > 2) return []; let ok = false; try { ok = !!AULAS[a].passos[p][1](e); } catch { /* não era isso */ } if (!ok) return [];
    this.feitas.add(`${a}.${p}`); this.aoAvancar([...this.feitas]); if (p < 2) return [['✓ Isso!', 'ok'], ...this.mostrar()];
    const prox = AULAS.findIndex((_, i) => this.passo(i) < 3); if (prox >= 0) this.atual = prox; return [[`✓ Aula ${a + 1} concluída!`, 'ok'], ...this.mostrar()];
  }
}
