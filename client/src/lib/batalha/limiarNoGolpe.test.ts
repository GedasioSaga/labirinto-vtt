// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-SOS" (g), docs/design/laboratorio-de-mecanicas/PLANO.md §6): o golpe de quem age com o
 * Limiar Sangrento (+20 de Força enquanto a vida estiver abaixo de 30%). O pedido do jogador e o do mestre chegam ao host,
 * que soma o bônus de quem age em `bonusDeQuemAge` (o mesmo caminho para os dois); antes só conferido no código.
 */
import { describe, expect, it } from 'vitest'
import { bonusDeQuemAge } from './golpe'
import type { FatosDoGolpe } from './bonusDoGolpe'
import { novaCarta, type TurnosDaCena } from './turnos'
import { brakkaComOLimiar, LIMIAR_DO_LIMIAR } from '../laboratorio/limiarSangrento.testkit'
import { SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'

/** O Atacar corpo a corpo, sem arma. */
const ATACAR: FatosDoGolpe = { tecnica: null, tiro: false, corpoACorpo: true, etiquetas: [] }

describe('o golpe de quem age com o Limiar (L4, 9b-SOS (g))', () => {
  it('a Força +20 entra no golpe só com a vida abaixo de 30%, lida a cada golpe', () => {
    const forcaNoGolpe = (hp: number): number => {
      const brakka = brakkaComOLimiar(hp)
      const carta = novaCarta('tok-brakka', brakka.id, brakka.nome)
      const turnos: TurnosDaCena = { cartas: [carta], vez: carta.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }
      const bonus = bonusDeQuemAge({ turnos, carta, personagem: brakka, sistema: SISTEMA_DO_LABORATORIO }, ATACAR)
      return (bonus?.['forca'] ?? []).reduce((soma, parte) => soma + parte.delta, 0)
    }
    // Cheio (600), caído (150, 25%), curado (480, 80%): o +20 só no meio.
    expect([600, 150, 480].map(forcaNoGolpe)).toEqual([0, LIMIAR_DO_LIMIAR, 0])
  })
})
