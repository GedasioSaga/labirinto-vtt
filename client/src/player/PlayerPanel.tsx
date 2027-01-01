import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { PlayerBackpack } from './PlayerBackpack'
import { NAME_MAX_LENGTH, type ClueEntry, type PartyWhere, type OwnTokenElsewhere } from '../net/protocol'
import type { Pin } from '../types/map'
import { loanLabel } from '../lib/tokenLoan'
import { formatNoteTime } from './PlayerNotebook'
import type { ColecaoProgresso } from '../lib/colecao'
import { useVerbetesNaTela } from './verbetesNaTela'
import { PlayerChat } from './PlayerChat'
// `PlayerPlacesTab` e não `PlayerPlaces`: no Windows o nome colidiria com `playerPlaces.ts` (a parte pura).
import { PlayerPlacesTab } from './PlayerPlacesTab'
import type { VisitedPlace } from './playerPlaces'
import { PlayerCluesByPlace } from './PlayerCluesByPlace'
import { EscolhaDeMovimento } from '../components/animacoes/EscolhaDeMovimento'
import { DiceFeed, DiceForm, type DiceFeedRoll } from '../components/DiceControls'
import { PlayerMapShare } from './PlayerMapShare'
import { PlayerMarcacoes } from './PlayerMarcacoes'
import { IconeDoJogador } from './IconeDoJogador'
import { textoBlocos, type FerramentaDeMedida } from '../lib/batalha/ferramentasDoJogador'
import { acompanharTeclado } from './tecladoDoCelular'
import { isDrawerScreen, placeTabIndicator, subscribeDrawerScreen } from './painel/formaDoPainel'
import {
  EXPLORED_BRIGHTNESS_MAX,
  EXPLORED_BRIGHTNESS_MIN,
  EXPLORED_BRIGHTNESS_STEP,
  clampBrightness,
  efeitosDoCorpoLigados,
  efeitosDoMapaLigados,
  followsOwnToken,
} from './painel/ajustes'
import type { PlayerPanelProps } from './painel/props'
import { MedalhaDaFicha, SignOutButton, UnreadDot, inicialDoNome } from './painel/pecasPequenas'
import { PECAS_DE_BATALHA, mapActionHint } from './painel/acoesNoMapa'
import { CaixaDaGrade } from './painel/CaixaDaGrade'

// Os ajustes guardados e os tipos do painel moram em `painel/`; quem os importa daqui não muda.
export {
  DEFAULT_PLAYER_SETTINGS,
  EXPLORED_BRIGHTNESS_MAX,
  EXPLORED_BRIGHTNESS_MIN,
  PLAYER_SETTINGS_KEY,
  efeitosDoMapaLigados,
  followsOwnToken,
  loadPlayerSettings,
  savePlayerSettings,
  type PlayerViewSettings,
} from './painel/ajustes'
export type { BotaoDosDocumentos, PlayerCharacter, PlayerHideControls, PlayerPanelChat } from './painel/props'

/** Sem pistas passadas (tela antiga, teste): a mesma lista vazia, sem objeto novo a cada render. */
const NO_CLUES: readonly ClueEntry[] = []
const IGNORE_CLUE = (): void => {}
const NO_COLECOES: readonly ColecaoProgresso[] = []
/** Sem fichas em outra cena (mestre antigo, teste): a mesma lista vazia a cada render. */
const NO_ELSEWHERE: readonly OwnTokenElsewhere[] = []
/** Sem rolagens (ninguém rolou, tela antiga): a mesma lista vazia a cada render. */
const NO_DICE_ROLLS: readonly DiceFeedRoll[] = []
const IGNORE_SWITCH = (): void => {}

// Painel do jogador: meus personagens, ajustes de visão e centralizar a câmera.
// Fica sobre o canvas (não ao lado) para o enquadramento do mapa não depender
// da largura do painel. Em QUALQUER largura ele recolhe pelo botão "Painel",
// que mora numa barra fora do painel junto com "Centralizar em mim": no notebook o
// painel começa aberto, como coluna; abaixo de 700 px é gaveta e começa fechado.

/** Variável CSS (no painel) com a largura da barra de cima: `player.css` não deixa o cartão mais estreito que o cabeçalho dele. */
export const BAR_WIDTH_VAR = '--pp-bar-w'
/**
 * Variável CSS (na raiz da página) com o que a COLUNA aberta tira da esquerda
 * do mapa: a largura dela mais o vão do tema. Fechada, ou gaveta, vale 0. A
 * coluna das ações do lugar começa depois dela, e não por baixo dela.
 */
export const PANEL_SPACE_VAR = '--pp-painel-ocupa'
/** O vão entre a coluna aberta e o que mora à direita dela (`--lb-control-gap` do tema). */
const PANEL_SPACE_GAP_PX = 8

/** Como cada estado do companheiro aparece escrito: é o texto que o jogador lê. */
const PARTY_WHERE_LABEL: Record<PartyWhere, string> = { aqui: 'aqui', longe: 'em outro lugar', fora: 'fora' }

/** O que o jogador lê embaixo do NPC que o mestre lhe deu, no lugar do formulário de nome e foto. */
const LENT_NPC_LABEL = 'Emprestado pelo mestre'

// Sem a aba Caderno desde 02/12/2026 (pedido do dono: "serve para nada"). As notas seguem no mapa, pelo "Anotar" das Marcações.
type PanelTab = 'jogo' | 'lugares' | 'dados' | 'chat'

