/**
 * A ÉPOCA DA CENA PARA A JOGADORA (28/12/2026): a época só vai com um prédio que ela recebe, porque é a fachada que a usa; dita
 * sozinha, contaria do que a cena é. A roupa de hoje vai no número de cada figurante à vista, com a mesma cara e a mesma cor.
 * E a pista que nasce escondida, o luminol: recém-posta não vai; revelada pelo mestre, vai.
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { criarMovel, movelComOutroTipo } from './mobilia'
import { aparenciaDoFigurante, genteParaJogador, SEM_NUMEROS } from './nevoa/genteParaJogador'
import { sala } from './perigoPlanta.fixture'
import { CARAS_DO_FIGURANTE, lerAparencia } from './vida/gente/aparencia'
import type { Figurante } from './vida/tipos'

const G = 50
const DONAS = { ana: ['ficha-ana'] }
const NA_RUA = { x: 250, y: 700 }

function rua(novos: Partial<MapData> = {}): MapData {
  return {
    ...createEmptyMap('m', 'Rua', 1000, 1000, G),
    tokens: [{ id: 'ficha-ana', characterId: null, name: 'Ana', ...NA_RUA, size: 1, image: null }],
    ...novos,
  }
}
const casa = sala('casa', 'Casa', 100, 100, 300, 300)
const PREDIO = { ...casa, room: { shape: 'rect' as const, name: 'Casa', roof: true, predio: { andares: 2, jeito: 'sobrado' as const } } }
const ver = (mapa: MapData): MapData => filterMapForPlayer(mapa, 'ana', DONAS, 700).map

describe('a época da cena no recorte', () => {
  it('sem prédio que ela receba, o pacote não traz época nenhuma; com o prédio à vista, traz', () => {
    const semPredio = [rua({ epoca: 'moderno' }), rua({ epoca: 'moderno', regions: [casa] }), rua({ epoca: 'moderno', regions: [{ ...PREDIO, secret: true }] })]
    for (const mapa of semPredio) expect(JSON.stringify(ver(mapa))).not.toMatch(/epoca|moderno/)

    const visto = ver(rua({ epoca: 'moderno', regions: [PREDIO] }))
    expect(visto.regions.find((r) => r.id === 'casa')?.room?.predio, 'ela recebe o prédio').toMatchObject({ jeito: 'sobrado' })
    expect(visto.epoca).toBe('moderno')
    expect(JSON.stringify(ver(rua({ regions: [PREDIO] })))).not.toContain('epoca')
  })

  it('a mancha de luminol recém-posta não vai no pacote, nem a que nasce da troca de tipo; tirado o Oculto, vai', () => {
    const mancha = criarMovel('manchaDeLuminol', { x: 300, y: 700 }, G, 'mancha')
    const marcador = criarMovel('marcadorDeProva', { x: 340, y: 700 }, G, 'marcador')
    const recemPosta = ver(rua({ props: [mancha, marcador] }))
    expect(recemPosta.props.map((p) => p.id), 'só o marcador, que fica à vista').toEqual(['marcador'])
    expect(JSON.stringify(recemPosta)).not.toMatch(/mancha/i)
    const { secret, ...revelada } = mancha
    expect(secret).toBe(true)
    expect(ver(rua({ props: [revelada, marcador] })).props.map((p) => p.id).sort()).toEqual(['mancha', 'marcador'])

    // Pelo "Tipo" da ficha, a peça que ela já via vira luminol: some da tela dela na hora. E sair do luminol nunca revela nada.
    const sangue = criarMovel('sangueNoChao', { x: 300, y: 700 }, G, 'mancha')
    expect(ver(rua({ props: [sangue] })).props).toHaveLength(1)
    expect(ver(rua({ props: [movelComOutroTipo(sangue, 'manchaDeLuminol', G)] })).props).toEqual([])
    expect(ver(rua({ props: [movelComOutroTipo(mancha, 'barril', G)] })).props).toEqual([])
  })

  it('o figurante chega com a mesma cara e a roupa de hoje; na cena sem época, o número de antes', () => {
    const figurante: Figurante = { id: 7, area: 'praca', x: 300, y: 300, ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 }
    const morador: Figurante = { ...figurante, id: 9, area: 'casa:x', x: 350, morador: { casa: 'x', n: 1, piso: 0, cama: 'c#0', meta: 'cama', fase: 'anda', desde: 0, trecho: null } }
    const vision = [[{ x: 0, y: 0 }, { x: 900, y: 0 }, { x: 900, y: 900 }, { x: 0, y: 900 }]]
    const naCena = (epoca: MapData['epoca']): number[] => {
      const mapa = rua({ regions: [sala('r', 'Praça', 0, 0, 800, 800)], gente: [{ id: 'praca', sala: 'r', quantidade: 1 }], ...(epoca === undefined ? {} : { epoca }) })
      return genteParaJogador({ gente: [figurante, morador], mapa, vista: { vision, roofs: [], closedSecretRooms: [] }, zonaReveladaAEla: () => false, numeros: SEM_NUMEROS, sortear: () => 0.3 }).lista.map((f) => f[4])
    }
    const antes = naCena(undefined)
    // O número de antes desta tarefa, da gente e do morador: só a cara, na roupa da cidade. Quem abre um mapa antigo vê a mesma gente.
    expect(antes).toEqual([7, 9].map((id) => aparenciaDoFigurante(id)))
    expect(Math.max(...antes)).toBeLessThan(CARAS_DO_FIGURANTE)
    expect(naCena('medieval')).toEqual(antes)
    expect(naCena('moderno').map(lerAparencia)).toEqual(antes.map((n) => ({ ...lerAparencia(n), moderno: true })))
  })
})
