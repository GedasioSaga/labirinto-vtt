/**
 * DO DESENHO EM CURVAS PARA A IMAGEM PRONTA: cada aparência de pino vira uma imagem guardada, e o mapa só a cola. É isto que deixa 300 pinos leves.
 * As mesmas imagens servem ao mapa (`camadaDePinos.ts`) e às miniaturas da bandeja, do cartão e da lista (`components/pinos/MiniDoPino.tsx`).
 */
import { criarPena, elipse, noCanvas, type Ctx } from '../../loja/arte/pena'
import { FORMAS } from '../../regras/pinos/formas'
import type { FormaDoPino, MaterialDoPino } from '../../types/mapa/pinosDeIntencao'
import { SILHUETA, pintarIcone, pintarPino, type JanelaDaFoto } from './arte'

/** Um desenho pronto: a tela e a caixa dela, nas unidades do desenho. */
export interface Pintura {
  tela: OffscreenCanvas
  x: number
  y: number
  w: number
  h: number
}
export interface CaraDoPino {
  forma: FormaDoPino
  material: MaterialDoPino
  cor: string
  icone: string
  /** A imagem da cabeça, já segura para mostrar; `null` = o ícone. */
  foto: string | null
}

const TETO_DE_IMAGENS = 1400
/** Os tamanhos em que se pinta: entre um e outro a imagem se estica, e ninguém nota. */
const DEGRAU = 0.2
const NITIDEZ_MAX = 2
export const nitidez = (): number => Math.min(NITIDEZ_MAX, globalThis.devicePixelRatio || 1)

// ---------------------------------------------------------------- as fotos do mestre
interface Foto {
  id: number
  imagem: HTMLImageElement | null
}
const fotos = new Map<string, Foto>()
const aoChegar = new Set<() => void>()
/** Avisa quando uma foto acaba de abrir. Devolve quem para de ouvir. */
export function quandoFotoChegar(fn: () => void): () => void {
  aoChegar.add(fn)
  return () => {
    aoChegar.delete(fn)
  }
}
function fotoDe(url: string): Foto {
  const guardada = fotos.get(url)
  if (guardada !== undefined) return guardada
  const nova: Foto = { id: fotos.size + 1, imagem: null }
  fotos.set(url, nova)
  const imagem = new Image()
  imagem.onload = () => {
    nova.imagem = imagem
    for (const fn of [...aoChegar]) fn()
  }
  imagem.src = url
  return nova
}
function colarFoto(ctx: Ctx, imagem: HTMLImageElement, { d, caixa: [x, y, w, h] }: JanelaDaFoto): void {
  const e = Math.max(w / imagem.width, h / imagem.height)
  ctx.save()
  ctx.clip(new Path2D(d))
  ctx.drawImage(imagem, x + (w - imagem.width * e) / 2, y + (h - imagem.height * e) / 2, imagem.width * e, imagem.height * e)
  ctx.restore()
}

// ---------------------------------------------------------------- as imagens guardadas
const guardadas = new Map<string, Pintura>()
function guardar(chave: string, fazer: () => Pintura): Pintura {
  const pronta = guardadas.get(chave)
  if (pronta !== undefined) return pronta
  const nova = fazer()
  if (guardadas.size > TETO_DE_IMAGENS) guardadas.clear()
  guardadas.set(chave, nova)
  return nova
}
const degrauDe = (e: number): number => Math.max(DEGRAU, Math.ceil(e / DEGRAU - 0.001) * DEGRAU)

function pintura(x: number, y: number, w: number, h: number, e: number, pintar: (ctx: Ctx) => void): Pintura {
  const tela = new OffscreenCanvas(Math.max(1, Math.ceil(w * e)), Math.max(1, Math.ceil(h * e)))
  const ctx = tela.getContext('2d')
  if (ctx !== null) {
    ctx.setTransform(e, 0, 0, e, -x * e, -y * e)
    pintar(ctx)
  }
  return { tela, x, y, w: tela.width / e, h: tela.height / e }
}

const chaveDaCara = (p: CaraDoPino, foto: number): string => `${p.forma}|${p.cor}|${p.material}|${p.icone}|${foto}`
/** A última imagem de cada cara, em qualquer degrau: segura o lugar enquanto a do degrau certo espera a vez. */
const ultimas = new Map<string, Pintura>()

