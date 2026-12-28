import type { MapData } from '../../../types/map'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { type Casa, casasDoPincel } from '../../gas'
import { casinhaDe, casinhasAoLado, type EspacoDoPiso } from '../../moradia/espacoDeParedes'
import { type MotivoDaRecusa, terrenoDaRua } from './casasDaRua'
import { casinhasDaCasa, espacoDoPonto } from './espacos'
import { casasNaGrade, chaveDaCasa, ehRua } from './mancha'

/*
 * O TRAÇO DO PINCEL DA RUA (Cidade viva, B5), do aperto ao soltar. Onde ele começa decide o que ele pinta: na rua aberta, só
 * rua; dentro de um lugar fechado por paredes, só aquele lugar. O pincel largo não passa parede: de cada carimbo só entram as
 * casas ligadas à do ponteiro, senão o pincel de 5 casas rente a uma casa pintava dentro dela. Puro.
 */

/** O carimbo cai a cada tanto do caminho do ponteiro, em casas (o do gás): traço rápido não deixa buraco. */
const PASSO_EM_CASAS = 0.5

export type ModoDoPincelDaRua = 'pintar' | 'apagar'

export interface TracoDaRua {
  readonly piso: number
  readonly modo: ModoDoPincelDaRua
  /** O lugar onde o traço começou: 0 = a rua aberta; n = o lugar fechado (`espacos.ts`). */
  readonly lugar: number
  /** As casas aceitas até aqui. */
  readonly casas: Map<string, Casa>
  /** Por que as casas recusadas não entraram, para o aviso do traço que não pintou nada. */
  readonly recusas: Set<MotivoDaRecusa>
  ultimo: { x: number; y: number }
}

/** Das casas do carimbo, as que se ligam à do ponteiro sem cruzar parede. */
function semCruzarParede(e: EspacoDoPiso, casas: readonly Casa[], ponto: { x: number; y: number }): Casa[] {
  const deQuem = new Map<number, Casa>()
  for (const casa of casas) for (const i of casinhasDaCasa(e, casa[0], casa[1])) if (i >= 0) deQuem.set(i, casa)
  const inicio = casinhaDe(e, ponto.x, ponto.y)
  if (!deQuem.has(inicio)) return []
  const vistas = new Set([inicio])
  const tocadas = new Set<Casa>()
  for (const i of vistas) {
    const casa = deQuem.get(i)
    if (casa !== undefined) tocadas.add(casa)
    for (const v of casinhasAoLado(e, i)) if (deQuem.has(v)) vistas.add(v)
  }
  return [...tocadas]
}

function carimbar(map: MapData, traco: TracoDaRua, ponto: { x: number; y: number }, tamanho: number, pintadas: ReadonlySet<string> | null): void {
  const terreno = terrenoDaRua(map, traco.piso)
  const doPincel = casasDoPincel(ponto, tamanho, map.grid)
  // O ponteiro fora do mapa não alcança casa nenhuma: sem isto, o traço que passou só por fora não dizia por quê.
  if (pintadas === null && (ponto.x < 0 || ponto.y < 0 || ponto.x >= map.width * map.grid || ponto.y >= map.height * map.grid)) traco.recusas.add('fora')
  for (const casa of semCruzarParede(terreno.espacos.espaco, doPincel, ponto)) {
    const chave = chaveDaCasa(casa[0], casa[1])
    if (traco.casas.has(chave)) continue
    if (pintadas !== null) {
      if (pintadas.has(chave)) traco.casas.set(chave, casa)
      continue
    }
    const recusa = terreno.recusa(casa[0], casa[1], traco.lugar)
    if (recusa === null) traco.casas.set(chave, casa)
    else traco.recusas.add(recusa)
  }
}

/** O traço que começa em `ponto` (já com o primeiro carimbo). */
export function comecarTraco(map: MapData, piso: number, ponto: { x: number; y: number }, modo: ModoDoPincelDaRua, tamanho: number): TracoDaRua {
  const traco: TracoDaRua = { piso, modo, lugar: espacoDoPonto(terrenoDaRua(map, piso).espacos, ponto.x, ponto.y), casas: new Map(), recusas: new Set(), ultimo: ponto }
  carimbar(map, traco, ponto, tamanho, modo === 'apagar' ? casasPintadasDoPiso(map, piso) : null)
  return traco
}

/** Leva o traço até `ponto`, carimbando o caminho inteiro. Muda o `traco`. */
export function continuarTraco(map: MapData, traco: TracoDaRua, ponto: { x: number; y: number }, tamanho: number): void {
  const { ultimo } = traco
  const passos = Math.max(1, Math.ceil(Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y) / (map.grid * PASSO_EM_CASAS)))
  const pintadas = traco.modo === 'apagar' ? casasPintadasDoPiso(map, traco.piso) : null
  for (let k = 1; k <= passos; k += 1) carimbar(map, traco, { x: ultimo.x + ((ponto.x - ultimo.x) * k) / passos, y: ultimo.y + ((ponto.y - ultimo.y) * k) / passos }, tamanho, pintadas)
  traco.ultimo = ponto
}

const pintadasDoPiso = new WeakMap<object, Map<string, ReadonlySet<string>>>()
const NENHUMA: ReadonlySet<string> = new Set()

/** As casas pintadas no piso, de qualquer zona, na grade de agora: é só delas que a borracha tira. */
function casasPintadasDoPiso(map: MapData, piso: number): ReadonlySet<string> {
  const { gente, grid } = map
  if (gente === undefined) return NENHUMA
  let porPiso = pintadasDoPiso.get(gente)
  if (porPiso === undefined) {
    porPiso = new Map()
    pintadasDoPiso.set(gente, porPiso)
  }
  const chave = `${piso}|${grid}`
  const antes = porPiso.get(chave)
  if (antes !== undefined) return antes
  const casas = new Set(gente.filter(ehRua).filter(({ mancha }) => pisoDe(mancha) === piso).flatMap(({ mancha }) => casasNaGrade(mancha, grid).map(([c, l]) => chaveDaCasa(c, l))))
  porPiso.set(chave, casas)
  return casas
}
