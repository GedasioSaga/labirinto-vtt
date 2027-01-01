/**
 * O TERRENO COMO ELA O VIU (30/12/2026): a tinta, a neblina e o ambiente pintados, o penhasco, o carimbo, a poça, o abismo, o trilho,
 * o barranco e o gás. O mestre muda um deles longe dela, e a tela dela segue com o que ela viu até ela ver o lugar, como a parede e a
 * água (`aguaLembrada.ts`).
 *
 * Peça por peça: o que mudou fica na versão dela até a mudança estar à vista (`mudouAVista.ts`); a peça nova espera, e a apagada
 * fica no lugar que tinha. O gás é casa por casa, porque um gás só cobre o mapa inteiro, e o que o pincel cava ou levanta também (a
 * parte alta do barranco e o abismo). O que hoje é secreto ou está desligado some
 * na hora. Sem mudança, as listas são as MESMAS do mapa, e isto não custa nada.
 */
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { GasDaCena, GasPintado } from '../../types/mapa/gas'
import type { QuadradoAlto, QuadradoDoAbismo, RampaDeBarranco, RiscoDeBarranco } from '../../types/mapa/terreno'
import { bytesDe, casasDoPiso, gravarBits, lerBits, porBit, temBit } from '../../regras/gas'
import { LADO_DO_TIRADO } from '../../regras/bordas/semMato'
import type { CasaSemMato } from '../../types/mapa/bordas'
import { type Conhecido, talvezConhecido } from '../conhecidoPorCaixa'
import { pointInPolygonInclusive } from '../roomNesting'
import { type Box, boxOf } from './caixas'
import { ordemComOsApagados, somadas } from './memoriaDaPlanta'
import { type FormaDaPeca, formaDaArea, formaDoCaminho, mudouAVista } from './mudouAVista'

/** As listas do mapa que são terreno: as que a zona oculta corta e a lembrança troca. */
export type Terreno = Pick<MapData, 'texturas' | 'neblinaPintada' | 'ambientePintado' | 'penhascos' | 'carimbos' | 'pocas' | 'abismos' | 'trilhos' | 'gas' | 'barranco' | 'abismoPintado' | 'semMato'>
type ItemDe<T> = T extends readonly (infer Item)[] ? Item : never

interface Parte<T> {
  /** A lista do mapa no último recorte: outra no seguinte, e algo mudou. */
  readonly ultima: readonly T[]
  /** O que ela lembra diferente do mapa de agora; `null` = para ela, não há nada ali. */
  readonly dela: ReadonlyMap<string, T | null>
  /** A lista como ela a conhece. */
  readonly lista: T[]
}
interface GasLembrado {
  /** O gás do mapa, sem a zona oculta. */
  readonly cru: GasDaCena | undefined
  /** O que vale para ela no último recorte (`gasQueVale`): outro no seguinte, e algo mudou. */
  readonly ultimo: GasDaCena | undefined
  readonly dela: GasDaCena | undefined
}
/** O quadrado do pincel: só com o mesmo as casas de antes e as de agora são as mesmas. */
interface Medida {
  readonly quadrado: number
  readonly origem: RegionPoint
}
/** A casa que o pincel pintou. O `id` é o lugar dela. */
interface CasaDoPincel<Q> {
  readonly id: string
  readonly casa: Q
}
interface BarrancoLembrado {
  readonly medida: Medida | undefined
  readonly riscos: Parte<RiscoDeBarranco>
  readonly rampas: Parte<RampaDeBarranco>
  readonly quadrados: Parte<CasaDoPincel<QuadradoAlto>>
}
interface AbismoPintadoLembrado {
  readonly medida: Medida | undefined
  readonly quadrados: Parte<CasaDoPincel<QuadradoDoAbismo>>
}
export interface TerrenoLembrado {
  readonly texturas: Parte<PinceladaDeTextura>
  readonly neblinaPintada: Parte<ItemDe<NonNullable<MapData['neblinaPintada']>>>
  readonly ambientePintado: Parte<ItemDe<NonNullable<MapData['ambientePintado']>>>
  readonly penhascos: Parte<ItemDe<NonNullable<MapData['penhascos']>>>
  readonly carimbos: Parte<ItemDe<NonNullable<MapData['carimbos']>>>
  readonly pocas: Parte<ItemDe<NonNullable<MapData['pocas']>>>
  readonly abismos: Parte<ItemDe<NonNullable<MapData['abismos']>>>
  readonly trilhos: Parte<ItemDe<NonNullable<MapData['trilhos']>>>
  readonly gas: GasLembrado
  readonly barranco: BarrancoLembrado
  /** O chão pintado que dá o material do barranco: só as texturas que ela conhece. A mesma lista, enquanto são as mesmas. */
  readonly chaoDoBarranco: PinceladaDeTextura[]
  readonly abismoPintado: AbismoPintadoLembrado
  /** Onde o mato da beira foi tirado à mão: some, ou volta, quando ela vê o lugar. */
  readonly semMato: Parte<CasaDoPincel<CasaSemMato>>
  /** Só as listas em que ela lembra outra coisa; `null` = nenhuma. */
  readonly listas: Terreno | null
}

