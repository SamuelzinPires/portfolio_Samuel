// Contas da cena "pontos viram cartões" (src/lib/tecnologias-cena.ts) e o contrato do CSS do palco preso. `npm test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  agendaDosCartoes,
  chegadaDoPonto,
  fimDoVoo,
  logVisivel,
  opacidadeDaLinha,
  poseDoCartao,
  progressoBruto,
  progressoDaCena,
  revelaDaSecao,
  saidaSuave,
  TEC,
  ultimoQueSaiu,
  viagemDoPonto,
} from '../src/lib/tecnologias-cena.ts';

const N = 8; // pontos (projetos)
// como no site: 21 cartões, a maioria nascida de poucos projetos, e 6 sem projeto (-1)
const ORIGENS = [0, 0, 0, 6, 7, 0, 3, 2, -1, 3, 6, 5, 5, 0, 0, -1, -1, -1, 3, -1, -1];
const AGENDA = agendaDosCartoes(ORIGENS, N);
const perto = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('chegada dos pontos: o mais novo (à direita) chega primeiro, o mais antigo por último, em passos iguais', () => {
  perto(chegadaDoPonto(N - 1, N), TEC.chegada[0]);
  perto(chegadaDoPonto(0, N), TEC.chegada[1]);
  for (let j = 1; j < N; j++) assert.ok(chegadaDoPonto(j, N) < chegadaDoPonto(j - 1, N), 'a fila está fora de ordem');
  perto(chegadaDoPonto(3, N) - chegadaDoPonto(4, N), (TEC.chegada[1] - TEC.chegada[0]) / (N - 1));
  assert.equal(chegadaDoPonto(0, 1), TEC.chegada[0], 'um ponto só não quebra');
});

test('agenda: cada cartão sai quando o seu ponto chega; os do mesmo ponto saem em fila, na ordem da tela', () => {
  ORIGENS.forEach((o, i) => {
    if (o < 0) return;
    const [de, ate] = AGENDA[i];
    assert.ok(de >= chegadaDoPonto(o, N) - 1e-12, `o cartão ${i} sai antes do ponto ${o} chegar`);
    perto(ate - de, TEC.duracao);
  });
  const doPonto0 = ORIGENS.map((o, i) => (o === 0 ? i : -1)).filter((i) => i >= 0);
  doPonto0.forEach((i, k) => perto(AGENDA[i][0], chegadaDoPonto(0, N) + k * TEC.passoCartao));
});

test('agenda: os cartões sem projeto saem só depois do último ponto, também em fila; origem fora da faixa conta como sem projeto', () => {
  const semPonto = ORIGENS.map((o, i) => (o < 0 ? i : -1)).filter((i) => i >= 0);
  semPonto.forEach((i, k) => {
    perto(AGENDA[i][0], TEC.semPonto + k * TEC.passoSemPonto);
    assert.ok(AGENDA[i][0] >= chegadaDoPonto(0, N), 'saiu antes de o último ponto chegar');
  });
  assert.deepEqual(agendaDosCartoes([99, -5], N), [
    [TEC.semPonto, TEC.semPonto + TEC.duracao],
    [TEC.semPonto + TEC.passoSemPonto, TEC.semPonto + TEC.passoSemPonto + TEC.duracao],
  ]);
  assert.deepEqual(agendaDosCartoes([], N), []);
});

test('agenda: tudo termina antes de p = 1 (nada fica pela metade ao soltar)', () => {
  assert.ok(fimDoVoo(AGENDA) < 1, `o último cartão só chega em ${fimDoVoo(AGENDA)}`);
  assert.equal(fimDoVoo([]), 0);
});

test('todo cartão termina no lugar: sem deslocamento, tamanho cheio, tudo visível', () => {
  for (const janela of AGENDA) {
    const pose = poseDoCartao(1, janela, { dx: 400, dy: -300 });
    assert.equal(pose.t, 1);
    assert.equal(pose.dx, 0);
    assert.equal(pose.dy, 0);
    assert.equal(pose.escala, 1);
    assert.equal(pose.opacidade, 1);
    assert.equal(pose.conteudo, 1);
    assert.equal(pose.raio, 0);
  }
});

