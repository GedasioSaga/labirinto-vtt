/**
 * A MÚSICA DA CAIXA DE MÚSICA (29/11, o 8º da `docs/design/puzzles/FILA.md`):
 * as notas do pente, as cinco melodias de fábrica e as receitas do som, tudo
 * dado puro. Só `import type`, então um script de Node com
 * `--experimental-strip-types` lê este arquivo sozinho para gravar o .wav e
 * medir o som (`docs/design/puzzles/caixa-de-musica/medir-som.mts`).
 *
 * As melodias são nossas (sequências curtas de 8, 12 e 16 passos); só a ideia
 * do cilindro com pinos vem dos jogos.
 */
import type { Voz } from '../../lib/sons/receitas'

export type EscalaDaCaixaDeMusica = 'pentatonica' | 'maior'
export type MelodiaDeFabrica = 'ninar' | 'capela' | 'relojoeiro' | 'soldadinhos' | 'farol'
export const PASSOS_DA_CAIXA_DE_MUSICA = [8, 12, 16] as const
export type PassosDaCaixaDeMusica = (typeof PASSOS_DA_CAIXA_DE_MUSICA)[number]

/** A pausa num passo da melodia: nenhum pino toca ali. */
export const PAUSA = -1

export interface NotaDoPente {
  /** O nome no pente e na partitura. */
  curto: string
  /** O nome falado pelo leitor de tela (os dois Dó da escala maior se distinguem). */
  falado: string
  hz: number
}

/** As lâminas do pente, da mais grave para a mais aguda (Dó 5 = 523,25 Hz). */
export const NOTAS_DA_ESCALA: Readonly<Record<EscalaDaCaixaDeMusica, readonly NotaDoPente[]>> = {
  pentatonica: [
    { curto: 'Dó', falado: 'Dó', hz: 523.25 },
    { curto: 'Ré', falado: 'Ré', hz: 587.33 },
    { curto: 'Mi', falado: 'Mi', hz: 659.26 },
    { curto: 'Sol', falado: 'Sol', hz: 783.99 },
    { curto: 'Lá', falado: 'Lá', hz: 880 },
  ],
  maior: [
    { curto: 'Dó', falado: 'Dó', hz: 523.25 },
    { curto: 'Ré', falado: 'Ré', hz: 587.33 },
    { curto: 'Mi', falado: 'Mi', hz: 659.26 },
    { curto: 'Fá', falado: 'Fá', hz: 698.46 },
    { curto: 'Sol', falado: 'Sol', hz: 783.99 },
    { curto: 'Lá', falado: 'Lá', hz: 880 },
    { curto: 'Si', falado: 'Si', hz: 987.77 },
    { curto: 'Dó', falado: 'Dó agudo', hz: 1046.5 },
  ],
}

export interface MelodiaDaCaixa {
  nome: string
  escala: EscalaDaCaixaDeMusica
  passos: PassosDaCaixaDeMusica
  /** Uma nota por passo (0 = a lâmina mais grave) ou `PAUSA`. */
  melodia: readonly number[]
}

export const MELODIAS_DE_FABRICA: readonly MelodiaDeFabrica[] = ['ninar', 'capela', 'relojoeiro', 'soldadinhos', 'farol']

export const FABRICA_DA_CAIXA_DE_MUSICA: Readonly<Record<MelodiaDeFabrica, MelodiaDaCaixa>> = {
  ninar: { nome: 'Canção de ninar', escala: 'pentatonica', passos: 8, melodia: [4, 2, 3, 1, 2, 0, 1, PAUSA] },
  capela: { nome: 'Sino da capela', escala: 'maior', passos: 8, melodia: [0, 2, 4, 7, 4, 5, 2, 0] },
  relojoeiro: { nome: 'Valsa do relojoeiro', escala: 'maior', passos: 12, melodia: [4, 2, 2, 5, 3, 3, 4, 2, 1, 0, PAUSA, PAUSA] },
  soldadinhos: { nome: 'Marcha dos soldadinhos', escala: 'maior', passos: 16, melodia: [0, 2, 4, 2, 0, 2, 4, PAUSA, 5, 4, 3, 2, 1, PAUSA, 0, PAUSA] },
  farol: { nome: 'Canção do faroleiro', escala: 'pentatonica', passos: 16, melodia: [4, 3, 2, PAUSA, 3, 2, 1, PAUSA, 2, 1, 0, 1, 2, PAUSA, 0, PAUSA] },
}