/** Onde uma peça fica: a área de um contorno, ou o caminho e quanto ele tem de cada lado. */
interface Lugar {
  readonly pontos: readonly RegionPoint[]
  readonly area?: true
  readonly folga?: number
}

export interface OlharNoTerreno {
  /** O terreno do piso, sem o que a zona oculta tapa: tirada longe dela, o que havia ali é novo. */
  readonly terreno: Terreno
  /** O gás que vale: sem o que o ralo suga, e com a sala secreta fechada como chão aberto (`gasParaJogador.ts`). */
  readonly gasQueVale: GasDaCena | undefined
  /** O barranco com o material escrito, pelo chão pintado que ela conhece (`lib/materialDoBarranco.ts`). */
  readonly barrancoNoChao: (texturas: Terreno['texturas']) => Terreno['barranco']
  readonly lembrado: TerrenoLembrado | undefined
  readonly grid: number
  readonly piso: number
  readonly conhece: Conhecido
  readonly aVista: (p: RegionPoint) => boolean
  /** As caixas, em px, de tudo o que ela vê agora. */
  readonly olhares: readonly Box[]
  /** O contorno da sala ou do desenho que o balde enche; `undefined` = não existe mais nem para ela. */
  readonly formaDoBalde: (tipo: 'regiao' | 'desenho', id: string) => readonly RegionPoint[] | undefined
}

const VAZIA: never[] = []
const NADA: ReadonlyMap<string, never> = new Map<string, never>()

/** Para ela, a peça secreta não está lá. */
const some = (item: object): boolean => 'secret' in item && item.secret === true
const mesmaPeca = (a: object | null, b: object | null): boolean => a === b || (a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b))

/** Algum ponto do lugar está à vista? A área é olhada de meia em meia casa; o caminho, no meio e nas beiras. */
function estaAVista({ pontos, area, folga = 0 }: Lugar, { grid, aVista, olhares }: OlharNoTerreno): boolean {
  const caixa = boxOf(pontos)
  if (caixa === null) return false
  const passo = grid / 2
  for (const olho of olhares) {
    const [x0, y0] = [Math.max(caixa.minX - folga, olho.minX), Math.max(caixa.minY - folga, olho.minY)]
    const [x1, y1] = [Math.min(caixa.maxX + folga, olho.maxX), Math.min(caixa.maxY + folga, olho.maxY)]
    if (x0 > x1 || y0 > y1) continue
    if (area === true) {
      for (let y = y0; y <= y1; y += passo) {
        for (let x = x0; x <= x1; x += passo) if (pointInPolygonInclusive({ x, y }, pontos) && aVista({ x, y })) return true
      }
      continue
    }
    const naCaixa = (x: number, y: number): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1 && aVista({ x, y })
    for (let i = 0; i < pontos.length; i += 1) {
      const [a, b] = [pontos[i], pontos[Math.min(i + 1, pontos.length - 1)]]
      const quantos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
      for (let k = 0; k < quantos; k += 1) {
        const [x, y] = [a.x + ((b.x - a.x) * k) / quantos, a.y + ((b.y - a.y) * k) / quantos]
        if (naCaixa(x, y) || (folga > 0 && (naCaixa(x - folga, y) || naCaixa(x + folga, y) || naCaixa(x, y - folga) || naCaixa(x, y + folga)))) return true
      }
    }
  }
  return false
}