test('antes de sair, o cartão está no ponto de origem, pequeno e invisível', () => {
  for (const janela of AGENDA) {
    const pose = poseDoCartao(-1, janela, { dx: 400, dy: -300 });
    assert.equal(pose.t, 0);
    assert.equal(pose.dx, 400);
    assert.equal(pose.dy, -300);
    assert.equal(pose.escala, TEC.escalaInicial);
    assert.equal(pose.opacidade, 0);
    assert.equal(pose.conteudo, 0);
    assert.equal(pose.raio, TEC.raioExtra);
  }
});

test('a viagem do cartão é contínua e não anda para trás: t, escala e conteúdo só crescem com a rolagem', () => {
  for (const i of [0, 7, ORIGENS.length - 1]) {
    let ant = poseDoCartao(-0.5, AGENDA[i], { dx: 100, dy: 100 });
    for (let k = 1; k <= 600; k++) {
      const pose = poseDoCartao(-0.5 + (k / 600) * 1.5, AGENDA[i], { dx: 100, dy: 100 });
      assert.ok(pose.t >= ant.t - 1e-12 && pose.escala >= ant.escala - 1e-12 && pose.conteudo >= ant.conteudo - 1e-12);
      assert.ok(Math.abs(pose.dx) <= Math.abs(ant.dx) + 1e-9, 'o cartão se afastou do lugar');
      ant = pose;
    }
  }
});

test('determinística: a mesma rolagem dá a mesma pose; fora da janela valem as pontas', () => {
  const a = poseDoCartao(0.4, AGENDA[5], { dx: 30, dy: -20 });
  poseDoCartao(0.9, AGENDA[5], { dx: 30, dy: -20 });
  assert.deepEqual(poseDoCartao(0.4, AGENDA[5], { dx: 30, dy: -20 }), a);
  assert.deepEqual(poseDoCartao(-3, AGENDA[2], { dx: 1, dy: 2 }), poseDoCartao(-1, AGENDA[2], { dx: 1, dy: 2 }));
  assert.deepEqual(poseDoCartao(7, AGENDA[2], { dx: 1, dy: 2 }), poseDoCartao(1, AGENDA[2], { dx: 1, dy: 2 }));
});

test('saída suave: 0 → 0, 1 → 1, sai rápido (já passou da metade com 1/3 do caminho)', () => {
  assert.equal(saidaSuave(0), 0);
  assert.equal(saidaSuave(1), 1);
  assert.ok(saidaSuave(1 / 3) > 0.6);
});

test('viagem dos pontos: antes da corrida estão fora (invisíveis, na entrada); depois do lançamento sumiram', () => {
  for (let j = 0; j < N; j++) {
    const antes = viagemDoPonto(-2, j, N);
    assert.equal(antes.t, 0);
    assert.equal(antes.opacidade, 0);
    assert.equal(antes.escala, 1);
    const depois = viagemDoPonto(5, j, N);
    assert.equal(depois.opacidade, 0, `o ponto ${j} não sumiu depois de lançado`);
    assert.equal(depois.t, 1);
    assert.equal(depois.escala, 1 - TEC.escalaSaida);
  }
});

test('viagem dos pontos: chega ao lugar visível, e só então é lançado (encolhe e some)', () => {
  for (let j = 0; j < N; j++) {
    const chega = chegadaDoPonto(j, N);
    const no = viagemDoPonto(chega, j, N);
    assert.equal(no.t, 1, `o ponto ${j} não está no lugar na chegada`);
    assert.equal(no.opacidade, 1);
    assert.equal(no.escala, 1);
    const meio = viagemDoPonto(chega + TEC.saida / 2, j, N);
    assert.ok(meio.opacidade > 0 && meio.opacidade < 1 && meio.escala < 1 && meio.escala > 1 - TEC.escalaSaida, 'sem lançamento gradual');
    assert.equal(viagemDoPonto(chega + TEC.saida, j, N).opacidade, 0);
  }
});

