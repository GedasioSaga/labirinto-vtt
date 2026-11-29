/**
 * O PIANO (29/11, o 9º da `docs/design/puzzles/FILA.md`): a sequência musical
 * dos jogos (o piano do RE1/REmake, do RE0 e do Village) como uma forma da
 * combinação. Um teclado de uma oitava, de Dó a Dó agudo com os sustenidos
 * (13 teclas); o mestre escreve a melodia tocando no editor, e o piano cede
 * quando as últimas notas tocadas são a melodia inteira, em ordem.
 *
 * Como nos jogos, o piano não acusa a nota "errada": tocar outra coisa só
 * recomeça a conta, sem castigo e sem luz de progresso (a melodia chega ao
 * grupo de outro jeito: uma partitura no mapa, a caixa de música, um NPC).
 *
 * A voz é a da lâmina da caixa de música (`vozesDaLamina`, o mesmo
 * sintetizador e o mesmo envelope), com o martelo de feltro no lugar do
 * estalo do pino e uma segunda corda e a oitava para soar como piano.
 *
 * Puro: sem React, sem rede.
 */
import type { Voz } from '../../lib/sons/receitas'
import { vozesDaLamina } from '../caixaDeMusica/musica'

export const NOME_DO_PIANO = 'Piano'

/** As teclas de uma oitava, da mais grave (Dó 4, 261,63 Hz) à mais aguda (Dó 5). */
export const TECLAS_DO_PIANO = 13
/** Com duas oitavas (29/11, as sobras do piano): de Dó 4 ao Dó 6, 25 teclas. */
export const TECLAS_DO_PIANO_MAX = 25
/** A melodia mais longa que o mestre escreve. */
export const MELODIA_DO_PIANO_MAX = 16

/** Uma oitava (o padrão, e o piano salvo antes de 29/11) ou duas. */
export type OitavasDoPiano = 1 | 2

/** Quantas teclas o piano tem: 13 numa oitava, 25 em duas. */
export function teclasDoPiano(oitavas: OitavasDoPiano | undefined): number {
  return oitavas === 2 ? TECLAS_DO_PIANO_MAX : TECLAS_DO_PIANO
}

export interface TeclaDoPiano {
  /** O nome na tecla ("Dó", "Dó♯"), com sustenido. */
  curto: string
  /** O nome falado pelo leitor de tela ("Dó sustenido", "Dó agudo"). */
  falado: string
  preta: boolean
  hz: number
}

const DO_4_HZ = 261.63
/** Os doze semitons, escritos com sustenido e com bemol (a tecla preta tem os dois nomes). */
const CURTOS_COM_SUSTENIDO = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si']
const CURTOS_COM_BEMOL = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si']
const FALADOS_COM_SUSTENIDO = ['Dó', 'Dó sustenido', 'Ré', 'Ré sustenido', 'Mi', 'Fá', 'Fá sustenido', 'Sol', 'Sol sustenido', 'Lá', 'Lá sustenido', 'Si']
const FALADOS_COM_BEMOL = ['Dó', 'Ré bemol', 'Ré', 'Mi bemol', 'Mi', 'Fá', 'Sol bemol', 'Sol', 'Lá bemol', 'Lá', 'Si bemol', 'Si']
const SEMITONS_PRETOS: ReadonlySet<number> = new Set([1, 3, 6, 8, 10])

/**
 * O nome da tecla `tecla` (0 = Dó 4): com sustenido (o padrão) ou com bemol
 * (`bemois`, a tecla preta escrita como na partitura em bemol: Si♭ no lugar de
 * Lá♯). O falado leva a oitava: "Mi", "Mi agudo" (a de cima), "Dó mais agudo" (a última de duas).
 */
export function nomeDaTecla(tecla: number, bemois = false): { curto: string; falado: string } {
  const semitom = ((tecla % 12) + 12) % 12
  const curto = (bemois ? CURTOS_COM_BEMOL : CURTOS_COM_SUSTENIDO)[semitom] ?? '?'
  const base = (bemois ? FALADOS_COM_BEMOL : FALADOS_COM_SUSTENIDO)[semitom] ?? '?'
  return { curto, falado: tecla >= 24 ? `${base} mais agudo` : tecla >= 12 ? `${base} agudo` : base }
}