/** Longe de tudo o que ela conhece não há o que lembrar: nada dali chega a ela. */
function podeConhecer({ pontos, folga = 0 }: Lugar, conhece: Conhecido): boolean {
  const caixa = boxOf(pontos)
  return caixa !== null && talvezConhecido(conhece, { minX: caixa.minX - folga, minY: caixa.minY - folga, maxX: caixa.maxX + folga, maxY: caixa.maxY + folga })
}

/** A lista de agora com a versão dela no lugar do que mudou longe. A que ela lembra fica na vez em que ela a viu: a mancha levada passa por cima de outras no mapa. */
function comAVersaoDela<T extends { id: string }>(agora: T[], ultima: readonly T[], dela: ReadonlyMap<string, T | null>): T[] {
  if (dela.size === 0) return agora
  const porId = new Map(agora.map((item) => [item.id, item]))
  const ordem = ordemComOsApagados([...porId.keys()].filter((id) => !dela.has(id)), [...new Set([...ultima.map((item) => item.id), ...dela.keys()])], (id) => dela.has(id))
  return ordem.flatMap((id): T[] => {
    const item = dela.has(id) ? dela.get(id) : porId.get(id)
    return item === undefined || item === null ? [] : [item]
  })
}

const formaDe = ({ pontos, area, folga = 0 }: Lugar): FormaDaPeca | null => (area === true ? formaDaArea(pontos) : formaDoCaminho(pontos, 2 * folga))

/** Só o lugar da peça mudou: a mudança está à vista? Sem forma para comparar, basta ver a velha ou a nova. */
function mudouNoLugar(era: Lugar, eh: Lugar, olhar: OlharNoTerreno): boolean {
  const [antes, agora] = [formaDe(era), formaDe(eh)]
  return antes === null || agora === null ? estaAVista(era, olhar) || estaAVista(eh, olhar) : mudouAVista(antes, agora, olhar)
}

/** A peça comprida: a cara dela, sem o lugar, e a de agora no lugar da velha (`null` = não serve). */
interface Comprida<T> {
  readonly cara: (item: T) => object
  readonly noLugarDe: (eh: T, era: T) => T | null
}
function dePontos<T extends { pontos: unknown }>(): Comprida<T> {
  return { cara: ({ pontos: _onde, ...cara }) => cara, noLugarDe: (eh, { pontos }) => ({ ...eh, pontos }) }
}
const DA_PINTURA: Comprida<PinceladaDeTextura> = {
  cara: (t) => {
    if (!('pontos' in t)) return 'alvo' in t && t.alvo.tipo === 'area' ? { ...t, alvo: null } : t
    const { pontos: _onde, ...cara } = t
    return cara
  },
  noLugarDe: (eh, era) => {
    if ('pontos' in eh) return 'pontos' in era ? { ...eh, pontos: era.pontos } : null
    return 'alvo' in eh && 'alvo' in era && eh.alvo.tipo === 'area' && era.alvo.tipo === 'area' ? { ...eh, alvo: era.alvo } : null
  },
}

