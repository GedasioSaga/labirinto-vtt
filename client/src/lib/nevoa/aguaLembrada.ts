/**
 * A ÁGUA COMO ELA A VIU (P58; toda água desde 30/12/2026): o mestre põe, muda, pinta de outra cor ou apaga um lago, um rio, a lava ou
 * uma ilha do mar, e quem está longe continua com a água de antes até passar lá de novo, como já acontece com a parede e a casa.
 *
 * Casa por casa, porque uma água é grande: quem volta por um lado dela vê a nova ali e segue lembrando a velha no resto. Enquanto o
 * mestre não mexe, isto não custa nada: a lembrança guarda só quais eram as águas. A sala que inunda fica de fora, porque ela muda
 * sozinha e a jogadora a acompanha; a que virou secreta some na hora.
 */
import type { Agua, Prop, RegionPoint } from '../../types/map'
import { numeroDaCelula, PROVAS_DA_CELULA, QUINAS_DA_CELULA } from '../agua/celulasDoRecorte'
import { comOCorte } from '../agua/comporta'
import { larguraDoRio } from '../agua/dados'
import { curvaGuardada, distanciaAoTraco } from '../agua/forma'
import { type Conhecido, talvezConhecido } from '../conhecidoPorCaixa'
import type { Box } from './caixas'
import { ordemComOsApagados } from './memoriaDaPlanta'
import { type FormaDaPeca, formaDaArea, formaDoCaminho, mudouAVista } from './mudouAVista'

export interface AguaMudada {
  /** A água que ela viu antes de o mestre mexer; `null` = não havia. Vale em toda casa fora de `vistas`. */
  readonly antes: Agua | null
  /** As casas que ela viu depois de uma mudança, e o que viu em cada uma. */
  readonly vistas: ReadonlyMap<number, Agua | null>
  /** Onde a água mudou, em casas. */
  readonly onde: readonly Box[]
  /** Uma casa que ela conhece e ainda não viu como está: enquanto houver uma, a lembrança vale. */
  readonly falta: readonly [col: number, lin: number]
}

export interface AguasLembradas {
  /** As águas do último recorte, sem as que a zona oculta tapa: outra no recorte seguinte, e algo mudou. */
  readonly ultimas: readonly Agua[]
  /** A ordem em que elas vão, com as apagadas que ela lembra no lugar em que estavam. */
  readonly ordem: readonly string[]
  readonly mudadas: ReadonlyMap<string, AguaMudada>
}

/** O que o recorte da água precisa: que água vale em cada casa, e como tirar dela o que a zona de hoje esconde. */
export interface AguasVelhas extends Pick<AguasLembradas, 'ordem' | 'mudadas'> {
  readonly cortar: (agua: Agua) => Agua | null
}

export const NENHUMA_AGUA: AguasLembradas = { ultimas: [], ordem: [], mudadas: new Map() }
const SEM_VISTAS: ReadonlyMap<number, Agua | null> = new Map()
const iguala = (agua: Agua): Agua => agua
/** Quem vê só uma quina da casa também a vê: as mesmas provas do recorte. */
const PROVAS = [...PROVAS_DA_CELULA, ...QUINAS_DA_CELULA]
/** Para saber se ela conhece um pedaço da casa, por menor que seja, a conta é mais fina. */
const PROVAS_POR_LADO = 5
/** De quantas em quantas casas a procura pergunta primeiro pelo bloco inteiro. */
const BLOCO = 16

/** Para ela, a secreta não está lá. */
const vistaPorEla = (agua: Agua | undefined): Agua | null => (agua === undefined || agua.secret === true ? null : agua)

function mesmoValor(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b))
}

/** O nome e o dano são do mestre e não vão para ela: só eles mudaram, e a água é a mesma. */
const SO_DO_MESTRE: ReadonlySet<string> = new Set(['nome', 'dano'])
function camposQueMudaram(a: Agua, b: Agua): string[] {
  const deB = new Map<string, unknown>(Object.entries(b))
  const campos = new Map<string, unknown>(Object.entries(a))
  return [...new Set([...campos.keys(), ...deB.keys()])].filter((campo) => !SO_DO_MESTRE.has(campo) && !mesmoValor(campos.get(campo), deB.get(campo)))
}

const mesmaAgua = (a: Agua | null, b: Agua | null): boolean => a === b || (a !== null && b !== null && camposQueMudaram(a, b).length === 0)

