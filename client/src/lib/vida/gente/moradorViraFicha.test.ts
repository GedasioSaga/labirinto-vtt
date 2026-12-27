/** O MORADOR VIRA FICHA (População, fatia 3): a casa perde um, ele dorme na cama dele, a loja segue aberta com ele, e ninguém muda de nome. */
import { describe, expect, it } from 'vitest'
import { moradiaDaCena } from '../../../regras/moradia/quemMoraOnde'
import { censoDasCasas, pessoaDaCasa } from '../../../regras/populacao/quemE'
import type { MapData, Prop, TipoMobilia } from '../../../types/map'
import { createEmptyMap } from '../../mapFactory'
import { sala } from '../../perigoPlanta.fixture'
import { comFichaDoMorador } from './moradorViraFicha'

const G = 50
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, width = G, height = 2 * G): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })

function vila(): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 40, 20, G),
    regions: [sala('c', 'Casa', 100, 100, 700, 700), sala('l', 'Armazém', 1000, 100, 1400, 500)],
    props: [...[0, 1, 2, 3].map((i) => movel(`c${i}`, 'catre', 200 + i * 120, 300)), movel('balcao', 'balcao', 1200, 250, 100, 50)],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 4, camas: ['c0#0', 'c1#0', 'c2#0', 'c3#0'] }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, dono: { casa: 'casa-1', n: 1 }, fila: 1 }] },
  }
}
const nomes = (map: MapData): Map<string, string | undefined> => {
  const censo = censoDasCasas(map, 'cena', undefined)
  return new Map(moradiaDaCena(map).casas.flatMap((c) => c.quem.map((n) => [c.camas.get(n)?.chave ?? '', pessoaDaCasa(censo, { casa: c.casa.id, n })?.nome] as const)))
}
function virar(map: MapData, n: number): MapData {
  const censo = censoDasCasas(map, 'cena', undefined)
  const pessoa = pessoaDaCasa(censo, { casa: 'casa-1', n })
  if (pessoa === null) throw new Error('esperava a pessoa')
  return comFichaDoMorador(map, { morador: { casa: 'casa-1', n }, ponto: { x: 1200.4, y: 210, piso: 0 }, tokenId: 'nova', cor: '#aa7744', nome: pessoa.nome, censo: { semente: 'casas', zona: pessoa.zona, n: pessoa.n } })
}

describe('o morador vira ficha', () => {
  it('o lojista vira ficha: a loja segue aberta com ela, a casa fica com 3, e os outros ficam na cama e com o nome de antes', () => {
    const map = vila()
    const antes = nomes(map)
    const depois = virar(map, 1)
    const { casas, lojas } = moradiaDaCena(depois)
    expect([casas[0]?.moradores, casas[0]?.semCama]).toEqual([3, 0])
    expect([lojas[0]?.falta, lojas[0]?.dono, lojas[0]?.ficha]).toEqual([null, null, 'nova'])
    const ficha = depois.tokens[0]
    expect([ficha?.name, ficha?.npc, ficha?.publicName, ficha?.x]).toEqual([antes.get('c1#0'), true, null, 1200])
    expect(ficha?.vida?.dia?.dia).toMatchObject({ faz: 'atende', onde: { t: 'movel', id: 'balcao' } })
    expect(ficha?.vida?.dia?.noite).toMatchObject({ faz: 'dorme', onde: { t: 'movel', id: 'c1' } })
    const agora = nomes(depois)
    expect([...agora.keys()].sort()).toEqual(['c0#0', 'c2#0', 'c3#0'])
    for (const [cama, nome] of agora) expect(nome).toBe(antes.get(cama))
    // A ficha saiu do mapa: a loja volta a um morador e a cama dela volta à casa.
    expect(moradiaDaCena({ ...depois, tokens: [] }).lojas[0]?.dono).not.toBeNull()
  })

  it('quem não mora ali não muda nada; o último morador leva a casa da lista, e a loja que era de outro desce um número', () => {
    const map = vila()
    expect(virarSemConferir(map, 9)).toBe(map)
    expect(virar(map, 0).moradia?.lojas?.[0]?.dono).toEqual({ casa: 'casa-1', n: 0 })
    const so: MapData = { ...map, moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 1 }] } }
    const depois = virar(so, 0)
    expect([depois.moradia, depois.tokens.length]).toEqual([undefined, 1])
  })
})

function virarSemConferir(map: MapData, n: number): MapData {
  return comFichaDoMorador(map, { morador: { casa: 'casa-1', n }, ponto: { x: 0, y: 0, piso: 0 }, tokenId: 'nova', cor: '#000000', nome: 'X', censo: { semente: 's', zona: 'z', n } })
}
