/**
 * A ficha anda solta fora da batalha e pode parar fora do centro da casa, com a barreira passando entre ela e o centro.
 * Quando a luta começa, o passo sai de onde ela ESTÁ: ela não troca de lado (nem fica presa do lado dela) porque a
 * conta usou o centro. Vale para a lava, o poço da plataforma, a parede, a mesa e o abismo, no host e na prévia dela.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, RegionPoint, Token } from '../types/map'
import { previaDoPassoEmBatalha } from './batalha/previaDoPasso'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { validateTokenMove } from './moveValidation'

const G = 64
const DONO = { p1: ['bia'] }
/** Na coluna 5, à esquerda da barreira, que começa em 5,3: o centro da casa (5,5) fica do outro lado. */
const NA_BEIRA = { x: 5.1 * G, y: 5.5 * G }
const bia: Token = { id: 'bia', characterId: null, name: 'Bia', ...NA_BEIRA, size: 1, image: null }

const faixa = (x0: number, x1: number): RegionPoint[] => [{ x: x0 * G, y: -G }, { x: x1 * G, y: -G }, { x: x1 * G, y: 13 * G }, { x: x0 * G, y: 13 * G }]
const mesa: Prop = { id: 'mesa', src: '', x: 6.65 * G, y: 6 * G, width: 2.7 * G, height: 14 * G, linkedMapPath: null, barraPassagem: true }

/** O que barra de cima a baixo do mapa, de 5,3 a 8 (a parede, só em 5,3), e o que a recusa diz. */
const BARREIRAS: readonly [string, Partial<MapData>, string][] = [
  ['lava', { aguas: [{ id: 'lava', tipo: 'lago', reto: true, cor: '#ff5500', liquido: 'lava', barra: true, pontos: faixa(5.3, 8) }] }, 'agua'],
  ['poço da plataforma', { plataformas: [{ id: 'pl', x: 5.3 * G, y: 0, largura: 2.7 * G, altura: 12 * G, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }] }, 'abismo'],
  ['parede', { walls: [{ id: 'w', x1: 5.3 * G, y1: -G, x2: 5.3 * G, y2: 13 * G, blocksLight: true, blocksMove: true, door: null }] }, 'wall'],
  ['mesa', { props: [mesa] }, 'objeto'],
  ['abismo', { abismos: [{ id: 'ab', pontos: faixa(5.3, 8) }] }, 'abismo'],
]

describe('em batalha o passo sai de onde a ficha está, não do centro da casa dela', () => {
  it.each(BARREIRAS)('%s entre a ficha e o centro: não atravessa, não é puxada para dentro e não fica presa', (_nome, extra, motivo) => {
    const mapa: MapData = { ...createEmptyMap('m1', 'Cena', 20, 12, G), tokens: [bia], ...extra }
    const { map: recorte } = filterMapForPlayer(mapa, 'p1', DONO, 40 * G)
    const alvo = (coluna: number): RegionPoint => ({ x: (coluna + 0.5) * G, y: 5.5 * G })
    const noHost = (coluna: number) => validateTokenMove(mapa, { playerId: 'p1', tokenId: 'bia', ...alvo(coluna) }, DONO, { batalha: { paredesDoJogador: recorte.walls } })
    const naPrevia = (coluna: number) => previaDoPassoEmBatalha(recorte, 'bia', alvo(coluna))

    // Para o outro lado, e para o centro da própria casa (que é o outro lado): a prévia já diz por quê.
    for (const coluna of [10, 5]) {
      expect(naPrevia(coluna), `prévia até a coluna ${coluna}`).toEqual({ ok: false, reason: motivo })
      // O host recusa igual. O que ela não conhece (`paredesDoJogador` sem a mesa e o abismo) a segura onde está.
      const visto = noHost(coluna)
      if (visto.ok) expect({ x: visto.x, y: visto.y, blocos: visto.blocos }).toEqual({ ...NA_BEIRA, blocos: 0 })
      else expect(visto.reason).toBe(motivo)
    }
    // Para o lado dela, anda como sempre: da coluna 5 à 2, 3 blocos.
    expect(naPrevia(2)).toMatchObject({ ok: true, ...alvo(2), blocos: 3 })
    expect(noHost(2)).toMatchObject({ ok: true, ...alvo(2), blocos: 3 })
  })
})
