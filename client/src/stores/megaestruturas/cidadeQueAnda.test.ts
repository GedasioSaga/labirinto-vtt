/** A CIDADE QUE ANDA: o veículo entra no mapa, a cena de dentro nasce com o convés, e a saída fica livre na rua dele, também depois de refeito maior. */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { NOME_DA_SAIDA } from '../../lib/veiculo/mapaDeDentro'
import { distanciaAoTrecho } from '../../regras/cidade/contas'
import { comOTipoDeMega, MEGA_DE_FABRICA } from '../../regras/megaestruturas/escolhas'
import { plantaDaMega } from '../../regras/megaestruturas/planta'
import type { MapData } from '../../types/map'
import type { EntradaDaMega, EscolhasDaMega } from '../../types/mapa/megaestruturas'
import { useAdventureStore } from '../adventureStore'
import { useMapStore } from '../mapStore'

const GRADE = 50
const FRENTES = [undefined, 'baixo', 'esquerda', 'cima'] as const // as const: a de fábrica não vai ao arquivo

/** A que distância a saída está da parede mais perto, em casas; e se ela está na rua do meio. */
function daSaida(map: MapData): { readonly longe: number; readonly noMeio: boolean } {
  const mega = map.megaestruturas?.[0]
  const saida = map.pins.find((p) => p.description === NOME_DA_SAIDA)
  if (mega === undefined || saida === undefined) throw new Error('sem convés ou sem saída')
  const doAndar = map.walls.filter((w) => (w.piso ?? 0) === 0)
  const longe = Math.min(...doAndar.map((w) => distanciaAoTrecho(saida.x, saida.y, w.x1, w.y1, w.x2, w.y2))) / GRADE
  return { longe, noMeio: Math.hypot(saida.x - mega.x - mega.largura / 2, saida.y - mega.y - mega.altura / 2) <= GRADE }
}

describe('a cidade que anda', () => {
  beforeEach(() => {
    useAdventureStore.getState().reset()
    useMapStore.getState().loadMap(createEmptyMap('map_estepe', 'Estepe', 20, 14, GRADE))
    useAdventureStore.getState().virarAventura(null)
  })

  it.each([0, 1, 2, 3] as const)('põe o veículo com a frente %i, o convés dentro dele e a saída sempre na rua', (entrada: EntradaDaMega) => {
    const escolhas: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, 'cidadeQueAnda'), semente: 11 + entrada, tamanho: 'pequena', entrada, base: 'pernas', cor: '#3a6ea5' }
    const posta = useMapStore.getState().porCidadeQueAnda(escolhas, { x: 500, y: 350 }, 'Cidade do Teste')
    if (typeof posta === 'string') throw new Error(posta)
    const conves = useAdventureStore.getState().criarMapaDeDentro(posta.tokenId, 'Por dentro', null, { escolhas, planta: plantaDaMega(escolhas), nome: posta.nome })
    if (conves === null) throw new Error('sem convés')

    const estepe = useMapStore.getState().map
    const veiculo = estepe.tokens.find((t) => t.id === posta.tokenId)
    expect(veiculo).toMatchObject({ name: 'Cidade do Teste', size: 18, corpo: { objeto: { mobilia: 'cidadeQueAnda', mobiliaVersao: 'dePernas', mobiliaCorDaLinha: '#3a6ea5' } } })
    expect(veiculo?.veiculo?.viagem?.frente).toBe(FRENTES[entrada])
    expect(estepe.pins.filter((p) => p.presoA === posta.tokenId)).toHaveLength(1)

    // Num Ctrl+Z, o veículo e a porta ficam, e o mapa que cresceu para ele também.
    useMapStore.getState().undo()
    const antes = useMapStore.getState().map
    expect([antes.width, antes.height, antes.tokens.length]).toEqual([estepe.width, estepe.height, 1])

    useAdventureStore.getState().switchScene(conves)
    const dentro = useMapStore.getState().map
    const mega = dentro.megaestruturas?.[0]
    expect(mega).toMatchObject({ tipo: 'cidadeQueAnda', nome: 'Cidade do Teste', x: 0, y: 0, largura: dentro.width * GRADE, altura: dentro.height * GRADE })
    expect(daSaida(dentro).longe).toBeGreaterThan(1)

    const maior: EscolhasDaMega = { ...escolhas, tamanho: 'grande' }
    expect(useMapStore.getState().refazerMega(mega?.id ?? '', maior, plantaDaMega(maior))).not.toBeTypeOf('string')
    const refeita = daSaida(useMapStore.getState().map)
    expect(refeita.noMeio, 'a saída anda com o convés').toBe(true)
    expect(refeita.longe).toBeGreaterThan(1)
  })
})