/** As 25 teclas possíveis; o piano de uma oitava usa as 13 primeiras (Dó a Dó agudo, como antes). */
export const TECLAS: readonly TeclaDoPiano[] = Array.from({ length: TECLAS_DO_PIANO_MAX }, (_, i) => ({
  ...nomeDaTecla(i),
  preta: SEMITONS_PRETOS.has(i % 12),
  hz: Math.round(DO_4_HZ * Math.pow(2, i / 12) * 100) / 100,
}))

/**
 * A melodia de todo piano novo: a Canção de ninar da caixa de música (Lá Mi
 * Sol Ré Mi Dó Ré), para o mestre poder esconder a melodia numa caixa.
 */
export const MELODIA_PADRAO_DO_PIANO: readonly number[] = [9, 4, 7, 2, 4, 0, 2]

/** "Lá, Mi, Sol": a melodia falada, para o leitor de tela, a ficha e o painel do mestre. */
export function melodiaDoPianoEmNotas(melodia: readonly number[], bemois = false): string {
  return melodia.map((tecla) => (Number.isInteger(tecla) && tecla >= 0 && tecla < TECLAS_DO_PIANO_MAX ? nomeDaTecla(tecla, bemois).falado : '?')).join(', ')
}

/** A nota escrita na fila da ficha: "Mi", "Mi′" (a oitava de cima), "Dó″" (o Dó mais agudo). */
export function notaEscrita(tecla: number, bemois = false): string {
  return `${nomeDaTecla(tecla, bemois).curto}${tecla >= 24 ? '″' : tecla >= 12 ? '′' : ''}`
}

/**
 * A conta do piano depois de uma nota: quantas notas do começo da melodia as
 * últimas tocadas já formam (a conta de uma busca KMP, sem guardar o que foi
 * tocado). Tocar outra nota não zera de bobeira: em "Dó Dó Ré", quem toca
 * "Dó Dó Dó Ré" acerta, porque os dois últimos Dó ainda valem.
 */
export function certosDepoisDaNota(melodia: readonly number[], certos: number, tecla: number): number {
  const antes = Math.max(0, Math.min(certos, melodia.length - 1))
  if (melodia[antes] === tecla) return antes + 1
  // O maior começo da melodia que termina nesta nota: o fim de (melodia[0..antes) + tecla).
  for (let k = antes; k >= 1; k--) {
    if (melodia[k - 1] !== tecla) continue
    let bate = true
    for (let i = 0; i < k - 1 && bate; i++) bate = melodia[i] === melodia[antes - (k - 1) + i]
    if (bate) return k
  }
  return 0
}

// ------------------------------------------------------------------ o som

/** O tempo de uma nota no "Ouvir a melodia" do editor. */
export const SEGUNDOS_POR_NOTA = 0.42

/** O pico da corda: medido com a régua dos outros puzzles (`docs/design/puzzles/piano/medir-som.mts`). */
const FORCA_DA_TECLA = 0.64

/**
 * A tecla tocada: o martelo de feltro (um baque abafado e curto), a lâmina da
 * caixa de música sem o estalo do pino (a nota limpa que morre devagar e o
 * parcial agudo), uma segunda corda de leve desafinada (o batimento do piano)
 * e a oitava, que dá o corpo e morre antes.
 */
export function vozesDaTecla(hz: number, inicio: number): Voz[] {
  const [, ...lamina] = vozesDaLamina(hz, inicio, FORCA_DA_TECLA)
  return [
    { fonte: 'ruido', inicio, ataque: 0.002, duracao: 0.035, pico: 0.021, filtro: { tipo: 'lowpass', hz: 1400 } },
    ...lamina.map((voz) => ({ ...voz, duracao: voz.duracao * 1.35 })),
    { fonte: 'osc', forma: 'sine', hzIni: hz * 1.0018, inicio, ataque: 0.004, duracao: 1.5, pico: 0.021 },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 2, inicio, ataque: 0.003, duracao: 0.8, pico: 0.017 },
  ]
}

/** A melodia inteira, uma nota a cada `SEGUNDOS_POR_NOTA`. */
export function receitaDaMelodiaDoPiano(melodia: readonly number[]): Voz[] {
  return melodia.flatMap((tecla, i) => vozesDaTecla(TECLAS[tecla]?.hz ?? DO_4_HZ, i * SEGUNDOS_POR_NOTA))
}
