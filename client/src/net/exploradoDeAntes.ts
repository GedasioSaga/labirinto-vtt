/**
 * A MEMÓRIA EM BLOCOS E A PÁGINA QUE NÃO OS LÊ (01/01/2027). A página nova avisa (`view.patches` com `blocos: true`); a de antes, e a
 * nova no instante entre o `join` e o aviso, recebem o explorado no formato de sempre. Quem sabe de cada conexão é o `revPorConexao`.
 */
import { noFormatoAntigo, type ExploredWire } from '../lib/exploration'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import type { FloorsWire } from './protocolo/todasAsMensagensDoMestre'

interface TelaComExplorado {
  explored: ExploredWire
  alto?: TerrenoAlto
  andares?: FloorsWire
}

/** A mesma tela com todo explorado dela (o do chão, o do piso de baixo e os dos outros andares) no formato de antes. */
export function comExploradoDeAntes<T extends TelaComExplorado>(tela: T): T {
  const { alto, andares } = tela
  const embaixo = alto?.abaixo?.explored
  return {
    ...tela,
    explored: noFormatoAntigo(tela.explored),
    ...(alto?.abaixo === undefined || embaixo === undefined ? {} : { alto: { ...alto, abaixo: { ...alto.abaixo, explored: noFormatoAntigo(embaixo) } } }),
    ...(andares === undefined ? {} : { andares: { ...andares, outros: andares.outros.map((andar) => ({ ...andar, explored: noFormatoAntigo(andar.explored) })) } }),
  }
}
