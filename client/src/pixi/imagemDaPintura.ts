import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { rotationToRadians } from '../lib/itemTransform'
import { mostraImagemNoDirigivel } from '../lib/mobilia/dirigivel'
import {
  VERSAO_IMAGEM_SUA,
  aceitaImagemDoMestre,
  janelasDaImagem,
  normalizarImagemDaPintura,
  recorteDaImagem,
  temMedalhao,
  type ImagemDaPintura,
} from '../lib/mobilia/pintura'
import { sobeNaTela } from '../lib/mobilia/vistaTresQuartos'
import type { MapData, Prop } from '../types/map'
import { carregarMoveisDoMeioTermo, moduloDosMoveisCarregado } from './drawPropSilhouettes'

/**
 * A IMAGEM DO MESTRE NA PINTURA DE PAREDE (28/11/2026), no editor (`drawProps.ts`) e na tela do jogador
 * (`drawPropLooks.ts`): um `Sprite` por cima do desenho do móvel, só na JANELA da moldura, com o recorte que o
 * mestre escolheu no encaixe (`EncaixeDaPintura`). O desenho da moldura (`texturas/meioTermo/moveis/pintura.ts`)
 * deixa a janela escura por baixo: a imagem que ainda carrega (ou que não abriu) mostra a tela vazia, não um buraco.
 *
 * Desde 29/12/2026 a bandeira comprida e o tapete com barra também: a janela deles é o miolo do pano (`janelasDaImagem`). O dirigível tem
 * vários lugares para ela, um por emblema (30/12/2026): um sprite em cada, com o mesmo recorte. A torre-farol e o círculo de pouso têm um.
 *
 * A imagem viaja como as dos retratos: a referência `midia:<id>` no objeto, o arquivo na mídia da mesa.
 */

/** A imagem que o objeto mostra agora: só na versão (no dirigível, no emblema) "Imagem sua" e com a referência válida. */
export function imagemMostradaNaPintura(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'mobiliaImagem' | 'mobiliaForma'>): ImagemDaPintura | undefined {
  if (mostraImagemNoDirigivel(prop)) return normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)
  if (!aceitaImagemDoMestre(prop.mobilia) || prop.mobiliaVersao !== VERSAO_IMAGEM_SUA) return undefined
  return normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)
}

export interface JanelaNoMapa {
  /** O meio da janela, em px do mapa (já girado com o objeto). */
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly rotacao: number
}

type PropComImagem = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaForma' | 'mobiliaVersao'>

/**
 * As janelas da imagem no mapa: a mesma conta do desenho (`janelasDaImagem`, com a pegada em casas), postas na
 * caixa do objeto e giradas em torno do centro dele, como o desenho. Sem a grade (o teste), a pegada de fábrica.
 * `subidas`: quanto cada uma sobe na tela na 3/4, em px do mapa.
 */
function janelasNoMapa(prop: PropComImagem, grade: number | undefined, subidas: readonly number[]): JanelaNoMapa[] {
  const doObjeto = rotationToRadians(prop.rotation)
  const [cos, sen] = [Math.cos(doObjeto), Math.sin(doObjeto)]
  return janelasDoObjeto(prop, grade).map(({ x0, y0, x1, y1, giro }, i) => {
    // O meio da janela, no referencial do objeto (o centro dele na origem).
    const [ox, oy] = [((x0 + x1) / 2 - 0.5) * prop.width, ((y0 + y1) / 2 - 0.5) * prop.height]
    return { x: prop.x + ox * cos - oy * sen, y: prop.y + ox * sen + oy * cos - (subidas[i] ?? 0), w: (x1 - x0) * prop.width, h: (y1 - y0) * prop.height, rotacao: doObjeto + giro }
  })
}

function janelasDoObjeto(prop: PropComImagem, grade: number | undefined): ReturnType<typeof janelasDaImagem> {
  const comGrade = grade !== undefined && Number.isFinite(grade) && grade > 0
  return janelasDaImagem(prop.mobilia, prop.mobiliaForma, comGrade ? [prop.width / grade, prop.height / grade] : undefined, prop.mobiliaVersao)
}

/** Uma janela no palco: o sprite e, na janela redonda, o disco que o recorta. */
interface JanelaNoPalco {
  readonly sprite: Sprite
  readonly disco: Graphics | null
}

/** A imagem do mestre num objeto: um sprite por janela, a textura inteira que carregou e o recorte dela, o mesmo em todos. */
export interface ImagemNaPintura {
  /** O nó da imagem, no lugar do mapa em que está o objeto. Quem desenha põe e tira ele, e nunca os sprites. */
  readonly raiz: Container
  readonly janelas: JanelaNoPalco[]
  /** A referência que está (ou vai estar) nos sprites: outra referência pede carregamento novo. */
  midia: string
  /** A textura inteira (de quem carregou: a do jogador é guardada e repartida, nunca destruída aqui). */
  base: Texture | null
  /** O recorte e a conta que o fez: mesma conta, mesmo recorte (nada de textura nova a cada `draw`). */
  recorte: { chave: string; textura: Texture } | null
  /** Quanto cada janela sobe na 3/4, e a peça em que foi medido. */
  subidas: { de: string; px: readonly number[] } | null
}

