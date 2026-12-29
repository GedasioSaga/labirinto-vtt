/**
 * O TREM NO FIO (28/12/2026, `net/sessao/trensNaSessao.ts`), tudo aditivo: a página antiga ignora os tipos e segue sem o trem.
 *
 * Mestre -> jogadora: `trem.vista`, os vagões que ELA vê agora, a lista inteira a cada vez (vazia = nenhum mais), e `tunel` quando ela
 * mesma vai dentro do morro; `trem.abaixo`, a mesma forma, com os que ela vê passar no piso de baixo, sem som; `trem.apito`, com o
 * vagão que ela vê ou só a força, para quem o ouve sem ver; `trem.recusa`, por que não subiu ou não desceu.
 * `trem.aviso`, a quem está no trilho com o trem chegando: de que lado, a força do tremor e a do apito, e mais nada.
 * `trem.dentro`, a quem está na cena de dentro do metrô: se dá para sair agora, e mais nada; sem `pode`, ela não está mais lá.
 * Jogadora -> mestre: `trem.subir` e `trem.descer`, que no metrô com mapa de dentro são entrar e sair dele.
 *
 * O número de cada vagão é sorteado por conexão, a cada vez que ele aparece. Nada diz quantos vagões há fora da vista dela, nem que
 * trem é aquele. Números em 1/`PARTE_DA_CASA` de casa e giro em 1/`PARTES_DO_GIRO` de volta, para caber em 40 bytes por vagão.
 */
import { ehTextoAte } from '../lib/fio/validar'
import { avisarCampoIgnorado } from '../lib/fio/leitorTolerante'
import { MEDIDAS, PARTES_DO_CARRO } from '../regras/ferrovia/composicao'
import { LADOS } from '../regras/ferrovia/aviso'
import type { PortasAbertas } from '../regras/ferrovia/estacao'
import type { CargaDoMinerio, TipoDeVagao } from '../types/mapa/trens'

export const PARTE_DA_CASA = 64
export const PARTES_DO_GIRO = 16384
const VAGOES_NO_FIO = 24
const GENTE_NO_FIO = 200
const NUMERO_MAX = 99_999
const COORDENADA_MAX = PARTE_DA_CASA * 20_000
const ID_MAX = 100
const COR_MAX = 7

/** número, x, y, giro, de que parte, a que parte (`PARTES_DO_CARRO` = a frente), andando, e as portas do metrô (só abertas: `regras/ferrovia/estacao.ts`). */
export type VagaoNoFio = readonly [n: number, x: number, y: number, giro: number, de: number, ate: number, andando: 0 | 1, portas?: Exclude<PortasAbertas, 0>]
/** número, tipo, comprimento e largura em casas, forças (fumaça, balanço, som, apito, de 0 a 100), cor e carga (vazias = a de fábrica). */
export type CaraNoFio = readonly [n: number, tipo: TipoDeVagao, comprimento: number, largura: number, forcas: readonly [number, number, number, number], cor: string, carga: CargaDoMinerio | '']
/** ficha, número do vagão, e o lugar dela nele. */
export type PassageiroNoFio = readonly [tokenId: string, n: number, frente: number, lado: number]

export interface TremVistaHostMessage {
  /** Os do piso dela, ou os que ela vê do alto, no piso de baixo. */
  readonly type: 'trem.vista' | 'trem.abaixo'
  /** A hora do mestre, em ms: a página anda entre duas. */
  readonly t: number
  readonly v: readonly VagaoNoFio[]
  readonly novos?: readonly CaraNoFio[]
  readonly gente?: readonly PassageiroNoFio[]
  /** Só a quem está com todas as fichas dentro do túnel. */
  readonly tunel?: 1
}
export type TremApitoHostMessage = { readonly type: 'trem.apito'; readonly n: number } | { readonly type: 'trem.apito'; readonly forca: 1 | 2 | 3 }
const RECUSAS = ['andando', 'longe', 'cheio', 'paused', 'locked', 'sem_saida', 'tunel', 'batalha', 'portas', 'a_bordo'] as const
export type RecusaDoTrem = (typeof RECUSAS)[number]
export interface TremRecusaHostMessage {
  readonly type: 'trem.recusa'
  readonly reason: RecusaDoTrem
}
export interface TremAvisoHostMessage {
  readonly type: 'trem.aviso'
  /** 0 = de cima, no sentido do relógio (`regras/ferrovia/aviso.ts`). */
  readonly lado: number
  /** De 0 a 100. */
  readonly tremor: number
  readonly apito: number
}
/** Não diz a estação, a linha, a velocidade nem o nome de nada. */
export interface TremDentroHostMessage {
  readonly type: 'trem.dentro'
  readonly pode?: 0 | 1
}
export type TremHostMessage = TremVistaHostMessage | TremApitoHostMessage | TremAvisoHostMessage | TremRecusaHostMessage | TremDentroHostMessage

export type TremPlayerMessage = { type: 'trem.subir'; tokenId: string; n: number } | { type: 'trem.descer'; tokenId: string }

