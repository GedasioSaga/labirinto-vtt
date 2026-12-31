import { estaCalado, preferenciaDoCanal, useSomStore, type PreferenciaDeSom } from '../../../stores/somStore'
import type { SomDoObjeto } from '../../../types/map'
import { idDaRefDeAudio } from '../../midia'
import { agoraDosRitmos } from '../../ritmoDaLuz'
import type { CarregadorDeBytes, MotivoDaRecusa } from '../aoVivo/motor'
import type { VideoDoYoutube } from '../biblioteca'
import { obterSaidaAoVivoDoNavegador, quandoOAudioRodar } from '../contexto'
import { anotarFalhaDoVideo, esquecerFalhaDoVideo } from '../youtube/falhasDoYoutube'
import { abrirMotorDoLugar } from '../youtube/motorDoLugar'
import { videoDaFonte } from '../youtube/refDoYoutube'
import { somProntoDaFonte } from './listaDosProntos'
import { inicioDoLaco, proximoToque, type SomAOuvir } from './mistura'
import { gerarSomPronto } from './prontos'
import { criarYoutubeDoLugar } from './youtubeDoLugar'

/**
 * O TOCADOR DOS SONS DOS OBJETOS (0.6.41): recebe a cada passo a lista de quem se ouve (`mistura.ts`) e cuida das vozes:
 * abre, sobe, desce e fecha sem estalo. Fora do motor dos sons ao vivo de propósito: ele tem o teto de loops do mestre,
 * e um corredor com alarme não pode tomar a vaga da música.
 *
 * O laço entra no ponto da HORA DO MUNDO, e não do começo: o alarme sobe junto com a luz que pulsa, nas duas telas.
 * Antes do primeiro gesto o navegador não deixa tocar; a última lista espera e começa quando o áudio rodar.
 *
 * O som do YouTube não passa pelo Web Audio: quem o toca, um por vez, é `youtubeDoLugar.ts`, com a mesma lista e o mesmo
 * volume.
 */

/** Quanto leva para a voz chegar no volume, e para sumir (constante de tempo, s). */
const SUBIDA_S = 0.12
const DESCIDA_S = 0.22
/** Depois deste tempo calada, a voz fecha. */
const FECHAR_DEPOIS_MS = 1400
/** O Q do corte do agudo: 0,7 é quase o Butterworth, sem pico na frequência do corte. */
const Q_DO_FILTRO = 0.7

export interface SonsDosObjetos {
  /** Quem se ouve agora; lista vazia cala todos. */
  atualizar: (lista: readonly SomAOuvir[]) => void
  destruir: () => void
}

interface Voz {
  som: SomDoObjeto
  ganho: GainNode
  /** O corte do agudo (SOM PELA PORTA): só na voz que pediu `filtroHz`; `null` = sem filtro. */
  filtro: BiquadFilterNode | null
  /** Onde as fontes entram: o filtro, ou direto o ganho. */
  entrada: AudioNode
  fontes: Set<AudioBufferSourceNode>
  alvo: number
  fechada: boolean
  relogio: ReturnType<typeof setTimeout> | null
  fechando: ReturnType<typeof setTimeout> | null
}

/** O trecho escolhido do arquivo, dentro do que ele tem. */
function trecho(som: SomDoObjeto, duracao: number): { de: number; ate: number } {
  const de = Math.min(som.corte?.inicioS ?? 0, Math.max(0, duracao - 0.05))
  const ate = Math.min(som.corte?.fimS ?? duracao, duracao)
  return ate > de ? { de, ate } : { de: 0, ate: duracao }
}

function criarBuffers(carregar: CarregadorDeBytes): (ctx: AudioContext, fonte: string) => Promise<AudioBuffer | null> {
  const guardados = new Map<string, Promise<AudioBuffer | null>>()
  async function buscar(ctx: AudioContext, fonte: string): Promise<AudioBuffer | null> {
    const pronto = somProntoDaFonte(fonte)
    if (pronto !== null) {
      // Numa tarefa só dela: a música da festa leva mais de 100 ms, e junto do quadro que pôs o palco a tela travava.
      await new Promise<void>((seguir) => { setTimeout(seguir, 0) })
      const onda = gerarSomPronto(pronto, ctx.sampleRate)
      const buffer = ctx.createBuffer(1, onda.length, ctx.sampleRate)
      buffer.getChannelData(0).set(onda)
      return buffer
    }
    const id = idDaRefDeAudio(fonte)
    if (id === null) return null
    const bytes = await carregar(id)
    // O decodificador toma o `ArrayBuffer` para si: vai uma cópia.
    return ctx.decodeAudioData(bytes.slice().buffer)
  }
  return (ctx, fonte) => {
    const pedido = guardados.get(fonte)
    if (pedido !== undefined) return pedido
    const novo = buscar(ctx, fonte).catch(() => {
      // O arquivo não veio (a sala recusou, sumiu do disco): o objeto fica calado e o próximo passo que o ouvir pede de novo.
      setTimeout(() => guardados.delete(fonte), 15_000)
      return null
    })
    guardados.set(fonte, novo)
    return novo
  }
}

