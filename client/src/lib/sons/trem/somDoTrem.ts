/**
 * O SOM DO TREM (28/12/2026): a roda, o motor e o freio do trem mais perto, e o apito. Segue os "Efeitos de sala" de cada um
 * (`somStore`), sem botão novo; a força de cada um está em "Montar". A TV da mesa traz o volume fixo dela. Parado, o trem não faz som.
 */
import { LADOS } from '../../../regras/ferrovia/aviso'
import { LINHA_DO_CARRO } from '../../../regras/ferrovia/composicao'
import { VELOCIDADE } from '../../../regras/ferrovia/trem'
import { estaCalado, preferenciaDoCanal, type PreferenciaDeSom, useSomStore } from '../../../stores/somStore'
import type { TipoDeVagao } from '../../../types/mapa/trens'
import { quandoOAudioRodar } from '../contexto'
import { saidaReal } from '../somDaChuva'
import { esperarOToque } from '../sonsDosObjetos/esperaDoToque'
import { TAXA_DOS_LACOS } from '../viagem/lacosDaViagem'
import { fazerSomDoTrem, type SomDaMaquina } from './lacosDoTrem'

export interface TremQueSeOuve {
  /** Do ouvido ao vagão mais perto, em casas. */
  longe: number
  /** Casas por segundo, sem sinal. */
  v: number
  /** A força do som escolhida pelo mestre, de 0 a 100. */
  forca: number
  maquina: MaquinaDoTrem
}
/** O motor que se ouve: o do trem de carga ou o do metrô. */
export type MaquinaDoTrem = 'motor' | 'eletrico'
export const maquinaDoCarro = (tipo: TipoDeVagao): MaquinaDoTrem => (LINHA_DO_CARRO[tipo] === 'metro' ? 'eletrico' : 'motor')

export interface SomDoTrem {
  atualizar: (trem: TremQueSeOuve | null) => void
  /** `volume`: de 0 a 1, já com a distância. `lado`: de onde vem (`regras/ferrovia/aviso.ts`); ausente = dos dois ouvidos. */
  apitar: (volume: number, lado?: number) => void
  /** As portas do metrô começaram a abrir, ou a fechar. `volume`: como no apito. */
  mexerNasPortas: (abrindo: boolean, volume: number) => void
  destruir: () => void
}

/** O volume de cada um com tudo no máximo, antes do volume da mesa. */
export const VOLUME_DO_TREM: Readonly<Record<SomDaMaquina, number>> = { roda: 0.85, motor: 0.7, eletrico: 0.6, freio: 0.5, apito: 0.85, engate: 0.8, abrir: 0.6, fechar: 0.6 }
const PERTO = 4
const LONGE = 34
const RAMPA_S = 0.25
/** O apito que vem de um lado ainda chega ao outro ouvido. */
const DE_LADO = 0.85
const SUMIU_S = RAMPA_S * 7
/** Perde mais que isto, em casas por segundo a cada segundo: está freando. */
const FREANDO = 0.6
const LACOS = ['roda', 'motor', 'eletrico', 'freio'] as const
type Laco = (typeof LACOS)[number]

/** De 1, ao lado, a 0. */
export const volumePelaDistancia = (longe: number): number => Math.min(1, Math.max(0, (LONGE - longe) / (LONGE - PERTO))) ** 2

/** Quanto cada laço soa, e em que altura: devagar é mais baixo e mais grave. */
export function misturaDoTrem({ longe, v, forca, maquina }: TremQueSeOuve, freando: boolean): Record<Laco, { volume: number; afinacao: number }> {
  const ritmo = Math.min(1, v / VELOCIDADE.maxima)
  const base = v <= 0 ? 0 : volumePelaDistancia(longe) * (forca / 100)
  return {
    roda: { volume: base * VOLUME_DO_TREM.roda * ritmo ** 0.6, afinacao: 0.5 + 0.55 * ritmo },
    motor: { volume: maquina === 'motor' ? base * VOLUME_DO_TREM.motor * (0.6 + 0.4 * ritmo) : 0, afinacao: 0.8 + 0.4 * ritmo },
    // O elétrico quase cala no devagar e sobe quase uma oitava na corrida.
    eletrico: { volume: maquina === 'eletrico' ? base * VOLUME_DO_TREM.eletrico * (0.45 + 0.55 * ritmo) : 0, afinacao: 0.6 + 0.6 * ritmo },
    freio: { volume: freando ? base * VOLUME_DO_TREM.freio * (0.3 + 0.7 * ritmo) : 0, afinacao: 0.85 + 0.25 * ritmo },
  }
}

const prontos = new Map<SomDaMaquina, Promise<Float32Array>>()
/** Uma camada por tarefa: feitos de uma vez, os sons segurariam a tela no arranque. */
async function fazer(som: SomDaMaquina): Promise<Float32Array> {
  const camadas = fazerSomDoTrem(som)
  for (;;) {
    const { done, value } = camadas.next()
    if (done === true) return value
    await new Promise((pronto) => setTimeout(pronto, 0))
  }
}
function somPronto(som: SomDaMaquina): Promise<Float32Array> {
  const jaPedido = prontos.get(som) ?? fazer(som)
  prontos.set(som, jaPedido)
  return jaPedido
}

