import { createTLStore, defaultShapeUtils, loadSnapshot, type TLAnyShapeUtilConstructor, type TLAssetStore, type TLEditorSnapshot, type TLStore } from 'tldraw'
import { caminhosSemMidia, ehPlanta, extensaoDaImagem, fotoComMidia, gravarMidiaDoQuadro, midiaDoAsset, midiaNaTabela, tabelaDeMidiaDasImportacoes } from '../../lib/preparo/quadros'
import type { Quadro } from '../../lib/preparo/tipos'
import { prepararMidia, urlDaMidia } from '../midia'
import { UTILS_DOS_CARTOES } from './cartoes'
import { lerQuadroAtual, motivo } from './estadoDosQuadros'
import { UTILS_DA_PLANTA } from './planta'
import { esquecerODeFora } from './voltarOQuadro'

/**
 * ABRIR O QUADRO: do arquivo (ou do que o disco recusou) ao store do tldraw, com
 * as imagens apontando para `preparo/midia/`. O editor (`EditorDoQuadro.tsx`)
 * desenha o que sai daqui, ao entrar no quadro e ao voltar a uma versão dele.
 */

/** Os cartões e as peças de planta: o `<Tldraw>` soma os padrões a estes sozinho. */
export const UTILS_PROPRIOS: TLAnyShapeUtilConstructor[] = [...UTILS_DOS_CARTOES, ...UTILS_DA_PLANTA]
/** O store precisa do esquema inteiro (o da moldura é o do tldraw). */
const UTILS_DO_STORE: TLAnyShapeUtilConstructor[] = [...defaultShapeUtils, ...UTILS_PROPRIOS]

const PLANTA_SO_PARA_VER = 'Planta do Grimório: abre só para ver. O mapa se faz no editor de mapas do Labirinto.'
const NA_LIXEIRA = 'Este quadro está na lixeira: abre só para ver. Para mexer, restaure pela lista de Quadros (botão Lixeira).'

export interface QuadroQueAbriu {
  readonly t: 'pronto'
  readonly store: TLStore
  readonly quadro: Quadro
  /** O arquivo tem exatamente `quadro`; falso quando ele é o que o disco recusou. */
  readonly noDisco: boolean
  readonly soLeitura: string | null
  readonly semArquivo: number
}

export type Abertura = { readonly t: 'lendo' } | { readonly t: 'sumiu' } | { readonly t: 'falhou'; readonly aviso: string } | QuadroQueAbriu

/** As imagens do quadro moram em `preparo/midia/`; a foto guarda o caminho em `meta.midia`. */
function lojaDeImagens(raiz: string | null): TLAssetStore {
  return {
    async upload(_asset, arquivo) {
      const bytes = new Uint8Array(await arquivo.arrayBuffer())
      const midia = await gravarMidiaDoQuadro(bytes, extensaoDaImagem(bytes, arquivo.type, arquivo.name))
      return { src: (raiz === null ? null : urlDaMidia(raiz, midia)) ?? midia, meta: { midia } }
    },
    resolve(asset) {
      const midia = midiaDoAsset(asset.meta)
      const url = midia === null || raiz === null ? null : urlDaMidia(raiz, midia)
      return url ?? asset.props.src
    },
  }
}

export async function abrirQuadro(id: string): Promise<Abertura> {
  // O que a outra janela gravou até aqui já vem nesta leitura.
  esquecerODeFora(id)
  // Uma mudança deste quadro esperando o relógio ou indo ao disco agora termina antes de reler; a recusada vale.
  const atual = await lerQuadroAtual(id)
  let quadro: Quadro
  let noDisco = true
  let soLeitura: string | null = null
  if (atual.t === 'naoGravado') {
    quadro = atual.quadro
    noDisco = false
  } else {
    const { lido } = atual
    if (lido.estado === 'novo') return { t: 'sumiu' }
    if (lido.estado === 'falhou') return { t: 'falhou', aviso: lido.aviso }
    if (lido.valor === null) return { t: 'falhou', aviso: lido.estado === 'somenteLeitura' ? lido.aviso : 'O arquivo do quadro está vazio.' }
    quadro = lido.valor
    if (lido.estado === 'somenteLeitura') soLeitura = lido.aviso
  }
  if (soLeitura === null && ehPlanta(quadro)) soLeitura = PLANTA_SO_PARA_VER
  if (soLeitura === null && quadro.lixeira !== undefined) soLeitura = NA_LIXEIRA

  // Imagem vinda do Grimório: o endereço do Prelúdio sai da tabela da importação (o `meta.rel` fica).
  let foto: unknown = quadro.tldraw
  let semArquivo = 0
  if (caminhosSemMidia(foto).length > 0) {
    const tabela = await tabelaDeMidiaDasImportacoes()
    const comMidia = fotoComMidia(foto, (rel) => midiaNaTabela(tabela, rel))
    foto = comMidia.foto
    semArquivo = comMidia.semArquivo
  }

  const raiz = await prepararMidia()
  const store = createTLStore({ shapeUtils: UTILS_DO_STORE, assets: lojaDeImagens(raiz) })
  if (foto !== null && foto !== undefined) {
    try {
      // O próprio tldraw migra a foto antiga ({store, schema}) e a de {document, session}.
      loadSnapshot(store, foto as Partial<TLEditorSnapshot>)
    } catch (erro) {
      return { t: 'falhou', aviso: `O tldraw não abriu este quadro (${motivo(erro)}). O arquivo continua intacto.` }
    }
  }
  return { t: 'pronto', store, quadro, noDisco, soLeitura, semArquivo }
}
