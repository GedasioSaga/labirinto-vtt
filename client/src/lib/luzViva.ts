/**
 * A LUZ VIVA (22/12/2026, itens 10, 11, 13 e 24; `types/mapa/luzViva.ts`): a leitura tolerante e os limites do realce, do
 * brilho, do claro da janela e do anoitecer, da forma de cada luz (raio claro e cone) e da janela que só se vê de perto.
 * Pura: a mesma no mestre e na página do jogador.
 */
import { limitarComPasso, limitarNaFaixa, type Faixa } from '../regras/faixa'
import type { Light, MapData, Wall } from '../types/map'
import type { FormaDaLuz, LuzViva } from '../types/mapa/luzViva'
import type { EfeitoComValor } from '../types/mapa/pocas'
import { isRecord } from './fio/validar'

type ParteDaLuzViva = keyof LuzViva

/** O que cada deslizante oferece. Realce, brilho e janelas em %; anoitecer em segundos. */
export const LIMITES_DA_LUZ_VIVA: Readonly<Record<ParteDaLuzViva, { minimo: number; maximo: number; passo: number }>> = {
  realce: { minimo: 0, maximo: 100, passo: 5 },
  brilho: { minimo: 0, maximo: 100, passo: 5 },
  janelas: { minimo: 0, maximo: 100, passo: 5 },
  anoitecer: { minimo: 1, maximo: 20, passo: 1 },
}

/** O que o mapa novo traz. */
export const LUZ_VIVA_PADRAO: Readonly<Required<LuzViva>> = {
  realce: { ligado: true, valor: 60 },
  brilho: { ligado: true, valor: 50 },
  janelas: { ligado: true, valor: 60 },
  anoitecer: { ligado: true, valor: 6 },
}

const PARTES: readonly ParteDaLuzViva[] = ['realce', 'brilho', 'janelas', 'anoitecer']
const MS_POR_SEGUNDO = 1000

function lerParte(valor: unknown, parte: ParteDaLuzViva): EfeitoComValor | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  if (typeof valor.valor !== 'number' || !Number.isFinite(valor.valor)) return undefined
  const { minimo, maximo } = LIMITES_DA_LUZ_VIVA[parte]
  return { ligado: valor.ligado, valor: limitarNaFaixa(valor.valor, { minimo, maximo, padrao: LUZ_VIVA_PADRAO[parte].valor }) }
}

/** Parte sem `ligado` booleano ou sem número sai; fora da faixa vai ao limite; sem parte nenhuma = `undefined`. */
export function lerLuzViva(valor: unknown): LuzViva | undefined {
  if (!isRecord(valor)) return undefined
  const luzViva: LuzViva = {}
  for (const parte of PARTES) {
    const lida = lerParte(valor[parte], parte)
    if (lida !== undefined) luzViva[parte] = lida
  }
  return Object.keys(luzViva).length > 0 ? luzViva : undefined
}

export function luzVivaDoArquivo(valor: unknown): Pick<MapData, 'luzViva'> {
  const luzViva = lerLuzViva(valor)
  return luzViva === undefined ? {} : { luzViva }
}

/** De 0 a 1; 0 quando ausente ou desligada. */
export function forcaDaLuzViva(luzViva: LuzViva | undefined, parte: 'realce' | 'brilho' | 'janelas'): number {
  const efeito = luzViva?.[parte]
  return efeito?.ligado === true ? efeito.valor / LIMITES_DA_LUZ_VIVA[parte].maximo : 0
}

/** Quanto dura a passagem do período; 0 = troca seca, como antes. */
export function duracaoDoAnoitecerMs(luzViva: LuzViva | undefined): number {
  return luzViva?.anoitecer?.ligado === true ? luzViva.anoitecer.valor * MS_POR_SEGUNDO : 0
}

