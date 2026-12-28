import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { criarDesenhoDosTrilhos, type DesenhoDosTrilhos } from '../../pixi/ferrovia/desenhoDosTrilhos'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'

export interface TrilhosNaCena {
  atualizar: (blocos: readonly BlocoDeTrilhos[] | undefined, grid: number) => void
  ajustarAVista: (vista: Caixa | null) => void
}

/**
 * TRILHOS na tela do jogador (28/12/2026): só os blocos que o recorte trouxe (`trilhosVistos`), sob a máscara do conhecido, como as
 * bordas (`bordasNaCena.ts`). A linha inteira é do mestre; aqui só se desenha.
 */
export function montarTrilhosNaCena(el: HTMLElement, knownMask: Graphics): { trilhosMask: Graphics; trilhosContainer: Container; trilhos: TrilhosNaCena } {
  const trilhosMask = new Graphics(knownMask.context)
  const trilhosContainer = new Container()
  trilhosContainer.label = 'trilhos'
  trilhosContainer.eventMode = 'none'
  trilhosContainer.interactiveChildren = false
  trilhosContainer.mask = trilhosMask
  // Vazio e com máscara: escondido, para não custar uma passada de máscara por quadro.
  trilhosContainer.visible = false
  let desenho: DesenhoDosTrilhos | null = null
  let vista: Caixa | null = null
  const soltar = (): void => {
    desenho?.destruir()
    desenho = null
  }
  trilhosContainer.on('destroyed', soltar)
  return {
    trilhosMask,
    trilhosContainer,
    trilhos: {
      atualizar(blocos, grid) {
        if (blocos === undefined || blocos.length === 0) soltar()
        else {
          if (desenho === null) {
            desenho = criarDesenhoDosTrilhos()
            desenho.ajustarAVista(vista)
            trilhosContainer.addChild(desenho.no)
          }
          desenho.atualizar(blocos, grid)
        }
        trilhosContainer.visible = desenho !== null
        el.dataset.trilhos = String(desenho?.quantos() ?? 0)
      },
      ajustarAVista(nova) {
        vista = nova
        desenho?.ajustarAVista(nova)
      },
    },
  }
}