const inteiro = (valor: unknown, min: number, max: number): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
const numero = (valor: unknown): valor is number => inteiro(valor, 1, NUMERO_MAX)
const coordenada = (valor: unknown): valor is number => inteiro(valor, -COORDENADA_MAX, COORDENADA_MAX)
const forca = (valor: unknown): valor is number => inteiro(valor, 0, 100)
const ehTipo = (valor: unknown): valor is TipoDeVagao => typeof valor === 'string' && Object.hasOwn(MEDIDAS, valor)
const ehCarga = (valor: unknown): valor is CargaDoMinerio => valor === 'carvao' || valor === 'ferro' || valor === 'areia' || valor === 'vazio'
const casas = (valor: unknown): valor is number => typeof valor === 'number' && valor > 0 && valor <= 40

export function parseTremDoJogador(bruto: Record<string, unknown>): TremPlayerMessage | null {
  const { type, tokenId, n } = bruto
  if (!ehTextoAte(tokenId, 1, ID_MAX)) return null
  if (type === 'trem.descer') return { type, tokenId }
  return type === 'trem.subir' && numero(n) ? { type, tokenId, n } : null
}

function lerVagao(valor: unknown): VagaoNoFio | null {
  if (!Array.isArray(valor)) return null
  const [n, x, y, giro, de, ate, andando, portas]: readonly unknown[] = valor
  if (!numero(n) || !coordenada(x) || !coordenada(y) || !inteiro(giro, 0, PARTES_DO_GIRO - 1)) return null
  if (!inteiro(de, 0, PARTES_DO_CARRO) || !inteiro(ate, 0, PARTES_DO_CARRO) || de >= ate) return null
  const abertas = portas === 1 || portas === 2 || portas === 3 ? portas : null
  return abertas === null ? [n, x, y, giro, de, ate, andando === 1 ? 1 : 0] : [n, x, y, giro, de, ate, andando === 1 ? 1 : 0, abertas]
}

function lerCara(valor: unknown): CaraNoFio | null {
  if (!Array.isArray(valor)) return null
  const [n, tipo, comprimento, largura, forcas, cor, carga]: readonly unknown[] = valor
  if (!numero(n) || !ehTipo(tipo) || !casas(comprimento) || !casas(largura) || !Array.isArray(forcas)) return null
  const [fumaca, balanco, som, apito]: readonly unknown[] = forcas
  if (!forca(fumaca) || !forca(balanco) || !forca(som) || !forca(apito)) return null
  return [n, tipo, comprimento, largura, [fumaca, balanco, som, apito], ehTextoAte(cor, 1, COR_MAX) && /^#[0-9a-f]{6}$/i.test(cor) ? cor : '', ehCarga(carga) ? carga : '']
}

function lerPassageiro(valor: unknown): PassageiroNoFio | null {
  if (!Array.isArray(valor)) return null
  const [tokenId, n, frente, lado]: readonly unknown[] = valor
  return ehTextoAte(tokenId, 1, ID_MAX) && numero(n) && coordenada(frente) && coordenada(lado) ? [tokenId, n, frente, lado] : null
}

/** O item torto fica de fora; os outros valem. */
function lista<T>(campo: string, valor: unknown, teto: number, ler: (item: unknown) => T | null): T[] {
  if (valor === undefined) return []
  // Um a um: cada item é uma lista, e o `flatMap` a desmancharia.
  const itens: T[] = []
  if (Array.isArray(valor)) {
    for (const item of valor.slice(0, teto)) {
      const lido = ler(item)
      if (lido !== null) itens.push(lido)
    }
  }
  if (!Array.isArray(valor) || itens.length !== valor.length) avisarCampoIgnorado('jogador:trem.vista', campo)
  return itens
}

export function parseTremDoMestre({ type, t, v, novos, gente, tunel, n, forca: longe, lado, tremor, apito, reason, pode }: Record<string, unknown>): TremHostMessage | null {
  if (type === 'trem.vista' || type === 'trem.abaixo') {
    if (typeof t !== 'number' || !Number.isFinite(t) || !Array.isArray(v)) return null
    return { type, t, v: lista('v', v, VAGOES_NO_FIO, lerVagao), novos: lista('novos', novos, VAGOES_NO_FIO, lerCara), gente: lista('gente', gente, GENTE_NO_FIO, lerPassageiro), ...(tunel === 1 && type === 'trem.vista' ? { tunel } : {}) }
  }
  if (type === 'trem.apito') {
    if (numero(n)) return { type, n }
    return longe === 1 || longe === 2 || longe === 3 ? { type, forca: longe } : null
  }
  if (type === 'trem.aviso') return inteiro(lado, 0, LADOS - 1) && forca(tremor) && forca(apito) ? { type, lado, tremor, apito } : null
  if (type === 'trem.dentro') return pode === 0 || pode === 1 ? { type, pode } : { type }
  const recusa = RECUSAS.find((r) => r === reason)
  return type === 'trem.recusa' && recusa !== undefined ? { type, reason: recusa } : null
}