/** Os anéis de terra e de areia que só um dos dois mares tem. */
function aneisQueMudaram(antes: Agua, agora: Agua): (readonly number[])[] {
  const de = ({ ilhas = [], bancos = [] }: Agua): (readonly number[])[] => [...ilhas, ...bancos]
  const soNo = (um: Agua, outro: Agua): (readonly number[])[] => {
    const [iguais, textos] = [new Set(de(outro)), new Set(de(outro).map((anel) => anel.join()))]
    return de(um).filter((anel) => !iguais.has(anel) && !textos.has(anel.join()))
  }
  return [...soNo(antes, agora), ...soNo(agora, antes)]
}

/** A caixa destes números (x, y, x, y…), em casas, com uma de folga e mais a metade da largura do rio. */
function emCasas(xy: readonly number[], grid: number, folga = 0): Box[] {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i + 1 < xy.length; i += 2) [minX, minY, maxX, maxY] = [Math.min(minX, xy[i]), Math.min(minY, xy[i + 1]), Math.max(maxX, xy[i]), Math.max(maxY, xy[i + 1])]
  const casa = (n: number): number => Math.floor(n / grid)
  return minX <= maxX ? [{ minX: casa(minX - folga) - 1, minY: casa(minY - folga) - 1, maxX: casa(maxX + folga) + 1, maxY: casa(maxY + folga) + 1 }] : []
}

/** Só a terra do mar mudou: os anéis dela. Outra coisa: a água inteira, a de antes e a de agora. */
function ondeMudou(antes: Agua | null, agora: Agua | null, grid: number): Box[] {
  const soTerra = antes !== null && agora !== null && antes.ilhas !== undefined && agora.ilhas !== undefined && camposQueMudaram(antes, agora).every((campo) => campo === 'ilhas' || campo === 'bancos')
  if (soTerra) return aneisQueMudaram(antes, agora).flatMap((anel) => emCasas(anel, grid))
  return [antes, agora].flatMap((agua) =>
    agua === null ? [] : [...emCasas(curvaGuardada(agua, grid), grid, agua.tipo === 'rio' ? (larguraDoRio(agua) * grid) / 2 : 0), ...(agua.bancos ?? []).flatMap((anel) => emCasas(anel, grid))],
  )
}

const curvasEmPontos = new WeakMap<readonly number[], readonly RegionPoint[]>()
/** Onde a água está; a mesma lista de pontos, enquanto a curva é a mesma. */
function formaDaAgua(agua: Agua, grid: number): FormaDaPeca | null {
  const xy = curvaGuardada(agua, grid)
  let pontos = curvasEmPontos.get(xy)
  if (pontos === undefined) {
    pontos = Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[i * 2], y: xy[i * 2 + 1] }))
    curvasEmPontos.set(xy, pontos)
  }
  return agua.tipo === 'rio' ? formaDoCaminho(pontos, larguraDoRio(agua) * grid) : formaDaArea(pontos)
}

/** Só o lugar da água mudou, e longe do que ela vê: aqui ela segue a de antes, com a margem inteira. */
function mudouLongeDela(olhar: OlharNaAgua, antes: Agua | null, agora: Agua | null): boolean {
  if (antes === null || agora === null || camposQueMudaram(antes, agora).some((campo) => campo !== 'pontos')) return false
  const [era, eh] = [formaDaAgua(antes, olhar.grid), formaDaAgua(agora, olhar.grid)]
  return era !== null && eh !== null && !mudouAVista(era, eh, olhar)
}

export interface OlharNaAgua {
  /** As águas do piso, já sem as da zona oculta. */
  readonly aguas: readonly Agua[] | undefined
  /** Os objetos do mapa do mestre: a comporta que ele fecha seca o rio, e isso também é a água mudar. */
  readonly props: readonly Prop[]
  readonly lembrado: AguasLembradas | undefined
  readonly grid: number
  readonly conhece: Conhecido
  readonly aVista: (p: RegionPoint) => boolean
  /** As caixas, em px, de tudo o que ela vê agora: fora delas nem se pergunta. */
  readonly olhares: readonly Box[]
  readonly cortar: ((agua: Agua) => Agua | null) | undefined
}

/** As casas mudadas que ela está vendo agora entram em `vistas`. */
function comAsVistasAgora({ grid, aVista, olhares }: OlharNaAgua, { vistas, onde }: Pick<AguaMudada, 'vistas' | 'onde'>, agora: Agua | null): ReadonlyMap<number, Agua | null> {
  let saida: Map<number, Agua | null> | null = null
  for (const lugar of onde) {
    for (const olho of olhares) {
      for (let lin = Math.max(lugar.minY, Math.floor(olho.minY / grid)); lin <= Math.min(lugar.maxY, Math.floor(olho.maxY / grid)); lin += 1) {
        for (let col = Math.max(lugar.minX, Math.floor(olho.minX / grid)); col <= Math.min(lugar.maxX, Math.floor(olho.maxX / grid)); col += 1) {
          const numero = numeroDaCelula(col, lin)
          if ((saida ?? vistas).get(numero) === agora || !PROVAS.some(([u, v]) => aVista({ x: (col + u) * grid, y: (lin + v) * grid }))) continue
          saida ??= new Map(vistas)
          saida.set(numero, agora)
        }
      }
    }
  }
  return saida ?? vistas
}

