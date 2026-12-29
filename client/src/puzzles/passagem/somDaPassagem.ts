import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { BATE_EM, PONTE_BATE_EM, PUXOES, type JeitoDaFolha } from '../../lib/abreEFecha/movimento'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * O SOM DA GRADE E DA PORTA DE FERRO (ideia 8, 26/12/2026), sintetizado no mesmo Web Audio dos puzzles e no tempo do movimento: a
 * corrente estala a cada puxão, a grade bate no chão no quadro em que chega. Canal de efeitos, vezes a força que o mestre deu à peça.
 */

/** Uma batida de ferro: o golpe, e os parciais desafinados que fazem soar metal. */
function ferro(inicio: number, hz: number, pico: number, duracao: number): readonly Voz[] {
  return [
    { fonte: 'ruido', inicio, ataque: 0.001, duracao: 0.05, pico: pico * 0.7, filtro: { tipo: 'bandpass', hz: hz * 5, q: 1.4 } },
    { fonte: 'osc', forma: 'triangle', hzIni: hz, hzFim: hz * 0.97, inicio, ataque: 0.002, duracao, pico: pico * 0.5 },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 2.76, inicio, ataque: 0.001, duracao: duracao * 0.6, pico: pico * 0.26 },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 5.4, inicio, ataque: 0.001, duracao: duracao * 0.3, pico: pico * 0.12 },
  ]
}

function gradeSobe(s: number): readonly Voz[] {
  const puxoes = Array.from({ length: PUXOES }, (_, i) => ferro((s * (i + 0.12)) / PUXOES, 310 + (i % 2) * 36, 0.09, 0.09)).flat()
  return [
    { fonte: 'ruido', inicio: 0, ataque: s * 0.15, sustentar: s * 0.6, duracao: s, pico: 0.075, filtro: { tipo: 'bandpass', hz: 190, q: 0.8 } },
    { fonte: 'osc', forma: 'sine', hzIni: 52, hzFim: 66, inicio: 0, ataque: 0.12, sustentar: s * 0.6, duracao: s, pico: 0.09 },
    ...puxoes,
    ...ferro(s * 0.97, 150, 0.16, 0.34),
  ]
}

function gradeCai(s: number): readonly Voz[] {
  const bate = s * BATE_EM
  return [
    { fonte: 'ruido', inicio: 0, ataque: bate * 0.8, duracao: bate, pico: 0.1, filtro: { tipo: 'bandpass', hz: 620, q: 0.9 } },
    { fonte: 'osc', forma: 'sine', hzIni: 74, hzFim: 40, inicio: bate, ataque: 0.002, duracao: 0.36, pico: 0.3 },
    { fonte: 'ruido', inicio: bate, ataque: 0.001, duracao: 0.16, pico: 0.17, filtro: { tipo: 'lowpass', hz: 520 } },
    ...ferro(bate, 176, 0.24, 0.62),
    ...ferro(s, 214, 0.07, 0.24),
  ]
}

function portaAbre(s: number): readonly Voz[] {
  return [
    ...ferro(0, 620, 0.1, 0.07),
    { fonte: 'osc', forma: 'sawtooth', hzIni: 360, hzFim: 540, inicio: 0.07, ataque: s * 0.2, duracao: s * 0.75, pico: 0.028, vibrato: { hz: 17, profundidade: 26 }, filtro: { tipo: 'bandpass', hz: 1500, q: 3 } },
    { fonte: 'ruido', inicio: 0.07, ataque: s * 0.2, duracao: s * 0.7, pico: 0.03, filtro: { tipo: 'bandpass', hz: 2100, q: 4 } },
  ]
}

function portaFecha(s: number): readonly Voz[] {
  return [
    { fonte: 'osc', forma: 'sawtooth', hzIni: 520, hzFim: 370, inicio: 0, ataque: s * 0.3, duracao: s * 0.85, pico: 0.024, vibrato: { hz: 15, profundidade: 22 }, filtro: { tipo: 'bandpass', hz: 1400, q: 3 } },
    ...ferro(s * 0.94, 236, 0.2, 0.42),
    ...ferro(s * 0.94 + 0.13, 640, 0.08, 0.06),
  ]
}

