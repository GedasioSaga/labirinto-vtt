import { luzesComAtmosfera } from '../../regras/atmosfera/noClima'
import type { Periodo } from '../../types/map'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { canais, corDoHex, type Tinta } from '../luz/partePura'
import { nivelDasJanelas } from '../telhados/janelasAcesas'
import type { AtmosferaNoPalco } from './atmosferaNoPalco'

/** O mestre vê a luz da atmosfera quase cheia: a noite comum fica a meia força para ele trabalhar, mas esta é a cara que ele escolheu. */
export const ATMOSFERA_NO_EDITOR = 0.8

const LUMA = [0.299, 0.587, 0.114] as const
/** Abaixo disto o mapa some: a hora e a atmosfera juntas param aqui. */
const CLARIDADE_MINIMA = 0.16
/** "Está escuro como à noite" na luz do dia: a tela escurece junto com a visão. */
const TINTA_DO_ESCURO = [0.42, 0.46, 0.62] as const
/** Na cidade de cor forte as luzes são centenas, e acendem na medida do escuro que se vê: isto dá a força da tarde ao escuro da tarde. */
const LUZ_POR_ESCURO = 1.2
/** O brilho das janelas anda em degraus: cada mudança refaz as luzes dos telhados. */
const DEGRAU_DA_JANELA = 0.1

type OQueATintaLe = Pick<NumerosDaAtmosfera, 'luz' | 'corDaLuz' | 'nuvens'>

/**
 * A tinta da hora com a da atmosfera. As duas multiplicam; `alfa` é quanto da atmosfera esta tela mostra (o editor, menos que a jogadora). A
 * tinta volta com opacidade 1: a de cada uma já entrou na cor.
 *
 * `corDaHora` (`regras/luz/corDaHora.ts`): na cidade de cor forte a hora já traz o dourado ou o azul inteiro, e multiplicar outra vez estourava o
 * laranja da tarde e apagava a noite. Ali vale, em cada canal, a mais forte das duas. Em 0, as duas se multiplicam como sempre.
 */
export function tintaComAtmosfera(tinta: Tinta | null, periodo: Periodo, atmosfera: Pick<AtmosferaNoPalco, 'numeros' | 'escuro'>, alfa: number, corDaHora = 0): Tinta | null {
  const n: OQueATintaLe | null = atmosfera.numeros()
  const escurece = atmosfera.escuro() && periodo !== 'noite'
  if (!escurece && (n === null || n.luz <= 0)) return tinta
  const daHora = tinta === null ? [1, 1, 1] : canais(tinta.rgb).map((v) => 1 + (v / 255 - 1) * tinta.alfa)
  const daLuz = n === null ? [1, 1, 1] : canais(corDoHex(n.corDaLuz)).map((v) => 1 + (v / 255 - 1) * n.luz * alfa)
  const doEscuro = TINTA_DO_ESCURO.map((v) => (escurece ? 1 + (v - 1) * alfa : 1))
  const juntas = daHora.map((v, i) => (v * daLuz[i] * (1 - corDaHora) + Math.min(v, daLuz[i]) * corDaHora) * doEscuro[i])
  const clara = juntas.reduce((soma, v, i) => soma + v * LUMA[i], 0)
  const sobe = clara >= CLARIDADE_MINIMA ? 1 : CLARIDADE_MINIMA / Math.max(0.02, clara)
  const acende = luzesDoEscuro(n, escurece)
  const naCidade = Math.min(acende, (1 - Math.min(1, clara)) * LUZ_POR_ESCURO)
  const [r, g, b] = juntas.map((v) => Math.round(Math.min(1, v * sobe) * 255))
  return { periodo: tinta?.periodo ?? periodo, rgb: (r << 16) | (g << 8) | b, alfa: 1, fatorDaLuz: Math.max(tinta?.fatorDaLuz ?? 0, acende + (naCidade - acende) * corDaHora) }
}

const luzesDoEscuro = (n: OQueATintaLe | null, escurece: boolean): number => (escurece ? 1 : n === null ? 0 : luzesComAtmosfera(n))

/** Quanto as janelas acendem: pela hora ou pelo escuro da atmosfera, o que for maior. */
export function janelasComAtmosfera(periodo: Periodo | undefined, atmosfera: Pick<AtmosferaNoPalco, 'numeros' | 'escuro'>): number {
  const doCeu = luzesDoEscuro(atmosfera.numeros(), atmosfera.escuro())
  return Math.max(nivelDasJanelas(periodo), Math.round(doCeu / DEGRAU_DA_JANELA) * DEGRAU_DA_JANELA)
}
