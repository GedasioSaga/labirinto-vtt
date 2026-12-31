/**
 * A OBRA DA RUA (P46): onde a rua da cidade não é chão comum, e sim ponte, píer, cais, quebra-mar ou travessia de barco. Os
 * nomes, quem é seco, quem o bote atravessa e a leitura do arquivo. Pura.
 */
import type { FeitioDaBeira, FeitioDaObra, ObraDaRua, TipoDaObra, TravessiaDaRua, TrechoDaObra } from '../../../types/mapa/cidadeDoMar'
import { isRecord } from '../../../lib/fio/validar'

export const FEITIOS: readonly FeitioDaObra[] = ['cais', 'pier', 'quebramar', 'costao', 'canal']
export const TRAVESSIAS: readonly TravessiaDaRua[] = ['madeira', 'pedra', 'casas', 'torres', 'balsa', 'barco', 'nada']
const TIPOS: readonly TipoDaObra[] = [...FEITIOS, ...TRAVESSIAS]
/** Teto de trechos de uma rua no arquivo: a rua mais comprida do maior mapa não cruza a água tantas vezes. */
const TETO_DE_TRECHOS = 400

/** A pedra que nasceu com a água, na margem: não é rua. */
export const ehBeira = (feitio: FeitioDaObra | undefined): feitio is FeitioDaBeira => feitio === 'costao' || feitio === 'canal'
/** A ficha anda em cima: a obra é chão por cima da água. */
export const ehChaoNaAgua = (tipo: TipoDaObra): boolean => tipo !== 'balsa' && tipo !== 'barco' && tipo !== 'nada' && tipo !== 'costao' && tipo !== 'canal'
/** Pedra até o fundo: aqui não há água nem para o bote. */
export const ehSeca = (tipo: TipoDaObra): boolean => tipo === 'cais' || tipo === 'quebramar'
/** O que existe no lugar. A balsa, o barco e o "nada" são só a ideia do mestre: nunca vão à jogadora. */
export const seVe = (tipo: TipoDaObra): boolean => tipo !== 'balsa' && tipo !== 'barco' && tipo !== 'nada'

/** A obra sem o que é só do mestre: a travessia escolhida, a de antes, e os trechos em que não há nada para ver. */
export const obraQueSeVe = ({ trechos, mar, lanternas }: ObraDaRua): ObraDaRua => ({ trechos: trechos.filter(([tipo]) => seVe(tipo)), ...(mar === undefined ? {} : { mar }), ...(lanternas === undefined ? {} : { lanternas }) })

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function lerTrecho(v: unknown): TrechoDaObra[] {
  if (!Array.isArray(v) || v.length !== 3) return []
  const [qual, de, ate]: unknown[] = v
  const tipo = TIPOS.find((t) => t === qual)
  return tipo !== undefined && numero(de) && numero(ate) && ate > de ? [[tipo, de, ate]] : []
}

/** A obra do arquivo ou do fio, só com o que serve; `undefined` = chão inteiro. */
export function lerObra(valor: unknown): ObraDaRua | undefined {
  if (!isRecord(valor)) return undefined
  const lidos: readonly unknown[] = Array.isArray(valor.trechos) ? valor.trechos : []
  const trechos = lidos.slice(0, TETO_DE_TRECHOS).flatMap(lerTrecho)
  const feitio = FEITIOS.find((f) => f === valor.feitio)
  const travessia = TRAVESSIAS.find((t) => t === valor.travessia)
  const deAntes = valor.deAntes === 'auto' ? 'auto' : TRAVESSIAS.find((t) => t === valor.deAntes)
  if (trechos.length === 0 && feitio === undefined && travessia === undefined) return undefined
  return { ...(feitio === undefined ? {} : { feitio }), ...(travessia === undefined ? {} : { travessia }), ...(deAntes === undefined ? {} : { deAntes }), trechos, ...(valor.mar === 1 || valor.mar === -1 ? { mar: valor.mar } : {}) }
}
