// Animação de entrada do grafo no celular e no tablet (abaixo de 1024 px): é de propósito bem mais simples que a do
// computador. Sem WebGL, sem laço de quadros e sem rolagem amarrada (a rolagem é da cena, em cena-movel.ts): quando o
// desenho entra na tela, uma única vez, cada projeto sai do nó central até o seu lugar (um depois do outro, em tempos diferentes) e as linhas aparecem.
// Usa só transform e opacity (a placa de vídeo cuida; custo desprezível). Com movimento reduzido, ou se o navegador
// não tem a Web Animations API, nada é preparado: o grafo já é a figura final, parada, desenhada no build.
export {}; // arquivo de módulo: as funções daqui não colidem com as de outros scripts

const reduzido = matchMedia('(prefers-reduced-motion: reduce)');

function preparar() {
  const svg = document.querySelector<SVGSVGElement>('.grafo--movel');
  if (!svg || svg.dataset.pronto || reduzido.matches || !('animate' in svg) || !('IntersectionObserver' in window)) return;
  svg.dataset.pronto = '1';

  const animacoes: Animation[] = [];
  const nos = [...svg.querySelectorAll<SVGAElement>('.grafo__no')];
  nos.forEach((no, i) => {
    const atraso = i * 150 + (i % 3) * 40; // cada um na sua hora, sem marcar compasso
    const dx = Number(no.dataset.dx ?? 0);
    const dy = Number(no.dataset.dy ?? 0);
    animacoes.push(
      no.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
          { transform: 'translate(0, 0)', opacity: 1 },
        ],
        { duration: 900, delay: atraso, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'both' },
      ),
    );
  });
  svg.querySelectorAll('.grafo__linha').forEach((linha) =>
    animacoes.push(linha.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 650, fill: 'both' })),
  );
  // o nome do nó central espera os projetos
  svg.querySelectorAll('.grafo__nome--centro').forEach((nome) =>
    animacoes.push(nome.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 300, fill: 'both' })),
  );
  // no fim, cada animação sai de cena (o último quadro é o próprio estado do desenho): a cena de rolagem passa a mandar
  animacoes.forEach((a) => a.finished.then(() => a.cancel()).catch(() => {}));
  animacoes.forEach((a) => a.pause());

  const olho = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      olho.disconnect();
      animacoes.forEach((a) => a.play());
    },
    { threshold: 0.5 },
  );
  olho.observe(svg);
}

document.addEventListener('astro:page-load', preparar);
