/**
 * O RELEVO DE PÉ: a malha e as linhas de cada andar do mapa, prontas para quem pergunta. O mestre lê `alturas`; a jogadora, só
 * o `alturasVistas` do recorte dela, com a mesma conta. As mesmas entradas devolvem o MESMO objeto. Puro.
 */
import type { MapData, RegionPoint } from '../../types/map'
import { criarGuardaCurta } from '../../lib/guardaCurta'
import type { Segment } from '../../lib/linhaDeVisao'
import { medidaDaMalha } from '../caverna/malha'
import { pecasDaRocha, rochasDoMapa, type MapaComCaverna, type RochaDePe } from '../caverna/paredes'
import { linhasDaMalha, type LinhasDoRelevo } from './beira'
import { comACaverna, DEGRAU_DE_FABRICA, temNivel, type CavernaDeNiveis } from './comACaverna'
import { celulaEm, ehPedra, malhaDoPiso, malhaVazia, pesoDaMalha, vivosDe, type MalhaDoRelevo } from './malha'
import { ALTURA_DO_OLHO } from './medidas'
import { malhaVista } from './vista'
import { cadaPedaco } from './vivos'

export type MapaComAlturas = Partial<Pick<MapData, 'alturas' | 'alturasVistas' | 'caraDasAlturas' | 'width' | 'height' | 'grid'>> & MapaComCaverna

export interface RelevoDePe {
  /** `null` = o recorte da jogadora, que só tem o andar dela. */
  readonly piso: number | null
  readonly grade: number
  readonly malha: MalhaDoRelevo
  readonly linhas: LinhasDoRelevo
  /** Os trechos que seguram o passo, por quarteirão de `LADO` quadrados. */
  readonly porLugar: ReadonlyMap<number, readonly Trecho[]>
}

interface Trecho {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

const LADO = 4
const lugar = (i: number, j: number): number => j * 10_000 + i

function levantar(malha: MalhaDoRelevo, grade: number, piso: number | null): RelevoDePe {
  // Todos os trechos perguntam pela mesma origem: a altura dela sai uma vez.
  let [ultimoX, ultimoY, ultima] = [NaN, NaN, 0]
  const olhoEm = (p: RegionPoint): number => {
    if (p.x !== ultimoX || p.y !== ultimoY) {
      ultimoX = p.x
      ultimoY = p.y
      ultima = alturaDoChao(feito, p) + ALTURA_DO_OLHO
    }
    return ultima
  }
  let linhas: LinhasDoRelevo | null = null
  let porLugar: ReadonlyMap<number, readonly Trecho[]> | null = null
  const feito: RelevoDePe = {
    piso,
    grade,
    malha,
    // As linhas só saem na primeira pergunta: quem só pinta não paga por elas, e num mapa grande as duas contas não caem na mesma tarefa.
    get linhas() {
      return (linhas ??= linhasDaMalha(malha, grade, piso ?? 0, olhoEm))
    },
    get porLugar() {
      return (porLugar ??= trechosPorLugar(feito.linhas, grade))
    },
  }
  return feito
}

function trechosPorLugar({ beiras, pes }: LinhasDoRelevo, grade: number): Map<number, Trecho[]> {
  const porLugar = new Map<number, Trecho[]>()
  for (const w of [...beiras, ...pes]) {
    const t = { x1: w.x1 / grade, y1: w.y1 / grade, x2: w.x2 / grade, y2: w.y2 / grade }
    for (let j = Math.floor(Math.min(t.y1, t.y2) / LADO); j <= Math.floor(Math.max(t.y1, t.y2) / LADO); j += 1) {
      for (let i = Math.floor(Math.min(t.x1, t.x2) / LADO); i <= Math.floor(Math.max(t.x1, t.x2) / LADO); i += 1) {
        const lista = porLugar.get(lugar(i, j))
        if (lista === undefined) porLugar.set(lugar(i, j), [t])
        else lista.push(t)
      }
    }
  }
  return porLugar
}

const caixas = new WeakMap<RelevoDePe, { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null>()

/** O retângulo do que tem altura no mapa, em px, ou `null`. O chão só pintado não conta: ele pode ser o mapa inteiro. */
export function caixaDasAlturas(map: MapaComAlturas): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const r of relevosDoMapa(soORelevo(map))) {
    let dele = caixas.get(r)
    if (dele === undefined) caixas.set(r, (dele = caixaDaMalha(r)))
    if (dele === null) continue
    minX = Math.min(minX, dele.minX)
    minY = Math.min(minY, dele.minY)
    maxX = Math.max(maxX, dele.maxX)
    maxY = Math.max(maxY, dele.maxY)
  }
  return maxX < minX ? null : { minX, minY, maxX, maxY }
}

