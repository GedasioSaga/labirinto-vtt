/**
 * AS LUZES DA CAVERNA (29/12/2026): a tocha, o lampião, o cristal, o cogumelo e o facho que o modo Luz põe. Cada uma é um objeto comum do
 * catálogo, com a marca `daCaverna`: a luz mora nele, e não numa Luz ao lado, que clarearia em dobro. Pura.
 */
import { criarMovel } from '../../lib/mobilia'
import { pegadaDeFabrica, comPegadaDaVersao } from '../../lib/doMobilia/tamanhoDaVersao'
import { comLuminoso, ehLuminoso } from '../../lib/mobilia/luminosos'
import { comLuzDaPeca } from '../../lib/mobilia/luzDaPeca'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { pointInPropAxis } from '../../lib/objectTransform'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Agua, MapData, Prop, RegionPoint, TipoMobilia } from '../../types/map'
import type { LigacaoDaCaverna } from '../../types/mapa/caverna'
import { aguaDaCavernaNoPonto } from './aguaDaCaverna'
import { ligacaoNoPonto, ligacoesDoPiso } from './ligacoes'
import { TOCHA_QUE_ENCOSTA, encostarNaRocha } from './luzNaRocha'
import { rochaNoPonto } from './paredes'

export type TipoDeLuz = 'tocha' | 'lampiao' | 'cristal' | 'cogumelo' | 'facho'

/** `movel`: a peça de cada um. A tocha longe da rocha é a de pé; o cogumelo grande é outra peça. */
export const LUZES_DA_CAVERNA: readonly { readonly id: TipoDeLuz; readonly nome: string; readonly movel: TipoMobilia }[] = [
  { id: 'tocha', nome: 'Tocha', movel: TOCHA_QUE_ENCOSTA },
  { id: 'lampiao', nome: 'Lampião', movel: 'lampiaoDeMineiro' },
  { id: 'cristal', nome: 'Cristal', movel: 'cristaisQueBrilham' },
  { id: 'cogumelo', nome: 'Cogumelo', movel: 'cogumelosQueBrilham' },
  { id: 'facho', nome: 'Facho', movel: 'buracoComLuz' },
]
const COGUMELO_GRANDE = 'cogumeloGigante'

/** Vezes a medida de fábrica da peça. */
export const TAMANHO_DA_LUZ = { minimo: 0.5, maximo: 3, passo: 0.1 } as const
/** Quem mira numa luz pequena erra por um palmo, em casas. */
const FOLGA_DA_MIRA = 0.15

/** O que o mestre escolheu para as próximas luzes de um tipo; ausente = o de fábrica da peça. */
export interface LuzNaMao {
  readonly tamanho: number
  readonly versao?: string
  /** Só no cogumelo: o gigante no lugar da moita. */
  readonly grande?: boolean
  readonly cor?: string
  readonly forca?: number
  readonly alcance?: number
}
/** `null` volta ao de fábrica. */
export type MudaNaLuz = { readonly [K in keyof LuzNaMao]?: LuzNaMao[K] | null }

export const movelDaLuz = (tipo: TipoDeLuz, { grande }: Pick<LuzNaMao, 'grande'>): TipoMobilia =>
  tipo === 'cogumelo' && grande === true ? COGUMELO_GRANDE : (LUZES_DA_CAVERNA.find((l) => l.id === tipo)?.movel ?? TOCHA_QUE_ENCOSTA)

export const tipoDaLuz = ({ mobilia }: Pick<Prop, 'mobilia'>): TipoDeLuz | null =>
  mobilia === 'tochaDePe' ? 'tocha' : mobilia === COGUMELO_GRANDE ? 'cogumelo' : (LUZES_DA_CAVERNA.find((l) => l.movel === mobilia)?.id ?? null)

const deFabrica = (tipo: TipoMobilia, versao: string | undefined, grid: number): { width: number; height: number } => pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')

/** Quantas vezes a de fábrica a peça está. */
export function tamanhoDaLuz(prop: Prop, grid: number): number {
  return prop.mobilia === undefined ? 1 : Math.round((prop.width / deFabrica(prop.mobilia, prop.mobiliaVersao, grid).width) * 10) / 10
}

