/**
 * AS IMAGENS NA PÁGINA. Quem quer uma pede aqui e recebe na hora um quadro, que se preenche quando o pintor de fundo termina. O que já foi
 * pintado fica guardado e aparece sem esperar. São dois pintores: um para o lugar, outro para as coisas, para um não segurar o outro.
 */
import type { ResolverDeImagem } from '../../lib/midia'
import { el } from './pecas'
import type { CoisaNoPalco, JeitoDeExpor, ModoDaFoto, NomeDoSom, PedidoAoPintor, PedidoNumerado, RespostaDoPintor } from './pedidos'

const FOTOS_GUARDADAS = 420
const NITIDEZ_MAX = 2

interface Pintor {
  pedir: (pedido: PedidoAoPintor) => Promise<RespostaDoPintor>
  fechar: () => void
}
/** Sem `Worker` (o teste em jsdom) o pedido fica sem resposta, e a loja funciona sem as pinturas. */
function abrirPintor(): Pintor {
  const pedidos = new Map<number, (feita: RespostaDoPintor) => void>()
  let ultimo = 0
  if (typeof Worker === 'undefined') return { pedir: () => new Promise(() => undefined), fechar: () => undefined }
  const fundo = new Worker(new URL('./pintor.worker.ts', import.meta.url), { type: 'module' })
  fundo.addEventListener('message', ({ data }: MessageEvent<RespostaDoPintor>) => {
    pedidos.get(data.id)?.(data)
    pedidos.delete(data.id)
  })
  return {
    pedir: (pedido) => new Promise((fim) => {
      pedidos.set(++ultimo, fim)
      const numerado: PedidoNumerado = { ...pedido, id: ultimo }
      fundo.postMessage(numerado)
    }),
    fechar: () => fundo.terminate(),
  }
}

export interface OpcoesDaFoto {
  modo?: ModoDaFoto
  jeito?: JeitoDeExpor
  /** Pontos de verdade por ponto da régua. Sem ela, os da tela. */
  e?: number
  aoPintar?: (luz: number) => void
}
/** O que cada quadro mostra, e o tamanho dele na régua. */
interface NoQuadro {
  chave: string
  w: number
  h: number
}
export interface Fotos {
  /** Mostra a coisa no quadro `c`. O que estava nele fica até a pintura nova chegar, então crescer não pisca. */
  mostrar(c: HTMLCanvasElement, coisa: CoisaNoPalco, w: number, h: number, opcoes?: OpcoesDaFoto): void
  foto(coisa: CoisaNoPalco, w: number, h: number, opcoes?: OpcoesDaFoto): HTMLCanvasElement
  /** Uma cópia do que já está pintado, para voar ou ir na mão sem esperar. */
  copia(de: HTMLCanvasElement): HTMLCanvasElement
  tamanhoDe(c: HTMLCanvasElement): { w: number; h: number }
  /** Uma pintura do lugar. `fundo`: a imagem do mestre que ela usa. */
  lugar(pedido: PedidoAoPintor, fundo?: string): Promise<ImageBitmap | null>
  /** Uma pintura pequena (miniatura, peça da balança) no quadro `c`. */
  pintura(c: HTMLCanvasElement, pedido: PedidoAoPintor, w: number, h: number): void
  som(nome: NomeDoSom): Promise<Blob | null>
  fechar(): void
}

export const nitidezDaTela = (): number => Math.min(NITIDEZ_MAX, window.devicePixelRatio || 1)

export function naTela(canvas: HTMLCanvasElement, folha: ImageBitmap): void {
  canvas.getContext('bitmaprenderer')?.transferFromImageBitmap(folha)
}

