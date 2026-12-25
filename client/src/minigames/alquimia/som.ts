import { limitar, sorteador, type Etapa, type TipoDoEvento } from './sim'

/**
 * SOM: tudo sintetizado, no contexto de áudio que a tela abriu. Som é informação: a rachadura avisa do caroço, o sopro avisa do
 * fogo, o chiado manda parar de despejar. Porte do protótipo aprovado pelo dono (23/12/2026), com os mesmos volumes.
 */

/** O que faz barulho de uma vez: os eventos da etapa, pegar e pôr na bancada, e o frasco que saiu. */
export type SomDaBancada = Exclude<TipoDoEvento, 'soltou'> | 'pega' | 'poe' | 'nada' | 'obra' | 'boa' | 'fraca' | 'borra' | 'enche' | 'encheNovo' | 'estranho' | 'achou'

export interface SomDaAlquimia {
  /** `seguidos` = quantos pingos limpos seguidos: a nota sobe. Nos dois `enche`, quantos segundos o frasco leva para encher. */
  evento(tipo: SomDaBancada, seguidos?: number): void
  /** Os sons contínuos acompanham a etapa: só o volume e o tom mudam. */
  estado(etapa: Etapa): void
  cala(): void
}

interface Continuo { f: BiquadFilterNode; g: GainNode }

