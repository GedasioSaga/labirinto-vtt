import { Container, Graphics, Text } from 'pixi.js'
import { DEFAULT_TEXT_FONT_FAMILY } from '../../lib/drawingFactory'
import { screenLabelSizing } from '../screenLabel'
import { EM_CIMA, lugarDoBalao, type PoseDoBalao, type VoltaDeQuemFala } from './lugarDoBalao'

/*
 * O BALÃO DA FALA (22/12/2026): o que a ficha está dizendo (`Token.fala`, o passo "Falar" da rotina e da patrulha), em
 * cima dela ou do lado livre (`lugarDoBalao.ts`), no mapa do mestre (`pixi/tokensRenderer.ts`) e no da jogadora (`player/vista/fichas.ts`). A jogadora só tem a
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
  /** O papel sem o bico, no zoom 1 (px de mundo). */
  largura: number
  altura: number
  /** Para que lado o papel está desenhado. */
  pose: PoseDoBalao
  /** As marcas "?" e "!" e as fichas que ele não pode tapar (`falasNaCena.ts`). */
  volta: Omit<VoltaDeQuemFala, 'topo'>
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
  return { raiz, fundo, texto, largura: 0, altura: 0, pose: EM_CIMA, volta: { raio: 0, marcaDela: [], marcas: [], discos: [] }, subiuPelaDela: false }
}

const cantoDoPapel = ({ largura, altura }: BalaoDaFala): number => Math.min(CANTO, altura / 2, largura / 2)
/** Quanto o papel sobe ou desce de lado com o bico ainda na borda reta. */
const deslizeDoPapel = (balao: BalaoDaFala): number => Math.max(0, balao.altura / 2 - cantoDoPapel(balao) - BICO.largura / 2)

/**
 * O papel e o bico numa forma só, com a ponta do bico em (0, 0). `v` se afasta da ponta para o lado do papel, e `u` anda pela
 * borda de onde o bico sai: o mesmo caminho serve em cima e dos dois lados.
 */
function contornoDoBalao(balao: BalaoDaFala, dx: number, dy: number): Graphics {
  const { largura, altura, pose } = balao
  const emCima = pose.lado === 'cima'
  const p = (u: number, v: number): [number, number] => (emCima ? [dx + u, dy - v] : [dx + (pose.lado === 'direita' ? v : -v), dy + u])
  const meio = emCima ? 0 : pose.desvio * deslizeDoPapel(balao)
  const [borda, fundura] = emCima ? [largura, altura] : [altura, largura]
  const [u1, u2, perto, longe] = [meio - borda / 2, meio + borda / 2, BICO.altura, BICO.altura + fundura]
  const canto = cantoDoPapel(balao)
  return balao.fundo
    .moveTo(...p(0, 0))
    .lineTo(...p(-BICO.largura / 2, perto))
    .lineTo(...p(u1 + canto, perto))
    .arcTo(...p(u1, perto), ...p(u1, perto + canto), canto)
    .lineTo(...p(u1, longe - canto))
    .arcTo(...p(u1, longe), ...p(u1 + canto, longe), canto)
    .lineTo(...p(u2 - canto, longe))
    .arcTo(...p(u2, longe), ...p(u2, longe - canto), canto)
    .lineTo(...p(u2, perto + canto))
    .arcTo(...p(u2, perto), ...p(u2 - canto, perto), canto)
    .lineTo(...p(BICO.largura / 2, perto))
    .closePath()
}

/** Refaz o papel para o lado de `pose` e põe o texto dentro dele. */
function virarOPapel(balao: BalaoDaFala, pose: PoseDoBalao): void {
  balao.pose = pose
  if (pose.lado === 'cima') balao.texto.position.set(0, -BICO.altura - MARGEM_Y)
  else balao.texto.position.set((pose.lado === 'direita' ? 1 : -1) * (BICO.altura + balao.largura / 2), pose.desvio * deslizeDoPapel(balao) + balao.altura / 2 - MARGEM_Y)
  balao.fundo.clear()
  contornoDoBalao(balao, SOMBRA.dx, SOMBRA.dy).fill({ color: SOMBRA.cor, alpha: SOMBRA.alpha })
  contornoDoBalao(balao, 0, 0).fill({ color: PAPEL }).stroke({ width: 1.25, color: BEIRA, join: 'round' })
}

/** Escreve a fala e refaz o papel do tamanho dela. `true` quando a frase mudou (a resolução do texto precisa ser refeita). */
export function escreverNoBalao(balao: BalaoDaFala, fala: string): boolean {
  if (balao.texto.text === fala) return false
  balao.texto.text = fala
  balao.subiuPelaDela = false
  balao.fundo.clear()
  if (fala === '') return true
  balao.largura = Math.max(balao.texto.width + 2 * MARGEM_X, BICO.largura + 2 * CANTO)
  balao.altura = balao.texto.height + 2 * MARGEM_Y
  // Cada frase procura o lugar dela de novo, a partir de cima da cabeça.
  virarOPapel(balao, EM_CIMA)
  return true
}

/** No zoom atual e no lugar, com `topo` = o y do que a ficha tem mais alto. Some no zoom em que o nome some. */
export function posarBalao(balao: BalaoDaFala, topo: number, cameraScale: number): void {
  const sizing = screenLabelSizing(LETRA, cameraScale)
  balao.raiz.scale.set(sizing.scale)
  encostarBalao(balao, topo)
  balao.raiz.visible = balao.texto.text !== '' && sizing.visible
}

/** Só o lugar, no tamanho que ele já tem: a ponta do bico logo acima de `topo`, ou ao lado da ficha quando em cima não cabe. */
export function encostarBalao(balao: BalaoDaFala, topo: number): void {
  if (balao.texto.text === '') return
  const escala = balao.raiz.scale.y
  const medidas = { largura: balao.largura * escala, altura: balao.altura * escala, bico: BICO.altura * escala, deslize: deslizeDoPapel(balao) * escala }
  const { x, y, lado, desvio } = lugarDoBalao(balao.pose, medidas, { ...balao.volta, topo }, FOLGA)
  if (lado !== balao.pose.lado || desvio !== balao.pose.desvio) virarOPapel(balao, { lado, desvio })
  balao.raiz.position.set(x, y)
}

/** O y do alto do papel, contado do centro da ficha. */
export function topoDoBalao(balao: BalaoDaFala): number {
  return balao.raiz.position.y + balao.raiz.getLocalBounds().y * balao.raiz.scale.y
}
