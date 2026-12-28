import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { criarDesenhoDasBordas, type DesenhoDasBordas } from '../../pixi/bordas/desenhoDasBordas'
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'

export interface BordasNaCena {
  /** `trilhos` = os que ela vê: o mato que cai em cima deles não é desenhado. */
  atualizar: (blocos: readonly BlocoDeBordas[] | undefined, grid: number, trilhos?: readonly BlocoDeTrilhos[]) => void
  ajustarAVista: (vista: Caixa | null) => void
}

/**
 * BORDAS VIVAS na tela do jogador (22/12/2026, itens 6 e 7): só as peças que o recorte trouxe (`bordasVistas`), sob a
 * máscara do conhecido, como as poças (`pocasNaCena.ts`). A conta de onde nascem é da mesa; aqui só se desenha.
 */
export function montarBordasNaCena(el: HTMLElement, knownMask: Graphics): { bordasMask: Graphics; bordasContainer: Container; bordas: BordasNaCena } {
  const bordasMask = new Graphics(knownMask.context)
  const bordasContainer = new Container()
  bordasContainer.label = 'bordas'
  bordasContainer.eventMode = 'none'
  bordasContainer.interactiveChildren = false
  bordasContainer.mask = bordasMask
  // Vazio e com máscara: escondido, para não custar uma passada de máscara por quadro.
  bordasContainer.visible = false
  let desenho: DesenhoDasBordas | null = null
  let vista: Caixa | null = null
  bordasContainer.on('destroyed', () => {
    desenho?.destruir()
    desenho = null
  })
  return {
    bordasMask,
    bordasContainer,
    bordas: {
      atualizar(blocos, grid, trilhos) {
        if (blocos === undefined || blocos.length === 0) {
          desenho?.destruir()
          desenho = null
        } else {
          if (desenho === null) {
            desenho = criarDesenhoDasBordas()
            desenho.ajustarAVista(vista)
            bordasContainer.addChild(desenho.no)
          }
          desenho.atualizar(blocos, grid, trilhos)
        }
        bordasContainer.visible = desenho !== null
        el.dataset.bordas = String(desenho?.quantas() ?? 0)
      },
      ajustarAVista(nova) {
        vista = nova
        desenho?.ajustarAVista(nova)
      },
    },
  }
}
