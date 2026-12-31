/**
 * AS ESCOLHAS DA CAVERNA PRONTA: os seis tipos, o que o cartão deixa mudar, os valores de fábrica, que são os do protótipo aprovado, e a
 * leitura tolerante do arquivo. Pura.
 */
import { isRecord } from '../../../lib/fio/validar'
import type { CavernaPronta, EscolhasDaPronta, Quanto, TipoDaPronta } from '../../../types/mapa/caverna'

export const CAVERNAS_PRONTAS: readonly { readonly id: TipoDaPronta; readonly nome: string; readonly dica: string }[] = [
  { id: 'mina', nome: 'Mina abandonada', dica: 'Galerias retas com escora e trilho, e um bolsão de ouro' },
  { id: 'lago', nome: 'Gruta com lago', dica: 'Um lago no meio, um rio e a luz que cai do teto' },
  { id: 'abismo', nome: 'Abismo com pontes', dica: 'Uma fenda atravessa o salão, com pontes por cima' },
  { id: 'toca', nome: 'Toca', dica: 'Câmaras redondas em alturas diferentes, com túneis baixos' },
  { id: 'cristal', nome: 'Veio de cristal', dica: 'Salões compridos acesos pelos cristais' },
  { id: 'forja', nome: 'Forja no vulcão', dica: 'Um salão com lava, a forja no meio e um altar no alto' },
]

/** Largura e altura, em quadrados do mapa. O número é a largura; a proporção é sempre a mesma. */
export const TAMANHOS_DA_PRONTA: readonly { readonly valor: number; readonly nome: string }[] = [
  { valor: 80, nome: 'Pequena' }, { valor: 120, nome: 'Média' }, { valor: 160, nome: 'Grande' }, { valor: 200, nome: 'Enorme' },
]
export const ladosDaPronta = (tamanho: number): { readonly w: number; readonly h: number } => ({ w: tamanho, h: tamanho * 0.75 })

export const TETO_DA_SEMENTE = 1_000_000

export const ESCOLHAS_DE_FABRICA: EscolhasDaPronta = { tamanho: 160, saloes: 1, agua: 1, luz: 1, abismo: 1, niveis: 1, pontes: 1, teias: 0, ossadas: 0, pecas: 1 }

const quanto = (v: unknown, padrao: Quanto): Quanto => (v === 0 || v === 1 || v === 2 ? v : padrao)

/** O que veio do arquivo; o que não se entende vira o de fábrica. */
export function escolhasDaPronta(valor: unknown): EscolhasDaPronta {
  const e: Record<string, unknown> = isRecord(valor) ? valor : {}
  const f = ESCOLHAS_DE_FABRICA
  return {
    tamanho: TAMANHOS_DA_PRONTA.find((t) => t.valor === e.tamanho)?.valor ?? f.tamanho,
    saloes: quanto(e.saloes, f.saloes), agua: quanto(e.agua, f.agua), luz: quanto(e.luz, f.luz), abismo: quanto(e.abismo, f.abismo), niveis: quanto(e.niveis, f.niveis),
    pontes: quanto(e.pontes, f.pontes), teias: quanto(e.teias, f.teias), ossadas: quanto(e.ossadas, f.ossadas), pecas: quanto(e.pecas, f.pecas),
  }
}

const TETO_DE_PECAS = 5000
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, TETO_DE_PECAS).filter((id): id is string => typeof id === 'string') : [])

/** De que botão a caverna do arquivo nasceu; torto, ela passa a ser uma caverna cavada à mão. */
export function prontaDoArquivo(valor: unknown): CavernaPronta | null {
  if (!isRecord(valor)) return null
  const tipo = CAVERNAS_PRONTAS.find((c) => c.id === valor.tipo)?.id
  const { semente } = valor
  if (tipo === undefined || typeof semente !== 'number' || !Number.isInteger(semente) || semente < 0 || semente >= TETO_DA_SEMENTE) return null
  return { tipo, semente, escolhas: escolhasDaPronta(valor.escolhas), pecas: textos(valor.pecas), aguas: textos(valor.aguas), marca: typeof valor.marca === 'number' ? valor.marca : 0 }
}
