/**
 * A PLATAFORMA DA ESTAÇÃO (28/12/2026): o piso ao longo da linha, em pedaços de uma casa, e a placa com o nome. O mestre desenha tudo; o
 * recorte da jogadora leva só os pedaços que ela conhece. Quem espera nela não está no trilho (`fichaNaConta`). Pura.
 */
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { Estacao, EstacoesVistas, FatiaDaPlataforma, PlacaDaEstacao } from '../../types/mapa/estacoes'
import type { Trilho } from '../../types/mapa/ferrovia'
import { larguraNaLinha, truqueNaLinha } from './composicao'
import { caminhoDoTrem } from './fila'
import { naLinha } from './linha'
import type { TremNaCena } from './naCena'
import { folgaDoCarro, longeDaLinha, RASPA, type FichaNoCaminho } from './naFrente'
import { lugarNoPercurso, noPercurso, percursoDoTrem, type Percurso } from './percurso'

/** O comprimento, em casas. O de fábrica é o do metrô de três carros. */
export const PLATAFORMA = { minima: 8, maxima: 80, fabrica: 26 } as const
/** Da beira do trilho ao fundo, em casas. */
const FUNDO = 2
/** Entre o carro e a beira, em casas. */
const VAO_ATE_O_CARRO = 0.25
/** Da beira até a placa, em casas: no fundo da plataforma, ou perto do trilho quando não há piso. */
const PLACA = { noFundo: 1.5, semPiso: 0.7 } as const
/** Quanto da ficha de quem está na plataforma pode passar da beira, em casas: a de uma casa que cabe nela nunca está no trilho. */
const PASSA_DA_BEIRA = 0.5

export interface PedacoDaPlataforma {
  forma: FatiaDaPlataforma
  meio: RegionPoint
  /** Ali as jogadoras não veem a linha: é túnel, ou a linha é oculta. */
  escondido: boolean
}

