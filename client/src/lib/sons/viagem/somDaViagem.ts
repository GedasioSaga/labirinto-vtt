/**
 * O SOM DA VIAGEM (27/12/2026): dentro do veículo que anda, um laço baixo (`lacosDaViagem.ts`) que cresce no arranque, afina
 * com o ritmo e some na freada. Segue os "Efeitos de sala" de cada um (`somStore`), sem botão novo; o mestre escolhe a força
 * no painel do veículo. Antes do primeiro gesto o navegador não deixa tocar: começa quando o áudio rodar.
 */
import type { FamiliaDoFundo } from '../../../regras/fundoDaCena'
import { FORCA_DO_RITMO, TEMPO_DA_MUDANCA_S } from '../../../regras/movimentoDoFundo'
import type { ViagemDaCena } from '../../../regras/veiculo/viagem'
import { estaCalado, preferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import { quandoOAudioRodar } from '../contexto'
import { saidaReal } from '../somDaChuva'
import { fazerLacoDaViagem, TAXA_DOS_LACOS } from './lacosDaViagem'

/** O volume do laço com a barra "Som" em 100 e o veículo no rápido, antes do volume da mesa. */
export const VOLUME_A_100 = 0.68
/** Quanto do volume e da afinação sobra no ritmo mais baixo: devagar é mais baixo e mais grave. */
const VOLUME_PARADO = 0.55
const AFINACAO_PARADO = 0.7

/** O arranque e a freada duram o mesmo que os do fundo: a curva chega a 95% em três destes. */
const RAMPA_S = TEMPO_DA_MUDANCA_S / 3
/** Depois disto a rampa já é silêncio, e o laço para de tocar. */
const SUMIU_S = RAMPA_S * 7

export interface SomDaViagem {
  /** O que a cena sente agora (`null` = parado) e em que chão o veículo anda. */
  atualizar: (viagem: Pick<ViagemDaCena, 'ritmo' | 'som'> | null, familia: FamiliaDoFundo) => void
  destruir: () => void
}

interface Voz {
  readonly familia: FamiliaDoFundo
  readonly ctx: BaseAudioContext
  readonly fonte: AudioBufferSourceNode
  readonly ganho: GainNode
}

const entre = (parado: number, ritmo: number): number => parado + (1 - parado) * ritmo

const prontos = new Map<FamiliaDoFundo, Promise<Float32Array>>()
/** Uma camada por tarefa: feito de uma vez, o laço seguraria a tela no arranque. */
async function fazer(familia: FamiliaDoFundo): Promise<Float32Array> {
  const camadas = fazerLacoDaViagem(familia, TAXA_DOS_LACOS)
  for (;;) {
    const { done, value } = camadas.next()
    if (done === true) return value
    await new Promise((pronto) => setTimeout(pronto, 0))
  }
}
function lacoPronto(familia: FamiliaDoFundo): Promise<Float32Array> {
  const jaPedido = prontos.get(familia) ?? fazer(familia)
  prontos.set(familia, jaPedido)
  return jaPedido
}

export function criarSomDaViagem(): SomDaViagem {
  let viagem: Pick<ViagemDaCena, 'ritmo' | 'som'> | null = null
  let familia: FamiliaDoFundo = 'terra'
  let voz: Voz | null = null
  let destruido = false

  function volume(): number {
    const preferencia = preferenciaDoCanal('sala')
    if (viagem === null || estaCalado(preferencia)) return 0
    return (viagem.som / 100) * VOLUME_A_100 * entre(VOLUME_PARADO, FORCA_DO_RITMO[viagem.ritmo]) * preferencia.volume
  }

  /** A freada: baixa, engrossa e some; o laço para sozinho depois. */
  function calar(): void {
    if (voz === null) return
    const { ctx, fonte, ganho } = voz
    voz = null
    ganho.gain.setTargetAtTime(0, ctx.currentTime, RAMPA_S)
    fonte.playbackRate.setTargetAtTime(AFINACAO_PARADO, ctx.currentTime, RAMPA_S)
    fonte.stop(ctx.currentTime + SUMIU_S)
    fonte.onended = () => ganho.disconnect()
  }

  function tocar(laco: Float32Array, { ctx, mestre }: { ctx: BaseAudioContext; mestre: AudioNode }): Voz {
    // Meio laço à frente no outro ouvido: o som abre para os lados.
    const total = laco.length
    const meio = total >> 1
    const buffer = ctx.createBuffer(2, total, TAXA_DOS_LACOS)
    const [esquerda, direita] = [buffer.getChannelData(0), buffer.getChannelData(1)]
    esquerda.set(laco)
    direita.set(laco.subarray(meio))
    direita.set(laco.subarray(0, meio), total - meio)
    const fonte = ctx.createBufferSource()
    fonte.buffer = buffer
    fonte.loop = true
    fonte.playbackRate.value = AFINACAO_PARADO
    const ganho = ctx.createGain()
    ganho.gain.value = 0
    fonte.connect(ganho)
    ganho.connect(mestre)
    fonte.start()
    return { familia, ctx, fonte, ganho }
  }

  async function aplicar(): Promise<void> {
    if (volume() <= 0) return calar()
    if (voz?.familia !== familia) {
      const pedida = familia
      const laco = await lacoPronto(pedida)
      // Enquanto o laço ficava pronto, o veículo parou, mudou de fundo, ou a tela fechou.
      if (destruido || pedida !== familia || volume() <= 0) return
      const saida = saidaReal()
      if (saida === null) return
      if (voz?.familia !== familia) {
        calar()
        voz = tocar(laco, saida)
      }
    }
    if (voz === null || viagem === null) return
    const agora = voz.ctx.currentTime
    voz.ganho.gain.setTargetAtTime(volume(), agora, RAMPA_S)
    voz.fonte.playbackRate.setTargetAtTime(entre(AFINACAO_PARADO, FORCA_DO_RITMO[viagem.ritmo]), agora, RAMPA_S)
  }

  const acertar = (): void => void aplicar()
  const pararDeOuvirAMesa = useSomStore.subscribe(acertar)
  const pararDeEsperar = quandoOAudioRodar(acertar)

  return {
    atualizar(nova, daFamilia) {
      viagem = nova
      familia = daFamilia
      acertar()
    },
    destruir() {
      destruido = true
      pararDeOuvirAMesa()
      pararDeEsperar()
      calar()
    },
  }
}
