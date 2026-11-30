import { trocarUso } from '../batalha/mecanica/modelos'
import type { PecaStatus } from '../batalha/mecanica/pecas'
import type { Personagem } from '../personagem'
import { brakka, comAs, tecnica } from './personas.testkit'

/**
 * L4 do laboratório (SOS 1 e 2): o Limiar Sangrento do Brakka, a passiva com "Enquanto" (+20 de Força enquanto a vida
 * dele estiver abaixo de 30%), e o Golpe da Força (o dano é a Força + 25, acima dos 70 do Golpe Sangrento, para o robô,
 * que bate com o mais forte, usá-lo sempre). Usado pelo teste do motor e pelo caso do robô.
 */

/** O que o Limiar soma na Força. */
export const LIMIAR_DO_LIMIAR = 20
/** O dano do Golpe da Força sem o Limiar: a Força do Brakka (60) + 25. */
export const DANO_DO_GOLPE_DA_FORCA = 85

export const LIMIAR_SANGRENTO: PecaStatus = {
  tipo: 'status',
  quem: 'si',
  itens: [{ atributo: 'forca', modo: 'fixo', valor: LIMIAR_DO_LIMIAR, porcento: 0, de: 'forca', dura: 'batalha', turnos: 1 }],
  soSe: [{ id: 's1', tipo: 'vida', porcento: 30, lado: 'abaixo' }],
}

/** O Brakka com `hp` de vida, o Limiar Sangrento (a passiva) e o Golpe da Força. */
export function brakkaComOLimiar(hp: number): Personagem {
  const limiar = tecnica('Limiar Sangrento', brakka.ficha, (modelo) => ({ ...trocarUso(modelo, 'passiva'), pecas: [LIMIAR_SANGRENTO] }))
  const golpe = tecnica('Golpe da Força', brakka.ficha, (modelo) => {
    if (modelo.dano === undefined) throw new Error('o modelo golpe veio sem dano')
    return { ...modelo, custos: [], dano: { ...modelo.dano, base: { formula: 'Força + 25' } } }
  })
  const ficha = comAs(brakka.ficha, [limiar, golpe])
  return { ...ficha, recursos: { ...ficha.recursos, hp } }
}