export interface PecasDaEstacao {
  /** O piso desenhado: nenhum, na estação sem desenho. */
  pedacos: readonly PedacoDaPlataforma[]
  /** Onde se espera o trem: o piso ou, sem desenho, o lugar em que ele estaria, porque ali o mestre pôs o dele. */
  espera: readonly PedacoDaPlataforma[]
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

/** Onde se mede a curva em volta de um lugar, em partes da distância até o truque: na entrada dela, é o canto do carro que sai primeiro. */
const EM_VOLTA = [-1, -0.5, 0, 0.5, 1] as const

/** Quanto o carro que passa aqui sai do traçado, em casas: na curva o meio dele vai para dentro, e os cantos, quase o mesmo, para fora. */
function saiDoTracado(percurso: Percurso, s: number, grid: number): number {
  const truque = truqueNaLinha(percurso) * grid
  const quanto = (meio: number): number => {
    const [a, p, b] = [meio - truque, meio, meio + truque].map((k) => lugarNoPercurso(percurso, k))
    const corda = Math.hypot(b.x - a.x, b.y - a.y)
    return corda < 1 ? 0 : Math.abs((b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y)) / corda / grid
  }
  return Math.max(...EM_VOLTA.map((k) => quanto(s + k * truque)))
}

function medir(estacao: Estacao, trilhos: readonly Trilho[], grid: number): PecasDaEstacao | null {
  const percurso = percursoDoTrem(trilhos, estacao.trilho, grid)
  const onde = percurso === null ? null : noPercurso(percurso, trilhos, { ...estacao, sentido: 1 }, grid)
  if (percurso === null || onde === null) return null
  const { linha } = percurso
  // Na curva o vão cresce com o que o carro varre: rente ao traçado, ele passaria por cima do piso.
  const beiraEm = (s: number): number => larguraNaLinha(percurso) / 2 + VAO_ATE_O_CARRO + saiDoTracado(percurso, s, grid)
  const lado = estacao.lado * onde.rumo
  const aoLado = (s: number, longe: number): RegionPoint => {
    const { x, y, ang } = lugarNoPercurso(percurso, s)
    return { x: x - Math.sin(ang) * lado * longe * grid, y: y + Math.cos(ang) * lado * longe * grid }
  }
  const semDesenho = estacao.plataforma === 0
  const comprimento = semDesenho ? PLATAFORMA.fabrica : (estacao.plataforma ?? PLATAFORMA.fabrica)
  // Na volta fechada menor que a plataforma, ela dá a volta uma vez só.
  const quantos = Math.min(Math.round(comprimento), linha.fechada ? Math.floor(linha.total / grid) : Infinity)
  const espera: PedacoDaPlataforma[] = []
  for (let k = 0; k < quantos; k += 1) {
    const de = onde.s + (k - quantos / 2) * grid
    const ate = de + grid
    if (!linha.fechada && (de < 0 || ate > linha.total)) continue
    const [noDe, noAte] = [beiraEm(de), beiraEm(ate)]
    const [a, b, c, d] = [aoLado(de, noDe), aoLado(ate, noAte), aoLado(ate, noAte + FUNDO), aoLado(de, noDe + FUNDO)]
    espera.push({
      // Inteiros: dois pedaços vizinhos dividem o mesmo canto, e não sobra fresta entre eles.
      forma: [Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y), Math.round(c.x), Math.round(c.y), Math.round(d.x), Math.round(d.y)],
      meio: { x: (a.x + b.x + c.x + d.x) / 4, y: (a.y + b.y + c.y + d.y) / 4 },
      escondido: noEscondido(percurso, de) || noEscondido(percurso, ate),
    })
  }
  const pedacos = semDesenho ? [] : espera
  const naPlaca = aoLado(onde.s, beiraEm(onde.s) + (pedacos.length > 0 ? PLACA.noFundo : PLACA.semPiso))
  return {
    pedacos,
    espera,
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

const cantosDe = ([ax, ay, bx, by, cx, cy, dx, dy]: FatiaDaPlataforma): RegionPoint[] => [{ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }, { x: dx, y: dy }]

export function pontoNosPedacos(pedacos: readonly PedacoDaPlataforma[], p: RegionPoint, grid: number): boolean {
  // Um pedaço tem uma casa por duas: mais longe que isto do meio dele, o ponto está fora.
  const perto = FUNDO * grid
  return pedacos.some(({ forma, meio }) => Math.abs(meio.x - p.x) <= perto && Math.abs(meio.y - p.y) <= perto && pointInPolygonInclusive(p, cantosDe(forma)))
}

/** O ponto está onde se espera o trem, em alguma estação deste piso? */
function naPlataforma({ estacoes, trilhos, grid }: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>, piso: number, p: RegionPoint): boolean {
  return (estacoes ?? []).some((e) => {
    const pecas = pecasDaEstacao(e, trilhos, grid)
    return pecas !== null && pecas.piso === piso && pontoNosPedacos(pecas.espera, p, grid)
  })
}

/**
 * A ficha na conta de quem está no trilho deste piso. Na plataforma ela encolhe meia casa: a grade não segue a linha, e a primeira fileira
 * passa um pouco da beira. Inteira, quem espera o trem o faria parar antes da estação.
 */
export function fichaNaConta(map: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>, piso: number, { id, x, y, size }: Pick<Token, 'id' | 'x' | 'y' | 'size'>): FichaNoCaminho {
  const casas = size / 2 - (naPlataforma(map, piso, { x, y }) ? PASSA_DA_BEIRA : 0)
  return { id, x, y, raio: Math.max(0, casas) * map.grid }
}

/** O que os jogadores não veem não muda a casa em que um deles para: ela contaria que há uma estação ali. */
const estacoesAVista = ({ estacoes, trilhos, grid }: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>): MapData['estacoes'] => estacoes?.filter((e) => e.secret !== true && pecasDaEstacao(e, trilhos, grid)?.escondida !== true)

/**
 * A ficha posta aqui, ao lado do trem parado, não o segura na partida? Não basta estar fora dele: a menos de `RASPA` do carro, ou de onde o
 * próximo vai passar, ele já espera por ela. `para`: quem escolhe a casa; a da jogadora sai só do que os jogadores podem ver.
 */
export function naoSeguraOTrem(map: Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>, { trem, carros }: Pick<TremNaCena, 'trem' | 'carros'>, ficha: Pick<Token, 'id' | 'x' | 'y' | 'size'>, para: 'mestre' | 'jogadora'): boolean {
  const percurso = caminhoDoTrem(map.trilhos, trem, map.grid)
  if (percurso === null) return true
  const conta = fichaNaConta(para === 'mestre' ? map : { ...map, estacoes: estacoesAVista(map) }, percurso.piso, ficha)
  // Em cima do morro ninguém está no trilho.
  return carros.every((c) => folgaDoCarro(c, conta) >= RASPA * map.grid) && longeDaLinha(percurso, conta, conta.raio, map.grid, para === 'mestre' ? percurso.tunel : percurso.escondido)
}

const porLugar = (a: readonly [number, number], b: readonly [number, number]): number => a[0] - b[0] || a[1] - b[1]

/** Numa lista só e em ordem de lugar: a ordem do mapa diria de que estação é cada pedaço. */
export function juntarEstacoes(fatias: readonly FatiaDaPlataforma[], placas: readonly PlacaDaEstacao[]): EstacoesVistas {
  return {
    fatias: [...fatias].sort((a, b) => porLugar([a[0], a[1]], [b[0], b[1]]) || porLugar([a[4], a[5]], [b[4], b[5]])),
    placas: [...placas].sort((a, b) => porLugar([a.x, a.y], [b.x, b.y])),
  }
}