function caixaDaMalha({ malha, grade }: RelevoDePe): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  const { L, A, H, face } = malha
  let [i0, j0, i1, j1] = [L, A, -1, -1]
  cadaPedaco(vivosDe(malha), (de, ate) => {
    const j = Math.floor(de / L)
    for (let q = de; q < ate; q += 1) {
      if (H[q] === 0 && face[q] === 0) continue
      i0 = Math.min(i0, q - j * L)
      i1 = Math.max(i1, q - j * L)
      j0 = Math.min(j0, j)
      j1 = j
    }
  })
  const lado = grade / 2
  return j1 < 0 ? null : { minX: i0 * lado, minY: j0 * lado, maxX: (i1 + 1) * lado, maxY: (j1 + 1) * lado }
}

const SEM_RELEVO: readonly RelevoDePe[] = []
/** As listas seguras aqui prendem malhas de dezenas de MB, e o desfazer prende a chave delas: só as últimas ficam. */
const RELEVOS_NA_GUARDA = { teto: 96 * 1024 * 1024, sempre: 2 } as const // as const: os dois números são opções, e não um registro qualquer
const pesoDe = (feitos: readonly RelevoDePe[]): number => feitos.reduce((soma, { malha }) => soma + pesoDaMalha(malha), 0)
const doMapa = criarGuardaCurta<readonly unknown[], { readonly cara: unknown; readonly tamanho: string; readonly feitos: readonly RelevoDePe[] }>({ ...RELEVOS_NA_GUARDA, peso: ({ feitos }) => pesoDe(feitos) })
const porAndar = new WeakMap<object, RelevoDePe>()

/** O mapa sem a caverna, para quem quer só o relevo que o mestre levantou: a pintura dele, a miniatura e o recorte dele. */
export const soORelevo = ({ alturas, alturasVistas, caraDasAlturas, width, height, grid }: MapaComAlturas): MapaComAlturas => ({ alturas, alturasVistas, caraDasAlturas, width, height, grid })

interface Composto {
  readonly pecas: readonly unknown[]
  readonly feitos: readonly RelevoDePe[]
}
const daCaverna = criarGuardaCurta<RochaDePe, { readonly pecas: readonly unknown[]; readonly feito: RelevoDePe }>({ ...RELEVOS_NA_GUARDA, peso: ({ feito }) => pesoDe([feito]) })
const compostos = criarGuardaCurta<readonly RochaDePe[], Composto>({ ...RELEVOS_NA_GUARDA, peso: ({ feitos }) => pesoDe(feitos) })
const iguais = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, k) => v === b[k])

const SEM_LIGACAO: readonly never[] = []

/** A caverna deste andar tem o que somar à malha? A que só tem chão e rocha não tem: a rocha já segura sozinha. */
function niveisDaRocha({ cavernas, caraDaCaverna }: MapaComAlturas, { piso, leitura, salas, grade }: RochaDePe): CavernaDeNiveis | null {
  const dela = cavernas?.find((c) => (c.piso ?? 0) === piso)
  const degrau = (cavernas === undefined ? caraDaCaverna : dela)?.degrau ?? DEGRAU_DE_FABRICA
  const ligacoes = dela?.ligacoes ?? SEM_LIGACAO
  const passagens = cavernas === undefined ? (caraDaCaverna?.passagens ?? SEM_LIGACAO) : SEM_LIGACAO
  return ligacoes.length === 0 && passagens.length === 0 && !temNivel(leitura) ? null : { leitura, salas, grade, degrau, ligacoes, passagens }
}

