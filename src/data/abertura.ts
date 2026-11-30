// "Dados sujos" da abertura (prints A0 e A1). É decoração: nada aqui é dado pessoal ou real.

/** O nome embaralhado. Cada palavra tem o mesmo número de letras da palavra certa (o teste confere). */
export const nomeCaos = 'S@mu3l P!r3s d3 M1r@nd@';

type Tamanho = 'p' | 'm' | 'g';
type Cor = 'apagado' | 'azul' | 'ambar' | 'texto';

export interface Fragmento {
  texto: string;
  /** Posição na tela, em % (transcrita do print A0). */
  x: number;
  y: number;
  giro: number;
  tamanho: Tamanho;
  cor: Cor;
  /** Aparece também no celular (lá há menos peças). */
  celular?: boolean;
}

const f = (texto: string, x: number, y: number, giro: number, tamanho: Tamanho, cor: Cor = 'apagado', celular = false): Fragmento => ({
  texto,
  x,
  y,
  giro,
  tamanho,
  cor,
  celular,
});

export const fragmentos: Fragmento[] = [
  f('500', 1, 15, -25, 'g', 'apagado', true),
  f('0x3F', 17, 11, 12, 'm'),
  f('SELECT *', 30, 10, -14, 'g', 'azul', true),
  f('NULL', 41, 6, -22, 'g', 'texto', true),
  f('FF FE', 36, 3, 40, 'p'),
  f('???', 51, 5, -30, 'p'),
  f('404', 43, 14, -30, 'm', 'apagado', true),
  f('-1', 57, 8, -55, 'g'),
  f('SELECT *', 60, 4, -20, 'p'),
  f('dup', 67, 5, 12, 'm', 'azul', true),
  f('retry 3/3', 60, 14, -38, 'm'),
  f('retry 3/3', 72, 6, 28, 'm'),
  f('tmp_fi', 88, 9, -30, 'g'),
  f('WARN', 17, 23, 0, 'p', 'ambar', true),
  f('0000-00-00', 20, 31, 28, 'p', 'texto', true),
  f('404', 54, 25, 0, 'm', 'texto'),
  f('utf-8?', 68, 28, -12, 'g', 'apagado', true),
  f('tmp_final_v2', 79, 25, 28, 'g'),
  f('INFO', 69, 38, -45, 'm', 'apagado'),
  f('NA', 89, 42, -30, 'g', 'apagado', true),
  f('[ ]', 93, 18, 15, 'g', 'azul', true),
  f('Ã£', 92, 12, 50, 'm', 'azul'),
  f('NULL', 80, 51, -8, 'g', 'apagado', true),
  f('\\x00', 61, 43, 10, 'm', 'texto'),
  f('///', 95, 46, -10, 'm'),
  f('duplicado', 76, 56, 0, 'p'),
  f('1970-01-01', 34, 56, -10, 'p'),
  f('INFO', 39, 55, 20, 'm', 'azul', true),
  f('???', 50, 55, -40, 'm'),
  f('404', 1, 48, -40, 'p', 'azul'),
  f('id,nome,data', 9, 59, 35, 'p', 'texto', true),
  f('INFO', 16, 67, -40, 'p', 'azul'),
  f('Ã£', 19, 59, 0, 'm', 'texto', true),
  f('NaN', 23, 67, 0, 'p'),
  f('dup', 22, 70, 45, 'm'),
  f('#REF!', 40, 67, 12, 'p', 'azul', true),
  f('timeout', 26, 73, 30, 'p'),
  f('SELECT *', 68, 65, 38, 'm', 'apagado', true),
  f('null,null', 4, 76, 0, 'm'),
  f('null,null', 9, 80, 40, 'p'),
  f('SELECT *', 14, 81, 50, 'p'),
  f('NULL', 33, 83, 0, 'g', 'apagado', true),
  f('???', 44, 84, 0, 'g', 'texto'),
  f('{ }', 87, 76, 0, 'm', 'texto', true),
  f('campo vazio', 92, 76, -15, 'p', 'texto'),
  f('ERR', 44, 76, 30, 'p', 'ambar'),
  f('utf-8?', 49, 80, 0, 'p'),
];
