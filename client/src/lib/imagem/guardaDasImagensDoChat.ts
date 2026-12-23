/**
 * AS IMAGENS DO CHAT NO DISCO DO MESTRE (23/12/2026). Os arquivos vão para a mídia da mesa (`<appData>/midia`), que a sala já
 * serve ao jogador; aqui fica a LISTA do que é do chat (`<appData>/chat/imagens.json`), para o chat poder apagar o que é dele:
 *  - o mestre apaga a mensagem: os arquivos saem;
 *  - a mesa passa do teto: as mais antigas saem, e a conversa mostra que a imagem já saiu;
 *  - a do sussurro dura a sala aberta, como o texto dele.
 * O arquivo é o conteúdo: a mesma foto mandada duas vezes é um arquivo só. Por isso ele só sai do disco quando a última linha
 * que o usa saiu, e nunca se já estava na mídia antes de o chat o usar (é de um item, de um retrato).
 */
import { isRecord } from '../fio/validar'
import { idDaRef } from '../midia'
import type { ImagemDoChat } from '../../regras/imagemDoChat'
import type { ImagemReduzida } from './oficinaDaImagemDoChat'

/** O teto de cada mesa. Com 137 KB na mais pesada das medidas, 300 imagens dão uns 45 MB. */
export const IMAGENS_GUARDADAS_MAX = 300
export const IMAGENS_GUARDADAS_MAX_BYTES = 60 * 1024 * 1024

interface Guardada {
  mesa: string
  /** Os ids na mídia: `<sha256>.<ext>`. */
  grande: string
  mini: string
  bytes: number
  sussurro?: true
  /** Já estavam na mídia quando o chat chegou: não são do chat para apagar. */
  deOutro?: string[]
}

/** O pedaço do disco que a guarda usa: o do app, um de memória nos testes. */
export interface DiscoDasImagens {
  /** Grava na mídia da mesa e devolve `midia:<id>`. */
  gravar(bytes: Uint8Array): Promise<string>
  /** O id que esses bytes teriam na mídia, e se o arquivo já está lá. */
  conferir(bytes: Uint8Array): Promise<{ id: string; existe: boolean } | null>
  apagar(id: string): Promise<void>
  lerLista(): Promise<string | null>
  gravarLista(texto: string): Promise<void>
}

export interface UsoDasImagens {
  quantas: number
  bytes: number
}

