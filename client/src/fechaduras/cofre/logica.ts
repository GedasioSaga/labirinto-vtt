import { METAS_COM_RELOGIO } from '../../lib/fechaduras/roboDeGente'
import type { MetasDoTipo } from '../tipos'

/**
 * COFRE DE DISCO: a regra pura do jogo, determinística pela semente (sem DOM).
 * Lugar reservado pelo núcleo (docs/design/fechaduras/PLANO.md): quem constrói
 * este tipo escreve aqui a lógica; as metas são as do plano, com relógio.
 */
export const METAS: MetasDoTipo = METAS_COM_RELOGIO
