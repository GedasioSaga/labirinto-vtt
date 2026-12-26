/**
 * O SOM DO CAÇA-NÍQUEIS, sintetizado em WebAudio como o da pesca: alavanca, rolos correndo, a batida de cada parada, a espera do
 * último rolo e a festa do tamanho do prêmio. Todo nó recebe o contexto e o destino por parâmetro: a prova renderiza os mesmos
 * sons fora do tempo real.
 */
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import { envelope, filtro, fonteRuido, mtof, tom, vca } from '../pesca/som'

/** Ganho do barramento: os efeitos saem baixos, e a soma de uma festa grande não passa de 0 dB. */
export const GANHO_DO_CASSINO = 0.9

type Ctx = BaseAudioContext

/** Uma pancada curta: corpo grave que cai e um estalo de metal. */
function pancada(ctx: Ctx, out: AudioNode, t: number, { corpo, forca, metal }: { corpo: number; forca: number; metal: number }): void {
  const o = tom(ctx, out, 'sine', corpo, t, 0.55 * forca, 0.004, 0.13)
  o.frequency.setValueAtTime(corpo * 1.7, t)
  o.frequency.exponentialRampToValueAtTime(corpo, t + 0.05)
  const estalo = vca(ctx)
  envelope(estalo.gain, t, 0.32 * forca, 0.002, 0.045)
  fonteRuido(ctx, t, 0.08).connect(filtro(ctx, 'bandpass', 2100, 1.6)).connect(estalo).connect(out)
  tom(ctx, out, 'triangle', metal, t, 0.05 * forca, 0.003, 0.09)
}

/** Um sininho de duas parciais. */
function sininho(ctx: Ctx, out: AudioNode, nota: number, t: number, forca = 1, dura = 0.5): void {
  const f = mtof(nota)
  tom(ctx, out, 'triangle', f, t, 0.13 * forca, 0.004, dura)
  tom(ctx, out, 'sine', f * 2.756, t, 0.045 * forca, 0.003, dura * 0.4)
}

/** A alavanca descendo: a catraca, dente por dente. */
export function denteDaAlavanca(ctx: Ctx, out: AudioNode, t: number): void {
  const g = vca(ctx)
  envelope(g.gain, t, 0.2, 0.001, 0.022)
  fonteRuido(ctx, t, 0.05).connect(filtro(ctx, 'bandpass', 3200, 3)).connect(g).connect(out)
}

/** A alavanca bateu no fundo, ou o botão desceu. */
export function puxou(ctx: Ctx, out: AudioNode, t: number): void {
  pancada(ctx, out, t, { corpo: 92, forca: 1, metal: 310 })
}

/** Os rolos correndo: um chocalho baixo na batida dos símbolos. Devolve como calar. */
export function rolando(ctx: Ctx, out: AudioNode, t: number, duraNoMaximoS = 20): (quando: number) => void {
  const volume = vca(ctx)
  volume.gain.setValueAtTime(0.0001, t)
  volume.gain.exponentialRampToValueAtTime(0.085, t + 0.16)
  const batida = ctx.createOscillator()
  batida.type = 'square'
  batida.frequency.value = 21
  const quanto = ctx.createGain()
  quanto.gain.value = 0.5
  const pulsa = ctx.createGain()
  pulsa.gain.value = 0.5
  batida.connect(filtro(ctx, 'lowpass', 160)).connect(quanto).connect(pulsa.gain)
  const n = fonteRuido(ctx, t, duraNoMaximoS)
  n.connect(filtro(ctx, 'bandpass', 1150, 0.9)).connect(pulsa).connect(volume).connect(out)
  batida.start(t)
  batida.stop(t + duraNoMaximoS)
  return (quando) => {
    volume.gain.cancelScheduledValues(quando)
    volume.gain.setTargetAtTime(0, quando, 0.03)
    n.stop(quando + 0.2)
    batida.stop(quando + 0.2)
  }
}

/** O rolo `i` bateu no lugar: cada um meio tom acima do anterior. */
export function parouORolo(ctx: Ctx, out: AudioNode, i: number, t: number): void {
  pancada(ctx, out, t, { corpo: 118 * Math.pow(2, i / 9), forca: 0.8, metal: 480 * Math.pow(2, i / 7) })
}

