// A cena WebGL da malha: os mesmos pontos do fundo em CSS, desenhados por um shader próprio.
//   · com mouse, o cursor acende os pontos (azul → azul claro → verde, nunca mais escuro que parado) e os empurra,
//     com atraso elástico (uma mola persegue o ponteiro);
//   · no toque, os pontos só derivam devagar (o dedo é da rolagem).
// Só desenha quando algo muda, para fora da tela e com a aba escondida, e simplifica sozinha se o aparelho não der conta.
// Este arquivo (com o Three.js) só é baixado pelo carregador, src/scripts/malha.ts.
import { BufferAttribute, BufferGeometry, Camera, Points, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { corHex, emPx, meioDaGrade, montarGrade, passoDaGrade, TETO, type Nivel } from '../lib/malha';
import { adicionar, remover } from './ticker';

const PASSO_MS = 1000 / 60; // a mola anda em passos fixos: 60 Hz e 120 Hz dão o mesmo movimento
const MOLA = 0.14; // puxão em direção ao cursor a cada passo
const ATRITO = 0.74; // quanto da velocidade sobra (menor = freia mais)
const EMPURRAO_PX = 11;
const DERIVA_PX = 1.8;
const QUADRO_LENTO_MS = 24; // média de 30 quadros acima disso = o aparelho não tem folga

// O shader recebe um ponto por vértice, em pixels da página, e decide onde ele fica, de que cor e de que tamanho.
const VERTICE = /* glsl */ `
  attribute float aCor;      // cor do ponto parado: 0 cinza · 1 azul · 2 azul claro · 3 verde
  attribute float aCentro;   // 1 só no ponto central (o do anel)
  uniform vec2 uTamanho;
  uniform vec2 uCursor;
  uniform float uForca;      // 0 sem cursor · 1 com o cursor em cima
  uniform float uRaio;
  uniform float uEmpurrao;
  uniform float uDeriva;
  uniform float uTempo;
  uniform float uDpr;
  uniform vec3 uCores[4];
  varying vec3 vCor;
  varying float vRaio;
  varying float vLado;
  varying float vCentro;

  void main() {
    vec2 p = position.xy;
    vCentro = aCentro;
    vCor = uCores[0];
    vRaio = 14.0;
    vLado = 34.0;
    if (aCentro < 0.5) {
      vec2 longeDoCursor = position.xy - uCursor;
      float d = length(longeDoCursor);
      float perto = (1.0 - smoothstep(0.0, uRaio, d)) * uForca;
      // os pontos abrem espaço em volta do cursor: nada em cima dele, o máximo na metade do raio
      float empurrao = sin(clamp(d / uRaio, 0.0, 1.0) * 3.14159) * uForca * uEmpurrao;
      p += (d > 0.001 ? longeDoCursor / d : vec2(0.0)) * empurrao;
      p += vec2(sin(uTempo * 0.7 + position.y * 0.045), cos(uTempo * 0.55 + position.x * 0.045)) * uDeriva;

      float corDoCursor = 0.0;
      if (uForca > 0.2) {
        if (d < uRaio * 0.32) corDoCursor = 3.0;
        else if (d < uRaio * 0.62) corDoCursor = 2.0;
        else if (d < uRaio) corDoCursor = 1.0;
      }
      float cor = max(aCor, corDoCursor);
      vCor = uCores[int(cor + 0.5)];
      float raioParado = cor < 0.5 ? 1.3 : cor < 1.5 ? 1.7 : cor < 2.5 ? 1.8 : 2.2; // os mesmos do CSS
      vRaio = raioParado + perto * 1.8;
      vLado = vRaio * 2.0 + 2.0;
    }
    gl_Position = vec4(p.x / uTamanho.x * 2.0 - 1.0, 1.0 - p.y / uTamanho.y * 2.0, 0.0, 1.0);
    gl_PointSize = vLado * uDpr;
  }
`;

// Cada ponto é um quadradinho; aqui ele vira um círculo (ou o anel central, com um miolo).
const FRAGMENTO = /* glsl */ `
  uniform vec3 uFundo;
  uniform vec3 uTexto;
  varying vec3 vCor;
  varying float vRaio;
  varying float vLado;
  varying float vCentro;

  void main() {
    float d = length(gl_PointCoord - 0.5) * vLado;
    if (vCentro > 0.5) {
      float anel = 1.0 - smoothstep(0.5, 1.2, abs(d - 13.0));
      float miolo = 1.0 - smoothstep(2.2, 3.0, d);
      gl_FragColor = vec4(mix(uFundo, uTexto, max(anel, miolo)), 1.0 - smoothstep(13.8, 14.6, d));
    } else {
      gl_FragColor = vec4(vCor, 1.0 - smoothstep(vRaio - 0.35, vRaio + 0.55, d)); // borda suave: ponto redondo
    }
    if (gl_FragColor.a < 0.01) discard;
  }
`;

/**
 * Liga a malha dentro de `caixa` (um .malha com um <canvas>), no contexto WebGL já criado nele.
 * Devolve a função que desliga e libera tudo.
 */
export function criarMalha(caixa: HTMLElement, contexto: WebGL2RenderingContext, { comMouse }: { comMouse: boolean }): () => void {
  const tela = contexto.canvas as HTMLCanvasElement;
  let renderizador: WebGLRenderer;
  try {
    renderizador = new WebGLRenderer({ canvas: tela, context: contexto, alpha: true });
  } catch {
    return () => {}; // o contexto não serve: fica o fundo em CSS
  }

  const estilo = getComputedStyle(caixa);
  const cor = (nome: string) => new Vector3(...corHex(estilo.getPropertyValue(nome)));
  const uniforms = {
    uTamanho: { value: new Vector2(1, 1) },
    uCursor: { value: new Vector2() },
    uForca: { value: 0 },
    uRaio: { value: 120 },
    uEmpurrao: { value: 0 },
    uDeriva: { value: comMouse ? 0 : DERIVA_PX },
    uTempo: { value: 0 },
    uDpr: { value: 1 },
    uCores: { value: [cor('--cor-linha'), cor('--cor-azul'), cor('--cor-azul-claro'), cor('--cor-verde')] },
    uFundo: { value: cor('--cor-fundo') },
    uTexto: { value: cor('--cor-texto') },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const pontos = new Points(new BufferGeometry(), material);
  pontos.frustumCulled = false; // as posições estão em pixels: o corte por câmera do Three não se aplica
  const cena = new Scene().add(pontos);
  const camera = new Camera();

  let nivel: Nivel = comMouse ? 'completa' : 'leve';
  let montada = '';
  let destruida = false;
  let pronta = false; // o shader já foi compilado
  let rodando = false;
  let naTela = true;
  // mola: (x, y) persegue o ponteiro (ax, ay); a força sobe e desce quando ele entra e sai
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let ax = 0;
  let ay = 0;
  let forca = 0;
  let alvoForca = 0;
  let acumulado = 0;
  // medidor de quadros
  let descartar = 10;
  let soma = 0;
  let medidos = 0;

  const parada = () =>
    Math.abs(ax - x) < 0.1 && Math.abs(ay - y) < 0.1 && Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1 && Math.abs(alvoForca - forca) < 0.004;

  function desenhar() {
    uniforms.uCursor.value.set(x, y);
    uniforms.uForca.value = forca;
    renderizador.render(cena, camera);
  }

  function montar() {
    const largura = caixa.clientWidth;
    const altura = caixa.clientHeight;
    const chave = `${largura}x${altura}:${nivel}:${devicePixelRatio}`;
    if (!largura || !altura || chave === montada) return;
    montada = chave;

    const raizPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const medida = (nome: string) => emPx(estilo.getPropertyValue(nome), raizPx);
    const passo = passoDaGrade(largura, altura, medida('--malha-passo') || 20, TETO[nivel] - 1);
    const grade = montarGrade(largura, altura, passo, medida('--malha-raio-azul'), medida('--malha-raio-verde'));

    // o ponto central entra por último, para ser desenhado por cima dos outros
    const total = grade.total + 1;
    const posicoes = new Float32Array(total * 3);
    posicoes.set(grade.posicoes);
    posicoes.set([meioDaGrade(largura, passo), meioDaGrade(altura, passo), 0], grade.total * 3);
    const cores = new Float32Array(total);
    cores.set(grade.cores);
    const centro = new Float32Array(total);
    centro[grade.total] = 1;

    pontos.geometry.dispose();
    pontos.geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(posicoes, 3))
      .setAttribute('aCor', new BufferAttribute(cores, 1))
      .setAttribute('aCentro', new BufferAttribute(centro, 1));

    renderizador.setPixelRatio(Math.min(devicePixelRatio || 1, nivel === 'completa' ? 2 : 1.5));
    renderizador.setSize(largura, altura, false); // false: o tamanho na tela vem do CSS (a CSP não quer style="")
    uniforms.uTamanho.value.set(largura, altura);
    uniforms.uDpr.value = renderizador.getPixelRatio();
    uniforms.uRaio.value = Math.max(90, medida('--malha-raio-azul') * 0.85);
    uniforms.uEmpurrao.value = nivel === 'completa' ? EMPURRAO_PX : 0;
    if (pronta) desenhar();
  }

  /** Média de 30 quadros lenta demais: primeiro simplifica; se continuar, volta ao fundo em CSS. */
  function medir(delta: number) {
    if (descartar > 0) {
      descartar--;
      return;
    }
    soma += delta;
    if (++medidos < 30) return;
    const media = soma / medidos;
    soma = 0;
    medidos = 0;
    if (media <= QUADRO_LENTO_MS) return;
    if (nivel === 'completa') {
      nivel = 'leve';
      descartar = 10;
      montar();
    } else destruir();
  }

  function quadro(tempo: number, delta: number) {
    acumulado = Math.min(acumulado + delta, 100);
    for (; acumulado >= PASSO_MS; acumulado -= PASSO_MS) {
      vx = (vx + (ax - x) * MOLA) * ATRITO;
      vy = (vy + (ay - y) * MOLA) * ATRITO;
      x += vx;
      y += vy;
      forca += (alvoForca - forca) * 0.12;
    }
    if (!comMouse) uniforms.uTempo.value = tempo / 1000;
    else if (parada()) {
      x = ax;
      y = ay;
      forca = alvoForca;
      vx = vy = 0;
    }
    desenhar();
    medir(delta);
    ajustar();
  }

  /** Liga o laço (o mesmo do site inteiro) só enquanto houver o que mostrar. */
  function ajustar() {
    const precisa = pronta && !destruida && naTela && !document.hidden && (!comMouse || !parada());
    if (precisa === rodando) return;
    rodando = precisa;
    if (precisa) adicionar(quadro);
    else remover(quadro);
  }

  const controle = new AbortController();
  const opcoes = { signal: controle.signal, passive: true };
  if (comMouse) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = caixa.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        const folga = uniforms.uRaio.value * 0.5;
        const dentro = px > -folga && px < r.width + folga && py > -folga && py < r.height + folga;
        if (dentro) {
          if (forca < 0.02) {
            x = px; // chegando: a mola nasce no ponteiro, em vez de atravessar a malha
            y = py;
          }
          ax = px;
          ay = py;
        }
        alvoForca = dentro ? 1 : 0;
        ajustar();
      },
      opcoes,
    );
    document.documentElement.addEventListener(
      'mouseleave',
      () => {
        alvoForca = 0;
        ajustar();
      },
      opcoes,
    );
  }
  document.addEventListener('visibilitychange', ajustar, opcoes);
  tela.addEventListener('webglcontextlost', () => destruir(), opcoes);

  const olhoTela = new IntersectionObserver((entradas) => {
    naTela = entradas.some((e) => e.isIntersecting);
    ajustar();
  });
  const olhoTamanho = new ResizeObserver(() => !destruida && montar());

  function destruir() {
    if (destruida) return;
    destruida = true;
    controle.abort();
    olhoTela.disconnect();
    olhoTamanho.disconnect();
    ajustar();
    caixa.classList.remove('malha--webgl');
    pontos.geometry.dispose();
    material.dispose();
    renderizador.dispose();
    renderizador.forceContextLoss();
    tela!.replaceWith(tela!.cloneNode()); // contexto solto não volta: uma próxima cena começa numa tela nova
  }

  montar();
  olhoTela.observe(caixa);
  olhoTamanho.observe(caixa);
  // compila o shader sem travar a página; só então desenha o 1º quadro e tira o fundo em CSS
  renderizador.compileAsync(cena, camera).then(() => {
    if (destruida) return;
    pronta = true;
    desenhar();
    caixa.classList.add('malha--webgl');
    ajustar();
  });
  return destruir;
}
