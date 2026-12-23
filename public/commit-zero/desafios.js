// O desafio único de cada mundo. Com url, clicar na ilha entra direto no jogo. Sem url, ainda está em construção. livre: chave do navegador que marca a vitória.
export const DESAFIOS = {
  linux: { nome: 'Processo Órfão', desc: 'Terror em 30 salas: fuja do Dog, junte a senha e abra as portas pelo terminal.', url: 'mundos/linux/', livre: 'gdr.linux.livre' },
  devops: { nome: 'Vigília', desc: 'Plantão da meia-noite às 6h: você, duas portas e 8 câmeras contra o Bicudo, o Dog e o Rato.', url: 'mundos/linux/vigia/', livre: 'gdr.linux.vigia.livre' },
  hacker: { nome: 'Periferia', desc: 'Invada três antenas sem ser visto. Os Insano Bots de 3 metros atiram laser, mas não cabem nos becos.', url: 'mundos/hacker/', livre: 'gdr.hacker.periferia.livre' },
  python: { nome: 'Torre da Serpente', desc: 'Escreva Python de verdade para guiar a cobra e vença a serpente gigante.', url: 'mundos/python/', livre: 'gdr.python.livre' },
  javascript: { nome: 'A Cúpula', desc: 'Corra, pule e reescreva as regras do mundo em JavaScript de verdade.', url: 'mundos/javascript/', livre: 'gdr.javascript.livre' },
  typescript: { nome: 'Cúpula dos Tipos', desc: 'Confira cada visitante e descubra quem é humano e quem é robô disfarçado.' },
  frontend: { nome: 'O Átomo', desc: 'Acerte o ritmo e devolva as cores à cidade.' },
  java: { nome: 'O Vulcão', desc: 'Monte a fábrica do resfriamento antes da erupção.' },
  cpp: { nome: 'Castelo Verde', desc: 'Corrida em que a memória cheia trava o carro.' },
  engenharia: { nome: 'Grande Engrenagem', desc: 'Construa defesas e aguente as ondas de bugs.' },
  ias: { nome: 'O Gigante', desc: 'Lute contra os Insano Bots e derrube o robô colossal.' },
  gamedev: { nome: 'A Batalha do Pato', desc: 'Pilote a nave e vença o Pato e o Doutor Insano.', url: 'mundos/gamedev/', livre: 'gdr.gamedev.livre' },
  citadel: { nome: 'O Trono', desc: 'O Dr. Insano controla o prédio e mistura os desafios de todos os mundos.' },
};
