/**
 * O SOM DO BINGO, por cima do som do cassino (`minigames/cassino/som.ts`) e do globo do keno (`keno/som.ts`): o sino da bola, o
 * carimbo do dedo, o grito que valeu, o alarme falso e o aperto de quem está por uma. Todo nó recebe o contexto e o destino por
 * parâmetro, como nos outros: a prova renderiza os mesmos sons fora do tempo real.
 */
import { POR_LETRA } from '../../../regras/cassino/bingo/cartela'
import { envelope, filtro, fonteRuido, mtof, tom, vca } from '../../pesca/som'
import { tocDaBola } from '../keno/som'

type Ctx = BaseAudioContext

/** Uma nota por letra: com o tempo dá para saber a coluna sem olhar. */
const NOTA_DA_LETRA = [67, 69, 72, 74, 76] as const
const SEMITOM_DO_BATIDO = 2.756

/** A bola chegou à frente: a madeira do berço e um sino curto, na nota da letra dela. */
export function sinoDaBola(ctx: Ctx, out: AudioNode, numero: number, t: number): void {
  const nota = NOTA_DA_LETRA[Math.floor((numero - 1) / POR_LETRA)]
  tocDaBola(ctx, out, 6, t)
  tom(ctx, out, 'sine', mtof(nota), t + 0.02, 0.24, 0.004, 0.55)
  tom(ctx, out, 'sine', mtof(nota) * SEMITOM_DO_BATIDO, t + 0.02, 0.05, 0.002, 0.18)
}

/** O carimbo no papel: um baque abafado, curto, que não cansa em 75 bolas. */
export function carimbo(ctx: Ctx, out: AudioNode, t: number): void {
  const baque = tom(ctx, out, 'sine', 128, t, 0.34, 0.002, 0.07)
  baque.frequency.exponentialRampToValueAtTime(74, t + 0.05)
  const papel = vca(ctx)
  envelope(papel.gain, t, 0.16, 0.001, 0.035)
  fonteRuido(ctx, t, 0.06).connect(filtro(ctx, 'lowpass', 1500)).connect(papel).connect(out)
}

/** O grito que valeu: a linha é um salto de quinta; o bingo cheio abre o acorde inteiro. */
export function gritoCerto(ctx: Ctx, out: AudioNode, cheio: boolean, t: number): void {
  const notas = cheio ? [67, 71, 74, 79, 83] : [67, 74]
  notas.forEach((nota, i) => {
    const quando = t + i * (cheio ? 0.075 : 0.11)
    tom(ctx, out, 'triangle', mtof(nota), quando, 0.2, 0.006, cheio ? 0.75 : 0.4)
    tom(ctx, out, 'sine', mtof(nota + 12), quando, 0.06, 0.004, 0.3)
  })
}

const TROMBONE = [58, 57, 56, 53] as const
/** Quanto cada nota do trombone dura; a última murcha até morrer. */
const NOTA_S = 0.24
const MURCHA_S = 0.8

/** Alarme falso: o trombone que murcha, com a vara escorregando no fim. */
export function gritoAToa(ctx: Ctx, out: AudioNode, t: number): void {
  TROMBONE.forEach((nota, i) => {
    const ultima = i === TROMBONE.length - 1
    const quando = t + i * NOTA_S
    const dura = ultima ? MURCHA_S : NOTA_S
    const f = mtof(nota - 12)
    const metal = ctx.createOscillator()
    metal.type = 'sawtooth'
    metal.frequency.setValueAtTime(f * 1.03, quando)
    metal.frequency.exponentialRampToValueAtTime(f, quando + 0.05)
    if (ultima) metal.frequency.exponentialRampToValueAtTime(f * 0.79, quando + dura)
    // A campana abre no ataque e fecha: é o que faz o "uá".
    const campana = filtro(ctx, 'lowpass', 380, 2.2)
    campana.frequency.setValueAtTime(380, quando)
    campana.frequency.exponentialRampToValueAtTime(1350, quando + 0.07)
    campana.frequency.exponentialRampToValueAtTime(420, quando + dura)
    const volume = vca(ctx)
    envelope(volume.gain, quando, 0.42, 0.02, dura)
    metal.connect(campana).connect(volume).connect(out)
    metal.start(quando)
    metal.stop(quando + dura + 0.4)
  })
}

/** Falta uma: duas batidas de coração, baixas, a cada bola que não foi a dela. */
export function tensao(ctx: Ctx, out: AudioNode, t: number): void {
  for (const [quando, forca] of [[0, 0.5], [0.19, 0.34]] as const) {
    const peito = tom(ctx, out, 'sine', 92, t + 0.42 + quando, forca, 0.006, 0.16)
    peito.frequency.exponentialRampToValueAtTime(46, t + 0.42 + quando + 0.13)
  }
}
