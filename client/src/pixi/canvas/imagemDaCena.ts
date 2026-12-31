import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { FAIXAS_EDITOR } from '../../lib/camadas/ordem'
import { fundoSemOSegredo } from '../../lib/fundo/fundoDaImagem'
import { dataUrlToBytes, type AvisoDaExportacao, type ImageExportOptions, imageExportScale, mapForImageExport, type MapImageExporter } from '../../lib/mapImageExport'
import { type FabricanteDeMiniatura, MINIATURA_LARGURA_PX, MINIATURA_SUPERAMOSTRA, planoDaMiniatura, reduzirParaMiniatura } from '../../lib/miniaturaDaCena'
import { mapaDoPiso } from '../../lib/pisos'
import { relevoLigado } from '../../lib/relevo'
import { trensDaImagem } from '../../lib/trensDaImagem'
import { chaoDoMapaComCalor } from '../../regras/calor/derrete'
import { semAsRuasPintadas } from '../../regras/cidade/ruas'
import { useMapStore } from '../../stores/mapStore'
import { guardarOsTrensDeAgora } from '../../stores/trensStore'
import type { MapData } from '../../types/map'
import type { criarAguaDoMapa } from '../aguaDoMapa'
import { aguaProntaParaImagem } from '../aguaParada'
import type { AreiaDoFundoNoMapa } from '../areiaDoFundoNoMapa'
import type { BordasNoEditor } from '../bordas/bordasNoEditor'
import { trensNaImagem } from '../ferrovia/trensNaImagem'
import { trilhosAParte, type TrilhosNoMapa } from '../ferrovia/trilhosNoMapa'
import { cidadeDaImagem as pintarACidade } from '../cidade/cidadeNaImagem'
import type { CidadeNoMapa } from '../cidade/cidadeNoMapa'
import { cavernaDaImagem as pintarACaverna } from '../caverna/cavernaNaImagem'
import type { CavernaNoMapa } from '../caverna/cavernaNoMapa'
import { relevoDaImagem as pintarORelevo } from '../relevo/relevoNaImagem'
import { faixasDoRelevo, type RelevoNoCanvas } from '../relevo/relevoNoMapa'
import type { CachoeirasDaCena } from '../cachoeiraDoMapa'
import type { createNomesDosLugaresRenderer } from '../drawNomesDosLugares'
import type { createRelevoRenderer, EntradaDoRelevo } from '../drawRelevo'
import type { createRoomNamesRenderer } from '../drawRoomNames'
import type { GasNoEditor } from '../gasNoEditor'
import { type createTexturasRenderer, type EntradaDasTexturas, soltarPintura } from '../drawTexturas'
import type { criarCamadaDaVisaoDosJogadores } from '../drawVisaoDosJogadores'
import type { criarMapaDeLuz } from '../mapaDeLuz'
import type { createMontadorEmFatias } from '../montagemEmFatias'
import type { criarNeblinaDoEditor } from '../neblinaNoEditor'
import type { criarParticulasDoMapa } from '../particulasDoMapa'
import { carregarMoveisDoMeioTermo } from '../drawPropSilhouettes'
import type { FundoDaCenaNoPalco } from '../fundoDaCena'
import type { AvisosNoEditor } from './desenho/avisosNoEditor'
import { type criarPilha, FAIXAS_DO_GAS, nosCriadosDasFaixas, nosDeTrabalho } from '../pilhaDeCamadas'
import { paintedTextLayer } from '../shapesRedraw'
import type { PrediosDoEditor } from '../predios/prediosNoEditor'
import type { createTelhadosRenderer } from '../telhadosRenderer'
import type { SombrasNoEditor } from '../sombra/noEditor'
import { ALTURAS_DA_PINTURA } from '../../lib/pinturaDeCima'
import { entradaDaPinturaDeCima } from '../entradasDaPintura'
import type { PinturaDeCima } from '../pinturaDeCima'
import type { criarTerrenoDoChao } from '../terrenoDoChao'
import type { createTokensRenderer } from '../tokensRenderer'
import type { Camera } from '../world'
import { comAsPecasProntas } from './esperaDasPecas'
import { EDITOR_BACKGROUND_COLOR, EMPTY_FLOOR, valorOuNada } from './apoioDoCanvas'
import { FAIXAS_DA_ERUPCAO, FAIXAS_DA_SESSAO, FAIXAS_DOS_TRENS, type NosDasCamadasDaImagem, porCamadasDaImagem } from './camadasDaImagem'
import { type Application, Container, type Graphics, Rectangle, type Sprite, Texture } from 'pixi.js'
import type { RefObject } from 'react'

