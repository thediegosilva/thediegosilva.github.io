// Planta da Periferia. Tudo sai daqui: regras, cena 3D e minimapa. Medidas em células de T metros.
// '#' prédio, '.' rua, 'b' beco (só o jogador passa: o robô de 3 m não cabe), 'm' caixas baixas, 'v' contêiner ou carro alto.
export const T = 2, LARG = 40, ALT = 30;
export const ALTURA = { '#': 9, m: 1.25, v: 2.7, '.': 0, b: 0 };
const g = Array.from({ length: ALT }, () => Array(LARG).fill('#'));
const abre = (x0, y0, x1, y1, t = '.') => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = t; };
for (const [y0, y1] of [[2, 4], [13, 15], [24, 27]]) abre(2, y0, 37, y1);
for (const x of [2, 13, 24, 35]) abre(x, 2, x + 2, 27);
abre(16, 10, 23, 18); // praça
// Pátios: [pátio, entrada larga]
abre(7, 7, 10, 10); abre(8, 11, 9, 12); abre(18, 6, 21, 8); abre(19, 5, 20, 5); abre(29, 7, 32, 10); abre(27, 8, 28, 9);
abre(7, 18, 10, 21); abre(11, 19, 12, 20); abre(29, 18, 32, 21); abre(30, 22, 31, 23);
// Becos
abre(5, 8, 6, 8, 'b'); abre(9, 5, 9, 6, 'b'); abre(16, 7, 17, 7, 'b'); abre(22, 7, 23, 7, 'b'); abre(31, 5, 31, 6, 'b'); abre(33, 9, 34, 9, 'b');
abre(8, 22, 8, 23, 'b'); abre(5, 19, 6, 19, 'b'); abre(19, 19, 19, 23, 'b'); abre(16, 21, 23, 21, 'b'); abre(27, 19, 28, 19, 'b'); abre(33, 20, 34, 20, 'b'); abre(9, 16, 9, 17, 'b'); abre(30, 11, 30, 12, 'b');
// Cobertura baixa e contêineres, encostados: a rua continua com 2 células livres.
for (const [x, y] of [[6, 24], [10, 24], [11, 27], [17, 24], [18, 27], [22, 24], [28, 27], [33, 24], [2, 21], [4, 17], [2, 10], [4, 7], [7, 2], [11, 4], [17, 2], [22, 4], [29, 2], [33, 4], [13, 6], [15, 11], [13, 18], [15, 21], [24, 7], [26, 11], [24, 17], [26, 21], [35, 7], [37, 11], [35, 18], [37, 21], [6, 13], [11, 15], [29, 13], [33, 15],
  [18, 12], [21, 12], [18, 16], [21, 16], [7, 10], [10, 7], [29, 10], [32, 7], [7, 21], [10, 18], [32, 21], [29, 18], [18, 6]]) g[y][x] = 'm';
for (const [x, y] of [[8, 27], [9, 27], [30, 24], [31, 27], [19, 14], [20, 14], [8, 13], [9, 4], [31, 13], [37, 24]]) g[y][x] = 'v';
g[24][30] = '.';
export const MAPA = g.map(l => l.join(''));
export const celula = (c, l) => (MAPA[l]?.[c] ?? '#'), alturaEm = (x, z) => ALTURA[celula(Math.floor(x / T), Math.floor(z / T))];
export const centro = (c, l) => ({ x: (c + 0.5) * T, z: (l + 0.5) * T });

const em = (id, c, l, extra = {}) => ({ id, ...centro(c, l), ...extra });
export const INICIO = em('inicio', 3, 26, { yaw: -Math.PI / 2 });
// dir: para onde a tela aponta (radianos; 0 = +z)
export const TERMINAIS = [em('Antena Sul', 8, 18, { dir: 0 }), em('Antena Leste', 31, 18, { dir: 0 }), em('Antena Norte', 8, 7, { dir: 0 })];
export const SAIDA = em('saida', 37, 3, { dir: -Math.PI / 2 });
export const PILHAS = [em('p1', 20, 7), em('p2', 31, 9), em('p3', 19, 21), em('p4', 36, 26)];
// Aparelhos que dá para invadir de longe (y = altura do aparelho).
export const POSTES = [[5, 24], [16, 27], [27, 24], [35, 23], [13, 16], [26, 16], [4, 12], [13, 5], [26, 5], [35, 5], [16, 10], [23, 18], [35, 13], [9, 10], [30, 21], [9, 21]].map(([c, l], i) => em('poste' + i, c, l, { y: 4.6, raio: 6.5 }));
export const CAIXAS_SOM = [[12, 24], [23, 27], [37, 16], [2, 14], [15, 2], [27, 15], [23, 10], [32, 2]].map(([c, l], i) => em('som' + i, c, l, { y: 3 }));
export const CAMERAS = [[15, 24, -2.3], [24, 15, -2.4], [15, 4, -2.4], [37, 6, -0.8], [29, 21, 2.4]].map(([c, l, dir], i) => em('camera' + i, c, l, { y: 3.8, dir, giro: 0.75 }));
// Rondas dos Insano Bots. O terceiro número é quanto tempo ele para e olha em volta.
export const RONDAS = [
  [[14, 14, 0], [14, 25, 2], [4, 25, 2], [3, 20, 0], [3, 14, 2], [12, 14, 0], [13, 19, 0], [9, 20, 3]],
  [[25, 25, 2], [30, 25, 0], [31, 20, 3], [31, 25, 0], [36, 25, 1], [36, 14, 2], [25, 14, 0]],
  [[3, 3, 2], [3, 14, 1], [9, 14, 0], [9, 9, 3], [9, 14, 0], [14, 14, 1], [14, 3, 2]],
  [[17, 11, 2], [22, 11, 1], [22, 17, 2], [17, 17, 1]],
  [[36, 14, 1], [36, 3, 3], [25, 3, 2], [25, 8, 0], [30, 8, 3], [25, 9, 0], [25, 14, 1]],
].map(r => r.map(([c, l, p]) => ({ ...centro(c, l), pausa: p })));
