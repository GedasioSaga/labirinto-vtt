import type { RegionPoint } from '../../../types/map'
import { noQuadro, type GradeDaSala, type ParedeDaGrade } from '../gradeDaSala'
import { pontaNaParedeDeFora } from './encontroDasParedes'

/*
 * A PAREDE QUE CAIRIA NA PORTA DA RUA (24/12/2026). O mestre põe a porta onde quer, e a planta divide a casa em casas
 * inteiras: com a porta no meio de duas casas, a divisória entre elas terminava dentro do vão, partindo a entrada ao
 * meio. E a divisória alinhada ao batente comia a beirada do vão com o corpo dela (o conselho, casas 7, 8, 13, 16, 18 e
 * 19). Aqui saem as arestas da grade cuja parede, levada até a de fora, chega num vão de porta (nenhuma planta as usa) ou
 * só na beirada dele (a parede vai para a casa seguinte, salvo na casa que ficaria com poucas plantas). A conta precisa das paredes no mundo, e o gerador (que roda no worker) só recebe a lista.
 */

/** Rente ao batente até esta distância, em casas: é a divisória alinhada à porta, com a folha aberta encostada nela. */
const NO_BATENTE = 0.02
/** Fora do vão, a espessura da folha aberta, em casas, somada ao corpo da parede. */
const FOLHA_DA_PORTA = 0.05
/** A ponta e a porta estão na mesma parede de fora até esta distância, em casas. */
const NA_MESMA_PAREDE = 0.3

/**
 * A ponta cai no vão da porta, ou perto dele a ponto de a folha não abrir. `naBeirada` = a alinhada ao batente também
 * conta: vale para a planta que nasce. Na casa já dividida ela não é defeito, e o aviso das paredes não fala dela.
 */
export function caiNaPorta(p: RegionPoint, porta: ParedeDaGrade, casa: number, naBeirada = false): boolean {
  const largura = Math.hypot(porta.x2 - porta.x1, porta.y2 - porta.y1)
  if (largura === 0) return false
  const rumo = { x: (porta.x2 - porta.x1) / largura, y: (porta.y2 - porta.y1) / largura }
  const aoLongo = (p.x - porta.x1) * rumo.x + (p.y - porta.y1) * rumo.y
  const paraOLado = Math.abs((p.x - porta.x1) * rumo.y - (p.y - porta.y1) * rumo.x)
  if (paraOLado > NA_MESMA_PAREDE * casa) return false
  /** Quanto a ponta entra no vão (negativo = fora dele). */
  const entra = Math.min(aoLongo, largura - aoLongo)
  return (naBeirada || Math.abs(entra) > NO_BATENTE * casa) && entra > -(porta.meia + FOLHA_DA_PORTA * casa)
}

/** As arestas (chaves de `arestaDaGrade`) em que uma parede de dentro terminaria numa porta ou passagem de fora. */
export interface ArestasDaPorta {
  /** No vão, ou perto a ponto de a folha não abrir. */
  readonly noVao: number[]
  /** Rente ao batente: a porta abre, e o corpo da parede come a beirada do vão. */
  readonly naBeirada: number[]
}

export function arestasDasPortas(g: GradeDaSala): ArestasDaPorta {
  const portas = (g.paredes ?? []).filter((w) => w.porta)
  const vaos = g.portas.map((p) => new Set(p.frente[0] ?? []))
  const naSala = (c: number, l: number): boolean => c >= 0 && l >= 0 && c < g.colunas && l < g.linhas && g.dentro[l * g.colunas + c] === 1
  const saida: ArestasDaPorta = { noVao: [], naBeirada: [] }
  /** A linha de parede entre as casas `i` e `j`, com as pontas que chegam à beira da casa e o rumo de cada uma. */
  const conferir = (chave: number, i: number, j: number, pontas: readonly (readonly [RegionPoint, RegionPoint])[]): void => {
    if (pontas.length === 0) return
    const noVao = vaos.some((v) => v.has(i) && v.has(j))
    const cai = (naBeirada: boolean): boolean => pontas.some(([p, rumo]) => portas.some((w) => caiNaPorta(pontaNaParedeDeFora(g, p, rumo), w, g.lado, naBeirada)))
    if (noVao || cai(false)) saida.noVao.push(chave)
    else if (cai(true)) saida.naBeirada.push(chave)
  }
  for (let l = 0; l < g.linhas; l += 1) {
    for (let c = 0; c < g.colunas; c += 1) {
      if (!naSala(c, l)) continue
      const i = l * g.colunas + c
      if (naSala(c + 1, l)) {
        const pontas: (readonly [RegionPoint, RegionPoint])[] = []
        if (!naSala(c, l - 1) && !naSala(c + 1, l - 1)) pontas.push([noQuadro(g, c + 1, l), { x: 0, y: -1 }])
        if (!naSala(c, l + 1) && !naSala(c + 1, l + 1)) pontas.push([noQuadro(g, c + 1, l + 1), { x: 0, y: 1 }])
        conferir(i * 2, i, i + 1, pontas)
      }
      if (naSala(c, l + 1)) {
        const pontas: (readonly [RegionPoint, RegionPoint])[] = []
        if (!naSala(c - 1, l) && !naSala(c - 1, l + 1)) pontas.push([noQuadro(g, c, l + 1), { x: -1, y: 0 }])
        if (!naSala(c + 1, l) && !naSala(c + 1, l + 1)) pontas.push([noQuadro(g, c + 1, l + 1), { x: 1, y: 0 }])
        conferir(i * 2 + 1, i, i + g.colunas, pontas)
      }
    }
  }
  return saida
}
