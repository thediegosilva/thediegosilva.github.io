import { Project, Skill, PillarCard, Site } from '../types';

export const personalInfo = {
  name: 'Diego Silva',
  role: 'Desenvolvedor Full-Stack',
  subrole: 'Desenvolvedor de Software',
  greeting: 'Olá, eu sou',
  shortBio: 'Transformo ideias em soluções digitais. Aqui você encontra meus principais projetos, minhas habilidades e um pouco sobre mim.',
  quote: 'Código não é apenas sobre máquinas, é sobre resolver problemas reais.',
  fullBio: [
    'Sou apaixonado por tecnologia e estou sempre buscando aprender algo novo. Gosto de construir projetos que resolvem problemas, seja no front-end, back-end ou em sistemas completos.',
    'Atualmente, estou focado em evoluir minhas habilidades em desenvolvimento web moderno com ecossistema React, TypeScript, Node.js, arquitetura de software, Linux e ferramentas de automação e produtividade.',
    'Acredito que a combinação de código limpo, interfaces agradáveis e uma mentalidade contínua de resolução de problemas é a chave para criar produtos digitais que realmente impactam pessoas e negócios.'
  ],
  social: {
    github: 'https://github.com/thediegosilva',
    linkedin: 'https://www.linkedin.com/in/thediegosilva',
    email: 'diegosilva.creatorr@gmail.com',
    whatsapp: '5521989139942', // DDI + DDD + número, só dígitos
    whatsappLabel: '(21) 98913-9942',
  },
  resumeUrl: '#',
  services: [
    { title: 'Desenvolvimento Web', desc: 'Aplicações responsivas, rápidas e modernas.' },
    { title: 'Aplicações Web e Mobile', desc: 'Experiências multiplataforma intuitivas.' },
    { title: 'Banco de Dados', desc: 'Modelagem eficiente e integrações seguras.' },
    { title: 'Soluções em Nuvem', desc: 'Deploy escalável e boas práticas DevOps.' },
    { title: 'Automação e Scripts', desc: 'Otimização de tarefas diárias e rotinas.' },
    { title: 'Segurança e Boas Práticas', desc: 'Código limpo, arquitetura sólida e privacidade.' },
  ]
};

/** Link do WhatsApp com mensagem pronta */
export const whatsappMessage = 'Olá, Diego! Vi seu portfólio e gostaria de conversar sobre um projeto. 🚀';
export const whatsappUrl = `https://wa.me/${personalInfo.social.whatsapp}?text=${encodeURIComponent(whatsappMessage)}`;

export const pillars: PillarCard[] = [
  {
    title: 'Do início ao fim',
    subtitle: 'Da ideia à publicação: interface, API, banco de dados e deploy',
    iconName: 'rocket',
    accent: '#38bdf8'
  },
  {
    title: 'Qualidade testada',
    subtitle: 'Código organizado e testes automatizados nos principais projetos',
    iconName: 'check',
    accent: '#00d2ff'
  },
  {
    title: 'Foco no usuário',
    subtitle: 'Interfaces claras, rápidas e fáceis de usar no celular e no computador',
    iconName: 'devices',
    accent: '#38bdf8'
  },
  {
    title: 'Segurança e privacidade',
    subtitle: 'Dados protegidos e só o necessário coletado, desde o começo do projeto',
    iconName: 'shield',
    accent: '#00d2ff'
  }
];

export const skills: Skill[] = [
  { name: 'HTML', category: 'frontend', icon: 'html', color: '#E44D26', level: 'Avançado' },
  { name: 'CSS', category: 'frontend', icon: 'css', color: '#1572B6', level: 'Avançado' },
  { name: 'JavaScript', category: 'frontend', icon: 'js', color: '#F7DF1E', level: 'Avançado' },
  { name: 'TypeScript', category: 'frontend', icon: 'ts', color: '#3178C6', level: 'Intermediário / Avançado' },
  { name: 'React', category: 'frontend', icon: 'react', color: '#61DAFB', level: 'Avançado' },
  { name: 'Node.js', category: 'backend', icon: 'node', color: '#339933', level: 'Intermediário' },
  { name: 'Python', category: 'backend', icon: 'python', color: '#3776AB', level: 'Intermediário' },
  { name: 'Linux', category: 'tools', icon: 'linux', color: '#FCC624', level: 'Intermediário / Avançado' },
  { name: 'Git', category: 'tools', icon: 'git', color: '#F05032', level: 'Avançado' },
  { name: 'Docker', category: 'devops', icon: 'docker', color: '#2496ED', level: 'Intermediário' },
];

