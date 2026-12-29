/**
 * AS PINTURAS DO TREM NA MEMÓRIA (28/12/2026): cada tipo, cor e carga é pintado uma vez, um por tarefa, para o trem novo não prender a tela.
 * Todos os desenhos da página dividem as mesmas; sem ninguém usando, elas saem.
 */
import { CanvasSource, Texture } from 'pixi.js'
import { COR_DE_FABRICA, pintarCarro, pintarFumaca, pintarSombra } from '../../texturas/meioTermo/trem'
import { pintarParedeDoTunel } from '../../texturas/meioTermo/trem/paredeDoTunel'
import type { CargaDoMinerio, TipoDeVagao } from '../../types/mapa/trens'

const pintadas = new Map<string, Texture | null>()
const fila: { chave: string; pintar: () => HTMLCanvasElement | null }[] = []
const ouvintes = new Set<() => void>()
let armado = false

function proxima(): void {
  armado = false
  const pedido = fila.shift()
  if (pedido === undefined || ouvintes.size === 0) return
  let tela: HTMLCanvasElement | null = null
  try {
    tela = pedido.pintar()
  } catch (erro: unknown) {
    // Uma que falha não prende as outras na fila, nem a imagem que espera por todas.
    console.warn('[trem] uma pintura do trem falhou', erro)
  }
  // O carro fica pequeno no mapa afastado: sem os níveis menores ele cintila ao andar.
  pintadas.set(pedido.chave, tela === null ? null : new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) }))
  for (const avisar of [...ouvintes]) avisar()
  armar()
}

function armar(): void {
  if (armado || fila.length === 0) return
  armado = true
  setTimeout(proxima, 0)
}

function pegar(chave: string, pintar: () => HTMLCanvasElement | null, naFrente = false): Texture | null {
  const ja = pintadas.get(chave)
  if (ja !== undefined) return ja
  if (!fila.some((p) => p.chave === chave)) fila[naFrente ? 'unshift' : 'push']({ chave, pintar })
  armar()
  return null
}

export interface PinturasDoTrem {
  /** `null` = ainda não pintada; `aoPintar` avisa. */
  carro: (tipo: TipoDeVagao, cor: string | undefined, carga: CargaDoMinerio | undefined) => Texture | null
  sombra: (tipo: TipoDeVagao) => Texture | null
  fumaca: () => Texture | null
  /** O ladrilho de pedra em volta de quem vai no túnel. Passa na frente dos carros: ele toma a tela inteira dela. */
  pedraDoTunel: () => Texture | null
  /** Quantas faltam pintar. */
  pendentes: () => number
  largar: () => void
}

export function abrirPinturasDoTrem(aoPintar: () => void): PinturasDoTrem {
  // Uma por desenho: a mesma função duas vezes contaria como um só.
  const ouvinte = (): void => aoPintar()
  ouvintes.add(ouvinte)
  return {
    carro(tipo, cor = COR_DE_FABRICA[tipo], cargaPedida = 'carvao') {
      const carga = tipo === 'minerio' ? cargaPedida : 'vazio'
      return pegar(`${tipo}|${cor}|${carga}`, () => pintarCarro(tipo, cor, carga))
    },
    sombra: (tipo) => pegar(`sombra|${tipo}`, () => pintarSombra(tipo)),
    fumaca: () => pegar('fumaca', pintarFumaca),
    pedraDoTunel: () => pegar('pedra-do-tunel', pintarParedeDoTunel, true),
    pendentes: () => fila.length,
    largar() {
      ouvintes.delete(ouvinte)
      if (ouvintes.size > 0) return
      for (const textura of pintadas.values()) textura?.destroy(true)
      pintadas.clear()
      fila.length = 0
    },
  }
}