export function criarSom(ctx: BaseAudioContext, saida: AudioNode): SomDaAlquimia {
  const mestre = ctx.createGain()
  mestre.gain.value = 2.05
  const teto = ctx.createDynamicsCompressor()
  teto.threshold.value = -14
  teto.ratio.value = 5
  teto.attack.value = 0.004
  teto.release.value = 0.18
  mestre.connect(teto)
  teto.connect(saida)
  const rng = sorteador(77)
  const chiado = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = chiado.getChannelData(0)
  for (let i = 0; i < d.length; i += 1) d[i] = rng() * 2 - 1
  function ruido(freq: number, q: number, tipo: BiquadFilterType): Continuo {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = chiado
    s.loop = true
    f.type = tipo
    f.frequency.value = freq
    f.Q.value = q
    g.gain.value = 0
    s.connect(f)
    f.connect(g)
    g.connect(mestre)
    s.start()
    return { f, g }
  }
  const raspa = ruido(1150, 0.8, 'bandpass')
  const fogo = ruido(240, 0.5, 'lowpass')
  const ferve = ruido(620, 1.2, 'bandpass')
  const silva = ruido(4300, 0.7, 'highpass')
  const roda = ruido(420, 0.9, 'bandpass')
  const fio = ruido(1700, 2.2, 'bandpass')
  const todos = [raspa, fogo, ferve, silva, roda, fio]
  function nota(t: number, f0: number, f1: number, dura: number, vol: number, tipo: OscillatorType = 'sine'): void {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dura)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    o.connect(g)
    g.connect(mestre)
    o.start(t)
    o.stop(t + dura + 0.03)
  }
  function sopro(t: number, freq: number, dura: number, vol: number, tipo: BiquadFilterType = 'bandpass', ataque = 0.01): void {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = chiado
    f.type = tipo
    f.frequency.value = freq
    f.Q.value = 1
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + ataque)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    s.connect(f)
    f.connect(g)
    g.connect(mestre)
    s.start(t, (t * 0.37) % 1)
    s.stop(t + dura + 0.03)
  }
  /** O frasco enchendo: o fio afina enquanto o vidro se completa, e os goles sobem junto. */
  function enchendo(t: number, dura: number, goles: number): void {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = chiado
    f.type = 'bandpass'
    f.Q.value = 2.4
    f.frequency.setValueAtTime(480, t)
    f.frequency.exponentialRampToValueAtTime(1750, t + dura)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.2, t + dura * 0.18)
    g.gain.setValueAtTime(0.2, t + dura * 0.8)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura + 0.06)
    s.connect(f)
    f.connect(g)
    g.connect(mestre)
    s.start(t)
    s.stop(t + dura + 0.1)
    for (let i = 0; i < goles; i += 1) {
      const quando = t + dura * ((i + 0.6) / goles), f0 = 190 * 2 ** ((i / goles) * 1.1)
      nota(quando, f0, f0 * 1.7, 0.085, 0.16)
    }
  }
  const ESCALA = [523, 587, 659, 784, 880, 1047]
  const EVENTOS: Readonly<Record<SomDaBancada, (t: number, n?: number) => void>> = {
    po: (t) => sopro(t, 900, 0.13, 0.2), racha: (t) => { nota(t, 1500, 700, 0.05, 0.2, 'triangle'); sopro(t, 2600, 0.05, 0.22); }, quebrou: (t) => { nota(t, 240, 70, 0.2, 0.42, 'triangle'); sopro(t, 1900, 0.12, 0.4); },
    limpo: (t, seguidos = 1) => { const f = ESCALA[Math.min(5, seguidos - 1)]; nota(t, f * 1.5, f, 0.22, 0.2); }, turvo: (t) => { nota(t, 190, 80, 0.3, 0.34); sopro(t, 380, 0.22, 0.2, 'lowpass'); }, chao: (t) => sopro(t, 1300, 0.05, 0.05),
    avisaFogo: (t) => sopro(t, 2400, 0.42, 0.17, 'highpass', 0.05), labareda: (t) => sopro(t, 340, 0.7, 0.42, 'lowpass', 0.12), derramou: (t) => { sopro(t, 3400, 0.85, 0.3, 'highpass', 0.03); nota(t, 170, 70, 0.3, 0.3); },
    avisaChiado: (t) => { nota(t, 620, 930, 0.24, 0.14, 'triangle'); }, chiado: (t) => sopro(t, 4200, 0.35, 0.2, 'highpass', 0.05), assentou: (t) => nota(t, 700, 470, 0.2, 0.1), talha: (t) => nota(t, 150, 96, 0.16, 0.26, 'triangle'), grumo: (t) => nota(t, 210, 120, 0.09, 0.17), respingo: (t) => sopro(t, 1500, 0.09, 0.15),
    pega: (t) => nota(t, 330, 300, 0.05, 0.07, 'triangle'), poe: (t) => { nota(t, 250, 150, 0.09, 0.18, 'triangle'); sopro(t, 1200, 0.04, 0.09); }, nada: (t) => { nota(t, 260, 170, 0.3, 0.15); sopro(t, 700, 0.35, 0.09, 'lowpass', 0.06); },
    obra: (t) => [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.09, f, f, 0.62, 0.15, 'triangle')), boa: (t) => [523, 659, 784].forEach((f, i) => nota(t + i * 0.09, f, f, 0.45, 0.14, 'triangle')), fraca: (t) => [440, 415].forEach((f, i) => nota(t + i * 0.13, f, f, 0.36, 0.14, 'triangle')), borra: (t) => { nota(t, 200, 92, 0.6, 0.26, 'triangle'); sopro(t, 500, 0.5, 0.15, 'lowpass', 0.05); },
    enche: (t, dura = 0.75) => enchendo(t, dura, 3), encheNovo: (t, dura = 1.5) => enchendo(t + 0.4, dura, 7),
    estranho: (t) => [440, 523, 622].forEach((f, i) => nota(t + i * 0.11, f, f * 1.015, 0.5, 0.13, 'triangle')), achou: (t) => [1047, 1319, 1568, 2093].forEach((f, i) => nota(t + 0.36 + i * 0.07, f, f, 0.5 - i * 0.05, 0.075)),
  }
  const leva = (r: Continuo, v: number, t: number, k = 0.06) => r.g.gain.setTargetAtTime(v, t, k)
  function estado(e: Etapa, t: number): void {
    if (e.tipo === 'moer') {
      leva(raspa, e.esfrega * 0.34, t, 0.03)
      raspa.f.frequency.setTargetAtTime(900 + e.feito * 900, t, 0.1)
    }
    if (e.tipo === 'ferver') {
      leva(fogo, 0.1 + 0.2 * (e.chama - 0.6), t)
      leva(ferve, limitar(e.calor - 0.5, 0, 1) * 0.3, t)
      ferve.f.frequency.setTargetAtTime(560 + e.espuma * 900, t, 0.08)
      leva(silva, e.espuma > 0.6 ? (e.espuma - 0.6) * 0.16 : 0, t)
    }
    if (e.tipo === 'misturar') {
      const f = Math.min(1.5, Math.abs(e.giro))
      leva(roda, f * 0.2, t)
      roda.f.frequency.setTargetAtTime(300 + f * 330, t, 0.08)
      leva(fio, e.despeja > 0.4 && e.cheio < 1 ? 0.13 : 0, t)
      leva(silva, e.chia ? 0.13 : e.avisa * 0.035, t, 0.04)
    }
  }
  return {
    evento: (tipo, seguidos) => EVENTOS[tipo](ctx.currentTime + 0.001, seguidos),
    estado: (etapa) => estado(etapa, ctx.currentTime),
    cala: () => todos.forEach((r) => leva(r, 0, ctx.currentTime, 0.05)),
  }
}
