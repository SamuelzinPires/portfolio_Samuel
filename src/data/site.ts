// Dados pessoais do site. Fonte: Conteudo-Portfolio.md (única fonte de conteúdo pessoal).
// Sem telefone, de propósito: não é publicado.
const cidade = 'Goiânia, GO';
const modalidade = 'remoto, híbrido ou presencial';

export const site = {
  nome: 'Samuel Pires de Miranda',
  titulo: 'Engenheiro de Dados Júnior',
  /** Selo do topo da home (texto aprovado pelo Samuel em 11/12/2026). */
  selo: 'Aberto a estágio ou vaga júnior',
  cidade,
  modalidade,
  /** Rodapé e cartões de compartilhamento: cidade + modalidade numa linha. */
  local: `${cidade} · ${modalidade}`,
  /** Currículo público em public/ (o único PDF permitido; o botão só aparece se o arquivo existir). */
  curriculo: '/curriculo-samuel-pires-de-miranda.pdf',
  resumo: 'Construo pipelines de dados de ponta a ponta: da extração à carga, com qualidade e orquestração.',
  email: 'samuelpires727@gmail.com',
  linkedin: 'https://www.linkedin.com/in/samuel-pires-767255349/',
  github: 'https://github.com/SamuelzinPires',
} as const;
