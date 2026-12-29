import { Container, Graphics, Text } from 'pixi.js'
import { DEFAULT_TEXT_FONT_FAMILY } from '../../lib/drawingFactory'
import { screenLabelSizing } from '../screenLabel'
import { pontaLivre, type Caixa } from './lugarDoBalao'

/*
 * O BALÃO DA FALA (22/12/2026): o que a ficha está dizendo (`Token.fala`, o passo "Falar" da rotina e da patrulha), em
 * cima dela, no mapa do mestre (`pixi/tokensRenderer.ts`) e no da jogadora (`player/vista/fichas.ts`). A jogadora só tem a
 * fala da ficha que ela vê (`lib/nevoa/fichasParaJogador.ts`). Parado de propósito, como o balão do guarda: a ficha
 * redesenha a cada passo de arrasto. Teste: `balaoDaFala.test.ts`.
 */

/** Nome (`Container.label`) do balão dentro da ficha: é por ele que o teste o acha. */
export const BALAO_DA_FALA_LABEL = 'balao-da-fala'

/** Medidas em px de mundo no zoom 1; longe, o balão cresce como o nome da ficha (`screenLabel.ts`). */
const LETRA = 13
const LINHA = 16
/** A frase quebra aqui: a de 140 letras (o teto da fala) dá umas 6 linhas. */
const LARGURA_DO_TEXTO = 176
const MARGEM_X = 10
const MARGEM_Y = 7
const CANTO = 9
const BICO = { largura: 14, altura: 9 }
/** Entre a ponta do bico e o alto da ficha (ou das marcas dela). */
const FOLGA = 3

/** Papel claro e tinta escura, sem contorno preto: o traço do mapa. A sombra curta separa o balão do chão claro. */
const PAPEL = 0xf6eedb
const BEIRA = 0xb39b6c
const TINTA = 0x2b2117
const SOMBRA = { cor: 0x140e07, alpha: 0.28, dx: 0, dy: 2 }

export interface BalaoDaFala {
  raiz: Container
  fundo: Graphics
  texto: Text
  /** O papel com o bico, no zoom 1 (px de mundo). */
  largura: number
  altura: number
  /** As marcas "?" e "!" que ele não pode tapar, contadas do centro da ficha (`falasNaCena.ts`). */
  marcas: readonly Caixa[]
  /** Subiu pela marca da própria ficha nesta frase, e fica no alto até ela acabar. */
  subiuPelaDela: boolean
}

export function criarBalaoDaFala(): BalaoDaFala {
  const raiz = new Container()
  raiz.label = BALAO_DA_FALA_LABEL
  // O toque passa: em cima do balão, quem responde é o mapa (e o arrasto da própria ficha não cresce com a frase).
  raiz.eventMode = 'none'
  raiz.visible = false
  const fundo = new Graphics()
  const texto = new Text({
    text: '',
    style: { fontFamily: DEFAULT_TEXT_FONT_FAMILY, fontSize: LETRA, lineHeight: LINHA, fill: TINTA, align: 'center', wordWrap: true, wordWrapWidth: LARGURA_DO_TEXTO, breakWords: true },
  })
  texto.anchor.set(0.5, 1)
  raiz.addChild(fundo, texto)
  return { raiz, fundo, texto, largura: 0, altura: 0, marcas: [], subiuPelaDela: false }
}

/** O papel e o bico numa forma só, com a ponta do bico em (0, 0) e o papel em cima. */
function contornoDoBalao(g: Graphics, largura: number, altura: number, dx: number, dy: number): Graphics {
  const meia = largura / 2
  const pe = dy - BICO.altura
  const topo = pe - altura
  const canto = Math.min(CANTO, altura / 2, meia)
  return g
    .moveTo(dx, dy)
    .lineTo(dx - BICO.largura / 2, pe)
    .lineTo(dx - meia + canto, pe)
    .arcTo(dx - meia, pe, dx - meia, pe - canto, canto)
    .lineTo(dx - meia, topo + canto)
    .arcTo(dx - meia, topo, dx - meia + canto, topo, canto)
    .lineTo(dx + meia - canto, topo)
    .arcTo(dx + meia, topo, dx + meia, topo + canto, canto)
    .lineTo(dx + meia, pe - canto)
    .arcTo(dx + meia, pe, dx + meia - canto, pe, canto)
    .lineTo(dx + BICO.largura / 2, pe)
    .closePath()
}

/** Escreve a fala e refaz o papel do tamanho dela. `true` quando a frase mudou (a resolução do texto precisa ser refeita). */
export function escreverNoBalao(balao: BalaoDaFala, fala: string): boolean {
  if (balao.texto.text === fala) return false
  balao.texto.text = fala
  balao.subiuPelaDela = false
  balao.fundo.clear()
  if (fala === '') return true
  const largura = Math.max(balao.texto.width + 2 * MARGEM_X, BICO.largura + 2 * CANTO)
  const altura = balao.texto.height + 2 * MARGEM_Y
  balao.largura = largura
  balao.altura = altura + BICO.altura
  balao.texto.position.set(0, -BICO.altura - MARGEM_Y)
  contornoDoBalao(balao.fundo, largura, altura, SOMBRA.dx, SOMBRA.dy).fill({ color: SOMBRA.cor, alpha: SOMBRA.alpha })
  contornoDoBalao(balao.fundo, largura, altura, 0, 0).fill({ color: PAPEL }).stroke({ width: 1.25, color: BEIRA, join: 'round' })
  return true
}

/** No zoom atual e no lugar: a ponta do bico logo acima de `topo` (o y do que a ficha tem mais alto). Some no zoom em que o nome some. */
export function posarBalao(balao: BalaoDaFala, topo: number, cameraScale: number): void {
  const sizing = screenLabelSizing(LETRA, cameraScale)
  balao.raiz.scale.set(sizing.scale)
  encostarBalao(balao, topo)
  balao.raiz.visible = balao.texto.text !== '' && sizing.visible
}

/** Só o lugar: a ponta do bico logo acima de `topo`, no tamanho que ele já tem, ou da marca que ele taparia ali. */
export function encostarBalao(balao: BalaoDaFala, topo: number): void {
  const escala = balao.raiz.scale.y
  balao.raiz.position.set(0, pontaLivre(topo - FOLGA, { largura: balao.largura * escala, altura: balao.altura * escala }, balao.marcas, FOLGA))
}

/** O y do alto do papel, contado do centro da ficha. */
export function topoDoBalao(balao: BalaoDaFala): number {
  return balao.raiz.position.y + balao.raiz.getLocalBounds().y * balao.raiz.scale.y
}