/** O mapa com estas partes da luz viva, já nos limites. Nada mudou: o MESMO mapa. */
export function comLuzViva(map: MapData, parte: Partial<LuzViva>): MapData {
  const antes = map.luzViva
  const depois = lerLuzViva({ ...antes, ...parte })
  const iguais = PARTES.every((p) => antes?.[p]?.ligado === depois?.[p]?.ligado && antes?.[p]?.valor === depois?.[p]?.valor)
  if (iguais) return map
  if (depois !== undefined) return { ...map, luzViva: depois }
  const { luzViva: _semPartes, ...resto } = map
  return resto
}

/** As partes que o visual novo liga: só as que já têm desenho. O claro da janela e o anoitecer (item 13) entram aqui com o deles. */
const PARTES_DO_VISUAL_NOVO: readonly ParteDaLuzViva[] = ['realce', 'brilho']

/** O mapa com cada parte da luz viva que ainda não tem, na força de partida. A que o mestre desligou fica desligada; nada a pôr: o MESMO mapa. */
export function comLuzVivaPadrao(map: MapData): MapData {
  const faltam = PARTES_DO_VISUAL_NOVO.filter((parte) => map.luzViva?.[parte] === undefined)
  if (faltam.length === 0) return map
  return comLuzViva(map, Object.fromEntries(faltam.map((parte) => [parte, LUZ_VIVA_PADRAO[parte]])))
}

/** O raio claro, em % do raio da luz. */
export const CLARO_DA_LUZ: Faixa = { minimo: 5, maximo: 100, padrao: 50 }
/** A abertura do cone, em graus. */
export const CONE_DA_LUZ: Faixa = { minimo: 10, maximo: 350, padrao: 60 }
const VOLTA_EM_GRAUS = 360

const ehNumero = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor)

/** Número torto sai; `giro` sem `cone` sai; o giro dá a volta (0 a 359); vazio = `undefined`. */
export function lerFormaDaLuz(valor: unknown): FormaDaLuz | undefined {
  if (!isRecord(valor)) return undefined
  const forma: FormaDaLuz = {}
  if (ehNumero(valor.claro)) forma.claro = limitarNaFaixa(valor.claro, CLARO_DA_LUZ)
  if (ehNumero(valor.cone)) {
    forma.cone = limitarNaFaixa(valor.cone, CONE_DA_LUZ)
    if (ehNumero(valor.giro)) forma.giro = ((Math.round(valor.giro) % VOLTA_EM_GRAUS) + VOLTA_EM_GRAUS) % VOLTA_EM_GRAUS
  }
  return forma.claro === undefined && forma.cone === undefined ? undefined : forma
}

/** `{ forma }` só quando há forma: o campo ausente não entra no mapa. */
export function comFormaOuNada(valor: unknown): Pick<Light, 'forma'> {
  const forma = lerFormaDaLuz(valor)
  return forma === undefined ? {} : { forma }
}

/** A forma em texto: chave de cache e comparação por conteúdo. Vazio = a luz redonda. */
export function chaveDaForma(forma: FormaDaLuz | undefined): string {
  return forma === undefined ? '' : `${forma.claro ?? ''},${forma.cone ?? ''},${forma.giro ?? ''}`
}

/** A janela por distância, em casas. */
export const JANELA_DE_PERTO = { minimo: 0.5, maximo: 30, passo: 0.5, padrao: 3 } as const

/** Torto = `undefined` (vê de qualquer distância, como antes). */
export function lerJanelaDePerto(valor: unknown): number | undefined {
  return ehNumero(valor) ? limitarComPasso(valor, JANELA_DE_PERTO, JANELA_DE_PERTO.passo) : undefined
}

/** A parede do arquivo: fora de janela sem porta, ou com número torto, o campo sai. Sem mudança, a MESMA parede. */
export function janelaDePertoDoArquivo(wall: Wall): Wall {
  if (!Object.hasOwn(wall, 'janelaDePerto')) return wall
  const casas = wall.janela === true && wall.door === null ? lerJanelaDePerto(wall.janelaDePerto) : undefined
  if (casas !== undefined && casas === wall.janelaDePerto) return wall
  const { janelaDePerto: _torta, ...semDistancia } = wall
  return casas === undefined ? semDistancia : { ...semDistancia, janelaDePerto: casas }
}
