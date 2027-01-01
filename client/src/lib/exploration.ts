/**
 * Memória do que um jogador já viu, em duas camadas que valem juntas:
 *
 * 1. um bitset de células sobre o mapa — índice `row * cols + col`, byte
 *    `índice >> 3`, bit `índice & 7` a partir do menos significativo;
 * 2. os CONTORNOS dos anéis de visão que ele já teve (`rings`).
 *
 * O bitset é conservador de propósito (só marca célula INTEIRA dentro da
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
export { MAX_EXPLORED_CELLS, MAX_MEMORY_VERTICES } from './daExploracao/formaDaMemoria'
export type { Exploration, ExploredWire, MemoryRing } from './daExploracao/formaDaMemoria'
export { createExploration, MIN_EXPLORED_CELL, resizeExploration } from './daExploracao/casas'
export { apararNaBorda } from './daExploracao/contornos'
export { forEachExploredNotch } from './daExploracao/dentes'
export { forgetBlocked, forgetInside, forgetOutsideFloor } from './daExploracao/esquecer'
export { bitsRefeitos, decodeExploration, encodeExploration } from './daExploracao/fio'
export { ringTouchesRect } from './daExploracao/geometria'
export { marcarSoCasas, markAll, markRings } from './daExploracao/marcar'
export { countExploredCells, exploredCellInside, forEachExploredRun, isPointExplored, isShapeExplored, talvezExploradoNaCaixa } from './daExploracao/perguntar'
export { mergeExploration, mergeExplored } from './daExploracao/somar'
