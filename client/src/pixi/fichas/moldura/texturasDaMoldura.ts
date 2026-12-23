import { CanvasSource, Texture } from 'pixi.js'
import type { MolduraNaTela } from '../../../types/mapa/visualDasFichas'
import { faixaDaMoldura, raioDaFoto } from './medidas'
import { pintarMoldura } from './pintura'
import { degrau } from './materiais'
import { imagemDaTextura, type RecorteDaArte } from './recorteDaArte'

/**
 * AS TEXTURAS DA MOLDURA (22/12/2026, item 33): o aro, o campo atrás do personagem e o pedaço dele que passa do anel. Tudo
 * pintado uma vez e dividido pelas fichas iguais. Quem recebe uma textura NÃO a destrói: a mais velha sai da lista sozinha,
 * porque uma ficha na tela ainda pode estar com ela (a mesma regra das fotos, `pixi/tokenPhotoSprite.ts`).
 */

/** O raio da ficha dentro da imagem, em px: a comum e a grande. Sobra para o zoom de perto sem borrar. */
const RAIO_NA_IMAGEM = { comum: 128, grande: 192 }
/** Acima deste raio, em px do mapa, a ficha é grande (2 casas ou mais, numa casa de 64). */
const RAIO_GRANDE = 56
const AROS_GUARDADOS = 48
/** Quanto se pinta de aro por quadro: a cena com dezenas de cores entra aos poucos, em vez de segurar a tela. */
const PINTURA_POR_QUADRO_MS = 8
/** Por foto: o deslizante "Sai do anel" passa por várias medidas da mesma. */
const SAIDAS_POR_FOTO = 6

/** Uma imagem com o centro da ficha fora do meio dela, e quantos px de imagem valem um px do mapa. */
export interface PecaDaMoldura {
  readonly textura: Texture
  readonly centroX: number
  readonly centroY: number
  readonly pxPorMundo: number
}

/** Um pedaço de anel, de um ângulo ao outro, como no canvas (0 = leste, no sentido do relógio). */
export type Arco = readonly [de: number, ate: number]

/** A parte do personagem que passa do anel. */
export interface PecaQueSai extends PecaDaMoldura {
  /** Onde um anel em volta da ficha passaria sem riscar a cabeça dela. */
  readonly livres: readonly Arco[]
}

export function raioNaImagem(raio: number): number {
  return raio >= RAIO_GRANDE ? RAIO_NA_IMAGEM.grande : RAIO_NA_IMAGEM.comum
}

