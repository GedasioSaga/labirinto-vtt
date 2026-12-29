// Sessão do jogador (`main.tsx`), 2º bloco de hooks: o menu do toque longo, a aura da ficha, as anotações,
// o caminho do "Andar até aqui", o zoom, a aba do andar, o aperto de mão e a reconexão.

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { SessionProps, PointMenuState } from './tipos'
import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { NO_PERSONAL_NOTES, HANDSHAKE_DEADLINE_MS } from './constantes'
import type { FocusPointRequest } from '../PlayerView'
import { type PersonalNote, removePersonalNote, notesOnMap } from '../personalNotes'
import { mapaParaAndarDaFicha } from '../../regras/movimento/paredes'
import { mapaParaPlanejar } from '../objetosLembrados'
import { passagemNoCaminho } from '../../lib/cliqueParaAndar'
import { findKnownPath } from '../../lib/knownPath'
import { type PreparoDoCaminho, criarPreparoDoCaminho } from '../../lib/preparoDoCaminho'
import { type ZoomStepRequest, NO_ZOOM_STEP, type ZoomLimits, type ZoomDirection } from '../playerZoom'
import { chamadoDaBatalha } from '../chamadoDaBatalha'
import { useScreenWakeLock } from '../screenWakeLock'
import { escapeDisarmsMeasure } from '../playerMeasure'

type EntradaDeUsarMenusNotasECaminho = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'state' | 'vistaDBT' | 'measureArmed' | 'laserArmed' | 'destinationArmed' | 'setMeasureArmed' | 'setLaserArmed' | 'setDestinationArmed'> & Pick<SessionProps, 'connection'>

/** "Leve a câmera até este ponto". `extra` é do mestre que puxa a tela (22/12/2026, item 36): o zoom, a volta e o deslizar. */
export type FocarNoPonto = (x: number, y: number, extra?: Pick<FocusPointRequest, 'mostrarPx' | 'camera' | 'suave'>) => void

/**
 * Os hooks do `Session` logo depois do `openMarkId`, na mesma ordem de antes.
 */
