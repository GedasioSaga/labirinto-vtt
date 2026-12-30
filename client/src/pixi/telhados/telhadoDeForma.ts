/**
 * O TELHADO DE FORMA no renderer (`RoomMeta.telhado`, 30/12/2026): o pedido de pintura, a chave dele no cache e o tamanho da
 * sombra. A sala sem o campo nunca chega aqui: ela segue o caminho de sempre em `telhadosRenderer.ts`.
 */
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import { enfeitesDoTelhado, vidrosDaSerra, type EnfeitesNoTelhado, type FaixaDeVidro } from '../../regras/telhado/enfeites'
import { ehLaje, formaQueCabe } from '../../regras/telhado/catalogo'
import { montarTelhado } from '../../regras/telhado/montar'
import { lerPlanta } from '../../regras/telhado/planta'
import { comecarTelhadoDeForma, type EscolhaParaPintar } from '../../texturas/formasDoTelhado/pintor'
import type { PinturaDoTelhado } from '../../texturas/telhado'
import type { RegionPoint } from '../../types/map'
import { LIMITES_DO_TELHADO, type TelhadoDaSala } from '../../types/mapa/telhados'

export interface FormaPedida {
  readonly escolha: EscolhaParaPintar
  readonly grade: number
  readonly giro: number
}

interface QuemPede {
  readonly modelo: ModeloDoTeto
  readonly telhado?: TelhadoDaSala
  readonly giro?: number
  readonly chamine?: true
}

/** `undefined` = a sala não escolheu forma (ou é cúpula, que já é a forma dela): o telhado sai como sempre saiu. */
export function formaPedida({ modelo, telhado, giro, chamine }: QuemPede, grade: number): FormaPedida | undefined {
  if (telhado === undefined || modelo === 'cupula') return undefined
  return { escolha: { telhado, chamine: chamine === true && meioTermoLigado() }, grade, giro: giro ?? 0 }
}

/** O que muda o desenho entra na chave. A fumaça e a janela apagada não mudam: são feitas por cima, sem repintar. */
export function chaveDaForma({ escolha, grade, giro }: FormaPedida): string {
  const { fumaca: _fumaca, lucarnasApagadas: _apagadas, ...pintado } = escolha.telhado
  return `forma|${grade}|${giro}|${escolha.chamine ? 'chamine' : ''}|${JSON.stringify(Object.entries(pintado).sort(([a], [b]) => (a < b ? -1 : 1)))}`
}

export const comecarAForma = (pontos: readonly RegionPoint[], modelo: ModeloDoTeto, cor: string, escala: number, { escolha, grade, giro }: FormaPedida): PinturaDoTelhado =>
  comecarTelhadoDeForma(pontos, escolha, modelo, cor, escala, grade, giro)

/** Quanto a sombra do próprio telhado cresce ou encolhe: o de fábrica faz 1; o mais em pé, mais comprida; a laje, curta. */
export function tamanhoDaSombra(pontos: readonly RegionPoint[], forma: FormaPedida | undefined): number {
  if (forma === undefined) return 1
  const { telhado } = forma.escolha
  if (ehLaje(formaQueCabe(telhado.forma ?? 'quatroAguas', lerPlanta(pontos), forma.grade).forma)) return 0.6
  const { fabrica } = LIMITES_DO_TELHADO.inclinacao
  const emPe = Math.tan(((telhado.inclinacao ?? fabrica) * Math.PI) / 180) / Math.tan((fabrica * Math.PI) / 180)
  return Math.min(1.8, Math.max(0.6, emPe))
}

/** O que se mexe e o que acende em cima do telhado: o lugar dos enfeites e os vidros da serra. `null` = polígono quebrado. */
export function enfeitesNoLugar(pontos: readonly RegionPoint[], { escolha, grade, giro }: FormaPedida): { enfeites: EnfeitesNoTelhado; vidros: readonly FaixaDeVidro[] } | null {
  const t = montarTelhado(pontos, escolha.telhado, grade, giro)
  return t === null ? null : { enfeites: enfeitesDoTelhado(t, escolha.telhado, escolha.chamine), vidros: vidrosDaSerra(t) }
}
