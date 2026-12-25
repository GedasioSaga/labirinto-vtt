import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { ModeloDeMaquina } from '../tipos'

/**
 * OS SONS DOS VISUAIS DE MÁQUINA (24/12/2026), sintetizados no mesmo Web Audio dos outros puzzles: nada baixado, no nível
 * do acerto dos outros e no compasso do que se vê. O tique de cada dente, a batida do ferrolho e a sala que fica quieta depois.
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`) e não toca antes de um gesto destravar o áudio.
 */

const ruido = (inicio: number, duracao: number, pico: number, tipo: 'lowpass' | 'highpass' | 'bandpass', hz: number, q?: number, ataque = 0.001): Voz => ({
  fonte: 'ruido', inicio, ataque, duracao, pico, filtro: q === undefined ? { tipo, hz } : { tipo, hz, q },
})
const tom = (inicio: number, hzIni: number, hzFim: number, duracao: number, pico: number, forma: 'sine' | 'triangle' = 'sine', ataque = 0.002): Voz => ({ fonte: 'osc', forma, hzIni, hzFim, inicio, ataque, duracao, pico })

/** Cada pedaço do sopro longo: o ruído da mesa tem 1 s de buffer, e uma voz maior que ele acabaria num corte seco. */
const PEDACO_DO_SOPRO_S = 0.9
const PASSO_DO_SOPRO_S = 0.55

/** Um ruído de fundo de mais de 1 s: pedaços que se cruzam, o primeiro entrando e o último saindo devagar. */
function sopro(inicio: number, duracao: number, pico: number, tipo: 'lowpass' | 'highpass' | 'bandpass', hz: number, q?: number): Voz[] {
  const quantos = Math.max(1, Math.round((duracao - PEDACO_DO_SOPRO_S) / PASSO_DO_SOPRO_S) + 1)
  return Array.from({ length: quantos }, (_, i) => ({ ...ruido(inicio + i * PASSO_DO_SOPRO_S, PEDACO_DO_SOPRO_S, pico, tipo, hz, q, 0.3), sustentar: 0.25 }))
}

/** Uma fileira de toques, do primeiro instante ao último, mais juntos no meio: o trem embala e freia. */
function toques(de: number, ate: number, quantos: number, um: (t: number, i: number) => readonly Voz[]): Voz[] {
  return Array.from({ length: quantos }, (_, i) => {
    const u = quantos === 1 ? 0 : i / (quantos - 1)
    // A inversa de uma subida suave: espaçado nas pontas, cerrado no meio.
    const t = u < 0.5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2)
    return um(de + (ate - de) * t, i)
  }).flat()
}

/** A batida de ferro pesado: o corpo grave, o estalo e o anel curto do metal. */
const batida = (t: number, forca: number, hz = 92): Voz[] => [
  tom(t, hz, hz * 0.6, 0.2, 0.07 * forca),
  ruido(t, 0.03, 0.06 * forca, 'bandpass', 900, 1.2),
  tom(t + 0.004, hz * 6.1, hz * 5.9, 0.16, 0.009 * forca, 'triangle'),
]

/** O sino de bronze ou de aço: a nota, os parciais que não casam com ela e a cauda. */
const sino = (t: number, hz: number, forca: number, cauda = 0.9): Voz[] => [
  tom(t, hz, hz, cauda, 0.03 * forca), tom(t, hz * 2.76, hz * 2.75, cauda * 0.55, 0.011 * forca), tom(t, hz * 5.4, hz * 5.38, cauda * 0.25, 0.005 * forca), ruido(t, 0.01, 0.03 * forca, 'highpass', 3000),
]

/** O tubo de órgão: o sopro que abre a nota e o corpo com os harmônicos de um registro aberto, preso até o fim. */
const tubo = (t: number, hz: number, duracao: number, pico: number): Voz[] => [
  ruido(t, 0.09, pico * 0.5, 'bandpass', hz * 4, 2, 0.02),
  ...[1, 2, 3, 4].map((h, i): Voz => ({ ...tom(t + i * 0.012, hz * h, hz * h, duracao, pico / (1 + i * 1.5), i === 0 ? 'triangle' : 'sine', 0.07), sustentar: duracao * 0.6 })),
]

