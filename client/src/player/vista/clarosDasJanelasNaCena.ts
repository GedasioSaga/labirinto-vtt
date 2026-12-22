/** O CLARO DAS JANELAS na tela do jogador (22/12/2026, item 13): o desenho do editor sob a máscara do conhecido. */
import { Container, Graphics } from 'pixi.js'
import { criarClarosDasJanelas, type ClarosDasJanelasNoMapa } from '../../pixi/luz/clarosDasJanelas'

export function montarClarosDasJanelasNaCena(knownMask: Graphics): {
  claroDasJanelasMask: Graphics
  claroDasJanelas: Container
  clarosDasJanelas: ClarosDasJanelasNoMapa
} {
  const claroDasJanelasMask = new Graphics(knownMask.context)
  const claroDasJanelas = new Container()
  claroDasJanelas.label = 'claroDasJanelas'
  claroDasJanelas.eventMode = 'none'
  claroDasJanelas.interactiveChildren = false
  claroDasJanelas.mask = claroDasJanelasMask
  // Vazio e com máscara: escondido, para não custar uma passada de máscara por quadro.
  claroDasJanelas.visible = false
  return { claroDasJanelasMask, claroDasJanelas, clarosDasJanelas: criarClarosDasJanelas(claroDasJanelas) }
}
