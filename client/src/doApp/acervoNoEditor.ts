import type { RefObject } from 'react'
import { itemParaDar, type ItemDoCatalogo } from '../lib/acervoDeItens'
import { estrelaDeItem, formaAoSoltar, itemDoAcervoNoMapa, ladoNoChao, objetoDeItem, pinoDeItem } from '../lib/itemNoMapa'
import { mapDirFor } from '../lib/mapFileIO'
import { selectionFromItems, selectionOfItem } from '../lib/selectionModel'
import {
  apagarDoAcervo,
  apagarPastaDoAcervo,
  criarPastaNoAcervo,
  fotoSobrouNoDisco,
  moverNoAcervo,
  recolherPastaNoAcervo,
  salvarNoAcervo,
  trazerDoAcervo,
  type ItemDoAcervoNaTela,
  type PastaDoAcervo,
} from '../lib/tokenLibrary'
import { viewportCenterWorld } from '../pixi/world'
import { pecasNoChao, type PecaAPor } from '../puzzles/acervo/espalhar'
import { itemGuardadoParaElas, type ItemParaElas } from '../regras/itemDoAcervoParaElas'
import { colocarPecaDoAcervo, extrasDoTokenParaOAcervo, type TamanhoDaVista } from '../stores/criarToken'
import { levarFichasDaPastaApagada } from '../stores/fichasNoAcervo'
import { useMapStore } from '../stores/mapStore'
import { cravarItemComoPino } from './pinosNoEditor'
import { cravarPinoPeloGesto } from '../stores/pinoPeloGesto'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { useToastStore } from '../stores/toastStore'
import { useTokenLibraryStore } from '../stores/tokenLibraryStore'
import type { MapData, PinItem, Token } from '../types/map'
import { reportFileError } from './ajudantesDoEditor'

/** O que o acervo de tokens e o de itens leem do App: o mapa aberto, o canvas (o soltar só vale sobre ele) e o tamanho da vista. */
export interface ContextoDoAcervo {
  map: MapData
  canvasHostRef: RefObject<HTMLDivElement | null>
  vistaDoCanvas: () => TamanhoDaVista | null
}

/** Guardar, trazer, soltar e apagar no acervo, e as pastas dele: cada erro vira o aviso de arquivo, nunca silêncio. */
export interface AcoesDoAcervo {
  handleSaveTokenToLibrary: (token: Token) => Promise<void>
  handlePlaceFromLibrary: (item: ItemDoAcervoNaTela, at?: { x: number; y: number }) => Promise<void>
  handleDropFromLibrary: (item: ItemDoAcervoNaTela, clientX: number, clientY: number) => boolean
  handleSoltarItemNoMapa: (item: ItemDoCatalogo, clientX: number, clientY: number, comoPino: boolean) => boolean
  handlePorItemNoCentro: (item: ItemDoCatalogo) => void
  handlePorPecasNoMapa: (pecas: readonly PecaAPor[], escondidas: boolean) => number | null
  handleDeleteFromLibrary: (item: ItemDoAcervoNaTela) => Promise<void>
  handleCriarPasta: (nome: string) => Promise<void>
  handleMoverNoAcervo: (item: ItemDoAcervoNaTela, pasta: string | null) => Promise<void>
  handleRecolherPasta: (pasta: PastaDoAcervo, recolhida: boolean) => Promise<void>
  handleCriarSubpasta: (nome: string, dentroDe: string) => Promise<void>
  handleApagarPasta: (pasta: PastaDoAcervo) => Promise<void>
}

/**
 * O item que cai no mapa já nasce como os jogadores podem lê-lo (28/12/2026): o de um verbete do Prelúdio que ninguém provou
 * estar revelado nasce fechado, também com o verbete apagado ou o Prelúdio ainda por abrir. Revelado, ele abre sozinho
 * (`preludio/mesa/nomesEmDia.ts`).
 */
const comoElasPodemLer: ItemParaElas = (item) => itemGuardadoParaElas(item, usePreludioNaMesa.getState().mesa)