/** Uma casa mudada que ela conhece e ainda não viu como está; a de antes, enquanto servir. `undefined` = nenhuma. */
function oQueFalta({ grid, conhece }: OlharNaAgua, { vistas, onde }: Pick<AguaMudada, 'vistas' | 'onde'>, agora: Agua | null, de?: AguaMudada['falta']): AguaMudada['falta'] | undefined {
  const falta = (col: number, lin: number): boolean => {
    if (vistas.get(numeroDaCelula(col, lin)) === agora) return false
    for (let k = 0; k < PROVAS_POR_LADO ** 2; k += 1) {
      const [u, v] = [(k % PROVAS_POR_LADO) + 0.5, Math.floor(k / PROVAS_POR_LADO) + 0.5]
      if (conhece({ x: (col + u / PROVAS_POR_LADO) * grid, y: (lin + v / PROVAS_POR_LADO) * grid })) return true
    }
    return false
  }
  if (de !== undefined && falta(...de)) return de
  for (const { minX, minY, maxX, maxY } of onde) {
    for (let bl = minY; bl <= maxY; bl += BLOCO) {
      for (let bc = minX; bc <= maxX; bc += BLOCO) {
        const [ateC, ateL] = [Math.min(maxX, bc + BLOCO - 1), Math.min(maxY, bl + BLOCO - 1)]
        if (!talvezConhecido(conhece, { minX: bc * grid, minY: bl * grid, maxX: (ateC + 1) * grid, maxY: (ateL + 1) * grid })) continue
        for (let lin = bl; lin <= ateL; lin += 1) for (let col = bc; col <= ateC; col += 1) if (falta(col, lin)) return [col, lin]
      }
    }
  }
  return undefined
}

/** `vistas.get` de uma casa nunca vista também dá `undefined`, e nunca é igual à água de agora: por isso ela conta como faltando. */
function depoisDoOlhar(olhar: OlharNaAgua, antes: Agua | null, agora: Agua | null, estado: AguaMudada | undefined): AguaMudada | undefined {
  const mudou = !mesmaAgua(antes, agora)
  if (!mudou && estado === undefined) return undefined
  const daqui = estado ?? { antes, vistas: SEM_VISTAS, onde: [] }
  const onde = mudou ? [...daqui.onde, ...ondeMudou(antes, agora, olhar.grid)] : daqui.onde
  const vistas = daqui.vistas.size === 0 && mudouLongeDela(olhar, daqui.antes, agora) ? daqui.vistas : comAsVistasAgora(olhar, { vistas: daqui.vistas, onde }, agora)
  if (estado !== undefined && !mudou && vistas === estado.vistas) {
    const falta = oQueFalta(olhar, estado, agora, estado.falta)
    return falta === undefined || falta === estado.falta ? falta && estado : { ...estado, falta }
  }
  // O mestre desfez: é a mesma que ela lembra em toda parte.
  if (mesmaAgua(daqui.antes, agora) && [...vistas.values()].every((vista) => mesmaAgua(vista, agora))) return undefined
  const falta = oQueFalta(olhar, { vistas, onde }, agora, estado?.falta)
  return falta === undefined ? undefined : { antes: daqui.antes, vistas, onde, falta }
}