test('viagem dos pontos: nunca anda para trás antes do lançamento e fica sempre em 0–1', () => {
  for (let j = 0; j < N; j++) {
    const chega = chegadaDoPonto(j, N);
    let ant = viagemDoPonto(-0.6, j, N);
    for (let k = 1; k <= 600; k++) {
      const p = -0.6 + (k / 600) * 1.4;
      const v = viagemDoPonto(p, j, N);
      assert.ok(v.t >= ant.t - 1e-12, `o ponto ${j} andou para trás`);
      assert.ok(v.t >= 0 && v.t <= 1 && v.opacidade >= 0 && v.opacidade <= 1 && v.escala > 0 && v.escala <= 1);
      if (p <= chega) assert.ok(v.opacidade >= ant.opacidade - 1e-12, `o ponto ${j} apagou antes de chegar`);
      ant = v;
    }
  }
});

test('viagem dos pontos: um ponto só não quebra; é determinística', () => {
  assert.equal(viagemDoPonto(TEC.chegada[0], 0, 1).t, 1);
  const a = viagemDoPonto(-0.1, 3, 8);
  viagemDoPonto(0.2, 3, 8);
  assert.deepEqual(viagemDoPonto(-0.1, 3, 8), a);
});

test('linha: inteira enquanto houver ponto nela, some depois que o último ponto saiu', () => {
  const ultimoSai = chegadaDoPonto(0, N) + TEC.saida;
  assert.equal(opacidadeDaLinha(-1, N), 1);
  assert.equal(opacidadeDaLinha(ultimoSai, N), 1);
  assert.equal(opacidadeDaLinha(ultimoSai + TEC.linhaSome, N), 0);
  assert.equal(opacidadeDaLinha(1, N), 0);
  const meio = opacidadeDaLinha(ultimoSai + TEC.linhaSome / 2, N);
  assert.ok(meio > 0 && meio < 1);
});

test('log: o último cartão que saiu avança, e a linha de log some quando o último chega', () => {
  assert.equal(ultimoQueSaiu(-1, AGENDA), -1);
  assert.equal(logVisivel(-1, AGENDA), false, 'sem cartão ainda: nada no log');
  const primeiro = AGENDA.reduce((m, [de]) => Math.min(m, de), Infinity);
  assert.equal(AGENDA[ultimoQueSaiu(primeiro, AGENDA)][0], primeiro);
  assert.equal(logVisivel(primeiro + 0.01, AGENDA), true);
  assert.equal(logVisivel(fimDoVoo(AGENDA), AGENDA), false);
  assert.equal(logVisivel(1, AGENDA), false);
  assert.equal(ultimoQueSaiu(1, AGENDA) >= 0, true);
});

test('progresso: 0 antes de prender, 1 depois de soltar, linear no meio, sem dividir por zero', () => {
  assert.equal(progressoDaCena(500, 76, 1000), 0);
  assert.equal(progressoDaCena(76, 76, 1000), 0);
  perto(progressoDaCena(-424, 76, 1000), 0.5);
  assert.equal(progressoDaCena(-5000, 76, 1000), 1);
  assert.equal(progressoDaCena(-5000, 76, 0), 0);
});

test('progresso bruto: negativo antes de prender, maior que 1 depois de soltar, e o limitado é o recorte dele', () => {
  assert.ok(progressoBruto(500, 76, 1000) < 0);
  perto(progressoBruto(500, 76, 1000), -0.424);
  assert.ok(progressoBruto(-5000, 76, 1000) > 1);
  assert.equal(progressoBruto(-5000, 76, 0), 0);
  for (const topo of [900, 500, 76, -100, -424, -900, -5000]) {
    const bruto = progressoBruto(topo, 76, 1000);
    assert.equal(progressoDaCena(topo, 76, 1000), Math.min(1, Math.max(0, bruto)));
  }
});

