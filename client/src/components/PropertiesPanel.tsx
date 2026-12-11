import type { DrawingTool } from '../types/tools'
import { DrawingStyleControls } from './DrawingStyleControls'
import { PathStyleControls } from './PathStyleControls'
import { TerrenoControls } from './TerrenoControls'
import { DarMaterialAoCaminho } from './DarMaterialAoCaminho'
import { CollapsibleSection } from './CollapsibleSection'
import { SeletorDeCamada } from './SeletorDeCamada'
import { SelectionControls } from './SelectionControls'
import {
  CabecaDaSelecao,
  EXCLUIR_PINO,
  EXCLUIR_ZONA,
  deleteLabelFor,
  TIRAR_PORTA,
  acaoDoNivelDaAgua,
  doorActions,
  endireitarAction,
  floorActions,
  pinIdentity,
  selectionIdentity,
  useAcaoAbrirCorredor,
  useOndeDaPorta,
  useOndeDoPino,
  virarPortaAction,
  zonaIdentity,
} from './livro/CabecaDaSelecao'
import { SeloDeAlinhamento } from './livro/SeloDeAlinhamento'
import { FichaDaParede } from './livro/FichaDaParede'
import { gradeDaParede } from './gradeDaParede'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { FichaDaPorta } from './livro/FichaDaPorta'
import { FichaDoObjeto } from './livro/FichaDoObjeto'
import { FichaDoCarimbo, nomeDoTipoDeCarimbo, useCarimboSelecionado } from './livro/FichaDoCarimbo'
import { FichaDoDesenho } from './livro/FichaDoDesenho'
import { FichaDoTexto } from './livro/FichaDoTexto'
import { FichaDaPecaDeChao } from './livro/FichaDaPecaDeChao'
import { FichaDaRegiao } from './livro/FichaDaRegiao'
import { FichaDaEscada } from './livro/FichaDaEscada'
import { FichaDoPino } from './livro/FichaDoPino'
import { Essencial } from './grimorio/Cartoes'
import { NadaSelecionado } from './NadaSelecionado'
import { FichaDaFerramenta } from './livro/FichaDaFerramenta'
import type { ToolVariantBindings } from './ToolVariantMenu'
import { BOTAO_NOVO_TOKEN_ID, NovoTokenForm } from './NovoTokenForm'
import { selectEndireitarMudaria, useMapStore } from '../stores/mapStore'
import { portaComFechadura } from '../lib/fechaduras/fechadura'
import { DoorKindControls } from './DoorKindControls'
import { DoorModeControls } from './DoorModeControls'
import {
  RegionJoinField,
  RegionLinkWallsButton,
  RegionSmoothButton,
  RegionStrokeWidthFields,
  RegionStyleControls,
} from './RegionStyleControls'
import { AdvancedField, AdvancedSection } from './AdvancedSection'
import { PolygonSidesControls } from './PolygonSidesControls'
import { LightControls } from './LightControls'
import { PresetDeLuzControls } from './PresetDeLuzControls'
import { FichaDoToken } from './livro/FichaDoToken'
import { WallLineStyleField, WallStyleControls } from './WallStyleControls'
import { LEVAR_AO_PISO_HINT, PisoControls } from './PisoControls'
import { TransicaoSection } from '../transicoes/TransicaoSection'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { RoomControls } from './RoomControls'
import { ItemTransformControls, type ItemTransformControlsProps } from './ItemTransformControls'
import { ToolPropertiesSection } from './ToolPropertiesSection'
import { LineCapControls } from './LineCapControls'
import { AvisoParedePresa, ParedesAoRedorControls } from './ParedesAoRedorControls'
import { LineShapeControls } from './LineShapeControls'
import { FillControls } from './FillControls'
import { RegionSplitControls } from './RegionSplitControls'
import { RegionAguaControls } from './RegionAguaControls'
import { FEATURES } from '../lib/features'
import { AreaSelectionControls } from './AreaSelectionControls'
import { AlignDistributeControls } from './AlignDistributeControls'
import { FloorLayersList, type FloorLayersListProps } from './FloorLayersList'
import { PlayerSecretControls } from './PlayerSecretControls'
import { AreaTriggerControls } from './AreaTriggerControls'
import { ConcealZoneControls } from './ConcealZoneControls'
import { ConcealBrushControls } from './ConcealBrushControls'
import { PenhascoControls } from './PenhascoControls'
import { BarrancoControls } from './BarrancoControls'
import { AbismoControls } from './AbismoControls'
import { TexturasControls } from './TexturasControls'
import { AmbienteControls } from './AmbienteControls'
import { AguaControls } from './AguaControls'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { CarimbosControls } from './CarimbosControls'
import { PinControls } from './PinControls'
import { TokenLibraryPanel } from './TokenLibraryPanel'
import { AcervoDeItensPanel } from './AcervoDeItensPanel'
import { isAxisAlignedRect, roomDimensions } from '../lib/roomOps'
import { roomRotationOf } from '../lib/roomRotation'
import { roomLabelStyleOf } from '../lib/roomLabelStyle'
import { pinKindShowsIcon } from '../lib/pins'
import { DEFAULT_TEXT_FONT_FAMILY } from '../lib/drawingFactory'
import { panelHeadingTool } from '../lib/toolProperties'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { FolhaDoLivro } from './livro/FolhaDoLivro'
import { PaginaAcervo } from './livro/PaginaAcervo'
import { PaginaAventura } from './livro/PaginaAventura'
import { PaginaCena } from './livro/PaginaCena'
import './PropertiesPanel.css'
import type { PropertiesPanelProps } from './painelDePropriedades/tipos'
export type { PisosWiring } from './painelDePropriedades/tipos'

/**
 * Ferramenta armada e nada selecionado: as seções da ferramenta dentro da
 * ficha dela (fatia 7), com "Camadas do chão" no fim do cartão do Chão — é nela
 * que se vê onde a primeira pincelada cai. Sem ferramenta a nomear (Selecionar
 * na mão, ou algo selecionado): as seções soltas, como sempre.
 */
function MolduraDaFicha({
  ferramenta,
  variantes,
  camadasDoChao,
  children,
}: {
  ferramenta: DrawingTool | null
  variantes?: ToolVariantBindings
  camadasDoChao?: FloorLayersListProps
  children: ReactNode
}) {
  if (ferramenta === null) return <>{children}</>
  return (
    <FichaDaFerramenta ferramenta={ferramenta} variantes={variantes}>
      {children}
      {camadasDoChao !== undefined && (
        <div className="lb-ficha-ferramenta__camadas">
          <h3 className="gr-campo__rot">Camadas do chão</h3>
          <FloorLayersList {...camadasDoChao} />
        </div>
      )}
    </FichaDaFerramenta>
  )
}