/** `comprida`: a peça em que só conta a mudança de lugar que ela vê, e a cara nova chega no lugar em que ela a viu. */
function parte<T extends { id: string }>(olhar: OlharNoTerreno, agora: T[] = VAZIA, lembrada: Parte<T> | undefined, ondeFica: (item: T) => Lugar | undefined, comprida?: NoInfer<Comprida<T>>): Parte<T> {
  /** A peça à vista em que só o lugar mudou longe dela: como ela a tem. `null` = vale a de agora. */
  const noLugarDela = (era: T, eh: T): T | null => {
    const velha = comprida === undefined ? null : mesmaPeca(comprida.cara(era), comprida.cara(eh)) ? era : comprida.noLugarDe(eh, era)
    if (velha === null || mesmaPeca(velha, eh)) return null
    const [antes, agora] = [ondeFica(velha), ondeFica(eh)]
    return antes === undefined || agora === undefined || mudouNoLugar(antes, agora, olhar) ? null : velha
  }
  // Sem lembrança (a tela da mesa, a mesa retomada), vale o de agora.
  if (lembrada === undefined) return { ultima: agora, dela: NADA, lista: agora }
  if (lembrada.ultima === agora && lembrada.dela.size === 0) return lembrada
  const [antes, hoje] = [new Map(lembrada.ultima.map((item) => [item.id, item])), new Map(agora.map((item) => [item.id, item]))]
  const dela = new Map<string, T | null>()
  const talvezMudaram = lembrada.ultima === agora ? lembrada.dela.keys() : new Set([...lembrada.dela.keys(), ...antes.keys(), ...hoje.keys()])
  for (const id of talvezMudaram) {
    const eh = hoje.get(id) ?? null
    if (eh !== null && some(eh)) continue
    const viu = lembrada.dela.get(id) ?? (lembrada.dela.has(id) ? null : (antes.get(id) ?? null))
    const era = viu !== null && some(viu) ? null : viu
    if (mesmaPeca(era, eh)) continue
    const lugares = [era, eh].flatMap((item) => (item === null ? [] : (ondeFica(item) ?? [])))
    if (!lugares.some((lugar) => podeConhecer(lugar, olhar.conhece))) continue
    const aVista = lugares.some((lugar) => estaAVista(lugar, olhar))
    const versao = aVista ? (era === null || eh === null ? null : noLugarDela(era, eh)) : era
    if (versao !== null || !aVista) dela.set(id, versao)
  }
  const igual = lembrada.ultima === agora && dela.size === lembrada.dela.size && [...dela].every(([id, item]) => lembrada.dela.get(id) === item)
  return igual ? lembrada : { ultima: agora, dela, lista: comAVersaoDela(agora, lembrada.lista, dela) }
}

/** A lista de casas do pincel com o lugar de cada uma: a mesma lista, enquanto a do mapa é a mesma. */
function emCasas<Q extends { readonly x: number; readonly y: number; readonly piso?: number }>(): (lista: Q[] | undefined) => CasaDoPincel<Q>[] | undefined {
  const prontas = new WeakMap<Q[], CasaDoPincel<Q>[]>()
  return (lista) => {
    if (lista === undefined) return undefined
    const casas = prontas.get(lista) ?? lista.map((casa) => ({ id: `${casa.x},${casa.y},${casa.piso ?? 0}`, casa }))
    prontas.set(lista, casas)
    return casas
  }
}
const casasAltas = emCasas<QuadradoAlto>()
const casasCavadas = emCasas<QuadradoDoAbismo>()
const casasSemMato = emCasas<CasaSemMato>()

const ondeFicaACasa = (medida: Medida | undefined) => ({ casa: { x, y } }: CasaDoPincel<{ readonly x: number; readonly y: number }>): Lugar | undefined =>
  medida === undefined ? undefined : { pontos: [{ x: medida.origem.x + (x + 0.5) * medida.quadrado, y: medida.origem.y + (y + 0.5) * medida.quadrado }], folga: medida.quadrado / 2 }

/** O que ela lembra do pincel, se ele ainda tem o quadrado de antes. `undefined` = vale o de agora. */
const naMesmaMedida = <L extends { readonly medida: Medida | undefined }>(lembrado: L | undefined, hoje: Medida | undefined): L | undefined => {
  const antes = lembrado?.medida
  return hoje === undefined || antes === undefined || (antes.quadrado === hoje.quadrado && antes.origem.x === hoje.origem.x && antes.origem.y === hoje.origem.y) ? lembrado : undefined
}

