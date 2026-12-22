/**
 * O VISUAL DO GOLPE (22/12/2026, item 35): o que sai de quem ataca e chega no alvo. Só aparência: não muda dano, acerto
 * nem balanceador. Mora aqui o tipo, o da cena (`MapData.golpes`) e a leitura tolerante do arquivo e do fio. Pura.
 */
import { lerCorDoAmbiente } from '../lib/corDoAmbiente'
import { isRecord } from '../lib/fio/validar'
import type { MapData } from '../types/map'

export const TIPOS_DO_VISUAL = ['nenhum', 'flecha', 'bala', 'bolaDeFogo', 'raio', 'corte'] as const
export type TipoDoVisual = (typeof TIPOS_DO_VISUAL)[number]

export const VELOCIDADES_DO_VISUAL = ['lenta', 'normal', 'rapida'] as const
export type VelocidadeDoVisual = (typeof VELOCIDADES_DO_VISUAL)[number]

/** 1 pequeno, 2 normal, 3 grande. */
export type TamanhoDoVisual = 1 | 2 | 3

/** Na mecânica da habilidade (`MecanicaV2.visual`). */
export interface VisualDoGolpe {
  tipo: TipoDoVisual
  /** `#rrggbb`. Ausente = a cor do tipo. */
  cor?: string
  /** Ausente = 2. */
  tamanho?: TamanhoDoVisual
  /** Ausente = 'normal'. */
  velocidade?: VelocidadeDoVisual
}

/** No mapa (`MapData.golpes`). */
export interface GolpesDaCena {
  /** 'todos' = toda habilidade, pelo automático também; 'nenhum' = desliga até a que tem visual próprio. */
  quais: 'todos' | 'nenhum'
  /** A força de quem não escolheu a sua. Ausente = 2. */
  tamanho?: TamanhoDoVisual
}

/** O pronto para tocar, no fio, sem padrão a resolver. */
export interface VisualNaTela {
  tipo: Exclude<TipoDoVisual, 'nenhum'>
  cor: string
  tamanho: TamanhoDoVisual
  velocidade: VelocidadeDoVisual
  /** De alvo em alvo. */
  emCadeia?: true
}

export function ehTipoDoVisual(valor: unknown): valor is TipoDoVisual {
  return TIPOS_DO_VISUAL.some((tipo) => tipo === valor)
}

export function ehVelocidadeDoVisual(valor: unknown): valor is VelocidadeDoVisual {
  return VELOCIDADES_DO_VISUAL.some((velocidade) => velocidade === valor)
}

export function ehTamanhoDoVisual(valor: unknown): valor is TamanhoDoVisual {
  return valor === 1 || valor === 2 || valor === 3
}

/** `quais` torto = campo ausente; `tamanho` torto sai sozinho. */
export function lerGolpesDaCena(valor: unknown): GolpesDaCena | undefined {
  if (!isRecord(valor) || (valor.quais !== 'todos' && valor.quais !== 'nenhum')) return undefined
  return { quais: valor.quais, ...(ehTamanhoDoVisual(valor.tamanho) ? { tamanho: valor.tamanho } : {}) }
}

/** O visual pronto que chega pela rede: falta ou erro em qualquer parte = sem visual (o golpe de sempre). */
export function lerVisualNaTela(valor: unknown): VisualNaTela | undefined {
  if (!isRecord(valor)) return undefined
  const { tipo, tamanho, velocidade } = valor
  const cor = lerCorDoAmbiente(valor.cor)
  if (!ehTipoDoVisual(tipo) || tipo === 'nenhum' || cor === undefined || !ehTamanhoDoVisual(tamanho) || !ehVelocidadeDoVisual(velocidade)) return undefined
  return { tipo, cor, tamanho, velocidade, ...(valor.emCadeia === true ? { emCadeia: true } : {}) }
}

/** O mapa com o visual dos golpes ligado, se ainda não tem o campo. NEUTRO até a frente G ligar: devolve o mapa igual. */
export function comGolpesNovos(map: MapData): MapData {
  return map
}
