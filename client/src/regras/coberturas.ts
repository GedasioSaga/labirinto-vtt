/**
 * O QUE COBRE O MAPA (22/12/2026, item 20; `types/mapa/coberturas.ts`): o telhado que abre só no que a ficha enxerga e a
 * copa que cobre o que está embaixo. A leitura, os limites e a conta da sobra do teto. Pura: a mesma no mestre e no jogador.
 */
import { isRecord } from '../lib/fio/validar'
import { pointInPolygonInclusive } from '../lib/roomNesting'
import type { MapData, RegionPoint } from '../types/map'
import type { CoberturasDoMapa } from '../types/mapa/coberturas'
import { limitarNaFaixa, type Faixa } from './faixa'

export const FORCA_DO_TELHADO: Faixa = { minimo: 20, maximo: 100, padrao: 100 }
export const FORCA_DA_COPA: Faixa = { minimo: 30, maximo: 100, padrao: 100 }
/** O raio aberto em volta da ficha, em casas. */
export const CLAREIRA_DA_COPA: Faixa = { minimo: 1, maximo: 8, padrao: 3 }

type Telhado = NonNullable<CoberturasDoMapa['telhado']>
type Copa = NonNullable<CoberturasDoMapa['copa']>

const TELHADO_NOVO: Telhado = { ligado: true, forca: FORCA_DO_TELHADO.padrao }
const COPA_NOVA: Copa = { ligada: true, forca: FORCA_DA_COPA.padrao, clareira: CLAREIRA_DA_COPA.padrao }

export const COBERTURAS_DO_MAPA_NOVO: CoberturasDoMapa = { telhado: TELHADO_NOVO, copa: COPA_NOVA }

const inteiro = (valor: unknown, faixa: Faixa): number => limitarNaFaixa(typeof valor === 'number' ? valor : Number.NaN, faixa)

function lerTelhado(valor: unknown): Telhado | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  return { ligado: valor.ligado, forca: inteiro(valor.forca, FORCA_DO_TELHADO) }
}

function lerCopa(valor: unknown): Copa | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  // Só o ligado se grava: ausente é o de sempre, a ficha à vista por cima da copa.
  const esconde = valor.esconde === true ? { esconde: true } : {}
  return { ligada: valor.ligada, forca: inteiro(valor.forca, FORCA_DA_COPA), clareira: inteiro(valor.clareira, CLAREIRA_DA_COPA), ...esconde }
}

/** Parte sem o interruptor booleano sai sozinha; número torto volta ao padrão; sem parte nenhuma = `undefined`. */
export function lerCoberturas(valor: unknown): CoberturasDoMapa | undefined {
  if (!isRecord(valor)) return undefined
  const telhado = lerTelhado(valor.telhado)
  const copa = lerCopa(valor.copa)
  if (telhado === undefined && copa === undefined) return undefined
  return { ...(telhado === undefined ? {} : { telhado }), ...(copa === undefined ? {} : { copa }) }
}

export interface MudancaDasCoberturas {
  telhado?: Partial<Telhado>
  copa?: Partial<Copa>
}

/** As coberturas com a mudança, já nos limites. A parte que não existia nasce do padrão. */
export function comMudancaNasCoberturas(antes: CoberturasDoMapa | undefined, mudanca: MudancaDasCoberturas): CoberturasDoMapa {
  const telhado = mudanca.telhado === undefined ? antes?.telhado : lerTelhado({ ...(antes?.telhado ?? TELHADO_NOVO), ...mudanca.telhado })
  const copa = mudanca.copa === undefined ? antes?.copa : lerCopa({ ...(antes?.copa ?? COPA_NOVA), ...mudanca.copa })
  return { ...(telhado === undefined ? {} : { telhado }), ...(copa === undefined ? {} : { copa }) }
}

/** O mapa com a parte da cobertura que falta, ligada. O que o mestre já escolheu fica; sem nada a pôr, o MESMO mapa. */
export function comCoberturasNovas(map: MapData): MapData {
  const { telhado, copa } = map.coberturas ?? {}
  if (telhado !== undefined && copa !== undefined) return map
  return { ...map, coberturas: { telhado: telhado ?? TELHADO_NOVO, copa: copa ?? COPA_NOVA } }
}

/** Abaixo disto não há telhado de dentro: a sala toda à vista abre inteira, sem lasca na borda. */
export const SOBRA_MINIMA_DO_TETO = 0.04
/** Amostras por lado da caixa da sala. */
const AMOSTRAS_POR_LADO = 16

/** Quanto da Sala a visão não alcança, de 0 a 1 (amostras no meio de cada casa de uma grade 16 x 16, dentro do polígono). */
export function sobraDoTeto(points: readonly RegionPoint[], visao: readonly (readonly RegionPoint[])[]): number {
  if (points.length < 3) return 0
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const esquerda = Math.min(...xs)
  const topo = Math.min(...ys)
  const passoX = (Math.max(...xs) - esquerda) / AMOSTRAS_POR_LADO
  const passoY = (Math.max(...ys) - topo) / AMOSTRAS_POR_LADO
  let dentro = 0
  let cobertas = 0
  for (let linha = 0; linha < AMOSTRAS_POR_LADO; linha++) {
    for (let coluna = 0; coluna < AMOSTRAS_POR_LADO; coluna++) {
      const ponto = { x: esquerda + (coluna + 0.5) * passoX, y: topo + (linha + 0.5) * passoY }
      if (!pointInPolygonInclusive(ponto, points)) continue
      dentro++
      if (!visao.some((poligono) => pointInPolygonInclusive(ponto, poligono))) cobertas++
    }
  }
  return dentro === 0 ? 0 : cobertas / dentro
}
