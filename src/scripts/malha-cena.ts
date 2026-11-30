// A cena WebGL da malha, desenhada por um shader próprio. Dois usos, o mesmo desenho:
//   · na caixa da A2: os mesmos pontos do fundo em CSS; com mouse, o cursor acende (nunca escurece) e empurra os
//     pontos com atraso elástico; no toque, eles só derivam;
//   · na cena de rolagem (computador): uma "vista" diz onde está o ponto "projetos", quanto a grade está ampliada,
//     que parte aparece e com que cores, e a malha vai da caixa para a tela inteira e mergulha (Z1 → Z2).
// Só desenha quando algo muda, para fora da tela e com a aba escondida, e simplifica sozinha se o aparelho não der conta.
// Este arquivo (com o Three.js) só é baixado pelo carregador, src/scripts/malha.ts.
import { BufferAttribute, BufferGeometry, Camera, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { corHex, emPx, meioDaGrade, montarGrade, passoDaGrade, TETO, type Nivel } from '../lib/malha';
import { guardarQualidade, qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

const PASSO_MS = 1000 / 60; // a mola anda em passos fixos: 60 Hz e 120 Hz dão o mesmo movimento
const MOLA = 0.14; // puxão em direção ao cursor a cada passo
const ATRITO = 0.74; // quanto da velocidade sobra (menor = freia mais)
const EMPURRAO_PX = 11;
const DERIVA_PX = 1.8;
const QUADRO_LENTO_MS = 24; // média de 30 quadros acima disso = o aparelho não tem folga
const RAIOS_A2 = [1.3, 1.7, 1.7, 1.8, 2.2]; // os mesmos do fundo em CSS (cinza, fraco, azul, claro, verde)
export const CURSOR_A2 = [0.32, 0.62, 1, 1] as const;
const TETO_NA_CENA = 6000; // tela inteira: o passo precisa continuar o da A2 para a grade não saltar

/** O que a cena de rolagem pede à malha. Medidas em px do elemento que contém o canvas. */
export interface Vista {
  passo: number;
  /** Canto da caixa da A2: a grade coincide com a dela. */
  origem: [number, number];
  /** O ponto "projetos": centro das cores e da ampliação. */
  foco: [number, number];
  zoom: number;
  /** Distância na tela até onde vale: verde, azul claro, azul, azul fraco. */
  limites: number[];
  /** Raio do ponto por cor. */
  raios: number[];
  /** Parte visível: x0, y0, x1, y1. */
  recorte: [number, number, number, number];
  opacidade: number;
  /** Raio do efeito do cursor (0 desliga). */
  alcance: number;
  /** Até que fração do raio o cursor acende: verde, azul claro, azul, azul fraco. */
  doCursor: readonly number[];
  /** Quanto o ponto cresce perto do cursor, em px. */
  cresce: number;
}

export interface Malha {
  /** A vista mudou (rolagem): desenhar de novo. */
  redesenhar(): void;
  destruir(): void;
}

// O shader recebe um ponto da grade por vértice, em px, e decide onde ele aparece, de que cor e de que tamanho.
const VERTICE = /* glsl */ `
  attribute float aCentro;   // 1 só no ponto central (o do anel, usado na A2)
  uniform vec2 uTamanho;
  uniform vec2 uFoco;
  uniform float uZoom;
  uniform vec4 uLimites;     // verde, azul claro, azul, azul fraco
  uniform float uRaios[5];
  uniform vec4 uRecorte;
  uniform float uOpacidade;
  uniform vec2 uCursor;
  uniform float uForca;      // 0 sem cursor · 1 com o cursor em cima
  uniform float uAlcance;
  uniform float uEmpurrao;
  uniform float uDeriva;
  uniform float uTempo;
  uniform float uDpr;
  uniform vec4 uDoCursor;
  uniform float uCresce;
  uniform vec3 uCores[5];
  varying vec3 vCor;
  varying float vRaio;
  varying float vLado;
  varying float vCentro;
  varying float vAlfa;

  void main() {
    vec2 base = uFoco + (position.xy - uFoco) * uZoom; // a ampliação parte do ponto "projetos"
    vec2 p = base;
    vCentro = aCentro;
    vCor = uCores[0];
    vRaio = 14.0;
    vLado = 34.0;
    vAlfa = uOpacidade;
    if (aCentro < 0.5) {
      float doFoco = length(base - uFoco);
      float cor = doFoco <= uLimites.x ? 4.0 : doFoco <= uLimites.y ? 3.0 : doFoco <= uLimites.z ? 2.0 : doFoco <= uLimites.w ? 1.0 : 0.0;

      vec2 longeDoCursor = base - uCursor;
      float d = length(longeDoCursor);
      float alcance = max(uAlcance, 1.0);
      float forca = uAlcance > 1.0 ? uForca : 0.0;
      float perto = (1.0 - smoothstep(0.0, alcance, d)) * forca;
      // os pontos abrem espaço em volta do cursor: nada em cima dele, o máximo na metade do raio
      float empurrao = sin(clamp(d / alcance, 0.0, 1.0) * 3.14159) * forca * uEmpurrao;
      p += (d > 0.001 ? longeDoCursor / d : vec2(0.0)) * empurrao;
      p += vec2(sin(uTempo * 0.7 + position.y * 0.045), cos(uTempo * 0.55 + position.x * 0.045)) * uDeriva;

      float corDoCursor = 0.0;
      if (forca > 0.2) {
        float f = d / alcance;
        corDoCursor = f < uDoCursor.x ? 4.0 : f < uDoCursor.y ? 3.0 : f < uDoCursor.z ? 2.0 : f < uDoCursor.w ? 1.0 : 0.0;
      }
      cor = max(cor, corDoCursor); // perto do cursor nunca fica mais escuro que parado
      int i = int(cor + 0.5);
      vCor = uCores[i];
      vRaio = uRaios[i];
      if (i == 4 && doFoco < uZoom * 36.0) vRaio *= 1.25; // os vizinhos do centro são os maiores (Z1 e Z2)
      vRaio += perto * uCresce;
      vLado = vRaio * 2.0 + 2.0;

      float dentro = min(min(base.x - uRecorte.x, uRecorte.z - base.x), min(base.y - uRecorte.y, uRecorte.w - base.y));
      vAlfa *= clamp((dentro + 2.0) / 2.0, 0.0, 1.0);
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
  varying float vAlfa;

  void main() {
    float d = length(gl_PointCoord - 0.5) * vLado;
    if (vCentro > 0.5) {
      float anel = 1.0 - smoothstep(0.5, 1.2, abs(d - 13.0));
      float miolo = 1.0 - smoothstep(2.2, 3.0, d);
      gl_FragColor = vec4(mix(uFundo, uTexto, max(anel, miolo)), (1.0 - smoothstep(13.8, 14.6, d)) * vAlfa);
    } else {
      gl_FragColor = vec4(vCor, (1.0 - smoothstep(vRaio - 0.35, vRaio + 0.55, d)) * vAlfa); // borda suave: ponto redondo
    }
    if (gl_FragColor.a < 0.01) discard;
  }
`;

/**
 * Liga a malha no contexto WebGL já criado num canvas dentro de `caixa`. Sem `vista`, desenha a caixa da A2;
 * com `vista`, segue a cena de rolagem. Avisa por eventos na caixa: "malha:pronta" e "malha:saiu".
 */
export function criarMalha(
  caixa: HTMLElement,
  contexto: WebGL2RenderingContext,
  { comMouse, vista }: { comMouse: boolean; vista?: () => Vista },
): Malha {
  const tela = contexto.canvas as HTMLCanvasElement;
  const nada: Malha = { redesenhar: () => {}, destruir: () => {} };
  let renderizador: WebGLRenderer;
  try {
    renderizador = new WebGLRenderer({ canvas: tela, context: contexto, alpha: true });
  } catch {
    return nada; // o contexto não serve: fica o fundo em CSS
  }

  const estilo = getComputedStyle(caixa);
  const cor = (nome: string) => new Vector3(...corHex(estilo.getPropertyValue(nome)));
  const uniforms = {
    uTamanho: { value: new Vector2(1, 1) },
    uFoco: { value: new Vector2() },
    uZoom: { value: 1 },
    uLimites: { value: new Vector4() },
    uRaios: { value: [...RAIOS_A2] },
    uRecorte: { value: new Vector4() },
    uOpacidade: { value: 1 },
    uCursor: { value: new Vector2() },
    uForca: { value: 0 },
    uAlcance: { value: 120 },
    uEmpurrao: { value: 0 },
    uDeriva: { value: comMouse ? 0 : DERIVA_PX },
    uTempo: { value: 0 },
    uDpr: { value: 1 },
    uDoCursor: { value: new Vector4(...CURSOR_A2) },
    uCresce: { value: 1.8 },
    uCores: { value: ['--cor-linha', '--cor-prox-fraco', '--cor-azul', '--cor-azul-claro', '--cor-verde'].map(cor) },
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

  let nivel: Nivel = comMouse && qualidadeGuardada() === 'completa' ? 'completa' : 'leve';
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

  /** Na caixa da A2 a vista é fixa, tirada das variáveis do CSS (fonte única das medidas). */
  let daCaixa: Vista;
  function vistaDaCaixa(largura: number, altura: number): Vista {
    const raizPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const medida = (nome: string) => emPx(estilo.getPropertyValue(nome), raizPx);
    const passo = passoDaGrade(largura, altura, medida('--malha-passo') || 20, TETO[nivel] - 1);
    const claro = medida('--malha-raio-azul');
    return {
      passo,
      origem: [0, 0],
      foco: [meioDaGrade(largura, passo), meioDaGrade(altura, passo)],
      zoom: 1,
      limites: [medida('--malha-raio-verde'), claro, 0, 0],
      raios: RAIOS_A2,
      recorte: [-2, -2, largura + 2, altura + 2],
      opacidade: 1,
      alcance: Math.max(90, claro * 0.85),
      doCursor: CURSOR_A2,
      cresce: 1.8,
    };
  }
  const vistaAtual = () => (vista ? vista() : daCaixa);

  function desenhar() {
    const v = vistaAtual();
    uniforms.uFoco.value.set(...v.foco);
    uniforms.uZoom.value = v.zoom;
    uniforms.uLimites.value.set(v.limites[0], v.limites[1], v.limites[2], v.limites[3]);
    uniforms.uRaios.value = v.raios;
    uniforms.uRecorte.value.set(...v.recorte);
    uniforms.uOpacidade.value = v.opacidade;
    uniforms.uAlcance.value = v.alcance;
    uniforms.uDoCursor.value.set(v.doCursor[0], v.doCursor[1], v.doCursor[2], v.doCursor[3]);
    uniforms.uCresce.value = v.cresce;
    uniforms.uCursor.value.set(x, y);
    uniforms.uForca.value = forca;
    renderizador.render(cena, camera);
  }

  function montar() {
    const largura = caixa.clientWidth;
    const altura = caixa.clientHeight;
    if (!largura || !altura) return;
    const v = vista ? vista() : (daCaixa = vistaDaCaixa(largura, altura));
    const passo = vista ? passoDaGrade(largura, altura, v.passo, TETO_NA_CENA) : v.passo;
    const chave = `${largura}x${altura}:${passo}:${v.origem}:${nivel}:${devicePixelRatio}`;
    if (chave !== montada) {
      montada = chave;
      const grade = montarGrade(largura, altura, passo, v.origem);
      // o ponto central (só na A2) entra por último, para ser desenhado por cima dos outros
      const total = grade.total + (vista ? 0 : 1);
      const posicoes = new Float32Array(total * 3);
      posicoes.set(grade.posicoes);
      const centro = new Float32Array(total);
      if (!vista) {
        posicoes.set([...v.foco, 0], grade.total * 3);
        centro[grade.total] = 1;
      }
      pontos.geometry.dispose();
      pontos.geometry = new BufferGeometry()
        .setAttribute('position', new BufferAttribute(posicoes, 3))
        .setAttribute('aCentro', new BufferAttribute(centro, 1));

      renderizador.setPixelRatio(Math.min(devicePixelRatio || 1, nivel === 'completa' ? 2 : 1.5));
      renderizador.setSize(largura, altura, false); // false: o tamanho na tela vem do CSS (a CSP não quer style="")
      uniforms.uTamanho.value.set(largura, altura);
      uniforms.uDpr.value = renderizador.getPixelRatio();
      uniforms.uEmpurrao.value = nivel === 'completa' ? EMPURRAO_PX : 0;
    }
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
      guardarQualidade(nivel);
      descartar = 10;
      montar();
    } else {
      guardarQualidade('estatica');
      destruir();
    }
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
        const folga = uniforms.uAlcance.value * 0.5;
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
    tela.replaceWith(tela.cloneNode()); // contexto solto não volta: uma próxima cena começa numa tela nova
    caixa.dispatchEvent(new CustomEvent('malha:saiu'));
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
    caixa.dispatchEvent(new CustomEvent('malha:pronta'));
    ajustar();
  });
  return {
    redesenhar() {
      if (pronta && !destruida && naTela && !rodando) desenhar();
    },
    destruir,
  };
}
