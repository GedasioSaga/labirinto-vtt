import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAPA_SEM_PAREDES } from '../lib/batalha/alcance/quemEntra'
import { useMiraNoMapa, type MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { cliqueNoMapaDaMesa, mostrarMiraDaMesa, ouvirCliqueDaMesa } from './miraDaMesa'

/**
 * MIRA TRAVADA NA MESA (pedido de 04/12/2026: "se eu dou lock in em um alvo porque que quando eu movo meu mouse ele
 * tira seleção"; a trava do menu da vez, 6e26a4cae, levada à Mesa da batalha em 05/12): com a mira da mesa no chão
 * da principal, o clique numa casa vazia do mapa sai no espelho (`cliqueNoMapaDaMesa`, com o lado e a vez), e a mesa
 * vira e trava. O clique numa ficha, o arrasto e o clique com outra mira no chão não contam. Dados inventados; 2 testes.
 */

const GRADE = 50
const QUEM_USA = { col: 5, row: 5, tamanho: 1 }
const DO_LESTE = { col: 6, row: 5, tamanho: 1 }

/** A mira da mesa: uma linha de 1 casa que olha para um lado, da Presa, com o Brakka colado à direita. */
function miraDaLinha(tokenId = 'tok_presa'): MiraNoMapa {
  return {
    tokenId,
    forma: { tipo: 'linha', ate: 1, diagonal: true },
    cor: 'azul',
    quemUsa: QUEM_USA,
    direcao: 'leste',
    acendeQuemUsa: false,
    mapa: { ...MAPA_SEM_PAREDES, grade: GRADE },
    centro: null,
    alvos: [DO_LESTE],
    fichas: [QUEM_USA, DO_LESTE],
  }
}

/** O ponteiro sobre a casa (o mapa da tela chama o `apontar` da store) e o clique: aperta e solta em `dx` px. */
function clicarNaCasa(col: number, row: number, dx = 0): void {
  useMiraNoMapa.getState().apontar((col + 0.5) * GRADE, (row + 0.5) * GRADE)
  window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 300, clientY: 300 }))
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, button: 0, clientX: 300 + dx, clientY: 300 }))
}

describe('a mira travada da Mesa da batalha: o clique no mapa da principal', () => {
  let avisos = 0
  let desligar: () => void = () => undefined

  beforeEach(() => {
    avisos = 0
    desligar = ouvirCliqueDaMesa(() => {
      avisos += 1
    })
  })

  afterEach(() => {
    desligar()
    mostrarMiraDaMesa(null)
    useMiraNoMapa.getState().mostrar(null)
  })

  it('com a mira da mesa no chão, o clique numa casa vazia vai ao espelho com o lado, e a vez sobe a cada clique; na ficha e no arrasto, não', () => {
    mostrarMiraDaMesa(miraDaLinha())
    const antes = cliqueNoMapaDaMesa()?.vez ?? 0
    // A casa vazia acima da Presa: o lado é "norte".
    clicarNaCasa(5, 3)
    expect(cliqueNoMapaDaMesa()).toEqual({ lado: 'norte', vez: antes + 1 })
    expect(avisos).toBe(1)
    // O mesmo lado de novo conta (a vez sobe).
    clicarNaCasa(5, 2)
    expect(cliqueNoMapaDaMesa()).toEqual({ lado: 'norte', vez: antes + 2 })
    // O clique no Brakka marca o alvo pelo caminho de sempre; o arrasto da câmera não é clique.
    clicarNaCasa(6, 5)
    clicarNaCasa(2, 5, 40)
    expect(cliqueNoMapaDaMesa()).toEqual({ lado: 'norte', vez: antes + 2 })
    expect(avisos).toBe(2)
  })

  it('com a mira do menu da vez por cima, ou depois de a mesa apagar a dela, o clique não vai à mesa', () => {
    mostrarMiraDaMesa(miraDaLinha())
    const antes = cliqueNoMapaDaMesa()?.vez ?? 0
    clicarNaCasa(3, 5)
    expect(cliqueNoMapaDaMesa()).toEqual({ lado: 'oeste', vez: antes + 1 })
    // O menu da vez abre a mira dele por cima: o clique é dele.
    useMiraNoMapa.getState().mostrar(miraDaLinha('tok_outra'))
    clicarNaCasa(5, 7)
    expect(cliqueNoMapaDaMesa()?.vez).toBe(antes + 1)
    // A mesa apagou a mira dela: ninguém ouve mais o clique para ela.
    useMiraNoMapa.getState().mostrar(null)
    mostrarMiraDaMesa(null)
    clicarNaCasa(5, 7)
    expect(cliqueNoMapaDaMesa()?.vez).toBe(antes + 1)
    expect(avisos).toBe(1)
  })
})
