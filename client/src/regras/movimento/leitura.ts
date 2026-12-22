/**
 * A LEITURA DO MOVIMENTO NOVO (22/12/2026, itens 22, 30 e 31; `types/mapa/movimento.ts`): o jeito de andar e a altura da
 * ficha, o custo do terreno e o que as condições mudam nas fichas da cena. Número finito fora da faixa vai para a beira;
 * o resto torto sai sozinho. Pura. Não importa `lib/movementRules.ts`: é ele que chama daqui.
 */
import { isRecord } from '../../lib/fio/validar'
import type { MapData, Region, Token } from '../../types/map'
import type { CustoDoTerreno, EfeitosNasFichas, JeitoEspecial, MovimentoDaFicha } from '../../types/mapa/movimento'
import { limitarComPasso, type Faixa } from '../faixa'

const MEIA_CASA = 0.5

/** De meia em meia casa, dentro da faixa; torto = `null`. */
export function noPassoDeMeia(valor: unknown, faixa: Faixa): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? limitarComPasso(valor, faixa, MEIA_CASA) : null
}

/** Casas de custo por casa andada, na cena. */
export const FAIXA_DO_CUSTO: Faixa = { minimo: 1, maximo: 5, padrao: 2 }
/** O terreno difícil de uma área: custo 1 é a área comum, então começa em 1,5. */
export const FAIXA_DO_CUSTO_DA_AREA: Faixa = { minimo: 1.5, maximo: 5, padrao: 2 }
/** Casas acima do chão. */
export const FAIXA_DA_ALTURA: Faixa = { minimo: 0.5, maximo: 20, padrao: 1 }
/** O custo de quem não tem número gravado. */
export const CUSTO_PADRAO: Readonly<Required<CustoDoTerreno>> = { agua: 2, foraDaAgua: 2, escalar: 2 }

export const JEITOS_ESPECIAIS: readonly JeitoEspecial[] = ['nadar', 'voar', 'escalar']

/** Objeto que sobra vazio some: a ficha anda no chão, como antes. */
export function lerMovimentoDaFicha(valor: unknown): MovimentoDaFicha | undefined {
  if (!isRecord(valor)) return undefined
  const jeito = JEITOS_ESPECIAIS.find((j) => j === valor.jeito)
  const lida = noPassoDeMeia(valor.altura, FAIXA_DA_ALTURA)
  // Altura 0 ou negativa é "no chão": sai, em vez de subir meia casa.
  const altura = lida !== null && typeof valor.altura === 'number' && valor.altura > 0 ? lida : undefined
  const pedidos: readonly unknown[] = Array.isArray(valor.doDono) ? valor.doDono : []
  const doDono = JEITOS_ESPECIAIS.filter((j) => pedidos.includes(j))
  if (jeito === undefined && altura === undefined && doDono.length === 0) return undefined
  return { ...(jeito === undefined ? {} : { jeito }), ...(altura === undefined ? {} : { altura }), ...(doDono.length === 0 ? {} : { doDono }) }
}

/** O objeto vazio VALE: é "ligado, com os padrões". */
export function lerCustoDoTerreno(valor: unknown): CustoDoTerreno | undefined {
  if (!isRecord(valor)) return undefined
  const agua = noPassoDeMeia(valor.agua, FAIXA_DO_CUSTO)
  const foraDaAgua = noPassoDeMeia(valor.foraDaAgua, FAIXA_DO_CUSTO)
  const escalar = noPassoDeMeia(valor.escalar, FAIXA_DO_CUSTO)
  return { ...(agua === null ? {} : { agua }), ...(foraDaAgua === null ? {} : { foraDaAgua }), ...(escalar === null ? {} : { escalar }) }
}

/** Só `true` conta; nenhum = sem o campo. */
export function lerEfeitosNasFichas(valor: unknown): EfeitosNasFichas | undefined {
  if (!isRecord(valor)) return undefined
  const { visao, tamanho, luz } = valor
  if (visao !== true && tamanho !== true && luz !== true) return undefined
  return { ...(visao === true ? { visao } : {}), ...(tamanho === true ? { tamanho } : {}), ...(luz === true ? { luz } : {}) }
}

/** A ficha do arquivo. Sem o campo, a MESMA ficha. */
export function fichaComMovimentoDoArquivo(ficha: Token): Token {
  if (!Object.hasOwn(ficha, 'movimento')) return ficha
  const { movimento: bruto, ...resto } = ficha
  const movimento = lerMovimentoDaFicha(bruto)
  return movimento === undefined ? resto : { ...resto, movimento }
}

/** A área do arquivo. Sem o campo, a MESMA área. */
export function areaComCustoDoArquivo(area: Region): Region {
  if (!Object.hasOwn(area, 'custoDeAndar')) return area
  const { custoDeAndar: bruto, ...resto } = area
  const custoDeAndar = noPassoDeMeia(bruto, FAIXA_DO_CUSTO_DA_AREA)
  return custoDeAndar === null ? resto : { ...resto, custoDeAndar }
}

export function efeitosNasFichasDoArquivo(valor: unknown): Pick<MapData, 'efeitosNasFichas'> {
  const efeitosNasFichas = lerEfeitosNasFichas(valor)
  return efeitosNasFichas === undefined ? {} : { efeitosNasFichas }
}

/** O mapa usa algum campo daqui (e por isso grava o formato 8)? */
export function usaMovimentoNovo(map: Pick<MapData, 'tokens' | 'regions' | 'movement' | 'efeitosNasFichas'>): boolean {
  if (map.efeitosNasFichas !== undefined || map.movement?.terreno !== undefined) return true
  return map.tokens.some((t) => t.movimento !== undefined) || map.regions.some((r) => r.custoDeAndar !== undefined)
}
