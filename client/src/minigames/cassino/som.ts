/**
 * O SOM DO CAÇA-NÍQUEIS, sintetizado em WebAudio como o da pesca: alavanca, rolos correndo, a batida de cada parada, a espera do
 * último rolo e a festa do tamanho do prêmio. Todo nó recebe o contexto e o destino por parâmetro: a prova renderiza os mesmos
 * sons fora do tempo real.
 */
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import { envelope, filtro, fonteRuido, mtof, tom, vca } from '../pesca/som'

/**
 * Ganho do barramento, medido: no volume de fábrica (35%), a máquina girando fica na altura da pesca, do tiro, do baú e da dança
 * (perto de -36 LUFS), e o prêmio grande sobe uns 10 dB acima dela. Quem segura o pico é o limitador, que também sobe o som uns 5 dB.
 */
export const GANHO_DO_CASSINO = 1.5

type Ctx = BaseAudioContext

/** A saída da máquina: o volume, e depois dele um limitador, para o volume alto sair cheio sem estalar. */
export function saidaDoCassino(ctx: Ctx, ganho: number): GainNode {
  const volume = ctx.createGain()
  volume.gain.value = ganho * GANHO_DO_CASSINO
  const limite = ctx.createDynamicsCompressor()
  limite.threshold.value = -9
  limite.knee.value = 4
  limite.ratio.value = 20
  limite.attack.value = 0.001
  limite.release.value = 0.14
  volume.connect(limite).connect(ctx.destination)
  return volume
}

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

const ACORDE: readonly number[] = [72, 76, 79, 84]
/** A escala que a contagem sobe: maior de cinco notas, que não briga com nenhum acorde da festa. */
const DEGRAUS: readonly number[] = [0, 2, 4, 7, 9]

/** Ruído filtrado com volume próprio: o prato, o estouro e o que incha antes dele. */
function sopro(ctx: Ctx, out: AudioNode, t: number, { tipo, f, q, forca, ataque, queda }: { tipo: BiquadFilterType; f: number; q: number; forca: number; ataque: number; queda: number }): void {
  const g = vca(ctx)
  envelope(g.gain, t, forca, ataque, queda)
  fonteRuido(ctx, t, ataque + queda + 0.05).connect(filtro(ctx, tipo, f, q)).connect(g).connect(out)
}

/** Os metais: duas serras quase iguais por nota, abafadas. */
function metais(ctx: Ctx, out: AudioNode, notas: readonly number[], t: number, forca: number, dura: number): void {
  for (const nota of notas) {
    for (const desafina of [-5, 6]) {
      const o = tom(ctx, out, 'sawtooth', mtof(nota), t, forca / 2, 0.025, dura, 1900)
      o.detune.value = desafina
    }
  }
}

/** O momento parado: duas batidas de coração e um sopro que incha até a hora do estouro. O resto cala. */
export function segura(ctx: Ctx, out: AudioNode, t: number, dura: number): void {
  for (const [quando, forca] of [[0.08, 0.5], [0.24, 0.32], [0.5, 0.62], [0.66, 0.4]] as const) tom(ctx, out, 'sine', 54, t + quando * dura, forca, 0.008, 0.16)
  sopro(ctx, out, t + dura * 0.35, { tipo: 'bandpass', f: 2600, q: 0.6, forca: 0.22, ataque: dura * 0.63, queda: 0.03 })
  const sobe = tom(ctx, out, 'triangle', 220, t + dura * 0.35, 0.09, dura * 0.63, 0.04)
  sobe.frequency.setValueAtTime(220, t + dura * 0.35)
  sobe.frequency.exponentialRampToValueAtTime(880, t + dura)
}

/** O estouro do clarão: um grave que despenca, o prato e um acorde de metais. */
function estouro(ctx: Ctx, out: AudioNode, t: number, forca: number): void {
  const grave = tom(ctx, out, 'sine', 44, t, 0.95 * forca, 0.004, 0.95)
  grave.frequency.setValueAtTime(150, t)
  grave.frequency.exponentialRampToValueAtTime(40, t + 0.28)
  sopro(ctx, out, t, { tipo: 'lowpass', f: 900, q: 0.5, forca: 0.6 * forca, ataque: 0.003, queda: 0.32 })
  sopro(ctx, out, t, { tipo: 'highpass', f: 5200, q: 0.5, forca: 0.2 * forca, ataque: 0.004, queda: 1.7 })
  metais(ctx, out, [48, 55, 60, 64, 67], t, 0.13 * forca, 1.1)
}

/** Quanto cada festa pesa. O prêmio maior soa mais alto: a batida do rolo não pode cobrir a festa. */
const PESO = { pequeno: 0.7, bom: 0.9, otimo: 1.15, grande: 1.45 } as const
type ComFesta = keyof typeof PESO
const temFesta = (tamanho: TamanhoDaFesta): tamanho is ComFesta => Object.hasOwn(PESO, tamanho)

function barramento(ctx: Ctx, saida: AudioNode, ganho: number): GainNode {
  const g = ctx.createGain()
  g.gain.value = ganho
  g.connect(saida)
  return g
}

