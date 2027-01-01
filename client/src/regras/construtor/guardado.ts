/**
 * O CONSTRUTOR NO ARQUIVO DO MAPA (formato 82): `MapData.cidade.construtor = { dados, elo, marca }`. Só do mestre: `cidade` nunca sai dele.
 * `dados` são as tabelas da mesa, `elo` diz que registro é que peça do mapa, e `marca` é o resumo da cidade da última vez em que os dois
 * combinaram. Com a marca diferente, outra ferramenta mexeu: quem abre é `combinar.ts`. Puro.
 */
import { isRecord } from '../../lib/fio/validar'
import type { DadosDaCidade } from './dados'
import { dadosLidos, semPontaSolta } from './dadosDeFora'
import type { EloDaCidade } from './deHoje'

/** O `EloDaCidade` em listas, e a marca de cada peça como ela era: é por ela que se sabe o que outra ferramenta mudou. */
export interface EloGuardado {
  readonly pecas: readonly (readonly [registro: number, peca: string, marca: string])[]
  /** `anel` é -1 quando é a água inteira. */
  readonly aguas: readonly (readonly [registro: number, agua: string, anel: number, marca: string])[]
  readonly pracas: readonly (readonly [area: number, bairro: number])[]
  readonly bairros: readonly (readonly [id: number, marca: string])[]
  readonly muros: readonly (readonly [id: number, marca: string])[]
  readonly nascidos: readonly number[]
}

export interface ConstrutorNoMapa {
  readonly dados: DadosDaCidade
  readonly elo: EloGuardado
  readonly marca: string
}

const MAIOR_TEXTO = 120
const numero = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= -1
const texto = (v: unknown): v is string => typeof v === 'string' && v.length <= MAIOR_TEXTO
const linhas = (v: unknown): readonly (readonly unknown[])[] => (Array.isArray(v) ? v.filter((l): l is unknown[] => Array.isArray(l)) : [])

function lerElo(v: unknown): EloGuardado {
  const elo = isRecord(v) ? v : {}
  const comMarca = (lista: unknown): EloGuardado['muros'] => linhas(lista).flatMap(([id, marca]) => (numero(id) && texto(marca) ? [[id, marca] as const] : [])) // as const: o par como tupla
  return {
    pecas: linhas(elo.pecas).flatMap(([id, peca, marca]) => (numero(id) && texto(peca) && texto(marca) ? [[id, peca, marca] as const] : [])), // as const: a linha como tupla
    aguas: linhas(elo.aguas).flatMap(([id, agua, anel, marca]) => (numero(id) && texto(agua) && numero(anel) && texto(marca) ? [[id, agua, anel, marca] as const] : [])), // as const: a linha como tupla
    pracas: linhas(elo.pracas).flatMap(([area, bairro]) => (numero(area) && numero(bairro) ? [[area, bairro] as const] : [])), // as const: o par como tupla
    bairros: comMarca(elo.bairros), muros: comMarca(elo.muros), nascidos: Array.isArray(elo.nascidos) ? elo.nascidos.filter(numero) : [],
  }
}

/** `null` = não há Construtor ali que se possa abrir: a cidade do mapa continua inteira, e ele a lê de novo. */
export function lerConstrutor(v: unknown): ConstrutorNoMapa | null {
  if (!isRecord(v)) return null
  const lido = dadosLidos(v.dados)
  if (typeof lido === 'string') return null
  // Um registro saiu, ou aponta para o que não existe: sem a marca, a próxima abertura lê o mapa de novo.
  const inteiro = lido.estragada === null && semPontaSolta(lido.dados)
  return { dados: lido.dados, elo: lerElo(v.elo), marca: inteiro && texto(v.marca) ? v.marca : '' }
}

export const eloAberto = ({ pecas, aguas, pracas, nascidos }: EloGuardado, grade: number): EloDaCidade => ({
  grade, nascidos: new Set(nascidos), pecas: new Map(pecas.map(([id, peca]) => [id, peca])), pracas: new Map(pracas),
  aguas: new Map(aguas.map(([id, agua, anel]) => [id, { agua, ...(anel < 0 ? {} : { anel }) }])),
})

/** O Construtor tem o que o mapa não sabe guardar: sem bairro, casa nem muralha, a cidade dele ainda existe. */
export function temSoDele({ dados: { tabelas: t }, elo }: ConstrutorNoMapa): boolean {
  const pracas = new Set(elo.pracas.map(([area]) => area))
  return t.plantas.length > 0 || t.npcs.length > 0 || t.zonas.some((z) => z.p === undefined) || t.areas.some((a) => !pracas.has(a.id))
}