export interface OpcoesDoTocador {
  /** O volume e o mudo que valem; o padrão é o dos efeitos de sala do aparelho (a TV, sem controle de som, passa o dela). */
  preferencia?: () => PreferenciaDeSom
  /** O vídeo que não tocou: o jogador conta ao mestre. O padrão anota para o painel deste computador (o editor). */
  aoFalharOVideo?: (video: VideoDoYoutube, motivo: MotivoDaRecusa) => void
  /** O vídeo que tocou. O padrão apaga a falha anotada neste computador. */
  aoTocarOVideo?: (video: VideoDoYoutube) => void
}

export function criarSonsDosObjetos(carregar: CarregadorDeBytes, opcoes: OpcoesDoTocador = {}): SonsDosObjetos {
  const buffer = criarBuffers(carregar)
  const vozes = new Map<string, Voz>()
  let ultima: readonly SomAOuvir[] = []
  let videos: readonly SomAOuvir[] = []
  const doYoutube = criarYoutubeDoLugar({
    abrirMotor: abrirMotorDoLugar,
    destravado: () => obterSaidaAoVivoDoNavegador() !== null,
    aoFalhar: opcoes.aoFalharOVideo ?? ((video, motivo) => anotarFalhaDoVideo(video, { motivo, quem: null })),
    aoTocar: opcoes.aoTocarOVideo ?? ((video) => esquecerFalhaDoVideo(video)),
  })
  let geral: { ctx: AudioContext; ganho: GainNode } | null = null
  let destruido = false
  /** O volume da mesa já posto na saída: pedir de novo o mesmo encheria a fila do navegador. */
  let mesaAplicada = -1

  function volumeDaMesa(): number {
    const preferencia = opcoes.preferencia?.() ?? preferenciaDoCanal('sala')
    return estaCalado(preferencia) ? 0 : preferencia.volume
  }

  /** O ganho de todos, ligado à saída dos sons ao vivo (sem o abafador do clima); `null` antes do primeiro gesto. */
  function saida(): { ctx: AudioContext; ganho: GainNode } | null {
    if (geral !== null) return geral
    const doNavegador = obterSaidaAoVivoDoNavegador()
    if (doNavegador === null) return null
    const ganho = doNavegador.ctx.createGain()
    ganho.gain.value = volumeDaMesa()
    ganho.connect(doNavegador.aoVivo)
    geral = { ctx: doNavegador.ctx, ganho }
    return geral
  }

  function soltar(voz: Voz, fonte: AudioBufferSourceNode): void {
    voz.fontes.delete(fonte)
    fonte.disconnect()
  }

  function tocarSemParar(ctx: AudioContext, voz: Voz, som: AudioBuffer): void {
    const { de, ate } = trecho(voz.som, som.duration)
    const fonte = ctx.createBufferSource()
    fonte.buffer = som
    fonte.loop = true
    fonte.loopStart = de
    fonte.loopEnd = ate
    fonte.connect(voz.entrada)
    fonte.onended = () => soltar(voz, fonte)
    voz.fontes.add(fonte)
    fonte.start(0, de + inicioDoLaco(voz.som.fonte, agoraDosRitmos() / 1000, ate - de))
  }

  function tocarDeVezEmQuando(ctx: AudioContext, nome: string, voz: Voz, som: AudioBuffer, aCada: { min: number; max: number }): void {
    const { de, ate } = trecho(voz.som, som.duration)
    const agora = agoraDosRitmos() / 1000
    const quando = proximoToque(nome, aCada, agora)
    voz.relogio = setTimeout(() => {
      if (voz.fechada) return
      // O toque de antes ainda soa (intervalo mais curto que o som): este passa.
      if (voz.fontes.size === 0) {
        const fonte = ctx.createBufferSource()
        fonte.buffer = som
        fonte.connect(voz.entrada)
        fonte.onended = () => soltar(voz, fonte)
        voz.fontes.add(fonte)
        fonte.start(0, de, ate - de)
      }
      tocarDeVezEmQuando(ctx, nome, voz, som, aCada)
    }, Math.max(0, (quando - agora) * 1000))
  }

  function abrir(ctx: AudioContext, entrada: AudioNode, { voz: nome, som, filtroHz }: SomAOuvir): Voz {
    const ganho = ctx.createGain()
    ganho.gain.value = 0
    ganho.connect(entrada)
    let filtro: BiquadFilterNode | null = null
    if (filtroHz !== undefined) {
      filtro = ctx.createBiquadFilter()
      filtro.type = 'lowpass'
      filtro.Q.value = Q_DO_FILTRO
      filtro.frequency.value = filtroHz
      filtro.connect(ganho)
    }
    const voz: Voz = { som, ganho, filtro, entrada: filtro ?? ganho, fontes: new Set(), alvo: 0, fechada: false, relogio: null, fechando: null }
    vozes.set(nome, voz)
    void buffer(ctx, som.fonte).then((pronto) => {
      if (voz.fechada) return
      if (pronto === null) {
        fechar(nome, voz)
        return
      }
      if (som.aCada === undefined) tocarSemParar(ctx, voz, pronto)
      else tocarDeVezEmQuando(ctx, nome, voz, pronto, som.aCada)
    })
    return voz
  }

  function fechar(nome: string, voz: Voz): void {
    voz.fechada = true
    if (voz.relogio !== null) clearTimeout(voz.relogio)
    if (voz.fechando !== null) clearTimeout(voz.fechando)
    for (const fonte of voz.fontes) {
      fonte.onended = null
      fonte.stop()
      fonte.disconnect()
    }
    voz.fontes.clear()
    voz.filtro?.disconnect()
    voz.ganho.disconnect()
    if (vozes.get(nome) === voz) vozes.delete(nome)
  }

  function levar(ctx: AudioContext, voz: Voz, alvo: number): void {
    if (Math.abs(voz.alvo - alvo) < 0.003 && (alvo === 0) === (voz.alvo === 0)) return
    voz.ganho.gain.setTargetAtTime(alvo, ctx.currentTime, alvo > voz.alvo ? SUBIDA_S : DESCIDA_S)
    voz.alvo = alvo
  }

  function aplicar(): void {
    if (destruido) return
    const mesa = volumeDaMesa()
    doYoutube.atualizar(mesa > 0 ? videos : [], mesa)
    // Mudo: ninguém gera onda, baixa arquivo nem gira laço à toa.
    const lista = mesa > 0 ? ultima : []
    if (lista.length === 0 && vozes.size === 0) return
    const onde = saida()
    if (onde === null) return
    const { ctx, ganho } = onde
    if (mesa > 0 && mesa !== mesaAplicada) {
      ganho.gain.setTargetAtTime(mesa, ctx.currentTime, SUBIDA_S)
      mesaAplicada = mesa
    }
    const ouvidas = new Set<string>()
    for (const pedido of lista) {
      ouvidas.add(pedido.voz)
      const voz = vozes.get(pedido.voz) ?? abrir(ctx, ganho, pedido)
      if (voz.fechando !== null) {
        clearTimeout(voz.fechando)
        voz.fechando = null
      }
      // A porta que abre ou fecha: o agudo volta ou some no mesmo ritmo do volume (antes do `levar`, que troca o alvo).
      if (voz.filtro !== null && pedido.filtroHz !== undefined) voz.filtro.frequency.setTargetAtTime(pedido.filtroHz, ctx.currentTime, pedido.ganho > voz.alvo ? SUBIDA_S : DESCIDA_S)
      levar(ctx, voz, pedido.ganho)
    }
    for (const [nome, voz] of vozes) {
      if (ouvidas.has(nome) || voz.fechando !== null) continue
      levar(ctx, voz, 0)
      voz.fechando = setTimeout(() => fechar(nome, voz), FECHAR_DEPOIS_MS)
    }
  }

  const pararDeOuvirAMesa = useSomStore.subscribe(aplicar)
  const pararDeEsperar = quandoOAudioRodar(aplicar)

  return {
    atualizar(lista) {
      videos = lista.filter(({ som }) => videoDaFonte(som.fonte) !== null)
      ultima = videos.length === 0 ? lista : lista.filter(({ som }) => videoDaFonte(som.fonte) === null)
      aplicar()
    },
    destruir() {
      if (destruido) return
      destruido = true
      pararDeOuvirAMesa()
      pararDeEsperar()
      doYoutube.destruir()
      const velho = geral
      geral = null
      if (velho === null) return
      velho.ganho.gain.setTargetAtTime(0, velho.ctx.currentTime, 0.05)
      setTimeout(() => {
        for (const [nome, voz] of [...vozes]) fechar(nome, voz)
        velho.ganho.disconnect()
      }, 300)
    },
  }
}
