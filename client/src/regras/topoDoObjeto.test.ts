import { describe, expect, it } from 'vitest'
import { novaPecaDoCassino, novoDesafio, pinosDosDesafios } from '../lib/desafios'
import { pegadaDePartidaEmCasas } from '../lib/doMobilia/catalogo'
import { alturaDaCabeca, fatorDoPino, findPinAt, SELO_MEIA_DIAGONAL } from '../lib/pins'
import { selosAcimaDosObjetos } from '../pixi/selosDosObjetos'
import type { Desafio, Prop, TipoMobilia } from '../types/map'
import { desenhoDaPeca } from './interior/desenhoDasPecas'
import { cantosDoRetangulo } from './posicaoValida'

/** Uma casa, em px de mundo. */
const CASA = 64
const COM_JOGO: readonly TipoMobilia[] = [
  'cacaNiquelAntigo', 'cacaNiquelModerno', 'cacaNiquelPirata', 'ilhaDeCacaNiqueis', 'painelDeKeno', 'globoDeBingo',
  'maquinaDePachinko', 'fileiraDePachinko', 'balcaoDeFichas', 'cofre', 'bau', 'caixa', 'barril', 'mesaDeAlquimia',
]
/** O selo cresce no mundo para não sumir de longe: 1 de perto, 3 no mapa inteiro na tela. */
const FATORES = [1, 3]

function objeto(mobilia: TipoMobilia, rotation: number): Prop {
  const { largura, altura } = pegadaDePartidaEmCasas(mobilia)
  return { id: 'objeto', x: 640, y: 640, width: largura * CASA, height: altura * CASA, rotation, mobilia } as Prop // `as`: só o que a conta lê.
}

describe('o selo do jogo não tapa o objeto (o nome KENO, 27/12/2026)', () => {
  it('fica inteiro acima do desenho em todo objeto com selo, em qualquer giro e zoom, e se toca nele e no meio do objeto', () => {
    for (const tipo of COM_JOGO) {
      for (const giro of [0, 90, 180, 270]) {
        const prop = objeto(tipo, giro)
        const topo = Math.min(...cantosDoRetangulo(desenhoDaPeca({ tipo, x: prop.x, y: prop.y, largura: prop.width, altura: prop.height, giro }, CASA)).map(({ y }) => y))
        const desafio: Desafio = novaPecaDoCassino('jogo', prop.id, 'keno')
        const [pino] = pinosDosDesafios({ desafios: [desafio], props: [prop] }, 'mesa')
        for (const zoom of FATORES) {
          const quando = `${tipo} a ${giro} graus, fator ${zoom}`
          const fator = fatorDoPino(pino, zoom)
          const y = alturaDaCabeca(pino, fator)
          const ponta = y + SELO_MEIA_DIAGONAL * fator
          expect(ponta, quando).toBeLessThanOrEqual(topo)
          expect(topo - ponta, quando).toBeLessThan(4 * fator)
          expect(findPinAt([pino], { x: pino.x, y }, 0, zoom)?.id, quando).toBe('jogo')
          expect(findPinAt([pino], prop, 0, zoom)?.id, quando).toBe('jogo')
          // O do baú, da caixa e do barril: a mesma regra, e ao lado quando o objeto já tem o de um jogo.
          const [sozinho] = selosAcimaDosObjetos([prop], zoom, { vistaDosMoveis: undefined, pinos: [] })
          const [aoLado] = selosAcimaDosObjetos([prop], zoom, { vistaDosMoveis: undefined, pinos: [pino] })
          const meia = SELO_MEIA_DIAGONAL * 0.75 * zoom
          expect(sozinho.y + meia, quando).toBeLessThanOrEqual(topo)
          expect(Math.abs(aoLado.x - pino.x), quando).toBeGreaterThanOrEqual(meia + SELO_MEIA_DIAGONAL * fator)
        }
      }
    }
  })

  it('o alcance e a névoa seguem no meio do objeto, e na vista 3/4 o selo sobe com a peça', () => {
    const prop = objeto('bau', 0)
    const mapa = { desafios: [novoDesafio('jogo', 'tiro', { tipo: 'objeto', propId: prop.id })], props: [prop] }
    const [deCima] = pinosDosDesafios(mapa, 'mesa')
    const [emPe] = pinosDosDesafios({ ...mapa, vistaDosMoveis: 'tres-quartos' }, 'mesa')
    expect([deCima.x, deCima.y]).toEqual([prop.x, prop.y])
    expect(alturaDaCabeca(emPe, 1)).toBeLessThan(alturaDaCabeca(deCima, 1))
  })
})
