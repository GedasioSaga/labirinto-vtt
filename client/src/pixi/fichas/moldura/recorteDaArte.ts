import type { Texture } from 'pixi.js'

/**
 * A ARTE DE FUNDO TRANSPARENTE (22/12/2026, item 33): só ela pode sair do anel. Aqui se descobre se a imagem é um
 * personagem recortado e onde ele está dentro dela. Tudo de 0 a 1, em partes da imagem.
 */
export interface RecorteDaArte {
  /** Onde o personagem começa e acaba, de cima para baixo. */
  readonly alto: number
  readonly baixo: number
  /** Onde ele começa e acaba de lado, asa e arma inclusive. */
  readonly esquerda: number
  readonly direita: number
  /** O meio dele, de lado: o eixo da cabeça e do peito, e não o da espada que sobra para um lado. */
  readonly eixo: number
  /** Até aqui, de cima para baixo, vai metade do corpo: a cabeça inteira está para cima desta linha, mesmo embaixo de orelha comprida. */
  readonly busto: number
}

/** O lado da cópia pequena em que a imagem é lida. */
const LADO = 64
/** Abaixo disto o ponto conta como vazio (0 a 255): a sombra fraca de algumas artes não é corpo. */
const ALFA_DE_CORPO = 60
/** Menos vazio que isto é retrato quadrado de canto redondo, e não recorte. */
const VAZIO_MINIMO = 0.1
/** Quanto do círculo da caixa tem de estar cheio para a arte ser uma ficha redonda já pronta, com o anel dela. */
const CHEIO_DE_DISCO = 0.95
/** Quanto da largura pode estar cheia na primeira linha: mais que isto, a cabeça já veio cortada reta pela imagem. */
const CORTE_RETO = 0.3

/** O recorte pelos alfas de uma imagem de `lado` x `lado`; `null` = opaca, disco pronto ou cortada no alto. Pura. */
export function medirRecorte(alfas: ArrayLike<number>, lado: number): RecorteDaArte | null {
  const cheio = (x: number, y: number) => alfas[y * lado + x] >= ALFA_DE_CORPO
  let alto = lado
  let baixo = -1
  let esquerda = lado
  let direita = -1
  let total = 0
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      if (!cheio(x, y)) continue
      total += 1
      if (y < alto) alto = y
      if (y > baixo) baixo = y
      if (x < esquerda) esquerda = x
      if (x > direita) direita = x
    }
  }
  if (total === 0 || total > lado * lado * (1 - VAZIO_MINIMO)) return null

  if (alto === 0) {
    let naBeira = 0
    for (let x = 0; x < lado; x += 1) if (cheio(x, 0)) naBeira += 1
    if (naBeira > lado * CORTE_RETO) return null
  }

  const cx = (esquerda + direita) / 2
  const cy = (alto + baixo) / 2
  const rx = (direita - esquerda + 1) / 2
  const ry = (baixo - alto + 1) / 2
  let noDisco = 0
  let doDisco = 0
  let somaDoEixo = 0
  let pesoDoEixo = 0
  let acimaDaqui = 0
  let busto = baixo + 1
  for (let y = alto; y <= baixo; y += 1) {
    for (let x = esquerda; x <= direita; x += 1) {
      const dentro = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
      if (dentro) doDisco += 1
      if (!cheio(x, y)) continue
      if (dentro) noDisco += 1
      if (y <= cy) {
        somaDoEixo += x + 0.5
        pesoDoEixo += 1
      }
      acimaDaqui += 1
    }
    if (busto > baixo && acimaDaqui >= total / 2) busto = y + 1
  }
  if (noDisco > doDisco * CHEIO_DE_DISCO) return null
  return {
    alto: alto / lado,
    baixo: (baixo + 1) / lado,
    esquerda: esquerda / lado,
    direita: (direita + 1) / lado,
    eixo: pesoDoEixo === 0 ? 0.5 : somaDoEixo / pesoDoEixo / lado,
    busto: busto / lado,
  }
}

/** O que o canvas desenha. A foto de arquivo chega do Pixi como `ImageBitmap`; a embutida, como `Image`. */
export function imagemDaTextura(textura: Texture): CanvasImageSource | null {
  const recurso: unknown = textura.source.resource
  if (typeof ImageBitmap !== 'undefined' && recurso instanceof ImageBitmap) return recurso
  if (recurso instanceof HTMLImageElement || recurso instanceof HTMLCanvasElement) return recurso
  return null
}

const medidos = new WeakMap<object, RecorteDaArte | null>()

/** O recorte da foto, medido uma vez por textura. Foto que o navegador não deixa ler conta como opaca. */
export function recorteDaArte(textura: Texture): RecorteDaArte | null {
  const guardado = medidos.get(textura.source)
  if (guardado !== undefined) return guardado
  const imagem = imagemDaTextura(textura)
  if (imagem === null) return null
  const recorte = lerRecorte(imagem)
  medidos.set(textura.source, recorte)
  return recorte
}

function lerRecorte(imagem: CanvasImageSource): RecorteDaArte | null {
  const tela = document.createElement('canvas')
  tela.width = LADO
  tela.height = LADO
  const ctx = tela.getContext('2d', { willReadFrequently: true })
  if (ctx === null) return null
  ctx.drawImage(imagem, 0, 0, LADO, LADO)
  try {
    const { data } = ctx.getImageData(0, 0, LADO, LADO)
    return medirRecorte(Uint8Array.from({ length: LADO * LADO }, (_, i) => data[i * 4 + 3]), LADO)
  } catch {
    return null
  }
}