/** A peça com o que mudou; a tocha que cresceu encosta de novo. A mesma peça = nada mudou. */
export function comALuz(prop: Prop, muda: MudaNaLuz, map: MapData, piso: number): Prop {
  const tipo = prop.mobilia
  if (tipo === undefined) return prop
  let nova = prop
  if (muda.versao !== undefined) {
    const versao = normalizarVersaoDoMovel(tipo, muda.versao ?? undefined)
    if (versao === undefined) {
      const { mobiliaVersao: _antes, ...sem } = nova
      nova = sem
    } else nova = { ...comPegadaDaVersao(nova, versao, map.grid), mobiliaVersao: versao }
  }
  if (typeof muda.tamanho === 'number') {
    const { width, height } = deFabrica(tipo, nova.mobiliaVersao, map.grid)
    nova = { ...nova, width: width * muda.tamanho, height: height * muda.tamanho }
  }
  const naLampada = ehLuminoso(tipo)
  if (naLampada && muda.forca !== undefined) nova = comLuminoso(nova, { ...nova.luminoso, forca: muda.forca ?? undefined })
  nova = comLuzDaPeca(nova, { ...nova.luz, ...(muda.cor === undefined ? {} : { cor: muda.cor }), ...(muda.alcance === undefined ? {} : { alcance: muda.alcance }), ...(muda.forca === undefined || naLampada ? {} : { forca: muda.forca }) })
  return nova === prop ? prop : (encostarNaRocha(nova, map, piso) ?? nova)
}

/** A luz nova neste ponto do andar: a tocha perto da rocha nasce presa nela, e a do meio do salão, de pé. */
export function criarLuz(tipo: TipoDeLuz, mao: LuzNaMao, ponto: RegionPoint, map: MapData, piso: number, id: string): Prop {
  const doTipo = criarMovel(movelDaLuz(tipo, mao), ponto, map.grid, id)
  const semParede = tipo === 'tocha' && encostarNaRocha(doTipo, map, piso) === null
  return comALuz({ ...(semParede ? criarMovel('tochaDePe', ponto, map.grid, id) : doTipo), daCaverna: true }, mao, map, piso)
}

/** A água, a luz ou a ponte da Caverna, para o cartão e para o Apagar. */
export interface DaCaverna {
  readonly que: 'agua' | 'luz' | 'ligacao'
  readonly id: string
}

const naPeca = (prop: Prop, p: RegionPoint, folga: number): boolean => {
  const { x, y } = pointInPropAxis(prop, p)
  return Math.abs(x - prop.x) <= prop.width / 2 + folga && Math.abs(y - prop.y) <= prop.height / 2 + folga
}

/**
 * O que a Caverna pôs neste ponto do andar: a luz, que fica por cima, a ponte ou a escada, ou a água que não está debaixo da rocha.
 * `comPontes: false` = a mão que põe luz ou pinta água trabalha em cima da ponte sem escolher ela.
 */
export function daCavernaNoPonto(map: MapData, piso: number, p: RegionPoint, comPontes = true): DaCaverna | null {
  let luz: Prop | null = null
  for (const prop of map.props) if (prop.daCaverna === true && pisoDe(prop) === piso && naPeca(prop, p, FOLGA_DA_MIRA * map.grid)) luz = prop
  if (luz !== null) return { que: 'luz', id: luz.id }
  const ligacao = comPontes ? ligacaoNoPonto(map, piso, p) : null
  if (ligacao !== null) return { que: 'ligacao', id: ligacao.id }
  // A rocha por último: traçar a beira dela pesa num mapa enorme, e quase nunca há água no ponto.
  const agua = aguaDaCavernaNoPonto(map.aguas, piso, map.grid, p)
  return agua === null || rochaNoPonto(map, p, piso) ? null : { que: 'agua', id: agua.id }
}

/** A peça ou a água que o cartão mostra; `null` = ela saiu do mapa. */
export const luzTocada = (map: MapData, tocada: DaCaverna | null): Prop | null => (tocada?.que === 'luz' ? (map.props.find((p) => p.id === tocada.id) ?? null) : null)
export const ligacaoTocada = (map: MapData, piso: number, tocada: DaCaverna | null): LigacaoDaCaverna | null => (tocada?.que === 'ligacao' ? (ligacoesDoPiso(map, piso).find((l) => l.id === tocada.id) ?? null) : null)
export const aguaTocada = (map: MapData, tocada: DaCaverna | null): Agua | null => (tocada?.que === 'agua' ? (map.aguas?.find((a) => a.id === tocada.id) ?? null) : null)