/** O relevo de cada andar deste mapa, com os níveis da caverna. As mesmas entradas devolvem a MESMA lista. */
export function relevosDoMapa(map: MapaComAlturas): readonly RelevoDePe[] {
  const { width, height, grid } = map
  const doMestre = relevosSemCaverna(map)
  if ((map.cavernas === undefined && map.cavernaVista === undefined) || width === undefined || height === undefined || grid === undefined) return doMestre
  const rochas = rochasDoMapa(map)
  const niveis = rochas.map((r) => niveisDaRocha(map, r))
  if (niveis.every((n) => n === null)) return doMestre
  const pecas = [doMestre, width, height, grid, ...niveis.flatMap((n) => (n === null ? [null] : [n.degrau, n.ligacoes, n.passagens]))]
  const pronto = compostos.ler(rochas)
  if (pronto !== undefined && iguais(pronto.pecas, pecas)) return pronto.feitos
  const porPiso = new Map(doMestre.map((r) => [r.piso, r]))
  rochas.forEach((rocha, k) => {
    const n = niveis[k]
    if (n !== null) porPiso.set(rocha.piso, umComposto(rocha, n, porPiso.get(rocha.piso), { width, height, grid }))
  })
  const feitos = [...porPiso.values()]
  compostos.por(rochas, { pecas, feitos })
  return feitos
}

/** O andar com a caverna por cima do relevo dele. Mexer num andar não refaz o outro. */
function umComposto(rocha: RochaDePe, n: CavernaDeNiveis, embaixo: RelevoDePe | undefined, mapa: { readonly width: number; readonly height: number; readonly grid: number }): RelevoDePe {
  const grade = embaixo?.grade ?? rocha.grade
  const pecas = [embaixo, n.degrau, n.ligacoes, n.passagens, mapa.width, mapa.height, mapa.grid]
  const pronto = daCaverna.ler(rocha)
  if (pronto !== undefined && iguais(pronto.pecas, pecas)) return pronto.feito
  const feito = levantar(comACaverna(embaixo?.malha ?? malhaVazia(medidaDaMalha(mapa, grade)), grade, n, rocha.piso === null, embaixo === undefined), grade, rocha.piso)
  daCaverna.por(rocha, { pecas, feito })
  return feito
}

/** Só o que o mestre levantou, sem a caverna. */
function relevosSemCaverna({ alturas, alturasVistas, caraDasAlturas, width, height, grid }: MapaComAlturas): readonly RelevoDePe[] {
  const lista = alturas ?? alturasVistas
  if (lista === undefined || lista.length === 0 || width === undefined || height === undefined || grid === undefined) return SEM_RELEVO
  const tamanho = `${width}x${height}x${grid}`
  const pronto = doMapa.ler(lista)
  if (pronto !== undefined && pronto.cara === caraDasAlturas && pronto.tamanho === tamanho) return pronto.feitos
  const mapa = { width, height, grid }
  let feitos: readonly RelevoDePe[]
  if (alturas !== undefined) {
    feitos = alturas.map((a) => {
      const malha = malhaDoPiso(a, medidaDaMalha(mapa, a.grade))
      const antes = porAndar.get(malha)
      if (antes !== undefined && antes.grade === a.grade && antes.piso === (a.piso ?? 0)) return antes
      const novo = levantar(malha, a.grade, a.piso ?? 0)
      porAndar.set(malha, novo)
      return novo
    })
  } else {
    feitos = alturasVistas === undefined || caraDasAlturas === undefined ? SEM_RELEVO : [levantar(malhaVista(alturasVistas, caraDasAlturas, medidaDaMalha(mapa, caraDasAlturas.grade)), caraDasAlturas.grade, null)]
  }
  doMapa.por(lista, { cara: caraDasAlturas, tamanho, feitos })
  return feitos
}

