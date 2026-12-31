/**
 * ONDE O RAIO CAI (31/12/2026): no para-raios, se há um; senão no que é alto (o objeto de três casas ou mais, a torre da muralha, o prédio);
 * senão num telhado; senão em qualquer ponto a céu aberto. Só o app do mestre pergunta: a lista conta o mapa inteiro. Pura.
 */
import { pisoDe } from '../../lib/pisos'
import type { MapData, RegionPoint } from '../../types/map'
import type { OndeCaiORaio } from '../../types/mapa/atmosfera'
import { celulasDaCaverna, noEscuroDaCaverna } from '../caverna/escuro'
import { abrigoDoMestreNoPiso, criarTesteDoAbrigo, sorteioDoFogo } from '../chuvaDeFogo'
import { alturaDoObjetoQueBarra } from '../movimento/alturaDoQueBarra'

/** Do alto de uma torre de vigia para cima, em casas. */
export const ALTURA_QUE_CHAMA_RAIO = 3
const TORRE_DA_MURALHA = 1
/** "Em qualquer lugar" ainda gosta do que é alto: esta parte dos raios procura um. */
const PARTE_NO_ALTO = 0.35

export interface PontoAlto extends RegionPoint {
  /** Em casas. */
  readonly altura: number
  readonly tipo: 'paraRaios' | 'objeto' | 'torre' | 'predio' | 'telhado'
  /** O objeto do mapa, quando é um. */
  readonly prop?: string
  /** O prédio de quem é o telhado, quando é um. */
  readonly telhado?: string
}

const meioDaSala = (pontos: readonly RegionPoint[]): RegionPoint => {
  const soma = pontos.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 })
  return { x: soma.x / pontos.length, y: soma.y / pontos.length }
}

/** `true` no ponto que tem o céu da atmosfera em cima: fora de sala fechada, de baixo do piso de cima e da caverna. */
export function criarTesteDoCeuAberto(map: MapData, piso: number): (p: RegionPoint) => boolean {
  const abrigado = criarTesteDoAbrigo(abrigoDoMestreNoPiso(map, piso))
  // A caverna só fecha o céu da atmosfera: a chuva de fogo e o que o mestre liga no Ambiente continuam a cair onde ele pôs.
  const caverna = celulasDaCaverna(map, piso)
  return (p) => !abrigado(p) && (caverna === null || !noEscuroDaCaverna(caverna, p.x, p.y))
}

const listas = new WeakMap<MapData['props'], { readonly regions: MapData['regions']; readonly cidade: MapData['cidade']; readonly walls: MapData['walls']; readonly cavernas: MapData['cavernas']; readonly pontos: readonly PontoAlto[] }>()

/** Tudo o que chama raio nesta cena, em px de mundo. Guardada até o objeto, a sala, a parede, a muralha ou a caverna mudar. */
export function pontosAltos(map: MapData): readonly PontoAlto[] {
  const antes = listas.get(map.props)
  if (antes !== undefined && antes.regions === map.regions && antes.cidade === map.cidade && antes.walls === map.walls && antes.cavernas === map.cavernas) return antes.pontos
  const porPiso = new Map<number, (p: RegionPoint) => boolean>()
  const ceuAberto = (piso: number, p: RegionPoint): boolean => {
    let teste = porPiso.get(piso)
    if (teste === undefined) {
      teste = criarTesteDoCeuAberto(map, piso)
      porPiso.set(piso, teste)
    }
    return teste(p)
  }
  const pontos: PontoAlto[] = []
  for (const prop of map.props) {
    const altura = alturaDoObjetoQueBarra(prop)
    const paraRaios = prop.mobilia === 'paraRaios'
    if (prop.hidden === true || (!paraRaios && altura < ALTURA_QUE_CHAMA_RAIO)) continue
    if (paraRaios || ceuAberto(pisoDe(prop), prop)) pontos.push({ x: prop.x, y: prop.y, altura, tipo: paraRaios ? 'paraRaios' : 'objeto', prop: prop.id })
  }
  const grade = map.cidade?.grade ?? map.grid
  for (const { pecas } of map.cidade?.muralhas ?? []) for (const [tipo, x, y] of pecas) if (tipo === TORRE_DA_MURALHA) pontos.push({ x: x * grade, y: y * grade, altura: ALTURA_QUE_CHAMA_RAIO, tipo: 'torre' })
  for (const { id, room, points, hidden } of map.regions) {
    if (room === undefined || hidden === true || points.length < 3) continue
    if (room.predio !== undefined) pontos.push({ ...meioDaSala(points), altura: 4, tipo: 'predio', telhado: id })
    else if (room.roof === true) pontos.push({ ...meioDaSala(points), altura: 1.8, tipo: 'telhado', telhado: id })
  }
  listas.set(map.props, { regions: map.regions, cidade: map.cidade, walls: map.walls, cavernas: map.cavernas, pontos })
  return pontos
}

const TENTATIVAS = 24

function qualquerPonto(map: MapData, numero: number): RegionPoint | null {
  const aberto = criarTesteDoCeuAberto(map, 0)
  for (let i = 0; i < TENTATIVAS; i += 1) {
    const p = { x: sorteioDoFogo(numero, i, 21) * map.width * map.grid, y: sorteioDoFogo(numero, i, 22) * map.height * map.grid }
    if (aberto(p)) return p
  }
  return null
}

const sortear = (pontos: readonly PontoAlto[], numero: number): PontoAlto => pontos[Math.min(pontos.length - 1, Math.floor(sorteioDoFogo(numero, 0, 23) * pontos.length))]

/** O ponto do raio `numero`; `null` = este não cai em lugar nenhum da cena (só o mestre escolhe, ou não há céu aberto). */
export function lugarDoRaio(numero: number, onde: OndeCaiORaio, map: MapData): (RegionPoint & Pick<PontoAlto, 'prop' | 'telhado'>) | null {
  if (onde === 'mestre') return null
  const pontos = pontosAltos(map)
  const paraRaios = pontos.filter((p) => p.tipo === 'paraRaios')
  if (paraRaios.length > 0) return sortear(paraRaios, numero)
  const altos = pontos.filter((p) => p.tipo !== 'telhado')
  if (onde === 'qualquer' && sorteioDoFogo(numero, 0, 24) > PARTE_NO_ALTO) return qualquerPonto(map, numero)
  if (altos.length > 0) return sortear(altos, numero)
  return pontos.length > 0 ? sortear(pontos, numero) : qualquerPonto(map, numero)
}
