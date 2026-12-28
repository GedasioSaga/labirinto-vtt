import { useEffect, useRef } from 'react'
import { SettingsIcon } from './icons'
import { GridControls, type GridControlsProps } from './GridControls'
import { GridAlignControls, type GridAlignControlsProps } from './GridAlignControls'
import { MapScaleControls, type MapScaleControlsProps } from './MapScaleControls'
import { ScenarioLinkControls, type ScenarioLinkControlsProps } from './ScenarioLinkControls'
import { MovementControls, type MovementControlsProps } from './MovementControls'
import { MapSizeControls, type MapSizeControlsProps } from './MapSizeControls'
import { ArrivalTextControls, type ArrivalTextControlsProps } from './ArrivalTextControls'
import { SceneFloorControls, type SceneFloorControlsProps } from './SceneFloorControls'
import { FaceRangeControls, type FaceRangeControlsProps } from './FaceRangeControls'
import { Balao } from './grimorio/Balao'
import { Botao } from './grimorio/Botao'
import { Dialogo } from './grimorio/Dialogo'
import { NavegacaoVertical, type SecaoDaNavegacao } from './grimorio/NavegacaoVertical'
import { IconeDoLivro } from './livro/icones'
import { SistemaDeRpgDoMapa } from './SistemaDeRpgControls'
import { ArmadilhasDoMapa } from './ArmadilhasDoMapa'
import { AndarNovoControls } from './AndarNovoControls'
import { VisualNovoSempreControls } from './VisualNovoSempreControls'
import { EscolhaDeMovimento } from './animacoes/EscolhaDeMovimento'
import { VistaDosMoveisDoMapa } from './VistaDosMoveisControls'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { FEATURES } from '../lib/features'
import { useConfiguracoesDoMapaStore, type SecaoDasConfiguracoes } from '../stores/configuracoesDoMapaStore'

export interface MapSettingsProps {
  grid: GridControlsProps
  gridAlign: GridAlignControlsProps
  mapScale: MapScaleControlsProps
  /** "Rostos só de perto" da cena. Ausente, a seção não aparece (quem monta a janela sem mapa de sessão). */
  faceRange?: FaceRangeControlsProps
  scenarioLink: ScenarioLinkControlsProps
  /** Passo máximo e ocupação da cena; ausente, a seção não aparece. */
  movement?: MovementControlsProps
  mapSize: MapSizeControlsProps
  /** Texto de chegada da cena; ausente, a seção não aparece. */
  arrivalText?: ArrivalTextControlsProps
  /** MAPA POR ANDARES: prédio e rótulo do andar da cena; ausente, a seção não aparece. */
  sceneFloor?: SceneFloorControlsProps
  /** O "Imagem de fundo" do menu Arquivo do livro; ausente, o botão não aparece. */
  onImportarFundo?: () => void
}

export interface MapSettingsDialogProps extends MapSettingsProps {
  onClose: () => void
}

interface ScenarioLinkVisibility {
  /** Default `FEATURES.scenarioLink`. Escondido, o dado continua passando e sendo gravado. */
  showScenarioLink?: boolean
  /** Default `FEATURES.andarDoPredio`. Escondido, prédio e andar guardados continuam valendo. */
  showSceneFloor?: boolean
}

/**
 * Janela "Configurações do mapa": o que é do mapa inteiro e se mexe pouco
 * (formato e estilo da grade, alinhamento à imagem, medição, tamanho, link de cenário)
 * sai do painel lateral e mora aqui.
 *
 * Casca do Grimório (fatia 20): o `Dialogo` (portal no `body`, foco preso,
 * Esc e fundo fecham, o foco volta a quem abriu) com a navegação vertical à
 * esquerda. As seções e os controles de dentro são os de antes, na mesma ordem.
 */