export const relevoDoAndar = (map: MapaComAlturas, piso: number): RelevoDePe | undefined => relevosDoMapa(map).find((r) => r.piso === null || r.piso === piso)

/** O que, mudando, muda o relevo: entra na chave de quem guarda conta de luz, de olhar e de passo. */
export const pecasDoRelevo = (map: MapaComAlturas): readonly unknown[] => [map.alturas ?? map.alturasVistas, map.caraDasAlturas, ...pecasDosNiveis(map)]

/** As da caverna: os códigos, as Salas por cima deles, o valor do nível e as pontes. A cor e as pedrinhas não entram: não mudam altura. */
function pecasDosNiveis(map: MapaComAlturas): readonly unknown[] {
  if (map.cavernas === undefined && map.cavernaVista === undefined) return []
  return [...pecasDaRocha(map), map.caraDaCaverna?.degrau, map.caraDaCaverna?.passagens]
}

/** Os trechos que seguram o olhar e a luz de quem não passa da altura deles. */
export function trechosDoRelevo(map: MapaComAlturas): readonly Segment[] {
  const relevos = relevosDoMapa(map)
  return relevos.length === 0 ? [] : relevos.length === 1 ? relevos[0].linhas.olhar : relevos.flatMap((r) => r.linhas.olhar)
}

const cruza = (ax: number, ay: number, bx: number, by: number, { x1, y1, x2, y2 }: Trecho): boolean => {
  const lado = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): boolean => (qx - px) * (ry - py) - (qy - py) * (rx - px) > 0
  return lado(ax, ay, bx, by, x1, y1) !== lado(ax, ay, bx, by, x2, y2) && lado(x1, y1, x2, y2, ax, ay) !== lado(x1, y1, x2, y2, bx, by)
}

const EM_VOLTA: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]

/**
 * A célula de chão em que se está de pé num ponto (px de mundo), ou -1 dentro da pedra e fora do mapa. É a linha da beira que
 * diz, e não a célula do ponto: é ela que segura e que se vê.
 */
export function chaoNoPonto({ malha: M, grade, porLugar }: RelevoDePe, p: RegionPoint): number {
  const [x, y] = [p.x / grade, p.y / grade]
  const q = celulaEm(M, x, y)
  if (q < 0) return -1
  const [i, j] = [q % M.L, Math.floor(q / M.L)]
  const trechos: Trecho[] = []
  for (let b = Math.floor((y - 1) / LADO); b <= Math.floor((y + 1) / LADO); b += 1) for (let a = Math.floor((x - 1) / LADO); a <= Math.floor((x + 1) / LADO); a += 1) trechos.push(...(porLugar.get(lugar(a, b)) ?? []))
  if (trechos.length === 0) return ehPedra(M, q) ? -1 : q
  let melhor = -1
  let perto = Infinity
  for (const [di, dj] of EM_VOLTA) {
    const [ii, jj] = [i + di, j + dj]
    if (ii < 0 || jj < 0 || ii >= M.L || jj >= M.A || ehPedra(M, jj * M.L + ii)) continue
    const [cx, cy] = [(ii + 0.5) / 2, (jj + 0.5) / 2]
    const d = (cx - x) ** 2 + (cy - y) ** 2
    if (d >= perto || trechos.some((t) => cruza(x, y, cx, cy, t))) continue
    melhor = jj * M.L + ii
    perto = d
  }
  return melhor
}

/** A altura do chão num ponto (px de mundo); na pedra, a da pedra. */
export function alturaDoChao(r: RelevoDePe, p: RegionPoint): number {
  const chao = chaoNoPonto(r, p)
  const q = chao < 0 ? celulaEm(r.malha, p.x / r.grade, p.y / r.grade) : chao
  return q < 0 ? 0 : r.malha.Z[q]
}
