/**
 * OS DESENHINHOS DOS CARTÕES DE FORMA: cada um é o próprio pintor do telhado numa casinha de 4 por 3, no material e na cor de
 * agora. São 16 por cor, uns 5 ms cada: saem um por tarefa, na ordem dos cartões, e ficam guardados na sessão.
 */
import type { PontoDoTelhado } from '../../lib/telhado/aguas'
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import { comecarTelhadoDeForma } from '../../texturas/formasDoTelhado/pintor'
import type { ImagemDoTelhado } from '../../texturas/telhado'
import type { FormaDoTelhado } from '../../types/mapa/telhados'

/** Px do mapa por casa na casinha: pequena assim, a telha e a tábua ainda se leem, e as três casas do pagode e do duplo cabem. */
const GRADE = 19
/** Pixels por px do mapa: nítida em tela de densidade 2. */
const ESCALA = 1.4
const CASA: readonly PontoDoTelhado[] = [
  { x: 0, y: 0 },
  { x: 84, y: 0 },
  { x: 84, y: 58 },
  { x: 0, y: 58 },
]
/** Em pé, a empena aparece embaixo: é o que diz que são duas águas, e não um telhado liso. */
const CASA_EM_PE: readonly PontoDoTelhado[] = [
  { x: 0, y: 0 },
  { x: 60, y: 0 },
  { x: 60, y: 66 },
  { x: 0, y: 66 },
]
const REDONDA: readonly PontoDoTelhado[] = Array.from({ length: 24 }, (_, i) => ({ x: 32 + 32 * Math.cos((i / 24) * 2 * Math.PI), y: 32 + 32 * Math.sin((i / 24) * 2 * Math.PI) }))
const EM_PE: readonly FormaDoTelhado[] = ['duasAguas', 'celeiro', 'duploM', 'berco', 'borboleta']
/** Teto de desenhos guardados: 16 formas em umas 20 cores. */
const GUARDADOS_NO_MAXIMO = 320

const prontas = new Map<string, ImagemDoTelhado>()
const fila: { chave: string; pintar: () => ImagemDoTelhado; pedidos: Set<(imagem: ImagemDoTelhado) => void> }[] = []
let agendada = false

function pintarUma(): void {
  agendada = false
  // O cartão que saiu da tela antes da vez não é pintado.
  let item = fila.shift()
  while (item !== undefined && item.pedidos.size === 0) item = fila.shift()
  if (item !== undefined) {
    const imagem = item.pintar()
    if (prontas.size >= GUARDADOS_NO_MAXIMO) prontas.clear()
    prontas.set(item.chave, imagem)
    for (const entregar of item.pedidos) entregar(imagem)
  }
  agendar()
}

function agendar(): void {
  if (agendada || fila.length === 0) return
  agendada = true
  setTimeout(pintarUma, 0)
}

/** Entrega o desenho da forma, na hora se já existe. Devolve como desistir. */
export function pedirMiniatura(forma: FormaDoTelhado, modelo: ModeloDoTeto, cor: string, entregar: (imagem: ImagemDoTelhado) => void): () => void {
  const chave = `${forma}|${modelo}|${cor}`
  const pronta = prontas.get(chave)
  if (pronta !== undefined) {
    entregar(pronta)
    return () => undefined
  }
  let item = fila.find((f) => f.chave === chave)
  if (item === undefined) {
    const pontos = forma === 'cone' ? REDONDA : EM_PE.includes(forma) ? CASA_EM_PE : CASA
    const pintar = () => {
      const pintura = comecarTelhadoDeForma(pontos, { telhado: { forma, beiral: 5 }, chamine: false }, modelo, cor, ESCALA, GRADE, 0)
      pintura.pintarLinhas(Infinity)
      return pintura.imagem
    }
    item = { chave, pintar, pedidos: new Set() }
    fila.push(item)
    agendar()
  }
  item.pedidos.add(entregar)
  const { pedidos } = item
  return () => void pedidos.delete(entregar)
}
