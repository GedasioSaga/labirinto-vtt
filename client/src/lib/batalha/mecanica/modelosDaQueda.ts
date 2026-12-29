import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { ObjetoJson } from '../requisitos/modelo'
import type { MecanicaV1 } from './modelo'
import { VERSAO_DA_MECANICA } from './modelo'
import { mecanicaDoModelo } from './modelos'
import { PECA_DE_PARTIDA, type FamiliaDaPeca } from './pecas'

/**
 * OS MODELOS QUE SÓ ABREM NUMA HORA (pedidos de 28/12 e 29/12/2026): dois abrem quando quem usa cai a 0 de vida e o seguram
 * de pé; dois abrem depois de derrubar inimigos. Cada par tem a forma Overload (1 por batalha, cansa e não erra) e a comum,
 * que nasce com 1 uso por batalha no Limite de sempre. Além das peças, trazem o requisito que os tranca (o "Só abre
 * quando"): sem ele o modelo não seria o que o nome diz. Puro; os números são ponto de partida.
 */

export type IdDoModeloDaQueda = 'segurarAQueda' | 'depoisDeDerrubar' | 'segundaChance' | 'golpePorDerrubados'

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
/** O limite dos dois que não são Overload: a pessoa muda ou tira no "Quando volta". */
const UMA_VEZ_POR_BATALHA: MecanicaV1['limite'] = { usosPorBatalha: 1 }

export const MODELOS_DA_QUEDA: readonly ModeloDaQueda[] = [
  { id: 'segurarAQueda', nome: 'Overload na queda', dica: 'Só abre quando quem usa cai a 0: fica 3 turnos de pé, pagando SP e jogando um dado a cada turno', familia: 'dePe', requisitos: [{ tipo: 'caiu' }] },
  { id: 'depoisDeDerrubar', nome: 'Overload por derrubados', dica: `Só abre depois de derrubar ${DERRUBADOS_DO_MODELO} inimigos: um golpe que não erra`, requisitos: [{ tipo: 'derrubou', n: DERRUBADOS_DO_MODELO }] },
  { id: 'segundaChance', nome: 'Segunda chance', dica: 'Sem ser Overload: só abre quando quem usa cai a 0 e o deixa 3 turnos de pé, 1 vez por batalha. Não cansa', familia: 'dePe', requisitos: [{ tipo: 'caiu' }] },
  { id: 'golpePorDerrubados', nome: 'Golpe por derrubados', dica: `Sem ser Overload: só abre depois de derrubar ${DERRUBADOS_DO_MODELO} inimigos, 1 vez por batalha. O alvo pode reagir`, requisitos: [{ tipo: 'derrubou', n: DERRUBADOS_DO_MODELO }] },
]

export function mecanicaDoModeloDaQueda(id: IdDoModeloDaQueda, sistema: SistemaDeRpg): MecanicaV1 {
  switch (id) {
    case 'segurarAQueda':
      return queSeguraDePe({ overload: true }, { tipo: 'naoErra' })
    case 'segundaChance':
      return queSeguraDePe(UMA_VEZ_POR_BATALHA, { tipo: 'reacao' })
    case 'depoisDeDerrubar':
      return mecanicaDoModelo('overload', sistema)
    case 'golpePorDerrubados':
      return { ...mecanicaDoModelo('golpe', sistema), limite: UMA_VEZ_POR_BATALHA }
  }
}

function queSeguraDePe(limite: MecanicaV1['limite'], teste: MecanicaV1['teste']): MecanicaV1 {
  return {
    versao: VERSAO_DA_MECANICA,
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: SP_PARA_SEGURAR }, quando: 'aoUsar' }],
    limite,
    alvo: { quem: 'si', forma: { tipo: 'um' } },
    teste,
    efeitos: [],
    pecas: [{ ...PECA_DE_PARTIDA.dePe, cadaTurno: { jeito: 'todas', sp: 10, dado: { lados: 20, passa: 8, sobe: 2 } } }],
  }
}
