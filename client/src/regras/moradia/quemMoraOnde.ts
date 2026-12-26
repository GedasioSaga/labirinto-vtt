import { segmentsIntersect } from '../../lib/collision'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Periodo, Prop, Token } from '../../types/map'
import type { CasaMorada, LojaAberta, Moradia } from '../../types/mapa/moradia'
import type { Leito } from './leitos'
import { lugaresDaCena, pontoNoLugar, type LugarDaCena } from './lugares'

/*
 * QUEM MORA ONDE (População usa os cômodos, 26/12/2026): junta o que o mestre ligou (`MapData.moradia`) com o que o mapa
 * tem agora. Diz quantos dormem, quem fica sem cama e por quê, quem cuida de cada loja e o que falta para ela abrir.
 * Pura: as pessoas em si (onde estão agora) são da sessão, em `lib/vida/moradores/`.
 */

/** Moradores de uma casa: 1 a isto (a taverna grande com quartos cabe). */
export const MORADORES_MAX = 40
/** A loja abre de dia e de tarde, se o mestre não disser outra coisa. */
export const HORAS_DA_LOJA: readonly Periodo[] = ['dia', 'tarde']
/** Quem atende fica a isto da beira do balcão, em casas. */
const ATRAS_DO_BALCAO_CASAS = 0.45

/** Um morador: a casa (id da `CasaMorada`) e o número dele nela, a partir de 0. */
export interface Morador {
  readonly casa: string
  readonly n: number
}

export const chaveDoMorador = (m: Morador): string => `${m.casa}#${m.n}`

export interface CasaComGente {
  readonly casa: CasaMorada
  /** `null` = o lugar não existe mais: a Sala saiu do mapa ou o espaço de paredes não fecha. */
  readonly lugar: LugarDaCena | null
  readonly moradores: number
  /** O "dorme N": todas as vagas das camas. */
  readonly dorme: number
  /** As vagas que sobram para os moradores: sem a cama em que dorme uma ficha com rotina. */
  readonly livres: readonly Leito[]
  /** Quantas vagas são de fichas com rotina de dormir aqui. */
  readonly dasFichas: number
  readonly semCama: number
}

/** O lugar de quem atende: atrás do balcão, olhando para o freguês. */
export interface PostoDoBalcao {
  readonly propId: string
  readonly piso: number
  readonly x: number
  readonly y: number
  readonly olha: number
}

/** O que falta para a loja ter alguém no balcão. */
export type FaltaNaLoja = 'lugar' | 'balcao' | 'gente'

export interface LojaComDono {
  readonly loja: LojaAberta
  readonly lugar: LugarDaCena | null
  readonly posto: PostoDoBalcao | null
  readonly dono: Morador | null
  readonly abre: readonly Periodo[]
  readonly falta: FaltaNaLoja | null
}

export interface MoradiaDaCena {
  readonly casas: readonly CasaComGente[]
  readonly lojas: readonly LojaComDono[]
  /** Todos os lugares da cena com cama, balcão ou loja, ligados ou não: é a lista da tela. */
  readonly lugares: readonly LugarDaCena[]
}

type MapaDaMoradia = Pick<MapData, 'props' | 'regions' | 'walls' | 'stairs' | 'grid' | 'width' | 'height' | 'tokens' | 'moradia'>

/** As camas em que uma ficha com rotina dorme, uma entrada por ficha. */
export function camasDasFichas(tokens: readonly Token[]): string[] {
  return tokens.flatMap((t) => {
    const dia = t.vida?.dia
    if (dia === undefined) return []
    const linhas = dia.sempreIgual === true ? [dia.dia] : [dia.dia, dia.tarde, dia.noite]
    return [...new Set(linhas.flatMap((linha) => (linha.faz === 'dorme' && linha.onde.t === 'movel' ? [linha.onde.id] : [])))]
  })
}

/** As vagas sem as que as fichas ocupam: cada ficha tira uma vaga da cama dela. */
function semAsDasFichas(leitos: readonly Leito[], ocupadas: readonly string[]): Leito[] {
  const livres = [...leitos]
  for (const propId of ocupadas) {
    const i = livres.findIndex((l) => l.propId === propId)
    if (i >= 0) livres.splice(i, 1)
  }
  return livres
}