function barrancoDela(olhar: OlharNoTerreno, barranco: Terreno['barranco']): BarrancoLembrado {
  const antes = naMesmaMedida(olhar.lembrado?.barranco, barranco)
  const medida = antes?.medida ?? barranco
  const riscos = parte(olhar, barranco?.riscos, antes?.riscos, ({ pontos }) => ({ pontos }), dePontos())
  const rampas = parte(olhar, barranco?.rampas, antes?.rampas, (r) => ({ pontos: [r] }))
  const quadrados = parte(olhar, casasAltas(barranco?.quadrados), antes?.quadrados, ondeFicaACasa(medida))
  return antes !== undefined && medida === antes.medida && riscos === antes.riscos && rampas === antes.rampas && quadrados === antes.quadrados ? antes : { medida, riscos, rampas, quadrados }
}

function abismoPintadoDela(olhar: OlharNoTerreno): AbismoPintadoLembrado {
  const { abismoPintado } = olhar.terreno
  const antes = naMesmaMedida(olhar.lembrado?.abismoPintado, abismoPintado)
  const medida = antes?.medida ?? abismoPintado
  const quadrados = parte(olhar, casasCavadas(abismoPintado?.quadrados), antes?.quadrados, ondeFicaACasa(medida))
  return antes !== undefined && medida === antes.medida && quadrados === antes.quadrados ? antes : { medida, quadrados }
}

/** O gás numa grade com a mesma casa e outra medida: cada casa segue no lugar dela (o mapa cresceu ou encolheu). */
function naGrade(gas: GasDaCena, colunas: number, linhas: number): GasDaCena {
  const refeitos = (velhos: Uint8Array): Uint8Array => {
    const bits = new Uint8Array(bytesDe(colunas * linhas))
    for (let l = 0; l < Math.min(linhas, gas.linhas); l += 1) for (let c = 0; c < Math.min(colunas, gas.colunas); c += 1) porBit(bits, l * colunas + c, temBit(velhos, l * gas.colunas + c))
    return bits
  }
  return { ...gas, colunas, linhas, gases: gas.gases.map((g) => ({ ...g, casas: g.casas.map((c) => ({ ...c, bits: gravarBits(refeitos(lerBits(c.bits, gas.colunas * gas.linhas))) })) })) }
}

/** A nuvem que some sozinha não fica na lembrança; o gás oculto e o desligado também não. */
const semLembranca = (g: GasPintado | undefined): boolean => g !== undefined && (g.secret === true || g.desligado === true || g.nuvem !== undefined)

