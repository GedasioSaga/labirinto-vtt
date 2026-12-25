import type { AjustesDaMistura } from '../grupo'
import { POR_DENTRO } from './porDentro'

/**
 * O QUE O MESTRE MUDA NA MISTURA (docs/design/alquimia/DESENHO.md): todo número e todo liga e desliga, numa lista só. A tela do
 * mestre se desenha daqui, e o arquivo guarda só o que ele mudou. Puro.
 */

export interface NumeroDaMistura {
  chave: string
  /** De quem é: o id da planta, ou `regra`. */
  de: string
  rotulo: string
  padrao: number
  min: number
  max: number
  /** A chave que o segura (`INTERRUPTORES_DA_MISTURA`): desligada, o número não faz nada. Ausente = vale sempre. */
  depende?: string
}

export interface InterruptorDaMistura {
  chave: string
  de: string
  rotulo: string
}

const VIDA_MAX = 5000
const TURNOS_MAX = 20
const CD_MAX = 40

export const NUMEROS_DA_MISTURA: readonly NumeroDaMistura[] = [
  ...POR_DENTRO.flatMap(({ id, clara, escura }): NumeroDaMistura[] => [
    ...(clara?.hp === undefined ? [] : [{ chave: `${id}.hp`, de: id, rotulo: 'Vida que cura', padrao: clara.hp, min: 0, max: VIDA_MAX, depende: `${id}.clara` }]),
    ...(clara?.sp === undefined ? [] : [{ chave: `${id}.sp`, de: id, rotulo: 'SP que devolve', padrao: clara.sp, min: 0, max: VIDA_MAX, depende: `${id}.clara` }]),
    ...(clara?.da === undefined ? [] : [{ chave: `${id}.turnos`, de: id, rotulo: `Turnos de ${clara.da.nome}`, padrao: clara.da.turnos, min: 1, max: TURNOS_MAX, depende: `${id}.clara` }]),
    ...(escura === null ? [] : [{ chave: `${id}.derruba`, de: id, rotulo: `Turnos de ${escura.nome}`, padrao: escura.turnos, min: 1, max: TURNOS_MAX, depende: `${id}.escura` }]),
    ...(escura === null ? [] : [{ chave: `${id}.cd`, de: id, rotulo: 'CD para escapar (0 = não escapa)', padrao: escura.cd ?? 0, min: 0, max: CD_MAX, depende: `${id}.escura` }]),
  ]),
  { chave: 'regra.semAgua', de: 'regra', rotulo: 'Sem água, vale (%)', padrao: 70, min: 10, max: 100 },
  { chave: 'regra.duas', de: 'regra', rotulo: 'Duas famílias, cada uma vale (%)', padrao: 70, min: 10, max: 100 },
  { chave: 'regra.familia', de: 'regra', rotulo: 'Mesma família, cada uma vale (%)', padrao: 90, min: 10, max: 150 },
  { chave: 'regra.tres', de: 'regra', rotulo: 'Três plantas, cada uma vale (%)', padrao: 60, min: 10, max: 100 },
  { chave: 'regra.resto', de: 'regra', rotulo: 'O que sobra das opostas vale (%)', padrao: 50, min: 10, max: 100, depende: 'regra.opostas' },
  { chave: 'regra.branca', de: 'regra', rotulo: 'Com a Flor Branca, vale (%)', padrao: 150, min: 100, max: 400 },
  { chave: 'regra.fecha', de: 'regra', rotulo: 'Flor Branca numa limpeza só: vida que cura', padrao: 40, min: 0, max: VIDA_MAX },
  { chave: 'regra.luz', de: 'regra', rotulo: 'Casas que a Luz Engarrafada ilumina', padrao: 6, min: 1, max: 20 },
  { chave: 'regra.gas', de: 'regra', rotulo: 'Casas que o gás pega em volta', padrao: 1, min: 1, max: 6 },
  { chave: 'regra.alcance', de: 'regra', rotulo: 'Casas até onde se joga', padrao: 4, min: 1, max: 20 },
  { chave: 'regra.nuvemForca', de: 'regra', rotulo: 'Força da nuvem do gás no mapa (%)', padrao: 100, min: 20, max: 100, depende: 'regra.nuvem' },
  { chave: 'regra.nuvemTempo', de: 'regra', rotulo: 'Segundos que a nuvem fica no mapa', padrao: 8, min: 2, max: 60, depende: 'regra.nuvem' },
]

