import { Container, Graphics, Text } from 'pixi.js'
import { DEFAULT_TEXT_FONT_FAMILY } from '../lib/drawingFactory'
import { theme } from '../theme'

/*
 * A ETIQUETA DO ARRASTO (23/12/2026, item 22): "6 casas · custo 9" em cima da ficha que o mestre arrasta. É a etiqueta da
 * régua da jogadora (`.pp-measure-label`): letra clara em placa escura, do mesmo tamanho na tela em qualquer zoom. A letra
 * amarela solta em cima do mapa não se lia sobre o disco nem sobre o chão claro.
 */

/** As medidas de `.pp-measure-label`, em px de tela. */
const LETRA = 13
const RESPIRO_X = 8
const RESPIRO_Y = 3
const BORDA = 1
const CANTO = Number.parseFloat(theme.radius.md)
/** Largura de uma letra, em partes do tamanho dela: só vale onde não há canvas 2D para medir (o jsdom dos testes). */
const LARGURA_ESTIMADA = 0.6

export interface EtiquetaDoArrasto {
  raiz: Container
  placa: Graphics
  texto: Text
}

export function criarEtiquetaDoArrasto(): EtiquetaDoArrasto {
  const raiz = new Container()
  raiz.eventMode = 'none'
  const placa = new Graphics()
  const texto = new Text({ text: '', style: { fontFamily: DEFAULT_TEXT_FONT_FAMILY, fontSize: LETRA, fontWeight: '600', fill: theme.color.parchment } })
  texto.anchor.set(0.5, 1)
  texto.position.set(0, -RESPIRO_Y)
  raiz.addChild(placa, texto)
  return { raiz, placa, texto }
}

function tamanhoDoTexto(texto: Text): { largura: number; altura: number } {
  try {
    return { largura: texto.width, altura: texto.height }
  } catch {
    return { largura: texto.text.length * LETRA * LARGURA_ESTIMADA, altura: LETRA }
  }
}

/** Escreve e põe a etiqueta com o pé em `pe` (px de mundo). `zoom`: quantos px de tela vale 1 px de mundo. `true` = mudou de tamanho no mundo. */
export function porEtiquetaDoArrasto({ raiz, placa, texto }: EtiquetaDoArrasto, conteudo: string, pe: { x: number; y: number }, zoom: number): boolean {
  if (texto.text !== conteudo) {
    texto.text = conteudo
    const { largura, altura } = tamanhoDoTexto(texto)
    const l = largura + 2 * RESPIRO_X
    const a = altura + 2 * RESPIRO_Y
    placa
      .clear()
      .roundRect(-l / 2, -a, l, a, CANTO)
      .fill(theme.color.stone)
      .roundRect(-l / 2 + BORDA / 2, -a + BORDA / 2, l - BORDA, a - BORDA, CANTO - BORDA / 2)
      .stroke({ width: BORDA, color: theme.color.linePanel })
  }
  const escala = zoom > 0 ? 1 / zoom : 1
  const mudou = raiz.scale.x !== escala
  raiz.scale.set(escala)
  raiz.position.set(pe.x, pe.y)
  raiz.visible = true
  return mudou
}