export interface GuardaDasImagens {
  guardar(imagem: ImagemReduzida, sussurro: boolean): Promise<ImagemDoChat>
  /** Uma linha que usava a imagem saiu: a do sussurro ou a da conversa, que podem ser a mesma foto. */
  soltar(imagem: ImagemDoChat, sussurro: boolean): Promise<void>
  /** A sala fechou, ou abre depois de cair: a imagem do sussurro não passa de uma sala para outra. */
  soltarSussurros(): Promise<void>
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
function lerLista(texto: string | null): Guardada[] {
  if (texto === null) return []
  try {
    const dados: unknown = JSON.parse(texto)
    const imagens = isRecord(dados) && Array.isArray(dados.imagens) ? dados.imagens : []
    return imagens.map(lerGuardada).filter((item): item is Guardada => item !== null)
  } catch {
    return []
  }
}

export function criarGuardaDasImagens(disco: DiscoDasImagens, lerMesa: () => string, onUso: (uso: UsoDasImagens) => void = () => undefined): GuardaDasImagens {
  // Uma fila só: duas imagens ao mesmo tempo não gravam a lista uma por cima da outra. A falha de uma não para a seguinte.
  let fim: Promise<unknown> = Promise.resolve()
  const emFila = <T>(trabalho: () => Promise<T>): Promise<T> => {
    const vez = fim.then(trabalho)
    fim = vez.catch(() => undefined)
    return vez
  }

  const usoDe = (lista: readonly Guardada[], mesa: string): UsoDasImagens => {
    const daMesa = lista.filter((item) => item.mesa === mesa)
    return { quantas: daMesa.length, bytes: daMesa.reduce((soma, item) => soma + item.bytes, 0) }
  }

  const gravar = async (lista: readonly Guardada[]): Promise<void> => {
    await disco.gravarLista(JSON.stringify({ v: 1, imagens: lista }))
    onUso(usoDe(lista, lerMesa()))
  }

  /** Tira `saem` da lista e, depois de gravá-la, apaga os arquivos que ninguém mais usa. */
  const tirar = async (lista: readonly Guardada[], saem: ReadonlySet<Guardada>): Promise<Guardada[]> => {
    const ficam = lista.filter((item) => !saem.has(item))
    if (saem.size === 0) return ficam
    await gravar(ficam)
    const emUso = new Set(ficam.flatMap((item) => [item.grande, item.mini]))
    const soltos = new Set([...saem].flatMap((item) => [item.grande, item.mini].filter((id) => !(item.deOutro ?? []).includes(id))))
    // Arquivo que não saiu (aberto em outro programa) fica para trás: ocupa lugar, não quebra nada.
    for (const id of soltos) if (!emUso.has(id)) await disco.apagar(id).catch(() => undefined)
    return ficam
  }

  return {
    guardar: (imagem, sussurro) =>
      emFila(async () => {
        const mesa = lerMesa()
        const lista = lerLista(await disco.lerLista())
        const deOutro: string[] = []
        const refs: string[] = []
        const gravadas = new Set<string>()
        for (const blob of [imagem.grande, imagem.mini]) {
          const bytes = new Uint8Array(await blob.arrayBuffer())
          const antes = await disco.conferir(bytes)
          const jaDoChat = antes === null ? undefined : lista.find((item) => item.grande === antes.id || item.mini === antes.id)
          // A figura minúscula é a própria miniatura: a segunda volta acha o arquivo que a primeira gravou.
          const alheio = antes !== null && !gravadas.has(antes.id) && (jaDoChat === undefined ? antes.existe : (jaDoChat.deOutro ?? []).includes(antes.id))
          if (antes !== null && alheio) deOutro.push(antes.id)
          refs.push(await disco.gravar(bytes))
          if (antes !== null) gravadas.add(antes.id)
        }
        const [grande, mini] = refs
        const nova: Guardada = {
          mesa,
          grande: idDaRef(grande) ?? '',
          mini: idDaRef(mini) ?? '',
          bytes: imagem.grande.size + imagem.mini.size,
          ...(sussurro ? { sussurro: true as const } : {}), // as const: o campo só existe como `true`
          ...(deOutro.length > 0 ? { deOutro } : {}),
        }
        const cheia = [...lista, nova]
        await gravar(cheia)
        const saem = new Set<Guardada>()
        const uso = usoDe(cheia, mesa)
        for (const item of cheia) {
          if (item === nova || (uso.quantas <= IMAGENS_GUARDADAS_MAX && uso.bytes <= IMAGENS_GUARDADAS_MAX_BYTES)) break
          if (item.mesa !== mesa) continue
          saem.add(item)
          uso.quantas -= 1
          uso.bytes -= item.bytes
        }
        await tirar(cheia, saem)
        return { grande, mini, largura: imagem.largura, altura: imagem.altura }
      }),

    soltar: (imagem, sussurro) =>
      emFila(async () => {
        const mesa = lerMesa()
        const lista = lerLista(await disco.lerLista())
        const item = lista.find((candidata) => candidata.mesa === mesa && (candidata.sussurro === true) === sussurro && candidata.grande === idDaRef(imagem.grande) && candidata.mini === idDaRef(imagem.mini))
        if (item !== undefined) await tirar(lista, new Set([item]))
      }),

    soltarSussurros: () =>
      emFila(async () => {
        const lista = lerLista(await disco.lerLista())
        const saem = new Set(lista.filter((item) => item.sussurro === true))
        if (saem.size === 0) onUso(usoDe(lista, lerMesa()))
        else await tirar(lista, saem)
      }),
  }
}