test('a seção aparece aos poucos antes de prender: 0 longe, 1 ao entrar, sem andar para trás', () => {
  assert.equal(revelaDaSecao(-5), 0);
  assert.equal(revelaDaSecao(TEC.entrada[0]), 0);
  assert.equal(revelaDaSecao(TEC.entrada[1]), 1);
  assert.equal(revelaDaSecao(0), 1);
  assert.equal(revelaDaSecao(1.5), 1);
  let ant = 0;
  for (let k = 0; k <= 200; k++) {
    const r = revelaDaSecao(-0.5 + k / 200);
    assert.ok(r >= ant - 1e-12 && r >= 0 && r <= 1, 'a revelação andou para trás ou saiu de 0–1');
    ant = r;
  }
});

test('ordem das fases: a seção aparece, os pontos correm (o primeiro já antes de prender), o último chega depois de prender, e a linha some no fim', () => {
  const primeiroComeca = chegadaDoPonto(N - 1, N) - TEC.corrida;
  assert.ok(TEC.entrada[0] <= primeiroComeca && primeiroComeca < 0, 'a fila tem que começar a correr antes de prender e depois de a seção surgir');
  assert.ok(TEC.entrada[1] <= 0, 'a seção tem que estar inteira ao prender');
  assert.ok(chegadaDoPonto(0, N) > 0, 'o último ponto deveria chegar já com a tela presa');
  assert.ok(chegadaDoPonto(N - 1, N) < chegadaDoPonto(0, N));
  assert.ok(TEC.semPonto >= chegadaDoPonto(0, N), 'cartões sem projeto saindo antes de o último ponto chegar');
  assert.ok(chegadaDoPonto(0, N) + TEC.saida + TEC.linhaSome <= fimDoVoo(AGENDA), 'a linha ficaria apagada antes de os cartões acabarem de voar');
  assert.ok(fimDoVoo(AGENDA) <= 1);
});

// ── contrato do CSS: o trilho do JS é o do CSS ──────────────────────────────
const css = readFileSync(new URL('../src/styles/tecnologias.css', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');
const regra = (seletor) => {
  const m = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((x) => x[1].trim() === seletor);
  assert.ok(m, `regra ${seletor} não existe`);
  return m[2];
};

test('CSS: o trilho tem a altura de TEC.trilhoSvh e o palco prende abaixo da barra', () => {
  assert.match(regra('html[data-tec] .tec-fixo'), new RegExp(`height:\\s*calc\\(100svh - var\\(--alt-barra, [^)]+\\) \\+ ${TEC.trilhoSvh}svh\\)`));
  const palco = regra('html[data-tec] .tec-fixo__palco');
  assert.match(palco, /position:\s*sticky/);
  assert.match(palco, /top:\s*var\(--alt-barra/);
  assert.match(palco, /height:\s*calc\(100svh - var\(--alt-barra/);
});

test('CSS: a cena só existe sob html[data-tec] (sem o atributo, a seção é a versão parada)', () => {
  const soltas = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => /tec-fixo|tec__voo|tec__ponto|tec__fio|tec__log/.test(s));
  for (const s of soltas) {
    if (/^\.tec__(voo|fio|ponto|log)$/.test(s)) continue; // base escondida: .tec__voo { display: none }
    assert.match(s, /^html\[data-tec\]/, `"${s}" vale fora da cena`);
  }
  assert.match(regra('.tec__voo'), /display:\s*none/);
});

test('CSS: o respiro antes das tecnologias existe e a cena não tem pontinhos extras de dados', () => {
  assert.match(regra('html[data-tec] .tec-fixo'), /margin-top:\s*clamp\(/);
  assert.doesNotMatch(css, /tec__dado/, 'os pontinhos dos dados foram trocados pelos pontos grandes em movimento');
});
