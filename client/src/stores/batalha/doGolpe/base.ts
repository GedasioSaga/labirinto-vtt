/**
 * O que as partes do golpe (`doGolpe/`) recebem de `criarGolpe` (`batalha/golpe.ts`): o núcleo da store, as formas, os
 * selos e o contexto do "toma 0". Cada parte tem o seu `criarX(ctx)`, como as fatias da store.
 */
import type { AutorDaAcao, TurnosDaCena } from '../../../lib/batalha/turnos'
import type { NucleoDaBatalha } from '../nucleo'
import type { FormasDaBatalha } from '../formas'
import type { SelosDaBatalha } from '../selos'
import type { ContextoDaAnulacao } from './acertoNoAlvo'

export interface BaseDoGolpe {
  nucleo: NucleoDaBatalha
  fatiaDasFormas: FormasDaBatalha
  fatiaDosSelos: SelosDaBatalha
  /** Pedido de 27/11/2026: o que o "toma 0" do acerto precisa (quem cobra o SP, o d20 do host, o nome do alvo). */
  paraAnular: (autor: AutorDaAcao, turnos: TurnosDaCena, sceneKey: string) => ContextoDaAnulacao
}