export const projects: Project[] = [
  // Compartimento 1 — projeto principal (app mobile + web)
  {
    id: 'fluxo',
    title: 'Fluxo',
    description: 'App de agendamento online para pequenos negócios: o cliente marca o horário pelo celular e o dono gerencia agenda, serviços e faturamento.',
    longDescription: 'Aplicativo full-stack para barbearias, salões, estúdios e clínicas, com um único código Flutter rodando no Android, na web e no desktop. O cliente busca o estabelecimento, escolhe serviço, dia e horário num calendário e recebe a confirmação na hora. O dono tem um painel com a agenda do dia, faturamento previsto, serviços e horário de funcionamento. A API em NestJS calcula os horários livres com uma função pura e testada, e impede reserva dupla mesmo com acessos simultâneos usando transação com advisory lock no PostgreSQL.',
    image: './assets/projects/fluxo-capa.webp',
    tags: ['Flutter', 'Dart', 'NestJS', 'TypeScript', 'Prisma', 'PostgreSQL', 'Docker'],
    githubUrl: 'https://github.com/thediegosilva/fluxo',
    featured: true,
    highlights: ['Android, web e desktop', 'Sem reserva dupla (advisory lock)', 'Calendário de horários livres', 'Painel do dono com faturamento', 'Autenticação JWT com perfis', 'Testes unitários da disponibilidade']
  },
  // Compartimento 2 — CRM full-stack
  {
    id: 'horizons-crm',
    title: 'Horizons CRM',
    description: 'CRM comercial multiempresa (SaaS) para pequenas empresas: clientes, pedidos, estoque, financeiro e relatórios em um só lugar.',
    longDescription: 'Aplicação full-stack de ponta a ponta para gestão comercial. Cada empresa opera em um ambiente isolado, convida a equipe com papéis e permissões distintos e acompanha vendas, estoque e fluxo de caixa em um dashboard alimentado diretamente pelo banco de dados. API REST com regras de negócio reais, validação compartilhada entre front e back, testes automatizados e infraestrutura com Docker e CI.',
    image: './assets/projects/horizons-crm-capa-2.webp',
    tags: ['Next.js', 'React', 'TypeScript', 'Express', 'Prisma', 'PostgreSQL', 'Docker'],
    githubUrl: 'https://github.com/thediegosilva/horizons-crm',
    featured: true,
    highlights: ['Isolamento multiempresa', 'Papéis e permissões (RBAC)', 'Pedidos com controle de estoque', 'Financeiro e fluxo de caixa', 'Relatórios com exportação CSV', 'Testes automatizados e CI']
  },
  // Compartimento 3 — assistente de voz com IA
  {
    id: 'diegovoicecloud',
    title: 'DiegoVoiceCloud',
    description: 'Assistente pessoal de voz com IA (Lexy e Diego): conversa em tempo real, acorda pelo nome com a tela apagada e conecta celular e PC com criptografia.',
    longDescription: 'Aplicativo Flutter para Android, iOS, Linux e Windows. A conversa por voz acontece em tempo real, com cancelamento de eco e interrupção. No Android, a IA acorda ao ouvir o próprio nome mesmo com a tela apagada, com reconhecimento offline (Vosk) em um serviço nativo em Kotlin, e o áudio é roteado como chamada para usar o som e o microfone do fone Bluetooth. Ela vê a câmera ao vivo, analisa fotos da galeria e documentos, controla o PC com confirmação para ações perigosas e conversa com as IAs dos seus outros aparelhos por uma rede própria cifrada com AES-256-GCM. O histórico fica salvo só no aparelho, com conversas fixadas, renomeadas e retomadas.',
    image: './assets/projects/diegovoicecloud-capa.webp',
    tags: ['Flutter', 'Dart', 'Kotlin', 'Swift', 'Python', 'IA de voz', 'Criptografia'],
    githubUrl: 'https://github.com/thediegosilva/DiegoVoiceCloud',
    featured: true,
    highlights: ['Voz em tempo real', 'Acorda pelo nome (offline)', 'Fone Bluetooth: som e microfone', 'Câmera, fotos e documentos', 'Aparelhos conectados com AES-256', 'Histórico só no aparelho']
  },
  // Compartimento 4 — ferramentas de PDF multiplataforma
  {
    id: 'pdfpainel',
    title: 'PDFPAINEL',
    description: 'Ferramentas de PDF rápidas e privadas: juntar, dividir, assinar, proteger e converter, além de leitor de QR Code, sem enviar nada para a nuvem.',
    longDescription: 'Plataforma de PDF com 19 ferramentas, 17 delas rodando direto no aparelho, então o arquivo do usuário não sai do celular ou do computador. O site em Next.js está no ar, e o app Flutter usa um único código para Android, iOS, Windows, macOS, Linux e web, com PDFium (pdfrx) e Syncfusion para gerar miniaturas, editar, proteger e converter PDFs. Tem leitor de PDF, leitor de QR Code pela câmera ou por foto (abre link, copia Pix e senha de Wi-Fi) e limpeza de metadados de fotos: remove GPS, aparelho, autor e certificados de origem de JPG, PNG, WebP e GIF direto nos bytes, sem perder qualidade. Comprimir e Office para PDF usam uma API própria com Ghostscript e LibreOffice em Docker. O app segue a mesma identidade visual do site, com temas claro e escuro e layout próprio para celular e computador.',
    image: './assets/projects/pdfpainel-capa-2.webp',
    tags: ['Flutter', 'Dart', 'Next.js', 'TypeScript', 'PDFium', 'Syncfusion', 'Docker'],
    liveUrl: 'https://pdfparajpg.netlify.app',
    githubUrl: 'https://github.com/thediegosilva/PDFPAINEL',
    featured: true,
    highlights: ['19 ferramentas, 17 no aparelho', 'Android, iOS, desktop e web', 'Leitor de QR Code (câmera ou print)', 'Limpa GPS e metadados de fotos', 'Leitor de PDF integrado', 'Testes automatizados']
  }
];

