/**
 * O SOM DO PACHINKO, por cima do som do cassino (`minigames/cassino/som.ts`): a mola, a bola de aço nos pregos, as bocas e o
 * portão. Todo nó recebe o contexto e o destino por parâmetro, como nos outros: a prova renderiza os mesmos sons fora do tempo real.
 */
import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import { envelope, filtro, fonteRuido, mtof, tom, vca } from '../../pesca/som'

type Ctx = BaseAudioContext

/** Com sessenta bolas batendo, um tique a cada tanto basta: mais perto que isto eles viram chiado. */
export const ENTRE_TIQUES_S = 0.012
/** A batida mais forte da mesa, em mm/s: daqui para cima o tique não cresce. */
export const BATIDA_CHEIA = 900

const TIQUE_S = 0.09
const TIQUES = 6
const tiques = new WeakMap<Ctx, readonly AudioBuffer[]>()

/** Aço batendo em latão: um estalo e três parciais que somem logo. Pronto de antemão: são dezenas por segundo. */
function tiquesProntos(ctx: Ctx): readonly AudioBuffer[] {
  const prontos = tiques.get(ctx)
  if (prontos !== undefined) return prontos
  const sorteio = criarSorteio(77)
  const novos = Array.from({ length: TIQUES }, (_, qual) => {
    const buffer = ctx.createBuffer(1, Math.round(TIQUE_S * ctx.sampleRate), ctx.sampleRate)
    const dados = buffer.getChannelData(0)
    const f = 2050 * Math.pow(2, qual / 9)
    for (let i = 0; i < dados.length; i++) {
      const t = i / ctx.sampleRate
      const estalo = (sorteio() * 2 - 1) * 0.36 * Math.exp(-t * 900)
      const metal = 0.5 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 70) + 0.26 * Math.sin(2 * Math.PI * f * 2.71 * t) * Math.exp(-t * 130) + 0.12 * Math.sin(2 * Math.PI * f * 4.9 * t) * Math.exp(-t * 240)
      dados[i] = (estalo + metal) * Math.min(1, t * 6000)
    }
    return buffer
  })
  tiques.set(ctx, novos)
  return novos
}

/** A bola bateu. `forca` em mm/s; `onde` de 0 (esquerda) a 1 (direita): cada canto da mesa soa um fio diferente. */
export function tique(ctx: Ctx, out: AudioNode, { forca, onde }: { forca: number; onde: number }, volume: number, t: number): void {
  const prontos = tiquesProntos(ctx)
  const cheia = Math.min(1, forca / BATIDA_CHEIA)
  const fonte = ctx.createBufferSource()
  fonte.buffer = prontos[Math.min(prontos.length - 1, Math.floor(onde * prontos.length))]
  // A batida leve soa mais surda, e não só mais baixa.
  fonte.playbackRate.value = 0.82 + 0.3 * cheia
  const g = vca(ctx)
  g.gain.setValueAtTime(0.3 * volume * Math.pow(cheia, 1.3), t)
  fonte.connect(g).connect(out)
  fonte.start(t)
}

/** A mola solta a bola: um baque curto e o fio de aço que vibra, mais agudo com mais força. Baixo: são cem por minuto. */
export function mola(ctx: Ctx, out: AudioNode, forca: number, t: number): void {
  const s = forca / 100
  const baque = tom(ctx, out, 'sine', 84, t, 0.07 + 0.05 * s, 0.002, 0.07)
  baque.frequency.setValueAtTime(150 + 60 * s, t)
  baque.frequency.exponentialRampToValueAtTime(80, t + 0.05)
  const fio = tom(ctx, out, 'triangle', 330 + 240 * s, t, 0.035, 0.002, 0.12, 2400)
  fio.frequency.setValueAtTime(330 + 240 * s, t)
  fio.frequency.exponentialRampToValueAtTime(250 + 160 * s, t + 0.12)
}

/** Caiu numa boca: duas notas que sobem, e a do meio com um corpo por baixo. */
export function naBoca(ctx: Ctx, out: AudioNode, doMeio: boolean, t: number): void {
  const [grave, aguda] = doMeio ? [76, 83] : [71, 74]
  tom(ctx, out, 'triangle', mtof(grave), t, 0.16, 0.002, 0.14)
  tom(ctx, out, 'triangle', mtof(aguda), t + 0.07, 0.17, 0.002, 0.26)
  if (doMeio) tom(ctx, out, 'sine', mtof(52), t, 0.3, 0.003, 0.16)
}

const DEGRAUS: readonly number[] = [0, 2, 4, 7, 9, 12]
/** Na festa, a bola que entra no portão: cada uma um degrau acima, até a sexta fechar o acorde. */
export function noPortao(ctx: Ctx, out: AudioNode, quantas: number, t: number): void {
  const nota = 72 + DEGRAUS[Math.min(DEGRAUS.length, Math.max(1, quantas)) - 1]
  tom(ctx, out, 'triangle', mtof(nota), t, 0.2, 0.002, 0.22)
  tom(ctx, out, 'sine', mtof(nota + 12), t, 0.08, 0.002, 0.3)
  for (let i = 0; i < 3; i++) tom(ctx, out, 'sine', 2600 + 420 * i, t + 0.05 + i * 0.035, 0.05, 0.001, 0.06)
}

/** O portão corre no trilho: abre subindo, fecha descendo. */
export function portao(ctx: Ctx, out: AudioNode, abre: boolean, t: number): void {
  const g = vca(ctx)
  envelope(g.gain, t, 0.24, 0.05, 0.16)
  const corre = filtro(ctx, 'bandpass', 700, 1.2)
  corre.frequency.setValueAtTime(abre ? 500 : 1500, t)
  corre.frequency.exponentialRampToValueAtTime(abre ? 1700 : 480, t + 0.2)
  fonteRuido(ctx, t, 0.26).connect(corre).connect(g).connect(out)
  const bate = tom(ctx, out, 'sine', 96, t + 0.19, 0.24, 0.002, 0.12)
  bate.frequency.setValueAtTime(170, t + 0.19)
  bate.frequency.exponentialRampToValueAtTime(92, t + 0.24)
}