/**
 * A cama de cada morador, pelo número dele. Quem já tinha cama fica com ela; os outros pegam as livres na ordem (a 2ª vaga
 * da cama de casal por último), então ninguém fica sem cama enquanto há uma livre e duas pessoas nunca têm a mesma vaga.
 */
export function repartirAsCamas(livres: readonly Leito[], moradores: number, antes: ReadonlyMap<number, string> = new Map()): Map<number, Leito> {
  const daChave = new Map(livres.map((l) => [l.chave, l] as const))
  const camas = new Map<number, Leito>()
  for (let n = 0; n < moradores; n += 1) {
    const chave = antes.get(n)
    const leito = chave === undefined ? undefined : daChave.get(chave)
    if (leito === undefined) continue
    camas.set(n, leito)
    daChave.delete(leito.chave)
  }
  const sobram = [...daChave.values()]
  for (let n = 0; n < moradores; n += 1) {
    if (camas.has(n)) continue
    const leito = sobram.shift()
    if (leito === undefined) break
    camas.set(n, leito)
  }
  return camas
}

/** `jaTomadas`: as vagas de outra casa ligada no mesmo lugar (o mestre juntou as duas com uma Sala por cima). */
function casaComGente(casa: CasaMorada, lugar: LugarDaCena | null, ocupadas: readonly string[], jaTomadas: number): CasaComGente {
  const semFichas = lugar === null ? [] : semAsDasFichas(lugar.leitos, ocupadas)
  const livres = semFichas.slice(jaTomadas)
  const dorme = lugar?.leitos.length ?? 0
  return { casa, lugar, moradores: casa.moradores, dorme, livres, dasFichas: dorme - semFichas.length, semCama: Math.max(0, casa.moradores - livres.length) }
}

/** Atrás do balcão; colado à parede desse lado, na ponta dele. `null` = cercado. */
export function postoDoBalcao(map: Pick<MapData, 'walls' | 'grid'>, lugar: Pick<LugarDaCena, 'partes'>, balcao: Prop): PostoDoBalcao | null {
  const piso = pisoDe(balcao)
  const giro = ((balcao.rotation ?? 0) * Math.PI) / 180
  const folga = ATRAS_DO_BALCAO_CASAS * map.grid
  const paredes = map.walls.filter((w) => pisoDe(w) === piso && w.blocksMove)
  // No referencial do balcão a frente (o freguês) é para baixo: atrás, na ponta direita, na ponta esquerda.
  const lados = [
    { x: 0, y: -(balcao.height / 2 + folga) },
    { x: balcao.width / 2 + folga, y: 0 },
    { x: -(balcao.width / 2 + folga), y: 0 },
  ]
  for (const lado of lados) {
    const x = balcao.x + Math.cos(giro) * lado.x - Math.sin(giro) * lado.y
    const y = balcao.y + Math.sin(giro) * lado.x + Math.cos(giro) * lado.y
    if (!pontoNoLugar(lugar, piso, x, y)) continue
    // Parede entre o balcão e ele, ou colada nas costas: ali ninguém cabe.
    const alem = { x: x + (x - balcao.x) * 0.15, y: y + (y - balcao.y) * 0.15 }
    if (paredes.some((w) => segmentsIntersect({ x: balcao.x, y: balcao.y }, alem, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))) continue
    return { propId: balcao.id, piso, x, y, olha: giro + Math.PI / 2 }
  }
  return null
}

const longe = (a: Pick<LugarDaCena, 'leitos'>, x: number, y: number): number => {
  const cama = a.leitos[0]
  return cama === undefined ? Number.MAX_VALUE : Math.hypot(cama.x - x, cama.y - y)
}