export const INTERRUPTORES_DA_MISTURA: readonly InterruptorDaMistura[] = [
  ...POR_DENTRO.flatMap(({ id, clara, escura }): InterruptorDaMistura[] => [
    ...(clara === null ? [] : [{ chave: `${id}.clara`, de: id, rotulo: 'O que cuida' }]),
    ...(escura === null ? [] : [{ chave: `${id}.escura`, de: id, rotulo: 'O que derruba' }]),
    { chave: `${id}.mania`, de: id, rotulo: 'A mania' },
  ]),
  { chave: 'regra.gesto', de: 'regra', rotulo: 'Cada planta tem o gesto certo' },
  { chave: 'regra.opostas', de: 'regra', rotulo: 'Opostas se anulam' },
  { chave: 'regra.estranham', de: 'regra', rotulo: 'Famílias de frente deixam a mania' },
  { chave: 'regra.nuvem', de: 'regra', rotulo: 'A nuvem do gás aparece no mapa' },
]

const NUMERO: ReadonlyMap<string, NumeroDaMistura> = new Map(NUMEROS_DA_MISTURA.map((numero) => [numero.chave, numero]))
const CHAVES: ReadonlySet<string> = new Set(INTERRUPTORES_DA_MISTURA.map(({ chave }) => chave))

/** Dentro da faixa, sempre: o que veio do arquivo ainda não passou por ela. */
export function numeroDe(ajustes: AjustesDaMistura | undefined, chave: string): number {
  const regra = NUMERO.get(chave)
  return regra === undefined ? 0 : Math.min(regra.max, Math.max(regra.min, Math.round(ajustes?.numeros?.[chave] ?? regra.padrao)))
}
export const estaLigado = (ajustes: AjustesDaMistura | undefined, chave: string): boolean => ajustes?.desligados?.includes(chave) !== true

/** Só o que difere da fábrica, e dentro da faixa. Nada mudado = `undefined`, e o arquivo não ganha o campo. */
export function ajustesLidos(valor: unknown): AjustesDaMistura | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const { numeros, desligados } = valor as { numeros?: unknown; desligados?: unknown }
  const lidos: Record<string, number> = {}
  if (typeof numeros === 'object' && numeros !== null) {
    for (const [chave, bruto] of Object.entries(numeros)) {
      const regra = NUMERO.get(chave)
      if (regra === undefined || typeof bruto !== 'number' || !Number.isFinite(bruto)) continue
      const n = Math.min(regra.max, Math.max(regra.min, Math.round(bruto)))
      if (n !== regra.padrao) lidos[chave] = n
    }
  }
  const fora = Array.isArray(desligados) ? [...new Set(desligados.filter((chave): chave is string => typeof chave === 'string' && CHAVES.has(chave)))] : []
  if (Object.keys(lidos).length === 0 && fora.length === 0) return undefined
  return { ...(Object.keys(lidos).length === 0 ? {} : { numeros: lidos }), ...(fora.length === 0 ? {} : { desligados: fora }) }
}

/** Os ajustes com este número. Voltou ao da fábrica = sai da lista. */
export const comNumero = (ajustes: AjustesDaMistura | undefined, chave: string, valor: number): AjustesDaMistura | undefined => ajustesLidos({ ...ajustes, numeros: { ...ajustes?.numeros, [chave]: valor } })

export const comInterruptor = (ajustes: AjustesDaMistura | undefined, chave: string, ligado: boolean): AjustesDaMistura | undefined =>
  ajustesLidos({ ...ajustes, desligados: [...(ajustes?.desligados ?? []).filter((outra) => outra !== chave), ...(ligado ? [] : [chave])] })

/** Os ajustes sem os desta planta (ou os da regra): ela volta à fábrica. */
export function semAjustesDe(ajustes: AjustesDaMistura | undefined, de: string): AjustesDaMistura | undefined {
  const deOutra = (chave: string): boolean => !chave.startsWith(`${de}.`)
  return ajustesLidos({ numeros: Object.fromEntries(Object.entries(ajustes?.numeros ?? {}).filter(([chave]) => deOutra(chave))), desligados: ajustes?.desligados?.filter(deOutra) })
}

export const mudouAlgoDe = (ajustes: AjustesDaMistura | undefined, de: string): boolean => [...Object.keys(ajustes?.numeros ?? {}), ...(ajustes?.desligados ?? [])].some((chave) => chave.startsWith(`${de}.`))
