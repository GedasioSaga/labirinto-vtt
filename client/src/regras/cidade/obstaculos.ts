/**
 * O QUE A CASA LEVE NÃO COBRE (P30): sala, parede, água, abismo, trilho, objeto que barra, ficha, pino e escada do térreo,
 * em casas da grade da cidade. A casa nasce em volta; nada do mapa sai do lugar por causa dela. Puro.
 *
 * `obstaculosDoCampo` é o que só o CAMPO EM VOLTA respeita (P45): penhasco, barranco, poça, elevador, estação de trem e o Caminho
 * antigo. Na conta das casas eles mudariam o bairro que já está pronto.
 */
import { abismosDoMapa } from '../../lib/abismoPintado'
import { curvaGuardada } from '../../lib/agua/forma'
import { geosDoBarranco } from '../../lib/barranco'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisos'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { Agua, MapData, RegionPoint } from '../../types/map'
import { linhaDoTrilho } from '../ferrovia/linha'
import { pecasDaEstacao } from '../ferrovia/plataforma'
import type { Ponto } from './contas'
import type { Barrado } from './terreno'

/** Folga entre a casa e a parede, em casas. */
const FOLGA_DA_PAREDE = 0.5
/** Os dormentes passam da bitola, e o trem raspa em quem encosta neles. */
const FOLGA_DO_TRILHO = 1
/** Uma casa livre em volta de ficha, pino e escada: ninguém nasce emparedado. */
const EM_VOLTA_DE_GENTE = 1
/** Entre a planta e o que ela respeita, em casas. */
const FOLGA_DO_CAMPO = 0.5
/** A placa com o nome da estação, em casas em volta do meio dela. */
const EM_VOLTA_DA_PLACA = 1.5
/** Largura do rio sem largura guardada, em casas (a mesma de `lib/agua`). */
const LARGURA_DO_RIO = 2

type MapaDosObstaculos = Pick<MapData, 'grid' | 'walls' | 'regions' | 'props' | 'tokens' | 'pins' | 'stairs' | 'aguas' | 'abismos' | 'abismoPintado' | 'trilhos'> & Partial<Pick<MapData, 'cidade' | 'lugares'>>

function pares(xy: readonly number[], grade: number): Ponto[] {
  const pontos: Ponto[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) pontos.push([xy[i] / grade, xy[i + 1] / grade])
  return pontos
}

/** O mar com terra do térreo: a conta da cidade o lê como campo (`regras/cidade/mar/`), e não como uma área inteira de água. */
export const marComTerra = ({ aguas }: Pick<MapData, 'aguas'>): Agua | undefined => aguas?.find((a) => a.tipo === 'mar' && a.ilhas !== undefined && pisoDe(a) === 0)

/** Esta água é o canal da capital (P57)? As margens dele são de pedra, e a terra entre elas é a cidade, e não ilha. */
export const ehOCanal = ({ cidade }: Pick<MapData, 'cidade'>, agua: Agua): boolean => cidade?.mar?.canal === true && cidade.mar.agua === agua.id

/** O mar com terra que o mestre mexe, com a ilha, a beira e o cais. O canal da capital não é ele. */
export function marDaCosta(map: Pick<MapData, 'aguas' | 'cidade'>): Agua | undefined {
  const agua = marComTerra(map)
  return agua === undefined || ehOCanal(map, agua) ? undefined : agua
}