const PANEL_TABS: { id: PanelTab; label: string }[] = [
  { id: 'jogo', label: 'Jogo' },
  { id: 'lugares', label: 'Lugares' },
  { id: 'dados', label: 'Dados' },
]
/** Tela sem quem role (teste, integrador antigo): as abas de antes. */
const PANEL_TABS_NO_DICE = PANEL_TABS.filter((item) => item.id !== 'dados')
/** CHAT: a última aba, que só existe depois que o mestre dá as boas-vindas (`welcome`). */
const CHAT_TAB: { id: PanelTab; label: string } = { id: 'chat', label: 'Chat' }

/** Tela antiga ou teste sem Lugares: listas vazias estáveis, sem objeto novo a cada render. */
const NO_PINS: readonly Pin[] = []
const NO_PLACES: readonly VisitedPlace[] = []
const SEM_MUNDOS: NonNullable<PlayerPanelProps['mundos']> = []
const NO_PLACE_NAMES: Readonly<Record<string, string>> = {}
const IGNORE_POINT = (): void => {}
const IGNORE_RENAME = (): void => {}

/** Mais que isto, o selo mostra "9+": o número inteiro vai no nome do botão. */
const NOVOS_NO_SELO_MAX = 9

/** O balão do botão só-ícone espera isto no ponteiro (o `tipDelay` do tema); depois do primeiro, os vizinhos abrem na hora. */
const ESPERA_DO_BALAO_MS = 320

