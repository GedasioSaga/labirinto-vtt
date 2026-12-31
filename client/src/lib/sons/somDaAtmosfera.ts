/**
 * O SOM DA ATMOSFERA (31/12/2026), feito na hora, sem arquivo: o vento em rajadas, o chiado da areia e da neve, o zumbido da fábrica com a batida
 * ao longe, e o trovão, que chega depois do clarão. A chuva tem o som dela (`somDaChuva.ts`). Dentro de casa e na caverna tudo passa por um
 * abafador. Segue o volume e o mudo de "sala" de cada um; antes do primeiro gesto o navegador não deixa tocar.
 *
 * `montarSomDaAtmosfera` só conhece Web Audio: a mesma montagem toca na mesa e grava o `.wav` da prova num `OfflineAudioContext`.
 */
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { estaCalado, preferenciaDoCanal, useSomStore } from '../../stores/somStore'
import { quandoOAudioRodar } from './contexto'
import { ruidoRosa, saidaReal } from './somDaChuva'

const VOLUME = { vento: 0.34, chiado: 0.075, zumbido: 0.16, batida: 0.3, trovao: 0.62 } as const
const ABAFADO = { hz: 500, volume: 0.35 } as const
const ABERTO_HZ = 18000
const RAMPA_S = 0.4
const LACO_S = 7
const BATIDA_S = 2.6

/** O que soa, de 0 a 1 cada um. */
export interface NiveisDoSom {
  readonly vento: number
  readonly chiado: number
  readonly zumbido: number
}

/** Quanto cada camada soa. Exportado para medir o som fora da tela. */
export const niveisDe = (n: Pick<NumerosDaAtmosfera, 'som' | 'areia' | 'neve' | 'brancura' | 'fumacaAlta'>, vento: number): NiveisDoSom => ({
  vento: n.som * (0.18 + 0.82 * vento),
  chiado: n.som * Math.max(n.areia, n.neve * 0.6, n.brancura * 0.6) * (0.35 + 0.65 * vento),
  zumbido: n.som * n.fumacaAlta,
})

export interface SomMontado {
  /** `quando` em segundos do contexto. */
  niveis: (n: NiveisDoSom, quando: number) => void
  volume: (v: number, quando: number) => void
  abafar: (quanto: number, quando: number) => void
  trovao: (forca: number, quando: number) => void
  desligar: () => void
}