/**
 * O recheio do livro do mestre (components/livro/LivroDoMestre.tsx): a página
 * Ficha (o que está na mão ou selecionado) e as páginas Cena, Aventura e
 * Acervo, cada uma numa `FolhaDoLivro`. Só compõe — cada seção é responsável
 * pelos próprios controles.
 */
export function PropertiesPanel({
  scenes,
  worldState,
  estadoDaPorta,
  estadoDoPino,
  estadoDaZona,
  estadoDaLuz,
  perigoDaSala,
  regionSplit,
  regionAgua,
  rotinaDaFicha,
  objects: objetosDaCena,
  nesteMapa,
  variantes,
  mapName,
  mapWidth,
  mapHeight,
  mapGrid,
  mapaVivo,
  ambiente,
  activeTool,
  groups,
  lineCap,
  luzSolta,
  paredesAoRedor,
  paredePresa,
  lineShape,
  fill,
  areaSelection,
  alignDistribute,
  drawingStyle,
  pathStyle,
  grid,
  layers,
  selection,
  selectedWall,
  wallDoor,
  doorKind,
  doorMode,
  wallStyle,
  selectedProp,
  propTransform,
  propPlayer,
  propMobilia,
  itemNoChao,
  selectedToken,
  tokenName,
  tokenImage,
  tokenColor,
  tokenSize,
  tokenNpc,
  tokenSceneCarry,
  tokenLights,
  tokenCondition,
  tokenWatch,
  tokenPatrol,
  tokenCarry,
  tokenSeenBy,
  tokenVehicle,
  tokenTransform,
  tokenPlayerCharacter,
  tokenPersonagem,
  selectedTextLabel,
  textLabel,
  regionTransform,
  selectedRegion,
  regionStyle,
  room,
  selectedLight,
  lightControls,
  selectedStair,
  stairControls,
  pisos,
  polygonSides,
  selectedFloorPiece,
  floorPieceControls,
  floorStyle,
  floorLayers,
  playerSecret,
  areaTrigger,
  concealZone,
  concealBrush,
  pin,
  pinIcon,
  pinSelected,
  tokenLibrary,
  acervoDeItens,
  territorio,
}: PropertiesPanelProps) {
  // "Que ferramenta está na minha mão?" (fatia 7 do design consolidado): com
  // uma ferramenta armada e nada selecionado, a página Ficha é a FICHA DA
  // FERRAMENTA — a cabeça com o nome dela (o mesmo `TOOL_LABELS` do botão da
  // barra, letra por letra), a dica e a tecla, e os controles num cartão. Com
  // Selecionar na mão, o convite "Nada selecionado". `panelHeadingTool` decide
  // QUEM a cabeça nomeia (ninguém, com algo selecionado). Zona oculta aberta
  // conta como seleção: `ConcealZoneControls` já é o título "Zona oculta".
  // Pino e zona oculta não entram no resumo `selection.selection`, mas estão
  // selecionados: a página não pode dizer "Nada selecionado" em cima do cartão deles.
  const algoSelecionado = selection.selection !== null || concealZone !== null || pinSelected
  // PINO SELECIONADO (fatia 12): a cabeça com o tipo, o nome e o Excluir, e a ficha própria.
  const pinoAberto = pinSelected && pin.pinId !== undefined && pin.description !== null ? { pinId: pin.pinId, description: pin.description } : null
  const ferramentaDaFicha = panelHeadingTool(activeTool, algoSelecionado)
  // Campos da região que moram no Avançado (fatia 3), em consts para o TS estreitar dentro do render prop.
  const { strokeJoin, onStrokeJoinChange, onSmoothRegion, strokeWidth, onStrokeWidthChange, onLinkWalls } = regionStyle
  // A faixa da seleção remonta quando o item muda (o menu aberto não passa de um item para o outro).
  // CARIMBO (Fase 2): lido da store aqui, sem passar por App.tsx.
  const carimboSelecionado = useCarimboSelecionado()
  const carimbosImportados = useMapStore((state) => state.map.carimbosImportados)
  const nomeDoCarimboSelecionado = carimboSelecionado === null ? null : nomeDoTipoDeCarimbo(carimboSelecionado.tipo, carimbosImportados)
  const selectedItem = selectedRegion ?? selectedToken ?? selectedWall ?? selectedProp ?? selectedLight ?? selectedStair ?? selectedTextLabel ?? selectedFloorPiece ?? carimboSelecionado
  const selectionKey = selection.selection === null ? '' : `${selection.selection.kind}:${selection.selection.count}:${selectedItem?.id ?? ''}`
  // "Oculto para jogadores" da região selecionada: vai para o bloco do Travado.
  const regionSecret = selectedRegion !== null && groups.has('playerVisibility') ? playerSecret : null
  // A seção "Parede" muda de lugar conforme o item (ordem por tarefa): montada uma vez só.
  const doorSelected = selectedWall !== null && selectedWall.door !== null
  // A porta selecionada (fatia 11): a ficha própria, a medalha e o "Mais ações" leem dela.
  const portaSelecionada = selectedWall === null ? null : selectedWall.door
  // "MAIS AÇÕES" DA CABEÇA (fatia 8): as ações raras da seleção, por assunto.
  // Endireitar só entra quando o clique mudaria alguma coisa (Linha, Parede
  // solta ou Caminho tortos), como o botão que ele substitui; "Levar ao piso"
  // vale para qualquer seleção, com a ligação de pisos montada.
  const endireitarMudaria = useMapStore(selectEndireitarMudaria)
  const endireitarSelecionados = useMapStore((state) => state.endireitarSelecionados)
  // GRADE DE PRISÃO da parede selecionada (MT10): só na janela sem porta, com a obra do Meio-Termo ligada.
  const definirGrade = useMapStore((state) => state.definirGrade)
  // "Abrir para o corredor" da Sala selecionada (fatia 15: saiu do corpo da
  // ficha para o "Mais ações"); a conta e o motivo vêm da store.
  const salaSelecionada = selectedRegion?.room === undefined ? null : selectedRegion
  const acaoDoCorredor = useAcaoAbrirCorredor(salaSelecionada === null ? null : salaSelecionada.id)
  const ondeDaPorta = useOndeDaPorta(doorSelected ? selectedWall.id : null)
  // A sala do pino aberto, depois do tipo na cabeça ("Ponto de interesse · Cais do Porto").
  const ondeDoPino = useOndeDoPino(pinoAberto === null ? null : pinoAberto.pinId)
  // ÁGUA ALTA E BAIXA (08/12/2026): a água selecionada sozinha troca de nível num clique, na cabeça.
  const aguaSelecionada = useMapStore((state) => {
    const unica = state.selection.length === 1 ? state.selection[0] : undefined
    return unica === undefined || unica.kind !== 'agua' ? null : ((state.map.aguas ?? []).find((a) => a.id === unica.id) ?? null)
  })
  const mudarAgua = useMapStore((state) => state.mudarAgua)
  const acaoDoNivel = aguaSelecionada === null ? undefined : acaoDoNivelDaAgua(aguaSelecionada, mudarAgua)
  // A água escolhida pela ferramenta Água (09/12/2026) ganha a mesma cabeça, com o Subir/Baixar: o clique da
  // ferramenta escolhe a água sem passar pela seleção do mapa (que pega o piso antes).
  const idDaAguaNaFerramenta = useFerramentaDaAgua((s) => s.escolhida)
  const escolherAguaNaFerramenta = useFerramentaDaAgua((s) => s.escolher)
  const apagarAgua = useMapStore((state) => state.apagarAgua)
  const aguaDaFerramenta = useMapStore((state) =>
    activeTool !== 'agua' || idDaAguaNaFerramenta === null ? null : ((mapaDoPiso(state.map, state.pisoAtivo).aguas ?? []).find((a) => a.id === idDaAguaNaFerramenta) ?? null),
  )
  const acoesDaSelecao = [
    ...(portaSelecionada === null ? [] : doorActions(portaSelecionada, wallDoor)),
    // "Virar porta" da parede lisa (fatia 16a): saiu do corpo da ficha, como o "Virar parede sólida" da porta.
    ...(selectedWall !== null && portaSelecionada === null && groups.has('wallDoor') ? [virarPortaAction(wallDoor.onToggleDoor)] : []),
    ...(endireitarMudaria ? [endireitarAction(() => endireitarSelecionados())] : []),
    ...(acaoDoCorredor === null ? [] : [acaoDoCorredor]),
    ...(pisos === undefined ? [] : floorActions(pisos.pisoAtivo, pisos.onLevarSelecaoAoPiso)),
  ]
  // FICHAS DA SALA (fatia 15) E DA REGIÃO (16b): os blocos que a região usa
  // entram, sem título próprio, nas fichas Aparência e Trava da Sala e no
  // essencial e na ficha Trava da região que não é Sala. As ferramentas Sala
  // e Região continuam com eles soltos, mais abaixo.
  // `key` pelo id: outra região selecionada faz o Avançado nascer fechado.
  // `naSala` (na ficha, Sala ou não): o Avançado é o subgrupo do protótipo e
  // leva também a Espessura do contorno e o "Criar parede na borda" (que saem
  // do `RegionStyleControls` com `contornoNoAvancado`). Na ferramenta, como sempre.
  const avancadoDaRegiao = (naSala: boolean) => (
    <AdvancedSection key={selectedRegion?.id ?? 'region-tool'} variante={naSala ? 'subgrupo' : undefined}>
      {naSala && strokeWidth !== undefined && onStrokeWidthChange && (
        <RegionStrokeWidthFields strokeWidth={strokeWidth} onStrokeWidthChange={onStrokeWidthChange} />
      )}
      {strokeJoin !== undefined && onStrokeJoinChange && (
        <AdvancedField hint="Define se os vértices do contorno ficam arredondados ou em quina.">
          {(hintId) => <RegionJoinField strokeJoin={strokeJoin} onStrokeJoinChange={onStrokeJoinChange} describedBy={hintId} />}
        </AdvancedField>
      )}
      {onSmoothRegion && (
        <AdvancedField hint="Simplifica e arredonda o contorno inteiro de uma vez; Ctrl+Z desfaz.">
          {(hintId) => <RegionSmoothButton onSmoothRegion={onSmoothRegion} describedBy={hintId} />}
        </AdvancedField>
      )}
      {naSala && onLinkWalls && <RegionLinkWallsButton onLinkWalls={onLinkWalls} />}
    </AdvancedSection>
  )
  const aparenciaDaRegiao =
    selectedRegion === null || (!groups.has('regionStyle') && !groups.has('fill')) ? undefined : (
      <>
        <ToolPropertiesSection group="regionStyle" groups={groups}>
          <RegionStyleControls {...regionStyle} semTitulo contornoNoAvancado />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="fill" groups={groups}>
          <FillControls {...fill} semTitulo />
          {/* "Pintar parte da sala de outra cor" é só da Sala, como antes. */}
          {regionSplit && salaSelecionada !== null && <RegionSplitControls key={salaSelecionada.id} {...regionSplit} semTitulo />}
          {regionAgua && <RegionAguaControls {...regionAgua} />}
        </ToolPropertiesSection>
        <ToolPropertiesSection group="regionStyle" groups={groups}>
          {avancadoDaRegiao(true)}
        </ToolPropertiesSection>
      </>
    )
  const aparenciaDaSala = salaSelecionada === null ? undefined : aparenciaDaRegiao
  // O Oculto da região (grupo `playerVisibility`) mora ao lado do Travado: na
  // região ele não traz mais nada (a lista "Quem vê" é só do pino, e o
  // "Revelar para…", só da escada).
  const travaDaRegiao: ItemTransformControlsProps | undefined =
    selectedRegion === null || !groups.has('itemTransform')
      ? undefined
      : {
          title: salaSelecionada === null ? 'Região' : 'Sala',
          locked: !!selectedRegion.locked,
          secret: regionSecret?.secret,
          onSecretChange: regionSecret?.onSecretChange,
          ...regionTransform,
        }
  const travaDaSala = salaSelecionada === null || travaDaRegiao === undefined ? undefined : <ItemTransformControls {...travaDaRegiao} semTitulo />
  // VÁRIOS ITENS na gramática da ficha (decisão 4.1): o que vale para todos —
  // seleção de área, alinhar e o "Oculto para jogadores" em lote — num bloco
  // essencial logo abaixo da cabeça. Com um item só, as mesmas seções no fim.
  const variosSelecionados = selection.selection !== null && selection.selection.count > 1
  // DESENHO SELECIONADO (fatia 16b): linha, curva, pincel, formas e caminho
  // na ficha própria. A ferramenta armada segue com os blocos soltos.
  const desenhoSelecionado = !variosSelecionados && selectedTextLabel === null && groups.has('drawingStyle') && drawingStyle.target === 'selected'
  const controlesDeVarios = groups.has('selection') ? (
    <>
      <AreaSelectionControls {...areaSelection} />
      <AlignDistributeControls {...alignDistribute} />
      <SelectionControls secret={selection.secret} />
    </>
  ) : null
  // "+ TOKEN" NO TOPO DO LIVRO (LivroDoMestre): um lugar só, o mesmo com e
  // sem seleção, fora do corpo que rola. O campo do nome nasce no topo da
  // página Ficha, logo abaixo da faixa, e não depende da seleção: trocar o
  // item selecionado não apaga o nome digitado.
  const novoTokenAberto = useLivroDoMestreStore((state) => state.novoTokenAberto)
  // Um cartão do token aberto em ficha própria (fatia 9): a sub-ficha toma a
  // página, sem a cabeça do item (o "voltar" leva de volta a ela).
  const subFicha = useLivroDoMestreStore((state) => state.subFicha)
  const subFichaAberta = selectedToken !== null && subFicha !== null && subFicha.item === selectedToken.id
  const corpoRef = useRef<HTMLDivElement>(null)
  // Pendências do commit seguinte: o que só dá para fazer depois que o React
  // tirou o campo da tela e trouxe a ficha do token novo.
  const revelarFichaNovaRef = useRef(false)
  const devolverFocoAoMaisTokenRef = useRef(false)
  useLayoutEffect(() => {
    // A ficha do token novo nasce selecionada no TOPO do corpo: com a coluna
    // rolada, quem criou não veria nada mudar. Sem animação: o gesto costuma
    // ser o Enter.
    if (revelarFichaNovaRef.current) {
      revelarFichaNovaRef.current = false
      if (corpoRef.current !== null) corpoRef.current.scrollTop = 0
    }
    // O foco volta a quem abriu o campo (criou ou desistiu), e não cai no
    // body quando o campo sai: o Enter seguinte já abre o próximo token. O
    // botão é o mesmo antes e depois da seleção nova — o cabeçalho não troca.
    if (devolverFocoAoMaisTokenRef.current) {
      devolverFocoAoMaisTokenRef.current = false
      document.getElementById(BOTAO_NOVO_TOKEN_ID)?.focus()
    }
  })
  const confirmarNovoToken = (nome: string) => {
    revelarFichaNovaRef.current = true
    devolverFocoAoMaisTokenRef.current = true
    if (corpoRef.current !== null) corpoRef.current.scrollTop = 0
    useLivroDoMestreStore.getState().fecharNovoToken()
    selection.onAddToken(nome)
  }
  const desistirDoNovoToken = () => {
    devolverFocoAoMaisTokenRef.current = true
    useLivroDoMestreStore.getState().fecharNovoToken()
  }
  // NA FICHA, só o que é da ferramenta ou do item: com a ferramenta Chão na
  // mão ou uma peça de chão selecionada, "Camadas do chão". O "Chão do mapa"
  // (cor, contorno e moldura do mapa inteiro) e o resto da cena moram na
  // página Cena; a ficha do Chão leva até lá pela nota "Ir para Cena".
  // Com o pincel/balde na mão a lista aparece mesmo sem chão: é nela que se
  // vê onde a primeira pincelada vai cair ("Camada 1 · pinte para criar").
  const camadasDoChaoNaFicha =
    floorLayers !== undefined &&
    (floorLayers.floor.length > 0 || floorLayers.pincel !== undefined) &&
    ((activeTool === 'floor' && groups.has('floorStyle')) || groups.has('floorPiece'))

  // `semTitulo`: dentro da ficha "Parede em volta" da porta, que já tem o seu.
  // O Avançado da parede ("Ponta e canto"), montado uma vez: o bloco inteiro
  // (ferramenta, vários itens, "Parede em volta" da porta) e a ficha da parede
  // selecionada usam o mesmo. A chave pelo id: outra parede faz ele nascer fechado.
  const avancadoDaParede = (
    <AdvancedSection key={selectedWall?.id ?? 'wall-tool'}>
      <AdvancedField hint="Arredondada suaviza a ponta solta e a quina entre paredes; Reta deixa a quina viva.">
        {(hintId) => <WallLineStyleField lineStyle={wallStyle.lineStyle} onLineStyleChange={wallStyle.onLineStyleChange} describedBy={hintId} />}
      </AdvancedField>
    </AdvancedSection>
  )
  const secaoDaParede = (semTitulo: boolean) => (
    <ToolPropertiesSection group="wallStyle" groups={groups}>
      <WallStyleControls
        {...wallStyle}
        semTitulo={semTitulo}
        // A última linha do bloco Parede, sem fio (fatia 3): "Ponta e canto" é da parede.
        avancado={avancadoDaParede}
      />
    </ToolPropertiesSection>
  )

  return (
    <>
      <FolhaDoLivro pagina="ficha" corpoRef={corpoRef}>
        {/* A cabeça da ficha (fatia 8): retrato ou medalha, nome, tipo, Apagar
            e "Mais ações". Sem título, então o primeiro `h2` continua sendo o
            do item. `key`: outro item selecionado reabre a cabeça com o menu
            fechado. */}
        {selection.selection !== null && !subFichaAberta && (
          <CabecaDaSelecao
            key={selectionKey}
            identidade={selectionIdentity(selection.selection, {
              region: selectedRegion,
              token: selectedToken,
              wall: selectedWall,
              prop: selectedProp,
              light: selectedLight,
              stair: selectedStair,
              textLabel: selectedTextLabel,
              floorPiece: selectedFloorPiece,
              nomeDoCarimbo: nomeDoCarimboSelecionado,
            })}
            token={selection.selection.count === 1 && selection.selection.kind === 'token' ? selectedToken : null}
            porta={portaSelecionada}
            onde={ondeDaPorta}
            rotuloApagar={
              portaSelecionada !== null && selection.selection.count === 1
                ? TIRAR_PORTA
                : deleteLabelFor(selection.selection, { region: selectedRegion, textLabel: selectedTextLabel })
            }
            onApagar={selection.onRemoveSelected}
            acoes={acoesDaSelecao}
            notaDasAcoes={pisos === undefined ? null : LEVAR_AO_PISO_HINT}
            acaoRapida={acaoDoNivel}
          />
        )}
        {/* "Essa parede está alinhada?" (17/11/2026): o selo "reta ✓" / "torta 3°" da parede
            ou da sala selecionada sozinha, com o Endireitar ao lado quando há o que consertar. */}
        {selection.selection !== null && selection.selection.count === 1 && !subFichaAberta && (
          <SeloDeAlinhamento
            parede={selectedWall}
            sala={selectedRegion}
            onEndireitar={endireitarMudaria ? () => endireitarSelecionados() : undefined}
          />
        )}
        {/* "Camada" do que está selecionado (fase 3, fatia 8): um lugar só para todo tipo, logo abaixo da cabeça, também com vários itens e com o pino aberto. */}
        {((selection.selection !== null && !subFichaAberta) || (pinoAberto !== null && selection.selection === null)) && <SeletorDeCamada />}
        {aguaDaFerramenta !== null && selection.selection === null && pinoAberto === null && (
          <CabecaDaSelecao
            key={`agua:${aguaDaFerramenta.id}`}
            identidade={{ icon: 'agua', type: 'Água', name: null }}
            rotuloApagar="Apagar água"
            onApagar={() => {
              apagarAgua(aguaDaFerramenta.id)
              escolherAguaNaFerramenta(null)
            }}
            acoes={[]}
            notaDasAcoes={null}
            acaoRapida={acaoDoNivelDaAgua(aguaDaFerramenta, mudarAgua)}
          />
        )}
        {/* O pino fica fora do resumo da seleção: a cabeça dele sai do próprio pino (fatia 12). */}
        {pinoAberto !== null && selection.selection === null && (
          <CabecaDaSelecao
            key={`pin:${pinoAberto.pinId}`}
            identidade={pinIdentity(pin.kind, pin.nome ?? '')}
            onde={ondeDoPino}
            rotuloApagar={EXCLUIR_PINO[pin.kind]}
            onApagar={pin.onDelete}
            // Sem o "Mais ações" de propósito (o dossiê da fatia 12 aceita):
            // "Reunir no pino" e "Mostrar o cartão a…" moram na ficha "Na mesa",
            // e abri-la de fora com o foco no controle pede um canal novo com a ficha.
            acoes={[]}
            notaDasAcoes={null}
          />
        )}
        {/* A zona oculta também fica fora do resumo da seleção: a cabeça sai da
            própria zona (fatia 16a), com o "Excluir zona" de antes. A tecla
            Delete não apaga a zona, então o Apagar não anuncia o atalho. */}
        {concealZone !== null && selection.selection === null && pinoAberto === null && groups.has('concealZone') && (
          <CabecaDaSelecao
            key={concealZone.id}
            identidade={zonaIdentity(concealZone.name)}
            rotuloApagar={EXCLUIR_ZONA}
            onApagar={concealZone.onDelete}
            semAtalho
            acoes={[]}
            notaDasAcoes={null}
          />
        )}
        {/* O campo do "+ Token" do cabeçalho: o mais perto do botão que o
            abriu — no alto da página sem seleção (como no protótipo), logo
            abaixo da faixa com algo selecionado. Sempre nesta posição entre os
            filhos: selecionar com o campo aberto não o remonta, e o nome
            digitado fica. Sem título, para o primeiro `h2` continuar sendo o
            da ferramenta ou do item. */}
        {novoTokenAberto && (
          <NovoTokenForm
            className="lb-section"
            defaultTokenName={selection.defaultTokenName}
            onConfirm={confirmarNovoToken}
            onCancel={desistirDoNovoToken}
          />
        )}
        {/* Selecionar na mão e nada selecionado: o convite com os atalhos e
            um exemplo de cada tipo da cena (fatia 7). */}
        {!algoSelecionado && ferramentaDaFicha === null && <NadaSelecionado nesteMapa={nesteMapa} />}
        {variosSelecionados && controlesDeVarios !== null && (
          <div className="lb-ficha-multipla">
            <Essencial>{controlesDeVarios}</Essencial>
          </div>
        )}
        {/* Ferramenta armada e nada selecionado: as seções dela entram no
            cartão da ficha da ferramenta, embaixo da cabeça (fatia 7). Com
            algo selecionado, as seções do item, como antes. */}
        <MolduraDaFicha ferramenta={ferramentaDaFicha} variantes={variantes} camadasDoChao={camadasDoChaoNaFicha ? floorLayers : undefined}>
        {/* Sala no topo: o nome é o que o usuário quer mexer logo depois de
            desenhar, e no fim do painel ele precisava rolar para achar. */}
        {selectedRegion?.room && (
          <ToolPropertiesSection group="room" groups={groups}>
            <RoomControls
              // Um painel por sala: número digitado e não confirmado no campo
              // Rotação vai para a sala DELE, não para a que o clique no mapa
              // acabou de escolher (ver `RoomRotationField`).
              key={selectedRegion.id}
              salaId={selectedRegion.id}
              name={selectedRegion.room.name}
              shape={selectedRegion.room.shape}
              axisAligned={isAxisAlignedRect(selectedRegion.points)}
              width={roomDimensions(selectedRegion.points).width}
              height={roomDimensions(selectedRegion.points).height}
              rotation={roomRotationOf(selectedRegion.room)}
              locked={!!selectedRegion.locked}
              nameHiddenFromPlayers={!!selectedRegion.room.nameHiddenFromPlayers}
              labelStyle={roomLabelStyleOf(selectedRegion.room)}
              roof={!!selectedRegion.room.roof}
              modeloDoTeto={selectedRegion.room.modeloDoTeto}
              corDoTeto={selectedRegion.room.corDoTeto}
              comodo={selectedRegion.room.comodo === true}
              textoAoEntrar={selectedRegion.room.textoAoEntrar ?? ''}
              notaDoMestre={selectedRegion.room.notaDoMestre ?? ''}
              dark={selectedRegion.room.dark === true}
              dentroVeFora={selectedRegion.room.dentroVeFora === true}
              foraVeDentro={selectedRegion.room.foraVeDentro === true}
              faccao={selectedRegion.room.faccao ?? ''}
              raioDeVisao={selectedRegion.room.raioDeVisao ?? null}
              aparencia={aparenciaDaSala}
              resumoDaAparencia={regionStyle.pattern === 'hatch' ? 'Hachurado' : 'Sólido'}
              trava={travaDaSala}
              {...room}
            />
          </ToolPropertiesSection>
        )}
        {/* REGIÃO QUE NÃO É SALA (fatia 16b): a ficha própria — no essencial a
            aparência que a Sala tem na ficha Aparência (Cor, Hachurado,
            Preenchido, Opacidade e o Avançado com o contorno); "Trava" aberta
            (Travado e Oculto para jogadores) e "Gatilho" recolhida. A
            ferramenta Região segue com os blocos soltos, mais abaixo. */}
        {selectedRegion && !selectedRegion.room && (
          <FichaDaRegiao
            key={selectedRegion.id}
            aparencia={aparenciaDaRegiao}
            trava={travaDaRegiao}
            gatilho={areaTrigger !== null && groups.has('playerVisibility') ? areaTrigger : undefined}
          />
        )}
        {concealZone && (
          <ToolPropertiesSection group="concealZone" groups={groups}>
            <ConcealZoneControls {...concealZone} estado={estadoDaZona} />
          </ToolPropertiesSection>
        )}
        <ToolPropertiesSection group="revealBrush" groups={groups}>
          <ConcealBrushControls {...concealBrush} />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="penhasco" groups={groups}>
          <PenhascoControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="barranco" groups={groups}>
          <BarrancoControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="abismo" groups={groups}>
          <AbismoControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="texturas" groups={groups}>
          <TexturasControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="neblina" groups={groups}>
          <AmbienteControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="agua" groups={groups}>
          <AguaControls />
        </ToolPropertiesSection>
        <ToolPropertiesSection group="carimbos" groups={groups}>
          <CarimbosControls />
        </ToolPropertiesSection>
        {/* Perto do topo pelo mesmo motivo da Sala: o pino recém-cravado é o
            que o mestre quer mexer logo depois. Com um pino aberto, a FICHA DO
            PINO (fatia 12: essencial, recursos e fichas recolhidas; a cabeça
            fica lá em cima); sem pino aberto (a ferramenta Pino na mão), o
            tipo e o ícone do próximo pino, em `PinControls`. */}
        <ToolPropertiesSection group="pin" groups={groups}>
          {/* Viagem e alavanca têm símbolo próprio (a passagem, a alavanca): a
              grade de ícones não faria nada nelas, então `iconChoice` fica
              nulo para as duas. */}
          {pinoAberto !== null ? (
            <FichaDoPino
              key={pinoAberto.pinId}
              {...pin}
              pinId={pinoAberto.pinId}
              description={pinoAberto.description}
              iconChoice={pinKindShowsIcon(pin.kind) ? { ...pinIcon, pinSelected } : null}
              quemVe={groups.has('playerVisibility') ? playerSecret : null}
              estadoDoPino={estadoDoPino}
            />
          ) : (
            <>
              <PinControls {...pin} iconChoice={pinKindShowsIcon(pin.kind) ? { ...pinIcon, pinSelected } : null} />
              {estadoDoPino}
            </>
          )}
        </ToolPropertiesSection>
        {/* "Jogadores" logo depois do bloco do item, onde sempre esteve, no
            que ainda não tem ficha própria. A região o tem na ficha Trava; o
            desenho, o texto e a escada, no essencial da ficha deles (16b). */}
        {!selectedRegion && playerSecret && pinoAberto === null && !desenhoSelecionado && selectedTextLabel === null && selectedStair === null && (
          <ToolPropertiesSection group="playerVisibility" groups={groups}>
            <PlayerSecretControls {...playerSecret} />
          </ToolPropertiesSection>
        )}
        {/* ANTES do Estilo de desenho: com a ferramenta Caminho na mão esta é
            a seção da ferramenta, e a cor tem de ser a primeira coisa lida —
            ela é escolhida antes do primeiro ponto. */}
        <ToolPropertiesSection group="pathStyle" groups={groups}>
          <PathStyleControls {...pathStyle} />
        </ToolPropertiesSection>
        {/* CHÃO E CAMINHO (12/11/2026): com a ferramenta Chão na mão, o terreno da
            próxima peça (material, largura do Caminho, borda, "Conta como Chão"). */}
        {activeTool === 'floor' && !algoSelecionado && <TerrenoControls />}
        {/* DESENHO SELECIONADO (fatia 16b): a ficha própria — o essencial (Cor,
            Espessura, Formato, Preenchido, Opacidade e o Oculto) e as fichas
            Traço e Paredes. Com a ferramenta armada, os blocos soltos. */}
        {/* CHÃO E CAMINHO (12/11/2026): o caminho antigo selecionado ganha o "Dar material". */}
        {desenhoSelecionado && <DarMaterialAoCaminho />}
        {desenhoSelecionado ? (
          <FichaDoDesenho
            estilo={drawingStyle}
            preenchimento={groups.has('fill') ? fill : undefined}
            formato={groups.has('lineCap') && lineCap !== null && lineShape !== null ? lineShape : undefined}
            traco={groups.has('lineCap') && lineCap !== null ? lineCap : undefined}
            paredes={groups.has('paredesAoRedor') ? (paredesAoRedor ?? undefined) : undefined}
            jogadores={groups.has('playerVisibility') && playerSecret !== null ? playerSecret : undefined}
          />
        ) : (
          <>
            <ToolPropertiesSection group="drawingStyle" groups={groups}>
              <DrawingStyleControls {...drawingStyle} />
            </ToolPropertiesSection>
            {lineCap && (
              <ToolPropertiesSection group="lineCap" groups={groups}>
                <LineCapControls {...lineCap} />
                {lineShape && <LineShapeControls {...lineShape} />}
              </ToolPropertiesSection>
            )}
            {/* PAREDES AO REDOR: logo depois do traço, que é de onde as paredes nascem. */}
            {paredesAoRedor && (
              <ToolPropertiesSection group="paredesAoRedor" groups={groups}>
                <ParedesAoRedorControls {...paredesAoRedor} />
              </ToolPropertiesSection>
            )}
          </>
        )}
        {/* A Sala selecionada tem estes dois (e o Duas cores) na ficha
            Aparência; a região que não é Sala e as formas selecionadas, no
            essencial da ficha delas (16b). Aqui, só a ferramenta. */}
        {selectedRegion === null && !desenhoSelecionado && (
          <>
            <ToolPropertiesSection group="regionStyle" groups={groups}>
              <RegionStyleControls {...regionStyle} />
            </ToolPropertiesSection>
            {/* Preenchimento junto da Região: as duas dizem como a área aparece. */}
            <ToolPropertiesSection group="fill" groups={groups}>
              <FillControls {...fill} />
            </ToolPropertiesSection>
          </>
        )}
        {/* GATILHO DE ÁREA da Sala, atrás da flag. O da região que não é Sala
            mora na ficha Gatilho dela (16b). */}
        {salaSelecionada !== null && areaTrigger && FEATURES.gatilhoDeArea && (
          <ToolPropertiesSection group="playerVisibility" groups={groups}>
            <section className="lb-section">
              <AreaTriggerControls key={salaSelecionada.id} {...areaTrigger} />
            </section>
          </ToolPropertiesSection>
        )}
        {/* PERIGO QUE SE ALASTRA: gesto de mesa (pôr fogo, avançar), não de
            construir a sala — depois do que a sala é. */}
        {FEATURES.perigoDaSala && selectedRegion?.room && (
          <ToolPropertiesSection group="room" groups={groups}>
            {perigoDaSala}
          </ToolPropertiesSection>
        )}
        {/* Por último no bloco da ferramenta Região (a Sala e a região
            selecionada o têm na ficha, no fim da aparência). */}
        {selectedRegion === null && (
          <ToolPropertiesSection group="regionStyle" groups={groups}>
            {avancadoDaRegiao(false)}
          </ToolPropertiesSection>
        )}
        <ToolPropertiesSection group="polygonSides" groups={groups}>
          <PolygonSidesControls {...polygonSides} />
        </ToolPropertiesSection>
        {/* TEXTO SELECIONADO (fatia 16b): tudo no essencial da ficha. */}
        {selectedTextLabel && (
          <ToolPropertiesSection group="textLabel" groups={groups}>
            <FichaDoTexto
              rotulo={{
                text: selectedTextLabel.text,
                color: selectedTextLabel.color,
                fontSize: selectedTextLabel.fontSize,
                fontFamily: selectedTextLabel.fontFamily ?? DEFAULT_TEXT_FONT_FAMILY,
                ...textLabel,
              }}
              jogadores={groups.has('playerVisibility') && playerSecret !== null ? playerSecret : undefined}
            />
          </ToolPropertiesSection>
        )}
        {/* PEÇA DE CHÃO SELECIONADA (fatia 16b): a ficha própria; "Camadas do
            chão" segue no pé. A cor do chão do mapa vem de `floorStyle`, que
            este painel já recebe: o swatch da peça sem cor própria mostra ela. */}
        {selectedFloorPiece && (
          <ToolPropertiesSection group="floorPiece" groups={groups}>
            <FichaDaPecaDeChao controles={{ piece: selectedFloorPiece, floorFillColor: floorStyle.style.fillColor, ...floorPieceControls }} />
          </ToolPropertiesSection>
        )}
        {/* Porta selecionada: o que se mexe na porta (aberta, trancada, tipo)
            vem antes da espessura da parede em que ela mora. */}
        {/* Parede presa a um desenho: o aviso no lugar de Parede/Porta (o
            grupo `paredePresa` já tira os controles de parede do painel). */}
        {paredePresa && (
          <ToolPropertiesSection group="paredePresa" groups={groups}>
            <AvisoParedePresa {...paredePresa} />
          </ToolPropertiesSection>
        )}
        {/* PAREDE LISA SELECIONADA (fatia 16a): a ficha própria — o essencial
            (Cor, Espessura, Ajuste fino e o Avançado) e as fichas "O que a
            parede deixa" e "Tipo"; "Virar porta" foi para o "Mais ações" da
            cabeça. A ferramenta Parede e a seleção de vários seguem com o bloco
            inteiro. */}
        {selectedWall !== null && !doorSelected ? (
          <ToolPropertiesSection group="wallStyle" groups={groups}>
            <FichaDaParede estilo={{ ...wallStyle, avancado: avancadoDaParede, grade: gradeDaParede(selectedWall, meioTermoLigado(), definirGrade) }} />
          </ToolPropertiesSection>
        ) : (
          !doorSelected && secaoDaParede(false)
        )}
        {/* PORTA SELECIONADA (fatia 11): a ficha própria — essencial (Estado,
            Trancada, Secreta, Espiar) e as fichas Quem abre, Aparência (com o
            tipo), Parede em volta e Depende do estado. */}
        {portaSelecionada !== null && (
          <ToolPropertiesSection group="wallDoor" groups={groups}>
            <FichaDaPorta
              door={portaSelecionada}
              largura={selectedWall === null ? undefined : Math.hypot(selectedWall.x2 - selectedWall.x1, selectedWall.y2 - selectedWall.y1)}
              {...wallDoor}
              onKindChange={doorKind.onKindChange}
              paredeEmVolta={groups.has('wallStyle') ? secaoDaParede(true) : undefined}
              estadoDaPorta={estadoDaPorta}
              onFechaduraChange={
                selectedWall === null
                  ? undefined
                  : (fechadura, chave) => useMapStore.getState().setWallDoor(selectedWall.id, portaComFechadura(portaSelecionada, fechadura), chave === undefined ? undefined : `porta-fechadura:${selectedWall.id}:${chave}`)
              }
            />
          </ToolPropertiesSection>
        )}
        <ToolPropertiesSection group="doorKind" groups={groups}>
          {/* Só com a ferramenta Porta na mão: escolher "Porta ou vão" é
              preferência do PRÓXIMO clique, não propriedade de uma porta já
              selecionada (aí o grupo abre pela outra metade da condição de
              `relevantPropertyGroups`). */}
          {activeTool === 'door' && <DoorModeControls {...doorMode} />}
          {/* Não existe porta normal/dupla/portão de um buraco: com o vão
              escolhido a seção "Tipo de porta" sairia oferecendo uma escolha
              que o clique seguinte ignoraria. A porta selecionada escolhe o
              tipo na própria ficha (Aparência). */}
          {!doorSelected && (activeTool !== 'door' || doorMode.mode === 'porta') && <DoorKindControls {...doorKind} />}
        </ToolPropertiesSection>
        {/* O OBJETO SELECIONADO (fatia 16a): a ficha própria — o essencial diz o
            que a peça é (móvel ou item no chão) e as fichas Aparência, No mapa
            e Para os jogadores. A chave: outro objeto nasce do zero (o rascunho
            do nome do item vai junto). */}
        {selectedProp && (
          <ToolPropertiesSection group="itemTransform" groups={groups}>
            <FichaDoObjeto
              key={selectedProp.id}
              prop={selectedProp}
              mobilia={propMobilia}
              itemNoChao={itemNoChao}
              transform={propTransform}
              player={propPlayer}
            />
          </ToolPropertiesSection>
        )}
        {/* O CARIMBO SELECIONADO sozinho (Fase 2): Tipo, Tamanho, Giro, cadeado e as chaves de jogo. */}
        {carimboSelecionado !== null && <FichaDoCarimbo key={carimboSelecionado.id} carimbo={carimboSelecionado} />}
        {/* A FICHA DO TOKEN (fatia 9): tipo de ficha, as fichas Nome,
            Condições, No mapa e Levar para outra cena, e os cartões de
            Comportamento com a sub-ficha de cada um. Os controles e os
            handlers são os de antes; a Vida saiu (fatia 10, D). `key`: outra
            ficha selecionada nasce do zero (a sub-ficha e o foco de volta). */}
        {selectedToken && (
          <ToolPropertiesSection group="tokenImage" groups={groups}>
            <FichaDoToken
              key={selectedToken.id}
              token={selectedToken}
              comTrava={groups.has('itemTransform')}
              tokenName={tokenName}
              tokenImage={tokenImage}
              tokenColor={tokenColor}
              tokenSize={tokenSize}
              tokenNpc={tokenNpc}
              tokenPlayerCharacter={tokenPlayerCharacter}
              tokenPersonagem={tokenPersonagem}
              tokenCondition={tokenCondition}
              tokenTransform={tokenTransform}
              tokenWatch={tokenWatch}
              tokenPatrol={tokenPatrol}
              tokenCarry={tokenCarry}
              tokenVehicle={tokenVehicle}
              tokenLights={tokenLights}
              tokenSeenBy={tokenSeenBy}
              tokenSceneCarry={tokenSceneCarry}
              rotinaDaFicha={rotinaDaFicha}
              pisos={pisos}
            />
          </ToolPropertiesSection>
        )}
        {/* Luz L3: com a ferramenta Luz na mão, a luz solta e os fogos que iluminam (Fase 6). */}
        {luzSolta === true && (
          <ToolPropertiesSection group="lightPreset" groups={groups}>
            <PresetDeLuzControls />
          </ToolPropertiesSection>
        )}
        {selectedLight && (
          <ToolPropertiesSection group="lightControls" groups={groups}>
            <LightControls
              color={selectedLight.color}
              intensity={selectedLight.intensity}
              attachedTokenId={selectedLight.attachedTokenId ?? null}
              vistaDeLonge={selectedLight.vistaDeLonge === true}
              porEstado={selectedLight.porEstado}
              acesaEm={selectedLight.acesaEm}
              {...lightControls}
              estado={estadoDaLuz}
            />
          </ToolPropertiesSection>
        )}
        {/* ESCADA SELECIONADA (fatia 16b, a ficha base que a fatia 17 usa): o
            essencial (Sentido, Forma, Tamanho, Comprimento, Largura e Curva, ou
            o Diâmetro na espiral, e o Oculto) e a ficha "Para onde leva" (o
            Leva a da aventura, o Piso e a Transição). TRANSIÇÃO ESPECIAL em
            toda escada: vale para a que leva a outro piso desta cena e para a
            que leva a outra cena (o pino invisível dela lê a da escada). A de
            enfeite mostra a galeria com o aviso. */}
        {selectedStair && (
          <ToolPropertiesSection group="stairControls" groups={groups}>
            <FichaDaEscada
              controles={{ direction: selectedStair.direction, shape: selectedStair.shape, ...stairControls }}
              levaAoPiso={selectedStair.levaAoPiso}
              jogadores={groups.has('playerVisibility') && playerSecret !== null ? playerSecret : undefined}
              piso={
                pisos === undefined ? undefined : (
                  <PisoControls
                    key={`piso-${selectedStair.id}`}
                    piso={pisoDe(selectedStair)}
                    onPisoChange={(piso) => pisos.onStairPisosChange(selectedStair.id, { piso })}
                    levaAoPiso={selectedStair.levaAoPiso ?? null}
                    onLevaAoPisoChange={(levaAoPiso) => pisos.onStairPisosChange(selectedStair.id, { levaAoPiso })}
                    pisoAtivo={pisos.pisoAtivo}
                    onEditarPiso={pisos.onEditarPiso}
                    semTitulo
                  />
                )
              }
              transicao={
                pisos?.onStairTransicaoChange === undefined ? undefined : (
                  <TransicaoSection
                    key={`transicao-${selectedStair.id}`}
                    transicao={selectedStair.transicao}
                    onChange={(transicao) => pisos.onStairTransicaoChange?.(selectedStair.id, transicao)}
                    origem="escada"
                    semDestino={selectedStair.levaAoPiso === undefined && !stairControls.travel?.linkedSceneId}
                  />
                )
              }
            />
          </ToolPropertiesSection>
        )}
        {/* "Levar ao piso" e Apagar moram na cabeça; o "Adicionar token" é o
            "+ Token" do topo do livro. Com vários itens, o que é de vários
            mora no essencial lá em cima; com um, aqui no fim. */}
        {!variosSelecionados && !subFichaAberta && controlesDeVarios}
        </MolduraDaFicha>
        {/* Uma peça de chão selecionada: "Camadas do chão" no pé da ficha dela.
            Com a ferramenta Chão na mão a lista mora no cartão da ferramenta
            (`MolduraDaFicha`); a página Cena tem as duas sempre. */}
        {algoSelecionado && camadasDoChaoNaFicha && floorLayers !== undefined && (
          <CollapsibleSection id="floor-layers" title="Camadas do chão" defaultOpen>
            <FloorLayersList {...floorLayers} />
          </CollapsibleSection>
        )}
      </FolhaDoLivro>
      <FolhaDoLivro pagina="cena">
        <PaginaCena
          mapName={mapName}
          mapWidth={mapWidth}
          mapHeight={mapHeight}
          mapGrid={mapGrid}
          objetos={objetosDaCena}
          territorio={territorio}
          floorStyle={floorStyle}
          floorLayers={floorLayers}
          layers={layers}
          grid={grid}
          mapaVivo={mapaVivo}
          ambiente={ambiente}
        />
      </FolhaDoLivro>
      <FolhaDoLivro pagina="aventura">
        <PaginaAventura>
          {scenes}
          {worldState}
        </PaginaAventura>
      </FolhaDoLivro>
      {/* O Acervo é do app, não da aventura nem da cena. */}
      <FolhaDoLivro pagina="acervo">
        <PaginaAcervo
          tokens={<TokenLibraryPanel {...tokenLibrary} />}
          itens={acervoDeItens === undefined ? undefined : <AcervoDeItensPanel {...acervoDeItens} />}
          comFichas={tokenLibrary.fichas !== undefined}
          pedidosDeMostrar={tokenLibrary.fichas?.pedidosDeMostrar}
        />
      </FolhaDoLivro>
    </>
  )
}
