/** OS VÍDEOS DO MAPA na tela do jogador (22/12/2026, item 29): os do recorte dele, no relógio cru (a cada quadro novo pedem o desenho). */
import type { Application } from 'pixi.js'
import type { DesenhoSobPedido } from '../../pixi/desenhoSobPedido'
import { createVideosDosObjetos, type VideosDosObjetos } from '../../pixi/videosDosObjetos'
import { prefersReducedMotion } from './constantes'

export type VideosNaCena = VideosDosObjetos

export function criarVideosNaCena(ctx: { readonly app: Application; readonly desenho: Pick<DesenhoSobPedido, 'pedir'>; readonly el: HTMLElement }): VideosNaCena {
  return createVideosDosObjetos({
    movimento: { ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion },
    pedirDesenho: () => ctx.desenho.pedir(),
    aoMudar: (estado) => {
      ctx.el.dataset.videos = String(estado.videos)
      ctx.el.dataset.videosTocando = String(estado.tocando)
      ctx.el.dataset.videosFalharam = String(estado.falharam)
    },
  })
}
