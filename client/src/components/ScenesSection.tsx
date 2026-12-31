import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { CollapsibleSection } from './CollapsibleSection'
import type { CorteJogador } from '../lib/corteDaTorre'
import { ChevronDownIcon } from './icons'
import { useSoltarNaBarra } from './barraDoMestre/levar'
import { useSceneDrag, type SceneDrag } from './sceneDrag'
import { SceneAlarmControls } from './SceneAlarmControls'
import { sceneTree, SCENE_TRAIL_SEPARATOR, type SceneTreeRow } from '../lib/adventure'
import { matchesSceneSearch, SCENE_FILTER_MIN, sceneSearchWords } from '../lib/sceneSearch'
import { RetratosDaCena, type PessoaNaLinha } from './RetratosDaCena'
import { HojeNaSessao } from './HojeNaSessao'
import { MiniaturaDaCena, useMiniaturasLigadas } from './MiniaturaDaCena'
import { AVISO_FIXADAS_CHEIAS, recentesAVista } from '../lib/cenasFixadas'
import type { SceneListItem } from '../stores/adventureStore'
import { cenasVizinhas, origensDaCena, type AbaloOrigem, type AbaloTextos } from '../lib/abalo'
import { AbaloForm } from './AbaloForm'
import { ComSaida } from './grimorio/ComSaida'
import type { ScenesSectionProps } from './secaoDasCenas/props'
import { planRevealFeedbackText, PlanPanel } from './secaoDasCenas/PainelDaPlanta'
import { useWaitingMinutes, useCollapsedScenes, useRecentScenes } from './secaoDasCenas/memoriaDaLista'
import { noteFeedbackText, abaloFeedbackText, nameTitle, insideCountLabel } from './secaoDasCenas/textos'
import { type SceneMenuItem, type MenuPoint, SceneMenu } from './secaoDasCenas/MenuDaCena'
import { type MoveOption, DeleteConfirm, MoveForm } from './secaoDasCenas/FormulariosDaLinha'
import { levelStyle, placeRowStrip, resetRowStrip } from './secaoDasCenas/PecasDaLinha'
import { RodapeDasCenas } from './secaoDasCenas/RodapeDasCenas'
import { FormularioDoNome } from './secaoDasCenas/FormularioDoNome'
import { TopoDaLista } from './secaoDasCenas/TopoDaLista'
import { ExtrasDaLinha } from './secaoDasCenas/ExtrasDaLinha'
import { teclaNaLista, teclaNoFiltro } from './secaoDasCenas/tecladoDaLista'
import { FormularioDoRecado, NO_PEOPLE, type NoteFormProps } from './secaoDasCenas/FormularioDoRecado'
import { NOTE_MAX_LENGTH } from '../servicos/sessao'
export type { ScenesSectionProps } from './secaoDasCenas/props'
export { planRevealFeedbackText } from './secaoDasCenas/PainelDaPlanta'
export { noteFeedbackText, abaloFeedbackText } from './secaoDasCenas/textos'
export type { AbaloEnvio } from './secaoDasCenas/textos'
export { placeSceneMenu } from './secaoDasCenas/MenuDaCena'

/** Sala fechada: nenhum jogador. Constante para o corte não recalcular a cada render. */
const NO_TOWER_PLAYERS: readonly CorteJogador[] = []

/** Quanto tempo o aviso "Recado enviado…" fica na linha da cena. */
export const NOTE_FEEDBACK_MS = 4000

/**
 * O recado de uma cena (ou de um jogador, no Grupo): `secaoDasCenas/FormularioDoRecado.tsx`.
 * O teto do texto vem do protocolo, que só este arquivo importa (a tela nova não importa a rede).
 */
export function NoteForm(props: NoteFormProps) {
  return <FormularioDoRecado {...props} max={NOTE_MAX_LENGTH} />
}

/** Recuo desenhado até este nível; mais fundo a cena continua na árvore, só não anda mais para a direita (o painel é estreito). */
const MAX_VISUAL_DEPTH = 5

/** Campo aberto na seção: nome da cena nova, ou novo nome da cena aberta. */
type Editing = { kind: 'create' } | { kind: 'rename'; sceneId: string } | null

interface RowPeople {
  people: PessoaNaLinha[]
  pendingRequests: number
}

/** Nenhuma cena fixada (lista estável: os cálculos da lista leem dela). */
const NO_PINNED: readonly string[] = []

/** O que soltar a cena arrastada ali faria: a dica do fantasma, o destaque do destino e a pasta nova. */
interface DropVerdict {
  tone: 'ok' | 'neutro' | 'erro'
  hint: string
  parentId: string | null
}

const DROP_HINT = 'Solte sobre outra cena para pôr dentro dela'

/**
 * "Cenas", no topo da aba Mapa: as cenas da aventura, a aberta destacada
 * (`aria-current`), "+ Nova cena", renomear e a "Visão geral" (miniaturas de
 * todas as cenas com as fichas, `SceneOverview.tsx`).
 *
 * A LINHA DA CENA segue o painel de camadas do Figma e o Explorer do VS Code:
 * nome | info | controles. O nome fica com a largura (o nome inteiro mora no
 * título); a info traz os selos do estado, a espera e a contagem como ícone +
 * número; os controles flutuam sobre o fim da linha e só aparecem no hover e
 * no foco do teclado — na cena aberta têm linha própria, sempre à vista. A
 * linha inteira abre a cena, e a contagem fica FORA do botão do nome, para o
 * nome acessível dele ser só o nome da cena.
 *
 * CENAS EM PASTAS: cena dentro de cena (região > cidade > bairro > casa) vira
 * árvore — recuo e fio claro por nível, seta para recolher (a pasta recolhida
 * soma as bolinhas de quem está dentro), arrastar uma cena sobre outra põe
 * dentro, "Mover para…" na cena aberta, e "Filtrar cenas" com o caminho em
 * cinza. Tudo isso é da lista do mestre: o jogador não recebe nada.
 */
