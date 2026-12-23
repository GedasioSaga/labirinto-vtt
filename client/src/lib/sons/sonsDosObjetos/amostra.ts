import { estaCalado, preferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import type { SomDoObjeto } from '../../../types/map'
import type { CarregadorDeBytes } from '../aoVivo/motor'
import type { VideoDoYoutube } from '../biblioteca'
import { anotarFalhaDoVideo, esquecerFalhaDoVideo } from '../youtube/falhasDoYoutube'
import { abrirMotorDoLugar, fonteDoLugar } from '../youtube/motorDoLugar'
import { videoDaFonte } from '../youtube/refDoYoutube'
import { criarSonsDosObjetos } from './tocador'

/**
 * O "OUVIR" DO PAINEL (0.6.41): toca o som escolhido uma vez, por alguns segundos, no volume do objeto e sem distância.
 * Uma amostra por vez: a nova cala a de antes.
 */

/** Quanto a amostra dura, em ms: o alarme dá duas voltas e o fogo já se reconhece. */
export const AMOSTRA_MS = 4000
/** A do YouTube, contada de quando ele soa: música leva mais para se reconhecer. */
const AMOSTRA_DO_YOUTUBE_MS = 8000
const INSTANCIA_DA_AMOSTRA = 'amostra'

export type ResultadoDaAmostra = 'tocando' | 'mudo'

let parar: (() => void) | null = null

export function pararAmostra(): void {
  // Solta antes de chamar: o motor do YouTube avisa que parou, e o aviso volta aqui.
  const daVez = parar
  parar = null
  daVez?.()
}

/** O vídeo pelo player escondido, no trecho escolhido; o que falha fica anotado para o painel ler. */
function tocarVideo(video: VideoDoYoutube, som: SomDoObjeto, aoAcabar: () => void): ResultadoDaAmostra {
  const sala = preferenciaDoCanal('sala')
  if (estaCalado(sala)) return 'mudo'
  const motor = abrirMotorDoLugar()
  let relogio: ReturnType<typeof setTimeout> | null = null
  motor.assinar((evento) => {
    if (evento.tipo === 'tocando') {
      esquecerFalhaDoVideo(video)
      relogio = setTimeout(pararAmostra, AMOSTRA_DO_YOUTUBE_MS)
    } else if (evento.tipo === 'recusado') {
      anotarFalhaDoVideo(video, { motivo: evento.motivo, quem: null })
      pararAmostra()
    } else if (evento.tipo === 'terminou') pararAmostra()
  })
  parar = () => {
    if (relogio !== null) clearTimeout(relogio)
    motor.desmontar()
    aoAcabar()
  }
  motor.tocar(INSTANCIA_DA_AMOSTRA, fonteDoLugar(video, som.corte), { loop: false, volumeDoEfeito: som.volume * sala.volume })
  return 'tocando'
}

/** `aoAcabar` roda quando ela termina sozinha ou outra entra no lugar. */
export function tocarAmostra(som: SomDoObjeto, carregar: CarregadorDeBytes, aoAcabar: () => void): ResultadoDaAmostra {
  pararAmostra()
  if (estaCalado(useSomStore.getState())) return 'mudo'
  const video = videoDaFonte(som.fonte)
  if (video !== null) return tocarVideo(video, som, aoAcabar)
  const tocador = criarSonsDosObjetos(carregar)
  const { aCada: _aCada, ...semParar } = som
  tocador.atualizar([{ voz: 'amostra', som: semParar, ganho: som.volume }])
  const relogio = setTimeout(pararAmostra, AMOSTRA_MS)
  parar = () => {
    clearTimeout(relogio)
    tocador.destruir()
    aoAcabar()
  }
  return 'tocando'
}
