import { segmentsIntersect } from '../../lib/collision'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Periodo, Prop, Token } from '../../types/map'
import type { CasaMorada, LojaAberta, Moradia } from '../../types/mapa/moradia'
import { casinhaDe, comodoFechado, espacoDoPiso } from './espacoDeParedes'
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

/**
 * Por que a casa ficou sem lugar. `aberta`: uma parede abriu ou a Sala saiu, e fechar em volta das camas a traz de volta;
 * `grande`: fecha, mas passou do tamanho de uma casa (`MAIOR_COMODO_CASAS`); `sumiu`: nem as camas estão mais no mapa.
 */
export type SemLugar = 'aberta' | 'grande' | 'sumiu'

/**
 * Uma casa com quem mora nela. A casa que uma parede dividiu agora mesmo aparece uma vez por lugar, cada um com os seus
 * (`quem`): no fim do gesto `seguir.ts` faz delas duas casas.
 */
export interface CasaComGente {
  readonly casa: CasaMorada
  /** `null` = nada fecha em volta das camas dela: a parede abriu ou a Sala saiu do mapa. Os moradores ficam guardados. */
  readonly lugar: LugarDaCena | null
  /** Por que está sem lugar; `null` = tem. */
  readonly semLugar: SemLugar | null
  /** Os números dos moradores daqui. */
  readonly quem: readonly number[]
  readonly moradores: number
  /** A cama de cada um, pelo número; quem não está aqui não tem cama. */
  readonly camas: ReadonlyMap<number, Leito>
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
  /** A ficha que atende no lugar de um morador (`LojaAberta.ficha`, se ela está no mapa); `null` = quem atende é o `dono`. */
  readonly ficha: string | null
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

/** As vagas sem as que as fichas ocupam: cada ficha tira uma vaga da cama dela, de preferência a que nenhum morador tem gravada. */
function semAsDasFichas(leitos: readonly Leito[], ocupadas: readonly string[], gravadas: ReadonlySet<string>): Leito[] {
  const livres = [...leitos]
  for (const propId of ocupadas) {
    const semDono = livres.findIndex((l) => l.propId === propId && !gravadas.has(l.chave))
    const i = semDono >= 0 ? semDono : livres.findIndex((l) => l.propId === propId)
    if (i >= 0) livres.splice(i, 1)
  }
  return livres
}

/**
 * A cama de cada morador, pelo número dele. Quem já tinha cama fica com ela; os outros pegam as livres na ordem (a 2ª vaga
 * da cama de casal por último), então ninguém fica sem cama enquanto há uma livre e duas pessoas nunca têm a mesma vaga.
 */
export function repartirAsCamas(livres: readonly Leito[], quem: readonly number[], antes: ReadonlyMap<number, string> = new Map()): Map<number, Leito> {
  const daChave = new Map(livres.map((l) => [l.chave, l] as const))
  const camas = new Map<number, Leito>()
  for (const n of quem) {
    const chave = antes.get(n)
    const leito = chave === undefined ? undefined : daChave.get(chave)
    if (leito === undefined) continue
    camas.set(n, leito)
    daChave.delete(leito.chave)
  }
  const sobram = [...daChave.values()]
  for (const n of quem) {
    if (camas.has(n)) continue
    const leito = sobram.shift()
    if (leito === undefined) break
    camas.set(n, leito)
  }
  return camas
}

/** As camas gravadas de quem mora na casa (`CasaMorada.camas`), pelo número; quem não tem uma não entra. */
export function camasGravadas(casa: CasaMorada, quem: readonly number[]): Map<number, string> {
  return new Map(quem.flatMap((n) => {
    const cama = casa.camas?.[n] ?? ''
    return cama === '' ? [] : [[n, cama] as const]
  }))
}

/** O objeto da vaga `<id do objeto>#<n>`. */
export const objetoDaVaga = (vaga: string): string => vaga.slice(0, vaga.lastIndexOf('#'))

/** Os moradores de uma casa que estão num lugar só. */
interface Grupo {
  readonly casa: CasaMorada
  readonly lugar: LugarDaCena | null
  readonly quem: readonly number[]
}

/**
 * Onde moram: cada um com a cama dele, esteja ela onde estiver. A casa é o lugar com mais camas deles (no empate, o do ponto
 * gravado); quem não tem cama em lugar nenhum fica nela. Nenhuma cama achada: vale o ponto ou a Sala que o mapa guardou.
 */
function ondeMoram(casa: CasaMorada, daRef: LugarDaCena | null, daCama: ReadonlyMap<string, LugarDaCena>): Grupo[] {
  const porLugar = new Map<LugarDaCena, number[]>()
  const semLugar: number[] = []
  for (let n = 0; n < casa.moradores; n += 1) {
    const lugar = daCama.get(objetoDaVaga(casa.camas?.[n] ?? ''))
    if (lugar === undefined) semLugar.push(n)
    else porLugar.set(lugar, [...(porLugar.get(lugar) ?? []), n])
  }
  const grupos = [...porLugar].sort(([la, a], [lb, b]) => b.length - a.length || Number(lb === daRef) - Number(la === daRef))
  const [principal, ...outros] = grupos
  if (principal === undefined) return [{ casa, lugar: daRef, quem: semLugar }]
  const [lugar, quem] = principal
  return [{ casa, lugar, quem: [...quem, ...semLugar].sort((a, b) => a - b) }, ...outros.map(([l, q]) => ({ casa, lugar: l, quem: q }))]
}

/** Por que ela está sem lugar: pelas camas dos moradores que ainda estão no mapa; sem cama gravada, pelo ponto da casa. */
function porQueSemLugar(map: MapaDaMoradia, casa: CasaMorada): SemLugar {
  const camas = new Set((casa.camas ?? []).filter((c) => c !== '').map(objetoDaVaga))
  const cama = map.props.find((p) => camas.has(p.id))
  const onde = cama !== undefined ? { x: cama.x, y: cama.y, piso: pisoDe(cama) } : camas.size > 0 || 'sala' in casa.lugar ? null : { ...casa.lugar, piso: casa.lugar.piso ?? 0 }
  if (onde === null) return 'sumiu'
  const espaco = espacoDoPiso(map, onde.piso)
  return comodoFechado(espaco, casinhaDe(espaco, onde.x, onde.y), Number.POSITIVE_INFINITY) === null ? 'aberta' : 'grande'
}

/** Reparte as vagas de cada lugar entre os moradores dele: primeiro a cama gravada de cada um, depois as que sobram. */
function casasComGente(map: MapaDaMoradia, grupos: readonly Grupo[], ocupadas: readonly string[]): CasaComGente[] {
  const comDono = new Set(grupos.flatMap(({ casa }) => casa.camas ?? []))
  const doLugar = new Map<LugarDaCena, { vagas: Leito[]; semFichas: number }>()
  for (const { lugar } of grupos) {
    if (lugar === null || doLugar.has(lugar)) continue
    const vagas = semAsDasFichas(lugar.leitos, ocupadas, comDono)
    doLugar.set(lugar, { vagas, semFichas: vagas.length })
  }
  // Duas casas no mesmo lugar: a cama gravada de uma não sobra para a outra.
  const gravadas = grupos.map(({ casa, lugar, quem }) => {
    const dele = lugar === null ? undefined : doLugar.get(lugar)
    if (dele === undefined) return new Map<number, string>()
    const camas = new Map<number, string>()
    for (const [n, cama] of camasGravadas(casa, quem)) {
      const i = dele.vagas.findIndex((l) => l.chave === cama)
      if (i < 0) continue
      dele.vagas.splice(i, 1)
      camas.set(n, cama)
    }
    return camas
  })
  return grupos.map(({ casa, lugar, quem }, i) => {
    const dele = lugar === null ? undefined : doLugar.get(lugar)
    const minhas = gravadas[i] ?? new Map<number, string>()
    const chaves = new Set(minhas.values())
    const sobram = new Set((dele?.vagas ?? []).map((l) => l.chave))
    const livres = (lugar?.leitos ?? []).filter((l) => chaves.has(l.chave) || sobram.has(l.chave))
    const camas = repartirAsCamas(livres, quem, minhas)
    if (dele !== undefined) {
      const tomadas = new Set([...camas.values()].map((l) => l.chave))
      dele.vagas = dele.vagas.filter((l) => !tomadas.has(l.chave))
    }
    const dorme = lugar?.leitos.length ?? 0
    return { casa, lugar, semLugar: lugar === null ? porQueSemLugar(map, casa) : null, quem, moradores: quem.length, camas, dorme, livres, dasFichas: dorme - (dele?.semFichas ?? dorme), semCama: Math.max(0, quem.length - camas.size) }
  })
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
    const mora = casas.some((c) => c.casa.id === escolhido.casa && c.lugar !== null && c.quem.includes(escolhido.n))
    if (mora && !ocupados.has(chaveDoMorador(escolhido))) return escolhido
  }
  const onde = posto ?? { x: 0, y: 0 }
  const naOrdem = casas
    .filter((c) => c.lugar !== null)
    .map((c) => ({ c, d: c.lugar === null || c.lugar.id === lugar?.id ? -1 : longe(c.lugar, onde.x, onde.y) }))
    .sort((a, b) => a.d - b.d)
  for (const { c } of naOrdem) {
    for (const n of c.quem) {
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
    // O balcão gravado primeiro: a loja que ganhou outro não troca de lugar.
    const balcoes = [...(lugar?.balcoes ?? [])].sort((a, b) => Number(b.id === loja.balcao) - Number(a.id === loja.balcao))
    for (const balcao of balcoes) posto ??= lugar === null ? null : postoDoBalcao(map, lugar, balcao)
    return { loja, lugar, posto }
  })
  // Quem o mestre escolheu tem a vez: o automático de outra loja não o leva.
  const daFicha = (loja: LojaAberta): string | null => (loja.ficha !== undefined && map.tokens.some((t) => t.id === loja.ficha) ? loja.ficha : null)
  const donos = new Map<LojaAberta, Morador | null>()
  for (const comEscolha of [true, false]) {
    for (const { loja, lugar, posto } of prontas) {
      if ((loja.dono !== undefined) !== comEscolha) continue
      const dono = posto === null || daFicha(loja) !== null ? null : donoDaLoja(loja, lugar, posto, casas, ocupados)
      donos.set(loja, dono)
      if (dono !== null) ocupados.add(chaveDoMorador(dono))
    }
  }
  return prontas.map(({ loja, lugar, posto }) => {
    const dono = donos.get(loja) ?? null
    const ficha = daFicha(loja)
    const falta: FaltaNaLoja | null = lugar === null ? 'lugar' : posto === null ? 'balcao' : dono === null && ficha === null ? 'gente' : null
    return { loja, lugar, posto, dono, ficha, abre: loja.abre ?? HORAS_DA_LOJA, falta }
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

/** Os lugares da cena com os que a moradia guardou: primeiro os das casas, depois os das lojas (`dasRefs`). */
export function refsDaMoradia(map: MapaDaMoradia): ReturnType<typeof lugaresDaCena> {
  return lugaresDaCena(map, [...(map.moradia?.casas ?? []), ...(map.moradia?.lojas ?? [])].map((c) => c.lugar))
}

/** A moradia da cena; a mesma pergunta com as mesmas camas, paredes e fichas devolve o MESMO objeto. */
export function moradiaDaCena(map: MapaDaMoradia): MoradiaDaCena {
  const casas = map.moradia?.casas ?? []
  const lojas = map.moradia?.lojas ?? []
  const lugares = refsDaMoradia(map)
  const ocupadas = camasDasFichas(map.tokens)
  const queAtendem = lojas.flatMap((l) => (l.ficha !== undefined && map.tokens.some((t) => t.id === l.ficha) ? [l.ficha] : []))
  const fichas = [...ocupadas, '>', ...queAtendem].join('|')
  const antes = guardadas.find((g) => g.moradia === map.moradia && g.lugares === lugares && g.fichas === fichas && (lojas.length === 0 || g.walls === map.walls))
  if (antes !== undefined) return antes.pronta
  const daCama = new Map(lugares.lugares.flatMap((l) => l.camas.map((c) => [c.id, l] as const)))
  const doBalcao = new Map(lugares.lugares.flatMap((l) => l.balcoes.map((b) => [b.id, l] as const)))
  const grupos = casas.flatMap((casa, i) => ondeMoram(casa, lugares.dasRefs[i] ?? null, daCama))
  const comGente = casasComGente(map, grupos, ocupadas)
  const pronta: MoradiaDaCena = {
    casas: comGente,
    lojas: lojasComDono(map, lojas, lojas.map((l, i) => doBalcao.get(l.balcao ?? '') ?? lugares.dasRefs[casas.length + i] ?? null), comGente),
    lugares: lugares.lugares,
  }
  guardadas = [{ moradia: map.moradia, lugares, walls: map.walls, fichas, pronta }, ...guardadas].slice(0, GUARDADAS_MAX)
  return pronta
}

/** A cena tem alguém morando: o relógio da vida liga por isto. */
export function temMoradores(map: Pick<MapData, 'moradia'>): boolean {
  return (map.moradia?.casas?.length ?? 0) > 0
}