const nada = (): void => undefined

/**
 * O começo da festa e o valor subindo por `contagem` segundos: cada tique mais agudo e mais perto do outro, com as fichas
 * caindo por cima. Devolve como parar no meio, quando ela manda pular.
 */
export function comemora(ctx: Ctx, saida: AudioNode, tamanho: TamanhoDaFesta, t: number, contagem: number): (quando: number) => void {
  if (!temFesta(tamanho)) return nada
  if (tamanho === 'grande' || tamanho === 'otimo') estouro(ctx, barramento(ctx, saida, PESO[tamanho]), t, tamanho === 'grande' ? 1 : 0.5)
  if (contagem <= 0) return nada
  const out = barramento(ctx, saida, PESO[tamanho])
  const tiques = Math.round(contagem * 15)
  for (let i = 0; i < tiques; i++) {
    // A raiz junta os tiques no fim, como o valor, que acelera.
    const s = Math.pow((i + 1) / tiques, 0.72)
    const degrau = Math.floor(s * (tamanho === 'grande' ? 14 : tamanho === 'otimo' ? 9 : 5))
    const nota = 67 + 12 * Math.floor(degrau / DEGRAUS.length) + DEGRAUS[degrau % DEGRAUS.length]
    tom(ctx, out, 'triangle', mtof(nota), t + s * contagem, 0.1 + 0.07 * s, 0.002, 0.075)
    tom(ctx, out, 'square', mtof(nota + 12), t + s * contagem, 0.012 + 0.012 * s, 0.002, 0.04, 5200)
    if (i % 2 === 0) ficha(ctx, out, t + s * contagem + 0.03 + 0.02 * Math.sin(i * 7.3), 0.5 + 0.6 * s)
  }
  if (tamanho === 'grande') {
    // Por baixo, a harmonia anda para cima a cada quarto da contagem, e o rufo cresce até o fecho.
    const passos = [[48, 55, 64], [50, 57, 65], [53, 60, 69], [55, 62, 71]]
    passos.forEach((notas, i) => metais(ctx, out, notas, t + 0.35 + (i * (contagem - 0.35)) / passos.length, 0.045 + 0.02 * i, contagem / passos.length))
    sopro(ctx, out, t + contagem * 0.55, { tipo: 'bandpass', f: 3400, q: 0.5, forca: 0.17, ataque: contagem * 0.44, queda: 0.05 })
  }
  return (quando) => {
    out.gain.cancelScheduledValues(quando)
    out.gain.setTargetAtTime(0, quando, 0.012)
  }
}

/** O valor chegou: duas notas no pequeno, o acorde no bom, e a fanfarra no prêmio grande. */
export function fecho(ctx: Ctx, saida: AudioNode, tamanho: TamanhoDaFesta, t: number): void {
  if (!temFesta(tamanho)) return
  const out = barramento(ctx, saida, PESO[tamanho])
  if (tamanho === 'pequeno') {
    sininho(ctx, out, 79, t)
    sininho(ctx, out, 84, t + 0.09)
    return
  }
  if (tamanho === 'bom') {
    ACORDE.forEach((nota, i) => sininho(ctx, out, nota, t + i * 0.07, 1.1, 0.8))
    return
  }
  if (tamanho === 'otimo') {
    metais(ctx, out, [60, 64, 67, 72], t, 0.12, 1.1)
    ACORDE.forEach((nota, i) => sininho(ctx, out, nota + 5 * (i % 2), t + i * 0.06, 1.2, 1.1))
    for (let i = 0; i < 16; i++) ficha(ctx, out, t + 0.1 + i * 0.075, 0.8)
    return
  }
  // Tá, tá, tá, TAAA: a batida que todo mundo reconhece de longe, e os sinos despencando depois.
  for (const quando of [0, 0.15, 0.3]) metais(ctx, out, [55, 60, 64, 67], t + quando, 0.15, 0.13)
  estouro(ctx, out, t + 0.47, 0.75)
  metais(ctx, out, [48, 55, 60, 64, 67, 72], t + 0.47, 0.17, 2.6)
  for (let i = 0; i < 20; i++) sininho(ctx, out, ACORDE[i % 4] + 12 * (1 + (i % 3) - Math.floor(i / 8)), t + 0.5 + i * 0.085, 0.85 - i * 0.025, 0.9)
  for (let i = 0; i < 44; i++) ficha(ctx, out, t + 0.5 + i * 0.055 + 0.02 * Math.sin(i * 7.3), 1 - i * 0.014)
}

/** Uma máquina festejando no mapa de quem está por perto: o estouro e o fecho, mais curtos, sem a contagem. */
export function festaNoMapa(ctx: Ctx, saida: AudioNode, tamanho: TamanhoDaFesta, t: number): void {
  const out = barramento(ctx, saida, 0.75)
  comemora(ctx, out, tamanho, t, 0)
  fecho(ctx, out, tamanho, t + (tamanho === 'grande' ? 0.7 : 0.1))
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