export function criarFotos(resolver: ResolverDeImagem): Fotos {
  const [doLugar, dasCoisas] = [abrirPintor(), abrirPintor()]
  const prontas = new Map<string, { pronta: ImageBitmap; luz: number }>()
  const noQuadro = new WeakMap<HTMLCanvasElement, NoQuadro>()
  const trazidas = new Map<string, Promise<void>>()

  /** Busca a imagem pelo endereço e a entrega ao pintor, uma vez só. A que não abriu fica sem imagem. */
  function trazer(pintor: Pintor, quem: 'lugar' | 'coisas', endereco: string): Promise<void> {
    const chave = `${quem}|${endereco}`
    const veio = trazidas.get(chave)
    if (veio !== undefined) return veio
    const buscar = async (): Promise<void> => {
      const url = resolver(endereco)
      if (url === null) return
      try {
        const resposta = await fetch(url)
        if (resposta.ok) await pintor.pedir({ faz: 'guardar', nome: endereco, blob: await resposta.blob() })
      } catch {
        // Sem rede ou arquivo sumido: a coisa aparece no cartão escrito, e a próxima abertura tenta de novo.
      }
    }
    const busca = buscar()
    trazidas.set(chave, busca)
    return busca
  }

  function preencher(c: HTMLCanvasElement, { pronta, luz }: { pronta: ImageBitmap; luz: number }, aoPintar?: (luz: number) => void): void {
    c.width = pronta.width
    c.height = pronta.height
    c.getContext('2d')?.drawImage(pronta, 0, 0)
    aoPintar?.(luz)
  }

  async function pintarFoto(chave: string, pedido: Extract<PedidoAoPintor, { faz: 'foto' }>): Promise<{ pronta: ImageBitmap; luz: number } | null> {
    if (pedido.coisa.imagem !== undefined) await trazer(dasCoisas, 'coisas', pedido.coisa.imagem)
    const { pronta, luz = 0.6 } = await dasCoisas.pedir(pedido)
    if (pronta === undefined) return null
    const jaTem = prontas.get(chave)
    if (jaTem !== undefined) {
      pronta.close()
      return jaTem
    }
    for (const [velha, f] of prontas) {
      if (prontas.size < FOTOS_GUARDADAS) break
      f.pronta.close()
      prontas.delete(velha)
    }
    prontas.set(chave, { pronta, luz })
    return { pronta, luz }
  }

  const fotos: Fotos = {
    mostrar(c, coisa, w, h, { modo = 'vitrine', jeito = 'sozinho', e = nitidezDaTela(), aoPintar } = {}) {
      const [pw, ph] = [Math.max(8, Math.round(w * e)), Math.max(8, Math.round(h * e))]
      const chave = [coisa.imagem ?? '', coisa.nome, coisa.desenho, modo, jeito, pw, ph].join('|')
      if (noQuadro.get(c)?.chave === chave) return
      noQuadro.set(c, { chave, w, h })
      c.style.width = `${w}px`
      c.style.height = `${h}px`
      const tem = prontas.get(chave)
      if (tem !== undefined) return preencher(c, tem, aoPintar)
      const { nome, desenho, imagem } = coisa
      void pintarFoto(chave, { faz: 'foto', coisa: { nome, desenho, ...(imagem === undefined ? {} : { imagem }) }, jeito, modo, w: pw, h: ph, e }).then((feita) => {
        if (feita !== null && noQuadro.get(c)?.chave === chave) preencher(c, feita, aoPintar)
      })
    },
    foto(coisa, w, h, opcoes) {
      const c = el('canvas', { class: 'foto-da-coisa', attr: { 'aria-hidden': 'true' } })
      fotos.mostrar(c, coisa, w, h, opcoes)
      return c
    },
    copia(de) {
      const c = el('canvas', { class: 'foto-da-coisa', attr: { 'aria-hidden': 'true' } })
      const { w, h } = fotos.tamanhoDe(de)
      c.width = Math.max(1, de.width)
      c.height = Math.max(1, de.height)
      c.style.width = `${w}px`
      c.style.height = `${h}px`
      noQuadro.set(c, { chave: '', w, h })
      c.getContext('2d')?.drawImage(de, 0, 0)
      return c
    },
    tamanhoDe: (c) => noQuadro.get(c) ?? { w: Math.max(1, c.width), h: Math.max(1, c.height) },
    async lugar(pedido, fundo) {
      if (fundo !== undefined) await trazer(doLugar, 'lugar', fundo)
      return (await doLugar.pedir(pedido)).pronta ?? null
    },
    pintura(c, pedido, w, h) {
      c.style.width = `${w}px`
      c.style.height = `${h}px`
      void fotos.lugar(pedido).then((pronta) => {
        if (pronta !== null) naTela(c, pronta)
      })
    },
    som: async (nome) => (await dasCoisas.pedir({ faz: 'som', nome })).onda ?? null,
    fechar() {
      doLugar.fechar()
      dasCoisas.fechar()
      for (const f of prontas.values()) f.pronta.close()
      prontas.clear()
    },
  }
  return fotos
}
