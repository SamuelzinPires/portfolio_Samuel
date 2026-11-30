// As 4 linhas do log da tela inicial. A home e a abertura (que monta uma réplica por cima) leem daqui.
export const logDaHome = [
  { hora: '00:00:01', nivel: 'INFO', etapa: 'extract', mensagem: 'buscando dados na fonte' },
  { hora: '00:00:02', nivel: 'INFO', etapa: 'transform', mensagem: 'limpando e padronizando' },
  { hora: '00:00:03', nivel: 'INFO', etapa: 'audit', mensagem: 'validando a qualidade' },
  { hora: '00:00:04', nivel: 'OK', etapa: 'load', mensagem: 'carga concluída, sem duplicar' },
] as const;