export function MapSettingsDialog({
  onClose,
  grid,
  gridAlign,
  mapScale,
  faceRange,
  scenarioLink,
  movement,
  mapSize,
  arrivalText,
  sceneFloor,
  onImportarFundo,
  secaoInicial,
  showScenarioLink = FEATURES.scenarioLink,
  showSceneFloor = FEATURES.andarDoPredio,
}: MapSettingsDialogProps & ScenarioLinkVisibility & { secaoInicial?: SecaoDasConfiguracoes }) {
  const hasBackgroundImage = gridAlign.imageWidth !== null && gridAlign.imageHeight !== null
  const secoes: SecaoDaNavegacao[] = [
    { id: 'grade', rotulo: 'Grade', conteudo: <GridControls {...grid} /> },
    {
      id: 'alinhar',
      rotulo: 'Alinhar à imagem',
      conteudo: hasBackgroundImage ? (
        <GridAlignControls {...gridAlign} />
      ) : (
        <section className="lb-section">
          <h2 className="lb-eyebrow">Alinhar grade à imagem</h2>
          <p className="lb-field__hint">Com uma imagem de fundo, a grade se ajusta às casas desenhadas nela. Este mapa ainda não tem nenhuma.</p>
          {onImportarFundo && (
            <Botao variante="latao" tamanho="p" onClick={onImportarFundo}>
              Importar imagem de fundo
            </Botao>
          )}
        </section>
      ),
    },
    {
      id: 'medicao',
      rotulo: 'Medição',
      conteudo: (
        <>
          <MapScaleControls {...mapScale} />
          {/* Logo depois da Medição: o passo máximo conta com a mesma régua. */}
          {movement && <MovementControls {...movement} />}
        </>
      ),
    },
    { id: 'tamanho', rotulo: 'Tamanho do mapa', conteudo: <MapSizeControls {...mapSize} /> },
  ]
  if (arrivalText) secoes.push({ id: 'chegada', rotulo: 'Texto de chegada', conteudo: <ArrivalTextControls {...arrivalText} /> })
  if (showSceneFloor && sceneFloor) secoes.push({ id: 'andar', rotulo: 'Andar do prédio', conteudo: <SceneFloorControls {...sceneFloor} /> })
  // ANDAR NOVO (07/12/2026): o padrão de "Trazer as paredes do prédio" do botão "Criar andar" da escada.
  secoes.push({ id: 'andar-novo', rotulo: 'Andar novo', conteudo: <AndarNovoControls /> })
  // VISUAL NOVO EM TODOS OS MAPAS (23/12/2026): também deste computador, como o Andar novo.
  secoes.push({ id: 'visual-novo', rotulo: 'Visual novo', conteudo: <VisualNovoSempreControls /> })
  // ANIMAÇÕES (01/10/2026): seguir o Windows, sempre ligadas ou reduzidas. Deste computador, como as duas de cima.
  secoes.push({
    id: 'animacoes',
    rotulo: 'Animações',
    conteudo: (
      <section className="lb-section">
        <EscolhaDeMovimento classeDoTitulo="lb-eyebrow" />
      </section>
    ),
  })
  if (faceRange !== undefined) secoes.push({ id: 'rostos', rotulo: 'Rostos', conteudo: <FaceRangeControls {...faceRange} /> })
  if (showScenarioLink) secoes.push({ id: 'cenario', rotulo: 'Link de cenário', conteudo: <ScenarioLinkControls {...scenarioLink} /> })
  // VISTA DOS MÓVEIS (Meio-Termo): o padrão do mapa inteiro; a de cada objeto fica na ficha dele.
  // Só com a chave de obra: sem ela a vista não desenha nada, e controle sem efeito não entra.
  if (meioTermoLigado()) secoes.push({ id: 'moveis', rotulo: 'Móveis', conteudo: <VistaDosMoveisDoMapa /> })
  // ARMADILHAS de baú, caixa e barril (15/11/2026): o Jumpscare da cobra, por mapa.
  secoes.push({ id: 'armadilhas', rotulo: 'Armadilhas', conteudo: <ArmadilhasDoMapa /> })
  // Vale para a mesa inteira, mapa solto incluído: a grade de sistemas abre por cima desta janela.
  secoes.push({ id: 'sistema', rotulo: 'Sistema de RPG', conteudo: <SistemaDeRpgDoMapa /> })

  return (
    <Dialogo aberto titulo="Configurações do mapa" onFechar={onClose}>
      <NavegacaoVertical rotulo="Seções das configurações do mapa" secoes={secoes} secaoInicial={secaoInicial} />
    </Dialogo>
  )
}

/** Engrenagem do cabeçalho do painel: abre a janela e devolve o foco a ela ao fechar. */
export function MapSettingsButton({
  showScenarioLink,
  aparencia = 'painel',
  ...props
}: MapSettingsProps &
  ScenarioLinkVisibility & {
    /** `livro`: a engrenagem do topo do livro do mestre (Grimório), com balão. */
    aparencia?: 'painel' | 'livro'
  }) {
  const open = useConfiguracoesDoMapaStore((estado) => estado.aberta)
  const secaoInicial = useConfiguracoesDoMapaStore((estado) => estado.secao)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Saiu do editor com a janela aberta: o próximo mapa não nasce com ela na frente.
  useEffect(() => () => useConfiguracoesDoMapaStore.getState().fechar(), [])

  function close() {
    useConfiguracoesDoMapaStore.getState().fechar()
    // Aberta pelo botão de uma frase (com a seção dita), o foco volta àquela frase: o `Dialogo` já cuida.
    if (secaoInicial === undefined) buttonRef.current?.focus()
  }

  const janela = open && <MapSettingsDialog {...props} showScenarioLink={showScenarioLink} secaoInicial={secaoInicial} onClose={close} />
  if (aparencia === 'livro') {
    return (
      <>
        <Balao texto="Configurações do mapa">
          {(gatilho) => (
            <Botao
              soIcone
              tamanho="p"
              aria-label="Configurações do mapa"
              aria-haspopup="dialog"
              aria-expanded={open}
              {...gatilho}
              ref={(no) => {
                gatilho.ref(no)
                buttonRef.current = no
              }}
              onClick={() => useConfiguracoesDoMapaStore.getState().abrir()}
            >
              <IconeDoLivro nome="engrenagem" />
            </Botao>
          )}
        </Balao>
        {janela}
      </>
    )
  }
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        // O balão repete o nome acessível, como nos ícones da barra: uma
        // engrenagem sozinha não diz o que abre. Para baixo, porque o
        // cabeçalho fica no topo do painel, e alinhado pela direita do botão
        // (main.css, `.lb-inspector__settings.lb-tip`): centrado, ele saía do
        // painel e a barra de ferramentas cortava o texto.
        className="lb-iconbtn lb-tip lb-inspector__settings"
        aria-label="Configurações do mapa"
        data-tip="Configurações do mapa"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => useConfiguracoesDoMapaStore.getState().abrir()}
      >
        <SettingsIcon size={18} />
      </button>
      {janela}
    </>
  )
}