/**
 * A IMAGEM DE UMA CENA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * "Exportar imagem" (`exportImage`) e a miniatura da lista de Cenas
 * (`gerarMiniatura`), os dois pela mesma `desenharImagemDaCena`. Saiu do
 * `useEffect` gigante sem mudar o comportamento: `criarImagemDaCena` roda no
 * mesmo lugar e entrega as duas funções ao App pelos refs, como antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaImagemDaCena extends NosDasCamadasDaImagem {
  readonly relevo: ReturnType<typeof createRelevoRenderer>
  readonly entradaDoRelevo: (map: MapData) => EntradaDoRelevo
  readonly texturas: ReturnType<typeof createTexturasRenderer>
  readonly entradaDasTexturas: (map: MapData) => EntradaDasTexturas
  readonly terreno: ReturnType<typeof criarTerrenoDoChao>
  readonly pinturaDeCima: PinturaDeCima
  readonly destroyed: boolean
  readonly montagemDaCena: ReturnType<typeof createMontadorEmFatias>
  readonly syncTextResolution: () => void
  camera: Camera
  readonly mapBoundsGraphics: Graphics
  readonly gridAlignOverlayGraphics: Graphics
  readonly telhadosContainer: Container
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly signalsLayer: Container
  readonly laserLayer: Container
  readonly visaoDosJogadores: ReturnType<typeof criarCamadaDaVisaoDosJogadores>
  readonly nuvensContainer: Container
  readonly mapaDeLuz: ReturnType<typeof criarMapaDeLuz>
  readonly neblinaDoEditor: ReturnType<typeof criarNeblinaDoEditor>
  readonly chaoMolhadoContainer: Container
  readonly aguaDoMapa: ReturnType<typeof criarAguaDoMapa>
  readonly areiaDoFundo: AreiaDoFundoNoMapa
  readonly cachoeiraDoMapa: CachoeirasDaCena
  readonly particulasDoMapa: ReturnType<typeof criarParticulasDoMapa>
  readonly avisosNoEditor: AvisosNoEditor
  readonly fundoDaCena: FundoDaCenaNoPalco
  readonly gasNoEditor: Pick<GasNoEditor, 'camadaDoSugado'>
  readonly backgroundSprite: Sprite
  readonly telhadosRenderer: ReturnType<typeof createTelhadosRenderer>
  readonly prediosNoEditor: PrediosDoEditor
  exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly relevoContainer: Container
  readonly world: Container
  readonly roomNamesRenderer: ReturnType<typeof createRoomNamesRenderer>
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly redrawScene: () => void
  readonly positionWorld: () => void
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly app: Application
  readonly onImageExporterChangeRef: RefObject<((exporter: MapImageExporter | null) => void) | undefined>
  readonly roomNamesContainer: Container
  readonly nomesDosLugaresContainer: Container
  readonly textLabelsContainer: Container
  readonly aoMudarFabricanteDeMiniaturaRef: RefObject<((fabricante: FabricanteDeMiniatura | null) => void) | undefined>
  readonly bordasNoEditor: BordasNoEditor
  readonly trilhosNoMapa: Pick<TrilhosNoMapa, 'camada'>
  readonly cidadeNoMapa: Pick<CidadeNoMapa, 'quintal' | 'telhados'>
  readonly cavernaNoMapa: Pick<CavernaNoMapa, 'chao' | 'rocha'>
  readonly relevoNoMapa: Pick<RelevoNoCanvas, 'base' | 'chao' | 'pedra' | 'pontes' | 'pontesPorCima'>
  readonly sombrasNoEditor: SombrasNoEditor
}

export function criarImagemDaCena(ctx: ContextoDaImagemDaCena) {
  /** O arquivo do fundo importado da cena, ou `null` sem imagem de fundo. */
  const arquivoDoFundo = (map: MapData): string | null => (map.background.type === 'image' && map.background.src ? map.background.src : null)

  /**
   * A IMAGEM DE UMA CENA, desenhada pelos MESMOS renderers do editor — chão,
   * grade, paredes, fichas saem como o mestre vê: o "Exportar imagem" (a cena
   * inteira num PNG, `exportImage`) e a miniatura da lista de Cenas (o pedaço
   * com conteúdo, `gerarMiniatura`). Da troca da cena no palco até a volta não
   * há `await`: a tela do mestre nunca pinta a cena da imagem (o `extract`
   * desenha num alvo próprio e de forma síncrona, antes de devolver).
   *
   * Fica de fora o que é ferramenta do editor, não mapa: alças, contorno de
   * seleção, prévia de desenho, guias, sombra fora do mapa, sinais e laser.
   */
  const desenharImagemDaCena = async <T,>(pedido: {
    /** O mapa da imagem, com as opções já aplicadas e um piso só. */
    mapa: MapData
    /** O pedaço do mundo que sai na imagem, em px de mundo. */
    quadro: { x: number; y: number; width: number; height: number }
    /** px da imagem por px de mundo. */
    scale: number
    /** A imagem é dos jogadores (sem "Incluir objetos só do mestre"): o telhado fica, cheio (`paintTelhados`). */
    paraJogadores: boolean
    /**
     * A imagem sai da mesa do mestre: nada nela pode contar segredo, e a imagem de fundo passa pela conta que o tapa
     * (`fundoSemOSegredo`, até segundos em fundo grande). A miniatura não paga por ela: só o mestre a vê, e ela é refeita a cada Salvar.
     */
    tapaOSegredo: boolean
    /** O andar que `mapa` mostra. */
    piso: number
    /** A cena sem corte nenhum: diz o que tapar na imagem de fundo, que é do térreo (`fundoSemOSegredo`). */
    cena: MapData
    /** A chave do terreno pintado à parte: a exportação e a miniatura não dividem a pintura uma da outra. */
    cenaDoTerreno: string
    /** Pinta o fundo da cena na nitidez da imagem, o que leva alguns segundos. A miniatura é pequena e não paga por isso. */
    fundoNitido: boolean
    /** Os trens saem na imagem. Na miniatura não: ela é da cena, e ficaria com o trem onde ele estava ao salvar. */
    comTrens: boolean
    /** O que só esta imagem esconde, além das camadas de trabalho (a miniatura: os nomes, borrão numa caixa de 40 px). */
    esconderTambem: readonly Container[]
    /** Tira a imagem do palco já trocado (`frame` em px da imagem). Roda UMA vez, dentro da troca. */
    extrair: (frame: Rectangle) => T
  }): Promise<T> => {
    const { mapa: mapaDaImagem, quadro, scale, paraJogadores, tapaOSegredo, piso } = pedido
    // RELEVO e TEXTURAS da imagem: os dois renderers são assíncronos (esperam
    // a mão parar), e o que está no palco é o do mestre — com a sala secreta
    // e a pincelada na zona oculta. Os da imagem saem do mapa DELA, gerados
    // à parte ANTES de trocar a cena: da troca ao `extract` não há `await`.
    // `allSettled`: um dos dois que falhe não derruba a exportação (o PNG sai sem
    // ele, como antes), e o que deu certo ainda chega ao `finally` e é destruído.
    const fundo = arquivoDoFundo(mapaDaImagem)
    const fundoDoPalco = fundo !== null && fundo === arquivoDoFundo(useMapStore.getState().map)
    // TERRENO DO CHÃO: o da imagem sai das peças DELA (sem as escondidas e as da zona oculta).
    const chaoDaImagem = { cena: pedido.cenaDoTerreno, mapa: mapaDaImagem, floor: contextoDeCamadas(mapaDaImagem).mestreVe('chao') ? chaoDoMapaComCalor(mapaDaImagem, semAsRuasPintadas(mapaDaImagem.floor)) : EMPTY_FLOOR, importadas: mapaDaImagem.texturasImportadas }
    const [relevoGerado, texturasPintadas, terrenoPintado, terrenoDeBaixoPintado, fundoTapado, trensPintados, deCimaPintada] = await Promise.allSettled([
      relevoLigado(mapaDaImagem) ? ctx.relevo.gerarAParte(ctx.entradaDoRelevo(mapaDaImagem)) : Promise.resolve(null),
      mapaDaImagem.texturas === undefined ? Promise.resolve(null) : ctx.texturas.pintarAParte(ctx.entradaDasTexturas(mapaDaImagem)),
      ctx.terreno.pintarAParte(chaoDaImagem, 'cima'),
      ctx.terreno.pintarAParte(chaoDaImagem, 'fundo'),
      // FUNDO IMPORTADO (23/12/2026): o mapa pronto traz a sala secreta e a porta secreta pintadas nele.
      tapaOSegredo && fundoDoPalco ? fundoSemOSegredo(mapaDoPiso(pedido.cena, 0), fundo) : Promise.resolve(null),
      // TRENS (28/12/2026): do mapa sem corte, e na dos jogadores só o que eles podem ver.
      pedido.comTrens ? trensNaImagem(trensDaImagem(pedido.cena, piso, paraJogadores), pedido.cena.grid, paraJogadores) : Promise.resolve(null),
      // A PINTURA DE CIMA (29/12/2026): a do mapa DELA, como as texturas.
      ctx.pinturaDeCima.pintarAParte(entradaDaPinturaDeCima(mapaDaImagem, piso)),
    ])
    const relevoDaImagem = valorOuNada(relevoGerado, '[exportar] o relevo da imagem falhou')
    const texturasDaImagem = valorOuNada(texturasPintadas, '[exportar] as texturas da imagem falharam')
    const terrenoDaImagem = valorOuNada(terrenoPintado, '[exportar] o terreno do chão da imagem falhou')
    const terrenoDeBaixo = valorOuNada(terrenoDeBaixoPintado, '[exportar] o terreno de baixo da imagem falhou')
    const deCima = valorOuNada(deCimaPintada, '[exportar] a pintura de cima da imagem falhou')
    const deCimaDaImagem = ALTURAS_DA_PINTURA.flatMap((altura) => {
      const pintura = deCima?.[altura] ?? null
      return pintura === null ? [] : [{ pintura, doPalco: ctx.pinturaDeCima.camadas[altura] }]
    })
    const trensParados = valorOuNada(trensPintados, '[exportar] os trens da imagem falharam')
    const telaDoFundo = valorOuNada(fundoTapado, '[exportar] a imagem de fundo sem o segredo falhou')
    const fundoDaImagem = telaDoFundo === null ? null : Texture.from(telaDoFundo, true)
    // BORDAS VIVAS (22/12/2026, itens 6 e 7): as da imagem saem do mapa DELA, sem as da sala secreta.
    const bordasDaImagem = ctx.destroyed ? null : await ctx.bordasNoEditor.pintarAParte(mapaDaImagem)
    // ÁGUA E AREIA (28/12/2026): paradas, do mapa DA IMAGEM, sem a água que mora na sala secreta.
    const aguaDaImagem = ctx.destroyed ? null : await aguaProntaParaImagem(ctx.app.renderer, mapaDaImagem, `${mapaDaImagem.id}|imagem`)
    // CIDADE (P30): na nitidez da imagem, do mapa DELA. A miniatura leva só a cor de cada casa.
    const cidadePintada = ctx.destroyed || piso !== 0 ? null : await pintarACidade(mapaDaImagem, quadro, scale, pedido.fundoNitido)
    // CAVERNA: idem, do andar da imagem e do mapa DELA.
    const cavernaPintada = ctx.destroyed ? null : await pintarACaverna(mapaDaImagem, piso, quadro, scale, pedido.fundoNitido)
    const relevoPintado = ctx.destroyed ? null : await pintarORelevo(mapaDaImagem, piso, quadro, scale, pedido.fundoNitido)
    const daImagem = new Rectangle(0, 0, Math.max(1, Math.round(quadro.width * scale)), Math.max(1, Math.round(quadro.height * scale)))
    // O canto do quadro vai para o canto da imagem.
    const cameraDaImagem: Camera = { x: -quadro.x * scale, y: -quadro.y * scale, scale }
    let soltarFundoNitido = (): void => undefined
    if (pedido.fundoNitido && !ctx.destroyed) {
      try {
        soltarFundoNitido = await ctx.fundoDaCena.prepararImagem(daImagem, { x: cameraDaImagem.x, y: cameraDaImagem.y, escala: scale })
      } catch (erro: unknown) {
        console.warn('[exportar] o fundo da cena na nitidez da imagem falhou; ela sai com o da tela', erro)
      }
    }
    // O mapa fechou durante a espera: o palco já não existe para trocar.
    if (ctx.destroyed) {
      soltarFundoNitido()
      aguaDaImagem?.destruir()
      trensParados?.destruir()
      cidadePintada?.destruir()
      cavernaPintada?.destruir()
      relevoPintado?.destruir()
      bordasDaImagem?.destroy({ children: true })
      fundoDaImagem?.destroy(true)
      for (const pintura of [texturasDaImagem, terrenoDaImagem, terrenoDeBaixo, ...deCimaDaImagem.map((d) => d.pintura)]) {
        if (pintura === null) continue
        soltarPintura(pintura)
        pintura.destroy()
      }
      if (relevoDaImagem !== null) {
        const textura = relevoDaImagem.texture
        relevoDaImagem.destroy()
        textura.destroy(true)
      }
      throw new Error('o mapa fechou antes de a imagem ficar pronta')
    }
    // A espera acima deixa a montagem da cena andar: ela termina aqui, perto da troca.
    if (paintedTextLayer(ctx.montagemDaCena.concluir())) ctx.syncTextResolution()
    // OUTRA CENA (a miniatura de uma cena de fundo), conferida aqui, já perto da troca: a montagem em fatias
    // (`montagemDaCena`) começaria a dela e, na volta, de novo a do mestre — as duas terminam na hora, sem
    // quadro pela metade. E o fundo importado do palco é o da aberta: só fica na imagem se for o mesmo arquivo.
    const aberta = useMapStore.getState().map
    const outraCena = mapaDaImagem.id !== aberta.id
    // As camadas que desenham a store saem do mapa da imagem: na dos jogadores, pelo segredo; na de outra cena, porque são da aberta.
    const trocaAsDaStore = tapaOSegredo || outraCena
    // Na dos jogadores, a que não deu para tapar também não sai: mostrá-la contaria o segredo.
    const escondeOFundo = (outraCena && fundo !== arquivoDoFundo(aberta)) || (tapaOSegredo && (!fundoDoPalco || fundoTapado.status === 'rejected'))
    const editorCamera = ctx.camera
    // Camadas de trabalho do editor: o fundo (sombra fora do mapa), a
    // prévia do alinhamento e tudo o que a montagem põe depois dos pinos.
    const overlays = [
      ctx.mapBoundsGraphics,
      ctx.gridAlignOverlayGraphics,
      // A linha da borda é ajuda do mestre: nem o papel nem a miniatura saem com ela.
      ctx.baseDaFaixa('linhaDaBorda'),
      // Pelo nome da faixa, não pela altura no `world`: a lista de camadas pode descer Anotações.
      ...nosDeTrabalho(FAIXAS_EDITOR, ctx.baseDaFaixa).filter((no) => !(paraJogadores && no === ctx.telhadosContainer)),
      // E o telhado de camada escolhida (fatia 3b), que mora num nó criado da mesma faixa.
      ...nosCriadosDasFaixas(ctx.pilha, ['telhadosContainer']),
      // O prédio por fora vai com o telhado: some na imagem do mestre e sai fechado e cheio na dos jogadores.
      ...(paraJogadores ? [] : [ctx.prediosNoEditor.camada]),
      ctx.signalsLayer,
      ctx.laserLayer,
      // VISÃO DOS JOGADORES: é a sessão de agora, não o mapa.
      ctx.visaoDosJogadores.camada,
      // O relevo e as texturas do palco são os do mestre: na imagem entram os gerados à parte.
      ctx.texturas.camada,
      ctx.terreno.camada,
      ctx.terreno.fundo,
      ...ALTURAS_DA_PINTURA.map((altura) => ctx.pinturaDeCima.camadas[altura]),
      ctx.relevo.camada,
      // A parede Desenhada do palco também é a do mestre: a imagem leva a do relevo gerado à parte (no Atual).
      ctx.relevo.penhasco,
      // NUVENS fora da imagem: o mapa exportado é o chão, não um instante do céu
      // (a sombra de uma nuvem viraria uma mancha parada no papel).
      ctx.nuvensContainer,
      // As bordas vivas do palco são as do mestre, como as texturas.
      ctx.bordasNoEditor.camada,
      // Os trilhos do palco também: levam o túnel tracejado e as linhas secretas.
      ctx.trilhosNoMapa.camada,
      // A cidade do palco: na imagem entra a pintada à parte.
      ctx.cidadeNoMapa.quintal,
      ctx.cidadeNoMapa.telhados,
      ctx.cavernaNoMapa.chao,
      ctx.cavernaNoMapa.rocha,
      ...faixasDoRelevo(ctx.relevoNoMapa),
      ...FAIXAS_DOS_TRENS.map(ctx.baseDaFaixa),
      ...FAIXAS_DA_ERUPCAO.map(ctx.baseDaFaixa),
      // A tinta do período também: é a hora da sessão, não o mapa (e está posta para a câmera do editor). E o sol da janela.
      ...ctx.mapaDeLuz.nos,
      ctx.baseDaFaixa('claroDasJanelas'),
      // A NEBLINA também: é clima andando, como as nuvens.
      ctx.neblinaDoEditor.renderer.camada,
      // E o CHÃO MOLHADO e a neve juntada: é a chuva de agora, não o chão.
      ctx.chaoMolhadoContainer,
      // A ÁGUA do palco é a do mestre, com a da sala secreta: na imagem entra a parada, gerada à parte.
      ctx.aguaDoMapa.camada,
      ctx.areiaDoFundo.agua.camada,
      ctx.aguaDoMapa.camadaSobreAsPontes,
      ctx.cachoeiraDoMapa.camada,
      ctx.cachoeiraDoMapa.camadaDoRelevo,
      // E as PARTÍCULAS: fumaça e brasa são um instante, e moram no palco, na câmera do editor.
      ctx.particulasDoMapa.camada,
      // E o AVISO DE QUE DÁ PARA USAR: é da sessão, e contaria na imagem quais objetos têm evento.
      ctx.avisosNoEditor.camada,
      // O FUNDO DA CENA entra na imagem da cena aberta, como o mestre o vê; o do palco não serve a outra cena.
      ...(outraCena ? [ctx.fundoDaCena.camada] : []),
      // E o GÁS SUGADO pelo ralo (o fraco da ferramenta Gás aberta): é ajuda do editor, não o mapa.
      ctx.gasNoEditor.camadaDoSugado,
      // E a CHUVA, a NEVE e o resto do Ambiente, pelo mesmo motivo; e o pincel do Ambiente que mora na sala
      // secreta, na zona oculta ou na casa de teto fechado sairia desenhado na imagem dos jogadores (FX-NEVOA2-062).
      ctx.neblinaDoEditor.ambiente,
      // E a ATMOSFERA: a tempestade é do instante, não do mapa.
      ctx.neblinaDoEditor.atmosfera.ceu,
      ctx.neblinaDoEditor.atmosfera.ar,
      ctx.neblinaDoEditor.atmosfera.nevoaBaixa,
      // A gente, as pegadas e as áreas presas são da sessão, também as de dentro da sala secreta.
      ...(trocaAsDaStore ? FAIXAS_DA_SESSAO.map(ctx.baseDaFaixa) : []),
      ...pedido.esconderTambem,
    ]
    const wasVisible = overlays.map((overlay) => overlay.visible)
    const fundoVisivel = ctx.backgroundSprite.visible
    const texturaDoFundo = ctx.backgroundSprite.texture
    // O TELHADO sai seco, como o chão: a neve do pincel que mora dentro da casa cobria o telhado dela na imagem.
    const climaDosTelhados = ctx.telhadosRenderer.clima()
    // O GÁS e as COPAS que a pilha pinta (os nós com camada, como em `aplicarAlfa`): o editor vê o gás ralo
    // (`ALFA_DO_GAS_NO_EDITOR`) e, com "Copas transparentes", as árvores também (22/12/2026, item 20).
    // O alfa de agora volta no `finally`: a pilha só o reescreve quando a entrada dela muda.
    const nosRalos = [...FAIXAS_DO_GAS, 'copasDoMapa'].flatMap((faixa) => ctx.pilha.nosDaFaixa(faixa)).filter((n) => n.camadas.length > 0)
    const alfasDosRalos = nosRalos.map(({ no }) => no.alpha)
    let tirarCamadasDaImagem = (): void => undefined
    let trilhosDaImagem: Container | null = null
    try {
      ctx.exportScene = {
        map: mapaDaImagem,
        viewport: { left: quadro.x, top: quadro.y, right: quadro.x + quadro.width, bottom: quadro.y + quadro.height },
        paraJogadores,
      }
      // No lugar das camadas do mestre, na mesma altura: a textura por baixo da luz do relevo.
      if (texturasDaImagem !== null) ctx.texturas.camada.parent?.addChildAt(texturasDaImagem, ctx.texturas.camada.parent.getChildIndex(ctx.texturas.camada) + 1)
      // As ruas da cidade entram antes para acabar por cima do terreno.
      if (cidadePintada !== null && contextoDeCamadas(mapaDaImagem).mestreVe('chao')) ctx.terreno.camada.parent?.addChildAt(cidadePintada.ruas, ctx.terreno.camada.parent.getChildIndex(ctx.terreno.camada) + 1)
      if (terrenoDaImagem !== null) ctx.terreno.camada.parent?.addChildAt(terrenoDaImagem, ctx.terreno.camada.parent.getChildIndex(ctx.terreno.camada) + 1)
      // As dunas em volta da cidade, por cima da areia lisa.
      if (cidadePintada !== null && contextoDeCamadas(mapaDaImagem).mestreVe('chao')) ctx.terreno.fundo.parent?.addChildAt(cidadePintada.terreno, ctx.terreno.fundo.parent.getChildIndex(ctx.terreno.fundo) + 1)
      if (terrenoDeBaixo !== null) ctx.terreno.fundo.parent?.addChildAt(terrenoDeBaixo, ctx.terreno.fundo.parent.getChildIndex(ctx.terreno.fundo) + 1)
      for (const { pintura, doPalco } of deCimaDaImagem) doPalco.parent?.addChildAt(pintura, doPalco.parent.getChildIndex(doPalco) + 1)
      if (relevoDaImagem !== null) ctx.relevoContainer.addChild(relevoDaImagem)
      if (aguaDaImagem !== null) {
        const noLugarDe: [Container, Container][] = [
          [ctx.areiaDoFundo.agua.camada, aguaDaImagem.fundo],
          [ctx.aguaDoMapa.camada, aguaDaImagem.agua],
          [ctx.aguaDoMapa.camadaSobreAsPontes, aguaDaImagem.sobreAsPontes],
          [ctx.cachoeiraDoMapa.camadaDoRelevo, aguaDaImagem.quedas],
        ]
        for (const [doPalco, parada] of noLugarDe) doPalco.parent?.addChildAt(parada, doPalco.parent.getChildIndex(doPalco) + 1)
      }
      const bordasDoPalco = ctx.bordasNoEditor.camada
      if (bordasDaImagem !== null) bordasDoPalco.parent?.addChildAt(bordasDaImagem, bordasDoPalco.parent.getChildIndex(bordasDoPalco) + 1)
      const trilhosDoPalco = ctx.trilhosNoMapa.camada
      if (trilhosDoPalco.renderable || paraJogadores) trilhosDaImagem = trilhosAParte(mapaDoPiso(mapaDaImagem, piso))
      if (trilhosDaImagem !== null) trilhosDoPalco.parent?.addChildAt(trilhosDaImagem, trilhosDoPalco.parent.getChildIndex(trilhosDoPalco) + 1)
      if (cidadePintada !== null) {
        for (const [doPalco, pintada] of [[ctx.cidadeNoMapa.quintal, cidadePintada.quintal], [ctx.cidadeNoMapa.telhados, cidadePintada.telhados]]) {
          if (doPalco.renderable || paraJogadores) doPalco.parent?.addChildAt(pintada, doPalco.parent.getChildIndex(doPalco) + 1)
        }
      }
      if (cavernaPintada !== null) {
        for (const [doPalco, pintada] of [[ctx.cavernaNoMapa.chao, cavernaPintada.chao], [ctx.cavernaNoMapa.rocha, cavernaPintada.rocha]]) {
          if (doPalco.renderable || paraJogadores) doPalco.parent?.addChildAt(pintada, doPalco.parent.getChildIndex(doPalco) + 1)
        }
      }
      if (relevoPintado !== null) {
        const { base, chao, pedra, pontes } = ctx.relevoNoMapa
        for (const [doPalco, pintada] of [[base, relevoPintado.base], [chao, relevoPintado.chao], [pedra, relevoPintado.pedra], [pontes, relevoPintado.pontes]]) {
          if (doPalco.renderable || paraJogadores) doPalco.parent?.addChildAt(pintada, doPalco.parent.getChildIndex(doPalco) + 1)
        }
      }
      const trensDoPalco = ctx.baseDaFaixa('trensDoMapa')
      if (trensParados !== null) trensDoPalco.parent?.addChildAt(trensParados.camada, trensDoPalco.parent.getChildIndex(trensDoPalco) + 1)
      ctx.camera = cameraDaImagem
      ctx.world.position.set(ctx.camera.x, ctx.camera.y)
      ctx.world.scale.set(scale)
      ctx.roomNamesRenderer.setCameraScale(scale)
      ctx.tokensRenderer.setCameraScale(scale)
      // A pílula sai no tamanho do PNG e já assentada, mesmo no meio da cascata.
      ctx.nomesDosLugares.setCameraScale(scale)
      ctx.nomesDosLugares.concluirAparicao()
      for (const overlay of overlays) overlay.visible = false
      // A poça, a plataforma, o gás, o abismo e o barranco desenham a store: aqui, os do mapa da imagem.
      if (trocaAsDaStore) tirarCamadasDaImagem = porCamadasDaImagem(ctx, ctx.app.renderer, mapaDaImagem, piso)
      if (escondeOFundo) ctx.backgroundSprite.visible = false
      if (fundoDaImagem !== null) ctx.backgroundSprite.texture = fundoDaImagem
      ctx.telhadosRenderer.setClima(null)
      ctx.telhadosRenderer.naImagem(true)
      ctx.redrawScene()
      // Outra cena densa: as camadas que a montagem adiou saem agora, antes do `extract`.
      if (outraCena && paintedTextLayer(ctx.montagemDaCena.concluir())) ctx.syncTextResolution()
      // Telhado cheio na imagem dos jogadores: a pilha (`atualizarPilha`, em `redrawTokens`) pode repor o alfa do
      // "Transparente" do editor depois de `paintTelhados`; aqui vale a opacidade da camada, como na tela deles.
      // O gás e as copas também: cheios na imagem dos jogadores, na opacidade da camada deles, como na tela deles (sem o ralo do editor).
      if (paraJogadores) {
        const camadas = contextoDeCamadas(mapaDaImagem)
        ctx.telhadosContainer.alpha = camadas.alfa('telhados')
        for (const { no, camadas: doNo } of nosRalos) no.alpha = camadas.alfa(doNo[0])
      }
      // A escala do mundo mudou para a do PNG: o texto é rasterizado nela
      // (sem isto o nome sairia na resolução do zoom do editor, esticado).
      ctx.syncTextResolution()
      // As sombras da imagem saem na hora, do mapa dela: a do palco é desenhada pelo relógio, e aqui não há relógio.
      ctx.sombrasNoEditor.desenharJa(mapaDaImagem, quadro, scale)
      return ctx.fundoDaCena.comTamanho(daImagem, () => pedido.extrair(daImagem))
    } finally {
      ctx.exportScene = null
      soltarFundoNitido()
      tirarCamadasDaImagem()
      ctx.backgroundSprite.texture = texturaDoFundo
      fundoDaImagem?.destroy(true)
      bordasDaImagem?.destroy({ children: true })
      trilhosDaImagem?.destroy({ children: true })
      cidadePintada?.destruir()
      cavernaPintada?.destruir()
      relevoPintado?.destruir()
      aguaDaImagem?.destruir()
      trensParados?.destruir()
      ctx.sombrasNoEditor.desenharJa(null)
      for (const pintura of [texturasDaImagem, terrenoDaImagem, terrenoDeBaixo]) {
        if (pintura === null) continue
        soltarPintura(pintura)
        pintura.destroy()
      }
      for (const { pintura } of deCimaDaImagem) {
        soltarPintura(pintura)
        pintura.destroy()
      }
      if (relevoDaImagem !== null) {
        const textura = relevoDaImagem.texture
        relevoDaImagem.destroy()
        textura.destroy(true)
      }
      ctx.camera = editorCamera
      ctx.positionWorld()
      ctx.world.scale.set(ctx.camera.scale)
      ctx.roomNamesRenderer.setCameraScale(ctx.camera.scale)
      ctx.tokensRenderer.setCameraScale(ctx.camera.scale)
      ctx.nomesDosLugares.setCameraScale(ctx.camera.scale)
      overlays.forEach((overlay, i) => {
        overlay.visible = wasVisible[i]
      })
      // Antes do `redrawScene`: se a entrada da pilha mudou na volta, ela tem a última palavra.
      nosRalos.forEach(({ no }, i) => {
        no.alpha = alfasDosRalos[i]
      })
      ctx.backgroundSprite.visible = fundoVisivel
      ctx.telhadosRenderer.setClima(climaDosTelhados)
      ctx.telhadosRenderer.naImagem(false)
      ctx.redrawScene()
      // A cena do mestre volta inteira no mesmo quadro (a montagem em fatias recomeçaria por ela).
      if (outraCena) ctx.montagemDaCena.concluir()
      // E de volta à resolução do zoom do editor.
      ctx.syncTextResolution()
    }
  }

  /** A cena da imagem no palco, no tamanho dela, só enquanto `noMeio` roda: ninguém a vê, e cada peça pede o desenho desse tamanho. */
  const ensaiarImagem = (mapa: MapData, scale: number, paraJogadores: boolean, noMeio: () => void): void => {
    const doEditor = ctx.camera
    try {
      ctx.exportScene = { map: mapa, viewport: { left: 0, top: 0, right: mapa.width * mapa.grid, bottom: mapa.height * mapa.grid }, paraJogadores }
      ctx.camera = { x: 0, y: 0, scale }
      ctx.tokensRenderer.setCameraScale(scale)
      ctx.redrawScene()
      noMeio()
    } finally {
      ctx.exportScene = null
      ctx.camera = doEditor
      ctx.tokensRenderer.setCameraScale(doEditor.scale)
      ctx.redrawScene()
    }
  }

  /**
   * "Exportar imagem": a cena inteira (`width*grid` × `height*grid`) num PNG,
   * o piso em edição como o mestre o vê (ver `desenharImagemDaCena`).
   */
  const exportImage = async (options: ImageExportOptions, aviso?: AvisoDaExportacao): Promise<Uint8Array> => {
    // Exportar logo depois de trocar de andar: a cena precisa estar inteira nesta chamada.
    if (paintedTextLayer(ctx.montagemDaCena.concluir())) ctx.syncTextResolution()
    // O trem que anda está à frente do que o mapa guarda, com quem vai nele.
    guardarOsTrensDeAgora()
    // O piso em edição, como o mestre o vê: os pisos empilhados sairiam um por cima do outro.
    const { map, pisoAtivo } = useMapStore.getState()
    const source = ctx.doPisoEmEdicao(map)
    const width = source.width * source.grid
    const height = source.height * source.grid
    const mapa = mapForImageExport(source, options, pisoAtivo)
    const scale = imageExportScale(width, height)
    const desenhar = async (): Promise<string> => await desenharImagemDaCena({
      mapa,
      piso: pisoAtivo,
      cena: map,
      quadro: { x: 0, y: 0, width, height },
      scale,
      // Sem "Incluir objetos só do mestre", a imagem é dos jogadores: o telhado fica, cheio (`paintTelhados`).
      paraJogadores: !options.masterOnly,
      tapaOSegredo: !options.masterOnly,
      cenaDoTerreno: `${source.id}|imagem`,
      fundoNitido: true,
      comTrens: true,
      esconderTambem: [],
      extrair: (frame) => ctx.app.renderer.extract.base64({ target: ctx.app.stage, frame, resolution: 1, clearColor: EDITOR_BACKGROUND_COLOR, format: 'png' }),
    })
    if (!mapa.props.some((p) => p.mobilia !== undefined)) return dataUrlToBytes(await desenhar())
    const fonte = {
      carregar: async () => (await carregarMoveisDoMeioTermo()).rasterDosMoveis(),
      ensaiar: (noMeio: () => void) => ensaiarImagem(mapa, scale, !options.masterOnly, noMeio),
      fechou: () => ctx.destroyed,
    }
    return dataUrlToBytes(await comAsPecasProntas(fonte, aviso, desenhar))
  }
  ctx.onImageExporterChangeRef.current?.(exportImage)

  /**
   * MINIATURA DA LISTA DE CENAS (25/11/2026): o pedaço de `cena` que tem
   * conteúdo (`planoDaMiniatura`: o térreo ou o primeiro piso com algo, como
   * os jogadores o veem e sem fichas), sem os nomes, pintado no dobro e
   * reduzido a 256 × 192 em WebP. `null` = cena sem nada desenhado.
   */
  const gerarMiniatura: FabricanteDeMiniatura = async (cena) => {
    if (ctx.destroyed) throw new Error('o mapa fechou antes da miniatura')
    // A cena aberta no meio de uma montagem em fatias: termina antes, como no Exportar imagem.
    if (paintedTextLayer(ctx.montagemDaCena.concluir())) ctx.syncTextResolution()
    const plano = planoDaMiniatura(cena)
    if (plano === null) return null
    const fonte = await desenharImagemDaCena({
      mapa: plano.mapa,
      piso: plano.piso,
      cena,
      quadro: plano.quadro,
      scale: (MINIATURA_LARGURA_PX * MINIATURA_SUPERAMOSTRA) / plano.quadro.width,
      paraJogadores: true,
      tapaOSegredo: false,
      cenaDoTerreno: `${plano.mapa.id}|miniatura`,
      fundoNitido: false,
      comTrens: false,
      esconderTambem: [ctx.roomNamesContainer, ctx.nomesDosLugaresContainer, ctx.textLabelsContainer],
      extrair: (frame) => ctx.app.renderer.extract.canvas({ target: ctx.app.stage, frame, resolution: 1, clearColor: EDITOR_BACKGROUND_COLOR }),
    })
    return reduzirParaMiniatura(fonte)
  }
  ctx.aoMudarFabricanteDeMiniaturaRef.current?.(gerarMiniatura)
  return { exportImage }
}
