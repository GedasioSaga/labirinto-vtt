/**
 * AS TEXTURAS DAS FACHADAS (Cidade viva, A2): uma por conteúdo, nunca por sala, então 40 casas iguais dividem a mesma pintura. No
 * molde do cache dos telhados (`pixi/telhadosRenderer.ts`): uma pintura por tarefa, fora do quadro que pediu, e as que ninguém usa
 * ficam guardadas até o teto. Enquanto a dela não chega, a face sai chapada.
 */
import { CanvasSource, Texture, type Renderer } from 'pixi.js'
import type { MaterialDoPredio } from '../../types/mapa/predios'
import { pintarFachada, type FachadaParaPintar } from '../../texturas/fachada/pintarFachada'
import { NITIDEZ_DA_PLACA, pintarPlaca } from '../../texturas/fachada/pintarPlaca'

export type PedidoDePintura =
  | { readonly tipo: 'face'; readonly face: FachadaParaPintar; readonly grade: number }
  | { readonly tipo: 'placa'; readonly nome: string; readonly maxima: number; readonly grade: number }

/** Pixels da textura por px do mapa: 1,5 segura a janela nítida com o mapa aproximado sem pesar na placa. */
const NITIDEZ = 1.5
const MAXIMO_DE_PIXELS = 1024 * 1024
const PIXELS_GUARDADOS = 8 * 1024 * 1024

interface Entrada {
  /** `undefined` = na fila; `null` = sem canvas (os testes): fica chapada. */
  textura: Texture | null | undefined
  usos: number
  pixels: number
  readonly pedido: PedidoDePintura
  readonly quandoPronta: Set<(textura: Texture | null) => void>
}

export interface TexturasDosPredios {
  /** Uma referência a mais; `pronta` roda já, se a pintura existe, ou quando ela chegar. Devolve como largar. */
  pegar: (pedido: PedidoDePintura, pronta: (textura: Texture | null) => void) => () => void
  /** Pinta já tudo que está na fila: a imagem exportada não espera a vez. */
  concluir: () => void
  pintadas: () => number
  destruir: () => void
}

export interface OpcoesDasTexturas {
  readonly pintar?: (pedido: PedidoDePintura) => Texture | null
  readonly agendar?: (tarefa: () => void) => void
  /**
   * Leva a textura à placa na tarefa que a pintou. Sem isto elas sobem no quadro em que aparecem, e afastar o mapa mostra uma cidade
   * inteira de uma vez.
   */
  readonly subir?: (textura: Texture) => void
}

export const subirPara = (renderer: Renderer) => (textura: Texture): void => {
  renderer.texture.initSource(textura.source)
}

const casas = (n: number): string => n.toFixed(2)

function chaveDe(pedido: PedidoDePintura): string {
  if (pedido.tipo === 'placa') return ['placa', pedido.grade, casas(pedido.maxima), pedido.nome].join('|')
  const f = pedido.face
  const portas = f.portas.map((p) => `${casas(p.de)},${casas(p.ate)},${p.cor ?? ''}`).join(';')
  const material: MaterialDoPredio = f.material
  return ['face', pedido.grade, casas(f.largura), casas(f.altura), casas(f.porAndar), material, f.moderna ? 'hoje' : '', f.cor, portas, f.andaresTapados ?? '', f.semente].join('|')
}

