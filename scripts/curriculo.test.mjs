import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { arquivoDoCurriculo, curriculoDisponivel } from '../src/lib/curriculo.ts';

test('o caminho do PDF vira um arquivo dentro de public/', () => {
  assert.equal(arquivoDoCurriculo('/curriculo.pdf', '/site/public')?.replaceAll('\\', '/'), '/site/public/curriculo.pdf');
  assert.equal(arquivoDoCurriculo('/curriculo-samuel-pires-de-miranda.pdf', '/p')?.replaceAll('\\', '/'), '/p/curriculo-samuel-pires-de-miranda.pdf');
});

test('só aceita um PDF simples na raiz: nada de pasta, ".." ou outro tipo de arquivo', () => {
  for (const ruim of ['', 'curriculo.pdf', '/pasta/curriculo.pdf', '/../segredo.pdf', '/a/../b.pdf', '/curriculo.docx', '/curriculo.pdf?x=1', '//evil.com/x.pdf', 'https://evil.com/x.pdf']) {
    assert.equal(arquivoDoCurriculo(ruim, '/p'), null, ruim);
  }
});

test('o botão só existe quando o arquivo existe', () => {
  assert.equal(curriculoDisponivel('/curriculo.pdf', () => true, '/p'), true);
  assert.equal(curriculoDisponivel('/curriculo.pdf', () => false, '/p'), false);
});

test('endereço inválido nem chega a perguntar ao disco', () => {
  let perguntou = false;
  assert.equal(curriculoDisponivel('/../x.pdf', () => ((perguntou = true), true), '/p'), false);
  assert.equal(perguntou, false);
});

test('se o PDF do currículo está em public/, é um PDF de verdade (e o botão aparece no build)', { skip: !existsSync(new URL('../public/curriculo-samuel-pires-de-miranda.pdf', import.meta.url)) }, async () => {
  const { site } = await import('../src/data/site.ts');
  assert.equal(curriculoDisponivel(site.curriculo), true);
  const inicio = readFileSync(new URL('../public/curriculo-samuel-pires-de-miranda.pdf', import.meta.url)).subarray(0, 5).toString('latin1');
  assert.equal(inicio, '%PDF-');
});

test('o LinkedIn do site é o endereço que o Samuel confirmou em 11/12/2026 (o antigo estava errado)', async () => {
  const { site } = await import('../src/data/site.ts');
  assert.equal(site.linkedin, 'https://www.linkedin.com/in/samuel-pires-767255349/');
  assert.doesNotMatch(site.linkedin, /samuel-pires-de-miranda/);
});

test('os textos do topo da home são os que o Samuel aprovou em 11/12/2026', async () => {
  const { site } = await import('../src/data/site.ts');
  assert.equal(site.selo, 'Aberto a estágio ou vaga júnior');
  assert.equal(site.cidade, 'Goiânia, GO');
  assert.equal(site.modalidade, 'remoto, híbrido ou presencial');
  assert.equal(site.local, 'Goiânia, GO · remoto, híbrido ou presencial', 'rodapé e cartões de compartilhamento acompanham');
});

test('não publica telefone: o site só tem e-mail, LinkedIn e GitHub como contato', async () => {
  const { site } = await import('../src/data/site.ts');
  assert.deepEqual(Object.keys(site).filter((k) => /tel|fone|whats|cpf|endereco/i.test(k)), []);
  assert.doesNotMatch(JSON.stringify(site), /\(?\d{2}\)?\s?9?\d{4}-?\d{4}/, 'nenhum número de telefone nos dados');
});