/** A grade no trilho: o ronco do ferro correndo, mais forte onde ela anda mais depressa, os roletes, e a batida no fim. */
function gradeCorre(s: number, batida: readonly Voz[]): readonly Voz[] {
  const roletes = Array.from({ length: 7 }, (_, i) => ferro(s * (0.1 + i * 0.11), 420 + (i % 3) * 52, 0.045, 0.06)).flat()
  return [
    { fonte: 'ruido', inicio: 0, ataque: s * 0.25, sustentar: s * 0.3, duracao: s, pico: 0.085, filtro: { tipo: 'bandpass', hz: 480, q: 0.9 } },
    { fonte: 'osc', forma: 'sine', hzIni: 88, hzFim: 96, inicio: 0, ataque: s * 0.25, sustentar: s * 0.3, duracao: s, pico: 0.06 },
    ...roletes,
    ...batida,
  ]
}

/** Um gemido de madeira grossa, que cede devagar. */
const madeira = (inicio: number, duracao: number, hz: number, pico: number): Voz => ({
  fonte: 'osc', forma: 'sawtooth', hzIni: hz, hzFim: hz * 1.4, inicio, ataque: duracao * 0.3, duracao, pico, vibrato: { hz: 11, profundidade: hz * 0.12 }, filtro: { tipo: 'bandpass', hz: hz * 4, q: 3 },
})

/** A ponte desce: a corrente corre cada vez mais depressa, a madeira geme, e o tabuleiro bate na margem e assenta. */
function ponteDesce(s: number): readonly Voz[] {
  const bate = s * PONTE_BATE_EM
  // Os elos passam no ritmo da queda: a posição é o quadrado do tempo, então cada elo chega na raiz dela.
  const elos = Array.from({ length: 14 }, (_, i) => ferro(bate * Math.sqrt((i + 0.6) / 14.6), 380 + (i % 3) * 44, 0.05 + 0.004 * i, 0.05)).flat()
  return [
    ...elos,
    { fonte: 'ruido', inicio: 0, ataque: bate * 0.85, duracao: bate, pico: 0.09, filtro: { tipo: 'bandpass', hz: 420, q: 0.8 } },
    madeira(s * 0.08, s * 0.5, 96, 0.05),
    { fonte: 'osc', forma: 'sine', hzIni: 68, hzFim: 34, inicio: bate, ataque: 0.002, duracao: 0.55, pico: 0.34 },
    { fonte: 'ruido', inicio: bate, ataque: 0.001, duracao: 0.24, pico: 0.2, filtro: { tipo: 'lowpass', hz: 380 } },
    ...ferro(bate + 0.03, 130, 0.12, 0.4),
    { fonte: 'osc', forma: 'sine', hzIni: 54, hzFim: 38, inicio: s * 0.985, ataque: 0.002, duracao: 0.2, pico: 0.08 },
  ]
}

/** A ponte sobe aos puxões da corrente, com a madeira gemendo, e encosta no batente de pedra. */
function ponteSobe(s: number): readonly Voz[] {
  const puxoes = Array.from({ length: PUXOES }, (_, i) => ferro((s * (i + 0.12)) / PUXOES, 250 + (i % 2) * 30, 0.1, 0.12)).flat()
  return [
    { fonte: 'osc', forma: 'sine', hzIni: 46, hzFim: 58, inicio: 0, ataque: 0.14, sustentar: s * 0.65, duracao: s, pico: 0.09 },
    { fonte: 'ruido', inicio: 0, ataque: s * 0.12, sustentar: s * 0.65, duracao: s, pico: 0.06, filtro: { tipo: 'bandpass', hz: 210, q: 0.8 } },
    ...puxoes,
    madeira(s * 0.1, s * 0.3, 84, 0.05),
    madeira(s * 0.55, s * 0.32, 104, 0.05),
    { fonte: 'osc', forma: 'sine', hzIni: 72, hzFim: 44, inicio: s * 0.97, ataque: 0.002, duracao: 0.26, pico: 0.18 },
  ]
}

/** A cancela: o zumbido do motor enquanto o braço anda, e o clique da trava no fim. */
const motorDaCancela = (s: number): readonly Voz[] => [
  { fonte: 'osc', forma: 'triangle', hzIni: 112, hzFim: 124, inicio: 0, ataque: 0.08, sustentar: s * 0.7, duracao: s * 0.96, pico: 0.05 },
  { fonte: 'ruido', inicio: 0, ataque: 0.08, sustentar: s * 0.7, duracao: s * 0.96, pico: 0.028, filtro: { tipo: 'bandpass', hz: 900, q: 1.6 } },
  ...ferro(s * 0.96, 520, 0.1, 0.08),
]

