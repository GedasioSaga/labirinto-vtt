import { Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { rotationToRadians } from '../lib/itemTransform'
import { mostraImagemNoDirigivel } from '../lib/mobilia/dirigivel'
import {
  VERSAO_IMAGEM_SUA,
  aceitaImagemDoMestre,
  janelaDaImagem,
  normalizarImagemDaPintura,
  recorteDaImagem,
  temMedalhao,
  type ImagemDaPintura,
} from '../lib/mobilia/pintura'
import type { Prop } from '../types/map'

/**
 * A IMAGEM DO MESTRE NA PINTURA DE PAREDE (28/11/2026), no editor (`drawProps.ts`) e na tela do jogador
 * (`drawPropLooks.ts`): um `Sprite` por cima do desenho do móvel, só na JANELA da moldura, com o recorte que o
 * mestre escolheu no encaixe (`EncaixeDaPintura`). O desenho da moldura (`texturas/meioTermo/moveis/pintura.ts`)
 * deixa a janela escura por baixo: a imagem que ainda carrega (ou que não abriu) mostra a tela vazia, não um buraco.
 *
 * Desde 29/12/2026 a bandeira comprida e o tapete com barra também: a janela deles é o miolo do pano (`janelaDaImagem`).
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

/**
 * A janela da imagem no mapa: a mesma conta do desenho (`janelaDaImagem`, com a pegada em casas), posta na
 * caixa do objeto e girada em torno do centro dele, como o desenho. Sem a grade (o teste), a pegada de fábrica.
 */
export function janelaNoMapa(prop: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaForma'>, grade: number | undefined): JanelaNoMapa {
  const comGrade = grade !== undefined && Number.isFinite(grade) && grade > 0
  const janela = janelaDaImagem(prop.mobilia, prop.mobiliaForma, comGrade ? [prop.width / grade, prop.height / grade] : undefined)
  const w = (janela.x1 - janela.x0) * prop.width
  const h = (janela.y1 - janela.y0) * prop.height
  // O meio da janela, no referencial do objeto (o centro dele na origem).
  const ox = ((janela.x0 + janela.x1) / 2 - 0.5) * prop.width
  const oy = ((janela.y0 + janela.y1) / 2 - 0.5) * prop.height
  const rotacao = rotationToRadians(prop.rotation)
  const cos = Math.cos(rotacao)
  const sen = Math.sin(rotacao)
  return { x: prop.x + ox * cos - oy * sen, y: prop.y + ox * sen + oy * cos, w, h, rotacao }
}

/** O sprite de uma pintura, a textura inteira que carregou e o recorte dela que está no sprite. */
export interface ImagemNaPintura {
  readonly sprite: Sprite
  /** A referência que está (ou vai estar) no sprite: outra referência pede carregamento novo. */
  midia: string
  /** A textura inteira (de quem carregou: a do jogador é guardada e repartida, nunca destruída aqui). */
  base: Texture | null
  /** O recorte no sprite e a conta que o fez: mesma conta, mesmo recorte (nada de textura nova a cada `draw`). */
  recorte: { chave: string; textura: Texture } | null
}

export function criarImagemNaPintura(midia: string): ImagemNaPintura {
  const sprite = new Sprite(Texture.EMPTY)
  sprite.anchor.set(0.5)
  sprite.visible = false
  return { sprite, midia, base: null, recorte: null }
}

/** O recorte sai; a textura inteira fica (é de quem carregou). */
function soltarRecorte(no: ImagemNaPintura): void {
  if (no.recorte === null) return
  no.recorte.textura.destroy(false)
  no.recorte = null
}

/** Nova referência: o recorte da antiga sai e o sprite fica vazio até a nova chegar. */
export function trocarMidiaDaPintura(no: ImagemNaPintura, midia: string): void {
  no.midia = midia
  no.base = null
  soltarRecorte(no)
  if (!no.sprite.destroyed) {
    no.sprite.texture = Texture.EMPTY
    no.sprite.visible = false
  }
}

/** A imagem no lugar e no recorte de agora; sem a textura ainda, nada aparece (a janela escura do desenho fica). */
export function encaixarImagemNaPintura(no: ImagemNaPintura, prop: Prop, imagem: ImagemDaPintura, grade: number | undefined): void {
  const { sprite, base } = no
  if (sprite.destroyed) return
  if (base === null || base.destroyed || base.frame.width <= 1 || base.frame.height <= 1) {
    sprite.visible = false
    return
  }
  const janela = janelaNoMapa(prop, grade)
  const r = recorteDaImagem(base.frame.width, base.frame.height, janela.w, janela.h, imagem.fx, imagem.fy, imagem.zoom)
  const chave = `${r.x},${r.y},${r.w},${r.h}`
  if (no.recorte === null || no.recorte.chave !== chave) {
    soltarRecorte(no)
    const frame = new Rectangle(base.frame.x + r.x, base.frame.y + r.y, r.w, r.h)
    no.recorte = { chave, textura: new Texture({ source: base.source, frame }) }
  }
  sprite.texture = no.recorte.textura
  sprite.x = janela.x
  sprite.y = janela.y
  sprite.width = janela.w
  sprite.height = janela.h
  sprite.rotation = janela.rotacao
  sprite.visible = true
  // O medalhão do dirigível é um disco: a máscara vai dentro do sprite, em px do recorte, e cresce e gira com ele.
  if (temMedalhao(prop.mobilia)) recortarEmDisco(sprite, Math.min(r.w, r.h) / 2)
}

function recortarEmDisco(sprite: Sprite, raio: number): void {
  const disco = sprite.mask instanceof Graphics ? sprite.mask : sprite.addChild(new Graphics())
  disco.clear().circle(0, 0, raio).fill(0xffffff)
  sprite.mask = disco
}

/** O objeto saiu (ou deixou de mostrar a imagem): o sprite e o recorte saem; a textura inteira fica. */
export function destruirImagemNaPintura(no: ImagemNaPintura): void {
  soltarRecorte(no)
  no.base = null
  if (!no.sprite.destroyed) {
    no.sprite.removeFromParent()
    no.sprite.destroy({ children: true })
  }
}
