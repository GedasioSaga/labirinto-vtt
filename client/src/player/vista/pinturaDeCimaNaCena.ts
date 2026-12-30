import { Container, Graphics } from 'pixi.js'
import { criarPinturaDeCima, type OpcoesDaPinturaDeCima, type PinturaDeCima } from '../../pixi/pinturaDeCima'

/** As faixas da pintura de cima na lista da jogadora (`FAIXAS_JOGADOR`). */
type FaixaDaPinturaDeCima = 'pinturaSobreOChaoMask' | 'pinturaSobreOChao' | 'pinturaNaCavernaMask' | 'pinturaNaCaverna'

/**
 * A PINTURA DE CIMA na tela da jogadora: uma faixa por altura, com a máscara do conhecido. Escondida enquanto não há nada nela, como as
 * texturas: a máscara visível custa a cada quadro.
 */
export function montarPinturaDeCimaNaCena(conhecido: Graphics, opcoes: OpcoesDaPinturaDeCima): Readonly<Record<FaixaDaPinturaDeCima, Container>> & { readonly pinturaDeCima: PinturaDeCima } {
  const faixa = () => {
    const mascara = new Graphics(conhecido.context)
    const no = new Container()
    no.eventMode = 'none'
    no.visible = false
    no.mask = mascara
    return { mascara, no }
  }
  const faixas = { sobreOChao: faixa(), naCaverna: faixa() }
  const pinturaDeCima = criarPinturaDeCima({
    ...opcoes,
    aoMudarVisibilidade: (altura, visivel) => {
      const { no } = faixas[altura]
      if (!no.destroyed) no.visible = visivel
    },
  })
  faixas.sobreOChao.no.addChild(pinturaDeCima.camadas.sobreOChao)
  faixas.naCaverna.no.addChild(pinturaDeCima.camadas.naCaverna)
  return {
    pinturaDeCima,
    pinturaSobreOChaoMask: faixas.sobreOChao.mascara,
    pinturaSobreOChao: faixas.sobreOChao.no,
    pinturaNaCavernaMask: faixas.naCaverna.mascara,
    pinturaNaCaverna: faixas.naCaverna.no,
  }
}
