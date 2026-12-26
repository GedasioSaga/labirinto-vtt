import { useMemo } from 'react'
import { ACERVO_DE_ITENS_NAO_LIDO, idDoItemDaPeca, itemDaPecaDesenhada, novoItemDoCatalogo, pastaDaPecaDePuzzle, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { escolherImagemDoItem } from '../../lib/imagemDoItem'
import { ehPecaDePuzzle, gruposParaEscolher, puzzlesDoAcervo } from '../../puzzles/acervo/agrupar'
import { IDS_DAS_PECAS_DESENHADAS, inteiraDasMetades, urlDaPeca } from '../../puzzles/arte/pecas'
import { PARES_DE_METADES } from '../../puzzles/arte/metades'
import { guardarPecaDesenhada } from '../../puzzles/arte/rasterizar'
import { PECAS_DESENHADAS } from '../../puzzles/padroes'
import { CATEGORIA_DA_PECA_DE_PUZZLE, NOME_DA_PECA_MAX, type IdDaPecaDesenhada } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPuzzlesStore } from '../../stores/meusPuzzlesStore'
import { asReconhecidas } from '../acervoDePuzzles/osPuzzles'
import type { ResolverDeImagem } from '../../lib/midia'

/**
 * AS PEÇAS DO EDITOR (plano dos puzzles, §1.4; decisão do dono de 19/11: "a
 * biblioteca do editor é a pasta Peça de puzzle do acervo"). O encaixe aponta
 * o `itemId` de um item do acervo. A biblioteca mostra os itens da categoria
 * e, depois deles, as peças desenhadas que ainda não estão lá: usar uma
 * delas põe a peça no acervo antes (o PNG na mídia, como o "+ Peça" do acervo).
 */
export interface PecaDoEditor {
  itemId: string
  nome: string
  descricao: string
  /** A referência `midia:` do item; `null` = sem imagem (ou a desenhada ainda fora do acervo). */
  imagem: string | null
  /** A peça desenhada de onde o item veio (ou virá), para a arte enquanto não está no acervo. */
  desenhada: IdDaPecaDesenhada | null
  noAcervo: boolean
  /** É peça de puzzle, pela categoria ou pela arte de onde saiu (as outras do acervo também servem, mas vêm depois). */
  daCategoria: boolean
}

const DESENHADA_DO_ITEM: ReadonlyMap<string, IdDaPecaDesenhada> = new Map(IDS_DAS_PECAS_DESENHADAS.map((peca) => [idDoItemDaPeca(peca), peca]))

function pecaDoItem(item: ItemDoCatalogo): PecaDoEditor {
  return { itemId: item.id, nome: item.nome, descricao: item.descricao, imagem: item.imagem, desenhada: DESENHADA_DO_ITEM.get(item.id) ?? null, noAcervo: true, daCategoria: ehPecaDePuzzle(item, undefined) }
}

function pecaDesenhadaFora(peca: IdDaPecaDesenhada): PecaDoEditor {
  const { nome, descricao } = PECAS_DESENHADAS[peca]
  return { itemId: idDoItemDaPeca(peca), nome, descricao, imagem: null, desenhada: peca, noAcervo: false, daCategoria: true }
}

/** O `src` da peça: a imagem do item pela mídia da mesa, ou o desenho da peça que ainda não está no acervo. */
export function srcDaPeca(peca: PecaDoEditor | null, resolver: ResolverDeImagem): string | null {
  if (peca === null) return null
  const daMidia = resolver(peca.imagem)
  if (daMidia !== null) return daMidia
  return peca.desenhada !== null ? urlDaPeca(peca.desenhada) : null
}

export interface GrupoDaBiblioteca {
  grupo: string
  rotulo: string
  pecas: PecaDoEditor[]
}

export interface PecasDoEditor {
  /** A biblioteca: as da categoria no acervo e as desenhadas que faltam. */
  biblioteca: PecaDoEditor[]
  /** A biblioteca nos mesmos grupos da aba Puzzles do Acervo (`puzzles/acervo/agrupar.ts`). Grupo vazio não vem. */
  grupos: GrupoDaBiblioteca[]
  /** Os outros itens do acervo (uma chave, uma joia de outra categoria). */
  outras: PecaDoEditor[]
  /** A peça pelo id do item; `null` = o item não existe mais (apagado do acervo). */
  porId: (itemId: string | null) => PecaDoEditor | null
}