// ------------------------------------------------------------------ o som

/** O tempo de um passo do cilindro ao girar a manivela: 16 passos em 4,8 s. */
export const SEGUNDOS_POR_PASSO = 0.3

/**
 * O pico da nota de uma lâmina. Medido em 29/11 com a régua dos outros puzzles
 * (`docs/design/puzzles/caixa-de-musica/medir-outros.mts`): com 0,085 a volta
 * da Canção de ninar dava -28,7 LUFS momentâneo, uns 3 LU acima do acorde mais
 * forte dos outros (o relevo e o medalhão, -31,4); com 0,066 ela fica junto deles.
 */
export const PICO_DA_LAMINA = 0.066

/**
 * A lâmina do pente tocada por um pino: o estalo do pino na ponta da lâmina,
 * a nota limpa que morre devagar e um parcial agudo (o metal fino) que morre
 * antes. Sem glissando: lâmina de aço não desafina.
 */
export function vozesDaLamina(hz: number, inicio: number, forca = 1): Voz[] {
  return [
    { fonte: 'ruido', inicio, ataque: 0.001, duracao: 0.012, pico: 0.024 * forca, filtro: { tipo: 'bandpass', hz: 4200, q: 6 } },
    { fonte: 'osc', forma: 'sine', hzIni: hz, inicio, ataque: 0.003, duracao: 1.3, pico: PICO_DA_LAMINA * forca },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 3.01, inicio, ataque: 0.002, duracao: 0.32, pico: 0.0125 * forca },
  ]
}

/** O tique da catraca do cilindro a cada passo: baixo, para marcar o compasso sem cobrir a nota. */
function vozesDaCatraca(inicio: number): Voz[] {
  return [{ fonte: 'ruido', inicio, ataque: 0.001, duracao: 0.008, pico: 0.008, filtro: { tipo: 'highpass', hz: 2600 } }]
}

/**
 * Uma volta do cilindro: em cada passo, a catraca e as lâminas dos pinos
 * ligados ali. `notasPorPasso[p]` = as lâminas que tocam no passo `p`.
 */
export function receitaDaVolta(notasPorPasso: readonly (readonly number[])[], escala: EscalaDaCaixaDeMusica): Voz[] {
  const notas = NOTAS_DA_ESCALA[escala]
  return notasPorPasso.flatMap((laminas, passo) => {
    const inicio = passo * SEGUNDOS_POR_PASSO
    // Duas lâminas juntas somam: cada uma vem mais baixa, para o acorde não estourar.
    const forca = laminas.length > 1 ? 1 / Math.sqrt(laminas.length) : 1
    return [...vozesDaCatraca(inicio), ...laminas.flatMap((nota) => vozesDaLamina(notas[nota]?.hz ?? notas[0]?.hz ?? 523.25, inicio, forca))]
  })
}

/**
 * O pino entra ou sai do furo do cilindro: um tique de metal miúdo, mais grave ao
 * tirar. Medido em 29/11: com 0,05 dava uns -58 LUFS momentâneo, abaixo de todo
 * gesto dos outros puzzles menos o giro do espelho; com 0,19 dá -46,4, perto do
 * giro do medalhão (-43,9) e um pouco abaixo, porque é o gesto que mais se repete.
 */
export function receitaDoPino(ligado: boolean): Voz[] {
  return [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.014, pico: 0.19, filtro: { tipo: 'bandpass', hz: ligado ? 3300 : 2100, q: 5 } },
    { fonte: 'osc', forma: 'sine', hzIni: ligado ? 1900 : 1300, hzFim: ligado ? 1500 : 1000, inicio: 0.002, ataque: 0.002, duracao: 0.05, pico: 0.048 },
  ]
}

/** A tampa destrava quando a melodia bate: o trinco de latão e o baque da madeira. A melodia certa toca junto, pela volta. */
export const RECEITA_DO_TRINCO: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.02, pico: 0.07, filtro: { tipo: 'bandpass', hz: 2400, q: 4 } },
  { fonte: 'osc', forma: 'sine', hzIni: 120, hzFim: 70, inicio: 0.01, ataque: 0.003, duracao: 0.16, pico: 0.09 },
  { fonte: 'ruido', inicio: 0.012, ataque: 0.004, duracao: 0.09, pico: 0.03, filtro: { tipo: 'lowpass', hz: 900 } },
]
