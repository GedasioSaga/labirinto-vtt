import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { ObjetoJson } from '../requisitos/modelo'
import type { MecanicaV1 } from './modelo'
import { VERSAO_DA_MECANICA } from './modelo'
import { mecanicaDoModelo } from './modelos'
import { PECA_DE_PARTIDA, type FamiliaDaPeca } from './pecas'

/**
 * OS DOIS MODELOS DO OVERLOAD QUE SÓ ABRE NUMA HORA (pedido de 28/12/2026): um abre quando quem usa cai a 0 de vida e o
 * segura de pé; o outro abre depois de derrubar inimigos. Além das peças, trazem o requisito que os tranca (o "Só abre
 * quando"): sem ele o modelo não seria o que o nome diz. Puro; os números são ponto de partida.
 */

export type IdDoModeloDaQueda = 'segurarAQueda' | 'depoisDeDerrubar'

export interface ModeloDaQueda {
  id: IdDoModeloDaQueda
  nome: string
  dica: string
  /** A peça que o modelo mostra na lista; ausente = o golpe de sempre. */
  familia?: FamiliaDaPeca
  /** O que tranca a técnica, sem o `id` (o editor dá um a cada). */
  requisitos: readonly ObjetoJson[]
}

/** Quantos inimigos o modelo pede: dá para chegar lá no meio de uma luta comum. */
const DERRUBADOS_DO_MODELO = 3
const SP_PARA_SEGURAR = 20

export const MODELOS_DA_QUEDA: readonly ModeloDaQueda[] = [
  { id: 'segurarAQueda', nome: 'Overload na queda', dica: 'Só abre quando quem usa cai a 0: fica 3 turnos de pé, pagando SP e jogando um dado a cada turno', familia: 'dePe', requisitos: [{ tipo: 'caiu' }] },
  { id: 'depoisDeDerrubar', nome: 'Overload por derrubados', dica: `Só abre depois de derrubar ${DERRUBADOS_DO_MODELO} inimigos: um golpe que não erra`, requisitos: [{ tipo: 'derrubou', n: DERRUBADOS_DO_MODELO }] },
]

export function mecanicaDoModeloDaQueda(id: IdDoModeloDaQueda, sistema: SistemaDeRpg): MecanicaV1 {
  if (id === 'depoisDeDerrubar') return mecanicaDoModelo('overload', sistema)
  return {
    versao: VERSAO_DA_MECANICA,
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: SP_PARA_SEGURAR }, quando: 'aoUsar' }],
    limite: { overload: true },
    alvo: { quem: 'si', forma: { tipo: 'um' } },
    teste: { tipo: 'naoErra' },
    efeitos: [],
    pecas: [{ ...PECA_DE_PARTIDA.dePe, cadaTurno: { jeito: 'todas', sp: 10, dado: { lados: 20, passa: 8, sobe: 2 } } }],
  }
}
