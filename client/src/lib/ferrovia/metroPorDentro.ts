/**
 * A CENA DE DENTRO DO METRÔ (28/12/2026), como "Criar mapa de dentro" a desenha: uma Sala de 14 x 4 casas por carro, a do carro da frente à
 * direita, com passagem aberta entre elas, janelas, bancos encostados nas paredes e o túnel do lado de fora. Pura; o que nasce é cena comum,
 * e o mestre muda o que quiser.
 *
 * A porta dos lados é parede de outra cor, e não porta: aberta, ela deixaria andar para fora do trem, no nada. Quem entra e sai do trem é a
 * sessão (`net/sessao/dentroDoTremNaSessao.ts`). A janela também é só cor: de vidro de verdade, a visão da jogadora abriria leques escuros
 * por cima do túnel que passa, e o túnel já aparece em volta do carro inteiro.
 */
import { FICHA_DO_FUNDO } from '../../regras/fundoDaCena'
import type { MapData, Prop, RegionPoint, Wall } from '../../types/map'
import type { Vagao } from '../../types/mapa/trens'
import { buildRegionFromPoints } from '../drawingFactory'
import { criarMovel } from '../mobilia'

/** Em casas. */
const COMPRIMENTO = 14
const LARGURA = 4
/** O tanto de túnel que aparece em volta. */
const MARGEM = { lados: 4, alto: 5 } as const

const COR_DO_CHAO = '#8b8e94'
const COR_DA_PAREDE = '#565e69'
const COR_DO_VIDRO = '#93b7c8'
const COR_DA_PORTA = '#d3a13b'
const COR = { parede: COR_DA_PAREDE, janela: COR_DO_VIDRO, porta: COR_DA_PORTA } as const

type Pedaco = readonly [oQue: keyof typeof COR, de: number, ate: number]
/** Os dois lados do carro, da ponta de trás à da frente. */
const DO_LADO: readonly Pedaco[] = [['parede', 0, 1], ['janela', 1, 3], ['porta', 3, 5], ['janela', 5, 9], ['porta', 9, 11], ['janela', 11, 13], ['parede', 13, 14]]
/** As duas pontas do trem, com o vidro da cabine. */
const DA_PONTA: readonly Pedaco[] = [['parede', 0, 1], ['janela', 1, 3], ['parede', 3, 4]]
/** Entre dois carros: a passagem de duas casas fica aberta no meio. */
const DA_PASSAGEM: readonly Pedaco[] = [['parede', 0, 1], ['parede', 3, 4]]
/** O meio de cada banco ao longo do carro: debaixo das janelas, longe das portas. */
const BANCOS: readonly number[] = [2, 6, 8, 12]
/** Do meio do banco até a parede em que ele encosta. */
const ENCOSTO = 0.3

/** Quantas casas a cena de dentro tem, com este tanto de carros. */
export const tamanhoPorDentro = (carros: number): { width: number; height: number } => ({ width: carros * COMPRIMENTO + 2 * MARGEM.lados, height: LARGURA + 2 * MARGEM.alto })

/** A cena vazia com os carros desenhados, e o id da Sala de cada um, na ordem da fila. */
export function comOsCarrosPorDentro(vazia: MapData, vagoes: readonly Vagao[]): { map: MapData; salas: readonly string[] } {
  const { grid } = vazia
  const alto = MARGEM.alto
  const baixo = alto + LARGURA
  const ultimo = vagoes.length - 1
  const ponto = (x: number, y: number): RegionPoint => ({ x: x * grid, y: y * grid })
  const walls: Wall[] = []
  const props: Prop[] = []

  const regions = vagoes.map((_, i) => {
    const tras = MARGEM.lados + (ultimo - i) * COMPRIMENTO
    const frente = tras + COMPRIMENTO
    const id = crypto.randomUUID()
    /** `aresta`: a da Sala a que estes pedaços pertencem (0 = em cima, no sentido do relógio): eles andam com ela. */
    const porAresta = (aresta: number, pedacos: readonly Pedaco[], onde: (k: number) => RegionPoint): void => {
      for (const [oQue, de, ate] of pedacos) {
        const [a, b] = [onde(de), onde(ate)]
        walls.push({
          id: crypto.randomUUID(),
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          blocksLight: true,
          blocksMove: true,
          door: null,
          color: COR[oQue],
          regionId: id,
          regionEdgeIndex: aresta,
        })
      }
    }
    porAresta(0, DO_LADO, (k) => ponto(tras + k, alto))
    porAresta(2, DO_LADO, (k) => ponto(tras + k, baixo))
    // A passagem é uma parede só: quem a leva é o carro que está na frente dela.
    if (i === 0) porAresta(1, DA_PONTA, (k) => ponto(frente, alto + k))
    porAresta(3, i === ultimo ? DA_PONTA : DA_PASSAGEM, (k) => ponto(tras, alto + k))
    for (const meio of BANCOS) {
      props.push(criarMovel('bancoDeEspera', ponto(tras + meio, alto + ENCOSTO), grid, crypto.randomUUID()))
      props.push({ ...criarMovel('bancoDeEspera', ponto(tras + meio, baixo - ENCOSTO), grid, crypto.randomUUID()), rotation: 180 })
    }
    const cantos = [ponto(tras, alto), ponto(frente, alto), ponto(frente, baixo), ponto(tras, baixo)]
    return { ...buildRegionFromPoints(id, cantos, 'region', COR_DO_CHAO), room: { shape: 'rect' as const, name: `Vagão ${i + 1}` } }
  })

  return {
    map: {
      ...vazia,
      regions: [...vazia.regions, ...regions],
      walls: [...vazia.walls, ...walls],
      props: [...vazia.props, ...props],
      ladoDeFora: { paisagem: 'tunel', altura: FICHA_DO_FUNDO.tunel.altura },
    },
    salas: regions.map((r) => r.id),
  }
}
