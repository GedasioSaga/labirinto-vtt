import { describe, expect, it } from 'vitest'
import { ESTADOS_DA_MEGA, MATERIAIS_DA_MEGA, TAMANHOS_DA_MEGA, TIPOS_DE_MEGA, type EntradaDaMega, type EscolhasDaMega, type TipoDeMega } from '../../types/mapa/megaestruturas'
import { comOTipoDeMega, LIMITES_DA_MEGA, MEGA_DE_FABRICA } from './escolhas'
import { andarNaMega, mapaDoMestre } from './robo.testkit'

/**
 * O ROBÔ DAS MEGAESTRUTURAS: 40 sementes de cada uma, com o tamanho, os andares, o estado, a entrada, o material, os canhões e as chaminés rodando
 * juntos. A ficha vai da entrada a cada visita e a cada porta de cada andar, por ponte e escada, sem ficar presa; nenhuma peça que barra nasce em
 * outra, numa parede ou no vão; parada ou em ruína, nada dela acende; nada do mestre muda, e tirar devolve o mapa.
 */
const SEMENTES = 40
const da = ([de, ate]: readonly [number, number], s: number): number => de + (s % (ate - de + 1))

function escolhasDaSemente(tipo: TipoDeMega, s: number): EscolhasDaMega {
  const { andares, canhoes, chamines } = LIMITES_DA_MEGA[tipo]
  return {
    ...comOTipoDeMega(MEGA_DE_FABRICA, tipo), semente: 97 * s + 5, tamanho: TAMANHOS_DA_MEGA[s % 3], estado: ESTADOS_DA_MEGA[Math.floor(s / 3) % 4], entrada: (s % 4) as EntradaDaMega, // as: o resto por 4 é uma das quatro
    material: MATERIAIS_DA_MEGA[Math.floor(s / 2) % 3], andares: da(andares, Math.floor(s / 3) + (s % 5)), canhoes: canhoes === null ? 0 : da(canhoes, s), chamines: chamines === null ? 0 : da(chamines, s), ...(tipo === 'barragem' ? { comportas: 2 + (s % 3) } : {}), hora: s % 2 === 0 ? 'dia' : 'noite',
  }
}

describe('as megaestruturas', () => {
  it('cabem, deixam a ficha chegar a toda porta de todo andar e saem sem rastro, em 40 sementes de cada uma', { timeout: 180_000 }, () => {
    const mestre = mapaDoMestre()
    const ruins = TIPOS_DE_MEGA.flatMap((tipo) => Array.from({ length: SEMENTES }, (_, s) => {
      const e = escolhasDaSemente(tipo, s)
      return andarNaMega(mestre, e, s % 6 === 0).erros.map((erro) => `${tipo} ${e.tamanho} ${e.andares} andares ${e.estado} semente ${e.semente} entrada ${e.entrada}: ${erro}`)
    }).flat())
    expect(ruins).toEqual([])
  })
})