/** O gás casa por casa: onde ela vê, o de agora; onde só conhece, o que ela viu. */
function gasDela({ terreno: { gas: cru }, gasQueVale: agora, lembrado, piso, conhece, aVista, olhares }: OlharNoTerreno): GasLembrado {
  const viaAntes = lembrado?.gas
  const deAgora: GasLembrado = { cru, ultimo: agora, dela: agora }
  if (viaAntes === undefined) return deAgora
  if (viaAntes.ultimo === agora && viaAntes.dela === agora) return viaAntes.cru === cru ? viaAntes : deAgora
  const grade = agora ?? viaAntes.dela
  // Com outra casa, as de antes não se comparam.
  if (grade === undefined || (viaAntes.dela !== undefined && viaAntes.dela.casa !== grade.casa)) return deAgora
  const { casa, colunas, linhas } = grade
  const outraMedida = viaAntes.dela !== undefined && (viaAntes.dela.colunas !== colunas || viaAntes.dela.linhas !== linhas)
  const antes: GasLembrado = outraMedida && viaAntes.dela !== undefined ? { ...viaAntes, dela: naGrade(viaAntes.dela, colunas, linhas) } : viaAntes
  const mudou = antes.ultimo !== agora
  const bitsDe = (g: GasPintado | undefined): Uint8Array => {
    const casas = g === undefined ? undefined : casasDoPiso(g, piso)
    return casas === undefined ? new Uint8Array(bytesDe(colunas * linhas)) : lerBits(casas.bits, colunas * linhas)
  }
  const centro = (i: number): RegionPoint => ({ x: ((i % colunas) + 0.5) * casa, y: (Math.floor(i / colunas) + 0.5) * casa })
  const perto = olhares.map((olho) => ({ c0: Math.max(0, Math.floor(olho.minX / casa)), c1: Math.min(colunas - 1, Math.floor(olho.maxX / casa)), l0: Math.max(0, Math.floor(olho.minY / casa)), l1: Math.min(linhas - 1, Math.floor(olho.maxY / casa)) }))
  const algumaAVista = (bits: Uint8Array): boolean =>
    perto.some(({ c0, c1, l0, l1 }) => {
      for (let l = l0; l <= l1; l += 1) for (let c = c0; c <= c1; c += 1) if (temBit(bits, l * colunas + c) && aVista(centro(l * colunas + c))) return true
      return false
    })
  const [viu, hoje] = [new Map(antes.dela?.gases.map((g) => [g.id, g])), new Map(agora?.gases.map((g) => [g.id, g]))]
  const gases = ordemComOsApagados([...hoje.keys()], [...viu.keys()], () => true).flatMap((id): GasPintado[] => {
    const [era, eh] = [viu.get(id), hoje.get(id)]
    if (era === eh || semLembranca(eh) || (era !== undefined && semLembranca(era))) return eh === undefined ? [] : [eh]
    const [antesDele, deHoje] = [bitsDe(era), bitsDe(eh)]
    const bits = antesDele.slice()
    for (const { c0, c1, l0, l1 } of perto) {
      for (let l = l0; l <= l1; l += 1) {
        for (let c = c0; c <= c1; c += 1) {
          const i = l * colunas + c
          if (temBit(bits, i) !== temBit(deHoje, i) && aVista(centro(i))) porBit(bits, i, temBit(deHoje, i))
        }
      }
    }
    // Só quando o mestre mexe: a casa longe de tudo o que ela conhece já fica como está agora.
    for (let k = 0; mudou && k < bits.length; k += 1) {
      if (bits[k] === deHoje[k]) continue
      for (let i = k * 8; i < k * 8 + 8; i += 1) if (temBit(bits, i) !== temBit(deHoje, i) && !conhece(centro(i))) porBit(bits, i, temBit(deHoje, i))
    }
    // A cor e a força são de todas as casas: enquanto alguma ainda é a de antes, elas também são. A trocada longe dela só chega quando ela vê uma casa dele.
    const trocouLonge = era !== undefined && eh !== undefined && (era.cor !== eh.cor || era.forca !== eh.forca) && !algumaAVista(bits)
    if (eh !== undefined && !trocouLonge && bits.every((b, k) => b === deHoje[k])) return [eh]
    if (era !== undefined && bits.every((b, k) => b === antesDele[k])) return [era]
    if (bits.every((b) => b === 0)) return []
    const cara = era ?? eh
    return cara === undefined ? [] : [{ ...cara, casas: [{ ...(piso === 0 ? {} : { piso }), bits: gravarBits(bits) }] }]
  })
  const mesmos = (gas: GasDaCena | undefined): boolean => (gas?.gases.length ?? 0) === gases.length && gases.every((g, i) => g === gas?.gases[i])
  const dela = mesmos(agora) ? agora : mesmos(antes.dela) ? antes.dela : { casa, colunas, linhas, gases }
  return !mudou && dela === antes.dela && antes.cru === cru ? antes : { cru, ultimo: agora, dela }
}