export function montarSomDaAtmosfera(ctx: BaseAudioContext, saida: AudioNode): SomMontado {
  const taxa = ctx.sampleRate
  const ganho = (valor: number, para: AudioNode): GainNode => {
    const g = ctx.createGain()
    g.gain.value = valor
    g.connect(para)
    return g
  }
  const filtro = (type: BiquadFilterType, hz: number, q: number, para: AudioNode): BiquadFilterNode => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.Q.value = q
    f.connect(para)
    return f
  }
  /** Um laço sem emenda: o fim se mistura com o começo. */
  const laco = (segundos: number, encher: (dados: Float32Array) => void): AudioBuffer => {
    const buffer = ctx.createBuffer(1, Math.floor(taxa * segundos), taxa)
    encher(buffer.getChannelData(0))
    return buffer
  }
  const ligados: AudioScheduledSourceNode[] = []
  const tocar = (buffer: AudioBuffer, para: AudioNode): void => {
    const fonte = ctx.createBufferSource()
    fonte.buffer = buffer
    fonte.loop = true
    fonte.connect(para)
    fonte.start()
    ligados.push(fonte)
  }
  /** Um balanço lento em `alvo`: a rajada. */
  const balancar = (hz: number, quanto: number, alvo: AudioParam): void => {
    const o = ctx.createOscillator()
    o.frequency.value = hz
    const g = ctx.createGain()
    g.gain.value = quanto
    o.connect(g)
    g.connect(alvo)
    o.start()
    ligados.push(o)
  }

  const mestre = ganho(0, saida)
  const volumeDeDentro = ganho(1, mestre)
  const porta = filtro('lowpass', ABERTO_HZ, 0.3, volumeDeDentro)
  const rosa = laco(LACO_S, (dados) => {
    const cauda = Math.floor(taxa * 0.5)
    const cru = ruidoRosa(taxa, LACO_S + 0.5)
    for (let i = 0; i < dados.length; i += 1) {
      const k = Math.min(1, i / cauda)
      dados[i] = cru[i] * Math.sqrt(k) + (i < cauda ? cru[dados.length + i] * Math.sqrt(1 - k) : 0)
    }
  })

  const vento = ganho(0, porta)
  const rajada = ganho(0.72, vento)
  const uivo = filtro('bandpass', 420, 0.9, rajada)
  tocar(rosa, uivo)
  tocar(rosa, filtro('lowpass', 240, 0.4, ganho(0.8, rajada)))
  balancar(0.083, 0.2, rajada.gain)
  balancar(0.21, 0.13, rajada.gain)
  balancar(0.061, 150, uivo.frequency)
  balancar(0.17, 90, uivo.frequency)

  const chiado = ganho(0, porta)
  const sopro = ganho(0.75, chiado)
  tocar(rosa, filtro('highpass', 2600, 0.5, filtro('peaking', 5200, 0.8, sopro)))
  balancar(0.13, 0.25, sopro.gain)

  const zumbido = ganho(0, porta)
  const motor = filtro('lowpass', 150, 0.6, ganho(VOLUME.zumbido, zumbido))
  for (const hz of [46, 46.6, 69.2]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = hz
    o.connect(ganho(hz > 60 ? 0.18 : 0.4, motor))
    o.start()
    ligados.push(o)
  }
  // A batida do martelo ao longe: uma forte e uma fraca.
  tocar(laco(BATIDA_S, (dados) => {
    for (const [inicio, forca] of [[0.02, 1], [1.32, 0.5]] as const) {
      const i0 = Math.floor(inicio * taxa)
      for (let i = 0; i < taxa * 0.9 && i0 + i < dados.length; i += 1) {
        const s = i / taxa
        dados[i0 + i] += forca * Math.min(1, s / 0.006) * Math.exp(-s * 9) * Math.sin(2 * Math.PI * (54 + 40 * Math.exp(-s * 26)) * s)
      }
    }
  }), ganho(VOLUME.batida, zumbido))

  const ate = (param: AudioParam, valor: number, quando: number, s = RAMPA_S): void => {
    param.setTargetAtTime(valor, quando, s)
  }
  return {
    niveis(n, quando) {
      ate(vento.gain, n.vento * VOLUME.vento * 3, quando)
      ate(chiado.gain, n.chiado * VOLUME.chiado * 9, quando)
      ate(zumbido.gain, n.zumbido, quando)
    },
    volume: (v, quando) => ate(mestre.gain, v, quando, 0.15),
    abafar(quanto, quando) {
      ate(porta.frequency, ABERTO_HZ * (ABAFADO.hz / ABERTO_HZ) ** quanto, quando, 0.12)
      ate(volumeDeDentro.gain, 1 + (ABAFADO.volume - 1) * quanto, quando, 0.12)
    },
    trovao(forca, quando) {
      const dura = 2.6 + 2.4 * forca
      const buffer = ctx.createBuffer(1, Math.floor(taxa * dura), taxa)
      const dados = buffer.getChannelData(0)
      dados.set(ruidoRosa(taxa, dura).subarray(0, dados.length))
      // O ronco rola: três ou quatro lombadas que se atropelam enquanto ele morre.
      const lombadas = Array.from({ length: 4 }, (_, i) => ({ em: 0.05 + i * (0.35 + Math.random() * 0.45), forte: 1 - i * 0.18 }))
      for (let i = 0; i < dados.length; i += 1) {
        const s = i / taxa
        let envelope = 0
        for (const { em, forte } of lombadas) if (s > em) envelope = Math.max(envelope, forte * Math.min(1, (s - em) / 0.05) * Math.exp((em - s) * 2.4))
        dados[i] *= envelope * Math.min(1, (dura - s) / 0.4)
      }
      const fonte = ctx.createBufferSource()
      fonte.buffer = buffer
      fonte.connect(filtro('lowpass', 90 + 170 * forca, 0.5, ganho(VOLUME.trovao * 5 * forca, porta)))
      fonte.start(quando)
      if (forca < 0.6) return
      // Perto, o ar rasga antes do ronco.
      const estalo = ctx.createBuffer(1, Math.floor(taxa * 0.5), taxa)
      const d = estalo.getChannelData(0)
      const pancadas = [0, 0.045 + Math.random() * 0.03, 0.12 + Math.random() * 0.05]
      for (let i = 0; i < d.length; i += 1) {
        const s = i / taxa
        let envelope = 0
        for (const p of pancadas) if (s >= p) envelope = Math.max(envelope, Math.min(1, (s - p) / 0.002) * Math.exp((p - s) * 26))
        d[i] = (Math.random() * 2 - 1) * envelope
      }
      const rasgo = ctx.createBufferSource()
      rasgo.buffer = estalo
      rasgo.connect(filtro('highpass', 700, 0.4, filtro('lowpass', 5200, 0.4, ganho(VOLUME.trovao * 0.55 * (forca - 0.45), porta))))
      rasgo.start(quando)
    },
    desligar() {
      for (const fonte of ligados) fonte.stop()
      mestre.disconnect()
    },
  }
}

