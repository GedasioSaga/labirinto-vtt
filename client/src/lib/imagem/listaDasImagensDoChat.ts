/**
 * DE QUEM É O ARQUIVO (23/12/2026). A lista diz o que o chat pode apagar da mídia da mesa. O arquivo tem o nome do conteúdo:
 * a foto colada no chat e o retrato feito dela podem ser um arquivo só. Quando outro caminho grava, traz ou baixa um deles
 * (`tirarDoChat`), ele deixa de ser do chat, que nunca mais o apaga. Na dúvida o arquivo fica: sobra ocupa lugar, retrato
 * apagado não volta.
 */
import { isRecord } from '../fio/validar'
import { idDaRef } from '../midia'

export interface Guardada {
  mesa: string
  /** Os ids na mídia: `<sha256>.<ext>`. */
  grande: string
  mini: string
  bytes: number
  sussurro?: true
  /** Não são do chat para apagar: já estavam na mídia quando ele chegou, ou outro caminho passou a usar depois. */
  deOutro?: string[]
}

/** Onde a lista mora: no app, `<appData>/chat/imagens.json`. */
export interface LugarDaLista {
  lerLista(): Promise<string | null>
  gravarLista(texto: string): Promise<void>
}

function lerGuardada(value: unknown): Guardada | null {
  if (!isRecord(value)) return null
  const { mesa, grande, mini, bytes, sussurro, deOutro } = value
  if (typeof mesa !== 'string' || typeof grande !== 'string' || typeof mini !== 'string' || typeof bytes !== 'number') return null
  // Só nome de arquivo da mídia: a lista mexida à mão não faz o chat apagar outra coisa.
  if (idDaRef(`midia:${grande}`) === null || idDaRef(`midia:${mini}`) === null) return null
  const outros = Array.isArray(deOutro) ? deOutro.filter((id): id is string => typeof id === 'string') : []
  return { mesa, grande, mini, bytes, ...(sussurro === true ? { sussurro } : {}), ...(outros.length > 0 ? { deOutro: outros } : {}) }
}

/** Lista que não abre começa vazia: os arquivos ficam na mídia, e nada é apagado por engano. */
export function lerGuardadas(texto: string | null): Guardada[] {
  if (texto === null) return []
  try {
    const dados: unknown = JSON.parse(texto)
    const imagens = isRecord(dados) && Array.isArray(dados.imagens) ? dados.imagens : []
    return imagens.map(lerGuardada).filter((item): item is Guardada => item !== null)
  } catch {
    return []
  }
}

export const textoDasGuardadas = (lista: readonly Guardada[]): string => JSON.stringify({ v: 1, imagens: lista })

// Uma fila só para tudo o que lê e grava a lista: duas mudanças ao mesmo tempo não se gravam uma por cima da outra. A falha
// de uma não para a seguinte.
let fim: Promise<unknown> = Promise.resolve()
export function naFilaDaLista<T>(trabalho: () => Promise<T>): Promise<T> {
  const vez = fim.then(trabalho)
  fim = vez.catch(() => undefined)
  return vez
}

/** Os que outro caminho usou nesta sessão. Vale na hora, antes de a lista ser gravada e para a imagem que ainda está entrando nela. */
const usadosPorOutro = new Set<string>()
export const ehDeOutro = (id: string): boolean => usadosPorOutro.has(id)

/** Espere por ela ANTES de olhar se o arquivo existe: o apagar que já tinha começado termina primeiro, e o arquivo é gravado de novo. */
export async function tirarDoChat(lugar: LugarDaLista, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  for (const id of ids) usadosPorOutro.add(id)
  await naFilaDaLista(async () => {
    const lista = lerGuardadas(await lugar.lerLista())
    let mudou = false
    const marcada = lista.map((item) => {
      const novos = [...new Set([item.grande, item.mini])].filter((id) => ids.includes(id) && !(item.deOutro ?? []).includes(id))
      if (novos.length === 0) return item
      mudou = true
      return { ...item, deOutro: [...(item.deOutro ?? []), ...novos] }
    })
    if (mudou) await lugar.gravarLista(textoDasGuardadas(marcada))
  })
}
