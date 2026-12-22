import { Container, type Ticker } from 'pixi.js'
import type { Caixa } from '../lib/texturas'
import type { Prop } from '../types/map'

/** Um vídeo do mapa: o nó mora onde o objeto dele mora (camada, pilha, fantasma do "Oculto"). */
export interface VideoNoMapa {
  readonly no: Container
  /** `url` `null` = o endereço ainda não veio, ou não há: só o lugar. */
  posicionar: (prop: Prop, url: string | null) => void
  destruir: () => void
}

/**
 * O VÍDEO COMO PEÇA DO MAPA (22/12/2026, item 29): mudo e em repetição, um por objeto com `Prop.video`. Uma instância por
 * tela, dividida pelos desenhistas dos objetos, no molde da estrela (`estrelasDosItens.ts`): cada um cria e solta os dos
 * objetos dele, então o objeto que troca de camada nunca perde o vídeo do desenhista novo ao sair do antigo.
 * Não importa store. VAZIO até a frente E2 encher: o nó não tem filho e nada toca.
 */
export interface VideosDosObjetos {
  criar: (id: string) => VideoNoMapa
  /** "Efeitos do mapa" ligado e fora do modo leve; `false` = todos no quadro parado. */
  definirLigado: (ligado: boolean) => void
  /** O pedaço do mapa na tela: fora dele o vídeo para. */
  ajustarAVista: (vista: Caixa | null) => void
  destruir: () => void
}

export interface OpcoesDosVideos {
  movimento: { ticker: Pick<Ticker, 'add' | 'remove'>; reducedMotion: () => boolean }
  /** O desenho sob pedido não vê textura que muda sozinha: a cada quadro novo do vídeo é preciso pedir. */
  pedirDesenho: () => void
  aoMudar?: (estado: { videos: number; tocando: number; falharam: number }) => void
}

export function createVideosDosObjetos(_opcoes?: OpcoesDosVideos): VideosDosObjetos {
  return {
    criar() {
      const no = new Container()
      no.label = 'video'
      return {
        no,
        posicionar: () => undefined,
        destruir: () => {
          if (!no.destroyed) no.destroy({ children: true })
        },
      }
    },
    definirLigado: () => undefined,
    ajustarAVista: () => undefined,
    destruir: () => undefined,
  }
}
