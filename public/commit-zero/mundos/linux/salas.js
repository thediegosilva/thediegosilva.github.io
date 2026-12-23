// A planta: 30 salas. É lida pelas regras, pela cena 3D e por ferramentas/criar-salas.py (Blender).
// Desenho de cada sala: . livre  @ jogador  & Bicudo  X saída  * fragmento  + salvamento  n nota  ! lâmpada
// < > ^ v armário de costas para aquele lado; letras são móveis (maiúscula tampa a visão, minúscula ou BAIXOS não); - continua o móvel anterior.
export const T = 2.5; // lado de uma célula, em metros
const BAIXOS = 'IMPLKZSW';
// Faixas de salas de cima para baixo: [primeira linha, altura em células, salas]. Sala: [id, nome, cor da luz, pé-direito, desenho]
const FAIXAS = [
  [1, 5, [
    ['quarentena', 'Quarentena', 0x9dff5a, 2.9, ['qq.q.qq', '.......', 'q..!..q', '...*...', '<....qq']],
    ['fitas', 'Fitas de backup', 0xffb060, 2.9, ['OOO.OO', '......', '..O!..', '..O.O.', '.....>']],
    ['robotica', 'Robótica', 0xffd9a0, 4.2, ['KK.oo.KKE', '.........', '..K.!.K..', '.........', '<.KK.DD.E']],
    ['nucleo', 'Núcleo do kernel', 0xff2a18, 4.2, ['R..^.R', '......', '..N!..', '......', 'R....R']],
    ['deposito', 'Depósito', 0xffc070, 4.2, ['DDD.DUD.', '........', '...D!D..', '.D.D.D..', '<..U..DD']],
    ['saida', 'Doca de saída', 0xd8fff0, 4.2, ['D..X..D', '.......', '..U!U..', '.......', 'DU...UD']],
  ]],
  [7, 5, [
    ['caldeiras', 'Caldeiras', 0xff6a20, 4.2, ['CC..CC.C.', '.........', 'C..!..C..', '.........', '<..CC.CC.']],
    ['baterias', 'Baterias', 0xfff06a, 2.9, ['QQ.QQ', '.....', '..!.Q', '...*.', 'QQ..>']],
    ['gerador', 'Gerador', 0xffa030, 4.2, ['E.....E', '.G-.G-.', '.....!.', '.G-.G-.', '<..+..E']],
    ['bombas', "Bombas d'água", 0x50b8ff, 2.9, ['PP.C.CPP', '........', '..P!.P..', '........', '<.P..PPC']],
    ['fria', 'Câmara fria', 0x8fd0ff, 2.9, ['FFF..>', '......', '..*!..', '......', 'FF.FFF']],
    ['laboratorio', 'Laboratório', 0x7dffd8, 2.9, ['TT.TT.TT', '........', '.LL!.LL.', '....+...', 'L.L..L.>']],
  ]],
  [13, 6, [
    ['arquivo', 'Arquivo', 0xffc890, 2.9, ['AA.AA.', '......', 'AA.!..', 'AA.AA.', '......', '<...AA']],
    ['biblioteca', 'Biblioteca de manuais', 0xffb870, 2.9, ['B.BBB.BB', '........', '..B!B.B.', 'B.B.B.B.', '........', 'BBB.B..>']],
    ['recreacao', 'Recreação', 0xff50c8, 2.9, ['JJJ..>', '......', '..S!..', '......', 'J.S...', 'JJ...J']],
    ['servidores', 'Salão dos servidores', 0xff2a18, 4.2, ['RRR..RRRR.', '..........', '..RR!.RR..', 'R.RR..RR.R', '.........!', 'R.RRR.R..>']],
    ['covil', 'Covil', 0xff1408, 2.9, ['Uj..jU', '......', '..&!..', 'j....j', '......', 'U..jUU']],
    ['oficina', 'Oficina', 0xffd9a0, 2.9, ['oo...oo', '.......', '..t.!t.', '..t..t.', '.......', '<.o..oE']],
  ]],
  [20, 5, [
    ['enfermaria', 'Enfermaria', 0xc8fff0, 2.9, ['cc..cc.E', '........', '..+!....', '........', 'cvcc.cc.']],
    ['despensa', 'Despensa', 0xffc070, 2.9, ['E.EE.E', 'E....E', 'E.!*.E', '......', '<...UE']],
    ['dormitorio', 'Dormitório', 0xff8a50, 2.9, ['ZZZ.ZZ.Z.', '.........', 'Z..!..Z..', '.........', '<.ZZ.ZZ.E']],
    ['cameras', 'Sala das câmeras', 0x6aa8ff, 2.9, ['xx.xx', '.W.W.', '..*..', '.!...', 'E...>']],
    ['escritorios', 'Escritórios', 0xe8f0ff, 2.9, ['WW.W.WW.', '........', 'WW.!WW..', '........', '<.W.WW.A']],
    ['reuniao', 'Sala de reunião', 0xffd0a0, 2.9, ['E.....>', '..r-...', '..r-.!.', '..r-...', 'A....*A']],
  ]],
  [26, 5, [
    ['cela', 'Cela', 0xff5030, 2.9, ['yn...E', '.....E', '@.!...', '......', 'y.H..>']],
    ['refeitorio', 'Refeitório', 0xd0ff90, 2.9, ['.mm...mm.', '..m...m..', '....!....', '.mm...mm.', '<..k-..E.']],
    ['cozinha', 'Cozinha', 0xf0ffd0, 2.9, ['gk-.k-g', 'g.....g', '...!...', '..k-k..', 'gv...kg']],
    ['vestiario', 'Vestiário', 0xffe0b0, 2.9, ['<.b.b.>', '..b.b..', '...!...', '..b.b..', '<.b.b.>']],
    ['banheiro', 'Banheiro', 0xa0ffe0, 2.9, ['HH.HH.', '......', '..!...', '......', 'II.IIv']],
    ['lavanderia', 'Lavanderia', 0xc0e0ff, 2.9, ['MMM..MM>', '........', '...MM...', '...!....', 'EMM..MME']],
  ]],
];
// Passagens nas paredes: [coluna, linha, sala dona, porta?]. As portas têm número, trava de permissão, processo e dono root.
const PASSAGENS = [
  [7, 28, 'cela', { id: 1, perm: true }], [12, 25, 'despensa', { id: 2, perm: true }], [8, 25, 'enfermaria', { id: 3, proc: 'cadeado.sh' }],
  [29, 25, 'cameras', { id: 4, perm: true, proc: 'vigia.sh' }], [9, 12, 'caldeiras', { id: 5, perm: true, proc: 'caldeira.sh' }], [45, 12, 'laboratorio', { id: 6, perm: true }],
  [28, 12, 'bombas', { id: 7, proc: 'bomba.sh' }], [10, 9, 'baterias', { id: 8, perm: true }], [33, 9, 'fria', { id: 9, proc: 'termostato.sh' }],
  [4, 6, 'quarentena', { id: 10, perm: true, proc: 'isolamento.sh' }], [41, 3, 'saida', { id: 11, perm: true, raiz: true }],
  [17, 28, 'cozinha'], [25, 28, 'vestiario'], [33, 28, 'banheiro'], [40, 28, 'lavanderia'], [21, 25, 'dormitorio'], [36, 25, 'escritorios'], [45, 25, 'reuniao'], [41, 22, 'reuniao'],
  [4, 19, 'enfermaria'], [20, 19, 'dormitorio'], [25, 19, 'dormitorio'], [37, 19, 'covil'], [45, 19, 'oficina'],
  [7, 15, 'arquivo'], [16, 15, 'recreacao'], [23, 15, 'recreacao'], [34, 15, 'covil'], [41, 15, 'covil'],
  [24, 9, 'gerador'], [40, 9, 'fria'], [9, 6, 'fitas'], [20, 6, 'robotica'], [29, 6, 'nucleo'], [15, 3, 'fitas'], [25, 3, 'robotica'], [32, 3, 'nucleo'],
];

