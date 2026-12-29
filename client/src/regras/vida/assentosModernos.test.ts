import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Region, TipoMobilia, Wall } from '../../types/map'
import { movelComOutraVersao } from '../../lib/doMobilia/mudancasDoMovel'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { versaoEmVigor } from '../../lib/mobilia/versoes'
import { assentosDaSala, lugaresDoPiso } from './assentos'

/*
 * QUEM SENTA NAS PEÇAS DE HOJE (28/12/2026): cada sofá, poltrona, cadeira de rodas e longarina tem o número certo de lugares,
 * todos com chegada a pé. Vermelho antes: na longarina com mesinha alguém sentava em cima da mesinha (3 lugares, e não 2).
 */

const G = 64
const LARGURA = 12
const ALTURA = 8

function sala(prop: Prop): MapData {
  const cantos = [[1, 1], [1 + LARGURA, 1], [1 + LARGURA, 1 + ALTURA], [1, 1 + ALTURA]].map(([x, y]) => ({ x: x * G, y: y * G }))
  const parede = (id: string, x1: number, y1: number, x2: number, y2: number, porta = false): Wall =>
    ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null })
  const regiao: Region = { id: 'sala', points: cantos, tag: '', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'polygon', name: 'Sala' } }
  const [e, d, c, b] = [1, 1 + LARGURA, 1, 1 + ALTURA]
  return {
    ...createEmptyMap('m', 'Casa', LARGURA + 2, ALTURA + 2, G),
    regions: [regiao],
    walls: [parede('cima', e, c, d, c), parede('direita', d, c, d, b), parede('baixo1', d, b, 4, b), parede('porta', 4, b, 3, b, true), parede('baixo2', 3, b, e, b), parede('esquerda', e, b, e, c)],
    props: [prop],
  }
}

/** A peça da versão pedida, de costas na parede de cima, com o giro dela. */
function peca(tipo: TipoMobilia, versao: string, rotation = 0): Prop {
  const deFabrica = criarMovel(tipo, { x: 7 * G, y: 4 * G }, G, 'peca')
  const daVersao = versaoEmVigor(tipo, undefined) === versao ? deFabrica : movelComOutraVersao(deFabrica, versao, G)
  return { ...daVersao, y: rotation === 0 ? G * 1.15 + daVersao.height / 2 : 4 * G, ...(rotation === 0 ? {} : { rotation }) }
}

const LUGARES: readonly (readonly [tipo: TipoMobilia, versao: string, lugares: number])[] = [
  ['sofaModerno', 'tresLugares', 3], ['sofaModerno', 'doisLugares', 2], ['sofaModerno', 'comManta', 3],
  ['poltronaReclinavel', 'fechada', 1], ['poltronaReclinavel', 'reclinada', 1],
  ['cadeiraDeRodas', 'vazia', 1], ['cadeiraDeRodas', 'comManta', 1], ['cadeiraDeRodas', 'comSoro', 1],
  ['bancoDeEspera', 'dois', 2], ['bancoDeEspera', 'tres', 3], ['bancoDeEspera', 'quatro', 4],
]

describe('os assentos das peças modernas', () => {
  it('cada peça tem os lugares dela, todos com chegada, de costas na parede e virada no meio da sala', () => {
    const erradas = LUGARES.flatMap(([tipo, versao, lugares]) => [0, 90, 180].flatMap((giro) => {
      const mapa = sala(peca(tipo, versao, giro))
      const conta = [lugaresDoPiso(mapa, 0).length, assentosDaSala(mapa, 'sala').length]
      return conta.every((n) => n === lugares) ? [] : [`${tipo}/${versao} a ${giro}: ${conta.join(' e ')}, e não ${lugares}`]
    }))
    expect(erradas).toEqual([])
  })

  it('na longarina com mesinha sentam dois, um de cada lado, e ninguém em cima da mesinha', () => {
    const mapa = sala(peca('bancoDeEspera', 'comMesinha'))
    const lugares = lugaresDoPiso(mapa, 0)
    expect([lugares.length, assentosDaSala(mapa, 'sala').length]).toEqual([2, 2])
    const [{ x: meio, width }] = mapa.props
    for (const { x } of lugares.map((l) => l.ponto)) expect(Math.abs(x - meio)).toBeGreaterThan(width / 6)
    expect(new Set(lugares.map((l) => Math.sign(l.ponto.x - meio))).size).toBe(2)
  })
})
