/**
 * A PLATAFORMA DA ESTAÇÃO (28/12/2026): o piso ao longo da linha, em pedaços de uma casa, e a placa com o nome. O mestre desenha tudo; o
 * recorte da jogadora leva só os pedaços que ela conhece. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Estacao, EstacoesVistas, FatiaDaPlataforma, PlacaDaEstacao } from '../../types/mapa/estacoes'
import type { Trilho } from '../../types/mapa/ferrovia'
import { larguraNaLinha } from './composicao'
import { naLinha } from './linha'
import { lugarNoPercurso, noPercurso, percursoDoTrem, type Percurso } from './percurso'

/** O comprimento, em casas. O de fábrica é o do metrô de três carros. */
export const PLATAFORMA = { minima: 8, maxima: 80, fabrica: 26 } as const
/** Da beira do trilho ao fundo, em casas. */
const FUNDO = 2
/** Entre o carro e a beira, em casas. */
const VAO_ATE_O_CARRO = 0.25
/** Da beira até a placa, em casas: no fundo da plataforma, ou perto do trilho quando não há piso. */
const PLACA = { noFundo: 1.5, semPiso: 0.7 } as const

export interface PedacoDaPlataforma {
  forma: FatiaDaPlataforma
  meio: RegionPoint
  /** Ali as jogadoras não veem a linha: é túnel, ou a linha é oculta. */
  escondido: boolean
}

export interface PecasDaEstacao {
  pedacos: readonly PedacoDaPlataforma[]
  placa: PlacaDaEstacao
  /** A própria estação fica num túnel ou numa linha oculta. */
  escondida: boolean
  piso: number
}

/** A linha passa por baixo do morro, ou é oculta, neste lugar do percurso? */
const noEscondido = ({ linha, escondido }: Percurso, s: number): boolean => {
  const aqui = naLinha(linha, s)
  return escondido.some(([de, ate]) => aqui >= de && aqui <= ate)
}

/** O ângulo da linha virado para o nome ficar em pé. */
function emPe(ang: number): number {
  const a = Math.atan2(Math.sin(ang), Math.cos(ang))
  return a > Math.PI / 2 ? a - Math.PI : a <= -Math.PI / 2 ? a + Math.PI : a
}

function medir(estacao: Estacao, trilhos: readonly Trilho[], grid: number): PecasDaEstacao | null {
  const percurso = percursoDoTrem(trilhos, estacao.trilho, grid)
  const onde = percurso === null ? null : noPercurso(percurso, trilhos, { ...estacao, sentido: 1 }, grid)
  if (percurso === null || onde === null) return null
  const { linha } = percurso
  const beira = larguraNaLinha(percurso) / 2 + VAO_ATE_O_CARRO
  const lado = estacao.lado * onde.rumo
  const aoLado = (s: number, longe: number): RegionPoint => {
    const { x, y, ang } = lugarNoPercurso(percurso, s)
    return { x: x - Math.sin(ang) * lado * longe * grid, y: y + Math.cos(ang) * lado * longe * grid }
  }
  const comprimento = estacao.plataforma ?? PLATAFORMA.fabrica
  // Na volta fechada menor que a plataforma, ela dá a volta uma vez só.
  const quantos = Math.min(Math.round(comprimento), linha.fechada ? Math.floor(linha.total / grid) : Infinity)
  const pedacos: PedacoDaPlataforma[] = []
  for (let k = 0; k < quantos; k += 1) {
    const de = onde.s + (k - quantos / 2) * grid
    const ate = de + grid
    if (!linha.fechada && (de < 0 || ate > linha.total)) continue
    const cantos = [aoLado(de, beira), aoLado(ate, beira), aoLado(ate, beira + FUNDO), aoLado(de, beira + FUNDO)]
    const [a, b, c, d] = cantos
    pedacos.push({
      // Inteiros: dois pedaços vizinhos dividem o mesmo canto, e não sobra fresta entre eles.
      forma: [Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y), Math.round(c.x), Math.round(c.y), Math.round(d.x), Math.round(d.y)],
      meio: { x: (a.x + b.x + c.x + d.x) / 4, y: (a.y + b.y + c.y + d.y) / 4 },
      escondido: noEscondido(percurso, de) || noEscondido(percurso, ate),
    })
  }
  const naPlaca = aoLado(onde.s, beira + (pedacos.length > 0 ? PLACA.noFundo : PLACA.semPiso))
  return {
    pedacos,
    placa: { x: Math.round(naPlaca.x), y: Math.round(naPlaca.y), ang: Math.round(emPe(lugarNoPercurso(percurso, onde.s).ang) * 1000) / 1000, nome: estacao.nome },
    escondida: noEscondido(percurso, onde.s),
    piso: percurso.piso,
  }
}

const guardadas = new WeakMap<Estacao, { trilhos: readonly Trilho[]; grid: number; pecas: PecasDaEstacao | null }>()

/** `null` = a linha dela não existe mais, ou virou de mina, onde não anda trem. */
export function pecasDaEstacao(estacao: Estacao, trilhos: readonly Trilho[] | undefined, grid: number): PecasDaEstacao | null {
  if (trilhos === undefined) return null
  const ja = guardadas.get(estacao)
  if (ja !== undefined && ja.trilhos === trilhos && ja.grid === grid) return ja.pecas
  const pecas = medir(estacao, trilhos, grid)
  guardadas.set(estacao, { trilhos, grid, pecas })
  return pecas
}

const porLugar = (a: readonly [number, number], b: readonly [number, number]): number => a[0] - b[0] || a[1] - b[1]

/** Numa lista só e em ordem de lugar: a ordem do mapa diria de que estação é cada pedaço. */
export function juntarEstacoes(fatias: readonly FatiaDaPlataforma[], placas: readonly PlacaDaEstacao[]): EstacoesVistas {
  return {
    fatias: [...fatias].sort((a, b) => porLugar([a[0], a[1]], [b[0], b[1]]) || porLugar([a[4], a[5]], [b[4], b[5]])),
    placas: [...placas].sort((a, b) => porLugar([a.x, a.y], [b.x, b.y])),
  }
}