export function usarMenusNotasECaminho(ctx: EntradaDeUsarMenusNotasECaminho) {
  const { state, connection, vistaDBT, measureArmed, laserArmed, destinationArmed, setMeasureArmed, setLaserArmed, setDestinationArmed } = ctx
  /** Menu do toque longo (ações no ponto e "Andar até aqui"); `null` = fechado. */
  const [pointMenu, setPointMenu] = useState<PointMenuState | null>(null)
  const closePointMenu = useCallback(() => setPointMenu(null), [])
  /** AURA DA FICHA: o menu do botão direito (ou do toque longo) na própria ficha, em px da janela; `null` = fechado. */
  const [menuDaFicha, setMenuDaFicha] = useState<{ tokenId: string; screenX: number; screenY: number; sceneEpoch: number } | null>(null)
  const fecharMenuDaFicha = useCallback(() => setMenuDaFicha(null), [])
  /** CLICAR PARA ANDAR: o toque de agora começou com o menu do toque longo aberto (ele só fecha o menu). */
  const cliqueFechouMenu = useRef(false)
  /** A última ficha dele que ele arrastou: é ela que anda no clique (o NPC emprestado, se foi ele). */
  const ultimaFichaArrastada = useRef<string | null>(null)
  /**
   * MINHAS NOTAS de todas as cenas: a lista que o host guarda para ELE
   * (`mynotes.book`) e devolve em qualquer cena, ao recarregar e na sessão
   * seguinte. Nenhum colega a recebe.
   */
  const personalNotes = state.myNotes ?? NO_PERSONAL_NOTES
  /** "Anotar" ligado: o próximo toque no mapa marca onde vai a nota. */
  const [noteArmed, setNoteArmed] = useState(false)
  /** Ponto já tocado, esperando o texto no cartão; `null` = cartão fechado. */
  const [noteDraft, setNoteDraft] = useState<{ mapId: string; x: number; y: number } | null>(null)
  /**
   * Pedido de câmera para um PONTO conhecido da aba Lugares. O `seq` que cresce junto garante que o
   * toque mais novo é o que move a câmera, mesmo no mesmo ponto.
   */
  const [pointFocus, setPointFocus] = useState<FocusPointRequest | null>(null)
  const focusOnPoint = useCallback<FocarNoPonto>((x, y, extra) => {
    setPointFocus((current) => ({ ...extra, x, y, seq: (current?.seq ?? 0) + 1 }))
  }, [])
  const changePersonalNotes = useCallback(
    (change: (notes: readonly PersonalNote[]) => readonly PersonalNote[]) => {
      // Lida da conexão, não do render: duas mudanças no mesmo tique não perdem a primeira.
      const current = connection.getState().myNotes ?? NO_PERSONAL_NOTES
      const next = change(current)
      if (next !== current) connection.setMyNotes(next)
    },
    [connection],
  )
  const removeNote = useCallback((noteId: string) => changePersonalNotes((notes) => removePersonalNote(notes, noteId)), [changePersonalNotes])
  const cancelNoteDraft = useCallback(() => setNoteDraft(null), [])
  // Outra cena: o ponto e o caminho do menu eram do mapa de antes (e o ponto da nota por escrever também).
  const sceneMapId = state.map?.id
  useEffect(() => {
    setPointMenu(null)
    setNoteDraft(null)
  }, [sceneMapId])
  // Referência estável por cena: a camada do mapa não recebe lista nova a cada snapshot.
  const sceneNotes = useMemo(() => (sceneMapId === undefined ? [] : notesOnMap(personalNotes, sceneMapId)), [personalNotes, sceneMapId])
  /**
   * Trechos até o ponto do menu a partir de onde a ficha ESTÁ agora, só com o
   * que esta tela conhece; `null` = não conhece o caminho. Recalculados a cada
   * mudança do mapa: a caminhada anterior segue com o menu aberto, e um
   * caminho gravado na abertura sairia da esquina de antes — o host recusaria
   * o primeiro trecho com 'wall'.
   */
  const pointMenuLegs = useMemo(() => {
    const map = state.map
    if (pointMenu === null || pointMenu.tokenId === null || map === undefined || state.vision === undefined) return null
    const walker = map.tokens.find((t) => t.id === pointMenu.tokenId)
    if (walker === undefined) return null
    // O mesmo mapa do clique para andar (`planejarCaminhada`): o barranco e o objeto que barra, no piso da ficha,
    // com os objetos que barram já vistos e fora da visão (J5, `mapaParaPlanejar`).
    const mapaQueAnda = mapaParaAndarDaFicha(mapaParaPlanejar(map, state.objetosLembrados), walker)
    return findKnownPath(mapaQueAnda, walker, { x: pointMenu.x, y: pointMenu.y }, { explored: state.explored, vision: state.vision, concealed: state.concealed ?? [] })
  }, [pointMenu, state.map, state.objetosLembrados, state.explored, state.vision, state.concealed])
  /** Sem caminho por causa de uma grade fechada à vista: a frase dela no lugar de "Você não conhece o caminho". */
  const porqueNaoAnda = useMemo(() => {
    const map = state.map
    if (pointMenuLegs !== null || pointMenu === null || pointMenu.tokenId === null || map === undefined || state.vision === undefined) return null
    const walker = map.tokens.find((t) => t.id === pointMenu.tokenId)
    if (walker === undefined) return null
    return passagemNoCaminho(mapaParaPlanejar(map, state.objetosLembrados), walker, { x: pointMenu.x, y: pointMenu.y }, { explored: state.explored, vision: state.vision, concealed: state.concealed ?? [] })
  }, [pointMenuLegs, pointMenu, state.map, state.objetosLembrados, state.explored, state.vision, state.concealed])
  /**
   * A malha do "Andar até aqui" é montada em fatias assim que a cena chega
   * (`lib/preparoDoCaminho.ts`): no mapa grande, montá-la inteira no toque
   * longo seria uma tarefa longa. Abrir ou fechar porta não a refaz, e parede
   * que anda com uma ficha do mestre não a refaz a cada pacote (F4).
   *
   * O mapa é o MESMO das duas consultas (`mapaParaAndarDaFicha`, pela ficha
   * dele): com outra lista de paredes a malha adiantada não serviria a elas.
   */
  const fichasProprias = state.ownTokens
  const objetosLembrados = state.objetosLembrados
  const mapaDoCaminho = useMemo(() => {
    const map = state.map
    if (map === undefined) return undefined
    const propria = map.tokens.find((t) => fichasProprias?.includes(t.id) === true)
    return propria === undefined ? map : mapaParaAndarDaFicha(mapaParaPlanejar(map, objetosLembrados), propria)
  }, [state.map, fichasProprias, objetosLembrados])
  const preparoDoCaminho = useRef<PreparoDoCaminho | null>(null)
  // Criado e parado no mesmo efeito (o StrictMode monta duas vezes); o efeito
  // do mapa, declarado depois, roda em seguida e entrega o mapa atual.
  useEffect(() => {
    const preparo = criarPreparoDoCaminho()
    preparoDoCaminho.current = preparo
    return () => {
      preparo.parar()
      if (preparoDoCaminho.current === preparo) preparoDoCaminho.current = null
    }
  }, [])
  useEffect(() => {
    if (mapaDoCaminho !== undefined) preparoDoCaminho.current?.atualizar(mapaDoCaminho)
  }, [mapaDoCaminho])
  /** Ficha ALHEIA aberta no cartão de ações; `null` = fechado. */
  const [openTokenId, setOpenTokenId] = useState<string | null>(null)
  /** Último toque nos botões + e − (o `PlayerView` aplica o degrau) e o que eles ainda podem fazer. */
  const [zoomStep, setZoomStep] = useState<ZoomStepRequest>(NO_ZOOM_STEP)
  const [zoomLimits, setZoomLimits] = useState<ZoomLimits>({ canZoomIn: true, canZoomOut: true })
  const requestZoomStep = useCallback((direction: ZoomDirection, animate: boolean) => {
    setZoomStep((current) => ({ direction, animate, seq: current.seq + 1 }))
  }, [])
  /** MAPA POR ANDARES: a aba escolhida; `null` = o andar onde ele está (o mapa ao vivo). */
  const [floorTab, setFloorTab] = useState<string | null>(null)
  const currentFloor = state.andares?.atual
  // Mudou de andar (ou saiu do prédio): a tela volta ao mapa ao vivo, onde a ficha dele está.
  // No mesmo render da mudança (padrão "estado derivado"), e não num efeito depois dela: o
  // render do meio desenharia a memória da aba velha já com a chegada nova, e a PlayerView
  // veria a chegada separada da troca de mapa — a volta ao andar ao vivo ficaria sem o véu.
  const [floorOfTab, setFloorOfTab] = useState(currentFloor)
  if (floorOfTab !== currentFloor) {
    setFloorOfTab(currentFloor)
    setFloorTab(null)
  }
  // BATALHA (conserto de 18/11/2026, "às vezes não aparece para reagir"): o menu da vez e a caixa REAÇÃO
  // são do mapa ao vivo e não montam enquanto ele olha a memória de outro andar. Golpe novo esperando a
  // reação dele (ou a vez dele que chega) traz a tela de volta ao andar ao vivo, no mesmo render.
  const chamadoAgora = chamadoDaBatalha(state.batalhaEstado, vistaDBT)
  const [chamadoVisto, setChamadoVisto] = useState(chamadoAgora)
  if (chamadoVisto !== chamadoAgora) {
    setChamadoVisto(chamadoAgora)
    if (chamadoAgora !== '') setFloorTab(null)
  }
  /** Cada "Reconectar" conta uma tentativa nova e reinicia o prazo do aperto de mão. */
  const [attempt, setAttempt] = useState(0)
  const [handshakeOverdue, setHandshakeOverdue] = useState(false)
  const connecting = state.status === 'connecting'
  // TELA NÃO APAGA: dentro da sala (esperando o mestre ou jogando) o celular
  // não apaga a tela; expulso, sala encerrada, erro ou fora da sessão, solta.
  const screenAwake = useScreenWakeLock(state.status === 'waiting' || state.status === 'playing')

  /**
   * "Conectando…" não tinha prazo, e essa era a tela mais cruel do app: o
   * socket ABRE e o mestre pode nunca responder — app travado, porta certa com
   * outro servidor atrás, portal cativo de hotel que aceita o upgrade e engole
   * o resto. Nada disso fecha a conexão, então `playerConnection` fica em
   * `connecting` para sempre e o jogador olha uma frase parada sem erro, sem
   * prazo e sem caminho de volta. O relógio mora aqui, e não no cliente de
   * rede, porque é decisão de tela: quando desistir de esperar e o que
   * oferecer no lugar.
   */
  useEffect(() => {
    setHandshakeOverdue(false)
    if (!connecting) return
    const timer = setTimeout(() => setHandshakeOverdue(true), HANDSHAKE_DEADLINE_MS)
    return () => clearTimeout(timer)
  }, [connecting, attempt])

  // A rede voltou ou a tela acendeu (celular desbloqueado): se a conexão
  // caiu, tenta já — sem esperar a espera crescente da reconexão automática.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') connection.wake()
    }
    const onOnline = () => connection.wake()
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [connection])

  // Escape apaga a medida e desliga o modo. Só escuta com o modo ligado, e
  // nunca dentro de campo de texto (lá o Escape é da edição).
  useEffect(() => {
    if (!measureArmed && !laserArmed && !destinationArmed && !noteArmed) return
    const onKey = (event: KeyboardEvent) => {
      if (!escapeDisarmsMeasure(event.key, event.target)) return
      // Os modos não ficam ligados juntos: o Escape desliga o que estiver.
      setMeasureArmed(false)
      setLaserArmed(false)
      setDestinationArmed(false)
      setNoteArmed(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [measureArmed, laserArmed, destinationArmed, noteArmed])
  return {
    setOpenTokenId, openTokenId, pointMenu, menuDaFicha, ultimaFichaArrastada, floorTab, cliqueFechouMenu, setPointMenu, closePointMenu,
    setMenuDaFicha, sceneNotes, removeNote, noteArmed, setNoteArmed, setNoteDraft, pointFocus, zoomStep, setZoomLimits, focusOnPoint, setFloorTab,
    screenAwake, zoomLimits, requestZoomStep, noteDraft, changePersonalNotes, cancelNoteDraft, pointMenuLegs, porqueNaoAnda, fecharMenuDaFicha, handshakeOverdue,
    setAttempt,
  }
}