export function criarImagemNaPintura(midia: string): ImagemNaPintura {
  return { raiz: new Container({ label: 'imagem-do-mestre', visible: false }), janelas: [], midia, base: null, recorte: null, subidas: null }
}

/** O recorte sai; a textura inteira fica (é de quem carregou). */
function soltarRecorte(no: ImagemNaPintura): void {
  if (no.recorte === null) return
  no.recorte.textura.destroy(false)
  no.recorte = null
}

/** Nova referência: o recorte da antiga sai e nada aparece até a nova chegar. */
export function trocarMidiaDaPintura(no: ImagemNaPintura, midia: string): void {
  no.midia = midia
  no.base = null
  if (!no.raiz.destroyed) {
    no.raiz.visible = false
    for (const { sprite } of no.janelas) sprite.texture = Texture.EMPTY
  }
  soltarRecorte(no)
}

/**
 * Na 3/4 o alto da peça sobe na tela, e a imagem com ele: quanto, só o desenho sabe. `null` = o módulo dos móveis ainda não chegou.
 * Só quem tem disco tem altura (o dirigível, a torre-farol); o quadro, o tapete e a bandeira ficam onde estão.
 */
function subidasDaImagem(no: ImagemNaPintura, prop: Prop, grade: number | undefined, vistaDosMoveis: MapData['vistaDosMoveis']): readonly number[] | null {
  if (!temMedalhao(prop.mobilia) || !sobeNaTela(prop, vistaDosMoveis)) return []
  const modulo = moduloDosMoveisCarregado()
  if (modulo === null) return null
  const de = `${prop.width}x${prop.height}|${prop.mobiliaVersao ?? ''}|${prop.mobiliaForma ?? ''}`
  if (no.subidas?.de !== de) {
    no.subidas = { de, px: modulo.subidasNaTresQuartos(prop, janelasDoObjeto(prop, grade).map(({ x0, y0, x1, y1 }) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }))) }
  }
  return no.subidas.px
}

/** A imagem no lugar e no recorte de agora; sem a textura ainda, nada aparece (a janela escura do desenho fica). */
export function encaixarImagemNaPintura(no: ImagemNaPintura, prop: Prop, imagem: ImagemDaPintura, grade: number | undefined, vistaDosMoveis?: MapData['vistaDosMoveis']): void {
  const { raiz, base } = no
  if (raiz.destroyed) return
  if (base === null || base.destroyed || base.frame.width <= 1 || base.frame.height <= 1) {
    raiz.visible = false
    return
  }
  const subidas = subidasDaImagem(no, prop, grade, vistaDosMoveis)
  if (subidas === null) {
    raiz.visible = false
    // A falha já avisa em `drawPropSilhouettes`: sem o desenho, a imagem também não aparece.
    carregarMoveisDoMeioTermo().then(() => encaixarImagemNaPintura(no, prop, imagem, grade, vistaDosMoveis), () => undefined)
    return
  }
  const janelas = janelasNoMapa(prop, grade, subidas)
  // As janelas de uma peça têm a mesma proporção (um disco é um disco): o recorte da 1ª serve a todas.
  const r = recorteDaImagem(base.frame.width, base.frame.height, janelas[0].w, janelas[0].h, imagem.fx, imagem.fy, imagem.zoom)
  const chave = `${r.x},${r.y},${r.w},${r.h}`
  const antes = no.recorte
  const recorte = antes !== null && antes.chave === chave ? antes : { chave, textura: new Texture({ source: base.source, frame: new Rectangle(base.frame.x + r.x, base.frame.y + r.y, r.w, r.h) }) }
  no.recorte = recorte
  // O objeto virou outra peça, com mais ou menos lugares: as janelas de antes saem.
  if (no.janelas.length !== janelas.length) for (const { sprite, disco } of no.janelas.splice(0)) for (const velho of [sprite, disco]) velho?.destroy()
  for (const [i, janela] of janelas.entries()) {
    const { sprite, disco } = (no.janelas[i] ??= novaJanela(raiz, temMedalhao(prop.mobilia)))
    sprite.texture = recorte.textura
    sprite.position.set(janela.x, janela.y)
    sprite.setSize(janela.w, janela.h)
    sprite.rotation = janela.rotacao
    disco?.clear().circle(janela.x, janela.y, Math.min(janela.w, janela.h) / 2).fill(0xffffff)
  }
  // O recorte antigo só sai depois que nenhum sprite o mostra.
  if (antes !== null && antes !== recorte) antes.textura.destroy(false)
  raiz.visible = true
}

function novaJanela(raiz: Container, redonda: boolean): JanelaNoPalco {
  const sprite = raiz.addChild(new Sprite(Texture.EMPTY))
  sprite.anchor.set(0.5)
  const disco = redonda ? raiz.addChild(new Graphics()) : null
  if (disco !== null) sprite.mask = disco
  return { sprite, disco }
}

/** O objeto saiu (ou deixou de mostrar a imagem): os sprites e o recorte saem; a textura inteira fica. */
export function destruirImagemNaPintura(no: ImagemNaPintura): void {
  no.base = null
  if (!no.raiz.destroyed) {
    no.raiz.removeFromParent()
    no.raiz.destroy({ children: true })
  }
  soltarRecorte(no)
}