function naTextura(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

function pintarDeVerdade(pedido: PedidoDePintura): Texture | null {
  const tela = document.createElement('canvas')
  const g = typeof ImageData === 'undefined' ? null : tela.getContext('2d')
  if (g === null) return null
  if (pedido.tipo === 'placa') {
    pintarPlaca(tela, g, pedido.nome, pedido.grade * NITIDEZ_DA_PLACA, pedido.maxima)
    return naTextura(tela)
  }
  const { largura, altura } = pedido.face
  const area = largura * altura * pedido.grade * pedido.grade * NITIDEZ * NITIDEZ
  const pxPorCasa = pedido.grade * NITIDEZ * (area > MAXIMO_DE_PIXELS ? Math.sqrt(MAXIMO_DE_PIXELS / area) : 1)
  tela.width = Math.max(1, Math.round(largura * pxPorCasa))
  tela.height = Math.max(1, Math.round(altura * pxPorCasa))
  // Pelo tamanho que ficou, e não pelo pedido: o arredondamento deixaria uma linha vazia na beira da face.
  g.scale(tela.width / largura, tela.height / altura)
  pintarFachada(g, pedido.face)
  return naTextura(tela)
}

export function criarTexturasDosPredios(opcoes: OpcoesDasTexturas = {}): TexturasDosPredios {
  const pintar = opcoes.pintar ?? pintarDeVerdade
  const agendar = opcoes.agendar ?? ((tarefa: () => void) => void setTimeout(tarefa, 0))
  const cache = new Map<string, Entrada>()
  /** Sem ninguém usando, da mais velha para a mais nova. */
  const semUso = new Set<string>()
  const fila: string[] = []
  let pixelsSemUso = 0
  let agendada = false
  let destruido = false
  let pintadas = 0

  function esquecer(chave: string): void {
    const entrada = cache.get(chave)
    if (entrada === undefined) return
    if (semUso.delete(chave)) pixelsSemUso -= entrada.pixels
    cache.delete(chave)
    if (entrada.textura) entrada.textura.destroy(true)
  }

  function agendarPintura(): void {
    if (agendada || destruido || fila.length === 0) return
    agendada = true
    agendar(pintarUma)
  }

  function pintarProxima(): void {
    let entrada: Entrada | undefined
    // Pedido que ninguém quer mais (o controle ainda corria): pula sem pintar.
    while (entrada === undefined && fila.length > 0) {
      const chave = fila.shift()
      if (chave === undefined) break
      const candidata = cache.get(chave)
      if (candidata === undefined || candidata.textura !== undefined) continue
      if (candidata.usos === 0) esquecer(chave)
      else entrada = candidata
    }
    if (entrada === undefined) return
    const textura = pintar(entrada.pedido)
    if (textura !== null) opcoes.subir?.(textura)
    entrada.textura = textura
    entrada.pixels = textura === null ? 0 : textura.source.pixelWidth * textura.source.pixelHeight
    pintadas += 1
    for (const avisar of entrada.quandoPronta) avisar(textura)
  }

  function pintarUma(): void {
    agendada = false
    if (destruido) return
    pintarProxima()
    agendarPintura()
  }

  return {
    pegar(pedido, pronta) {
      const chave = chaveDe(pedido)
      const entrada: Entrada = cache.get(chave) ?? { textura: undefined, usos: 0, pixels: 0, pedido, quandoPronta: new Set() }
      if (!cache.has(chave)) {
        cache.set(chave, entrada)
        fila.push(chave)
        agendarPintura()
      }
      if (semUso.delete(chave)) pixelsSemUso -= entrada.pixels
      entrada.usos += 1
      entrada.quandoPronta.add(pronta)
      if (entrada.textura !== undefined) pronta(entrada.textura)
      let largada = false
      return () => {
        if (largada) return
        largada = true
        entrada.quandoPronta.delete(pronta)
        entrada.usos -= 1
        if (entrada.usos > 0 || cache.get(chave) !== entrada) return
        semUso.add(chave)
        pixelsSemUso += entrada.pixels
        while (pixelsSemUso > PIXELS_GUARDADOS) {
          const velha = semUso.values().next().value
          if (velha === undefined) break
          esquecer(velha)
        }
      }
    },
    concluir: () => {
      while (fila.length > 0) pintarProxima()
    },
    pintadas: () => pintadas,
    destruir: () => {
      destruido = true
      fila.length = 0
      for (const chave of [...cache.keys()]) esquecer(chave)
    },
  }
}
