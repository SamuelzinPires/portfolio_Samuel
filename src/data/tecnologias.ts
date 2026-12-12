// Tecnologias que o Samuel usa nos projetos e as que está aprofundando. A lista é a do README público do perfil
// (seção "Tecnologias") mais a AWS (o AgroTech usa S3, Lambda, Athena e IAM). Azure e NumPy ficam de fora até ele pedir.
// Nada aqui vira número na tela: a ligação com o `stack` dos projetos só decide de onde cada cartão sai na animação.
// Ícones: arquivos locais em src/assets/tecnologias (Devicon, MIT; Simple Icons, CC0; as licenças estão na mesma pasta).
// Sem ícone = monograma em texto. Não há linha de créditos na tela (decisão do Samuel em 12/12/2026).

export type GrupoId = 'dados' | 'orquestracao' | 'qualidade' | 'ferramentas' | 'aprofundando';

export interface Grupo {
  id: GrupoId;
  titulo: string;
}

/** Na ordem em que aparecem (da esquerda para a direita; "Em aprofundamento" é a faixa de baixo, apagada). */
export const GRUPOS: readonly Grupo[] = [
  { id: 'dados', titulo: 'Dados' },
  { id: 'orquestracao', titulo: 'Orquestração e infraestrutura' },
  { id: 'qualidade', titulo: 'Qualidade, APIs e apps' },
  { id: 'ferramentas', titulo: 'Ferramentas' },
  { id: 'aprofundando', titulo: 'Em aprofundamento' },
];

export interface Tecnologia {
  id: string;
  nome: string;
  grupo: GrupoId;
  /** Nome do arquivo em src/assets/tecnologias (sem o .svg). Falta = usa o monograma. */
  icone?: string;
  /** Duas letras no lugar do logotipo, quando não há ícone. */
  monograma?: string;
  /** Como a tecnologia aparece escrita no `stack` dos projetos (minúsculas, sem versão). */
  aliases: readonly string[];
}

export const TECNOLOGIAS: readonly Tecnologia[] = [
  { id: 'python', nome: 'Python', grupo: 'dados', icone: 'python', aliases: ['python'] },
  { id: 'postgresql', nome: 'PostgreSQL', grupo: 'dados', icone: 'postgresql', aliases: ['postgresql', 'postgres'] },
  { id: 'pandas', nome: 'Pandas', grupo: 'dados', icone: 'pandas', aliases: ['pandas'] },
  { id: 'duckdb', nome: 'DuckDB', grupo: 'dados', icone: 'duckdb', aliases: ['duckdb'] },

  { id: 'airflow', nome: 'Airflow', grupo: 'orquestracao', icone: 'airflow', aliases: ['airflow', 'airflow 3', 'apache airflow'] },
  { id: 'docker', nome: 'Docker', grupo: 'orquestracao', icone: 'docker', aliases: ['docker'] },
  { id: 'githubactions', nome: 'GitHub Actions', grupo: 'orquestracao', icone: 'githubactions', aliases: ['github actions', 'gh actions'] },
  { id: 'aws', nome: 'AWS', grupo: 'orquestracao', icone: 'aws', aliases: ['aws', 's3', 'lambda', 'athena', 'iam'] },
  { id: 'linux', nome: 'Linux', grupo: 'orquestracao', icone: 'linux', aliases: ['linux'] },

  { id: 'pytest', nome: 'pytest', grupo: 'qualidade', icone: 'pytest', aliases: ['pytest', 'pytest-cov'] },
  { id: 'pandera', nome: 'Pandera', grupo: 'qualidade', monograma: 'Pa', aliases: ['pandera'] },
  { id: 'pydantic', nome: 'Pydantic', grupo: 'qualidade', icone: 'pydantic', aliases: ['pydantic'] },
  { id: 'fastapi', nome: 'FastAPI', grupo: 'qualidade', icone: 'fastapi', aliases: ['fastapi'] },
  { id: 'sqlalchemy', nome: 'SQLAlchemy', grupo: 'qualidade', icone: 'sqlalchemy', aliases: ['sqlalchemy'] },
  { id: 'streamlit', nome: 'Streamlit', grupo: 'qualidade', icone: 'streamlit', aliases: ['streamlit'] },

  { id: 'git', nome: 'Git', grupo: 'ferramentas', icone: 'git', aliases: ['git'] },
  { id: 'github', nome: 'GitHub', grupo: 'ferramentas', icone: 'github', aliases: ['github'] },
  { id: 'vscode', nome: 'VS Code', grupo: 'ferramentas', icone: 'vscode', aliases: ['vs code', 'vscode'] },
  { id: 'poetry', nome: 'Poetry', grupo: 'ferramentas', icone: 'poetry', aliases: ['poetry'] },

  { id: 'spark', nome: 'Apache Spark', grupo: 'aprofundando', icone: 'spark', aliases: ['spark', 'apache spark', 'pyspark'] },
  { id: 'delta', nome: 'Delta Lake', grupo: 'aprofundando', monograma: 'Dl', aliases: ['delta lake'] },
];