export function usePecasDoEditor(): PecasDoEditor {
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  return useMemo(() => {
    const doAcervo = itens.map(pecaDoItem)
    const ids = new Set(itens.map((item) => item.id))
    const desenhadasFora = IDS_DAS_PECAS_DESENHADAS.filter((peca) => !ids.has(idDoItemDaPeca(peca))).map(pecaDesenhadaFora)
    const biblioteca = [...doAcervo.filter((peca) => peca.daCategoria), ...desenhadasFora]
    const outras = doAcervo.filter((peca) => !peca.daCategoria)
    const porItem = new Map([...doAcervo, ...desenhadasFora].map((peca) => [peca.itemId, peca]))
    // Lido uma vez por mudança do acervo: o mapa por baixo do editor só dá o nome dos puzzles.
    const { map } = useMapStore.getState()
    const puzzles = puzzlesDoAcervo({ itens, pastaDasPecas: undefined, mapas: [{ id: map.id, nome: map.name, aqui: true, naMesa: true, map }], fichas: [], modelos: useMeusPuzzlesStore.getState().modelos, figuras: asReconhecidas() })
    const grupos = gruposParaEscolher(puzzles).map(({ id, nome, itens: ids }) => ({ grupo: id, rotulo: nome, pecas: ids.flatMap((itemId) => porItem.get(itemId) ?? []) }))
    return { biblioteca, grupos, outras, porId: (itemId) => (itemId === null ? null : (porItem.get(itemId) ?? null)) }
  }, [itens])
}

function exigirAcervo(): void {
  const loja = useAcervoDeItensStore.getState()
  if (!loja.podeGravar) throw new Error(loja.aviso ?? ACERVO_DE_ITENS_NAO_LIDO)
}

/** Pôr a peça desenhada no acervo, se ainda não está. Devolve o id do item; lança com a frase pronta. */
export async function garantirNoAcervo(peca: PecaDoEditor): Promise<string> {
  if (peca.noAcervo || peca.desenhada === null) return peca.itemId
  exigirAcervo()
  const imagem = await guardarPecaDesenhada(peca.desenhada)
  const loja = useAcervoDeItensStore.getState()
  // Gravou enquanto o desenho saía (dois toques): o item já está lá.
  if (loja.itens.some((item) => item.id === peca.itemId)) return peca.itemId
  const lugar = itemDaPecaDesenhada(peca.desenhada, imagem, loja.pastas)
  await loja.salvarItem(lugar.item, lugar.pastas)
  return lugar.item.id
}

/** "Subir peça": a imagem do computador vira um item novo da categoria, na pasta das peças. `null` = cancelou. */
export async function subirPecaPropria(): Promise<string | null> {
  exigirAcervo()
  const imagem = await escolherImagemDoItem()
  if (imagem === null) return null
  const loja = useAcervoDeItensStore.getState()
  const pasta = pastaDaPecaDePuzzle(loja.pastas)
  const base = novoItemDoCatalogo(CATEGORIA_DA_PECA_DE_PUZZLE)
  const item: ItemDoCatalogo = { ...base, nome: 'Peça nova', imagem, ...(pasta === undefined ? {} : { pasta: pasta.id }) }
  await loja.salvarItem(item)
  return item.id
}

/** Nome e descrição da peça (valem em todos os puzzles, porque moram no item do acervo). */
export async function renomearPeca(itemId: string, nome: string, descricao: string): Promise<void> {
  exigirAcervo()
  const loja = useAcervoDeItensStore.getState()
  const item = loja.itens.find((candidato) => candidato.id === itemId)
  if (item === undefined) return
  const limpo = nome.trim().slice(0, NOME_DA_PECA_MAX)
  const proximo = { ...item, nome: limpo === '' ? item.nome : limpo, descricao }
  if (proximo.nome === item.nome && proximo.descricao === item.descricao) return
  await loja.salvarItem(proximo)
}

/** Apagar a peça subida pelo mestre (as desenhadas voltam para a vitrine). */
export async function apagarPeca(itemId: string): Promise<void> {
  exigirAcervo()
  await useAcervoDeItensStore.getState().apagarItem(itemId)
}

/** Os nomes que o editor escreve sozinho em "Juntas, viram": o mestre que deu outro nome não o perde. */
export const NOMES_DAS_PECAS_INTEIRAS: ReadonlySet<string> = new Set(PARES_DE_METADES.map((par) => PECAS_DESENHADAS[par.inteira].nome))

/** A imagem (`midia:`) do item no acervo; `null` = sem imagem ou o item não está lá. */
export function imagemDoItem(itemId: string): string | null {
  return useAcervoDeItensStore.getState().itens.find((item) => item.id === itemId)?.imagem ?? null
}

/**
 * A peça inteira que as duas metades do encaixe formam, quando são um par
 * desenhado (a Tábua de runas das duas metades dela): o nome e a imagem para
 * "Juntas, viram", com a peça inteira posta no acervo antes (a imagem do
 * jogador vem da mídia da mesa). `null` = não é par, ou não deu (o aviso já saiu).
 */
export async function viraDoPar(metades: readonly [string | null, string | null], pecas: PecasDoEditor, usarPeca: (peca: PecaDoEditor) => Promise<string | null>): Promise<{ nome: string; imagem: string | null } | null> {
  const [a, b] = metades.map((itemId) => pecas.porId(itemId)?.desenhada ?? null)
  const inteira = inteiraDasMetades(a ?? null, b ?? null)
  const peca = inteira === null ? null : pecas.porId(idDoItemDaPeca(inteira))
  if (peca === null) return null
  const itemId = await usarPeca(peca)
  return itemId === null ? null : { nome: peca.nome, imagem: imagemDoItem(itemId) }
}
