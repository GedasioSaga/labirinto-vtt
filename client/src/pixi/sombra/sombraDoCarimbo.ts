/**
 * A SOMBRA DE CADA CARIMBO na camada delas (22/12/2026, item 2; as contas de antes saíram de `pixi/drawCarimbos.ts`): a
 * silhueta já assada, na caixa dela, e o que o sol da cena muda nela. A silhueta foi assada com a direção de sempre; com
 * o sol novo, uma matriz a leva dali para onde ele manda, sem assar outra. Sem as sombras novas, nada muda.
 */
import { CanvasSource, Matrix, Texture, type Sprite } from 'pixi.js'
import { carimboDoCatalogo } from '../../carimbos/catalogo'
import { ALTURA_DO_JEITO, inversa, matrizDaSombra, matrizDaSombraDoSol, multiplicar, QUADRO_DA_SOMBRA, type JeitoDaSombra, type Matriz } from '../../carimbos/arte'
import { ehTipoImportado } from '../../lib/carimbos'
import { DIRECAO_DA_SOMBRA, solDaCenaAgora, sombrasNovasLigadas } from '../../lib/sombra'
import { ANDAR_DO_CARIMBO, carimboDeCima } from '../../regras/carimbosDeCima'
import { alturaDoCarimbo } from '../../regras/sombra/alturas'
import { MAIOR_SOMBRA } from '../../regras/sombra/projecao'
import type { SolDaCena } from '../../regras/sombra/sol'
import type { TexturaDoCarimbo } from '../../texturas/desenhado/carimbos'
import type { Carimbo } from '../../types/map'
import type { ArteNoPalco } from '../drawCarimbos'

/**
 * O giro de uma sombra no mundo: `rad` em volta do ponto (`px`, `py`). Só o
 * importado tem — a imagem dele gira de verdade (`posicionar`).
 */
export interface GiroDaSombra {
  rad: number
  px: number
  py: number
}

/** O que o sol da cena faz com a sombra assada. */
export interface SombraNoSol {
  /** Do lugar da assada para o lugar novo, em px de mundo. */
  readonly matriz: Matriz
  /** A mesma sombra repetida até o pé, para a do alto não se soltar do corpo: quanto anda e quantas vezes. */
  readonly rastro: { readonly x: number; readonly y: number; readonly vezes: number }
}

/** Uma sombra a pintar: a silhueta na caixa SEM giro e, no importado girado, o giro dela. */
export interface SombraNoPedaco {
  silhueta: CanvasImageSource
  x: number
  y: number
  largura: number
  altura: number
  giro?: GiroDaSombra
  sol?: SombraNoSol
}

/** Um pedaço da camada de sombras: a caixa no mundo e as sombras que caem nele. */
export interface PedacoDeSombra {
  x: number
  y: number
  lado: number
  texels: number
  sombras: SombraNoPedaco[]
  /** A textura que este pedaço já tinha: a pintura padrão repinta a tela dela no lugar, sem alocar outra. */
  textura?: Texture
}

/** Como a silhueta do Desenhado foi deitada no chão (`assarSilhueta`), sem a volta da imagem. Ausente = objeto do chão. */
export function matrizAssada(sombra: TexturaDoCarimbo['sombra']): Matriz | undefined {
  if (sombra.jeito === 'nenhuma') return undefined
  const { x, y } = sombra.direcao
  if (sombra.jeito === 'deslocada') return [1, 0, 0, 1, x * sombra.deslocamento, y * sombra.deslocamento]
  return [1, 0, -sombra.comprimento * x, -sombra.comprimento * y, 0, 0]
}

interface Caixa {
  x: number
  y: number
  largura: number
  altura: number
}

/** Cena sem sol (a cripta): sobra a sombra de contato, curta, para a pedra não flutuar no chão. */
const SOL_DE_CONTATO: SolDaCena = { ...DIRECAO_DA_SOMBRA, comprimento: 0.12, desfoque: 0.12, forca: 0.22 }
/** O rastro repete a silhueta a cada tanto do tamanho dela; menos que isto entre duas não aparece. */
const PASSO_DO_RASTRO = 0.16
const MAXIMO_NO_RASTRO = 8

/** O sol dos carimbos agora; `null` = as sombras novas estão desligadas e vale a sombra assada, como sempre foi. */
export function solDosCarimbos(): SolDaCena | null {
  return sombrasNovasLigadas() ? (solDaCenaAgora() ?? SOL_DE_CONTATO) : null
}

