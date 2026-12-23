/**
 * A SOMBRA DE CADA CARIMBO na camada delas (22/12/2026, item 2; as contas de antes saíram de `pixi/drawCarimbos.ts`): a
 * silhueta já assada, na caixa dela, e o que o sol da cena muda nela. A silhueta foi assada com a direção de sempre e a
 * beira quase firme; com o sol novo, uma matriz (na peça baixa, um leque delas) a leva dali para onde ele manda, sem
 * assar outra, e a borda macia é do pedaço inteiro, na mesma medida da parede e do móvel. Sem as sombras novas, nada
 * muda.
 */
import { CanvasSource, Matrix, Texture, type Sprite } from 'pixi.js'
import { carimboDoCatalogo } from '../../carimbos/catalogo'
import { ALTURA_DO_JEITO, inversa, matrizDaSombra, matrizesDaSombraDoSol, multiplicar, QUADRO_DA_SOMBRA, type JeitoDaSombra, type Matriz } from '../../carimbos/arte'
import { ehTipoImportado } from '../../lib/carimbos'
import { DIRECAO_DA_SOMBRA, solDaCenaAgora, sombrasNovasLigadas } from '../../lib/sombra'
import { ANDAR_DO_CARIMBO, carimboDeCima } from '../../regras/carimbosDeCima'
import { alturaDoCarimbo } from '../../regras/sombra/alturas'
import { desvioDaBorda, MAIOR_SOMBRA } from '../../regras/sombra/projecao'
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
  /** Do lugar da assada para o lugar novo, em px de mundo: uma por cópia da silhueta, e juntas são uma sombra só. */
  readonly matrizes: readonly Matriz[]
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
  /** O desvio da borda macia (`bordaDoSol`), em px de mundo; 0 = como a silhueta foi assada. */
  borda: number
  /** Com o sol da cena, onde o mapa acaba, em px de mundo: a sombra é cortada ali, como a da parede. Ausente = não corta. */
  fimDoMapa?: { largura: number; altura: number }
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
/** Até onde uma borda chega, em desvios: além disto não sobra nada que se veja. */
const DESVIOS_DA_BORDA = 3
/** O desvio, em px, com que o borrão ainda sai liso: a borda maior é borrada numa tela menor, e custa o mesmo. */
const DESVIO_NA_TELA_PEQUENA = 2

/** O sol dos carimbos agora; `null` = as sombras novas estão desligadas e vale a sombra assada, como sempre foi. */
export function solDosCarimbos(): SolDaCena | null {
  return sombrasNovasLigadas() ? (solDaCenaAgora() ?? SOL_DE_CONTATO) : null
}

/** Muda = as sombras saem noutro lugar. A força é só a opacidade da camada. */
export function chaveDoSol(sol: SolDaCena | null): string {
  return sol === null ? '' : `${sol.x.toFixed(4)},${sol.y.toFixed(4)},${sol.comprimento},${sol.desfoque}`
}

