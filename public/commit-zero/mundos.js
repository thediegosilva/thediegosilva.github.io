// A ilha de cada mundo é img/ilhas/<id>.webp. brilho: cor da luz atrás dela, quando não é a cor do mundo.
export const MUNDOS = [
  { id: 'citadel', nome: 'Citadel do Código', lema: 'Sede do regime', cor: '#ff2f3c', jogo: 'Chefão final, que mistura todos os mundos' },
  { id: 'python', nome: 'Reino do Python', lema: 'Inteligência e simplicidade', cor: '#4d9bff', jogo: 'Snake com puzzle' },
  { id: 'javascript', nome: 'Reino do JavaScript', lema: 'Web e interatividade', cor: '#ffe02e', jogo: 'Plataforma caótica em que as regras mudam' },
  { id: 'cpp', nome: 'Terras do C++', lema: 'Performance e poder', cor: '#38e05a', jogo: 'Corrida em alta velocidade com memória limitada' },
  { id: 'typescript', nome: 'Reino do TypeScript', lema: 'Escalabilidade e qualidade', cor: '#3f8cff', jogo: 'Descobrir quem é o robô disfarçado' },
  { id: 'java', nome: 'Terras do Java', lema: 'Estabilidade e enterprise', cor: '#ff7a1f', jogo: 'Gestão de fábrica' },
  { id: 'engenharia', nome: 'Engenharia de Software', lema: 'Arquitetura e boas práticas', cor: '#c3c6d4', jogo: 'Construir defesas contra ondas de bugs' },
  { id: 'ias', nome: 'Império das IAs', lema: 'Modelos e automação', cor: '#48b4ff', jogo: 'Luta contra os Insano Bots' },
  { id: 'linux', nome: 'Reino do Linux', lema: 'Liberdade e terminal', cor: '#ffffff', brilho: '#1fa2ff', jogo: 'Terror: fuja do Dog e abra portas com comandos' },
  { id: 'frontend', nome: 'Terras do Frontend', lema: 'Design e experiência', cor: '#2ee6c0', jogo: 'Ritmo e cores' },
  { id: 'devops', nome: 'Domínio do DevOps', lema: 'Infraestrutura e deploy', cor: '#ffb02e', jogo: 'Terror de plantão: vigie câmeras e portas até as 6h' },
  { id: 'gamedev', nome: 'Territórios do Game Dev', lema: 'Jogos e realidades virtuais', cor: '#b45cff', jogo: 'Arena em que você edita a fase' },
  { id: 'hacker', nome: 'Região do Hacker', lema: 'Pentest e segurança', cor: '#ff3b3b', jogo: 'Stealth: invada as antenas sem ser visto pelos Insano Bots' },
];
// Ordem do carrossel: começa no Linux, com o DevOps à esquerda e o Hacker à direita.
export const ORDEM = ['linux', 'hacker', 'python', 'javascript', 'typescript', 'cpp', 'citadel', 'java', 'frontend', 'engenharia', 'ias', 'gamedev', 'devops'];
