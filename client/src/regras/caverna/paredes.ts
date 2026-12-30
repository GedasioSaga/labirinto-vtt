/**
 * A ROCHA SEGURA: passo, olhar, luz, tiro e som param na beira dela como numa parede, sem ela ser parede no mapa. O mestre
 * lê `cavernas`; a jogadora, só a `cavernaVista` do recorte dela, com a mesma conta (`beira.ts`). Quem está dentro da rocha
 * (o mestre encheu por cima, ou soltou a ficha ali) sai andando pelo lado mais perto, mas ela continua tapando o olhar dele.
 * Pura.
 */
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { distanciaAoTrecho, entre } from '../cidade/contas'
import { trechosDoBloco } from './beira'
import { CELULAS, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, celulaEm, chaveDoBloco, lerBlocos, lugarDoBloco, type LeituraDaCaverna } from './malha'
import { naSala, salasDaCaverna, type SalaEmCelulas } from './salas'

export type MapaComCaverna = Partial<Pick<MapData, 'cavernas' | 'cavernaVista' | 'caraDaCaverna' | 'regions'>>

/** A rocha de um andar, de pé. */
export interface RochaDePe {
  /** `null` = o recorte da jogadora, que só tem o andar dela. */
  readonly piso: number | null
  readonly grade: number
  readonly leitura: LeituraDaCaverna
  readonly salas: readonly SalaEmCelulas[]
  readonly porBloco: ReadonlyMap<number, readonly Wall[]>
  readonly paredes: readonly Wall[]
}

/** Quanto do lado mais perto se abre para quem está dentro da rocha, em quadrados. */
const SAIDA = 1.5
/** Mais longe que isto da beira, a célula já diz de que lado o ponto está. */
const LONGE_DA_BEIRA = 1.25

const dePe = new WeakMap<readonly unknown[], RochaDePe>()

function levantar(blocos: CavernaDoMapa['blocos'], falta: number, piso: number | null, grade: number, regions: MapData['regions'] | undefined): RochaDePe {
  const leitura = lerBlocos(blocos, falta)
  const salas = salasDaCaverna(regions, piso, grade)
  const porBloco = new Map<number, readonly Wall[]>()
  for (const { bloco } of leitura.blocos.values()) {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const trechos = trechosDoBloco(leitura, coluna, linha, salas, grade, piso ?? 0)
    if (trechos.length > 0) porBloco.set(chaveDoBloco(coluna, linha), trechos)
  }
  const antes = dePe.get(blocos)
  // Mudou uma região que não encosta na caverna: a rocha é a mesma, e quem guarda conta por ela não refaz nada.
  if (antes !== undefined && antes.piso === piso && antes.grade === grade && antes.porBloco.size === porBloco.size && antes.salas.length === salas.length && antes.salas.every((s, i) => s === salas[i])) return antes
  const feita: RochaDePe = { piso, grade, leitura, salas, porBloco, paredes: [...porBloco.values()].flat() }
  dePe.set(blocos, feita)
  return feita
}

/** As Salas que esta caverna não conhece: para quem joga, a secreta que segue fechada não abre buraco na rocha. */
const semSaberDe = new WeakMap<readonly CavernaDoMapa[], ReadonlySet<string>>()

export function semSaberDasSalas(cavernas: readonly CavernaDoMapa[], salas: readonly string[]): CavernaDoMapa[] {
  const dela = [...cavernas]
  semSaberDe.set(dela, new Set(salas))
  return dela
}

const SEM_ROCHA: readonly RochaDePe[] = []
const doMapa = new WeakMap<readonly unknown[], { readonly regions: MapData['regions'] | undefined; readonly grade: number; readonly rochas: readonly RochaDePe[] }>()