interface Voz {
  readonly ctx: BaseAudioContext
  readonly fonte: AudioBufferSourceNode
  readonly ganho: GainNode
}

function soar(onda: Float32Array, { ctx, mestre }: { ctx: BaseAudioContext; mestre: AudioNode }, volume: number, laco: boolean, lado?: number): Voz {
  const buffer = ctx.createBuffer(1, onda.length, TAXA_DOS_LACOS)
  buffer.getChannelData(0).set(onda)
  const [fonte, ganho] = [ctx.createBufferSource(), ctx.createGain()]
  fonte.buffer = buffer
  fonte.loop = laco
  ganho.gain.value = volume
  fonte.connect(ganho)
  const palco = lado === undefined ? null : ctx.createStereoPanner()
  if (palco !== null && lado !== undefined) {
    palco.pan.value = Math.sin((lado / LADOS) * 2 * Math.PI) * DE_LADO
    palco.connect(mestre)
  }
  ganho.connect(palco ?? mestre)
  fonte.onended = () => {
    ganho.disconnect()
    palco?.disconnect()
  }
  fonte.start()
  return { ctx, fonte, ganho }
}

/** `fixa`: a preferência de quem não tem botão de som, no lugar da guardada na página. */
export function criarSomDoTrem(fixa?: PreferenciaDeSom): SomDoTrem {
  let trem: TremQueSeOuve | null = null
  let freando = false
  let mediuEm = 0
  let destruido = false
  const vozes = new Map<Laco, Voz>()
  const pedidos = new Set<Laco>()
  /** Quem é este som na fila da faixinha "Toque para ouvir". */
  const naEspera = {}

  const daMesa = (): number => {
    const preferencia = fixa ?? preferenciaDoCanal('sala')
    return estaCalado(preferencia) ? 0 : preferencia.volume
  }

  function calar(laco: Laco): void {
    const voz = vozes.get(laco)
    if (voz === undefined) return
    vozes.delete(laco)
    const { ctx, fonte, ganho } = voz
    ganho.gain.setTargetAtTime(0, ctx.currentTime, RAMPA_S)
    fonte.stop(ctx.currentTime + SUMIU_S)
  }

  async function abrir(laco: Laco): Promise<void> {
    if (pedidos.has(laco)) return
    pedidos.add(laco)
    const onda = await somPronto(laco)
    pedidos.delete(laco)
    // Enquanto o som ficava pronto, o trem parou ou a tela fechou.
    const saida = destruido || trem === null ? null : saidaReal()
    if (saida === null || vozes.has(laco)) return
    vozes.set(laco, soar(onda, saida, 0, true))
    acertar()
  }

  function acertar(): void {
    const mesa = daMesa()
    const mistura = trem === null || mesa === 0 ? null : misturaDoTrem(trem, freando)
    let seOuve = false
    for (const laco of LACOS) {
      const volume = (mistura?.[laco].volume ?? 0) * mesa
      if (mistura === null || volume <= 0.0005) {
        calar(laco)
        continue
      }
      seOuve = true
      const voz = vozes.get(laco)
      if (voz === undefined) {
        void abrir(laco)
        continue
      }
      voz.ganho.gain.setTargetAtTime(volume, voz.ctx.currentTime, RAMPA_S)
      voz.fonte.playbackRate.setTargetAtTime(mistura[laco].afinacao, voz.ctx.currentTime, RAMPA_S)
    }
    // A TV abre sozinha pelo link, e ninguém toca nela: sem a faixinha ela ficaria muda sem dizer por quê.
    if (fixa !== undefined) esperarOToque(naEspera, seOuve && saidaReal()?.ctx.state !== 'running' ? acertar : null)
  }

  async function bater(som: 'apito' | 'engate' | 'abrir' | 'fechar', volume: number, lado?: number): Promise<void> {
    if (volume * daMesa() <= 0) return
    const onda = await somPronto(som)
    const saida = destruido ? null : saidaReal()
    if (saida !== null) soar(onda, saida, volume * VOLUME_DO_TREM[som] * daMesa(), false, lado)
  }

  const pararDeOuvirAMesa = useSomStore.subscribe(acertar)
  const pararDeEsperar = quandoOAudioRodar(acertar)

  return {
    atualizar(novo) {
      const agora = performance.now()
      const dt = (agora - mediuEm) / 1000
      if (trem !== null && novo !== null && dt > 0) {
        // Os carros do metrô não têm folga entre eles: param sem bater.
        if (trem.v > 0 && novo.v === 0 && novo.maquina === 'motor') void bater('engate', volumePelaDistancia(novo.longe) * (novo.forca / 100))
        freando = (trem.v - novo.v) / dt > FREANDO
      } else freando = false
      mediuEm = agora
      trem = novo
      acertar()
    },
    apitar: (volume, lado) => void bater('apito', volume, lado),
    mexerNasPortas: (abrindo, volume) => void bater(abrindo ? 'abrir' : 'fechar', volume),
    destruir() {
      destruido = true
      pararDeOuvirAMesa()
      pararDeEsperar()
      esperarOToque(naEspera, null)
      for (const laco of LACOS) calar(laco)
    },
  }
}