/** A borda macia do sol, em px de mundo. */
export function bordaDoSol(sol: SolDaCena | null, grid: number): number {
  return sol === null ? 0 : desvioDaBorda(sol.desfoque) * grid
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
  const novas = matrizesDaSombraDoSol(jeito, sol, fatorDaAltura(c, jeito, grid, sol.comprimento))
  const t = c.tamanho
  const matrizes = novas.map((nova): Matriz => {
    const [a, b, cc, d, e, f] = multiplicar(nova, assada)
    // Das unidades do desenho, com o pé na origem, para o mundo.
    return [a, b, cc, d, e * t + c.x - a * c.x - cc * c.y, f * t + c.y - b * c.x - d * c.y]
  })
  // O visto de lado já se deita desde o pé, e a copa é uma folhagem no alto: por baixo dela o sol passa.
  if (jeito === 'em-pe' || jeito === 'baixa' || carimboDeCima(c.tipo)?.andar === ANDAR_DO_CARIMBO.copa) return { matrizes, rastro: { x: 0, y: 0, vezes: 0 } }
  const x = novas[0][4] * t
  const y = novas[0][5] * t
  return { matrizes, rastro: { x, y, vezes: Math.min(MAXIMO_NO_RASTRO, Math.floor(Math.hypot(x, y) / (PASSO_DO_RASTRO * t))) } }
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

/** Da caixa sem giro ao mundo, uma por cópia; `null` = fica onde está. */
function matrizesNoMundo({ giro, sol }: SombraNoPedaco): readonly Matriz[] | null {
  if (giro === undefined) return sol?.matrizes ?? null
  const cos = Math.cos(giro.rad)
  const sin = Math.sin(giro.rad)
  const girada: Matriz = [cos, sin, -sin, cos, giro.px - cos * giro.px + sin * giro.py, giro.py - sin * giro.px - cos * giro.py]
  return sol === undefined ? [girada] : sol.matrizes.map((m) => multiplicar(m, girada))
}

/** A caixa que a sombra ocupa no mundo, já girada, no sol e com a borda macia: é por ela que o pedaço sabe que a sombra cai nele. */
export function cercaDaSombra(sombra: SombraNoPedaco, borda: number): Caixa {
  const { x, y, largura, altura } = semABorda(sombra)
  const folga = DESVIOS_DA_BORDA * borda
  return { x: x - folga, y: y - folga, largura: largura + 2 * folga, altura: altura + 2 * folga }
}

function semABorda(sombra: SombraNoPedaco): Caixa {
  const matrizes = matrizesNoMundo(sombra)
  if (matrizes === null) return { x: sombra.x, y: sombra.y, largura: sombra.largura, altura: sombra.altura }
  const { x: rx, y: ry } = sombra.sol?.rastro ?? { x: 0, y: 0 }
  const xs: number[] = []
  const ys: number[] = []
  for (const x of [sombra.x, sombra.x + sombra.largura]) {
    for (const y of [sombra.y, sombra.y + sombra.altura]) {
      for (const m of matrizes) {
        const noX = m[0] * x + m[2] * y + m[4]
        const noY = m[1] * x + m[3] * y + m[5]
        xs.push(noX, noX - rx)
        ys.push(noY, noY - ry)
      }
    }
  }
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  return { x: minX, y: minY, largura: Math.max(...xs) - minX, altura: Math.max(...ys) - minY }
}

export function texturaDaTela(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

/** As silhuetas em `g`, com o ponto (`x0`, `y0`) do mundo no canto e `k` px por px de mundo. */
function porAsSilhuetas(g: CanvasRenderingContext2D, sombras: readonly SombraNoPedaco[], x0: number, y0: number, k: number): void {
  for (const s of sombras) {
    if (s.giro === undefined && s.sol === undefined) {
      g.drawImage(s.silhueta, (s.x - x0) * k, (s.y - y0) * k, s.largura * k, s.altura * k)
      continue
    }
    if (s.giro !== undefined && s.sol === undefined) {
      // A silhueta do importado girado: gira em volta do meio da sombra, como o corpo em volta do dele.
      g.save()
      g.translate((s.giro.px - x0) * k, (s.giro.py - y0) * k)
      g.rotate(s.giro.rad)
      g.drawImage(s.silhueta, (s.x - s.giro.px) * k, (s.y - s.giro.py) * k, s.largura * k, s.altura * k)
      g.restore()
      continue
    }
    const { x, y, vezes } = s.sol?.rastro ?? { x: 0, y: 0, vezes: 0 }
    for (const m of matrizesNoMundo(s) ?? []) {
      for (let i = 0; i <= vezes; i += 1) {
        const volta = vezes === 0 ? 0 : i / vezes
        g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, (m[4] - x * volta - x0) * k, (m[5] - y * volta - y0) * k)
        g.drawImage(s.silhueta, s.x, s.y, s.largura, s.altura)
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
}

/** A tela em que o borrão é feito, uma só para todos os pedaços. */
let telaDoBorrao: HTMLCanvasElement | null = null

/**
 * As mesmas silhuetas com a borda macia: juntas numa tela com folga em volta, o borrão leva todas para o pedaço de uma
 * vez, e onde duas se cruzam não escurece em dobro. A folga traz a beira da sombra que está logo fora dele, e os
 * vizinhos emendam. Sem `filter` (Safari antigo) a borda fica firme, como a da silhueta.
 */
function porAsSilhuetasMacias(g: CanvasRenderingContext2D, { sombras, x, y, lado, texels, borda }: PedacoDeSombra): void {
  const k = texels / lado
  const menor = Math.max(1, (borda * k) / DESVIO_NA_TELA_PEQUENA)
  const escala = k / menor
  const folga = Math.ceil(DESVIOS_DA_BORDA * borda * escala) + 1
  const n = Math.ceil(lado * escala) + 2 * folga
  telaDoBorrao ??= document.createElement('canvas')
  // Trocar o tamanho também a limpa.
  telaDoBorrao.width = n
  telaDoBorrao.height = n
  const pequena = telaDoBorrao.getContext('2d')
  if (pequena === null) return
  porAsSilhuetas(pequena, sombras, x - folga / escala, y - folga / escala, escala)
  // A tela por cima dela mesma, borrada: 'copy' deixa só o que saiu do borrão.
  pequena.globalCompositeOperation = 'copy'
  pequena.filter = `blur(${(borda * escala).toFixed(2)}px)`
  pequena.drawImage(telaDoBorrao, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(telaDoBorrao, -folga * menor, -folga * menor, n * menor, n * menor)
}

/** A pintura padrão do pedaço: as silhuetas numa tela, na resolução do pedaço, com a borda que o sol pede. */
export function pintarPedacoPadrao(pedaco: PedacoDeSombra): Texture | null {
  const anterior = pedaco.textura?.source.resource
  const tela = anterior instanceof HTMLCanvasElement && anterior.width === pedaco.texels ? anterior : document.createElement('canvas')
  tela.width = pedaco.texels
  tela.height = pedaco.texels
  const g = tela.getContext('2d')
  if (g === null) return null
  const k = pedaco.texels / pedaco.lado
  g.clearRect(0, 0, pedaco.texels, pedaco.texels)
  if (pedaco.fimDoMapa !== undefined) {
    // Trocar o tamanho da tela, no começo de cada pintura, já desfaz o corte da anterior.
    g.beginPath()
    g.rect(-pedaco.x * k, -pedaco.y * k, pedaco.fimDoMapa.largura * k, pedaco.fimDoMapa.altura * k)
    g.clip()
  }
  if (pedaco.borda > 0) porAsSilhuetasMacias(g, pedaco)
  else porAsSilhuetas(g, pedaco.sombras, pedaco.x, pedaco.y, k)
  if (pedaco.textura !== undefined && tela === anterior) {
    // A mesma tela: só sobe os pixels novos para a placa de vídeo.
    pedaco.textura.source.update()
    return pedaco.textura
  }
  return texturaDaTela(tela)
}

/** Do leque, a cópia que melhor passa pela sombra inteira: a do meio de um dos lados. A do meio dele é a deitada, uma linha na horizontal. */
const NO_LEQUE_DA_PREVIA = 0.75

/** A sombra da prévia no lugar dela: um sprite com a silhueta inteira. */
export function porASombraDaPrevia(sprite: Sprite, sombra: SombraNoPedaco): void {
  const { width, height } = sprite.texture.orig
  const matrizes = matrizesNoMundo(sombra) ?? []
  const m = matrizes.at(Math.floor(matrizes.length * NO_LEQUE_DA_PREVIA))
  const naCaixa: Matriz = [sombra.largura / width, 0, 0, sombra.altura / height, sombra.x, sombra.y]
  const [a, b, c, d, e, f] = m === undefined ? naCaixa : multiplicar(m, naCaixa)
  sprite.setFromMatrix(new Matrix(a, b, c, d, e, f))
}
