import type { Editor, TLAssetId, TLFrameShape, TLShape } from 'tldraw'
import { listSavedMaps } from '../../lib/mapFileIO'
import { lerIndiceDasPastas, lerRpgDaPasta, lugarDoMapa } from '../../lib/pastasDeMapas'
import { campanhaComPasta } from '../../lib/preparo/campanhaESistema'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { imagemParaOFundo, mapaDaMoldura, type ImagemDaMoldura, type MapaDaMoldura } from '../../lib/preparo/mapaDaMoldura'
import { mesmaCena } from '../../lib/preparo/sessaoDoMapa'
import { midiaDoAsset } from '../../lib/preparo/quadros'
import type { Campanha, LigaCena, Verbete } from '../../lib/preparo/tipos'
import { guardarMapaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { fazerMapaNaMesa } from '../janela/mesaNaJanela'
import { COMO_DO_TIPO, type PedidoDeMapa } from '../janela/protocolo'
import { useCatalogoDaMesa } from '../mesa/catalogo'
import { ligarCena } from '../mesa/jogarNaMesa'
import { verbeteDaForma } from './ligacoesNoQuadro'

/**
 * A MOLDURA VIRA MAPA (24/12/2026, plano P6), do lado do quadro: o que a
 * moldura tem dentro, e os passos do "Fazer um mapa daqui". Quem cria e salva o
 * mapa é a mesa (`janela/mapaQueNasce.ts`); a ligação e a lista "Para
 * posicionar" ficam no índice do Prelúdio (`lib/preparo/mapaDaMoldura.ts`).
 */

export interface ConteudoDaMoldura {
  /** Os verbetes que vão à lista, na ordem do quadro, um de cada. */
  readonly itens: readonly string[]
  /** Cartões que não têm o que virar num mapa (os grupos): ficam só no quadro. */
  readonly ficamNoQuadro: number
  readonly fundo: (ImagemDaMoldura & { readonly parecePlanta: boolean }) | null
}

/** O que está dentro da moldura: os filhos dela e o que foi só pousado por cima (os quadros importados têm muito disso). */
function formasDaMoldura(editor: Editor, moldura: TLFrameShape): TLShape[] {
  const caixa = editor.getShapePageBounds(moldura.id)
  const filhos = editor.getShapeAndDescendantIds([moldura.id])
  const pagina = editor.getCurrentPageId()
  return editor.getCurrentPageShapesSorted().filter((forma) => {
    if (forma.id === moldura.id) return false
    if (filhos.has(forma.id)) return true
    const centro = forma.parentId === pagina ? editor.getShapePageBounds(forma.id)?.center : undefined
    return caixa !== undefined && centro !== undefined && caixa.containsPoint(centro)
  })
}

/** Os verbetes dos cartões que vão ao mapa e quantos ficam: na Lixeira e apagado de vez não contam. */
export function verbetesDaMoldura(editor: Editor, moldura: TLFrameShape, verbetes: ReadonlyMap<string, Verbete>): Pick<ConteudoDaMoldura, 'itens' | 'ficamNoQuadro'> {
  const itens = new Set<string>()
  const ficam = new Set<string>()
  for (const forma of formasDaMoldura(editor, moldura)) {
    const verbete = verbeteDaForma(editor, forma.id, verbetes)
    if (verbete === undefined || estaNaLixeira(verbete)) continue
    ;(COMO_DO_TIPO[verbete.tipo] === undefined ? ficam : itens).add(verbete.id)
  }
  return { itens: [...itens], ficamNoQuadro: ficam.size }
}

function imagensDaMoldura(editor: Editor, moldura: TLFrameShape): ImagemDaMoldura[] {
  const caixa = editor.getShapePageBounds(moldura.id)
  if (caixa === undefined || caixa.w <= 0 || caixa.h <= 0) return []
  const imagens: ImagemDaMoldura[] = []
  for (const forma of formasDaMoldura(editor, moldura)) {
    if (forma.type !== 'image') continue
    const props: { readonly assetId: TLAssetId | null } = forma.props
    const asset = props.assetId === null ? undefined : editor.getAsset(props.assetId)
    const lugar = editor.getShapePageBounds(forma.id)
    const midia = midiaDoAsset(asset?.meta)
    if (asset?.type !== 'image' || lugar === undefined || midia === null) continue
    const larguraDentro = Math.max(0, Math.min(caixa.maxX, lugar.maxX) - Math.max(caixa.minX, lugar.minX))
    const alturaDentro = Math.max(0, Math.min(caixa.maxY, lugar.maxY) - Math.max(caixa.minY, lugar.minY))
    imagens.push({ midia, nome: asset.props.name, largura: asset.props.w, altura: asset.props.h, parte: (larguraDentro * alturaDentro) / (caixa.w * caixa.h) })
  }
  return imagens
}

export function conteudoDaMoldura(editor: Editor, moldura: TLFrameShape, verbetes: ReadonlyMap<string, Verbete>): ConteudoDaMoldura {
  return { ...verbetesDaMoldura(editor, moldura, verbetes), fundo: imagemParaOFundo(imagensDaMoldura(editor, moldura)) }
}

export interface PedidoDaMoldura {
  readonly quadroId: string
  readonly molduraId: string
  /** O nome que o mapa ganha. */
  readonly nome: string
  readonly itens: readonly string[]
  readonly sessaoId: string | null
  /** A campanha do quadro que não tem pasta, ou a dela foi apagada: a escolhida agora passa a ser a dela. `null` = nada a ligar. */
  readonly campanhaSemPasta: string | null
  readonly pasta: PedidoDeMapa['pasta']
  readonly fundo: string | null
}

/** `nomeDoMapa`: o que ele ganhou; com outro do mesmo nome em Carregar mapa, vira "Praia (2)". */
export type FimDoPedido = { readonly ok: true; readonly nomeDoMapa: string; readonly aviso: string | null } | { readonly ok: false; readonly motivo: string }

/** A pasta da campanha, se ela ainda está na lista de mapas: a apagada não recebe nada, e a pergunta volta. */
export async function pastaDaCampanha(campanha: Campanha | null): Promise<string | null> {
  const pastaId = campanha?.pastaId
  if (pastaId === undefined) return null
  const { indice, recusa } = await lerIndiceDasPastas()
  // O índice que não abriu não diz que a pasta sumiu: criar nela falha com o motivo.
  return recusa !== null || indice.pastas.some((pasta) => pasta.id === pastaId) ? pastaId : null
}

/** A chave pedida por moldura até o mapa ficar ligado a ela: o clique repetido (a mesa demorou, o índice não gravou) pede o MESMO mapa. */
const chavesPedidas = new Map<string, string>()

/** A pasta escolhida na pergunta vira a da campanha: a próxima moldura não pergunta. Devolve o motivo quando não deu. */
async function ligarCampanhaAPastaDoMapa(campanhaId: string, chave: string): Promise<string | null> {
  const pasta = lugarDoMapa((await lerIndiceDasPastas()).indice, chave)?.pasta
  if (pasta === undefined) return null
  const rpg = await lerRpgDaPasta(pasta.id)
  return usePreludio.getState().mudarCampanha(campanhaId, (atual) => campanhaComPasta(atual, pasta.id, rpg.ok ? rpg.rpg.sistemaDeRpg : undefined))
}

/** O mapa apagado que este substitui sai das cenas da sessão: um link quebrado a menos. Da moldura que usava uma cena só, sai aquela cena. */
function tirarDaSessao(sessaoId: string, { chave, sceneId }: MapaDaMoldura): void {
  const daMoldura = (cena: LigaCena) => cena.chave === chave && (sceneId === undefined || mesmaCena(cena.sceneId, sceneId, null))
  usePreludio.getState().mudarVerbete(sessaoId, (sessao) =>
    sessao.liga === undefined ? sessao : { ...sessao, liga: { ...sessao.liga, cenas: sessao.liga.cenas.filter((cena) => !daMoldura(cena)) } },
  )
}

export async function fazerMapaDaMoldura({ quadroId, molduraId, nome, itens, sessaoId, campanhaSemPasta, pasta, fundo }: PedidoDaMoldura): Promise<FimDoPedido> {
  const daMoldura = `${quadroId}\n${molduraId}`
  const chave = chavesPedidas.get(daMoldura) ?? `map_${crypto.randomUUID()}`
  chavesPedidas.set(daMoldura, chave)
  const naoFez = await fazerMapaNaMesa({ chave, nome, pasta, fundo })
  if (naoFez !== null) return { ok: false, motivo: naoFez }
  const anterior = mapaDaMoldura(usePreludio.getState().mapasDasMolduras, quadroId, molduraId)
  const naoLigou = await guardarMapaDaMoldura({ chave, quadroId, molduraId, moldura: nome, itens: [...itens], ...(fundo === null ? {} : { fundo }) }, sessaoId)
  if (naoLigou !== null) return { ok: false, motivo: `O mapa ${nome} foi criado, mas a moldura não o guardou. ${naoLigou} Clique de novo: não nasce outro.` }
  chavesPedidas.delete(daMoldura)
  if (sessaoId !== null) {
    if (anterior !== undefined) tirarDaSessao(sessaoId, anterior)
    ligarCena(sessaoId, { chave, sceneId: '' })
  }
  const aviso = campanhaSemPasta === null || pasta === null ? null : await ligarCampanhaAPastaDoMapa(campanhaSemPasta, chave)
  useCatalogoDaMesa.getState().esquecer()
  const salvos = await listSavedMaps().catch(() => [])
  return { ok: true, nomeDoMapa: salvos.find((mapa) => mapa.id === chave)?.name ?? nome, aviso }
}
