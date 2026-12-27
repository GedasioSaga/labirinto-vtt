/**
 * O SOM DO KENO, por cima do som do cassino (`minigames/cassino/som.ts`): as bolinhas batendo no globo, a bola que pousa na
 * bandeja, a nota de cada acerto e a dourada. Todo nó recebe o contexto e o destino por parâmetro, como nos outros: a prova
 * renderiza os mesmos sons fora do tempo real.
 */
import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import { envelope, filtro, fonteRuido, mtof, tom, vca } from '../../pesca/som'

type Ctx = BaseAudioContext

const CHOCALHO_S = 1.9
const BATIDAS = 74
const CHOCALHO = 0.42
const SUAVIZA_S = 0.09

const chocalhos = new WeakMap<Ctx, AudioBuffer>()

/** Um pedaço de som que dá a volta: dezenas de batidas secas de plástico, sempre as mesmas, espalhadas ao acaso. */
function chocalho(ctx: Ctx): AudioBuffer {
  const pronto = chocalhos.get(ctx)
  if (pronto !== undefined) return pronto
  const b = ctx.createBuffer(1, Math.round(CHOCALHO_S * ctx.sampleRate), ctx.sampleRate)
  const d = b.getChannelData(0)
  const sorteio = criarSorteio(80)
  for (let i = 0; i < BATIDAS; i++) {
    const comeco = Math.floor(sorteio() * d.length)
    const f = 900 + 1900 * sorteio()
    const forca = 0.15 + 0.5 * Math.pow(sorteio(), 2)
    const dura = Math.round((0.012 + 0.014 * sorteio()) * ctx.sampleRate)
    for (let k = 0; k < dura; k++) d[(comeco + k) % d.length] += forca * Math.exp((-5 * k) / dura) * Math.sin((2 * Math.PI * f * k) / ctx.sampleRate)
  }
  chocalhos.set(ctx, b)
  return b
}

/** As bolinhas rolando no globo. Devolve como mudar a força, de 0 a 1; em 0 elas param de vez. */
export function bolinhas(ctx: Ctx, out: AudioNode, t: number, forca: number): (forca: number, quando: number) => void {
  const volume = vca(ctx)
  volume.gain.setValueAtTime(0, t)
  volume.gain.setTargetAtTime(CHOCALHO * forca, t, SUAVIZA_S)
  const fonte = ctx.createBufferSource()
  fonte.buffer = chocalho(ctx)
  fonte.loop = true
  fonte.connect(filtro(ctx, 'highpass', 500)).connect(volume).connect(out)
  fonte.start(t)
  return (nova, quando) => {
    volume.gain.cancelScheduledValues(quando)
    volume.gain.setTargetAtTime(CHOCALHO * nova, quando, SUAVIZA_S)
    if (nova === 0) fonte.stop(quando + 8 * SUAVIZA_S)
  }
}

/** A bola `i` bateu no berço: um toc de madeira, cada um um fio mais agudo. */
export function tocDaBola(ctx: Ctx, out: AudioNode, i: number, t: number): void {
  const f = 230 * Math.pow(2, i / 26)
  const corpo = tom(ctx, out, 'sine', f, t, 0.5, 0.002, 0.1)
  corpo.frequency.setValueAtTime(f * 1.9, t)
  corpo.frequency.exponentialRampToValueAtTime(f, t + 0.03)
  const estalo = vca(ctx)
  envelope(estalo.gain, t, 0.22, 0.001, 0.02)
  fonteRuido(ctx, t, 0.04).connect(filtro(ctx, 'bandpass', 2600, 1.4)).connect(estalo).connect(out)
}

/** A escala dos acertos: maior de cinco notas, a mesma da contagem dos prêmios. */
const DEGRAUS: readonly number[] = [0, 2, 4, 7, 9]
/** Mais um número dela caiu: cada acerto soa um degrau acima do anterior. */
export function acertou(ctx: Ctx, out: AudioNode, quantos: number, t: number): void {
  const degrau = Math.max(0, quantos - 1)
  const f = mtof(72 + 12 * Math.floor(degrau / DEGRAUS.length) + DEGRAUS[degrau % DEGRAUS.length])
  tom(ctx, out, 'triangle', f, t, 0.24, 0.003, 0.42)
  tom(ctx, out, 'sine', f * 2.756, t, 0.07, 0.002, 0.16)
}

/** A última pousou: um grave que assenta e, se ela é dourada, três sinos por cima. */
export function ultimaPousou(ctx: Ctx, out: AudioNode, dourada: boolean, t: number): void {
  const grave = tom(ctx, out, 'sine', 62, t, 0.6, 0.003, 0.5)
  grave.frequency.setValueAtTime(120, t)
  grave.frequency.exponentialRampToValueAtTime(58, t + 0.16)
  if (dourada) [84, 88, 91].forEach((nota, i) => tom(ctx, out, 'triangle', mtof(nota), t + 0.03 + i * 0.07, 0.15, 0.003, 0.7))
}
