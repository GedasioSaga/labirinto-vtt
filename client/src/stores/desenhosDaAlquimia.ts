import { guardarMidia } from '../lib/midiaNoDisco'
import type { ItemDoCatalogo } from '../lib/itens/modelo'
import { INGREDIENTES, RECEITAS } from '../regras/alquimia/tabela'
import type { NomeDoIcone } from '../minigames/alquimia/icones'

/** O lado do PNG, o mesmo das peças de puzzle. */
const LADO_DO_PNG = 256

/** O desenho de cada item de fábrica, pelo id: o do ingrediente leva o nome dele, o do frasco leva a forma. */
const DESENHO_DO_ITEM: ReadonlyMap<string, string> = new Map([...INGREDIENTES.map(({ itemId, nome }): [string, string] => [itemId, nome]), ...RECEITAS.map(({ itemId, forma }): [string, string] => [itemId, forma])])

const semDesenho = (item: ItemDoCatalogo): boolean => item.imagem === null && DESENHO_DO_ITEM.has(item.id)

/**
 * OS DESENHOS DOS ITENS DA ALQUIMIA: o item de fábrica chega sem imagem, e o app do mestre desenha o ícone e o guarda na mídia,
 * como faz com as peças de puzzle. Só na tela, sem regravar o índice ao abrir: a próxima gravação do Acervo leva a referência, e
 * até lá o arquivo na mídia é o mesmo (o nome dele é o conteúdo). O item que o mestre já ilustrou não muda. Sem canvas ou sem
 * disco, o item segue usável com as iniciais.
 */
export async function porDesenhosDaAlquimia(ler: () => { itens: ItemDoCatalogo[] }, por: (itens: ItemDoCatalogo[]) => void): Promise<void> {
  if (!ler().itens.some(semDesenho)) return
  const imagens = new Map<string, string>()
  try {
    const [{ ehIconeDaAlquimia, LADO_DO_DESENHO, svgDoIcone }, { pngDoSvg }] = await Promise.all([import('../minigames/alquimia/icones'), import('../puzzles/arte/rasterizar')])
    // O navegador só decodifica no tamanho certo o SVG que diz a largura e a altura.
    const comTamanho = (nome: NomeDoIcone): string => svgDoIcone(nome).replace('<svg ', `<svg width="${LADO_DO_DESENHO}" height="${LADO_DO_DESENHO}" `)
    for (const { id } of ler().itens.filter(semDesenho)) {
      const nome = DESENHO_DO_ITEM.get(id)
      if (nome !== undefined && ehIconeDaAlquimia(nome)) imagens.set(id, await guardarMidia(await pngDoSvg(comTamanho(nome), LADO_DO_PNG)))
    }
  } catch {
    // Sem o desenho o item mostra as iniciais, e a próxima abertura tenta de novo.
  }
  if (imagens.size === 0) return
  // A lista pode ter mudado enquanto os desenhos saíam: só o que segue sem imagem ganha a dele.
  por(ler().itens.map((item) => (item.imagem === null ? { ...item, imagem: imagens.get(item.id) ?? null } : item)))
}