export function obstaculosDoMapa(map: MapaDosObstaculos, grade: number): Barrado {
  const linhas: Barrado['linhas'][number][] = []
  const areas: Barrado['areas'][number][] = []
  const p = (x: number, y: number): Ponto => [x / grade, y / grade]
  const contorno = (pontos: readonly RegionPoint[]): Ponto[] => pontos.map((q) => p(q.x, q.y))
  const terreo = map.grid / grade

  // O portão da muralha é parede para o passo, mas quem segura a casa ali é a própria muralha.
  const portoes = new Set((map.cidade?.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)))
  for (const w of map.walls) if (pisoDe(w) === 0 && !portoes.has(w.id)) linhas.push({ p: [p(w.x1, w.y1), p(w.x2, w.y2)], r: FOLGA_DA_PAREDE })
  for (const t of map.trilhos ?? []) if (pisoDe(t) === 0) linhas.push({ p: pares(linhaDoTrilho(t, map.grid).xy, grade), r: (t.bitola / 2 + FOLGA_DO_TRILHO) * terreo })
  for (const regiao of map.regions) if (pisoDe(regiao) === 0) areas.push({ p: contorno(regiao.points), chao: true })
  const mar = marComTerra(map)
  for (const agua of map.aguas ?? []) {
    if (pisoDe(agua) !== 0 || agua === mar) continue
    const forma = pares(curvaGuardada(agua, map.grid), grade)
    if (agua.tipo === 'rio') linhas.push({ p: forma, r: ((agua.largura ?? LARGURA_DO_RIO) / 2 + 0.2) * terreo })
    else areas.push({ p: forma })
  }
  for (const abismo of abismosDoMapa(map) ?? []) if (pisoDe(abismo) === 0) areas.push({ p: contorno(abismo.pontos) })
  for (const obstaculo of obstaculosDeObjeto(map.props, map.grid, 0)) areas.push({ p: contorno(obstaculo.contorno) })
  // O terreno inteiro do lugar pronto (P61), e não só o que barra: casa e campo não nascem no meio do gramado dele.
  for (const l of map.lugares ?? []) if (pisoDe(l) === 0) areas.push({ p: [p(l.x, l.y), p(l.x + l.largura, l.y), p(l.x + l.largura, l.y + l.altura), p(l.x, l.y + l.altura)] })
  for (const t of map.tokens) if (pisoDe(t) === 0) linhas.push({ p: [p(t.x, t.y)], r: (tokenSizeInSquares(t) / 2 + EM_VOLTA_DE_GENTE) * terreo, passageiro: true })
  for (const pino of map.pins) if (pisoDe(pino) === 0) linhas.push({ p: [p(pino.x, pino.y)], r: (0.5 + EM_VOLTA_DE_GENTE) * terreo, passageiro: true })
  for (const escada of map.stairs) {
    if (pisoDe(escada) !== 0) continue
    for (const s of escada.segments) linhas.push({ p: [p(s.x1, s.y1), p(s.x2, s.y2)], r: escada.stepWidth / 2 / grade + EM_VOLTA_DE_GENTE * terreo })
  }
  return { linhas: linhas.filter((l) => l.p.length > 0), areas }
}

type MapaDoCampo = Pick<MapData, 'grid' | 'penhascos' | 'barranco' | 'drawings' | 'pocas' | 'plataformas' | 'trilhos' | 'estacoes'>

export function obstaculosDoCampo(map: MapaDoCampo, grade: number): Barrado {
  const linhas: Barrado['linhas'][number][] = []
  const areas: Barrado['areas'][number][] = []
  const contorno = (pontos: readonly RegionPoint[]): Ponto[] => pontos.map((q): Ponto => [q.x / grade, q.y / grade])
  const terreo = map.grid / grade
  const cercado = (p: readonly Ponto[]): void => {
    areas.push({ p })
    linhas.push({ p: [...p, p[0]], r: FOLGA_DO_CAMPO * terreo })
  }

  for (const t of map.penhascos ?? []) if (pisoDe(t) === 0 && t.modo === 'riscar') linhas.push({ p: contorno(t.pontos), r: t.raio / grade + FOLGA_DO_CAMPO * terreo })
  for (const { lip, t, fechado } of geosDoBarranco(map.barranco, 0, map.grid)) {
    const beira = lip.map((p): Ponto => [p[0] / grade, p[1] / grade])
    linhas.push({ p: fechado ? [...beira, beira[0]] : beira, r: t.reduce((maior, v) => Math.max(maior, v), 0) / grade + FOLGA_DO_CAMPO * terreo })
  }
  for (const d of map.drawings) if (d.kind === 'path' && pisoDe(d) === 0) linhas.push({ p: contorno(d.points), r: d.width / 2 / grade + FOLGA_DO_CAMPO * terreo })
  for (const poca of map.pocas ?? []) if (pisoDe(poca) === 0) linhas.push({ p: contorno([poca]), r: (poca.raio + FOLGA_DO_CAMPO) * terreo })
  for (const { x, y, largura, altura, paradas } of map.plataformas ?? []) {
    if (paradas.includes(0)) cercado(contorno([{ x, y }, { x: x + largura, y }, { x: x + largura, y: y + altura }, { x, y: y + altura }]))
  }
  for (const estacao of map.estacoes ?? []) {
    const pecas = pecasDaEstacao(estacao, map.trilhos, map.grid)
    if (pecas === null || pecas.piso !== 0) continue
    for (const { forma } of pecas.pedacos) cercado(pares(forma, grade))
    linhas.push({ p: contorno([pecas.placa]), r: EM_VOLTA_DA_PLACA * terreo })
  }
  return { linhas: linhas.filter((l) => l.p.length > 0), areas }
}