/** Muda = as sombras saem noutro lugar. A força é só a opacidade da camada. */
export function chaveDoSol(sol: SolDaCena | null): string {
  return sol === null ? '' : `${sol.x.toFixed(4)},${sol.y.toFixed(4)},${sol.comprimento}`
}

/** Quantas vezes a altura do desenho a peça tem: a escolhida pelo mestre, a da tabela dos vistos de cima, ou a do próprio desenho. */
function fatorDaAltura(c: Carimbo, jeito: Exclude<JeitoDaSombra, 'nenhuma'>, grid: number, comprimento: number): number {
  const tamanho = c.tamanho / grid
  const doDesenho = ALTURA_DO_JEITO[jeito] * tamanho
  if (doDesenho <= 0 || comprimento <= 0) return 0
  const altura = c.alturaDaSombra !== undefined || carimboDeCima(c.tipo) !== undefined ? alturaDoCarimbo(c, grid) : doDesenho
  return Math.min(altura, MAIOR_SOMBRA / comprimento) / doDesenho
}

function noSol(c: Carimbo, arte: ArteNoPalco, grid: number, sol: SolDaCena): SombraNoSol | undefined {
  const doCatalogo = carimboDoCatalogo(c.tipo)?.sombra ?? 'solta'
  const jeito: JeitoDaSombra = ehTipoImportado(c.tipo) ? 'solta' : doCatalogo
  if (jeito === 'nenhuma') return undefined
  const assada = inversa(arte.assada ?? matrizDaSombra(jeito))
  if (assada === null) return undefined
  const nova = matrizDaSombraDoSol(jeito, sol, fatorDaAltura(c, jeito, grid, sol.comprimento))
  const [a, b, cc, d, e, f] = multiplicar(nova, assada)
  const t = c.tamanho
  // Das unidades do desenho, com o pé na origem, para o mundo.
  const matriz: Matriz = [a, b, cc, d, e * t + c.x - a * c.x - cc * c.y, f * t + c.y - b * c.x - d * c.y]
  // O visto de lado já se deita desde o pé, e a copa é uma folhagem no alto: por baixo dela o sol passa.
  if (jeito === 'em-pe' || jeito === 'baixa' || carimboDeCima(c.tipo)?.andar === ANDAR_DO_CARIMBO.copa) return { matriz, rastro: { x: 0, y: 0, vezes: 0 } }
  const x = nova[4] * t
  const y = nova[5] * t
  return { matriz, rastro: { x, y, vezes: Math.min(MAXIMO_NO_RASTRO, Math.floor(Math.hypot(x, y) / (PASSO_DO_RASTRO * t))) } }
}

function caixaDaSombra(c: Carimbo, arte: ArteNoPalco): Caixa {
  const q = arte.quadroDaSombra ?? QUADRO_DA_SOMBRA
  return { x: c.x + q.esquerda * c.tamanho, y: c.y + q.topo * c.tamanho, largura: q.largura * c.tamanho, altura: q.altura * c.tamanho }
}

/**
 * O giro da sombra do importado: a silhueta é o corpo empurrado pelo sol
 * (`matrizDaSombra('solta')`), então gira em volta do meio dela — o corpo
 * gira, e a sombra continua caindo para o mesmo lado. Sem giro livre, a
 * sombra reta de antes (a inclinação de uns graus nunca a girou): `undefined`.
 */
function giroDaSombra(c: Carimbo): GiroDaSombra | undefined {
  if (!ehTipoImportado(c.tipo) || c.giroLivre !== true || c.giro === 0) return undefined
  const empurrao = matrizDaSombra('solta')
  return { rad: (c.giro * Math.PI) / 180, px: c.x + empurrao[4] * c.tamanho, py: c.y + empurrao[5] * c.tamanho }
}

export function sombraNoPedaco(c: Carimbo, arte: ArteNoPalco, silhueta: CanvasImageSource, grid: number, sol: SolDaCena | null): SombraNoPedaco {
  const giro = giroDaSombra(c)
  const doSol = sol === null ? undefined : noSol(c, arte, grid, sol)
  return { silhueta, ...caixaDaSombra(c, arte), ...(giro === undefined ? {} : { giro }), ...(doSol === undefined ? {} : { sol: doSol }) }
}

