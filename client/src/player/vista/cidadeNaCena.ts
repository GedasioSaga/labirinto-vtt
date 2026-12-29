import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import { criarCidadeNoPalco, type CidadeNoPalco } from '../../pixi/cidade/cidadeNoPalco'
import type { MapData } from '../../types/map'
import { prefersReducedMotion } from './constantes'

export interface CidadeNaCena {
  atualizar: (map: MapData) => void
  ajustarAVista: (vista: Caixa | null) => void
}

function faixa(nome: string): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  // Vazia: escondida, para não custar uma passada de máscara por quadro.
  no.visible = false
  return no
}

/**
 * A CIDADE NA TELA DA JOGADORA (P30): só as casas e os fundos que o recorte trouxe. Os fundos vão sob a máscara do conhecido; o telhado
 * vai inteiro, por cima da névoa, porque a casa vem inteira ou não vem. O pintor só nasce na primeira casa: a cena sem cidade não paga.
 */
export function montarCidadeNaCena(
  el: HTMLElement,
  knownMask: Graphics,
  pedir: () => void,
): { readonly cidadeQuintalMask: Graphics; readonly cidadeQuintal: Container; readonly cidadeTelhados: Container; readonly cidade: CidadeNaCena } {
  const cidadeQuintalMask = new Graphics(knownMask.context)
  const cidadeQuintal = faixa('cidadeQuintal')
  const cidadeTelhados = faixa('cidadeTelhados')
  cidadeQuintal.mask = cidadeQuintalMask
  let palco: CidadeNoPalco | null = null
  let vista: Caixa | null = null
  let desenhado: readonly unknown[] = []
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.casasDaCidade = String(conta?.casas ?? 0)
    el.dataset.cidadeFaltam = String(conta?.faltam ?? 0)
  }
  cidadeTelhados.on('destroyed', () => palco?.destruir())
  return {
    cidadeQuintalMask,
    cidadeQuintal,
    cidadeTelhados,
    cidade: {
      atualizar(map) {
        const agora = [map.id, map.casasVistas, map.quintalVisto, map.gradeDasCasas, map.floor]
        if (agora.every((v, i) => v === desenhado[i])) return
        desenhado = agora
        const cidade = cidadeDoMapa(map)
        if (cidade !== null && palco === null) {
          palco = criarCidadeNoPalco({
            semMovimento: prefersReducedMotion,
            aoMudar: () => {
              contar()
              pedir()
            },
          })
          palco.ajustarAVista(vista)
          cidadeQuintal.addChild(palco.quintal)
          cidadeTelhados.addChild(palco.telhados)
        }
        cidadeQuintal.visible = cidade !== null
        cidadeTelhados.visible = cidade !== null
        palco?.atualizar(cidade, map.id)
        contar()
      },
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
      },
    },
  }
}