/** As águas que ela lembra depois deste olhar, e as casas em que o recorte usa a de antes. */
export function aguasComoElaViu(olhar: OlharNaAgua): { readonly plano: { readonly aguas: AguasLembradas }; readonly velhas?: AguasVelhas } {
  const { aguas: doMapa = [], props, grid, lembrado, cortar = iguala } = olhar
  const aguas = doMapa.some((a) => a.tipo === 'rio') ? doMapa.map((a) => comOCorte(a, props, grid)) : doMapa
  // Sem lembrança (a tela da mesa, a mesa retomada), vale a água de agora.
  if (lembrado === undefined) return { plano: { aguas: aguas.length === 0 ? NENHUMA_AGUA : { ultimas: aguas, ordem: aguas.map((a) => a.id), mudadas: new Map() } } }
  const antes = new Map(lembrado.ultimas.map((a) => [a.id, a]))
  // A mesma água em objeto novo continua sendo a de antes: é por ela que as casas vistas se comparam.
  const ultimas = aguas.map((a) => {
    const era = antes.get(a.id)
    return era !== undefined && era !== a && camposQueMudaram(era, a).length === 0 ? era : a
  })
  const agora = new Map(ultimas.map((a) => [a.id, a]))
  const mudadas = new Map<string, AguaMudada>()
  for (const id of new Set([...lembrado.ordem, ...agora.keys()])) {
    const [era, eh] = [antes.get(id), agora.get(id)]
    const sozinha = era?.enchente !== undefined || eh?.enchente !== undefined
    const estado = sozinha || eh?.secret === true ? undefined : depoisDoOlhar(olhar, vistaPorEla(era), vistaPorEla(eh), lembrado.mudadas.get(id))
    if (estado !== undefined) mudadas.set(id, estado)
  }
  const nadaMudou = ultimas.length === lembrado.ultimas.length && ultimas.every((a, i) => a === lembrado.ultimas[i]) && mudadas.size === lembrado.mudadas.size && [...mudadas].every(([id, estado]) => lembrado.mudadas.get(id) === estado)
  const plano = { aguas: nadaMudou ? lembrado : { ultimas, ordem: ordemComOsApagados(ultimas.map((a) => a.id), lembrado.ordem, (id) => mudadas.has(id)), mudadas } }
  return mudadas.size === 0 ? { plano } : { plano, velhas: { ordem: plano.aguas.ordem, mudadas: plano.aguas.mudadas, cortar } }
}

/** A lembrança de duas jogadoras numa só: onde qualquer uma guardava a água de antes, ela fica até ser vista. */
export function aguasSomadas(antiga: AguasLembradas | undefined, nova: AguasLembradas | undefined): AguasLembradas | undefined {
  if (antiga === undefined || nova === undefined) return antiga ?? nova
  if (nova.mudadas.size === 0) return antiga
  const mudadas = new Map([...nova.mudadas, ...antiga.mudadas])
  return { ultimas: antiga.ultimas, ordem: ordemComOsApagados(antiga.ordem, nova.ordem, (id) => mudadas.has(id)), mudadas }
}

/** A beira desenhada cabe aqui, em casas, contando a onda dela. */
const EM_CIMA_DA_BEIRA = 0.5
/** A beira é de uma água nova numa casa em que ela ainda não a viu? O mato em volta contaria até onde a água vai. */
export function beiraPorVer(aguas: readonly Agua[] | undefined, velhas: AguasVelhas | undefined, grid: number): ((beira: RegionPoint) => boolean) | undefined {
  const novas = (aguas ?? []).flatMap((agua) => {
    const estado = velhas?.mudadas.get(agua.id)
    if (estado === undefined || estado.antes !== null || estado.vistas.size === 0) return []
    const xy = curvaGuardada(agua, grid)
    return [{ xy: agua.tipo === 'rio' ? xy : [...xy, ...xy.slice(0, 2)], meia: agua.tipo === 'rio' ? (larguraDoRio(agua) * grid) / 2 : 0, vistas: estado.vistas }]
  })
  if (novas.length === 0) return undefined
  return ({ x, y }) => novas.some(({ xy, meia, vistas }) => !vistas.has(numeroDaCelula(Math.floor(x / grid), Math.floor(y / grid))) && distanciaAoTraco(xy, x, y) <= meia + EM_CIMA_DA_BEIRA * grid)
}

/** A última lista montada: a jogadora andando não muda a água que ela lembra, e a conta do mato é guardada pela lista. */
let ultimaLista: Agua[] = []
/** As águas inteiras como ela as lembra, para o que se conta em volta delas (o mato da beira). Sem mudança, a mesma lista. */
export function aguasEmVoltaDela(aguas: Agua[] | undefined, velhas: AguasVelhas | undefined): Agua[] | undefined {
  if (velhas === undefined) return aguas
  const agora = new Map(aguas?.map((a) => [a.id, a]))
  const lista = velhas.ordem.flatMap((id): Agua[] => {
    const [estado, eh] = [velhas.mudadas.get(id), agora.get(id)]
    if (estado === undefined || (estado.antes === null && estado.vistas.size > 0)) return eh === undefined ? [] : [eh]
    const era = estado.antes === null ? null : velhas.cortar(estado.antes)
    return era === null ? [] : [era]
  })
  if (lista.length === ultimaLista.length && lista.every((a, i) => a === ultimaLista[i])) return ultimaLista
  ultimaLista = lista
  return lista
}