export const LARG = 50, ALT = 32;
const grade = Array.from({ length: ALT }, () => Array(LARG).fill('#')), dono = Array.from({ length: ALT }, () => Array(LARG).fill(null));
export const SALAS = [], MOVEIS = [], LAMPADAS = [], ARMARIOS = [], PORTAS = [], VAOS = [], FRAGMENTOS = [], SALVAMENTOS = [], PONTOS = {};
for (const [l0, alt, salas] of FAIXAS) {
  let c0 = 1;
  for (const [id, nome, cor, altura, desenho] of salas) {
    const larg = desenho[0].length; SALAS.push({ id, nome, cor, altura, c0, l0, c1: c0 + larg - 1, l1: l0 + alt - 1 });
    desenho.forEach((lin, i) => [...lin].forEach((s, k) => {
      const c = c0 + k, l = l0 + i, lado = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] }[s]; let g = '.'; dono[l][c] = id;
      if (lado) ARMARIOS.push([c, l, ...lado]);
      else if (s === '!') LAMPADAS.push({ c, l, cor, altura });
      else if (s === '*') FRAGMENTOS.push([c, l]);
      else if (s === '+') SALVAMENTOS.push([c, l]);
      else if ('@&Xn'.includes(s)) PONTOS[{ '@': 'jogador', '&': 'bicudo', X: 'saida', n: 'nota' }[s]] = [c, l];
      else if (s === '-') g = grade[l][c - 1];
      else if (s !== '.') { g = /[a-z]/.test(s) || BAIXOS.includes(s) ? 'm' : 'R'; if (s === 'x' || s === 'g' || s === 't' || s === 'q') g = 'R'; MOVEIS.push({ tipo: s, c, l, larg: lin[k + 1] === '-' ? 2 : 1, sala: id }); }
      grade[l][c] = g;
    }));
    c0 += larg + 1;
  }
}
for (const [c, l, sala, porta] of PASSAGENS) {
  grade[l][c] = porta ? 'D' : '.'; dono[l][c] = sala; const vertical = grade[l][c - 1] === '#' && grade[l][c + 1] === '#'; // vertical: atravessa-se no eixo z
  VAOS.push({ c, l, sala, vertical, porta: porta?.id || 0 }); if (porta) PORTAS.push({ c, l, vertical, ...porta });
}
PORTAS.sort((a, b) => a.id - b.id);
// # parede   R móvel alto (tampa a visão)   m móvel baixo (só barra o caminho)   D porta   . livre
export const MAPA = grade.map(l => l.join(''));
export const donoDe = (c, l) => dono[l]?.[c] || null;
// Cada móvel vira a frente para o lado livre: primeiro o oposto à parede mais próxima.
const livre = (c, l) => '.D'.includes(MAPA[l]?.[c] || '#');
for (const m of MOVEIS) {
  const lados = [[0, 1, 0], [0, -1, 2], [1, 0, 1], [-1, 0, 3]].filter(([dc]) => m.larg === 1 || !dc);
  const nota = ([dc, dl]) => (livre(m.c + dc, m.l + dl) ? 2 : 0) + (MAPA[m.l - dl]?.[m.c - dc] === '#' ? 1.5 : 0) + (MAPA[m.l - dl]?.[m.c - dc] === 'R' ? 0.4 : 0);
  m.giro = lados.sort((a, b) => nota(b) - nota(a))[0][2]; // 0 frente para +z, 1 +x, 2 -z, 3 -x
}