/** A imagem do pino neste tamanho (`escala` = pixels da tela por unidade do desenho). `cinza` = já usado. */
export function imagemDoPino(p: CaraDoPino, escala: number, cinza = false): Pintura {
  const e = degrauDe(escala) * nitidez()
  const foto = p.foto === null ? null : fotoDe(p.foto)
  const imagem = foto?.imagem ?? null
  const cara = `${chaveDaCara(p, foto !== null && imagem !== null ? foto.id : 0)}|${cinza ? 1 : 0}`
  return guardar(`${cara}|${e.toFixed(2)}`, () => {
    const nova = cinza ? emCinza(imagemDoPino(p, escala), e) : doPino(p, imagem, e)
    if (ultimas.size > TETO_DE_IMAGENS) ultimas.clear()
    ultimas.set(cara, nova)
    return nova
  })
}
/** A imagem que já existe: a deste tamanho (`certa`) ou a de outro degrau. `null` = esta cara ainda não foi pintada. */
export function imagemPronta(p: CaraDoPino, escala: number, cinza: boolean): { pintura: Pintura; certa: boolean } | null {
  const foto = p.foto === null ? null : fotoDe(p.foto)
  const cara = `${chaveDaCara(p, foto !== null && foto.imagem !== null ? foto.id : 0)}|${cinza ? 1 : 0}`
  const certa = guardadas.get(`${cara}|${(degrauDe(escala) * nitidez()).toFixed(2)}`)
  if (certa !== undefined) return { pintura: certa, certa: true }
  const outra = ultimas.get(cara)
  return outra === undefined ? null : { pintura: outra, certa: false }
}
function doPino(p: CaraDoPino, imagem: HTMLImageElement | null, e: number): Pintura {
  const [x, y, w, h] = FORMAS[p.forma].cabe
  return pintura(x - 6, y - 8, w + 16, h + 18, e, (ctx) => {
    const { passos, janela } = pintarPino({ ...p, foto: imagem !== null })
    if (janela === null || imagem === null) {
      noCanvas(ctx, passos)
      return
    }
    noCanvas(ctx, passos.slice(0, janela.depoisDe))
    colarFoto(ctx, imagem, janela)
    noCanvas(ctx, passos.slice(janela.depoisDe))
  })
}
const emCinza = (cor: Pintura, e: number): Pintura =>
  pintura(cor.x, cor.y, cor.w, cor.h, e, (ctx) => {
    ctx.filter = 'grayscale(0.9) brightness(0.86) contrast(0.9)'
    ctx.drawImage(cor.tela, cor.x, cor.y, cor.w, cor.h)
  })

/** A sombra de quem está em pé, deitada para baixo e para a direita. `null` = a forma já leva a sombra no desenho. */
export function sombraDoPino(forma: FormaDoPino, escala: number): Pintura | null {
  const silhueta = SILHUETA[forma]
  if (silhueta === undefined) return null
  const e = degrauDe(escala) * nitidez() * 0.6
  return guardar(`sombra|${forma}|${e.toFixed(2)}`, () =>
    pintura(-30, -8, 150, 54, e, (ctx) => {
      ctx.filter = `blur(${(2.4 * e).toFixed(1)}px)`
      ctx.transform(1, 0, -0.55, -0.24, 0, 0)
      ctx.fillStyle = 'rgba(33, 22, 18, 0.5)'
      ctx.fill(new Path2D(silhueta))
    }),
  )
}

/** O selo pequeno de estado, numa folha de 24 x 24 com o meio em (12, 12). `cego` e `certo` são desenhos só daqui. */
export function selo(icone: string, fundo: string, tinta: string): Pintura {
  const e = nitidez()
  return guardar(`selo|${icone}|${fundo}|${e}`, () =>
    pintura(-2, -2, 28, 28, e, (ctx) => {
      const p = criarPena()
      p.cheio(elipse(12.6, 13.4, 11), 'rgba(20, 12, 8, 0.45)', { borrao: 1.6 * e }).cheio(elipse(12, 12, 11), fundo).traco(elipse(12, 12, 10.2), 'rgba(255, 240, 210, 0.5)', 1.2)
      if (icone === 'cego') {
        p.traco('M6 12C8 8.6 9.8 7.4 12 7.4S16 8.6 18 12C16 15.4 14.2 16.6 12 16.6S8 15.4 6 12Z', tinta, 1.7).cheio(elipse(12, 12, 1.9), tinta)
        p.traco('M6.5 17.5L17.5 6.5', fundo, 4).traco('M6.5 17.5L17.5 6.5', tinta, 1.9)
      } else if (icone === 'certo') p.traco('M7 12.4L10.6 16L17 8.6', tinta, 2.4)
      else pintarIcone(p, icone, 12, 12, 14, tinta, fundo)
      noCanvas(ctx, p.passos)
    }),
  )
}