/**
 * Vagas de Sites. Quando um site ficar pronto, preencha `url` (e opcionalmente
 * `image`) e o card troca automaticamente de "Em breve" para "Visitar site".
 */
export const sites: Site[] = [
  {
    id: 'sorveteria',
    title: 'Sorveteria Gelatto',
    segment: 'Gastronomia',
    description: 'Site de sorveteria com motion design: vídeos que giram com o scroll, cardápio, unidades e pedido.',
    tags: ['TypeScript', 'Vite', 'GSAP', 'Lenis', 'WebGL', 'Canvas 2D'],
    icon: 'ice-cream',
    url: 'https://gelattosorvetes.netlify.app',
    image: './assets/sites/sorveteria-2.webp',
  },
  {
    id: 'academia',
    title: 'PowerFit Academia',
    segment: 'Fitness',
    description: 'Site de academia dark neon: abertura cinematográfica, faíscas que fogem do mouse, faixa cinética e calculadora de IMC que recomenda o treino.',
    tags: ['HTML5', 'CSS3', 'JavaScript', 'Canvas 2D'],
    icon: 'dumbbell',
    url: 'https://powerfitoficial.netlify.app',
    image: './assets/sites/academia-2.webp',
  },
  {
    id: 'ecommerce',
    title: 'VÉRTICE',
    segment: 'E-commerce',
    description: 'Loja full-stack de moda e tech: busca ao vivo, carrinho, checkout com Stripe, painel admin e modo escuro.',
    tags: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Prisma', 'PostgreSQL', 'Stripe'],
    icon: 'shopping-bag',
    url: 'https://lojavertice.netlify.app',
    image: './assets/sites/vertice-2.webp',
  },
];

/**
 * Área da equipe. Quem protege os materiais é o Google Drive: deixe a pasta
 * como "Restrito" e adicione o e-mail de cada membro em Compartilhar.
 */
export const auth = {
  teamUrl: 'https://drive.google.com/drive/folders/13LGwaViDHUplxTLsleYHJhacfCdwLThb',
};