function texturaDaTela(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

/** `paraLer`: a tela que se lê de volta fica fora da placa de vídeo; ler de lá segurava a página por quase 100 ms. */
function novaTela(largura: number, altura: number, paraLer = false): { tela: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const ctx = tela.getContext('2d', { willReadFrequently: paraLer })
  // Sem canvas 2d (teste): quem pede fica com a textura vazia, e a ficha não quebra.
  return ctx === null ? null : { tela, ctx }
}

const aros = new Map<string, PecaDaMoldura>()
/** Quem pediu um aro e ficou para o próximo quadro. */
const esperando = new Set<() => void>()
let pintadoNoQuadroMs = 0
let quadroPedido = false

function pedirOProximoQuadro(): void {
  if (quadroPedido) return
  quadroPedido = true
  requestAnimationFrame(() => {
    quadroPedido = false
    pintadoNoQuadroMs = 0
    const agora = [...esperando]
    esperando.clear()
    for (const tentar of agora) tentar()
  })
}

/** `null` = o quadro já pintou o que podia: `tentarDeNovo` é chamada no próximo. */
export function aroDaMoldura(moldura: MolduraNaTela, raio: number, cor: number | null, tentarDeNovo: () => void): PecaDaMoldura | null {
  const naImagem = raioNaImagem(raio)
  const escala = naImagem / raio
  const faixa = Math.round(faixaDaMoldura(raio, moldura) * escala)
  const chave = `${moldura.id}|${faixa}|${naImagem}|${cor ?? '-'}`
  const guardado = aros.get(chave)
  if (guardado !== undefined) {
    // Usado agora: vai para o fim da fila.
    aros.delete(chave)
    aros.set(chave, guardado)
    return { ...guardado, pxPorMundo: escala }
  }
  pedirOProximoQuadro()
  if (pintadoNoQuadroMs >= PINTURA_POR_QUADRO_MS) {
    esperando.add(tentarDeNovo)
    return null
  }
  const antes = performance.now()
  const { lado, pixels } = pintarMoldura({ id: moldura.id, raio: naImagem, faixa, cor })
  const nova = novaTela(lado, lado)
  nova?.ctx.putImageData(new ImageData(pixels, lado, lado), 0, 0)
  const peca: PecaDaMoldura = { textura: nova === null ? Texture.EMPTY : texturaDaTela(nova.tela), centroX: lado / 2, centroY: lado / 2, pxPorMundo: escala }
  pintadoNoQuadroMs += performance.now() - antes
  aros.set(chave, peca)
  while (aros.size > AROS_GUARDADOS) {
    const velha = aros.keys().next().value
    if (velha === undefined) break
    aros.delete(velha)
  }
  return peca
}

const LADO_DO_CAMPO = 128
let campo: Texture | null = null

/** O disco atrás do personagem recortado: claro no meio, escuro na beira. Branco, para o `tint` dar a cor. */
export function campoDaMoldura(): Texture {
  if (campo !== null) return campo
  const nova = novaTela(LADO_DO_CAMPO, LADO_DO_CAMPO)
  if (nova === null) return Texture.EMPTY
  const meio = LADO_DO_CAMPO / 2
  const tinta = nova.ctx.createRadialGradient(meio, meio * 0.82, 0, meio, meio, meio)
  tinta.addColorStop(0, '#ffffff')
  tinta.addColorStop(0.55, '#d2d2d2')
  tinta.addColorStop(1, '#8a8a8a')
  nova.ctx.fillStyle = tinta
  nova.ctx.beginPath()
  nova.ctx.arc(meio, meio, meio - 1, 0, Math.PI * 2)
  nova.ctx.fill()
  campo = texturaDaTela(nova.tela)
  return campo
}

/** Onde a foto fica quando o personagem sai do anel: o meio dela e o tamanho, em px do mapa. */
export interface EncaixeDaFoto {
  readonly x: number
  readonly y: number
  readonly escala: number
}

/** Sem sair, a cabeça para aqui, em partes do raio da foto: rente ao alto, o aro redondo cortaria o chapéu. */
const ALTO_DE_DENTRO = 0.9
/** Quanto a cabeça passa do anel com "Sai do anel" em 100%, em partes do raio da ficha. */
const SAIDA_MAXIMA = 0.9
/** Até quanto a arte cresce para encher o anel: desenho pequeno numa imagem quase vazia não vira um borrão. */
const AUMENTO_MAXIMO = 2.8
/** Até onde a figura chega de cada lado, em partes do raio da ficha: a asa aberta cabe inteira, sem tomar a mesa. */
const LADO_MAXIMO = 2.4
/** O busto (`RecorteDaArte.busto`) fica daqui para cima, em partes do raio da foto: o rosto aparece no meio do anel. */
const LINHA_DO_BUSTO = 0.7

/**
 * O personagem fica de pé na beira de baixo do anel e a cabeça passa da de cima; com `sai` 0, ela fica inteira dentro. A
 * largura da imagem não fica menor que no encaixe de dentro (`fitPhotoSprite`), menos na arte de corpo inteiro: ali o anel
 * só mostraria orelha e chapéu, e ela diminui até o rosto caber. A arte pequena, que nem crescendo chega ao alto, fica
 * apoiada embaixo. Pura.
 */
export function encaixeDoPersonagem(recorte: RecorteDaArte, largura: number, altura: number, raio: number, daFoto: number, sai: number): EncaixeDaFoto {
  const topo = sai === 0 ? -daFoto * ALTO_DE_DENTRO : -(daFoto + (raio * SAIDA_MAXIMA * sai) / 100)
  const deDentro = Math.max((daFoto * 2) / largura, (daFoto * 2) / altura)
  const dePe = (daFoto - topo) / ((recorte.baixo - recorte.alto) * altura)
  const doBusto = (daFoto * LINHA_DO_BUSTO - topo) / ((recorte.busto - recorte.alto) * altura)
  const ladoMaior = Math.max(recorte.eixo - recorte.esquerda, recorte.direita - recorte.eixo) * largura
  const maior = Math.min(deDentro * AUMENTO_MAXIMO, (raio * LADO_MAXIMO) / ladoMaior)
  const escala = Math.max(Math.min(deDentro, doBusto), Math.min(dePe, maior))
  const y = escala < dePe ? daFoto + (0.5 - recorte.baixo) * altura * escala : topo + (0.5 - recorte.alto) * altura * escala
  return { x: (0.5 - recorte.eixo) * largura * escala, y, escala }
}

/** O seno do ângulo em que o corpo começa a passar por cima do aro, e o em que já passou inteiro. */
const PASSA_POR_CIMA = { de: 0.12, ate: 0.4 }
/** A sombra do personagem: funda em cima do aro, leve no chão. */
const SOMBRA_DO_CORPO = { noAro: 0.6, noChao: 0.3, borrao: 0.11, desvio: 0.07 }

/** Em quanto a arte cortada pela largura some, em partes do raio. */
const SUMICO_DO_LADO = 0.5

/** O anel de quem chama passa por aqui, em partes do raio: logo por fora do aro. */
const RAIO_DO_ANEL_DE_FORA = 1.05
/** De quantos em quantos pedaços da meia volta de cima se pergunta se há corpo. */
const PASSOS_DA_MEIA_VOLTA = 120

const saidas = new WeakMap<object, Map<string, PecaQueSai | null>>()

/** O pedaço do personagem que passa por cima do aro, com a sombra que ele deixa. `null` = a foto não pôde ser lida. */
export function saidaDaMoldura(foto: Texture, encaixe: EncaixeDaFoto, moldura: MolduraNaTela, raio: number): PecaQueSai | null {
  const daFoto = raioDaFoto(raio, moldura)
  const chave = [raioNaImagem(raio), raio, daFoto, encaixe.x, encaixe.y, encaixe.escala].map((n) => n.toFixed(2)).join('|')
  let daImagem = saidas.get(foto.source)
  if (daImagem === undefined) {
    daImagem = new Map()
    saidas.set(foto.source, daImagem)
  }
  const guardada = daImagem.get(chave)
  if (guardada !== undefined) return guardada
  const peca = pintarSaida(foto, encaixe, raio, daFoto)
  daImagem.set(chave, peca)
  while (daImagem.size > SAIDAS_POR_FOTO) {
    const velha = daImagem.keys().next().value
    if (velha === undefined) break
    daImagem.delete(velha)
  }
  return peca
}

function pintarSaida(foto: Texture, encaixe: EncaixeDaFoto, raio: number, daFoto: number): PecaQueSai | null {
  const imagem = imagemDaTextura(foto)
  if (imagem === null) return null
  const k = raioNaImagem(raio) / raio
  const folga = raio * (SOMBRA_DO_CORPO.borrao * 2 + SOMBRA_DO_CORPO.desvio)
  const meiaLargura = Math.min(raio * LADO_MAXIMO, Math.abs(encaixe.x) + (foto.width * encaixe.escala) / 2) + folga
  const topo = Math.min(raio * 2.2, (foto.height * encaixe.escala) / 2 - encaixe.y) + folga
  const largura = Math.max(2, Math.ceil(meiaLargura * 2 * k))
  const altura = Math.max(2, Math.ceil(topo * k))
  const cx = largura / 2
  const corpo = novaTela(largura, altura, true)
  const pronta = novaTela(largura, altura)
  if (corpo === null || pronta === null) return null

  corpo.ctx.imageSmoothingQuality = 'high'
  corpo.ctx.translate(cx + encaixe.x * k, altura + encaixe.y * k)
  corpo.ctx.scale(encaixe.escala * k, encaixe.escala * k)
  corpo.ctx.drawImage(imagem, -foto.width / 2, -foto.height / 2)
  corpo.ctx.setTransform(1, 0, 0, 1, 0, 0)
  const livres: Arco[] = []
  try {
    const alfas = esmaecerAsBeiras(corpo.ctx, largura, altura, cx, raio * SUMICO_DO_LADO * k)
    livres.push(...arcosLivres(alfas, largura, altura, raio * RAIO_DO_ANEL_DE_FORA * k))
  } catch {
    return null
  }

  const { ctx } = pronta
  const anel = (fora: number, dentro: number) => {
    ctx.beginPath()
    ctx.rect(0, 0, largura, altura)
    ctx.arc(cx, altura, dentro * k, 0, Math.PI * 2, true)
    ctx.clip('evenodd')
    if (fora < Infinity) {
      ctx.beginPath()
      ctx.arc(cx, altura, fora * k, 0, Math.PI * 2)
      ctx.clip()
    }
  }
  const sombrear = (fora: number, dentro: number, forca: number) => {
    ctx.save()
    anel(fora, dentro)
    // Só a sombra: o corpo é desenhado longe, e a sombra dele cai no lugar.
    const longe = largura * 3
    ctx.shadowColor = `rgba(20, 14, 10, ${forca})`
    ctx.shadowBlur = raio * SOMBRA_DO_CORPO.borrao * k
    ctx.shadowOffsetX = longe + raio * SOMBRA_DO_CORPO.desvio * k * 0.6
    ctx.shadowOffsetY = raio * SOMBRA_DO_CORPO.desvio * k
    ctx.drawImage(corpo.tela, -longe, 0)
    ctx.restore()
  }
  sombrear(raio, daFoto, SOMBRA_DO_CORPO.noAro)
  sombrear(Infinity, raio, SOMBRA_DO_CORPO.noChao)
  ctx.drawImage(corpo.tela, 0, 0)
  return { textura: texturaDaTela(pronta.tela), centroX: cx, centroY: altura, pxPorMundo: k, livres }
}

/**
 * O corpo só passa por cima do aro na parte do alto; perto da linha do meio ele some por baixo dele, sem risco reto. A arte
 * que nem assim coube de lado (`LADO_MAXIMO`) some aos poucos nos últimos `sumico` px, em vez de acabar numa reta.
 */
function esmaecerAsBeiras(ctx: CanvasRenderingContext2D, largura: number, altura: number, cx: number, sumico: number): Uint8ClampedArray {
  const quadro = ctx.getImageData(0, 0, largura, altura)
  const { data } = quadro
  let corta = false
  for (let y = 0; y < altura && !corta; y += 1) corta = data[y * largura * 4 + 3] > 0 || data[(y * largura + largura - 1) * 4 + 3] > 0
  for (let y = 0; y < altura; y += 1) {
    const dy = altura - y - 0.5
    for (let x = 0; x < largura; x += 1) {
      const i = (y * largura + x) * 4 + 3
      if (data[i] === 0) continue
      const dx = x + 0.5 - cx
      data[i] *= degrau(PASSA_POR_CIMA.de, PASSA_POR_CIMA.ate, dy / Math.sqrt(dx * dx + dy * dy)) * (corta ? degrau(0, sumico, cx - Math.abs(dx)) : 1)
    }
  }
  ctx.putImageData(quadro, 0, 0)
  return data
}

/** O corpo só cobre a meia volta de cima (`esmaecerAsBeiras`): a de baixo é livre inteira. */
function arcosLivres(pixels: Uint8ClampedArray, largura: number, altura: number, raio: number): Arco[] {
  const arcos: Arco[] = []
  let de: number | null = 0
  for (let passo = 0; passo <= PASSOS_DA_MEIA_VOLTA; passo += 1) {
    const angulo = Math.PI * (1 + passo / PASSOS_DA_MEIA_VOLTA)
    const x = Math.floor(largura / 2 + Math.cos(angulo) * raio)
    const y = Math.floor(altura + Math.sin(angulo) * raio)
    const coberto = x >= 0 && x < largura && y >= 0 && y < altura && pixels[(y * largura + x) * 4 + 3] > 127
    if (coberto && de !== null) {
      arcos.push([de, angulo])
      de = null
    } else if (!coberto && de === null) de = angulo
  }
  if (de !== null) arcos.push([de, Math.PI * 2])
  return arcos
}
