/** AS ESCOLHAS DO IMPÉRIO: a leitura tolerante do arquivo e da receita, e o tamanho da capital comum. Pura. */
import { isRecord } from '../../../lib/fio/validar'
import type { AquedutoDoMapa, ClasseDoBairro, EnfeitesDoImperio, EscolhasDoImperio, EstiloDoImperio, MonumentoDoMapa, PortaDoMonumento, TipoDoMonumento } from '../../../types/mapa/imperio'
import { entre, type Ponto } from '../contas'
import { AVENIDAS, CLASSES, ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO, MAIOR_TAMANHO, MAIS_MONUMENTOS, MENOR_TAMANHO, QUAIS_MONUMENTOS, ehCorDaBandeira } from './estilos'
import { MONUMENTOS } from './monumentos'

const deZeroAUm = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, 0, 1) : padrao)
const inteiro = (v: unknown, menor: number, maior: number, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(entre(v, menor, maior)) : padrao)
const doIdDe = <T>(lista: readonly { readonly id: T }[], v: unknown, padrao: T): T => lista.find((o) => o.id === v)?.id ?? padrao

const lerQuais = (v: unknown): string => {
  if (typeof v !== 'string') return FABRICA_DO_IMPERIO.quais
  const pedidos = new Set(v.split('+'))
  return QUAIS_MONUMENTOS.filter((tipo) => pedidos.has(tipo)).join('+')
}

/** O que veio do arquivo, dentro dos limites; o que não se entende vira o de fábrica. */
export function lerImperio(valor: unknown): EscolhasDoImperio {
  const e: Record<string, unknown> = isRecord(valor) ? valor : {}
  const F = FABRICA_DO_IMPERIO
  return {
    estilo: doIdDe(ESTILOS_DO_IMPERIO, e.estilo, F.estilo),
    muralhas: e.muralhas === 0 ? 0 : e.muralhas === 1 ? 1 : e.muralhas === 2 ? 2 : 3,
    avenida: doIdDe(AVENIDAS, e.avenida, F.avenida),
    monumentos: typeof e.monumentos === 'number' ? inteiro(e.monumentos, 1, MAIS_MONUMENTOS, 1) : null,
    quais: lerQuais(e.quais),
    tamanho: inteiro(e.tamanho, MENOR_TAMANHO, MAIOR_TAMANHO, F.tamanho),
    aqueduto: e.aqueduto !== false, canal: e.canal !== false,
    mata: deZeroAUm(e.mata, F.mata), riqueza: deZeroAUm(e.riqueza, F.riqueza), bandeiras: deZeroAUm(e.bandeiras, F.bandeiras),
    bandeira: ehCorDaBandeira(e.bandeira) ? e.bandeira : F.bandeira,
  }
}

export const enfeitesDoImperio = ({ mata, riqueza, bandeiras, bandeira }: EnfeitesDoImperio): EnfeitesDoImperio => ({ mata, riqueza, bandeiras, bandeira })
export const lerClasse = (v: unknown): ClasseDoBairro | undefined => CLASSES.find((c) => c.id === v)?.id

const ehTipo = (v: unknown): v is TipoDoMonumento => typeof v === 'string' && Object.hasOwn(MONUMENTOS, v)
const numeros = (...v: readonly unknown[]): v is number[] => v.every((n) => typeof n === 'number' && Number.isFinite(n))
const TETO_DO_NOME = 80
/** Na capital cabem 41; o resto do arquivo é lixo. */
const TETO_DE_MONUMENTOS = 200
const TETO_DE_PONTOS = 400
const MAIOR_LADO = 220

function lerPorta(v: unknown): PortaDoMonumento[] {
  if (!Array.isArray(v)) return []
  const [parede, x, y]: unknown[] = v
  return typeof parede === 'string' && typeof x === 'number' && typeof y === 'number' && numeros(x, y) ? [[parede, x, y]] : []
}

export function lerMonumentos(valor: unknown): MonumentoDoMapa[] {
  const lista: readonly unknown[] = Array.isArray(valor) ? valor.slice(0, TETO_DE_MONUMENTOS) : []
  return lista.flatMap((v): MonumentoDoMapa[] => {
    if (!isRecord(v)) return []
    const { id, tipo, x, y, giro, w, d, nome, portas } = v
    if (!ehTipo(tipo) || typeof id !== 'number' || typeof x !== 'number' || typeof y !== 'number' || typeof giro !== 'number' || typeof w !== 'number' || typeof d !== 'number') return []
    if (!numeros(id, x, y, giro, w, d) || !Number.isInteger(id) || w < 1 || d < 1 || w > MAIOR_LADO || d > MAIOR_LADO) return []
    const lidas = Array.isArray(portas) ? portas.flatMap(lerPorta) : []
    return [{
      id, tipo, x, y, giro, w, d, ...(typeof nome === 'string' && nome.trim() !== '' ? { nome: nome.slice(0, TETO_DO_NOME) } : {}),
      ...(v.nomeEscondido === true ? { nomeEscondido: true } : {}), ...(lidas.length === 0 ? {} : { portas: lidas }),
    }]
  })
}

export function lerAquedutos(valor: unknown): AquedutoDoMapa[] {
  const lista: readonly unknown[] = Array.isArray(valor) ? valor.slice(0, TETO_DE_MONUMENTOS) : []
  return lista.flatMap((v): AquedutoDoMapa[] => {
    if (!isRecord(v) || typeof v.id !== 'number' || !Number.isInteger(v.id) || typeof v.largura !== 'number' || !numeros(v.largura) || !Array.isArray(v.p)) return []
    const pontos: readonly unknown[] = v.p.slice(0, TETO_DE_PONTOS)
    const p = pontos.flatMap((q): Ponto[] => {
      if (!Array.isArray(q)) return []
      const [x, y]: unknown[] = q
      return typeof x === 'number' && typeof y === 'number' && numeros(x, y) ? [[x, y]] : []
    })
    return p.length < 2 ? [] : [{ id: v.id, p, largura: entre(v.largura, 1, 10) }]
  })
}

/** Quantas casas a capital comum costuma ter com o tamanho em 70, 100 e 150%, medido em 4 sementes por estilo. */
const CASAS_DA_COMUM: Readonly<Record<EstiloDoImperio, readonly [em70: number, em100: number, em150: number]>> = { classico: [710, 1290, 2370], oriental: [800, 1120, 2230], deserto: [1250, 1410, 2860] }
/** A estimativa nunca é um número redondo: por ela se sabe que o pedido é o da comum, e não o da cidade cheia. */
const QUEBRADA = 7
export function casasDaCapitalComum({ estilo, tamanho }: Pick<EscolhasDoImperio, 'estilo' | 'tamanho'>): number {
  const [em70, em100, em150] = CASAS_DA_COMUM[estilo]
  const casas = tamanho < 100 ? em100 + ((em70 - em100) * (100 - tamanho)) / 30 : em100 + ((em150 - em100) * (tamanho - 100)) / 50
  return Math.round(casas / 10) * 10 + QUEBRADA
}
