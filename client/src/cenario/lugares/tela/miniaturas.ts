/**
 * AS MINIATURAS DA BANDEJA: o instante forte de cada animação, pintado com a imagem do próprio pino. Uma oficina só, uma por vez, numa folga:
 * catorze telas com placa própria não cabem no navegador. O que já foi pintado fica guardado para as últimas imagens.
 */
import { OPCOES_DE_FABRICA, infoDoLugar, type IdDoLugar } from '../dados'
import { estiloDe } from '../estilos/indice'
import { criarLugar, type FotoDoLugar } from '../motor/criar'
import { motorDe } from '../motor/motor'
import { carregarFoto } from './carregarFoto'
import { placaOcupada } from './placaOcupada'

export const MINIATURA = { largura: 240, altura: 135 } as const
const IMAGENS_GUARDADAS = 6
/** Entre uma e outra a página respira; com a placa em uso, a mesma espera se repete. */
const FOLGA_MS = 40

export interface PedidoDeMiniatura {
  id: IdDoLugar
  imagem: string | null
  cor?: string
  aoFicarPronta: (mini: HTMLCanvasElement) => void
}

/** Por imagem; a usada por último fica no fim, e a primeira sai quando passa do limite. */
const guardadas = new Map<string | null, Map<string, HTMLCanvasElement>>()
const fila = new Set<PedidoDeMiniatura>()
let trabalhando = false

const qual = ({ id, cor }: PedidoDeMiniatura): string => `${id}|${cor ?? ''}`
const folga = (): Promise<void> => new Promise((segue) => setTimeout(segue, FOLGA_MS))

function guardar(pedido: PedidoDeMiniatura, mini: HTMLCanvasElement): void {
  const daImagem = guardadas.get(pedido.imagem) ?? new Map<string, HTMLCanvasElement>()
  daImagem.set(qual(pedido), mini)
  guardadas.delete(pedido.imagem)
  guardadas.set(pedido.imagem, daImagem)
  for (const antiga of guardadas.keys()) {
    if (guardadas.size <= IMAGENS_GUARDADAS) return
    guardadas.delete(antiga)
  }
}

async function pintar({ id, cor }: PedidoDeMiniatura, foto: FotoDoLugar | null, oficina: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const lugar = criarLugar(estiloDe(id), oficina, foto, { ...OPCOES_DE_FABRICA, cor: cor ?? null, volume: 0 })
  try {
    await lugar.pronto
    const { forte } = infoDoLugar(id)
    lugar.atualizar(forte * lugar.duracaoS)
    const mini = document.createElement('canvas')
    mini.width = MINIATURA.largura
    mini.height = MINIATURA.altura
    mini.getContext('2d')?.drawImage(oficina, 0, 0)
    return mini
  } finally {
    lugar.descartar()
  }
}

async function trabalhar(): Promise<void> {
  const oficina = document.createElement('canvas')
  oficina.width = MINIATURA.largura
  oficina.height = MINIATURA.altura
  const motor = motorDe(oficina)
  // Sem placa de vídeo a bandeja fica com o nome e o tipo de cada uma, que bastam para escolher.
  if (motor === null) return fila.clear()
  motor.segura()
  let ultimaImagem: string | null | undefined
  let foto: FotoDoLugar | null = null
  try {
    while (fila.size > 0) {
      await folga()
      if (document.hidden || placaOcupada()) continue
      const [pedido] = fila
      if (pedido === undefined) break
      if (ultimaImagem !== pedido.imagem) {
        foto = await carregarFoto(pedido.imagem)
        ultimaImagem = pedido.imagem
      }
      const mini = await pintar(pedido, foto, oficina).catch(() => null)
      // A que a placa recusou sai da fila também: insistir prenderia as outras.
      fila.delete(pedido)
      if (mini === null) continue
      guardar(pedido, mini)
      for (const igual of [...fila, pedido]) {
        if (igual.imagem !== pedido.imagem || qual(igual) !== qual(pedido)) continue
        fila.delete(igual)
        igual.aoFicarPronta(mini)
      }
    }
  } finally {
    motor.solta()
  }
}

/** Devolve o desistir. A já pintada chega na hora. */
export function pedirMiniatura(pedido: PedidoDeMiniatura): () => void {
  const pronta = guardadas.get(pedido.imagem)?.get(qual(pedido))
  if (pronta !== undefined) {
    pedido.aoFicarPronta(pronta)
    return () => undefined
  }
  fila.add(pedido)
  if (!trabalhando) {
    trabalhando = true
    void trabalhar().finally(() => {
      trabalhando = false
    })
  }
  return () => void fila.delete(pedido)
}