/** Uma bola com beira: quem já viu (na cor dela) e o ponto de novo. O raio é 5, com o meio em (0, 0). */
export const bolinha = (cor: string, beira: string): Pintura =>
  guardar(`bolinha|${cor}|${beira}|${nitidez()}`, () =>
    pintura(-7, -7, 14, 14, nitidez(), (ctx) => {
      ctx.beginPath()
      ctx.arc(0, 0, 5, 0, 7)
      ctx.fillStyle = cor
      ctx.fill()
      ctx.strokeStyle = beira
      ctx.lineWidth = 1.5
      ctx.stroke()
    }),
  )

const LETRA_DO_NUMERO = "'Bahnschrift', 'Segoe UI', sans-serif"
function comNumero(ctx: Ctx, n: number, tamanho: number, tinta: string): void {
  ctx.fillStyle = tinta
  ctx.font = `600 ${tamanho}px ${LETRA_DO_NUMERO}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(n), 0, 0.8)
}
/** O número do monte, com o meio em (0, 0). `aceso` = debaixo do mouse. */
export const numeroDoMonte = (n: number, aceso: boolean): Pintura =>
  guardar(`monte|${n}|${aceso ? 1 : 0}|${nitidez()}`, () =>
    pintura(-18, -18, 37, 38, nitidez(), (ctx) => {
      const r = n > 99 ? 14 : 12
      ctx.beginPath()
      ctx.arc(1, 2, r, 0, 7)
      ctx.fillStyle = 'rgba(20, 12, 8, 0.5)'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, 7)
      ctx.fillStyle = '#2f2216'
      ctx.fill()
      ctx.strokeStyle = aceso ? '#ffe3ab' : '#e0a44a'
      ctx.lineWidth = 2
      ctx.stroke()
      comNumero(ctx, n, 13, '#fbf1dc')
    }),
  )
/** O número do passo de uma trilha, no fio. `feito` = elas já passaram por ele. */
export const numeroDoPasso = (n: number, feito: boolean, cor: string): Pintura =>
  guardar(`passo|${n}|${feito ? 1 : 0}|${cor}|${nitidez()}`, () =>
    pintura(-11, -11, 22, 22, nitidez(), (ctx) => {
      ctx.beginPath()
      ctx.arc(0, 0, 8.5, 0, 7)
      ctx.fillStyle = feito ? cor : '#2a1e14'
      ctx.fill()
      ctx.strokeStyle = feito ? '#fff0cf' : cor
      ctx.lineWidth = 1.6
      ctx.stroke()
      comNumero(ctx, n, 11, '#fff6e2')
    }),
  )

const LETRA_DO_NOME = "600 13px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
export const ALTURA_DO_NOME = 21
const LARGURA_DO_NOME = 168
let regua: OffscreenCanvasRenderingContext2D | null = null
function larguraDe(texto: string): number {
  regua ??= new OffscreenCanvas(1, 1).getContext('2d')
  if (regua === null) return texto.length * 7
  regua.font = LETRA_DO_NOME
  return regua.measureText(texto).width
}
/** O nome embaixo do pino: letra clara com contorno escuro, para ler em qualquer chão. Comprido demais termina em reticências. */
export const nomeDoPino = (texto: string): Pintura =>
  guardar(`nome|${texto}|${nitidez()}`, () => {
    let t = texto
    while (t.length > 4 && larguraDe(t) > LARGURA_DO_NOME) t = `${t.replace('…', '').slice(0, -1).trimEnd()}…`
    const w = Math.ceil(larguraDe(t)) + 12
    const e = nitidez()
    return pintura(-w / 2, 0, w, ALTURA_DO_NOME, e, (ctx) => {
      ctx.font = LETRA_DO_NOME
      ctx.textAlign = 'center'
      ctx.lineJoin = 'round'
      // Contorno fino mais uma sombra macia: só o contorno deixava um pontinho claro no meio de cada "o".
      ctx.shadowColor = 'rgba(28, 19, 14, 0.95)'
      ctx.shadowBlur = 3 * e
      ctx.strokeStyle = 'rgba(28, 19, 14, 0.7)'
      ctx.lineWidth = 2
      ctx.strokeText(t, 0, 14.5)
      ctx.fillStyle = '#fbf1dc'
      ctx.fillText(t, 0, 14.5)
      ctx.fillText(t, 0, 14.5)
      ctx.shadowColor = 'transparent'
      ctx.fillText(t, 0, 14.5)
    })
  })
