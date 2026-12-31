/**
 * O PINTOR DE FUNDO: pinta os lugares, o móvel, as coisas do balcão e cada imagem da vitrine fora da linha da página, para nada travar o
 * mouse. Recebe um pedido, devolve a folha pronta. Faz também os sons. O molde é `components/interior/plantas.worker.ts`.
 */
import { DESENHOS_DA_COISA, type DesenhoDaCoisa } from '../../regras/loja/desenhoDaCategoria'
import { PECAS } from '../arte/balanca'
import { CORES, PALCO, luzDoLugar, pintarBalcao, pintarMiniatura, pintarMovel, pintarParede } from '../arte/cenarios'
import { pintarItem } from '../arte/itens'
import { criarPena, noCanvas, type Ctx, type Passo } from '../arte/pena'
import { expor, olharImagem, type Imagem } from './expor'
import type { PedidoAoPintor, PedidoNumerado } from './pedidos'
import { ondaDe } from './sons'

/** Imagem maior que isto encolhe ao entrar: na vitrine ela nunca passa disso, e a memória agradece. */
const LADO_MAX = 900
const COISAS_NA_MINIATURA = 8
/** Quanto da parede a janela mais larga mostra, na régua do palco. */
const VISTA_DA_PAREDE = 2008

type Matriz = [number, number, number, number, number, number]
interface Feita {
  folha: OffscreenCanvas
  luz?: number
}

function folhaDe(w: number, h: number): [OffscreenCanvas, Ctx] {
  const folha = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
  const ctx = folha.getContext('2d')
  if (ctx === null) throw new Error('O navegador não abriu a folha de desenho.')
  return [folha, ctx]
}

/** Guardadas pelo endereço: a promessa da imagem já olhada. */
const imagens = new Map<string, Promise<Imagem | null>>()
async function abrir(blob: Blob): Promise<Imagem> {
  const bruta = await createImageBitmap(blob)
  const e = Math.min(1, LADO_MAX / Math.max(bruta.width, bruta.height))
  const [inteira, a] = folhaDe(bruta.width * e, bruta.height * e)
  a.imageSmoothingQuality = 'high'
  a.drawImage(bruta, 0, 0, inteira.width, inteira.height)
  bruta.close()
  const [limpa, b] = folhaDe(inteira.width, inteira.height)
  const dados = a.getImageData(0, 0, inteira.width, inteira.height)
  const olhada = olharImagem(dados.data, inteira.width, inteira.height)
  b.putImageData(dados, 0, 0)
  return { inteira, limpa, ...olhada }
}

function desenhar(ctx: Ctx, desenho: DesenhoDaCoisa, x: number, y: number, lado: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(lado / 100, lado / 100)
  noCanvas(ctx, pintarItem(desenho))
  ctx.restore()
}

/** A imagem cobre o quadro inteiro, cortando o que passa. */
function cobrir(ctx: Ctx, img: OffscreenCanvas, w: number, h: number): void {
  const c = Math.max(w / img.width, h / img.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (w - img.width * c) / 2, (h - img.height * c) / 2, img.width * c, img.height * c)
}
function comPassos(w: number, h: number, matriz: Matriz, passos: readonly Passo[]): OffscreenCanvas {
  const [folha, ctx] = folhaDe(w, h)
  ctx.setTransform(...matriz)
  noCanvas(ctx, passos)
  return folha
}

async function parede({ lugar, semente, fundo, w, h, e }: Extract<PedidoAoPintor, { faz: 'parede' }>): Promise<Feita> {
  const matriz: Matriz = [e, 0, 0, e, -PALCO.esq * e, 0]
  const dela = fundo === undefined ? null : await imagens.get(fundo)
  if (dela === null || dela === undefined) return { folha: comPassos(w, h, matriz, pintarParede(lugar, semente)) }
  const [folha, ctx] = folhaDe(w, h)
  // A janela mostra só o meio da parede: a imagem cobre o que se vê, e as pontas repetem a beirada dela.
  const vista = VISTA_DA_PAREDE * e
  ctx.filter = 'blur(12px)'
  cobrir(ctx, dela.inteira, w, h)
  ctx.filter = 'none'
  ctx.save()
  ctx.translate((w - vista) / 2, 0)
  ctx.beginPath()
  ctx.rect(0, 0, vista, h)
  ctx.clip()
  cobrir(ctx, dela.inteira, vista, h)
  ctx.restore()
  const luz = criarPena()
  luzDoLugar(luz, CORES[lugar])
  ctx.setTransform(...matriz)
  noCanvas(ctx, luz.passos)
  return { folha }
}

function miniatura({ lugar, w, h }: Extract<PedidoAoPintor, { faz: 'miniatura' }>): Feita {
  // Pintada no dobro e reduzida: contorno fino num quadro pequeno vira serrilhado.
  const e = (h * 2) / 900
  const grande = comPassos(w * 2, h * 2, [e, 0, 0, e, w, 0], pintarMiniatura(lugar, DESENHOS_DA_COISA.slice(0, COISAS_NA_MINIATURA)))
  const [folha, ctx] = folhaDe(w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(grande, 0, 0, w, h)
  return { folha }
}

async function foto({ coisa, jeito, modo, w, h, e }: Extract<PedidoAoPintor, { faz: 'foto' }>): Promise<Feita> {
  const [folha, ctx] = folhaDe(w, h)
  const img = coisa.imagem === undefined ? null : ((await imagens.get(coisa.imagem)) ?? null)
  expor(ctx, img, { nome: coisa.nome, jeito, modo, e }, (c, x, y, lado) => desenhar(c, coisa.desenho, x, y, lado), w, h)
  return { folha, luz: img?.luz ?? 0.6 }
}

async function pintar(pedido: Exclude<PedidoAoPintor, { faz: 'guardar' | 'som' }>): Promise<Feita> {
  const { w, h, e } = pedido
  switch (pedido.faz) {
    case 'parede': return parede(pedido)
    case 'movel': return { folha: comPassos(w, h, [e, 0, 0, e, -pedido.x * e, 0], pintarMovel(pedido.lugar, pedido)) }
    case 'balcao': return { folha: comPassos(w, h, [e, 0, 0, e, -PALCO.esq * e, -pedido.y * e], pintarBalcao(pedido.lugar, pedido.semente)) }
    case 'miniatura': return miniatura(pedido)
    case 'peca': return { folha: comPassos(w, h, [e, 0, 0, e, 0, 0], PECAS[pedido.nome].pintar()) }
    case 'foto': return foto(pedido)
  }
}

async function atender({ id, ...pedido }: PedidoNumerado): Promise<void> {
  if (pedido.faz === 'guardar') {
    // Arquivo que o navegador não abre como imagem vira "sem imagem": a coisa aparece no cartão escrito.
    const aberta = abrir(pedido.blob).catch(() => null)
    imagens.set(pedido.nome, aberta)
    await aberta
    self.postMessage({ id })
  } else if (pedido.faz === 'som') self.postMessage({ id, onda: ondaDe(pedido.nome) })
  else {
    const { folha, luz } = await pintar(pedido)
    const pronta = folha.transferToImageBitmap()
    self.postMessage({ id, pronta, luz }, { transfer: [pronta] })
  }
}

self.addEventListener('message', (evento: MessageEvent<PedidoNumerado>) => void atender(evento.data))