const dente = (t: number, i: number): Voz[] => [ruido(t, 0.018, 0.026, 'bandpass', i % 2 === 0 ? 1500 : 1180, 3), tom(t, i % 2 === 0 ? 420 : 360, 330, 0.045, 0.008, 'triangle')]

/** O mesmo som, tantos dB mais alto. */
const subir = (vozes: readonly Voz[], dB: number): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * 10 ** (dB / 20) }))

/** A peça entrou no bocal: o metal assenta e trava. */
export const SOM_DO_ENCAIXE: readonly Voz[] = subir([ruido(0, 0.02, 0.05, 'bandpass', 1700, 2), tom(0.002, 190, 120, 0.09, 0.05), ruido(0.055, 0.016, 0.035, 'bandpass', 1150, 2.4), tom(0.057, 610, 590, 0.12, 0.008, 'triangle')], 5)

const PARTITURAS: Readonly<Record<ModeloDeMaquina, readonly Voz[]>> = {
  engrenagens: [...batida(0.08, 0.7), ...sopro(0.15, 2, 0.02, 'lowpass', 260), ...toques(0.2, 2.2, 20, dente)],
  oficina: [
    ...toques(0.05, 1.35, 9, (t) => [ruido(t, 0.03, 0.022, 'bandpass', 2300, 3), ruido(t + 0.03, 0.05, 0.012, 'bandpass', 1300, 2)]),
    ...batida(1.48, 0.7, 120),
    { fonte: 'osc', forma: 'triangle', hzIni: 55, hzFim: 92, inicio: 0.2, ataque: 0.7, duracao: 1.9, pico: 0.03, filtro: { tipo: 'lowpass', hz: 320 } },
    ruido(0.06, 0.02, 0.035, 'highpass', 2600),
  ],
  caldeiras: [
    ...toques(0.05, 1.3, 7, (t) => [ruido(t, 0.09, 0.014, 'bandpass', 780, 5, 0.02)]),
    ...sopro(0.45, 1.7, 0.03, 'bandpass', 3400, 0.8),
    ...sopro(0.3, 2, 0.035, 'lowpass', 180),
    ...batida(1.5, 0.4, 150),
    tom(1.52, 880, 880, 0.5, 0.011),
  ],
  disjuntores: [
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => [...batida(0.24 + i * 0.19, 0.55, 128 + i * 5), ruido(0.24 + i * 0.19, 0.012, 0.045, 'highpass', 2800)]),
    { fonte: 'osc', forma: 'sawtooth', hzIni: 58, hzFim: 60, inicio: 1.2, ataque: 0.25, duracao: 0.9, pico: 0.02, filtro: { tipo: 'lowpass', hz: 420 } },
  ],
  portaDeAco: [...toques(0.05, 1.25, 8, dente), ...[0, 1, 2].flatMap((i) => [ruido(0.98 + i * 0.19, 0.24, 0.024, 'bandpass', 640, 1.4, 0.08), ...batida(1.2 + i * 0.19, 1, 84)]), ruido(1.7, 0.5, 0.018, 'lowpass', 420, undefined, 0.08)],
  comporta: [
    ...toques(0.1, 2.05, 11, (t) => [ruido(t, 0.03, 0.036, 'bandpass', 820, 2.4), tom(t, 150, 110, 0.07, 0.026)]),
    ...sopro(0.45, 2, 0.05, 'lowpass', 900),
    ...sopro(0.7, 1.5, 0.012, 'bandpass', 2600, 0.7),
  ],
  relojoeiro: [
    // O tique do balanço cai em cada passada dele: 0,24 s.
    ...Array.from({ length: 9 }, (_, i) => 0.28 + i * 0.24).flatMap((t, i) => [ruido(t, 0.008, 0.062, 'bandpass', i % 2 === 0 ? 4200 : 3500, 4), tom(t, i % 2 === 0 ? 2100 : 1760, 1700, 0.03, 0.012, 'triangle')]),
    tom(2.1, 1318.5, 1318.5, 0.55, 0.022),
  ],
  portaDePedra: [
    tom(0.02, 220, 220, 1.3, 0.022, 'sine', 0.35),
    tom(0.12, 330, 330, 1.2, 0.014, 'sine', 0.35),
    ...sopro(0.45, 2, 0.075, 'lowpass', 210),
    ...toques(0.5, 1.2, 5, (t) => [ruido(t, 0.09, 0.03, 'bandpass', 380, 1.4, 0.01)]),
    ...batida(2.3, 0.9, 62),
  ],
  // A lâmpada pega com um sopro, o relógio de peso roda a lente, e a buzina de nevoeiro responde lá fora.
  farol: [
    ruido(0.12, 0.35, 0.05, 'bandpass', 900, 0.8, 0.06), ...batida(0.05, 0.4, 130),
    ...toques(0.3, 2.2, 16, dente),
    { fonte: 'osc', forma: 'sawtooth', hzIni: 87, hzFim: 82, inicio: 1.1, ataque: 0.25, duracao: 1.35, pico: 0.05, filtro: { tipo: 'lowpass', hz: 330 }, sustentar: 0.7 },
    { fonte: 'osc', forma: 'sine', hzIni: 174, hzFim: 165, inicio: 1.1, ataque: 0.3, duracao: 1.35, pico: 0.02, sustentar: 0.7 },
  ],
  // Relojoaria miúda, e uma nota de caixa de música quando cada planeta chega à seta.
  planetario: [
    ...toques(0.1, 1.9, 26, (t, i) => [ruido(t, 0.01, 0.024, 'bandpass', i % 2 === 0 ? 3600 : 2900, 4)]),
    ...sino(1.62, 1046.5, 0.5, 0.7), ...sino(1.78, 1318.5, 0.5, 0.7), ...sino(1.94, 1568, 0.55, 0.9), tom(1.7, 261.6, 261.6, 0.95, 0.018, 'sine', 0.3),
  ],
  // O couro do fole em três bombadas e o acorde que entra torre por torre: dó, sol, mi.
  orgao: [
    ...[0, 1, 2].flatMap((i) => [ruido(i * 0.46, 0.38, 0.045, 'lowpass', 420, undefined, 0.12), ruido(0.34 + i * 0.46, 0.05, 0.014, 'bandpass', 1500, 2)]),
    ...tubo(0.72, 130.8, 1.85, 0.034), ...tubo(1.17, 196, 1.4, 0.026), ...tubo(1.6, 329.6, 0.97, 0.024), ...tubo(1.6, 65.4, 0.97, 0.03),
  ],
  // O relé, o motor que sobe de tom, o baque no andar, o sino do piso e a grade que corre.
  elevador: [
    ruido(0.02, 0.02, 0.06, 'bandpass', 2100, 2), ...batida(0.04, 0.5, 140),
    { fonte: 'osc', forma: 'triangle', hzIni: 62, hzFim: 104, inicio: 0.08, ataque: 0.35, duracao: 1.3, pico: 0.045, filtro: { tipo: 'lowpass', hz: 500 }, sustentar: 0.7 },
    ...sopro(0.1, 1.4, 0.02, 'lowpass', 300), ...toques(0.25, 1.2, 6, (t) => [ruido(t, 0.03, 0.014, 'bandpass', 700, 3)]),
    ...batida(1.38, 0.8, 78), ...sino(1.42, 1174.7, 0.8, 0.9),
    ...toques(1.55, 2.2, 14, (t, i) => [ruido(t, 0.02, 0.03, 'bandpass', i % 2 === 0 ? 2400 : 1900, 3)]), ...batida(2.24, 0.45, 160),
  ],
  // As duas badaladas do telégrafo, a madeira do leme, o casco que range e o vento que passa.
  navio: [
    ...sino(0.05, 988, 0.6, 0.5), ...sino(0.22, 988, 0.6, 0.6),
    ...toques(0.25, 1.7, 9, (t) => [ruido(t, 0.03, 0.028, 'bandpass', 620, 2.4), tom(t, 170, 120, 0.06, 0.02)]),
    { fonte: 'osc', forma: 'sawtooth', hzIni: 74, hzFim: 98, inicio: 0.5, ataque: 0.35, duracao: 0.9, pico: 0.02, filtro: { tipo: 'bandpass', hz: 420, q: 6 }, vibrato: { hz: 7, profundidade: 4 } },
    ...sopro(0.1, 2.3, 0.035, 'lowpass', 520), ...sino(1.95, 659.3, 0.7, 1),
  ],
  // A água, as pás que batem e a mó que rala embaixo de tudo.
  moinho: [
    ...sopro(0, 2.4, 0.045, 'bandpass', 1100, 0.6), ...sopro(0.6, 1.9, 0.06, 'lowpass', 190),
    ...toques(0.35, 2.3, 10, (t) => [ruido(t, 0.06, 0.04, 'bandpass', 420, 1.8), tom(t, 118, 84, 0.1, 0.04)]),
    ...toques(1, 2.3, 12, (t) => [ruido(t, 0.06, 0.012, 'highpass', 3200, undefined, 0.02)]),
  ],
  // Um relé para cada coluna do painel e, com o circuito fechado, a campainha de dois sinos.
  centralTelefonica: [
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => [ruido(0.15 + i * 0.19, 0.012, 0.05, 'bandpass', 2600, 2), tom(0.155 + i * 0.19, 240, 180, 0.04, 0.022, 'triangle')]),
    { fonte: 'osc', forma: 'triangle', hzIni: 50, hzFim: 50, inicio: 0.2, ataque: 0.4, duracao: 2.1, pico: 0.012, filtro: { tipo: 'lowpass', hz: 300 } },
    ...Array.from({ length: 19 }, (_, i) => 1.27 + i * 0.0556).flatMap((t, i): Voz[] => [tom(t, i % 2 === 0 ? 1480 : 1760, i % 2 === 0 ? 1478 : 1758, 0.17, 0.017), tom(t, i % 2 === 0 ? 4080 : 4860, 4000, 0.07, 0.006)]),
  ],
  // O sol canta uma quinta, a laje arrasta para baixo e assenta, e a câmara responde uma oitava acima.
  temploDoSol: [
    tom(0.08, 293.7, 293.7, 1.4, 0.022, 'sine', 0.4), tom(0.3, 440, 440, 1.3, 0.016, 'sine', 0.4),
    ...sopro(0.75, 1.75, 0.08, 'lowpass', 170), ...toques(0.85, 2.1, 9, (t) => [ruido(t, 0.08, 0.026, 'bandpass', 340, 1.3, 0.01)]),
    ...batida(2.28, 1, 55), { ...tom(1.7, 587.3, 587.3, 0.85, 0.016, 'triangle', 0.3), sustentar: 0.3 },
  ],
}

/**
 * Quantos dB cada um sobe para ficar no nível do acerto dos outros puzzles: por volta de -32 dB nos 400 ms mais fortes,
 * medido no render offline (24/12/2026). Som novo entra aqui com a medida dele.
 */
const NIVEL_DB: Readonly<Record<ModeloDeMaquina, number>> = { engrenagens: 11, oficina: 7, caldeiras: 9, disjuntores: 10, portaDeAco: 4.5, comporta: 10, relojoeiro: 12.5, portaDePedra: 8, farol: 0, planetario: 8, orgao: -3.5, elevador: -1, navio: 9, moinho: 6.5, centralTelefonica: 10, temploDoSol: 5 }

/** O som do visual ao resolver, já no nível. */
export const receitaDaMaquina = (modelo: ModeloDeMaquina): readonly Voz[] => subir(PARTITURAS[modelo], NIVEL_DB[modelo])

function tocar(voz: readonly Voz[]): void {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return
  tocarReceita(saida, voz, preferencia.volume)
}

export const tocarEncaixeDaMaquina = (): void => tocar(SOM_DO_ENCAIXE)
export const tocarSomDaMaquina = (modelo: ModeloDeMaquina): void => tocar(receitaDaMaquina(modelo))
