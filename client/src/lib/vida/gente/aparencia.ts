import {
  BALANCO_PADRAO,
  type BalancoDaGente,
  FORCA_MAXIMA_DO_BALANCO,
  FORCA_MINIMA_DO_BALANCO,
  type LugarDaGente,
  LUGARES_DA_GENTE,
} from '../../../types/mapa/vida'
import { PADROES_DA_ZONA, type PadraoDaZona } from '../../../types/mapa/epoca'

/**
 * A APARÊNCIA DO FIGURANTE NO FIO (R1.3 da rotina de NPC): um inteiro só, o 5º campo de `[n, x, y, ang, aparência]`
 * (`lib/nevoa/genteParaJogador.ts`). Ele diz tudo o que o desenho precisa e nada mais: a cara (roupa e pele), o
 * lugar (a paleta da roupa e o chapéu) e o jeito do passo (a força do balanço). O mestre monta; o desenho
 * (`pixi/gente/`), igual no mestre e na jogadora, só lê.
 *
 *   aparência = cara + CARAS * lugar + CARAS * LUGARES * passo + APARENCIAS_NO_FIO * padrão + APARENCIAS_COM_PADRAO * hoje
 *
 * O zero de cada parte é o padrão (cidade, balanço 1, sem zona), então 0 a 39 continuam o boneco do R0.3, como antes.
 * O PADRÃO DA ZONA (Cidade viva, B4: rico, médio, pobre; `regras/populacao/efetivo.ts`) fica ACIMA da faixa de antes:
 * a gente sem zona tem o mesmo número de sempre, e quem lê só os 1.120 de antes (a volta do `lerAparencia`) vê o
 * mesmo boneco. A ROUPA DE HOJE (a cena moderna, 28/12/2026) soma por cima de tudo, pelo mesmo motivo. Nada daqui conta id, sala, zona ou quantidade: a cara sai de um sorteio sem volta, e o lugar e a roupa
 * a jogadora já vê.
 */

/** 8 roupas x 5 peles, as do protótipo. */
export const CARAS_DO_FIGURANTE = 40
/** Os jeitos do passo no fio, nesta ordem: o código 0 é o padrão. */
const FORCAS_NO_FIO = [1, 0.5, 1.5, 0] as const
/** A faixa de antes da zona (cara, lugar e passo): o número de quem não tem zona nunca passa daqui. */
export const APARENCIAS_NO_FIO = CARAS_DO_FIGURANTE * LUGARES_DA_GENTE.length * FORCAS_NO_FIO.length
/** Os padrões no fio, nesta ordem: o código 0 é "sem zona", depois os 3 de `PADROES_DA_ZONA`. */
const PADROES_NO_FIO: readonly (PadraoDaZona | undefined)[] = [undefined, ...PADROES_DA_ZONA]
/** Todas as aparências, com o padrão da zona por cima da faixa de antes. */
export const APARENCIAS_COM_PADRAO = APARENCIAS_NO_FIO * PADROES_NO_FIO.length
/** Todas, na roupa de sempre e na de hoje. */
const APARENCIAS_COM_EPOCA = APARENCIAS_COM_PADRAO * 2

/** O que o desenho de uma área pede: o lugar da roupa, o balanço e, com zona, o padrão. */
export interface DesenhoDaArea {
  readonly lugar: LugarDaGente
  /** De 0 (parado) a 1,5; 1 = o balanço do protótipo. */
  readonly forcaDoBalanco: number
  /** O padrão da zona da área (a paleta da roupa); ausente = sem zona, a roupa de hoje. */
  readonly padrao?: PadraoDaZona
  /** A cena é moderna: a mesma cara e a mesma cor, com as peças de hoje. Ausente = a roupa de sempre. */
  readonly moderno?: true
}

export const DESENHO_PADRAO: DesenhoDaArea = { lugar: 'cidade', forcaDoBalanco: 1 }

export interface AparenciaLida {
  /** 0 a 39: a roupa é `cara % 8`, a pele é `floor(cara / 8)`. */
  readonly cara: number
  readonly lugar: LugarDaGente
  readonly forcaDoBalanco: number
  /** O padrão da zona; `undefined` = sem zona. */
  readonly padrao: PadraoDaZona | undefined
  /** `undefined` = a roupa de sempre. */
  readonly moderno: true | undefined
}

/** A força do balanço de uma área: desligado = 0; ligado, entre 0,5 e 1,5. */
export function forcaDoBalanco(balanco: BalancoDaGente | undefined): number {
  const b = balanco ?? BALANCO_PADRAO
  if (!b.ligado) return 0
  const f = Number.isFinite(b.forca) ? b.forca : 1
  return Math.min(FORCA_MAXIMA_DO_BALANCO, Math.max(FORCA_MINIMA_DO_BALANCO, f))
}

/** O código do passo mais perto da força pedida. */
function codigoDoPasso(forca: number): number {
  let melhor = 0
  for (let i = 1; i < FORCAS_NO_FIO.length; i += 1) {
    if (Math.abs((FORCAS_NO_FIO[i] ?? 1) - forca) < Math.abs((FORCAS_NO_FIO[melhor] ?? 1) - forca)) melhor = i
  }
  return melhor
}

/** A aparência de uma cara (qualquer inteiro: dá a volta em 40) desenhada do jeito da área. */
export function aparenciaNoFio(cara: number, desenho: DesenhoDaArea = DESENHO_PADRAO): number {
  const c = ((Math.trunc(cara) % CARAS_DO_FIGURANTE) + CARAS_DO_FIGURANTE) % CARAS_DO_FIGURANTE
  const lugar = Math.max(0, LUGARES_DA_GENTE.indexOf(desenho.lugar))
  // Sem padrão o código é 0: a soma de baixo não muda o número de antes.
  const padrao = desenho.padrao === undefined ? 0 : Math.max(0, PADROES_NO_FIO.indexOf(desenho.padrao))
  return c + CARAS_DO_FIGURANTE * lugar + CARAS_DO_FIGURANTE * LUGARES_DA_GENTE.length * codigoDoPasso(desenho.forcaDoBalanco) + APARENCIAS_NO_FIO * padrao + (desenho.moderno === true ? APARENCIAS_COM_PADRAO : 0)
}

/** O contrário de `aparenciaNoFio`. Número torto (negativo, fora da faixa, não inteiro) dá a volta e nunca lança. */
export function lerAparencia(aparencia: number): AparenciaLida {
  const n = Number.isFinite(aparencia) ? Math.trunc(aparencia) : 0
  const comEpoca = ((n % APARENCIAS_COM_EPOCA) + APARENCIAS_COM_EPOCA) % APARENCIAS_COM_EPOCA
  const todo = comEpoca % APARENCIAS_COM_PADRAO
  const a = todo % APARENCIAS_NO_FIO
  const cara = a % CARAS_DO_FIGURANTE
  const lugar = LUGARES_DA_GENTE[Math.floor(a / CARAS_DO_FIGURANTE) % LUGARES_DA_GENTE.length] ?? 'cidade'
  const forca = FORCAS_NO_FIO[Math.floor(a / (CARAS_DO_FIGURANTE * LUGARES_DA_GENTE.length))] ?? 1
  return { cara, lugar, forcaDoBalanco: forca, padrao: PADROES_NO_FIO[Math.floor(todo / APARENCIAS_NO_FIO)], moderno: comEpoca >= APARENCIAS_COM_PADRAO ? true : undefined }
}
