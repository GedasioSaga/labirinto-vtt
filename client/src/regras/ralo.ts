/**
 * O RALO QUE SUGA O GÁS (21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md`; pedido do dono: "eu quero que esse
 * objeto ele sugue o gás ao ser ativado, ele tambem pode ser ativado por alavanca e valvolas"). Pura.
 *
 * O ralo LIGADO esconde o gás pintado em volta dele sem apagar o dado: o gás que vale é DERIVADO (`gasSugado`), as
 * casas pintadas menos as do alcance de cada ralo que está sugando. Desligar devolve o gás igual, sem guardar nada.
 * O mestre (a pergunta e o desenho do editor) e o recorte da jogadora leem a mesma conta. Quem chama está no
 * `CLAUDE.md` desta pasta.
 */
import { pointInPolygonInclusive, roomsAt } from '../lib/roomNesting'
import type { MapData, Prop, Region } from '../types/map'
import type { CasasDoGas, GasDaCena, GasPintado } from '../types/mapa/gas'
import type { RaloDoObjeto } from '../types/mapa/objetos'
import { limitarNaFaixa, type Faixa } from './faixa'
import { gravarBits, lerBits, temBit } from './gas'

/** O alcance do ralo, em casas da grade do gás. */
export const RALO_ALCANCE: Faixa = { minimo: 1, maximo: 20, padrao: 5 }
/** A rampa do desenho do puxão, em segundos: fixa, igual no mestre e na jogadora (a regra é na hora). */
export const DURACAO_DO_PUXAO_S = 2.5
/** O `gas` do ralo que suga todos os gases no alcance. */
export const GAS_TODOS = 'todos'
/** Os objetos que podem sugar (a ficha só mostra a seção a eles). Um bueiro entra aqui depois. */
export const OBJETOS_QUE_SUGAM: readonly NonNullable<Prop['mobilia']>[] = ['raloDeMasmorra']
/** O teto de um id de gás lido do disco. */
const ID_DO_GAS_MAX = 200

/** O ralo como nasce: ligado, parado, alcance 5, todos os gases, para na parede. */
export function raloPadrao(): RaloDoObjeto {
  return { ligado: true, alcance: RALO_ALCANCE.padrao, gas: GAS_TODOS, paraNaParede: true }
}

/** A peça é um objeto que suga (o ralo de masmorra)? */
export function ehRalo(prop: Pick<Prop, 'mobilia'>): boolean {
  return prop.mobilia !== undefined && OBJETOS_QUE_SUGAM.includes(prop.mobilia)
}

type RaloQueSuga = Prop & { ralo: RaloDoObjeto }

/** O ralo está sugando agora: é ralo, "Suga gás" ligado e `sugando`. */
export function raloSugando(prop: Prop): prop is RaloQueSuga {
  return ehRalo(prop) && prop.ralo?.ligado === true && prop.ralo.sugando === true
}

/** A leitura tolerante do `Prop.ralo` do arquivo: torto sai, os números voltam à faixa, o resto fica. */
export function lerRaloDoArquivo(prop: Prop): Prop {
  const bruto: unknown = prop.ralo
  if (bruto === undefined) return prop
  const { ralo: _fora, ...sem } = prop
  if (typeof bruto !== 'object' || bruto === null) return sem
  const lido: { ligado?: unknown; sugando?: unknown; alcance?: unknown; gas?: unknown; paraNaParede?: unknown } = bruto
  const ralo: RaloDoObjeto = {
    ligado: lido.ligado !== false,
    alcance: typeof lido.alcance === 'number' ? limitarNaFaixa(lido.alcance, RALO_ALCANCE) : RALO_ALCANCE.padrao,
    gas: typeof lido.gas === 'string' && lido.gas !== '' && lido.gas.length <= ID_DO_GAS_MAX ? lido.gas : GAS_TODOS,
    paraNaParede: lido.paraNaParede !== false,
  }
  if (lido.sugando === true) ralo.sugando = true
  return { ...sem, ralo }
}

