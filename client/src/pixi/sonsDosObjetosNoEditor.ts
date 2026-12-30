import { quedasDoAndar } from '../lib/agua/cachoeiraNoRelevo'
import { fontesDasQuedas, type FonteDeSom } from '../lib/agua/somDaQueda'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { sonsAOuvir } from '../lib/sons/sonsDosObjetos/mistura'
import { ouveOsObjetosNoEditor } from '../lib/sons/sonsDosObjetos/ouvirNoEditor'
import { criarSonsDosObjetos } from '../lib/sons/sonsDosObjetos/tocador'
import type { CarregadorDeBytes } from '../lib/sons/aoVivo/motor'
import { relevosDoMapa, soORelevo } from '../regras/relevo/dePe'
import type { MapData, Prop } from '../types/map'

/**
 * OS SONS DOS OBJETOS NO EDITOR (0.6.41): o mestre ouve o que está perto do meio da tela. Aproximar a câmera de um
 * alarme o traz para perto; a tela inteira sempre se ouve, mesmo com o mapa visto de longe. A cachoeira do relevo entra na mesma lista.
 */

/** De quanto em quanto tempo a lista se refaz, em ms: o ouvido não nota menos que isso, e o tocador suaviza. */
const PASSO_MS = 120

/** A câmera de agora, em pontos da tela (`x`, `y` do mundo e a escala) e o tamanho da tela. */
export interface VistaDoMestre {
  x: number
  y: number
  escala: number
  largura: number
  altura: number
}

export interface SonsDosObjetosDoEditor {
  /** A cada quadro, com o mapa do piso em edição. Quase sempre sai na primeira linha. */
  quadro: (doPiso: MapData, vista: VistaDoMestre, comoJogador: boolean) => void
  destruir: () => void
}

export function criarSonsDosObjetosDoEditor(carregar: CarregadorDeBytes): SonsDosObjetosDoEditor {
  const tocador = criarSonsDosObjetos(carregar)
  let ultimoPasso = 0
  /** Os objetos e as quedas com som da última lista: o filtro só corre quando a lista, as camadas ou a prévia mudam. */
  let lidos: { map: MapData; comoJogador: boolean; comSom: FonteDeSom[] } | null = null
  return {
    quadro(doPiso, vista, comoJogador) {
      const agora = performance.now()
      if (agora - ultimoPasso < PASSO_MS) return
      ultimoPasso = agora
      if (!ouveOsObjetosNoEditor()) {
        tocador.atualizar([])
        return
      }
      if (lidos === null || lidos.map !== doPiso || lidos.comoJogador !== comoJogador) {
        const camadas = contextoDeCamadas(doPiso)
        const aVista = (prop: Prop) => (comoJogador ? prop.secret !== true && camadas.jogadorVeItem('objeto', prop) : camadas.mestreVe(camadas.camadaDe('objeto', prop)))
        const aguas = (comoJogador ? camadas.jogadorVe('chao') : camadas.mestreVe('chao')) ? (doPiso.aguas ?? []).filter((a) => !comoJogador || a.secret !== true) : []
        // A conta das quedas anda pela linha inteira do rio: só para a água que faz som.
        const dasQuedas = aguas.some((a) => a.som !== undefined) ? fontesDasQuedas(quedasDoAndar(relevosDoMapa(soORelevo(doPiso)).at(0), doPiso.grid, doPiso.aguas), aguas) : []
        lidos = { map: doPiso, comoJogador, comSom: [...doPiso.props.filter((prop) => prop.som !== undefined && aVista(prop)), ...dasQuedas] }
      }
      if (!(vista.escala > 0)) return
      const meio = { x: (vista.largura / 2 - vista.x) / vista.escala, y: (vista.altura / 2 - vista.y) / vista.escala }
      const meiaTelaEmCasas = vista.largura / 2 / vista.escala / doPiso.grid
      tocador.atualizar(sonsAOuvir(lidos.comSom, [meio], doPiso.grid, meiaTelaEmCasas))
    },
    destruir: () => tocador.destruir(),
  }
}
