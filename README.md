# Portfólio de Samuel Pires de Miranda

Site pessoal em português, com projetos de dados, tecnologias, certificações e contato. Feito para mostrar o trabalho de quem busca a primeira vaga em tecnologia (estágio, suporte técnico ou dados júnior).

**No ar:** https://portfolio-samuel-8fam.vercel.app

## O que tem no site

- **Home:** abertura animada, grafo dos projetos que leva ao mapa de pontos (linha do tempo) e a seção de tecnologias.
- **Uma página por projeto**, escrita como estudo de caso: problema, como funciona, decisões, números e uma "peça" visual gerada em código a partir dos dados do próprio projeto (calendário, camadas, fita de commits, entre outras).
- **Tecnologias:** o que já foi usado nos projetos, tirado dos próprios dados dos projetos.
- **Certificações** e **contato** (e-mail, LinkedIn e GitHub).
- **Imagem de compartilhamento (Open Graph) por página**, para a prévia no LinkedIn e no WhatsApp.

## Tecnologias

- [Astro](https://astro.build/) (site estático) e TypeScript
- [Three.js](https://threejs.org/) para a malha WebGL do fundo e [GSAP](https://gsap.com/) + [Lenis](https://lenis.darkroom.engineering/) para animação e rolagem
- CSS próprio, com variáveis (sem biblioteca de componentes)
- Conteúdo dos projetos em Markdown, validado por *content collections* do Astro
- Fontes (Inter Tight e JetBrains Mono) servidas pelo próprio site
- Hospedagem na [Vercel](https://vercel.com/)

## Decisões de projeto

- **Funciona sem efeitos.** Com `prefers-reduced-motion`, sem WebGL ou no celular, o conteúdo continua legível e navegável; no celular não há zoom e a navegação é por toque.
- **Sem rastreadores.** Sem cookies, sem analytics e sem scripts ou fontes de terceiros.
- **Cabeçalhos de segurança** definidos em `vercel.json`: política de conteúdo (CSP) restrita ao próprio site, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, proteção contra *clickjacking* e `Cross-Origin-Opener-Policy`.
- **Dados pessoais mínimos.** O contato público é e-mail, LinkedIn e GitHub. O único PDF publicado é o currículo, em `public/`.

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org/) em uma versão LTS recente.

```bash
npm install
npm run dev        # servidor local em http://localhost:4321
npm test           # testes (Node test runner)
npx astro check    # checagem de tipos
npm run build      # gera o site estático em dist/
npm run preview    # serve o dist/ localmente
```

### Imagens de compartilhamento

Cada projeto tem um cartão em `public/og/`. Para regerar (precisa do `npm run dev` ligado e do Chrome instalado):

```bash
npm run og              # todas
npm run og -- <slug>    # só uma (ou "padrao")
```

## Como adicionar ou editar um projeto

1. Crie ou edite `src/content/projetos/<slug>.md`. Os campos aceitos estão em `src/content.config.ts`, e o build falha se algum campo estiver errado.
2. Rode `npm run dev` e confira a página do projeto.
3. Rode `npm run og -- <slug>` para gerar a imagem de compartilhamento.
4. Rode `npm test` e `npm run build`.

## Estrutura

```text
src/
├── pages/        # rotas: home, projetos, tecnologias, certificações, contato
├── components/   # componentes Astro (abertura, grafo, peças dos projetos, etc.)
├── content/      # os projetos, em Markdown
├── data/         # dados do site e dados públicos usados pelas peças
├── lib/          # lógica pura (mapa, curva, calendário, grafo), com testes
├── scripts/      # código que roda no navegador
└── styles/       # CSS com variáveis (tokens.css)
scripts/          # testes (*.test.mjs) e utilitários (imagens OG, importação de dados)
public/           # ícones, imagens de compartilhamento e o currículo
vercel.json       # cabeçalhos de segurança
```

## Contato

LinkedIn: https://www.linkedin.com/in/samuel-pires-767255349/ · GitHub: https://github.com/SamuelzinPires
