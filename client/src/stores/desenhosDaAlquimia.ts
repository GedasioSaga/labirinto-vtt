import { guardarMidia } from '../lib/midiaNoDisco'
import type { ItemDoCatalogo } from '../lib/itens/modelo'
import type { FormaDoFrasco } from '../regras/alquimia/bancadaLivre'
import { INGREDIENTES, RECEITAS } from '../regras/alquimia/tabela'
import type { NomeDoIcone } from '../minigames/alquimia/icones'

/** O lado do PNG, o mesmo das peças de puzzle. */
const LADO_DO_PNG = 256

/** O desenho de cada item de fábrica, pelo id: o do ingrediente leva o nome dele, o do frasco leva a forma. */
const DESENHO_DO_ITEM: ReadonlyMap<string, string> = new Map([...INGREDIENTES.map(({ itemId, nome }): [string, string] => [itemId, nome]), ...RECEITAS.map(({ itemId, forma }): [string, string] => [itemId, forma])])

const semDesenho = (item: ItemDoCatalogo): boolean => item.imagem === null && DESENHO_DO_ITEM.has(item.id)

/** Cada desenho já pedido nesta sessão: uma vez só, e quem pede no meio espera o mesmo. */
const desenhos = new Map<string, Promise<string | null>>()

async function desenhar(nome: string, cor: string | undefined): Promise<string | null> {
  const [{ ehIconeDaAlquimia, LADO_DO_DESENHO, svgDoIcone }, { pngDoSvg }] = await Promise.all([import('../minigames/alquimia/icones'), import('../puzzles/arte/rasterizar')])
  // O navegador só decodifica no tamanho certo o SVG que diz a largura e a altura.
  const comTamanho = (icone: NomeDoIcone): string => svgDoIcone(icone, cor).replace('<svg ', `<svg width="${LADO_DO_DESENHO}" height="${LADO_DO_DESENHO}" `)
  return ehIconeDaAlquimia(nome) ? await guardarMidia(await pngDoSvg(comTamanho(nome), LADO_DO_PNG)) : null
}

function desenhoDe(nome: string, cor?: string): Promise<string | null> {
  const chave = `${nome}|${cor ?? ''}`
  const pedido = desenhos.get(chave)
  if (pedido !== undefined) return pedido
  // Sem o desenho o item mostra as iniciais, e a próxima abertura tenta de novo.
  const novo = desenhar(nome, cor).catch(() => {
    desenhos.delete(chave)
    return null
  })
  desenhos.set(chave, novo)
  return novo
}

/** Os desenhos que já ficaram prontos, para quem não pode esperar (a sessão é síncrona). */
const prontos = new Map<string, string>()

/**
 * A imagem do frasco da mistura livre, se já está pronta; senão, começa a desenhar e devolve `null`. `cor` nula = a natural da forma.
 * São poucas cores: a conta da cor anda em degraus (`regras/alquimia/livre/misturar.ts`).
 */
export function desenhoProntoDoFrasco(forma: FormaDoFrasco, cor: string | null): string | null {
  const chave = `${forma}|${cor ?? ''}`
  const pronto = prontos.get(chave)
  if (pronto !== undefined) return pronto
  void desenhoDe(forma, cor ?? undefined).then((imagem) => {
    if (imagem !== null) prontos.set(chave, imagem)
  })
  return null
}

/** A imagem de toda receita em pergaminho. */
export const desenhoDoPergaminho = (): Promise<string | null> => desenhoDe('Pergaminho')

/** O item que ainda espera o desenho dele: posto agora no baú, levaria as iniciais para sempre (o baú guarda uma cópia). */
export const esperaODesenho = semDesenho

/** O item com o desenho dele, quando ficar pronto; sem canvas ou sem disco, o mesmo item. */
export async function itemComODesenho(item: ItemDoCatalogo): Promise<ItemDoCatalogo> {
  const nome = semDesenho(item) ? DESENHO_DO_ITEM.get(item.id) : undefined
  const imagem = nome === undefined ? null : await desenhoDe(nome)
  return imagem === null ? item : { ...item, imagem }
}

/**
 * OS DESENHOS DOS ITENS DA ALQUIMIA: o item de fábrica chega sem imagem, e o app do mestre desenha o ícone e o guarda na mídia,
 * como faz com as peças de puzzle. Só na tela, sem regravar o índice ao abrir: a próxima gravação do Acervo leva a referência, e
 * até lá o arquivo na mídia é o mesmo (o nome dele é o conteúdo). O item que o mestre já ilustrou não muda. Sem canvas ou sem
 * disco, o item segue usável com as iniciais.
 */
export async function porDesenhosDaAlquimia(ler: () => { itens: ItemDoCatalogo[] }, por: (itens: ItemDoCatalogo[]) => void): Promise<void> {
  const imagens = new Map<string, string>()
  for (const item of ler().itens.filter(semDesenho)) {
    const { imagem } = await itemComODesenho(item)
    if (imagem !== null) imagens.set(item.id, imagem)
  }
  if (imagens.size === 0) return
  // A lista pode ter mudado enquanto os desenhos saíam: só o que segue sem imagem ganha a dele.
  por(ler().itens.map((item) => (item.imagem === null ? { ...item, imagem: imagens.get(item.id) ?? null } : item)))
}