/** Quem cuida da loja: quem o mestre escolheu, senão quem mora nela, senão o morador livre da casa mais perto. */
function donoDaLoja(loja: LojaAberta, lugar: LugarDaCena | null, posto: PostoDoBalcao | null, casas: readonly CasaComGente[], ocupados: ReadonlySet<string>): Morador | null {
  const escolhido = loja.dono
  if (escolhido !== undefined) {
    const casa = casas.find((c) => c.casa.id === escolhido.casa && c.lugar !== null)
    if (casa !== undefined && escolhido.n < casa.moradores && !ocupados.has(chaveDoMorador(escolhido))) return escolhido
  }
  const onde = posto ?? { x: 0, y: 0 }
  const naOrdem = casas
    .filter((c) => c.lugar !== null)
    .map((c) => ({ c, d: c.lugar === null || c.lugar.id === lugar?.id ? -1 : longe(c.lugar, onde.x, onde.y) }))
    .sort((a, b) => a.d - b.d)
  for (const { c } of naOrdem) {
    for (let n = 0; n < c.moradores; n += 1) {
      const quem = { casa: c.casa.id, n }
      if (!ocupados.has(chaveDoMorador(quem))) return quem
    }
  }
  return null
}

function lojasComDono(map: MapaDaMoradia, lojas: readonly LojaAberta[], lugares: readonly (LugarDaCena | null)[], casas: readonly CasaComGente[]): LojaComDono[] {
  const ocupados = new Set<string>()
  const prontas = lojas.map((loja, i) => {
    const lugar = lugares[i] ?? null
    let posto: PostoDoBalcao | null = null
    for (const balcao of lugar?.balcoes ?? []) posto ??= lugar === null ? null : postoDoBalcao(map, lugar, balcao)
    return { loja, lugar, posto }
  })
  // Quem o mestre escolheu tem a vez: o automático de outra loja não o leva.
  const donos = new Map<LojaAberta, Morador | null>()
  for (const comEscolha of [true, false]) {
    for (const { loja, lugar, posto } of prontas) {
      if ((loja.dono !== undefined) !== comEscolha) continue
      const dono = posto === null ? null : donoDaLoja(loja, lugar, posto, casas, ocupados)
      donos.set(loja, dono)
      if (dono !== null) ocupados.add(chaveDoMorador(dono))
    }
  }
  return prontas.map(({ loja, lugar, posto }) => {
    const dono = donos.get(loja) ?? null
    const falta: FaltaNaLoja | null = lugar === null ? 'lugar' : posto === null ? 'balcao' : dono === null ? 'gente' : null
    return { loja, lugar, posto, dono, abre: loja.abre ?? HORAS_DA_LOJA, falta }
  })
}

interface Guardada {
  readonly moradia: Moradia | undefined
  readonly lugares: ReturnType<typeof lugaresDaCena>
  readonly walls: MapData['walls']
  readonly fichas: string
  readonly pronta: MoradiaDaCena
}
const GUARDADAS_MAX = 6
let guardadas: Guardada[] = []

/** A moradia da cena; a mesma pergunta com as mesmas camas, paredes e fichas devolve o MESMO objeto. */
export function moradiaDaCena(map: MapaDaMoradia): MoradiaDaCena {
  const casas = map.moradia?.casas ?? []
  const lojas = map.moradia?.lojas ?? []
  const lugares = lugaresDaCena(map, [...casas, ...lojas].map((c) => c.lugar))
  const ocupadas = camasDasFichas(map.tokens)
  const fichas = ocupadas.join('|')
  const antes = guardadas.find((g) => g.moradia === map.moradia && g.lugares === lugares && g.fichas === fichas && (lojas.length === 0 || g.walls === map.walls))
  if (antes !== undefined) return antes.pronta
  const tomadas = new Map<string, number>()
  const comGente = casas.map((casa, i) => {
    const lugar = lugares.dasRefs[i] ?? null
    const antesDela = lugar === null ? 0 : (tomadas.get(lugar.id) ?? 0)
    if (lugar !== null) tomadas.set(lugar.id, antesDela + casa.moradores)
    return casaComGente(casa, lugar, ocupadas, antesDela)
  })
  const pronta: MoradiaDaCena = {
    casas: comGente,
    lojas: lojasComDono(map, lojas, lugares.dasRefs.slice(casas.length), comGente),
    lugares: lugares.lugares,
  }
  guardadas = [{ moradia: map.moradia, lugares, walls: map.walls, fichas, pronta }, ...guardadas].slice(0, GUARDADAS_MAX)
  return pronta
}

/** A cena tem alguém morando: o relógio da vida liga por isto. */
export function temMoradores(map: Pick<MapData, 'moradia'>): boolean {
  return (map.moradia?.casas?.length ?? 0) > 0
}
