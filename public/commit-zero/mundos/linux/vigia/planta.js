// Cenários da fase 2. Medidas em metros, com o centro de cada sala em (0, 0); x para a direita, z para perto de quem olha.
// moveis: [peça do Blender, x, z, giro em graus]. pontos: onde cada personagem fica [x, y, z, para onde olha em graus (0 = +z)].
// ilha: onde a sala fica no mundo (a sala do vigia e os corredores são ligados de verdade). mapa: [x, y, largura, altura] no mapinha.
export const PORTA_X = 2.6, PORTA_L = 1.5, PORTA_H = 2.3, FRENTE = -2.8;
const corredor = (id, num, nome, s) => ({
  id, num, nome, w: 2.2, d: 12, h: 2.8, ilha: [s * PORTA_X, FRENTE - 6], tema: ['parede', 0x9a9890, s < 0 ? 0x5e3a34 : 0x34485e, 'cimento', 0x86847e, 0x5a5854], moveis: [], portas: [['n', 0]], aberta: 's',
  camera: [0, 2.45, 5.75, 0, 0.75, -2.6], luzes: [[0, 2.5, -4.6, 0xffd9a0, 9], [0, 2.5, 1, 0xffd9a0, 5]], entrada: [0, 0, -6.2],
  pontos: { bicudo: [[0.1, 0, -2.6, 0], [0, 0, 1.6, 0]], dog: [[-0.35, 0, -3, 8], [0.3, 0, 1.4, -4]], rato: [[0, 0, -5.6, 0]] },
  porta: [0.42 * s, 0, 5, -27 * s], mapa: s < 0 ? [17, 59, 12, 38] : [71, 59, 12, 38],
});
export const SALAS = [
  { id: 'palco', num: 1, nome: 'Teatro', w: 10, d: 9, h: 4.2, ilha: [60, 60], tema: ['madeira', 0x8a5a44, 0x4a2a22, 'madeira', 0x6a4a38, 0x3a3030], portas: [['l', 2.4]],
    moveis: [['cadeira', -2.6, 1.4, 180], ['cadeira', -1.5, 1.5, 176], ['cadeira', -0.4, 1.3, 187], ['cadeira', 0.8, 1.5, 180], ['cadeira', 2, 1.4, 171], ['cadeira', -2.2, 2.8, 183], ['cadeira', -0.9, 2.9, 175], ['cadeira', 1.4, 2.7, 200], ['cadeira', 2.7, 3, 180]],
    camera: [-4.3, 3.3, 3.9, 0.3, 1.75, -2.4], luzes: [[0.3, 3.7, -1.2, 0xffd0a0, 26], [-3.6, 3, 2, 0x8090ff, 5]], entrada: [5.2, 0, 2.4],
    pontos: { dog: [[0.4, 0.62, -2.4, -14], [3.4, 0, 0.4, -40]] }, mapa: [36, 3, 28, 22] },
  { id: 'brinquedos', num: 2, nome: 'Sala de brinquedos', w: 8, d: 7, h: 3, ilha: [90, 60], tema: ['parede', 0xc8a8a0, 0x5a7a90, 'madeira', 0x8a7060, 0x5e5850], portas: [['n', 2.6]],
    moveis: [['brinquedos_estante', -2.5, -2.95, 0], ['tenda', -2.6, 0.2, 20], ['blocos', 0.8, 1.2, 10], ['urso', 2.9, 0.3, -50], ['tapete', 0.3, 0, 0], ['cavalinho', 2.3, 1.9, -120], ['mesinha', -1.2, 2.2, 15]],
    camera: [3.6, 2.7, 3.1, -0.5, 0.8, -1], luzes: [[0, 2.6, 0, 0xffb8a0, 15], [-2.6, 1, 0.2, 0xff5050, 4]], entrada: [2.6, 0, -3.7],
    pontos: { rato: [[-0.6, 0, -1.7, 20], [0.2, 0, -0.5, 38], [1.5, 0, 0.9, 42]] }, mapa: [71, 6, 26, 21] },
  { id: 'ninho', num: 3, nome: 'Covil do Bicudo', w: 8, d: 7, h: 3.2, ilha: [120, 60], tema: ['parede', 0x6a4a44, 0x3a1c18, 'cimento', 0x5a4844, 0x382a28], portas: [['l', -1.8]],
    moveis: [['ninho', -1.4, -1.8, 0], ['tambores', 2.9, 2, 0], ['tanque', -2.9, -2.4, 0], ['cabos', 0.6, 0.2, 0]],
    camera: [-3.6, 2.9, 3.1, 0.4, 0.9, -1.2], luzes: [[0.2, 2.8, -0.6, 0xff5038, 17], [-1.4, 0.8, -1.4, 0xff2010, 5]], entrada: [4.2, 0, -1.8],
    pontos: { bicudo: [[0.6, 0, -1.6, -40], [1.8, 0, -1.2, -70]] }, mapa: [3, 6, 26, 21] },
  { id: 'servidores', num: 4, nome: 'Servidores', w: 9, d: 8, h: 3, ilha: [150, 60], tema: ['metal', 0x7c828c, 0x4a4e58, 'chapa', 0x7a7e88, 0x40434a], portas: [['n', 0], ['s', 0]],
    moveis: [['rack', -3.1, -2.4, 0], ['rack', 3.1, -2.4, 0], ['rack', -3.1, 1, 0], ['rack', 3.1, 1, 0], ['cabos', 0, 0.4, 40]],
    camera: [-1.3, 2.75, 3.7, 0.3, 0.9, -2], luzes: [[0, 2.7, -1.6, 0x90b8ff, 17], [0, 2.4, 2.4, 0x50ff90, 4]], entrada: [0, 0, -4.2],
    pontos: { bicudo: [[0.1, 0, -2, 0], [0.5, 0, 0.9, -14]], dog: [[-0.5, 0, -1.4, -6], [0.6, 0, 1, -22]] }, mapa: [3, 38, 26, 21] },
  { id: 'refeitorio', num: 5, nome: 'Refeitório', w: 10, d: 8, h: 3, ilha: [180, 60], tema: ['azulejo', 0xc8d0b0, 0x8a9c60, 'azulejo', 0xa0a88c, 0x848878], portas: [['n', 0.4], ['r', 2.4]],
    moveis: [['refeitorio', -2.9, -1.4, 0], ['refeitorio', -2.9, 1.7, 0], ['refeitorio', 3.4, -1.2, 0], ['geladeira', -3.4, -3.35, 0], ['fogao', 2.7, -3.2, 0], ['bolo', 1.6, 2.6, 0]],
    camera: [4.6, 2.75, 3.6, -0.6, 0.8, -1.4], luzes: [[0.2, 2.7, -0.8, 0xe8ffc0, 9], [-3, 2.4, 2, 0xff9050, 5]], entrada: [0.4, 0, -4.2],
    pontos: { bicudo: [[0.2, 0, -1.6, 38], [0.6, 0, 1, 52]], dog: [[-0.8, 0, -1.3, 44], [1.2, 0, 0.7, 48]] }, mapa: [36, 35, 28, 20] },
  { id: 'geradores', num: 6, nome: 'Geradores', w: 9, d: 8, h: 3.2, ilha: [210, 60], tema: ['parede', 0xa09888, 0x9a6a20, 'cimento', 0x8a8680, 0x4a4844], portas: [['l', 2.2]],
    moveis: [['gerador', -1.2, -2.6, 0], ['caldeira', 3.2, -2.6, 0], ['baterias', 3.7, 0, 90], ['cabos', 0.6, -0.8, 80], ['quadro', 1.7, -3.7, 0]],
    camera: [-4.1, 2.9, 3.6, 0.9, 0.8, -1.2], luzes: [[0.4, 2.8, 0, 0xffc878, 26], [3.2, 0.9, -1.2, 0xff6018, 5]], entrada: [4.7, 0, 2.2],
    pontos: { rato: [[1.7, 0, -1.7, 172], [1.2, 0, -0.2, -45]] }, mapa: [71, 38, 26, 21] },
  corredor('corr_e', 7, 'Corredor A', -1), corredor('corr_d', 8, 'Corredor B', 1),
];
// A sala onde você fica.
export const VIGIA = { id: 'vigia', nome: 'Sala do vigia', w: 8, d: 5.8, h: 3, ilha: [0, 0.1], olho: [0, 1.5, 1.9], mapa: [37, 74, 26, 23], luzes: [[0, 2.6, 0.4, 0xffc890, 7], [0, 1.25, -1.6, 0x70ffb0, 3]] };
export const sala = id => SALAS.find(s => s.id === id);