export function acoesDoAcervo(ctx: ContextoDoAcervo): AcoesDoAcervo {
  const { map, canvasHostRef, vistaDoCanvas } = ctx

  /**
   * ACERVO DE TOKENS — guardar o token selecionado na estante do app.
   *
   * O erro sobe de `lib/tokenLibrary.ts` e sai pelo MESMO `reportFileError` de
   * salvar mapa e trocar imagem: token sem foto vira "Não foi possível guardar
   * o token no acervo: este token ainda não tem foto — escolha uma imagem para
   * ele antes de guardar no acervo", que diz o que fazer a seguir. Checar a
   * foto aqui também seria uma segunda regra dizendo a mesma coisa, livre para
   * divergir da primeira.
   *
   * Esse aviso é o único deste handler que FICA na tela até a pessoa
   * dispensar (`ErroQueEnsina` → `kind: 'instrucao'`): ele manda ela ir
   * escolher uma imagem, e ela precisa da frase enquanto procura o arquivo na
   * pasta dela. O "<nome> entrou no acervo" do caminho feliz continua sumindo
   * sozinho — ali não sobrou passo nenhum para ela.
   */
  const handleSaveTokenToLibrary = async (token: Token) => {
    try {
      // A peça vai com a ficha, a mochila, a bolsa e as tochas (análise de 18/11/2026, §2.4).
      const item = await salvarNoAcervo(token, extrasDoTokenParaOAcervo(token))
      await useTokenLibraryStore.getState().recarregar()
      // O nome pode ter ganhado sufixo ("Goblin (2)"): mostrar o nome FINAL é
      // o que faz a pessoa achar a linha certa no painel logo em seguida.
      useToastStore.getState().push('info', `${item.nome} entrou no acervo`)
    } catch (err) {
      reportFileError('guardar o token no acervo', err)
    }
  }

  /**
   * ACERVO — trazer o NPC pronto para o mapa aberto.
   *
   * A foto é copiada para a pasta DESTE mapa ANTES de a peça nascer, e a peça
   * nasce já com ela: um clique, uma entrada de desfazer. A ordem inversa (peça
   * primeiro, foto depois) custava dois Ctrl+Z para desfazer um gesto só e,
   * quando o Ctrl+Z vinha no meio da cópia, a foto atrasada caía num mapa sem
   * aquele token e matava o Refazer sem nada aparecer na tela.
   *
   * O `id` é sorteado aqui porque o nome do arquivo da cópia é derivado dele:
   * a peça e a imagem dela precisam do MESMO id antes de qualquer dos dois
   * existir.
   */
  const handlePlaceFromLibrary = async (item: ItemDoAcervoNaTela, at?: { x: number; y: number }) => {
    const tokenId = crypto.randomUUID()
    let image: string | null = null
    let imageData: string | null = null
    try {
      const mapDir = await mapDirFor(map.id)
      const copiada = await trazerDoAcervo(item, mapDir, tokenId)
      image = copiada.image
      imageData = copiada.imageData
    } catch (err) {
      reportFileError('trazer o token do acervo', err)
      return
    }

    // Nasce com a marca de NPC e, sem foto, com o aviso — `stores/criarToken.ts`.
    colocarPecaDoAcervo(item, tokenId, { image, imageData }, at, vistaDoCanvas())
  }

  /**
   * ACERVO — soltar um item ARRASTADO da estante (achado 12 do passeio de
   * 20/09/2026). Recebe o ponto da tela onde o ponteiro subiu; só aceita se
   * ali está o MAPA — o elemento sob o ponteiro mora dentro do canvas, e não
   * no painel que o cobre. Fora dele devolve `false` e nada nasce: soltar
   * no painel é desistir, como soltar fora do botão desiste do clique.
   *
   * Tela → mundo pela mesma conta de `viewportCenterWorld`: a câmera da store
   * é a do Pixi (`applyCamera` a grava a cada gesto) e o canvas ocupa o
   * `lb-editor__canvas` inteiro.
   */
  const handleDropFromLibrary = (item: ItemDoAcervoNaTela, clientX: number, clientY: number): boolean => {
    const host = canvasHostRef.current
    const sobOPonteiro = document.elementFromPoint(clientX, clientY)
    if (host === null || sobOPonteiro === null || !host.contains(sobOPonteiro)) return false
    const caixa = host.getBoundingClientRect()
    const { camera } = useMapStore.getState()
    void handlePlaceFromLibrary(item, {
      x: (clientX - caixa.left - camera.x) / camera.scale,
      y: (clientY - caixa.top - camera.y) / camera.scale,
    })
    return true
  }

  /**
   * ITEM NO MAPA (entrega 5) — soltar um item ARRASTADO do acervo de itens. O
   * mesmo "é o mapa?" e a mesma conta tela → mundo do acervo de tokens. Com
   * imagem e sem Alt: a IMAGEM do item no chão, um objeto que o mestre
   * arrasta e redimensiona; sem imagem: a ESTRELA brilhando no chão (o mesmo
   * objeto); com Alt: o PINO DE ITEM. Nasce "Pega direto", uma unidade, já
   * selecionado (o painel dele abre na hora), num passo só do Ctrl+Z.
   */
  const handleSoltarItemNoMapa = (item: ItemDoCatalogo, clientX: number, clientY: number, comoPino: boolean): boolean => {
    const host = canvasHostRef.current
    const sobOPonteiro = document.elementFromPoint(clientX, clientY)
    if (host === null || sobOPonteiro === null || !host.contains(sobOPonteiro)) return false
    const caixa = host.getBoundingClientRect()
    const { camera } = useMapStore.getState()
    return colocarItemNoMapa(item, { x: (clientX - caixa.left - camera.x) / camera.scale, y: (clientY - caixa.top - camera.y) / camera.scale }, comoPino)
  }

  /** O "+" do cartão do item: no centro da vista, como o "+" do acervo de tokens, e no chão (imagem ou estrela) como o soltar sem Alt. */
  const handlePorItemNoCentro = (item: ItemDoCatalogo): void => {
    const vista = vistaDoCanvas()
    if (vista === null) return
    colocarItemNoMapa(item, viewportCenterWorld(useMapStore.getState().camera, vista.width, vista.height), false)
  }

  /**
   * PÔR TODAS NO MAPA (aba Puzzles, 26/12/2026): as peças do puzzle em volta do meio da vista, sem se cobrir, num passo só
   * do Ctrl+Z. `escondidas` = nascem com "Oculto para jogadores". Ficam escolhidas: um arrasto leva todas. Devolve quantos
   * objetos entraram; `null` = não há mapa na tela.
   */
  const handlePorPecasNoMapa = (pecas: readonly PecaAPor[], escondidas: boolean): number | null => {
    const vista = vistaDoCanvas()
    if (vista === null) return null
    const store = useMapStore.getState()
    const centro = viewportCenterWorld(store.camera, vista.width, vista.height)
    const objetos = pecasNoChao(pecas, centro, ladoNoChao(store.map.grid), store.map.props, escondidas, () => crypto.randomUUID(), comoElasPodemLer)
    store.addProps(objetos)
    if (objetos.length > 0) store.setSelection(selectionFromItems(objetos.map(({ id }) => ({ kind: 'prop', id }))))
    return objetos.length
  }

  /** O item do acervo no ponto `ponto` do mundo: a imagem no chão, a estrela (sem imagem) ou, com `comoPino`, o pino de item. */
  const colocarItemNoMapa = (item: ItemDoCatalogo, ponto: { x: number; y: number }, comoPino: boolean): boolean => {
    // Sem munições: o item no chão (pino ou objeto) não guarda a lista; ao ser pego, a arma cai no Acervo de agora.
    const deVerdade = itemDoAcervoNoMapa(itemParaDar(item, []))
    if (deVerdade === null) return false
    const noMapa: PinItem = { ...comoElasPodemLer(deVerdade), livre: true }
    const id = crypto.randomUUID()
    const store = useMapStore.getState()
    // Pelo item de verdade: a imagem que ainda está guardada volta ao chão sozinha quando o mestre revela.
    if (store.activeTool === 'pin') return cravarItemComoPino(noMapa, item, ponto)
    const forma = formaAoSoltar(deVerdade, comoPino)
    if (forma === 'pino') {
      // Anotações travada: o pino não nasce, nada fica selecionado e o soltar não pegou (o aviso diz por quê).
      return cravarPinoPeloGesto(pinoDeItem(id, ponto, noMapa))
    }
    // ESTRELA DO ITEM (17/11/2026): o item sem imagem brilha no chão, em vez de virar pino.
    const lado = ladoNoChao(map.grid)
    store.addProp(forma === 'estrela' ? estrelaDeItem(id, ponto, lado, noMapa) : objetoDeItem(id, ponto, lado, noMapa))
    store.setSelection(selectionOfItem({ kind: 'prop', id }))
    return true
  }

  /**
   * ACERVO — apagar do disco. A confirmação já aconteceu em `TokenLibraryPanel`.
   *
   * O `finally` não é zelo: `apagarDoAcervo` reescreve o índice ANTES de mexer
   * nos arquivos de imagem, então quando ela lança por causa de uma foto que o
   * disco recusou apagar o item JÁ saiu do índice. Sem recarregar aí, a estante
   * continuaria mostrando um nome que não existe mais no disco até a próxima
   * releitura — uma segunda mentira, em cima da que este conserto veio tirar.
   *
   * Duas frases de abertura porque são dois acidentes diferentes: "não deu para
   * apagar o token do acervo" é o índice que não foi reescrito (nada mudou), e
   * "não deu para apagar do disco a foto de X" é o nome que saiu com a foto
   * para trás. Dizer a primeira nos dois casos mandaria a pessoa procurar na
   * estante um item que não está mais lá.
   */
  const handleDeleteFromLibrary = async (item: ItemDoAcervoNaTela) => {
    try {
      await apagarDoAcervo(item.id)
    } catch (err) {
      reportFileError(fotoSobrouNoDisco(err) ? `apagar do disco a foto de ${item.nome}` : 'apagar o token do acervo', err)
    } finally {
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  /**
   * ACERVO — pastas. Criar e apagar pasta relêem o disco no fim, como apagar
   * token: o nome final ("Chefes (2)") e os tokens que voltam para "Sem pasta"
   * são decididos na gravação, não aqui.
   *
   * Mover e recolher são ADIANTADOS na tela (`marcarPasta`, `marcarRecolhida`):
   * o token pula de pasta no soltar e o chevron gira no clique. Só a falha
   * relê o disco, para a tela voltar ao que ficou gravado; reler a cada
   * sucesso faria dois movimentos seguidos piscarem, o primeiro voltando do
   * disco antes de o segundo ser gravado.
   */
  const handleCriarPasta = async (nome: string) => {
    try {
      await criarPastaNoAcervo(nome)
    } catch (err) {
      reportFileError('criar a pasta no acervo', err)
    } finally {
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  const handleMoverNoAcervo = async (item: ItemDoAcervoNaTela, pasta: string | null) => {
    useTokenLibraryStore.getState().marcarPasta(item.id, pasta)
    try {
      await moverNoAcervo(item.id, pasta)
    } catch (err) {
      reportFileError(`mover ${item.nome} de pasta`, err)
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  const handleRecolherPasta = async (pasta: PastaDoAcervo, recolhida: boolean) => {
    useTokenLibraryStore.getState().marcarRecolhida(pasta.id, recolhida)
    try {
      await recolherPastaNoAcervo(pasta.id, recolhida)
    } catch (err) {
      reportFileError(recolhida ? `recolher a pasta ${pasta.nome}` : `abrir a pasta ${pasta.nome}`, err)
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  // Subpasta (decisão 4): um nível só; `criarPastaNoAcervo` recusa mãe que já é subpasta.
  const handleCriarSubpasta = async (nome: string, dentroDe: string) => {
    try {
      await criarPastaNoAcervo(nome, dentroDe)
    } catch (err) {
      reportFileError('criar a subpasta no acervo', err)
    } finally {
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  const handleApagarPasta = async (pasta: PastaDoAcervo) => {
    try {
      // As pastas de antes: as fichas de NPC da pasta apagada vão para onde foram os tokens dela.
      const antes = useTokenLibraryStore.getState().pastas
      const destino = await apagarPastaDoAcervo(pasta.id)
      await levarFichasDaPastaApagada(pasta.id, destino, antes)
    } catch (err) {
      reportFileError(`apagar a pasta ${pasta.nome}`, err)
    } finally {
      await useTokenLibraryStore.getState().recarregar()
    }
  }

  return {
    handleSaveTokenToLibrary,
    handlePlaceFromLibrary,
    handleDropFromLibrary,
    handleSoltarItemNoMapa,
    handlePorItemNoCentro,
    handlePorPecasNoMapa,
    handleDeleteFromLibrary,
    handleCriarPasta,
    handleMoverNoAcervo,
    handleRecolherPasta,
    handleCriarSubpasta,
    handleApagarPasta,
  }
}