/** Da caixa sem giro ao mundo; `null` = fica onde está. */
function matrizNoMundo({ giro, sol }: SombraNoPedaco): Matriz | null {
  if (giro === undefined) return sol?.matriz ?? null
  const cos = Math.cos(giro.rad)
  const sin = Math.sin(giro.rad)
  const girada: Matriz = [cos, sin, -sin, cos, giro.px - cos * giro.px + sin * giro.py, giro.py - sin * giro.px - cos * giro.py]
  return sol === undefined ? girada : multiplicar(sol.matriz, girada)
}

/** A caixa que a sombra ocupa no mundo, já girada e no sol: é por ela que o pedaço sabe que a sombra cai nele. */
export function cercaDaSombra(sombra: SombraNoPedaco): Caixa {
  const m = matrizNoMundo(sombra)
  if (m === null) return { x: sombra.x, y: sombra.y, largura: sombra.largura, altura: sombra.altura }
  const { x: rx, y: ry } = sombra.sol?.rastro ?? { x: 0, y: 0 }
  const xs: number[] = []
  const ys: number[] = []
  for (const x of [sombra.x, sombra.x + sombra.largura]) {
    for (const y of [sombra.y, sombra.y + sombra.altura]) {
      const noX = m[0] * x + m[2] * y + m[4]
      const noY = m[1] * x + m[3] * y + m[5]
      xs.push(noX, noX - rx)
      ys.push(noY, noY - ry)
    }
  }
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  return { x: minX, y: minY, largura: Math.max(...xs) - minX, altura: Math.max(...ys) - minY }
}

export function texturaDaTela(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

/** A pintura padrão do pedaço: as silhuetas numa tela opaca, na resolução do pedaço. */
export function pintarPedacoPadrao(pedaco: PedacoDeSombra): Texture | null {
  const anterior = pedaco.textura?.source.resource
  const tela = anterior instanceof HTMLCanvasElement && anterior.width === pedaco.texels ? anterior : document.createElement('canvas')
  tela.width = pedaco.texels
  tela.height = pedaco.texels
  const g = tela.getContext('2d')
  if (g === null) return null
  g.clearRect(0, 0, pedaco.texels, pedaco.texels)
  const k = pedaco.texels / pedaco.lado
  for (const s of pedaco.sombras) {
    if (s.giro === undefined && s.sol === undefined) {
      g.drawImage(s.silhueta, (s.x - pedaco.x) * k, (s.y - pedaco.y) * k, s.largura * k, s.altura * k)
      continue
    }
    if (s.giro !== undefined && s.sol === undefined) {
      // A silhueta do importado girado: gira em volta do meio da sombra, como o corpo em volta do dele.
      g.save()
      g.translate((s.giro.px - pedaco.x) * k, (s.giro.py - pedaco.y) * k)
      g.rotate(s.giro.rad)
      g.drawImage(s.silhueta, (s.x - s.giro.px) * k, (s.y - s.giro.py) * k, s.largura * k, s.altura * k)
      g.restore()
      continue
    }
    const m = matrizNoMundo(s)
    if (m === null) continue
    const { x, y, vezes } = s.sol?.rastro ?? { x: 0, y: 0, vezes: 0 }
    for (let i = 0; i <= vezes; i += 1) {
      const volta = vezes === 0 ? 0 : i / vezes
      g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, (m[4] - x * volta - pedaco.x) * k, (m[5] - y * volta - pedaco.y) * k)
      g.drawImage(s.silhueta, s.x, s.y, s.largura, s.altura)
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
  if (pedaco.textura !== undefined && tela === anterior) {
    // A mesma tela: só sobe os pixels novos para a placa de vídeo.
    pedaco.textura.source.update()
    return pedaco.textura
  }
  return texturaDaTela(tela)
}

/** A sombra da prévia no lugar dela: um sprite com a silhueta inteira. */
export function porASombraDaPrevia(sprite: Sprite, sombra: SombraNoPedaco): void {
  const { width, height } = sprite.texture.orig
  const m = matrizNoMundo(sombra)
  const naCaixa: Matriz = [sombra.largura / width, 0, 0, sombra.altura / height, sombra.x, sombra.y]
  const [a, b, c, d, e, f] = m === null ? naCaixa : multiplicar(m, naCaixa)
  sprite.setFromMatrix(new Matrix(a, b, c, d, e, f))
}