/** O terreno que ela lembra depois deste olhar. O mesmo objeto, quando nada mudou. */
export function terrenoComoElaViu(olhar: OlharNoTerreno): TerrenoLembrado {
  const { terreno, lembrado, grid, formaDoBalde } = olhar
  const area = (pontos: readonly RegionPoint[] | undefined): Lugar | undefined => (pontos === undefined ? undefined : { pontos, area: true })
  const caminho = ({ pontos, raio }: { pontos: readonly RegionPoint[]; raio: number }): Lugar => ({ pontos, folga: raio })
  const ondeATextura = (t: PinceladaDeTextura): Lugar | undefined => {
    if (t.tipo === 'pincel' || t.tipo === 'borracha') return caminho(t)
    if (t.tipo === 'sala') return area(formaDoBalde('regiao', t.regiao))
    return area(t.alvo.tipo === 'area' ? t.alvo.pontos : formaDoBalde(t.alvo.tipo, t.alvo.id))
  }
  const texturas = parte(olhar, terreno.texturas, lembrado?.texturas, ondeATextura, DA_PINTURA)
  const neblinaPintada = parte(olhar, terreno.neblinaPintada, lembrado?.neblinaPintada, caminho, dePontos())
  const ambientePintado = parte(olhar, terreno.ambientePintado, lembrado?.ambientePintado, caminho, dePontos())
  const penhascos = parte(olhar, terreno.penhascos, lembrado?.penhascos, caminho, dePontos())
  const carimbos = parte(olhar, terreno.carimbos, lembrado?.carimbos, (c) => ({ pontos: [c], folga: c.tamanho / 2 }))
  const pocas = parte(olhar, terreno.pocas, lembrado?.pocas, (p) => ({ pontos: [p], folga: p.raio * grid }))
  const abismos = parte(olhar, terreno.abismos, lembrado?.abismos, ({ pontos }) => area(pontos), dePontos())
  const trilhos = parte(olhar, terreno.trilhos, lembrado?.trilhos, ({ pontos, bitola, anel }) => ({ pontos: anel === true ? [...pontos, ...pontos.slice(0, 1)] : pontos, folga: (bitola * grid) / 2 }), dePontos())
  const gas = gasDela(olhar)
  const conhecidas = terreno.barranco === undefined ? VAZIA : texturas.lista.filter((t) => {
    const lugar = ondeATextura(t)
    return lugar !== undefined && podeConhecer(lugar, olhar.conhece)
  })
  const antes = lembrado?.chaoDoBarranco
  const chaoDoBarranco = antes !== undefined && antes.length === conhecidas.length && antes.every((t, i) => t === conhecidas[i]) ? antes : conhecidas
  const barranco = barrancoDela(olhar, olhar.barrancoNoChao(chaoDoBarranco))
  const abismoPintado = abismoPintadoDela(olhar)
  const semMato = parte(olhar, casasSemMato(terreno.semMato), lembrado?.semMato, ondeFicaACasa({ quadrado: grid * LADO_DO_TIRADO, origem: { x: 0, y: 0 } }))
  const novo = { texturas, neblinaPintada, ambientePintado, penhascos, carimbos, pocas, abismos, trilhos, gas, barranco, chaoDoBarranco, abismoPintado, semMato }
  if (
    lembrado !== undefined && texturas === lembrado.texturas && neblinaPintada === lembrado.neblinaPintada && ambientePintado === lembrado.ambientePintado &&
    penhascos === lembrado.penhascos && carimbos === lembrado.carimbos && pocas === lembrado.pocas && abismos === lembrado.abismos && trilhos === lembrado.trilhos && gas === lembrado.gas &&
    barranco === lembrado.barranco && chaoDoBarranco === antes && abismoPintado === lembrado.abismoPintado && semMato === lembrado.semMato
  ) return lembrado
  return { ...novo, listas: listasDe(novo) }
}

const barrancoComoElaViu = ({ medida, riscos, rampas, quadrados }: BarrancoLembrado): Pick<Terreno, 'barranco'> =>
  medida === undefined || riscos.dela.size + rampas.dela.size + quadrados.dela.size === 0
    ? {}
    : { barranco: { quadrado: medida.quadrado, origem: medida.origem, riscos: riscos.lista, quadrados: quadrados.lista.map(({ casa }) => casa), rampas: rampas.lista } }