/** A rocha de cada andar deste mapa. As mesmas entradas devolvem a MESMA lista. */
export function rochasDoMapa(map: MapaComCaverna): readonly RochaDePe[] {
  const { cavernas, cavernaVista, caraDaCaverna, regions } = map
  const lista = cavernas ?? cavernaVista
  if (lista === undefined || lista.length === 0 || (cavernas === undefined && caraDaCaverna === undefined)) return SEM_ROCHA
  const grade = cavernas === undefined ? (caraDaCaverna?.grade ?? 1) : 0
  const pronta = doMapa.get(lista)
  if (pronta !== undefined && pronta.regions === regions && pronta.grade === grade) return pronta.rochas
  const feitas = cavernas === undefined
    ? [levantar(cavernaVista ?? [], DESCONHECIDA, null, grade, regions)]
    : cavernas.map((c) => levantar(c.blocos, SEM, c.piso ?? 0, c.grade, semAsDesconhecidas(regions, semSaberDe.get(cavernas))))
  const rochas = pronta !== undefined && pronta.grade === grade && pronta.rochas.every((r, i) => r === feitas[i]) ? pronta.rochas : feitas
  doMapa.set(lista, { regions, grade, rochas })
  return rochas
}

const semAsDesconhecidas = (regions: MapData['regions'] | undefined, ids: ReadonlySet<string> | undefined): MapData['regions'] | undefined => (ids === undefined ? regions : regions?.filter((r) => !ids.has(r.id)))

/** O que, mudando, muda a rocha: entra na chave de quem guarda o recorte da luz e do olhar. As Salas só contam onde há caverna. */
export function pecasDaRocha({ cavernas, cavernaVista, regions }: MapaComCaverna): readonly unknown[] {
  const lista = cavernas ?? cavernaVista
  return [lista, lista === undefined ? null : regions]
}

/** Os trechos que seguram o olhar e a luz. */
export function trechosDaRocha(map: MapaComCaverna): readonly Wall[] {
  const rochas = rochasDoMapa(map)
  return rochas.length === 0 ? [] : rochas.length === 1 ? rochas[0].paredes : rochas.flatMap((r) => r.paredes)
}

const doAndar = (map: MapaComCaverna, piso: number): RochaDePe | undefined => rochasDoMapa(map).find((r) => r.piso === null || r.piso === piso)

/** Os trechos da beira nos blocos em volta de um ponto (em quadrados). */
function trechosPerto({ porBloco }: RochaDePe, x: number, y: number): Wall[] {
  const [c, l] = [Math.floor((x * CELULAS) / LADO_DO_BLOCO), Math.floor((y * CELULAS) / LADO_DO_BLOCO)]
  const lista: Wall[] = []
  for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) if (c + a >= 0 && l + b >= 0) lista.push(...(porBloco.get(chaveDoBloco(c + a, l + b)) ?? []))
  return lista
}

/** O ponto (px de mundo) está dentro da rocha? É a linha da beira que diz, e não a célula: é ela que segura e que se vê. */
function dentroDaRocha(rocha: RochaDePe, p: RegionPoint): boolean {
  const { grade, leitura, salas } = rocha
  const [x, y] = [p.x / grade, p.y / grade]
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  if (naSala(salas, i, j)) return false
  let perto = LONGE_DA_BEIRA * grade
  let empate = 0
  let lado = 0
  for (const { x1, y1, x2, y2 } of trechosPerto(rocha, x, y)) {
    const d = distanciaAoTrecho(p.x, p.y, x1, y1, x2, y2)
    const comprido = Math.hypot(x2 - x1, y2 - y1)
    if (d > perto + 1e-6 || comprido < 1e-6) continue
    // A rocha fica à direita de quem percorre o trecho. Na quina, empatam dois: vale o que o ponto olha mais de frente.
    const passa = ((x2 - x1) * (p.y - y1) - (y2 - y1) * (p.x - x1)) / comprido
    if (d < perto - 1e-6 || Math.abs(passa) > empate) {
      empate = Math.abs(passa)
      lado = passa
    }
    perto = Math.min(perto, d)
  }
  return lado === 0 ? celulaEm(leitura, i, j) === ROCHA : lado > 0
}

/** A beira mais perto de um ponto: onde ela está e para que lado fica a rocha. Tudo em px de mundo. */
export interface BeiraPerto {
  readonly x: number
  readonly y: number
  /** De comprimento 1, apontado para dentro da rocha. */
  readonly nx: number
  readonly ny: number
  readonly grade: number
}

/** O rumo sai da média da beira em volta, até aqui em quadrados: por um trecho só, a tocha seguiria cada dente da pedra. */
const RUMO_EM_VOLTA = 0.75