export function PlayerPanel({
  characters,
  characterColor,
  settings,
  gradeDoMestre = true,
  onSettingsChange,
  onFocusToken,
  signalArmed,
  onToggleSignal,
  measureArmed,
  onToggleMeasure,
  batalha = false,
  noMundo = false,
  mundos = SEM_MUNDOS,
  onAbrirMundo,
  andou = 0,
  ferramenta = 'regua',
  onFerramenta,
  compartilharComMestre,
  laserArmed,
  onToggleLaser,
  destinationArmed = false,
  onToggleDestination,
  hasDestination = false,
  onClearDestination,
  onRenameToken,
  onChangeTokenPhoto,
  hide,
  panelRef,
  barRef,
  clues = NO_CLUES,
  onOpenClue = IGNORE_CLUE,
  colecoes = NO_COLECOES,
  backpack,
  party,
  chat,
  pins = NO_PINS,
  places = NO_PLACES,
  currentPlace,
  placeNames = NO_PLACE_NAMES,
  onFocusPoint = IGNORE_POINT,
  onRenamePlace = IGNORE_RENAME,
  noteArmed = false,
  onToggleNote,
  onRollDice,
  diceRolls = NO_DICE_ROLLS,
  elsewhere = NO_ELSEWHERE,
  onSwitchView = IGNORE_SWITCH,
  mapShare,
  markForm,
  onStepAway,
  onSignOut,
  onOpenFicha,
  documentos,
  barraDaBatalha = false,
}: PlayerPanelProps) {
  const baseTabs = onRollDice === undefined ? PANEL_TABS_NO_DICE : PANEL_TABS
  const tabs = chat === undefined ? baseTabs : [...baseTabs, CHAT_TAB]
  const drawerScreen = useSyncExternalStore(subscribeDrawerScreen, isDrawerScreen, () => false)
  // Um estado por forma: a coluna do notebook nasce aberta e a gaveta do
  // celular nasce fechada. Atravessar o corte (girar o celular, estreitar a
  // janela) mostra cada forma como ela estava, sem a gaveta abrir sozinha por
  // cima do mapa.
  const [columnOpen, setColumnOpen] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const open = drawerScreen ? drawerOpen : columnOpen
  const [chosenTab, setTab] = useState<PanelTab>('jogo')
  // O chat some quando o mestre reinicia a sessão: quem estava na aba dele volta ao Jogo.
  const tab: PanelTab = chosenTab === 'chat' && chat === undefined ? 'jogo' : chosenTab
  // O pedido de fora vale uma vez: depois ela escolhe a aba que quiser.
  const pedidoDeChat = chat?.pedido?.vez ?? 0
  const [chatAtendido, setChatAtendido] = useState(pedidoDeChat)
  if (pedidoDeChat !== chatAtendido) {
    setChatAtendido(pedidoDeChat)
    setTab('chat')
    if (drawerScreen) setDrawerOpen(true)
    else setColumnOpen(true)
  }
  // "Ver", no aviso das pistas novas: a mesma regra, na aba Lugares, com as pistas à vista. O botão do aviso some: o foco vai à aba.
  const pedidosDasPistas = useVerbetesNaTela((estado) => estado.pedidos)
  const [pistasAtendidas, setPistasAtendidas] = useState(pedidosDasPistas)
  if (pedidosDasPistas !== pistasAtendidas) {
    setPistasAtendidas(pedidosDasPistas)
    setTab('lugares')
    if (drawerScreen) setDrawerOpen(true)
    else setColumnOpen(true)
  }
  const tituloDasPistas = useRef<HTMLHeadingElement | null>(null)
  const pistasMostradas = useRef(pedidosDasPistas)
  useEffect(() => {
    if (pistasMostradas.current === pedidosDasPistas) return
    pistasMostradas.current = pedidosDasPistas
    tabButtons.current.lugares?.focus({ preventScroll: true })
    // O jsdom dos testes não tem `scrollIntoView`.
    if (typeof tituloDasPistas.current?.scrollIntoView === 'function') tituloDasPistas.current.scrollIntoView({ block: 'start' })
  }, [pedidosDasPistas])
  const chatAVista = open && tab === 'chat'
  const chatUnread = chat?.unread
  // O sussurro é sempre para ela: acende o mesmo ponto da menção.
  const chatMention = (chatUnread !== undefined && (chatUnread.cena.length > 0 || chatUnread.global.length > 0)) || (chat?.sussurro?.naoLidos ?? 0) > 0
  const tabButtons = useRef<Partial<Record<PanelTab, HTMLButtonElement | null>>>({})
  const tabListRef = useRef<HTMLDivElement | null>(null)
  const tabIndicatorRef = useRef<HTMLSpanElement | null>(null)
  /** A aba escolhida, para o observador da fileira (que nasce uma vez por abertura) ler a de agora. */
  const tabNow = useRef<PanelTab>(tab)
  /** A troca veio do teclado (setas, Enter): o traço vai direto, sem correr — quem usa o teclado repete o gesto. */
  const tabByKeyboard = useRef(false)
  /** A folha abriu pelo teclado (Enter, Espaço): ela aparece sem descer, pelo mesmo motivo. */
  const [openedByKeyboard, setOpenedByKeyboard] = useState(false)
  const panelId = useId()
  const brightnessId = useId()
  const nameFieldId = useId()
  const photoFieldId = useId()
  const ownPanelRef = useRef<HTMLElement | null>(null)
  const asideRef = panelRef ?? ownPanelRef
  const ownBarRef = useRef<HTMLDivElement | null>(null)
  const barElRef = barRef ?? ownBarRef
  const toggleRef = useRef<HTMLButtonElement | null>(null)
  /** Gaveta aberta pelo teclado: o foco entra nela quando ela aparece (não antes, escondida ela não recebe foco). */
  const focusIntoDrawer = useRef(false)

  /**
   * Fecha a GAVETA (celular), que cobre o mapa. A coluna do notebook não fecha
   * sozinha: ela deixa o mapa à vista e só o botão "Painel" a recolhe. Com o
   * foco lá dentro, ele volta ao botão — sumir junto com a gaveta deixaria o
   * teclado sem lugar.
   */
  function closeDrawer() {
    if (!drawerScreen || !drawerOpen) return
    const panel = asideRef.current
    const focusWasInside = panel !== null && panel.contains(document.activeElement)
    setDrawerOpen(false)
    if (focusWasInside) toggleRef.current?.focus()
  }

  function togglePanel(event: MouseEvent<HTMLButtonElement>) {
    setOpenedByKeyboard(event.detail === 0)
    if (!drawerScreen) {
      setColumnOpen((value) => !value)
      return
    }
    if (drawerOpen) {
      closeDrawer()
      return
    }
    // `detail` 0 = acionado por Enter/Espaço: quem veio pelo teclado continua dentro da gaveta.
    focusIntoDrawer.current = event.detail === 0
    setDrawerOpen(true)
  }

  useEffect(() => {
    if (!open || !focusIntoDrawer.current) return
    focusIntoDrawer.current = false
    asideRef.current?.querySelector<HTMLElement>('button:not(:disabled), input')?.focus()
  }, [open, asideRef])

  // A barra é o cabeçalho do cartão, mas é `fixed`, fora dele: a largura dela
  // vai para `--pp-bar-w`, e o cartão nunca fica mais estreito que ela. O
  // observador acompanha o ponto de recado, a fonte que chega e o "Centralizar em mim"
  // que aparece com a primeira ficha.
  useLayoutEffect(() => {
    const bar = barElRef.current
    const panel = asideRef.current
    if (bar === null || panel === null) return
    const apply = () => panel.style.setProperty(BAR_WIDTH_VAR, `${bar.offsetWidth}px`)
    apply()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply)
    observer?.observe(bar)
    return () => {
      observer?.disconnect()
      panel.style.removeProperty(BAR_WIDTH_VAR)
    }
  }, [barElRef, asideRef])

  // O espaço da coluna aberta vai para a raiz (`--pp-painel-ocupa`): é o que os
  // flutuantes do mapa somam à margem da esquerda. Abrir, recolher, girar o
  // celular e a fileira de abas que alarga mudam a largura: o observador e o
  // estado acompanham. Gaveta não conta: aberta, ela tira o HUD do mapa de cena.
  useLayoutEffect(() => {
    const panel = asideRef.current
    if (panel === null) return
    const root = document.documentElement
    const apply = () => {
      const width = !drawerScreen && open ? panel.offsetWidth : 0
      root.style.setProperty(PANEL_SPACE_VAR, width > 0 ? `${width + PANEL_SPACE_GAP_PX}px` : '0px')
    }
    apply()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply)
    observer?.observe(panel)
    return () => {
      observer?.disconnect()
      root.style.removeProperty(PANEL_SPACE_VAR)
    }
  }, [asideRef, drawerScreen, open])

  // O traço de latão corre até a aba escolhida. Trocar de aba anda (transição
  // do CSS); abrir a folha, a fonte que chega e girar o celular só reposicionam,
  // sem andar: o observador da fileira nasce a cada abertura e chama na hora.
  useLayoutEffect(() => {
    tabNow.current = tab
    placeTabIndicator(tabButtons.current[tab], tabIndicatorRef.current, !tabByKeyboard.current)
    tabByKeyboard.current = false
  }, [tab, tabs.length])

  useLayoutEffect(() => {
    const list = tabListRef.current
    if (!open || list === null) return
    const replace = () => placeTabIndicator(tabButtons.current[tabNow.current], tabIndicatorRef.current, false)
    replace()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(replace)
    observer?.observe(list)
    return () => observer?.disconnect()
  }, [open])

  // Escape é da gaveta, que cobre o mapa. Na coluna do notebook ele fica para
  // a régua e os cartões: fechar o painel de brinde ao sair do "Medir" seria surpresa.
  useEffect(() => {
    if (!drawerScreen || !drawerOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // `closeDrawer` só lê estes dois estados e refs estáveis.
  }, [drawerScreen, drawerOpen])

  // O teclado do celular cobre o pé da folha (o campo do chat): enquanto ela
  // está aberta, o teto dela desconta o teclado (`tecladoDoCelular.ts`).
  useEffect(() => {
    const panel = asideRef.current
    if (!open || panel === null) return
    return acompanharTeclado(panel)
  }, [open, asideRef])

  function selectTab(next: PanelTab) {
    setTab(next)
    tabButtons.current[next]?.focus()
  }

  // Setas trocam de aba (e o foco vai junto); Home e End vão às pontas. A fileira é uma parada só do Tab.
  function onTabKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((item) => item.id === tab)
    let next: number | null = null
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    const target = next === null ? undefined : tabs[next]
    if (target === undefined) return
    event.preventDefault()
    tabByKeyboard.current = true
    selectTab(target.id)
  }

  /**
   * `detail` conta os cliques do dedo ou do mouse, e esses pedem o deslize. Enter
   * e Espaço sintetizam o clique com 0 e fazem o pedido de sempre, só com a
   * ficha: o deslize é o acréscimo, e o pedido sem ele continua sendo o salto.
   */
  function focusToken(tokenId: string, event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) onFocusToken(tokenId)
    else onFocusToken(tokenId, true)
    // Na gaveta o painel cobre o mapa: fecha para mostrar onde a câmera foi.
    closeDrawer()
  }

  function focusPin(pin: Pin) {
    onFocusPoint({ x: pin.x, y: pin.y })
    // Mesma razão do "Centralizar": no celular a gaveta cobre o ponto.
    closeDrawer()
  }

  function lookThrough(tokenId: string) {
    onSwitchView(tokenId)
    // Mesma razão do centralizar: a cena nova aparece no mapa que a gaveta cobre.
    closeDrawer()
  }

  function changeBrightness(event: ChangeEvent<HTMLInputElement>) {
    const value = Number(event.target.value)
    if (Number.isFinite(value)) onSettingsChange({ ...settings, exploredBrightness: clampBrightness(value) })
  }

  function toggleSignal() {
    // Ao ligar, a gaveta fecha para o toque cair no mapa (no celular ela cobre a tela).
    if (!signalArmed) closeDrawer()
    onToggleSignal()
  }

  function toggleDestination() {
    // Mesma razão do Sinalizar: no celular a gaveta cobre o mapa onde o dedo vai marcar.
    if (!destinationArmed) closeDrawer()
    onToggleDestination?.()
  }

  function toggleNote() {
    // Mesma razão do Sinalizar: no celular a gaveta cobre o mapa onde o dedo vai anotar.
    if (!noteArmed) closeDrawer()
    onToggleNote?.()
  }

  function toggleMeasure() {
    // Mesma razão do Sinalizar: no celular a gaveta cobre o mapa onde o dedo vai medir.
    if (!measureArmed) closeDrawer()
    onToggleMeasure()
  }

  /** MODO BATALHA: tocar na peça ligada desliga; tocar em outra troca de peça (e liga o Medir, se estava desligado). */
  function escolherFerramenta(peca: FerramentaDeMedida) {
    if (measureArmed && ferramenta === peca) {
      onToggleMeasure()
      return
    }
    onFerramenta?.(peca)
    if (!measureArmed) toggleMeasure()
  }

  function toggleLaser() {
    // Mesma razão: no celular a gaveta cobre o mapa onde o dedo vai apontar.
    if (!laserArmed) closeDrawer()
    onToggleLaser()
  }

  // O personagem editável é o primeiro PRÓPRIO da lista: é quase sempre o
  // único, e "qual dos meus" só faria sentido com uma escolha na tela que
  // ninguém pediu. Ajudante e NPC emprestados nunca são editáveis (o NPC é do mestre).
  const mine = characters.find((character) => character.contrato === undefined && character.emprestada !== true)
  // Centralizar e "Centralizar em mim": o personagem próprio; só com o ajudante, ele.
  const first = mine ?? characters[0]
  const myTokenId = mine?.id ?? null
  const myTokenName = mine?.name ?? ''
  const [nameDraft, setNameDraft] = useState(myTokenName)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  // O nome mandado pelo mestre manda: trocar de personagem, ou o mestre
  // renomear o seu, recarrega o rascunho. Enquanto a pessoa digita nada muda
  // de fora, então não há como o campo ser limpo no meio da frase.
  useEffect(() => {
    setNameDraft(myTokenName)
  }, [myTokenId, myTokenName])

  function applyName() {
    const limpo = nameDraft.trim()
    if (myTokenId === null || limpo === '' || limpo === myTokenName) return
    onRenameToken(myTokenId, limpo)
  }

  function submitName(event: FormEvent<HTMLFormElement>) {
    // Enter num formulário de um campo só recarregaria a página.
    event.preventDefault()
    applyName()
  }

  async function chooseTokenPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Zera o campo ANTES de usar o arquivo: escolher a MESMA foto de novo
    // (depois de um erro, por exemplo) precisa disparar `change` outra vez.
    event.target.value = ''
    if (file === undefined || myTokenId === null) return
    setPhotoError(null)
    setPhotoBusy(true)
    try {
      await onChangeTokenPhoto(myTokenId, file)
    } catch (erro) {
      setPhotoError(erro instanceof Error ? erro.message : 'não deu para usar essa foto')
    } finally {
      setPhotoBusy(false)
    }
  }

  // Barra só com ícones (a da batalha, e fora dela entre 700 e 899 px; T2, 03/12): o primeiro balão espera no
  // ponteiro; aberto um, os vizinhos abrem na hora, sem espera nem movimento, até o ponteiro sair da barra
  // (`data-quente`, player.css). O `data-dica` vai sempre: é o CSS que decide em que largura o balão aparece.
  const balaoTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(balaoTimer.current), [])
  function aquecerOBalao(event: PointerEvent<HTMLDivElement>) {
    const bar = barElRef.current
    if (event.pointerType !== 'mouse' || bar === null || bar.hasAttribute('data-quente') || balaoTimer.current !== 0) return
    if (!(event.target instanceof Element) || event.target.closest('[data-dica]') === null) return
    balaoTimer.current = window.setTimeout(() => {
      balaoTimer.current = 0
      barElRef.current?.setAttribute('data-quente', '')
    }, ESPERA_DO_BALAO_MS)
  }
  function esfriarOBalao() {
    window.clearTimeout(balaoTimer.current)
    balaoTimer.current = 0
    barElRef.current?.removeAttribute('data-quente')
  }

  return (
    <>
      {/* A barra fica FORA do painel: recolhido, ele some e ela continua no
          mesmo lugar (aberto, ela é o cabeçalho dele). Primeiro no DOM: o Tab
          passa por ela antes do conteúdo do painel, na ordem da leitura. */}
      <div
        ref={barElRef}
        className={['pp-bar', open ? null : 'pp-bar--alone', barraDaBatalha ? 'pp-bar--batalha' : null].filter(Boolean).join(' ')}
        onPointerOver={aquecerOBalao}
        onPointerLeave={esfriarOBalao}
      >
        <button
          ref={toggleRef}
          type="button"
          className="pp-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          // O texto visível é "Painel" nos dois estados, para a barra não
          // pular; aberto, o nome diz o que o clique faz (e contém o texto).
          aria-label={open ? 'Fechar painel' : undefined}
          onClick={togglePanel}
        >
          <IconeDoJogador nome="divisa" className="pp-toggle__chevron" />
          Painel
          {chatMention && <UnreadDot />}
        </button>
        {first !== undefined && (
          <button type="button" className="pp-mine" aria-label="Centralizar em mim" data-dica="Centralizar em mim" onClick={(event) => focusToken(first.id, event)}>
            <IconeDoJogador nome="mira" className="pp-mine__icon" />
            {/* Abaixo de 380 px só a mira fica à vista: com a "Ficha" de personagem, a barra passava da tela de 320 (player.css).
                O nome diz o que ela faz: até 27/12/2026 era "Minha ficha", vizinha de "Ficha". */}
            <span className="pp-mine__rotulo">
              Centralizar<span className="pp-mine__em-mim"> em mim</span>
            </span>
          </button>
        )}
        {documentos !== undefined && (
          <button
            type="button"
            className="pp-docs-btn"
            aria-haspopup="dialog"
            aria-expanded={documentos.aberto}
            aria-keyshortcuts="D"
            // O número de novos vai junto do nome: o selo é só de olhar.
            aria-label={documentos.novos === 0 ? 'Documentos' : `Documentos, ${documentos.novos} ${documentos.novos === 1 ? 'documento novo' : 'documentos novos'}`}
            data-dica="Documentos (D)"
            onClick={(event) => documentos.onAbrir(event.detail === 0)}
          >
            <IconeDoJogador nome="documento" className="pp-docs-btn__icon" />
            {/* "DOCS": "Documentos" passava da borda do botão quadrado (pedido do dono, 21/11). */}
            <span className="pp-docs-btn__rotulo">DOCS</span>
            {/* Com o selo de novos, a tecla some (liam juntos como "1 sobre 0"), mas guarda o lugar: o botão não muda de largura. */}
            <kbd className="pp-bag__key" aria-hidden="true" data-sob-o-selo={documentos.novos > 0 ? '' : undefined}>
              D
            </kbd>
            {documentos.novos > 0 && (
              <span className="pp-docs-btn__novo" aria-hidden="true">
                {documentos.novos > NOVOS_NO_SELO_MAX ? `${NOVOS_NO_SELO_MAX}+` : documentos.novos}
              </span>
            )}
          </button>
        )}
        {onOpenFicha !== undefined && (
          <button
            type="button"
            className="pp-ficha-btn"
            aria-haspopup="dialog"
            // "Centralizar em mim", ao lado, centra a câmera no token: o nome diz que esta é a ficha de PERSONAGEM.
            aria-label="Ficha de personagem"
            data-dica="Ficha de personagem"
            onClick={(event) => onOpenFicha(event.detail === 0)}
          >
            <IconeDoJogador nome="ficha" className="pp-ficha-btn__icon" />
            {/* Abaixo de 380 px só o ícone fica à vista, como a bolsa do Inventário (player.css). */}
            <span className="pp-ficha-btn__rotulo">Ficha</span>
          </button>
        )}
      </div>
      <aside
        id={panelId}
        ref={asideRef}
        className={openedByKeyboard ? 'pp-panel pp-panel--teclado' : 'pp-panel'}
        hidden={!open}
        aria-label="Painel do jogador"
      >
        <div className="pp-panel__body">
          <div ref={tabListRef} className="pp-tabs" role="tablist" aria-label="Painel do jogador" onKeyDown={onTabKeyDown}>
            {tabs.map((item) => (
              <button
                key={item.id}
                ref={(el) => {
                  tabButtons.current[item.id] = el
                }}
                type="button"
                role="tab"
                id={`${panelId}-tab-${item.id}`}
                className="pp-tab"
                aria-selected={tab === item.id}
                aria-controls={`${panelId}-panel-${item.id}`}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={(event) => {
                  // `detail` 0 = Enter/Espaço.
                  tabByKeyboard.current = event.detail === 0
                  setTab(item.id)
                }}
              >
                {item.label}
                {item.id === 'chat' && chatMention && <UnreadDot />}
              </button>
            ))}
            <span ref={tabIndicatorRef} className="pp-tabs__ind" aria-hidden="true" />
          </div>

          {/* A aba de jogo fica montada mesmo escondida: o rascunho do nome não se perde ao trocar de aba. */}
          <div role="tabpanel" id={`${panelId}-panel-jogo`} aria-labelledby={`${panelId}-tab-jogo`} className="pp-tabpanel" hidden={tab !== 'jogo'}>
            <section className="pp-section" aria-labelledby={`${panelId}-chars`}>
              <h2 id={`${panelId}-chars`} className="pp-heading">
                Meus personagens
              </h2>
              {characters.length === 0 && elsewhere.length === 0 ? (
                <p className="pp-empty">Nenhum personagem seu no mapa.</p>
              ) : (
                <ul className="pp-list">
                  {characters.map((character) => (
                    <li key={character.id}>
                      <button
                        type="button"
                        className="pp-character"
                        aria-label={`Centralizar em ${character.name}`}
                        onClick={(event) => focusToken(character.id, event)}
                      >
                        <span className="pp-dot" style={{ background: characterColor }} data-inicial={inicialDoNome(character.name)} aria-hidden="true" />
                        <span className="pp-character__name">{character.name}</span>
                      </button>
                      {/* Fora do botão: o aria-label dele cobriria o texto do acordo. */}
                      {character.contrato !== undefined && <p className="pp-character__deal">{loanLabel(character.contrato, formatNoteTime)}</p>}
                      {character.emprestada === true && <p className="pp-character__deal">{LENT_NPC_LABEL}</p>}
                    </li>
                  ))}
                  {/* Fichas dele em outra cena: tocar troca a cena da tela. Só a
                      Sala, nunca a cena — o nome da cena é do mestre. */}
                  {elsewhere.map((item) => (
                    <li key={item.tokenId}>
                      <button
                        type="button"
                        className="pp-character pp-character--away"
                        aria-label={`Olhar por ${item.name}`}
                        onClick={() => lookThrough(item.tokenId)}
                      >
                        <span className="pp-dot pp-dot--away" style={{ color: characterColor }} data-inicial={inicialDoNome(item.name)} aria-hidden="true" />
                        <span className="pp-character__text">
                          <span className="pp-character__name">{item.name}</span>{' '}
                          <span className="pp-character__where">{item.room === '' ? 'Em outro lugar' : `Em outro lugar · ${item.room}`}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {/* No mapa do mundo ela só olha: as peças que tocam o mapa da cena não têm onde agir. */}
              {!noMundo && (
                <>
                  {/* NO MAPA: as quatro peças lado a lado, a ligada vira placa de latão, e uma dica só embaixo. */}
                  <h3 id={`${panelId}-no-mapa`} className="pp-titulo-secao">
                    No mapa
                  </h3>
                  <div className="pp-pecas" role="group" aria-labelledby={`${panelId}-no-mapa`}>
                    <button type="button" className="pp-button pp-peca" aria-pressed={signalArmed} onClick={toggleSignal}>
                      <IconeDoJogador nome="bandeira" />
                      {signalArmed ? 'Toque no mapa…' : 'Sinalizar'}
                    </button>
                    {/* MARCAÇÕES: Marcar destino, Anotar e Deixar marca aqui… num menu só. */}
                    <PlayerMarcacoes
                      destination={
                        onToggleDestination === undefined
                          ? undefined
                          : { armed: destinationArmed, has: hasDestination, onToggle: toggleDestination, onClear: onClearDestination }
                      }
                      note={onToggleNote === undefined ? undefined : { armed: noteArmed, onToggle: toggleNote }}
                      markForm={markForm}
                    />
                    {/* MODO BATALHA: o Medir mora em "Em batalha", com as outras peças de medir. */}
                    {!batalha && (
                      <button type="button" className="pp-button pp-button--toggle pp-peca" aria-pressed={measureArmed} onClick={toggleMeasure}>
                        <IconeDoJogador nome="regua" />
                        Medir
                      </button>
                    )}
                    <button type="button" className="pp-button pp-button--toggle pp-peca" aria-pressed={laserArmed} onClick={toggleLaser}>
                      <IconeDoJogador nome="laser" />
                      Laser
                    </button>
                  </div>
                  {/* EM BATALHA (B6): Medir em blocos, Círculo, Cone e Visão. A dica de baixo é a única das duas fileiras. */}
                  {batalha && (
                    <>
                      <h3 id={`${panelId}-em-batalha`} className="pp-titulo-secao">
                        Em batalha
                      </h3>
                      <div className="pp-pecas" role="group" aria-labelledby={`${panelId}-em-batalha`}>
                        {PECAS_DE_BATALHA.map((peca) => (
                          <button
                            key={peca.ferramenta}
                            type="button"
                            className="pp-button pp-button--toggle pp-peca"
                            aria-pressed={measureArmed && ferramenta === peca.ferramenta}
                            onClick={() => escolherFerramenta(peca.ferramenta)}
                          >
                            <IconeDoJogador nome={peca.icone} />
                            {peca.rotulo}
                          </button>
                        ))}
                      </div>
                      {/* CAMINHO ANDADO (B6): a conta é do mestre; zerar também (decisão 3). */}
                      <p className="pp-andado">
                        Você andou <strong className="pp-andado__total">{textoBlocos(andou)}</strong> nesta batalha.
                        <span className="pp-andado__sub">Conta até o mestre zerar os caminhos.</span>
                      </p>
                    </>
                  )}
                  <p className="pp-dica-acao" aria-live="polite">
                    {mapActionHint({ signal: signalArmed, destination: destinationArmed, note: noteArmed, measure: measureArmed, laser: laserArmed }, batalha ? ferramenta : null)}
                  </p>
                  {/* COMPARTILHAR COM O MESTRE: em batalha sempre à vista; fora dela, junto do Medir ligado. */}
                  {compartilharComMestre !== undefined && (batalha || measureArmed) && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={compartilharComMestre.ligado}
                      className="pp-interruptor"
                      onClick={() => compartilharComMestre.onChange(!compartilharComMestre.ligado)}
                    >
                      <span className="pp-interruptor__trilho" aria-hidden="true">
                        <span className="pp-interruptor__bola" />
                      </span>
                      <span className="pp-interruptor__texto">
                        Compartilhar com o mestre
                        <span className="pp-interruptor__sub">{compartilharComMestre.ligado ? 'O mestre vê o que você mede.' : 'Só você vê o que mede.'}</span>
                      </span>
                    </button>
                  )}
                </>
              )}
              {(mapShare !== undefined || onStepAway !== undefined || mundos.length > 0) && (
                <div className="pp-linhas">
                  {mapShare !== undefined && <PlayerMapShare {...mapShare} />}
                  {mundos.map(({ lugar, rotulo }) => (
                    <div key={lugar} className="pp-linha-acao">
                      <IconeDoJogador nome="mapa" />
                      <button type="button" className="pp-linha-acao__bt" aria-describedby={`${panelId}-mundo-${lugar}`} onClick={() => onAbrirMundo?.(lugar)}>
                        {rotulo}
                      </button>
                      <span id={`${panelId}-mundo-${lugar}`} className="pp-linha-acao__sub">
                        O que o grupo conhece, para olhar daqui.
                      </span>
                    </div>
                  ))}
                  {onStepAway !== undefined && (
                    <div className="pp-linha-acao">
                      <IconeDoJogador nome="relogio" />
                      <button type="button" className="pp-linha-acao__bt" aria-describedby={`${panelId}-volto`} onClick={onStepAway}>
                        Volto já
                      </button>
                      <span id={`${panelId}-volto`} className="pp-linha-acao__sub">
                        Sua ficha fica parada e o mestre sabe que você saiu por um instante.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </section>

            {backpack !== undefined && <PlayerBackpack {...backpack} />}

            {party !== undefined && (
              <section className="pp-section pp-bloco" aria-labelledby={`${panelId}-party`}>
                <h2 id={`${panelId}-party`} className="pp-heading">
                  <MedalhaDaFicha nome="grupo" />
                  Grupo
                </h2>
                {party.length === 0 ? (
                  <p className="pp-empty">Só você na mesa.</p>
                ) : (
                  <ul className="pp-list">
                    {party.map((member) => (
                      <li key={member.playerId} className={`pp-member pp-member--${member.where}`}>
                        <span className="pp-member__dot" aria-hidden="true" />
                        <span className="pp-member__name">{member.name}</span>
                        {/* Espaço de texto entre nome e estado: o flex o ignora no
                            desenho (o `gap` separa), mas quem lê o texto — leitor
                            de tela, busca, cópia — recebe "Bruno aqui", não "Brunoaqui". */}{' '}
                        <span className="pp-member__where">{PARTY_WHERE_LABEL[member.where]}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {mine !== undefined && (
              <section className="pp-section pp-bloco" aria-labelledby={`${panelId}-me`}>
                <h2 id={`${panelId}-me`} className="pp-heading">
                  <MedalhaDaFicha nome="pessoa" />
                  Meu personagem
                </h2>
                <form className="pp-field" onSubmit={submitName}>
                  <label className="pp-label" htmlFor={nameFieldId}>
                    Nome
                  </label>
                  {/* Enter aplica; sair do campo também, para quem clica fora sem apertar nada. */}
                  <input
                    id={nameFieldId}
                    className="pp-input"
                    type="text"
                    value={nameDraft}
                    maxLength={NAME_MAX_LENGTH}
                    onChange={(event) => setNameDraft(event.target.value)}
                    onBlur={applyName}
                  />
                </form>
                <div className="pp-field">
                  <label className="pp-label" htmlFor={photoFieldId}>
                    Foto
                  </label>
                  <input id={photoFieldId} className="pp-file" type="file" accept="image/*" onChange={chooseTokenPhoto} />
                </div>
                {photoBusy && <p className="pp-empty">Preparando a foto…</p>}
                {photoError !== null && (
                  <p className="pp-error" role="alert">
                    {photoError}
                  </p>
                )}
                {/* Esconder é pedido: quem decide é o mestre, e só ele revela de novo. */}
                {hide !== undefined &&
                  (hide.hidden ? (
                    <p className="pp-empty">Escondida: os outros jogadores não veem sua ficha. Só o mestre revela.</p>
                  ) : (
                    <button type="button" className="pp-button" disabled={hide.waiting} onClick={() => hide.onRequest(mine.id)}>
                      {hide.waiting ? 'Aguardando o mestre…' : 'Esconder'}
                    </button>
                  ))}
              </section>
            )}

            <section className="pp-section pp-bloco" aria-labelledby={`${panelId}-vision`}>
              <h2 id={`${panelId}-vision`} className="pp-heading">
                <MedalhaDaFicha nome="olho" />
                Visão
              </h2>
              <div className="pp-field">
                <label htmlFor={brightnessId} className="pp-field__row">
                  <span>Brilho do explorado</span>
                  {/* span, não <output>: <output> tem papel implícito "status" e se confundiria com as mensagens de conexão da página. */}
                  <span className="pp-value">{Math.round(settings.exploredBrightness * 100)}%</span>
                </label>
                <input
                  id={brightnessId}
                  className="pp-range"
                  type="range"
                  min={EXPLORED_BRIGHTNESS_MIN}
                  max={EXPLORED_BRIGHTNESS_MAX}
                  step={EXPLORED_BRIGHTNESS_STEP}
                  value={settings.exploredBrightness}
                  onChange={changeBrightness}
                />
              </div>
              <CaixaDaGrade ligada={settings.showGrid} doMestre={gradeDoMestre} onMudar={(showGrid) => onSettingsChange({ ...settings, showGrid })} />
              <label className="pp-check">
                <input type="checkbox" checked={settings.showNames} onChange={(e) => onSettingsChange({ ...settings, showNames: e.target.checked })} />
                <span>Nomes</span>
              </label>
              <label className="pp-check">
                <input
                  type="checkbox"
                  checked={followsOwnToken(settings)}
                  onChange={(e) => onSettingsChange({ ...settings, followOwnToken: e.target.checked })}
                />
                <span>Câmera segue minha ficha</span>
              </label>
              <label className="pp-check">
                <input
                  type="checkbox"
                  checked={efeitosDoMapaLigados(settings)}
                  onChange={(e) => onSettingsChange({ ...settings, mapEffects: e.target.checked })}
                />
                <span>Efeitos do mapa</span>
              </label>
              <label className="pp-check">
                <input
                  type="checkbox"
                  checked={efeitosDoCorpoLigados(settings)}
                  onChange={(e) => onSettingsChange({ ...settings, corpoNaTela: e.target.checked })}
                />
                <span>Efeitos do corpo (vida baixa, veneno, bêbado)</span>
              </label>
              <EscolhaDeMovimento onde="navegador" />
            </section>
            {/* No pé da aba: sair é a última coisa que se faz na mesa. */}
            {onSignOut !== undefined && <SignOutButton onSignOut={onSignOut} />}
          </div>

          <div
            role="tabpanel"
            id={`${panelId}-panel-lugares`}
            aria-labelledby={`${panelId}-tab-lugares`}
            className="pp-tabpanel"
            hidden={tab !== 'lugares'}
          >
            {/* Só montado à vista: as miniaturas não se redesenham a cada passo da ficha com a aba fechada. */}
            {tab === 'lugares' && (
              <>
                <PlayerPlacesTab pins={pins} places={places} currentPlace={currentPlace} names={placeNames} onFocusPin={focusPin} onRename={onRenamePlace} />
                {/* MINHAS PISTAS, por lugar: o que ele leu em cada mapa, junto dos lugares. */}
                <section className="pp-section" aria-labelledby={`${panelId}-clues`}>
                  <h2 id={`${panelId}-clues`} ref={tituloDasPistas} className="pp-heading">
                    Minhas pistas
                  </h2>
                  <PlayerCluesByPlace clues={clues} colecoes={colecoes} places={places} currentPlace={currentPlace} names={placeNames} onOpen={onOpenClue} />
                </section>
              </>
            )}
          </div>

          {/* Montada mesmo escondida, como a aba Jogo: o dado e a quantidade escolhidos ficam para a próxima rolagem.
              O resultado vem do host, na lista de rolagens sobre o mapa, igual para a mesa inteira. Na GAVETA essa
              lista sai de cena junto com o resto do mapa, e a mesma lista aparece aqui embaixo (player.css,
              `.pp-dados-rolagens`). Na coluna do notebook também: a do mapa sai sozinha depois de uns segundos. */}
          {onRollDice !== undefined && (
            <div role="tabpanel" id={`${panelId}-panel-dados`} aria-labelledby={`${panelId}-tab-dados`} className="pp-tabpanel" hidden={tab !== 'dados'}>
              <section className="pp-section">
                <DiceForm onRoll={(request, reservada) => (reservada ? onRollDice(request, true) : onRollDice(request))} allowSoMestre />
                {diceRolls.length > 0 && <DiceFeed rolls={diceRolls} className="pp-dados-rolagens" />}
              </section>
            </div>
          )}

          {/* Montada mesmo escondida, como a aba Jogo: o rascunho e o canal escolhido ficam para quando ele voltar. */}
          {chat !== undefined && (
            <div role="tabpanel" id={`${panelId}-panel-chat`} aria-labelledby={`${panelId}-tab-chat`} className="pp-tabpanel" hidden={tab !== 'chat'}>
              <PlayerChat {...chat} party={party} visible={chatAVista} />
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