/** O mapa com o ralo da peça `id` trocado (`undefined` tira o campo). Sem a peça ou sem mudança, o mesmo mapa. */
export function comRaloNaPeca(map: MapData, id: string, ralo: RaloDoObjeto | undefined): MapData {
  const atual = map.props.find((p) => p.id === id)
  if (atual === undefined || JSON.stringify(atual.ralo ?? null) === JSON.stringify(ralo ?? null)) return map
  return {
    ...map,
    props: map.props.map((p) => {
      if (p.id !== id) return p
      if (ralo === undefined) {
        const { ralo: _fora, ...sem } = p
        return sem
      }
      return { ...p, ralo }
    }),
  }
}

/**
 * O ralo da peça sugando (`sim`) ou parado. A peça sem o campo nasce com `raloPadrao()`. Peça que sumiu, que não é
 * ralo, ou que já está assim: o MESMO mapa (parar o que nunca sugou não cria o campo).
 */
export function comRaloSugando(map: MapData, propId: string, sim: boolean): MapData {
  const prop = map.props.find((p) => p.id === propId)
  if (prop === undefined || !ehRalo(prop)) return map
  const atual = prop.ralo ?? raloPadrao()
  if ((atual.sugando === true) === sim) return map
  const { sugando: _fora, ...parado } = atual
  return comRaloNaPeca(map, propId, sim ? { ...parado, sugando: true } : parado)
}

/* ------------------------------------------------------------ o gás que vale */

interface Lembrado {
  regioes: readonly Region[] | undefined
  gas: GasDaCena | undefined
}

/**
 * A conta já feita, pela referência do gás e pela ASSINATURA dos ralos que sugam (não pela lista de objetos: arrastar
 * outra peça não refaz a conta nem o desenho). O redesenho, a pergunta e o recorte de cada jogadora perguntam muito.
 */
const memoria = new WeakMap<GasDaCena, Map<string, Lembrado>>()
/** Quantas assinaturas por gás ficam lembradas (o ralo arrastado gera uma por quadro). */
const LEMBRADOS_POR_GAS = 8

function assinaturaDosRalos(ralos: readonly RaloQueSuga[]): string {
  return ralos.map((r) => `${r.id}|${r.x}|${r.y}|${r.piso ?? 0}|${r.ralo.alcance}|${r.ralo.gas}|${r.ralo.paraNaParede}`).join(';')
}

/**
 * O GÁS QUE VALE: o gás pintado menos as casas que os ralos sugando escondem. Para cada ralo, no piso dele, saem as
 * casas cujo centro fica a até `alcance` casas (em linha reta) do centro do ralo e, com "Para na parede", só as da
 * sala mais de dentro onde o ralo está (`roomsAt`; ralo fora de sala, só o alcance). `gas` = um id suga só aquele.
 * Gás que fica sem casa sai da lista; sem gás nenhum, `undefined`. Sem ralo sugando: O MESMO objeto `gas`.
 *
 * `regioes`: as do mapa INTEIRO (todas os pisos; o recorte da jogadora passa as do mestre, nunca as cortadas).
 */
export function gasSugado(gas: GasDaCena | undefined, props: readonly Prop[], regioes?: readonly Region[]): GasDaCena | undefined {
  if (gas === undefined) return undefined
  const ralos = props.filter(raloSugando)
  if (ralos.length === 0) return gas
  const assinatura = assinaturaDosRalos(ralos)
  const lembrados = memoria.get(gas) ?? new Map<string, Lembrado>()
  const visto = lembrados.get(assinatura)
  if (visto !== undefined && visto.regioes === regioes) return visto.gas
  const resultado = semAsCasasSugadas(gas, ralos, regioes ?? [])
  if (lembrados.size >= LEMBRADOS_POR_GAS) lembrados.clear()
  lembrados.set(assinatura, { regioes, gas: resultado })
  memoria.set(gas, lembrados)
  return resultado
}