function listasDe({ texturas, neblinaPintada, ambientePintado, penhascos, carimbos, pocas, abismos, trilhos, gas, barranco, abismoPintado, semMato }: Omit<TerrenoLembrado, 'listas'>): Terreno | null {
  const listas: Terreno = {
    ...(texturas.dela.size === 0 ? {} : { texturas: texturas.lista }),
    ...(neblinaPintada.dela.size === 0 ? {} : { neblinaPintada: neblinaPintada.lista }),
    ...(ambientePintado.dela.size === 0 ? {} : { ambientePintado: ambientePintado.lista }),
    ...(penhascos.dela.size === 0 ? {} : { penhascos: penhascos.lista }),
    ...(carimbos.dela.size === 0 ? {} : { carimbos: carimbos.lista }),
    ...(pocas.dela.size === 0 ? {} : { pocas: pocas.lista }),
    ...(abismos.dela.size === 0 ? {} : { abismos: abismos.lista }),
    ...(trilhos.dela.size === 0 ? {} : { trilhos: trilhos.lista }),
    ...(gas.dela === gas.cru ? {} : { gas: gas.dela }),
    ...barrancoComoElaViu(barranco),
    ...(semMato.dela.size === 0 ? {} : { semMato: semMato.lista.map(({ casa }) => casa) }),
    ...(abismoPintado.medida === undefined || abismoPintado.quadrados.dela.size === 0
      ? {}
      : { abismoPintado: { quadrado: abismoPintado.medida.quadrado, origem: abismoPintado.medida.origem, quadrados: abismoPintado.quadrados.lista.map(({ casa }) => casa) } }),
  }
  return Object.keys(listas).length === 0 ? null : listas
}

const comLembranca = new WeakMap<Terreno, { readonly map: MapData; readonly dela: MapData }>()
/** O mapa com o terreno dela, só para o que vai na mensagem: a visão e o passo seguem com o de agora. `cortar`: a zona de hoje. */
export function mapaComOTerrenoDela(map: MapData, { listas }: TerrenoLembrado, cortar: (terreno: Terreno) => Terreno = (terreno) => terreno): MapData {
  if (listas === null) return map
  const pronto = comLembranca.get(listas)
  if (pronto?.map === map) return pronto.dela
  const dela: MapData = { ...map, ...cortar(listas) }
  comLembranca.set(listas, { map, dela })
  return dela
}

/** A lembrança de duas jogadoras numa só: onde qualquer uma guardava a peça de antes, ela fica até ser vista. */
export function terrenosSomados(antiga: TerrenoLembrado | undefined, nova: TerrenoLembrado | undefined): TerrenoLembrado | undefined {
  if (antiga === undefined || nova === undefined || nova.listas === null) return antiga ?? nova
  const juntas = <T extends { id: string }>(a: Parte<T>, b: Parte<T>): Parte<T> => {
    if (b.dela.size === 0) return a
    const dela = somadas(a.dela, b.dela)
    return { ultima: a.ultima, dela, lista: comAVersaoDela([...a.ultima], a.lista, dela) }
  }
  const novo = {
    texturas: juntas(antiga.texturas, nova.texturas),
    neblinaPintada: juntas(antiga.neblinaPintada, nova.neblinaPintada),
    ambientePintado: juntas(antiga.ambientePintado, nova.ambientePintado),
    penhascos: juntas(antiga.penhascos, nova.penhascos),
    carimbos: juntas(antiga.carimbos, nova.carimbos),
    pocas: juntas(antiga.pocas, nova.pocas),
    abismos: juntas(antiga.abismos, nova.abismos),
    trilhos: juntas(antiga.trilhos, nova.trilhos),
    gas: antiga.gas.dela === antiga.gas.ultimo ? nova.gas : antiga.gas,
    barranco: {
      medida: antiga.barranco.medida ?? nova.barranco.medida,
      riscos: juntas(antiga.barranco.riscos, nova.barranco.riscos),
      rampas: juntas(antiga.barranco.rampas, nova.barranco.rampas),
      quadrados: juntas(antiga.barranco.quadrados, nova.barranco.quadrados),
    },
    chaoDoBarranco: antiga.chaoDoBarranco,
    abismoPintado: { medida: antiga.abismoPintado.medida ?? nova.abismoPintado.medida, quadrados: juntas(antiga.abismoPintado.quadrados, nova.abismoPintado.quadrados) },
    semMato: juntas(antiga.semMato, nova.semMato),
  }
  return { ...novo, listas: listasDe(novo) }
}