/** O sino da passagem de nível: duas notas que se revezam enquanto o braço anda. */
const BATIDAS_DO_SINO_POR_SEGUNDO = 4
const sinoDoTrem = (s: number): readonly Voz[] =>
  Array.from({ length: Math.max(2, Math.round(s * BATIDAS_DO_SINO_POR_SEGUNDO)) }, (_, i): readonly Voz[] => {
    const [inicio, hz] = [i / BATIDAS_DO_SINO_POR_SEGUNDO, i % 2 === 0 ? 740 : 622]
    return [
      { fonte: 'osc', forma: 'sine', hzIni: hz, inicio, ataque: 0.003, duracao: 0.34, pico: 0.11 },
      { fonte: 'osc', forma: 'sine', hzIni: hz * 2.4, inicio, ataque: 0.002, duracao: 0.16, pico: 0.04 },
    ]
  }).flat()

/** A placa de pedra: a laje raspa na moldura e bate no fundo da cova. Na volta, só o raspão e um toque. */
const placaDesce = (s: number): readonly Voz[] => [
  { fonte: 'ruido', inicio: 0, ataque: 0.01, duracao: s, pico: 0.13, filtro: { tipo: 'bandpass', hz: 760, q: 0.9 } },
  { fonte: 'osc', forma: 'sine', hzIni: 104, hzFim: 48, inicio: s * 0.8, ataque: 0.002, duracao: 0.16, pico: 0.28 },
  { fonte: 'ruido', inicio: s * 0.8, ataque: 0.001, duracao: 0.07, pico: 0.12, filtro: { tipo: 'lowpass', hz: 460 } },
]
const placaVolta = (s: number): readonly Voz[] => [
  { fonte: 'ruido', inicio: 0, ataque: s * 0.3, duracao: s, pico: 0.09, filtro: { tipo: 'bandpass', hz: 900, q: 0.9 } },
  { fonte: 'osc', forma: 'sine', hzIni: 132, hzFim: 88, inicio: s * 0.9, ataque: 0.002, duracao: 0.08, pico: 0.1 },
]

const RECEITAS: Readonly<Record<JeitoDaFolha, { readonly abrir: (s: number) => readonly Voz[]; readonly fechar: (s: number) => readonly Voz[] }>> = {
  sobe: { abrir: gradeSobe, fechar: gradeCai },
  gira: { abrir: portaAbre, fechar: portaFecha },
  // Aberta, ela encosta dentro do batente; fechada, bate no do outro lado e a tranca cai.
  corre: { abrir: (s) => gradeCorre(s, ferro(s * 0.96, 240, 0.12, 0.26)), fechar: (s) => gradeCorre(s, [...ferro(s * 0.95, 196, 0.22, 0.46), ...ferro(s * 0.95 + 0.12, 610, 0.08, 0.07)]) },
  ponte: { abrir: ponteDesce, fechar: ponteSobe },
  cancela: { abrir: motorDaCancela, fechar: motorDaCancela },
  cancelaDeTrem: { abrir: motorDaCancela, fechar: (s) => [...motorDaCancela(s), ...sinoDoTrem(s)] },
  afunda: { abrir: placaDesce, fechar: placaVolta },
  // A de metal: a chapa estala ao descer e a mola a devolve num clique mais agudo.
  afundaDeMetal: { abrir: (s) => [...ferro(0, 560, 0.08, 0.05), ...ferro(s * 0.8, 230, 0.2, 0.16)], fechar: (s) => ferro(s * 0.85, 690, 0.11, 0.09) },
}

export const receitaDaPassagem = (jeito: JeitoDaFolha, abrir: boolean, segundos: number): readonly Voz[] => RECEITAS[jeito][abrir ? 'abrir' : 'fechar'](segundos)

/** Toca o movimento da peça agora. `forca` é a que o mestre deu a ela, de 0 a 1. */
export function tocarPassagem(jeito: JeitoDaFolha, abrir: boolean, segundos: number, forca: number): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (forca <= 0 || estaCalado(preferencia)) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  return tocarReceita(saida, receitaDaPassagem(jeito, abrir, segundos), preferencia.volume * forca)
}
