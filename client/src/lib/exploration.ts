/**
 * Memória do que um jogador já viu, em duas camadas que valem juntas:
 *
 * 1. as casas, de um quarto de quadrado, em blocos de 16 x 16 quadrados: só
 *    existem os blocos onde ele viu algo (`daExploracao/formaDaMemoria.ts`);
 * 2. os CONTORNOS dos anéis de visão que ele já teve (`rings`).
 *
 * As casas são conservadoras de propósito (só marca célula INTEIRA dentro da
 * visão, ver `markRings`): sozinho ele perde uma faixa de até uma célula em
 * toda a volta do que foi visto e, desenhado como retângulo de célula, sai em
 * escadinha — a sala encolhia ~6% ao virar memória e a borda vinha em degraus.
 * Os contornos guardam a MESMA linha que o jogador viu ao vivo; o bitset
 * continua sendo o índice rápido do interior e a única memória perto de área
 * proibida (ver `rememberRing`).
 *
 * O mestre é a autoridade (marca com os anéis de visão e decide o que da
 * planta sai para o jogador); o jogador só recebe a memória para desenhar a
 * névoa escurecida.
 */
export { MAX_CASAS_NO_LADO, MAX_EXPLORED_CELLS, MAX_MEMORY_VERTICES, SEM_CASAS } from './daExploracao/formaDaMemoria'
export type { BlocoNoFio, Casas, Exploration, ExploredAntigo, ExploredEmBlocos, ExploredWire, MemoryRing } from './daExploracao/formaDaMemoria'
export { casasPintadas, createExploration, MIN_EXPLORED_CELL, temCasa } from './daExploracao/casas'
export { casasEmComum, casasJuntas, casasMenos, mesmasCasas } from './daExploracao/contas'
export { apararNaBorda } from './daExploracao/contornos'
export { forEachExploredNotch } from './daExploracao/dentes'
export { forgetBlocked, forgetInside, forgetOutsideFloor } from './daExploracao/esquecer'
export { decodeExploration, encodeExploration, mesmoFio } from './daExploracao/fio'
export { noFormatoAntigo } from './daExploracao/fioAntigo'
export { ringTouchesRect } from './daExploracao/geometria'
export { marcarSoCasas, markAll, markRings } from './daExploracao/marcar'
export { naGradeDoMapa, resizeExploration } from './daExploracao/mudarDeGrade'
export { countExploredCells, exploredCellInside, forEachExploredRect, forEachExploredRun, isPointExplored, isShapeExplored, talvezExploradoNaCaixa } from './daExploracao/perguntar'
export { paraCadaQuadraVista } from './daExploracao/quadras'
export { blocosQueMudaram, comOsBlocosQueMudaram, tamanhoDosBlocos } from './daExploracao/remendoDosBlocos'
export { mergeExploration, mergeExplored } from './daExploracao/somar'