export interface SomDaAtmosfera {
  /** `vento` de 0 a 1. `null` = silêncio. */
  atualizar: (n: NumerosDaAtmosfera | null, vento: number) => void
  abafar: (quanto: number) => void
  /** `atraso` em segundos: o som anda mais devagar que a luz. */
  trovao: (forca: number, atraso: number) => void
  destruir: () => void
}

export function criarSomDaAtmosfera(): SomDaAtmosfera {
  let montado: SomMontado | null = null
  let agora = (): number => 0
  let [n, vento, abafado, destruido]: [NumerosDaAtmosfera | null, number, number, boolean] = [null, 0, 0, false]

  const volumeDaMesa = (): number => {
    const preferencia = preferenciaDoCanal('sala')
    return estaCalado(preferencia) ? 0 : preferencia.volume * (n?.volume ?? 0.7)
  }
  function montar(): SomMontado | null {
    if (montado !== null) return montado
    const saida = saidaReal()
    if (saida === null) return null
    agora = () => saida.ctx.currentTime
    montado = montarSomDaAtmosfera(saida.ctx, saida.mestre)
    montado.abafar(abafado, agora())
    return montado
  }
  function aplicar(): void {
    if (destruido || (montado === null && (n === null || n.som <= 0))) return
    const som = montar()
    if (som === null) return
    som.volume(volumeDaMesa(), agora())
    som.niveis(n === null ? { vento: 0, chiado: 0, zumbido: 0 } : niveisDe(n, vento), agora())
  }
  const parar = [useSomStore.subscribe(aplicar), quandoOAudioRodar(aplicar)]
  return {
    atualizar(novo, ventoAgora) {
      ;[n, vento] = [novo, Math.min(1, Math.max(0, ventoAgora))]
      aplicar()
    },
    abafar(quanto) {
      abafado = quanto
      montado?.abafar(quanto, agora())
    },
    trovao(forca, atraso) {
      if (destruido || volumeDaMesa() <= 0) return
      const som = montar()
      if (som === null) return
      som.volume(volumeDaMesa(), agora())
      som.trovao(forca, agora() + atraso)
    },
    destruir() {
      destruido = true
      for (const p of parar) p()
      montado?.desligar()
      montado = null
    },
  }
}
