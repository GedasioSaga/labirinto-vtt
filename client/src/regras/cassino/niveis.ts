/**
 * OS NÍVEIS DO CASSINO, só pelo nome. Ficam fora de `rolos.ts` porque quem lê o arquivo do mapa roda também na página da
 * jogadora: importar o nome de lá levaria junto as fitas e a chance de cada máquina.
 */
export const NIVEIS_DO_CASSINO = ['amigavel', 'normal', 'cassino', 'impiedoso'] as const
export type NivelDoCassino = (typeof NIVEIS_DO_CASSINO)[number]