export function ScenesSection({
  scenes,
  onSelect,
  onCreate,
  onCriarMundo,
  onRename,
  people,
  onNote,
  onQuake,
  maps,
  pisoAberto,
  onDuplicate,
  onShift,
  onSetStart,
  onDelete,
  deletionInfo,
  onMove,
  adventureId = null,
  onGoToPoint,
  towerPlayers = NO_TOWER_PLAYERS,
  onFix,
  onAlarm,
  onEndAlarm,
  alarm,
  paused,
  onTogglePause,
  waitingSince,
  onTogglePlanKnown,
  onConfigure,
  players,
  onRevealPlanFor,
  defaultOpen = true,
  onOpenChange,
  pinned = NO_PINNED,
  onTogglePin,
}: ScenesSectionProps) {
  const waiting = useWaitingMinutes(waitingSince)
  const [editing, setEditing] = useState<Editing>(null)
  /** Cena com o menu "…" aberto; `null` = nenhuma. */
  const [menuFor, setMenuFor] = useState<string | null>(null)
  /** Aberto pelo botão direito: o ponto do clique. `null` = aberto pelo "…" (ou pela tecla Menu). */
  const [menuPoint, setMenuPoint] = useState<MenuPoint | null>(null)
  /** Quem recebe o foco quando o menu fecha com Esc ou escolha; `null` = o "…" da linha. */
  const menuReturnRef = useRef<HTMLElement | null>(null)
  /** Aberto numa fixada ou numa recente (Hoje na sessão): quem o menu segue. `null` = a linha da árvore. */
  const [menuLinha, setMenuLinha] = useState<HTMLElement | null>(null)
  /** Cena com a confirmação de apagar aberta; `null` = nenhuma. */
  const [deleting, setDeleting] = useState<string | null>(null)
  /** O "…" de cada cena, pelo id: é para ele que o foco volta. */
  const menuTriggers = useRef(new Map<string, HTMLButtonElement>())
  /** "+ Nova cena": o foco cai nele quando a linha da cena apagada some. */
  const createButtonRef = useRef<HTMLButtonElement | null>(null)
  const menuIdBase = useId()
  const hasSceneMenu =
    // Fixar, Abalo e Planta moram só no menu: com eles, o "…" existe.
    onTogglePin !== undefined ||
    onQuake !== undefined ||
    onTogglePlanKnown !== undefined ||
    onDuplicate !== undefined ||
    onShift !== undefined ||
    onSetStart !== undefined ||
    onDelete !== undefined ||
    deletionInfo !== undefined ||
    onMove !== undefined ||
    scenes.some((scene) => scene.renamable)
  const [draft, setDraft] = useState('')
  // Com uma cena só (mapa solto) não há o que comparar: a vista dela já é o editor.
  const canOverview = maps !== undefined && scenes.length > 1
  /** MINIATURA DO MAPA em cada linha (o desenho da Visão geral): o interruptor no topo da lista liga e desliga, e lembra. */
  const [miniaturasLigadas, setMiniaturasLigadas] = useMiniaturasLigadas()
  const showThumbs = canOverview && miniaturasLigadas
  /** Nome para os jogadores no renomear; o criar não pergunta (a cena nasce sem). */
  const [publicDraft, setPublicDraft] = useState('')
  /** Cena com o recado aberto; `null` = nenhum. */
  const [noting, setNoting] = useState<string | null>(null)
  /** Cena de origem com o "Abalo" aberto; `null` = nenhuma. O aviso sai no mesmo lugar do recado. */
  const [quaking, setQuaking] = useState<string | null>(null)
  /** Aviso do último recado (ou da última revelação de planta), na linha da cena; some sozinho. */
  const [noteFeedback, setNoteFeedback] = useState<{ sceneId: string; text: string } | null>(null)
  /** Cena com o "Mover para…" aberto; `null` = nenhuma. */
  const [moving, setMoving] = useState<string | null>(null)
  /** Aviso da última mudança de pasta, na linha da cena movida; some sozinho. `ok` acende a linha. */
  const [moveFeedback, setMoveFeedback] = useState<{ sceneId: string; text: string; ok: boolean } | null>(null)
  const [query, setQuery] = useState('')
  /** Cena com o painel de planta aberto; `null` = nenhum. */
  const [planning, setPlanning] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const filterRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)
  /** Quem abriu o campo: o foco volta para ele ao confirmar ou cancelar. */
  const openerRef = useRef<HTMLElement | null>(null)
  const baseId = useId()
  const filterId = `${baseId}-filtro`
  const listId = `${baseId}-lista`
  const { collapsed, toggle, expand } = useCollapsedScenes(adventureId)

  const tree = useMemo(() => sceneTree(scenes), [scenes])
  const rowIndex = useMemo(() => new Map(tree.map((row, index) => [row.entry.id, index])), [tree])
  const hasFolders = tree.some((row) => row.childIds.length > 0)
  const rowOf = (sceneId: string): SceneTreeRow<SceneListItem> | undefined => {
    const index = rowIndex.get(sceneId)
    return index === undefined ? undefined : tree[index]
  }
  const nameOf = (sceneId: string) => rowOf(sceneId)?.entry.name ?? ''
  /** As Salas e os pinos que o "Abalo" oferece como origem. Cena sem mapa aberto (ou sem `maps`): só "sem ponto". */
  const originsOf = (sceneId: string) => {
    const map = maps?.get(sceneId)
    return map === undefined ? [] : origensDaCena(map)
  }
  /** As cenas de fora, da mais de fora para a mais de dentro. */
  const ancestorIdsOf = (sceneId: string): string[] => {
    const chain: string[] = []
    let parent = rowOf(sceneId)?.parentId ?? null
    while (parent !== null) {
      chain.unshift(parent)
      parent = rowOf(parent)?.parentId ?? null
    }
    return chain
  }
  const trailOf = (sceneId: string) => ancestorIdsOf(sceneId).map(nameOf)
  /** A pasta e tudo o que ela tem dentro são linhas seguidas da árvore: [início, fim). */
  const subtreeEnd = (index: number): number => {
    let end = index + 1
    while (end < tree.length && tree[end].depth > tree[index].depth) end += 1
    return end
  }
  const isInside = (sceneId: string, folderId: string) => ancestorIdsOf(sceneId).includes(folderId)

  /** Abre ou fecha a pasta. Fechar leva junto o recado ou o "Mover para…" aberto numa cena lá de dentro. */
  const toggleFolder = (folderId: string) => {
    if (!collapsed.has(folderId)) {
      if (noting !== null && isInside(noting, folderId)) setNoting(null)
      if (quaking !== null && isInside(quaking, folderId)) setQuaking(null)
      if (moving !== null && isInside(moving, folderId)) setMoving(null)
    }
    toggle(folderId)
  }

  const showFilter = scenes.length >= SCENE_FILTER_MIN
  const words = showFilter ? sceneSearchWords(query) : []
  const filtering = words.length > 0
  const visibleRows: SceneTreeRow<SceneListItem>[] = []
  if (filtering) {
    for (const row of tree) if (matchesSceneSearch(words, row.entry.name, trailOf(row.entry.id))) visibleRows.push(row)
  } else {
    // Dentro de uma pasta recolhida, pula até a próxima linha do mesmo nível.
    let hiddenBelow: number | null = null
    for (const row of tree) {
      if (hiddenBelow !== null && row.depth > hiddenBelow) continue
      hiddenBelow = null
      visibleRows.push(row)
      if (row.childIds.length > 0 && collapsed.has(row.entry.id)) hiddenBelow = row.depth
    }
  }
  /** Com filtro digitado, a cena que o Enter do campo abre: a primeira achada que abre. */
  const enterTarget = filtering ? (visibleRows.find((row) => row.entry.available) ?? null) : null
  const trimmedQuery = query.trim()
  const filterSummary = !filtering
    ? ''
    : visibleRows.length === 0
      ? `Nenhuma cena com “${trimmedQuery}”. Tente só o começo do nome.`
      : `${visibleRows.length} de ${scenes.length} ${scenes.length === 1 ? 'cena' : 'cenas'}`

  const verdictFor = (current: SceneDrag): DropVerdict => {
    const target = current.target
    const neutral = (hint: string): DropVerdict => ({ tone: 'neutro', hint, parentId: null })
    if (target === null) return neutral(DROP_HINT)
    const parentId = rowOf(current.sceneId)?.parentId ?? null
    if (target.kind === 'raiz') return parentId === null ? neutral('Já está no primeiro nível') : { tone: 'ok', hint: 'No primeiro nível', parentId: null }
    if (target.sceneId === current.sceneId) return neutral(DROP_HINT)
    if (isInside(target.sceneId, current.sceneId)) {
      return { tone: 'erro', hint: `Não dá: ${nameOf(target.sceneId)} está dentro de ${nameOf(current.sceneId)}`, parentId: null }
    }
    if (target.sceneId === parentId) return neutral(`Já está dentro de ${nameOf(target.sceneId)}`)
    return { tone: 'ok', hint: `Dentro de ${nameOf(target.sceneId)}`, parentId: target.sceneId }
  }

  /** Muda a pasta e mostra onde a cena foi parar: a pasta de destino abre, e a linha avisa. */
  const applyMove = (sceneId: string, parentId: string | null) => {
    const name = nameOf(sceneId)
    if (onMove === undefined || !onMove(sceneId, parentId)) {
      setMoveFeedback({ sceneId, text: `Não deu para mover ${name}.`, ok: false })
      return
    }
    if (parentId !== null) expand([...ancestorIdsOf(parentId), parentId])
    setMoveFeedback({
      sceneId,
      text: parentId === null ? `${name} voltou ao primeiro nível.` : `${name} agora está dentro de ${nameOf(parentId)}.`,
      ok: true,
    })
  }

  const drag = useSceneDrag((sceneId, target) => {
    const verdict = verdictFor({ sceneId, target })
    if (verdict.tone === 'ok') applyMove(sceneId, verdict.parentId)
    else if (verdict.tone === 'erro') setMoveFeedback({ sceneId, text: `${verdict.hint}.`, ok: false })
  })
  const dragging = drag.drag
  const verdict = dragging === null ? null : verdictFor(dragging)
  // Soltar a cena numa casa da barra de atalhos do mestre (`components/barraDoMestre/`).
  const dicaDaBarra = useSoltarNaBarra(dragging === null ? null : { nome: nameOf(dragging.sceneId), acao: { tipo: 'cena', cenaId: dragging.sceneId } })
  const draggedHasParent = dragging !== null && (rowOf(dragging.sceneId)?.parentId ?? null) !== null

  const activeId = scenes.find((scene) => scene.active)?.id ?? null
  const recent = useRecentScenes(adventureId, activeId)
  const pinnedSet = new Set(pinned)
  /**
   * HOJE NA SESSÃO, no topo: com o "Fixar no topo" à mão (aventura) e uma lista que
   * já pede filtro, ou com alguma fixada. Lista curta cabe inteira à vista.
   */
  const pinnedRows = pinned.flatMap((id) => {
    const entry = rowOf(id)?.entry
    return entry === undefined ? [] : [entry]
  })
  const showToday = onTogglePin !== undefined && (showFilter || pinnedRows.length > 0)
  const recentRows = showToday
    ? recentesAVista(recent, pinned, activeId, new Set(rowIndex.keys())).flatMap((id) => {
        const entry = rowOf(id)?.entry
        return entry === undefined ? [] : [entry]
      })
    : []
  /** O "Fixar no topo" do menu: a sexta não entra, e a linha diz por quê. */
  const togglePin = (sceneId: string) => {
    if (onTogglePin?.(sceneId) === 'cheia') setNoteFeedback({ sceneId, text: AVISO_FIXADAS_CHEIAS })
  }
  const revealedActive = useRef(activeId)
  // A cena aberta mudou (lista, pino de viagem, Voltar): as pastas de fora dela
  // abrem, para a linha destacada estar à vista. Na montagem não: quem fechou
  // a pasta da cena aberta e trocou de aba acha a lista como deixou.
  useEffect(() => {
    if (activeId === revealedActive.current) return
    revealedActive.current = activeId
    if (activeId !== null) expand(ancestorIdsOf(activeId))
  }, [activeId])

  useEffect(() => {
    if (editing === null) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [editing])

  useEffect(() => {
    if (noteFeedback === null) return
    const timer = setTimeout(() => setNoteFeedback(null), NOTE_FEEDBACK_MS)
    return () => clearTimeout(timer)
  }, [noteFeedback])

  useEffect(() => {
    if (moveFeedback === null) return
    if (moveFeedback.ok) {
      // A cena foi parar em outro ponto da lista (dentro de outra pasta): ela fica à vista.
      const row = Array.from(listRef.current?.children ?? []).find((li) => li instanceof HTMLElement && li.dataset.cenaId === moveFeedback.sceneId)
      row?.scrollIntoView?.({ block: 'nearest' })
    }
    const timer = setTimeout(() => setMoveFeedback(null), NOTE_FEEDBACK_MS)
    return () => clearTimeout(timer)
  }, [moveFeedback])

  const rememberOpener = () => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }

  /** Depois do render: o botão que abriu pode ter sido trocado de lugar. */
  const refocusOpener = () => {
    const opener = openerRef.current
    openerRef.current = null
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus()
    })
  }

  /** `opener`: quem recebe o foco de volta. Vindo do menu, é o "…" (o item do menu some ao fechar). */
  const startEditing = (next: NonNullable<Editing>, initial: string, initialPublic = '', opener?: HTMLElement | null) => {
    if (opener === undefined) rememberOpener()
    else openerRef.current = opener
    setNoting(null)
    setQuaking(null)
    setMoving(null)
    setPlanning(null)
    setDraft(initial)
    setPublicDraft(initialPublic)
    setEditing(next)
  }

  const startNote = (sceneId: string) => {
    rememberOpener()
    setEditing(null)
    setMoving(null)
    setPlanning(null)
    setQuaking(null)
    setNoteFeedback(null)
    setNoting(sceneId)
  }

  const startQuake = (sceneId: string, opener: HTMLElement | null) => {
    openerRef.current = opener
    setEditing(null)
    setMoving(null)
    setNoting(null)
    setPlanning(null)
    setNoteFeedback(null)
    setQuaking(sceneId)
  }

  const startMove = (sceneId: string, opener?: HTMLElement | null) => {
    if (opener === undefined) rememberOpener()
    else openerRef.current = opener
    setEditing(null)
    setNoting(null)
    setQuaking(null)
    setMoveFeedback(null)
    setMoving(sceneId)
  }

  const startPlan = (sceneId: string, opener: HTMLElement | null) => {
    openerRef.current = opener
    setEditing(null)
    setNoting(null)
    setQuaking(null)
    setNoteFeedback(null)
    setPlanning(sceneId)
  }

  const closePlan = () => {
    setPlanning(null)
    const opener = openerRef.current
    openerRef.current = null
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus()
    })
  }

  const revealPlan = (sceneId: string, playerIds: string[]) => {
    const granted = onRevealPlanFor?.(sceneId, playerIds) ?? null
    setNoteFeedback({ sceneId, text: planRevealFeedbackText(granted) })
    closePlan()
  }

  const sendNote = (sceneId: string, text: string, playerIds?: string[]) => {
    // Sem escolha, a chamada de antes (cena inteira), sem o terceiro argumento.
    const sent = (playerIds === undefined ? onNote?.(sceneId, text) : onNote?.(sceneId, text, playerIds)) ?? null
    setNoteFeedback({ sceneId, text: noteFeedbackText(sent) })
    closeNote()
  }

  /** Um envio só: as vizinhas saem da árvore desta lista (a mesma pasta, a de fora e as de dentro). */
  const sendQuake = (sceneId: string, origem: AbaloOrigem, textos: AbaloTextos) => {
    const porFaixa = onQuake?.(origem, textos, [...cenasVizinhas(scenes, sceneId)]) ?? null
    setNoteFeedback({ sceneId, text: abaloFeedbackText(porFaixa) })
    closeQuake()
  }

  const closeQuake = () => {
    setQuaking(null)
    refocusOpener()
  }

  const close = () => {
    setEditing(null)
    refocusOpener()
  }

  const closeNote = () => {
    setNoting(null)
    refocusOpener()
  }

  const closeMove = () => {
    setMoving(null)
    refocusOpener()
  }

  const focusTrigger = (sceneId: string) => {
    const focus = () => {
      const trigger = menuTriggers.current.get(sceneId)
      if (trigger?.isConnected) trigger.focus()
      else createButtonRef.current?.focus()
    }
    focus()
    // De novo depois do render: Subir/Descer mudam a linha de lugar, e o
    // navegador tira o foco de um nó que é movido.
    requestAnimationFrame(focus)
  }

  const closeMenu = (focus: boolean) => {
    const sceneId = menuFor
    const back = menuReturnRef.current
    menuReturnRef.current = null
    setMenuFor(null)
    if (!focus || sceneId === null) return
    // Aberto pelo botão direito, o foco volta ao nome da cena (onde estava), não ao "…" escondido.
    if (back === null) {
      focusTrigger(sceneId)
      return
    }
    const refocus = () => {
      if (back.isConnected) back.focus()
      else focusTrigger(sceneId)
    }
    refocus()
    requestAnimationFrame(refocus)
  }

  /** Abre o menu da cena: pelo "…" (`point` nulo) ou pelo botão direito, no ponto do clique. */
  const openMenu = (sceneId: string, point: MenuPoint | null, returnTo: HTMLElement | null, linha: HTMLElement | null = null) => {
    setDeleting(null)
    setMenuPoint(point)
    setMenuLinha(linha)
    menuReturnRef.current = returnTo
    setMenuFor(sceneId)
  }

  const cancelDelete = () => {
    const sceneId = deleting
    setDeleting(null)
    if (sceneId !== null) focusTrigger(sceneId)
  }

  const confirmDelete = (sceneId: string) => {
    setDeleting(null)
    onDelete?.(sceneId)
    // A linha some: o foco vai para "+ Nova cena", que fica sempre montado.
    createButtonRef.current?.focus()
  }

  const menuItems = (row: SceneTreeRow<SceneListItem>): SceneMenuItem[] => {
    const scene = row.entry
    // Subir/Descer andam entre as irmãs (mesma pasta): a ponta que esmaece é a da pasta.
    const siblings = tree.filter((candidate) => candidate.parentId === row.parentId)
    const first = siblings[0]?.entry.id === scene.id
    const last = siblings[siblings.length - 1]?.entry.id === scene.id
    const andClose = (run: () => void) => () => {
      closeMenu(true)
      run()
    }
    // Renomear e Mover abrem um campo: o foco vai para ele e, ao fechar, volta ao
    // "…" — ou, aberto pelo botão direito, para onde ele estava (o nome da cena),
    // não para o "…" escondido.
    const trigger = menuTriggers.current.get(scene.id) ?? null
    const toForm = (run: (opener: HTMLElement | null) => void) => () => {
      const back = menuReturnRef.current
      menuReturnRef.current = null
      setMenuFor(null)
      run(back ?? trigger)
    }
    return [
      {
        label: 'Renomear…',
        disabled: !scene.renamable,
        onSelect: toForm((opener) => startEditing({ kind: 'rename', sceneId: scene.id }, scene.name, scene.publicName, opener)),
      },
      { label: 'Mover para…', disabled: onMove === undefined, onSelect: toForm((opener) => startMove(scene.id, opener)) },
      // HOJE NA SESSÃO: só com aventura (o mapa solto não tem o bloco).
      ...(onTogglePin === undefined
        ? []
        : [{ label: pinnedSet.has(scene.id) ? 'Tirar do topo' : 'Fixar no topo', disabled: false, onSelect: andClose(() => togglePin(scene.id)) }]),
      // ABALO e PLANTA saíram da faixa do hover (ela cobria o nome): abrem o formulário na linha, e o foco volta ao "…".
      ...(onQuake === undefined ? [] : [{ label: 'Abalo…', disabled: !scene.available, onSelect: toForm((opener) => startQuake(scene.id, opener)) }]),
      ...(onTogglePlanKnown === undefined ? [] : [{ label: 'Mostrar a planta aos jogadores…', disabled: false, onSelect: toForm((opener) => startPlan(scene.id, opener)) }]),
      { label: 'Duplicar', disabled: onDuplicate === undefined || !scene.available, onSelect: andClose(() => onDuplicate?.(scene.id)) },
      { label: 'Subir', disabled: onShift === undefined || first, onSelect: andClose(() => onShift?.(scene.id, -1)) },
      { label: 'Descer', disabled: onShift === undefined || last, onSelect: andClose(() => onShift?.(scene.id, 1)) },
      // A que já é a inicial esmaece: definir de novo não mudaria nada.
      {
        label: scene.start === true ? 'É a cena inicial' : 'Definir como cena inicial',
        disabled: onSetStart === undefined || scene.start === true,
        onSelect: andClose(() => onSetStart?.(scene.id)),
      },
      {
        label: 'Apagar cena…',
        // A última cena não se apaga: a aventura sem cena nenhuma não abre.
        disabled: onDelete === undefined || deletionInfo === undefined || scenes.length <= 1,
        onSelect: () => {
          setMenuFor(null)
          setEditing(null)
          setNoting(null)
          setMoving(null)
          setDeleting(scene.id)
        },
      },
    ]
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editing === null) return
    if (editing.kind === 'create') onCreate(draft)
    else onRename(editing.sceneId, draft, publicDraft)
    close()
  }

  // Esc em QUALQUER dos dois campos fecha o formulário.
  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return
    // Esc fecha o campo sem criar nem renomear; não pode chegar ao canvas (Esc lá troca a ferramenta).
    event.preventDefault()
    event.stopPropagation()
    close()
  }

  /** Tecla que a lista ou o filtro usou não segue para o mapa: seta lá empurra o objeto selecionado, Esc larga a seleção. */
  const consume = (event: KeyboardEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
  }

  /** Os nomes que as setas alcançam: cena cujo arquivo sumiu tem o nome desligado e fica de fora. */
  const nameButtons = (): HTMLButtonElement[] =>
    Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-cena-nome]') ?? []).filter((button) => !button.disabled)
  const nameButtonOf = (sceneId: string) => nameButtons().find((button) => button.dataset.cenaNome === sceneId)

  const onFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    teclaNoFiltro(event, { nameButtons, consume, enterTarget, onSelect, query, setQuery })

  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) =>
    teclaNaLista(event, { nameButtons, nameButtonOf, consume, rowOf, filtering, collapsed, toggleFolder, filterRef })

  /** Só o nome e o corpo da linha pegam a cena: os outros botões, o recado e o "Mover para…" são de quem está neles. */
  const onRowPointerDown = (sceneId: string, event: ReactPointerEvent<HTMLLIElement>) => {
    if (onMove === undefined || sceneId === '' || !(event.target instanceof Element)) return
    if (event.target.closest('form, input, textarea, select') !== null) return
    const button = event.target.closest('button')
    if (button !== null && !button.classList.contains('lb-cenas__nome')) return
    drag.begin(sceneId, event)
  }

  /**
   * Botão direito na linha (ou a tecla Menu / Shift+F10 com o nome em foco):
   * abre o mesmo menu do "…". Campo de texto aberto na linha fica com o menu
   * do navegador (copiar e colar).
   */
  const onRowContextMenu = (sceneId: string, event: ReactMouseEvent<HTMLLIElement>) => {
    if (!hasSceneMenu || sceneId === '' || !(event.target instanceof Element)) return
    if (event.target.closest('form, input, textarea, select, [role="menu"]') !== null) return
    event.preventDefault()
    const row = event.currentTarget
    const box = row.getBoundingClientRect()
    // A tecla Menu / Shift+F10 não traz um ponto dentro da linha: aí o menu abre junto do "…".
    const inside = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom
    const name = row.querySelector<HTMLButtonElement>('button[data-cena-nome]')
    const focused = document.activeElement instanceof HTMLElement && row.contains(document.activeElement) ? document.activeElement : null
    openMenu(sceneId, inside ? { x: event.clientX, y: event.clientY } : null, focused ?? (name !== null && !name.disabled ? name : null))
  }

  /**
   * Botão direito numa fixada ou numa recente (Hoje na sessão): o mesmo menu da
   * cena, no ponto do clique, seguindo a linha de onde saiu. O menu e os campos
   * dele (Renomear, Mover…) moram na linha da árvore: a pasta de fora abre.
   */
  const onTodayContextMenu = (sceneId: string, event: ReactMouseEvent<HTMLElement>) => {
    if (!hasSceneMenu || rowOf(sceneId) === undefined) return
    event.preventDefault()
    const origin = event.currentTarget
    const box = origin.getBoundingClientRect()
    const inside = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom
    const button = origin instanceof HTMLButtonElement ? origin : origin.querySelector<HTMLButtonElement>('.lb-cenas__nome')
    expand(ancestorIdsOf(sceneId))
    openMenu(sceneId, inside ? { x: event.clientX, y: event.clientY } : null, button !== null && !button.disabled ? button : null, origin)
  }

  /** A linha da cena: o que ela mostra a mais quando é uma pasta recolhida. */
  const peopleOf = (index: number, collapsedFolder: boolean): RowPeople | null => {
    const row = tree[index]
    const own = people?.get(row.entry.id)
    const list: PessoaNaLinha[] = own === undefined ? [] : [...own.people]
    let pendingRequests = own?.pendingRequests ?? 0
    if (collapsedFolder) {
      for (const inner of tree.slice(index + 1, subtreeEnd(index))) {
        const here = people?.get(inner.entry.id)
        if (here === undefined) continue
        for (const person of here.people) list.push({ ...person, where: inner.entry.name })
        pendingRequests += here.pendingRequests
      }
    }
    return list.length > 0 || pendingRequests > 0 ? { people: list, pendingRequests } : null
  }

  const moveOptionsFor = (sceneId: string): MoveOption[] => {
    const start = rowIndex.get(sceneId) ?? -1
    const end = start < 0 ? start : subtreeEnd(start)
    return tree
      .filter((_row, index) => index < start || index >= end)
      .map((row) => ({ id: row.entry.id, label: [...trailOf(row.entry.id), row.entry.name].join(SCENE_TRAIL_SEPARATOR) }))
  }

  /** O rótulo do renomear diz qual cena: "Novo nome de Taverna – adega". */
  const renameLabel = (sceneId: string) => `Novo nome de ${rowOf(sceneId)?.entry.name ?? 'cena'}`

  /**
   * O campo de criar (no pé da lista) e o de renomear (na própria linha da
   * cena, onde o mestre clicou: abrir no pé rolava a lista até lá).
   */
  const editForm = (label: string) =>
    editing === null ? null : (
      <FormularioDoNome
        label={label}
        editing={editing}
        submit={submit}
        inputRef={inputRef}
        draft={draft}
        setDraft={setDraft}
        publicDraft={publicDraft}
        setPublicDraft={setPublicDraft}
        onInputKeyDown={onInputKeyDown}
        close={close}
      />
    )

  return (
    <CollapsibleSection id="scenes" title="Cenas" defaultOpen={defaultOpen} contagem={scenes.length} onOpenChange={onOpenChange}>
      <TopoDaLista
        canOverview={canOverview}
        miniaturasLigadas={miniaturasLigadas}
        setMiniaturasLigadas={setMiniaturasLigadas}
        showFilter={showFilter}
        filterId={filterId}
        filterRef={filterRef}
        query={query}
        setQuery={setQuery}
        listId={listId}
        onFilterKeyDown={onFilterKeyDown}
        filterSummary={filterSummary}
      />
      {showToday && !filtering && (
        <>
          <HojeNaSessao
            fixadas={pinnedRows}
            recentes={recentRows}
            genteDe={(sceneId) => {
              const here = people?.get(sceneId)
              return here === undefined || (here.people.length === 0 && here.pendingRequests === 0) ? null : here
            }}
            onSelect={onSelect}
            onTirar={togglePin}
            onMenu={onTodayContextMenu}
          />
          <p className="lb-cenas__sobrancelha" aria-hidden="true">
            Todas as cenas
          </p>
        </>
      )}
      <ul
        ref={listRef}
        id={listId}
        className={showThumbs ? 'lb-cenas lb-cenas--mini' : 'lb-cenas'}
        aria-label="Cenas da aventura"
        // A linha com o mouse, o foco ou o menu sobe acima de todas (main.css).
        style={{ '--lb-cenas-total': String(visibleRows.length + 1) } as CSSProperties}
        onKeyDown={onListKeyDown}
      >
        {visibleRows.map((row, position) => {
          const scene = row.entry
          const index = rowIndex.get(scene.id) ?? 0
          const isFolder = !filtering && row.childIds.length > 0
          const collapsedFolder = isFolder && collapsed.has(scene.id)
          const here = peopleOf(index, collapsedFolder)
          const trail = filtering ? trailOf(scene.id) : []
          const pathId = `${baseId}-caminho-${index}`
          const menuId = `${menuIdBase}-menu-${index}`
          const menuOpen = menuFor === scene.id
          const depth = filtering ? 0 : Math.min(row.depth, MAX_VISUAL_DEPTH)
          const targeted = dragging?.target?.kind === 'cena' && dragging.target.sceneId === scene.id
          const alvo = targeted && verdict !== null ? (verdict.tone === 'ok' ? 'dentro' : verdict.tone === 'erro' ? 'invalido' : undefined) : undefined
          // A cena aberta está escondida nesta pasta recolhida: a borda da pasta avisa.
          const guardsActive = collapsedFolder && tree.slice(index + 1, subtreeEnd(index)).some((inner) => inner.entry.active)
          const classes = [
            'lb-cenas__item',
            scene.active ? 'lb-cenas__item--ativa' : '',
            depth > 0 ? 'lb-cenas__item--dentro' : '',
            guardsActive ? 'lb-cenas__item--guarda-ativa' : '',
          ]
            .filter((name) => name !== '')
            .join(' ')
          const isPaused = paused?.has(scene.id) === true
          const minutesWaiting = waiting.get(scene.id)
          return (
            <li
              key={scene.id || 'cena-solta'}
              className={classes}
              style={levelStyle(depth, visibleRows.length - position)}
              aria-level={row.depth + 1}
              onPointerEnter={(event) => placeRowStrip(event.currentTarget)}
              onPointerLeave={(event) => resetRowStrip(event.currentTarget)}
              onFocus={(event) => placeRowStrip(event.currentTarget)}
              onBlur={(event) => resetRowStrip(event.currentTarget)}
              data-cena-id={scene.id === '' ? undefined : scene.id}
              data-arrastando={dragging?.sceneId === scene.id ? 'true' : undefined}
              data-alvo={alvo}
              data-movida={moveFeedback?.ok === true && moveFeedback.sceneId === scene.id ? 'true' : undefined}
              data-enter={enterTarget?.entry.id === scene.id ? 'true' : undefined}
              onPointerDown={(event) => onRowPointerDown(scene.id, event)}
              onContextMenu={(event) => onRowContextMenu(scene.id, event)}
            >
              <div className="lb-cenas__linha">
                {hasFolders &&
                  !filtering &&
                  (isFolder ? (
                    // A seta abre e fecha a pasta sem trocar de cena; o nome continua sendo o clique que troca.
                    <button
                      type="button"
                      className="lb-cenas__pasta"
                      data-cena-pasta={scene.id}
                      aria-expanded={!collapsedFolder}
                      aria-label={`Cenas dentro de ${scene.name}`}
                      title={collapsedFolder ? insideCountLabel(subtreeEnd(index) - index - 1) : 'Esconder as cenas de dentro'}
                      onClick={() => toggleFolder(scene.id)}
                    >
                      <ChevronDownIcon size={14} />
                    </button>
                  ) : (
                    <span className="lb-cenas__recuo" aria-hidden="true" />
                  ))}
                {/* A cena aberta mostra o andar que o editor mostra, como na Visão geral. */}
                {showThumbs && <MiniaturaDaCena chave={scene.id} map={maps?.get(scene.id)} aberta={scene.active} />}
                <button
                  type="button"
                  className="lb-cenas__nome"
                  data-cena-nome={scene.id}
                  aria-current={scene.active ? 'true' : undefined}
                  aria-describedby={trail.length > 0 ? pathId : undefined}
                  disabled={!scene.available}
                  title={nameTitle(scene, minutesWaiting)}
                  onClick={() => {
                    if (drag.swallowClick()) return
                    onSelect(scene.id)
                  }}
                >
                  {/* Quebra em quantas linhas precisar: o nome nunca corta. */}
                  <span className="lb-cenas__nome-texto">{scene.name}</span>
                </button>
                <ExtrasDaLinha
                  scene={scene}
                  isPaused={isPaused}
                  onTogglePlanKnown={onTogglePlanKnown}
                  minutesWaiting={minutesWaiting}
                  onNote={onNote}
                  noting={noting}
                  closeNote={closeNote}
                  startNote={startNote}
                  onTogglePause={onTogglePause}
                  onConfigure={onConfigure}
                  hasSceneMenu={hasSceneMenu}
                  menuTriggers={menuTriggers}
                  menuOpen={menuOpen}
                  menuLinha={menuLinha}
                  menuId={menuId}
                  setMenuFor={setMenuFor}
                  openMenu={openMenu}
                />
              </div>
              {/* Fechado, o menu ainda sai em 120 ms com os itens de quando fechou (`ComSaida`). */}
              <ComSaida>
                {menuOpen && (
                  <SceneMenu
                    id={menuId}
                    label={`Ações de ${scene.name}`}
                    items={menuItems(row)}
                    trigger={menuLinha === null ? (menuTriggers.current.get(scene.id) ?? null) : null}
                    onClose={closeMenu}
                    ponto={menuPoint}
                    linha={menuLinha}
                  />
                )}
              </ComSaida>
              {trail.length > 0 && (
                <span id={pathId} className="lb-cenas__caminho">
                  {trail.join(SCENE_TRAIL_SEPARATOR)}
                </span>
              )}
              {scene.publicName !== undefined && (
                // O mestre vê, sem abrir o renomear, que nome o selo "Onde estou" mostra.
                <p className="lb-cenas__publico" title='O selo "Onde estou" de quem está nesta cena'>
                  Jogadores leem: {scene.publicName}
                </p>
              )}
              {/* ONDE ESTÁ O GRUPO: retratos e nomes de quem está aqui (na pasta recolhida, também lá dentro). */}
              {here !== null && <RetratosDaCena pessoas={here.people} pedidos={here.pendingRequests} />}
              {editing?.kind === 'rename' && editing.sceneId === scene.id && editForm(renameLabel(scene.id))}
              {deleting === scene.id && deletionInfo !== undefined && (
                <DeleteConfirm sceneName={scene.name} info={deletionInfo(scene.id)} onConfirm={() => confirmDelete(scene.id)} onCancel={cancelDelete} />
              )}
              {onNote !== undefined && noting === scene.id && (
                <NoteForm
                  label={`Recado para quem está em ${scene.name}`}
                  people={people?.get(scene.id)?.people ?? NO_PEOPLE}
                  onSend={(text, playerIds) => sendNote(scene.id, text, playerIds)}
                  onCancel={closeNote}
                />
              )}
              {onQuake !== undefined && quaking === scene.id && (
                <AbaloForm
                  sceneId={scene.id}
                  sceneName={scene.name}
                  origens={originsOf(scene.id)}
                  onSend={(origem, textos) => sendQuake(scene.id, origem, textos)}
                  onCancel={closeQuake}
                />
              )}
              {onMove !== undefined && moving === scene.id && (
                <MoveForm
                  sceneName={scene.name}
                  options={moveOptionsFor(scene.id)}
                  currentParentId={row.parentId}
                  onMove={(parentId) => {
                    applyMove(scene.id, parentId)
                    closeMove()
                  }}
                  onCancel={closeMove}
                />
              )}
              {onTogglePlanKnown !== undefined && planning === scene.id && (
                <PlanPanel
                  scene={scene}
                  onTogglePlanKnown={(known) => onTogglePlanKnown(scene.id, known)}
                  players={players}
                  onReveal={onRevealPlanFor === undefined ? undefined : (ids) => revealPlan(scene.id, ids)}
                  onClose={closePlan}
                />
              )}
              {noteFeedback?.sceneId === scene.id && (
                <p className="lb-cenas__recado-aviso" role="status">
                  {noteFeedback.text}
                </p>
              )}
              {moveFeedback?.sceneId === scene.id && (
                <p className="lb-cenas__recado-aviso" role="status">
                  {moveFeedback.text}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {dragging !== null && draggedHasParent && (
        <div className="lb-cenas__raiz" data-cena-raiz="" data-alvo={dragging.target?.kind === 'raiz' && verdict?.tone === 'ok' ? 'dentro' : undefined}>
          Soltar aqui: primeiro nível
        </div>
      )}
      <RodapeDasCenas
        scenes={scenes}
        tree={tree}
        maps={maps}
        pisoAberto={pisoAberto}
        onGoToPoint={onGoToPoint}
        onFix={onFix}
        onSelect={onSelect}
        onCriarMundo={onCriarMundo}
        towerPlayers={towerPlayers}
        canOverview={canOverview}
        createButtonRef={createButtonRef}
        startEditing={startEditing}
      />
      {editing?.kind === 'create' && editForm('Nome da nova cena')}
      {/* A cena do renomear sumiu da vista (filtro, pasta recolhida): o campo fica aqui, com o nome dela no rótulo. */}
      {editing?.kind === 'rename' && !visibleRows.some((row) => row.entry.id === editing.sceneId) && editForm(renameLabel(editing.sceneId))}
      {dragging !== null &&
        verdict !== null &&
        createPortal(
          // Só o olho precisa dele: o caminho sem arrasto é o "Mover para…".
          <div ref={drag.ghostRef} className="lb-cenas__fantasma" data-tom={verdict.tone} aria-hidden="true">
            <span className="lb-cenas__fantasma-nome">{nameOf(dragging.sceneId)}</span>
            <span className="lb-cenas__fantasma-dica">{dicaDaBarra ?? verdict.hint}</span>
          </div>,
          document.body,
        )}
      {onAlarm !== undefined && onEndAlarm !== undefined && (
        <SceneAlarmControls scenes={scenes} alarm={alarm ?? null} onAlarm={onAlarm} onEndAlarm={onEndAlarm} />
      )}
    </CollapsibleSection>
  )
}