function semAsCasasSugadas(gas: GasDaCena, ralos: readonly RaloQueSuga[], regioes: readonly Region[]): GasDaCena | undefined {
  let mudou = false
  const gases = gas.gases.flatMap((g): GasPintado[] => {
    const deste = ralos.filter((r) => r.ralo.gas === GAS_TODOS || r.ralo.gas === g.id)
    const casas = deste.length === 0 ? g.casas : g.casas.flatMap((c) => casasQueFicam(gas, c, deste, regioes))
    if (casas === g.casas) return [g]
    mudou = true
    return casas.length === 0 ? [] : [{ ...g, casas }]
  })
  if (!mudou) return gas
  return gases.length === 0 ? undefined : { ...gas, gases }
}

/** As casas de um andar de um gás sem as que os ralos desse andar sugam: `[c]` se nada saiu, `[]` se saiu tudo. */
function casasQueFicam(gas: GasDaCena, c: CasasDoGas, ralos: readonly RaloQueSuga[], regioes: readonly Region[]): CasasDoGas[] {
  const piso = c.piso ?? 0
  const doPiso = ralos.filter((r) => (r.piso ?? 0) === piso)
  if (doPiso.length === 0) return [c]
  const salasDoPiso = regioes.filter((r) => (r.piso ?? 0) === piso)
  const lidos = lerBits(c.bits, gas.colunas * gas.linhas)
  let copia: Uint8Array | null = null
  for (const ralo of doPiso) {
    for (const i of casasDoAlcance(gas, ralo, salasDoPiso)) {
      if (!temBit(copia ?? lidos, i)) continue
      // A primeira casa que sai copia a grade: `lidos` é do cache do `lerBits` e não pode mudar.
      copia ??= new Uint8Array(lidos)
      copia[i >> 3] = (copia[i >> 3] ?? 0) & ~(1 << (i & 7))
    }
  }
  if (copia === null) return [c]
  return copia.every((b) => b === 0) ? [] : [{ ...c, bits: gravarBits(copia) }]
}

/** Os índices das casas da grade do gás que o ralo alcança (o centro a até `alcance` casas, dentro da sala dele). */
function casasDoAlcance(gas: GasDaCena, ralo: RaloQueSuga, salasDoPiso: readonly Region[]): number[] {
  const lado = gas.casa
  if (lado <= 0) return []
  const alcance = limitarNaFaixa(ralo.ralo.alcance, RALO_ALCANCE)
  const cx = ralo.x / lado
  const cy = ralo.y / lado
  // A sala mais de dentro onde o ralo está; a casa conta se o centro está nela e fora das Salas de dentro dela.
  const sala = ralo.ralo.paraNaParede ? roomsAt(salasDoPiso, { x: ralo.x, y: ralo.y })[0] : undefined
  const deDentro = sala === undefined ? [] : salasDeDentro(sala, salasDoPiso)
  const naSala = (centro: { x: number; y: number }): boolean =>
    sala === undefined || (pointInPolygonInclusive(centro, sala.points) && !deDentro.some((r) => pointInPolygonInclusive(centro, r.points)))
  const indices: number[] = []
  const x0 = Math.max(0, Math.floor(cx - alcance - 0.5))
  const x1 = Math.min(gas.colunas - 1, Math.ceil(cx + alcance))
  const y0 = Math.max(0, Math.floor(cy - alcance - 0.5))
  const y1 = Math.min(gas.linhas - 1, Math.ceil(cy + alcance))
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > alcance) continue
      if (!naSala({ x: (x + 0.5) * lado, y: (y + 0.5) * lado })) continue
      indices.push(y * gas.colunas + x)
    }
  }
  return indices
}

/** As Salas DENTRO da sala do ralo (todos os pontos dentro dela): a parede delas também segura o gás. */
function salasDeDentro(sala: Region, salasDoPiso: readonly Region[]): Region[] {
  return salasDoPiso.filter((r) => r.id !== sala.id && r.room !== undefined && r.points.length >= 3 && r.points.every((p) => pointInPolygonInclusive(p, sala.points)))
}
