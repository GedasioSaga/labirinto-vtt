/**
 * O TERRENO DO CHÃO na tela da jogadora: o caminho com material logo acima das texturas e, no mapa que tem uma, a peça de "embaixo
 * de tudo" (P35) antes do Chão Liso. As duas só aparecem onde ela já viu (máscara do conhecido).
 */
import { Container, Graphics } from 'pixi.js'
import { criarTerrenoDoChao, type OpcoesDoTerreno, type TerrenoDoChao } from '../../pixi/terrenoDoChao'
import { mostrarNoChao } from './cidadeNaCena'

export interface TerrenoNaCena {
  readonly terreno: TerrenoDoChao
  readonly terrenoMask: Graphics
  readonly terrenoContainer: Container
}

/** Escondido enquanto não há o que mostrar: contêiner com máscara visível paga o stencil a cada quadro. */
function sobAMascara(conhecido: Graphics): { readonly mascara: Graphics; readonly dentro: Container } {
  const mascara = new Graphics(conhecido.context)
  const dentro = new Container()
  dentro.eventMode = 'none'
  dentro.visible = false
  dentro.mask = mascara
  return { mascara, dentro }
}

/** `chao` = onde o Chão Liso é desenhado: a peça de baixo entra nele, antes de tudo. */
export function criarTerrenoNaCena(conhecido: Graphics, chao: Container, opcoes: Pick<OpcoesDoTerreno, 'palco' | 'cacheDoChao'>): TerrenoNaCena {
  const [cima, fundo] = [sobAMascara(conhecido), sobAMascara(conhecido)]
  const terreno = criarTerrenoDoChao({
    ...opcoes,
    aoMudarVisibilidade: (visivel) => mostrarNoChao(cima.dentro, 'terreno', visivel),
    aoMudarVisibilidadeDoFundo: (visivel) => {
      if (!fundo.dentro.destroyed) fundo.dentro.visible = visivel
    },
  })
  cima.dentro.addChild(terreno.camada)
  fundo.dentro.addChild(terreno.fundo)
  chao.addChildAt(fundo.mascara, 0)
  chao.addChildAt(fundo.dentro, 1)
  return { terreno, terrenoMask: cima.mascara, terrenoContainer: cima.dentro }
}