/** Falta só o último rolo e ele ainda pode dar o prêmio grande: a nota sobe até a parada. */
export function suspense(ctx: Ctx, out: AudioNode, t: number, dura: number): void {
  for (const [f, forca] of [[220, 0.06], [331, 0.035]] as const) {
    const o = tom(ctx, out, 'sawtooth', f, t, forca, dura * 0.92, dura * 0.08 + 0.02, 900)
    o.frequency.setValueAtTime(f, t)
    o.frequency.linearRampToValueAtTime(f * 1.6, t + dura)
  }
}

/** Uma ficha caindo na bandeja. */
export function ficha(ctx: Ctx, out: AudioNode, t: number, forca = 1): void {
  const f = 2300 + 900 * Math.abs(Math.sin(t * 91.7))
  tom(ctx, out, 'triangle', f, t, 0.07 * forca, 0.001, 0.07)
  tom(ctx, out, 'sine', f * 1.51, t, 0.04 * forca, 0.001, 0.11)
}

/** Quanto dura cada festa, em ms. A tela usa o mesmo número. */
export const FESTA_MS: Readonly<Record<TamanhoDaFesta, number>> = { nada: 0, devolveu: 0, pequeno: 700, bom: 1400, otimo: 2600, grande: 4600 }

const ACORDE: readonly number[] = [72, 76, 79, 84]

/** O prêmio maior também soa mais alto: a batida do rolo não pode cobrir a festa. */
const VOLUME_DA_FESTA = { bom: 1.2, otimo: 1.6, grande: 2 } as const

/** A festa: duas notas no pequeno, o acorde no bom, a subida com fichas no ótimo, e no grande a fanfarra que cresce até o fim. */
export function festa(ctx: Ctx, saida: AudioNode, tamanho: TamanhoDaFesta, t: number): void {
  if (tamanho === 'nada' || tamanho === 'devolveu') return
  if (tamanho === 'pequeno') {
    sininho(ctx, saida, 79, t)
    sininho(ctx, saida, 84, t + 0.09)
    return
  }
  const out = ctx.createGain()
  out.gain.value = VOLUME_DA_FESTA[tamanho]
  out.connect(saida)
  const voltas = tamanho === 'bom' ? 1 : tamanho === 'otimo' ? 2 : 4
  for (let volta = 0; volta < voltas; volta++) {
    ACORDE.forEach((nota, i) => sininho(ctx, out, nota + volta * 2, t + volta * 0.52 + i * 0.1, 1, 0.55))
  }
  const fim = t + voltas * 0.52
  for (const nota of ACORDE) sininho(ctx, out, nota + (voltas - 1) * 2, fim, 0.8, tamanho === 'grande' ? 1.9 : 0.9)
  if (tamanho === 'bom') return
  const chuva = (FESTA_MS[tamanho] / 1000) * 0.72
  const quantas = Math.round(chuva * 13)
  for (let i = 0; i < quantas; i++) ficha(ctx, out, t + 0.25 + (chuva * i) / quantas + 0.02 * Math.sin(i * 7.3), 0.75)
  if (tamanho !== 'grande') return
  // Os metais por baixo, só no prêmio grande.
  for (const [i, nota] of [48, 53, 55, 60].entries()) tom(ctx, out, 'sawtooth', mtof(nota), t + i * 0.52, 0.09, 0.04, i === 3 ? 1.7 : 0.5, 1100)
}

/** O baú destranca e abre. */
export function abriuOBau(ctx: Ctx, out: AudioNode, t: number): void {
  for (let i = 0; i < 5; i++) denteDaAlavanca(ctx, out, t + i * 0.16)
  pancada(ctx, out, t + 0.95, { corpo: 80, forca: 0.9, metal: 260 })
  for (let i = 0; i < 9; i++) sininho(ctx, out, 84 + (i % 5) * 2, t + 1.05 + i * 0.05, 0.5, 0.35)
}

/** Não dá: faltam fichas, ou o mestre recusou. */
export function negado(ctx: Ctx, out: AudioNode, t: number): void {
  tom(ctx, out, 'triangle', 196, t, 0.16, 0.005, 0.12, 700)
  tom(ctx, out, 'triangle', 165, t + 0.11, 0.16, 0.005, 0.16, 700)
}
