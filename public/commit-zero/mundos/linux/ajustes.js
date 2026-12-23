// AJUSTES DO ARQUITETO (o sistema do perseguidor). Todos os números de dificuldade ficam aqui.
// Tempo em segundos, distância em metros, emoções e vigor de 0 a 1.
export const AJUSTES = {
  // CORRIDA: o jogador corre sem cansar. No começo o Dog é um pouco mais lento que ele; quem deixa a perseguição durar é alcançado.
  corrida: { jogador: 4.6, dog: 4.5, porFragmento: 0.08, impulso: 2, embalo: 1.25, tonto: 1.4 }, // impulso = segundos de arrancada ao se soltar do braço; tonto = segundos lento quando um objeto acerta
  // FÚRIA: [segundos seguidos de perseguição, metros por segundo a mais]. Zera se ele perde você, cai ou quebra uma estante.
  furia: [[15, 0.4], [25, 0.8], [35, 1.3]],
  // MAPA MENTAL: `vista` = até onde "olhei e não vi" conta; som longe demais vira só uma direção, com erro (fração da distância).
  crenca: { vista: 9, intervaloSom: 2, erroSom: 0.3, somLonge: 5 },
  // ESTRATEGISTA: `intervalo` entre planos; `certeza` = chance mínima numa sala para agir nela; `ataque` = custo do ataque sem preparo; `repetir` e `acaso` evitam que ele se repita.
  estrategia: { intervalo: [7, 15], certeza: 0.2, ataque: 11, etapas: 4, repetir: 1.6, acaso: 1.6, estantesMinimo: 7 },
  // CILADA: cabo na passagem. Correr ou andar por cima dispara; agachado passa; E desarma.
  cilada: { max: 3, armar: 1.7, tonto: 1.8, ruido: 30, alcance: 1.6, espera: 1 },
  // PAREDE E TETO à vista: ele escala, anda de cabeça para baixo e cai sobre você. Lanterna nos olhos ou luz de sala o derruba.
  escalada: { subir: 1.5, vel: 2.7, cair: 0.55, bote: 1.7, tempo: 24, intervalo: 50, tonto: 2.2 },
  // ESTANTES: o jogador derruba no vão. Cada uma serve uma vez. `quebra` = segundos que ele leva para passar; `esmaga` = segundos caído se ela cai em cima dele.
  estante: { distancia: 16, alcance: 1.9, cai: 0.45, quebra: 3, esmaga: 2.6, escalar: 0.38, ruido: 25 },
  // MICROFONE (opcional): decibéis acima do som ambiente viram metros de alcance. `folga` = o que é ignorado; `faixa` = da fala baixa ao grito.
  microfone: { folga: 9, faixa: 32, minimo: -58, perto: 4, longe: 30, cada: 0.35, lembra: 6 },
  luz: {
    raio: 5,             // alcance da luz de sala (a zona que machuca)
    maxSalas: 2,         // quantas salas a rede aguenta acesas; a mais antiga desarma
    dano: 0.2,           // vigor perdido por segundo dentro da luz
    fuga: 3.8,           // velocidade ao fugir da luz
    danoBraco: 0.05,     // vigor perdido por segundo quando só o braço está na luz
    conserto: 3.5,       // tempo do jogador para religar um fio arrancado
  },
  lanterna: { alcance: 9, angulo: 8, tempo: 0.8, cego: 2.6, resiste: 14 }, // não machuca: só ofusca. `resiste` = intervalo até funcionar de novo
  pensar: { min: 1.1, max: 2.8, distancia: 12, intervalo: 5 },
  braco: { jogador: 3.4, objeto: 5.8, armar: 0.85, esticar: 0.28, acerto: 0.75, puxar: 1.9, soltar: 0.2, intervalo: 14 }, // soltar = quanto cada E enfraquece o agarrão
  fonte: { desligar: 1.8, fio: 3.4, lampada: 2.8 },
  teto: { cavar: 4, subir: 1.2, forro: 2.5, romper: 3.4, reusar: 0.9, descer: 0.45, longe: 3.5, intervalo: 70, max: 10, altura: 4.7 },
  parede: { tempo: 4.4, ganho: 9, intervalo: 90, max: 8 }, // ganho = células de caminho que ele precisa economizar para valer a pena
  // MURRO: objeto no caminho dele voa longe. tempo = [andando, correndo]; o golpe acerta em `acerta` do tempo.
  murro: { tempo: [0.8, 0.5], acerta: 0.5, forca: 8.5, alto: 3.4, alcance: 0.7, quica: 0.35 },
  // FOCO: chegando a uma pista, varre em volta dela do mais perto ao mais longe, sem voltar por onde já olhou.
  busca: { raio: 9, vista: 3.8, longe: 7, minimo: 10, dura: 25, armarios: 2, folga: 0.95 }, // folga = distância que ele mantém da frente dos armários
  objeto: { atrito: 5, empurrao: 1.5, jogador: 1, preso: 1.4 },
  faro: { idade: 30, raio: 3.5, cheirar: 1.6, seguir: 12, intervalo: 18 },
  // DUTOS: atalho entre duas salas distantes. Os dois podem usar; dentro não há para onde fugir.
  duto: {
    velocidade: 7, min: 4.5, max: 8, // metros por segundo lá dentro; e o menor e o maior tempo de travessia
    re: 0.7,                   // voltar de ré é mais lento
    lento: 1.25,               // ele passeando demora 25% mais; perseguindo, vai na mesma velocidade do jogador
    entrar: [1.7, 1.2], sair: 0.8, // tempo dele para se enfiar no duto (passeando, perseguindo) e para sair
    encontro: 0.09,            // fração do duto entre os dois que já é contato
    espreita: 2.6,             // ele a esta distância da grade de saída: pega quem sair
    ronda: [80, 160], ganho: 10, // de quanto em quanto tempo passeia por um duto; células que o atalho precisa poupar
    ruido: 7, cheiro: 4,       // barulho de cada mão no metal; metros que o duto "custa" ao cheiro
  },
  // CHEIRO DE MEDO: cresce dentro do armário, em estágios (0 nada, 1 leve, 2 forte, 3 insuportável).
  cheiro: {
    estagios: [30, 60, 120],   // segundos no armário para chegar a cada estágio
    variacao: 0.3,             // cada esconderijo sorteia os seus limites: 0.3 = até 30% a mais ou a menos
    panico: 0.6,               // com pânico total o cheiro cresce 60% mais rápido
    alcance: [0, 5, 13, 30],   // metros que o cheiro viaja pelo ar em cada estágio
    porta: 4,                  // porta fechada: passa pela fresta, mas "custa" estes metros a mais
    duto: 3,                   // subir e descer pelos buracos do teto também custa
    demora: 3, dissipa: 3,     // fora do armário: depois de `demora` s, some `dissipa` vezes mais rápido do que cresceu
    farejar: [0, 2.6, 2.2, 1.7], // quanto dura a farejada (a chance de reagir)
    velocidade: [0, 1.6, 2.5, 3.3], arrombar: [0, 0, 2.4, 1.3], intervalo: 14,
  },
  // IA ONLINE: conselheiro de estratégia. Sem servidor (ou sem internet), os cérebros locais seguem sozinhos.
  // Cooperativo. `servidor`: endereço do serviço de salas hospedado (navegador publicado e apps baixáveis). Vazio = só no servidor local.
  rede: { servidor: '' },
  // Grupo contra o Dog. Pontos (em metros) que pesam na escolha da presa: ver, ouvir, não ficar trocando, estar escondido.
  // `socorro`: segundos parado para levantar um amigo. `imune`: folga depois de levantar. `afasta`: para onde ele vai após pegar alguém.
  grupo: { ve: 22, ouve: 8, firme: 5, escondido: 7, socorro: 4, alcance: 1.9, confere: 3.5, imune: 4, afasta: 22, recomeca: 6, saida: 6 },
  // Consulta sem parar: `pausa` é o respiro entre uma resposta e a próxima pergunta. `compromisso` = tempo mínimo que ele segue uma ideia antes de trocar.
  ia: { pausa: 6, validade: 25, palpite: 40, avaliar: 40, compromisso: 25, limite: 13 },
  // PORTA DO ARMÁRIO: segura (até `puxa`), força (até `arranca`), joga para o lado, encara e ataca. Frações do tempo total.
  porta: { puxa: 0.3, arranca: 0.6, solta: 0.8 },
  armario: { quebrar: 2.2, raio: 14, intervalo: 60 },
  esperar: { min: 8, max: 16 },
  invadir: { raiva: 0.6, vigor: 0.6, desiste: 0.35, tempo: 3.5, velocidade: 3.9 },
};