/** A beira a até `ate` quadrados deste ponto do andar; `null` = nenhuma. */
export function beiraMaisPerto(map: MapaComCaverna, p: RegionPoint, piso: number, ate: number): BeiraPerto | null {
  const rocha = doAndar(map, piso)
  if (rocha === undefined) return null
  const { grade } = rocha
  const trechos = trechosPerto(rocha, p.x / grade, p.y / grade)
  let longe = ate * grade
  let onde: RegionPoint | null = null
  for (const { x1, y1, x2, y2 } of trechos) {
    const [dx, dy] = [x2 - x1, y2 - y1]
    const t = entre(((p.x - x1) * dx + (p.y - y1) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0, 1)
    const [x, y] = [x1 + dx * t, y1 + dy * t]
    const d = Math.hypot(p.x - x, p.y - y)
    if (d > longe) continue
    longe = d
    onde = { x, y }
  }
  if (onde === null) return null
  let [nx, ny] = [0, 0]
  for (const { x1, y1, x2, y2 } of trechos) {
    // A rocha fica à direita de quem percorre o trecho, e o trecho comprido pesa mais.
    const peso = 1 - distanciaAoTrecho(onde.x, onde.y, x1, y1, x2, y2) / (RUMO_EM_VOLTA * grade)
    if (peso <= 0) continue
    nx -= (y2 - y1) * peso
    ny += (x2 - x1) * peso
  }
  const tamanho = Math.hypot(nx, ny)
  return tamanho < 1e-6 ? null : { ...onde, nx: nx / tamanho, ny: ny / tamanho, grade }
}

/** Há rocha neste ponto (px de mundo) do andar? O ponto de chegada, a reunião e a ficha nova usam. */
export function rochaNoPonto(map: MapaComCaverna, p: RegionPoint, piso = 0): boolean {
  const rocha = doAndar(map, piso)
  return rocha !== undefined && dentroDaRocha(rocha, p)
}

/** As paredes que sobram para quem está dentro da rocha: sem as do lado mais perto, por onde ele sai. */
function deixandoSair(rocha: RochaDePe, p: RegionPoint): readonly Wall[] {
  let perto = Infinity
  const longe = new Map<Wall, number>()
  for (const w of rocha.paredes) {
    const d = distanciaAoTrecho(p.x, p.y, w.x1, w.y1, w.x2, w.y2)
    longe.set(w, d)
    if (d < perto) perto = d
  }
  return rocha.paredes.filter((w) => (longe.get(w) ?? 0) > perto + SAIDA * rocha.grade)
}

const TETO_DE_SAIDAS = 64
const comRocha = new WeakMap<readonly Wall[], Map<string, { readonly rocha: RochaDePe; readonly paredes: Wall[] }>>()
/** Listas que já saíram daqui: quem passa duas vezes pela porta não ganha a rocha em dobro. */
const jaTemRocha = new WeakSet<readonly Wall[]>()

/**
 * As paredes de sempre mais a beira da rocha do andar. Sem caverna, a própria lista; com ela, as mesmas entradas devolvem o
 * MESMO array (as malhas do caminho guardam conta por ele). `de` = onde está quem anda.
 */
export function comARochaDeParede(walls: Wall[], map: MapaComCaverna, piso: number, de: RegionPoint | null): Wall[] {
  const rocha = doAndar(map, piso)
  if (rocha === undefined || rocha.paredes.length === 0 || jaTemRocha.has(walls)) return walls
  const preso = de !== null && dentroDaRocha(rocha, de) ? `${Math.round(de.x)},${Math.round(de.y)}` : ''
  let porLugar = comRocha.get(walls)
  if (porLugar === undefined || porLugar.size > TETO_DE_SAIDAS) {
    porLugar = new Map()
    comRocha.set(walls, porLugar)
  }
  const pronta = porLugar.get(preso)
  if (pronta !== undefined && pronta.rocha === rocha) return pronta.paredes
  const paredes = [...walls, ...(preso === '' || de === null ? rocha.paredes : deixandoSair(rocha, de))]
  jaTemRocha.add(paredes)
  porLugar.set(preso, { rocha, paredes })
  return paredes
}
