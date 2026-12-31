import type { EstadoDoGesto } from '../estadoDoGesto'
import { type CloneableEntity, cloneEntity } from '../../../lib/entityClone'
import { seatTokenCenter } from '../../../lib/tokenSize'
import { comFichaPropriaNasCopias } from '../../../stores/fichaPropriaDoToken'
import { useMapStore } from '../../../stores/mapStore'
import type { SnapTargetKind } from '../../grid'
import { snapPointForTarget } from '../../tokenInteraction'
import type { Camera, Point } from '../../world'
import { ALT_CLONE_DRAG_SCREEN_PX } from '../apoioDoCanvas'

/**
 * O APOIO DO GESTO no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o campo
 * de texto no mapa (fechar e as teclas dele), o ponto do mundo a partir da
 * tela, o botão direito que apaga blocos, o encaixe (`snapLigado`,
 * `applySnap`) e a cópia do Alt+arrastar (`startPieceDrag`,
 * `startAltCloneOnceDragging`). Os `let` do texto e da cópia continuam no
 * canvas e chegam por get/set. Saiu do `useEffect` gigante sem mudar o
 * comportamento: `criarApoioDoGesto` roda no mesmo lugar e devolve as funções
 * de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDoApoioDoGesto {
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly camera: Camera
}

export function criarApoioDoGesto(ctx: ContextoDoApoioDoGesto) {

  const endTextEditing = () => {
    ctx.gesto.textEditingId = null
    ctx.gesto.textEditingReplacesAll = false
  }

  /**
   * Enquanto o rótulo recém-criado edita, letra é letra e não atalho.
   * Devolve `true` quando consumiu a tecla — aí `onKeyDown` para ali e
   * `resolveShortcut` nem chega a ser consultado. Devolve `false` quando
   * a tecla não é digitação (ou quando não há mais edição de pé), e a
   * tecla segue o caminho normal de atalho.
   */
  const handleTextEditingKey = (event: KeyboardEvent): boolean => {
    const id = ctx.gesto.textEditingId
    if (id === null) return false

    // O rótulo pode ter sumido debaixo da edição — um Ctrl+Z no meio da
    // digitação desfaz a própria criação. Escrever num id morto seria
    // silêncio puro: a edição morre junto e a tecla volta a valer.
    const label = useMapStore.getState().map.drawings.find((d) => d.id === id)
    if (label === undefined || label.kind !== 'text') {
      endTextEditing()
      return false
    }

    // A edição vale só enquanto o rótulo continua sendo O selecionado. Se
    // a seleção mudou por outro caminho (Ctrl+A, painel de camadas), quem
    // digita não está mais escrevendo nele e a tecla volta a ser atalho.
    const { selection } = useMapStore.getState()
    const primeiro = selection.length === 1 ? selection[0] : undefined
    if (primeiro === undefined || primeiro.kind !== 'drawing' || primeiro.id !== id) {
      endTextEditing()
      return false
    }

    // Ctrl/Cmd seguem globais: Ctrl+Z, Ctrl+S e Ctrl+O valem digitando,
    // como valem dentro de qualquer campo de texto do painel.
    if (event.ctrlKey || event.metaKey) return false

    const escrever = (texto: string) => {
      useMapStore.getState().updateTextLabel(id, { text: texto })
      ctx.gesto.textEditingReplacesAll = false
    }

    // Enter e Escape FECHAM a edição — daí em diante a letra é atalho de
    // novo. São consumidos: o Enter reacionaria o botão da barra que ainda
    // tem o foco, e o Escape largaria a seleção no mesmo gesto em que
    // fecha a edição (dois efeitos numa tecla só).
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault()
      endTextEditing()
      return true
    }

    // Backspace e Delete NÃO podem cair no `deleteSelected`: o selecionado
    // é justamente o rótulo que está sendo escrito, e apagá-lo inteiro no
    // meio da digitação é o pior desfecho possível. Backspace tira a
    // última letra; Delete não tem para onde apagar (não há cursor de
    // texto no mapa) e fica sem efeito, de propósito.
    if (event.key === 'Backspace') {
      event.preventDefault()
      escrever(ctx.gesto.textEditingReplacesAll ? '' : label.text.slice(0, -1))
      return true
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      return true
    }

    // Só tecla que PRODUZ caractere entra no rótulo. `key.length === 1`
    // cobre letra, dígito, pontuação e o espaço (que fora daqui armaria o
    // pan); deixa de fora `ArrowLeft`, `Tab`, `F5` e companhia, que seguem
    // para quem já as tratava.
    if (event.key.length !== 1) return false
    event.preventDefault()
    escrever(ctx.gesto.textEditingReplacesAll ? event.key : label.text + event.key)
    return true
  }

  const toWorldPoint = (globalX: number, globalY: number) => ({
    x: (globalX - ctx.camera.x) / ctx.camera.scale,
    y: (globalY - ctx.camera.y) / ctx.camera.scale,
  })

  /** Com o pincel de blocos o botão direito APAGA (decisão de 15/09/2026):
   *  ali ele não abre menu de porta nem é engolido por ele. */
  const direitoApagaBlocos = (): boolean => {
    const { activeTool, floorShapeKind } = useMapStore.getState()
    return activeTool === 'floor' && floorShapeKind === 'blocos'
  }

  /**
   * `target` escolhe QUAL toggle de `snapTargets` consultar (Token gruda no
   * centro da célula; Parede/Objeto — e todo o resto sem toggle próprio,
   * ver CONTRATO do A4 — grudam no vértice/aresta, via snapPointForTarget).
   * `altKey` INVERTE o resultado desse toggle só neste gesto: Alt segurado
   * desliga o snap se estava ligado, e liga se estava desligado — mesmo
   * padrão de "modificador temporário" que Ctrl já usa pra travar ângulo
   * (constrainToAngleStep). Os dois parâmetros são OBRIGATÓRIOS de
   * propósito (PLANO-FASES.md §5, risco nº 4): assinatura opcional
   * deixaria um call site esquecido compilar limpo e silenciosamente sem
   * snap por alvo nem Alt — obrigatório faz o `tsc --noEmit` listar todo
   * call site que ainda não foi atualizado.
   *
   * `tokenCells` é o lado da ficha em quadrados, e é o ÚNICO parâmetro com
   * default aqui: `1` é exatamente o que todo call site fazia antes de
   * existir escolha de tamanho, então quem não passa nada continua com o
   * comportamento de sempre. Só a ficha de lado PAR muda de regra — ela
   * assenta na linha da grade, não no centro da célula (`seatTokenCenter`,
   * lib/tokenSize.ts), senão um disco de 2 quadrados fica meio fora dos
   * quatro quadrados que deveria cobrir.
   */
  /** O encaixe de `target` neste gesto: a chave do painel, invertida pelo Alt. */
  const snapLigado = (target: SnapTargetKind, altKey: boolean): boolean => {
    const { snapTargets } = useMapStore.getState()
    return altKey ? !snapTargets[target] : snapTargets[target]
  }

  const applySnap = (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells = 1): Point => {
    const { map } = useMapStore.getState()
    if (!snapLigado(target, altKey)) return point
    const snapped = snapPointForTarget(target, map.gridShape, point.x, point.y, gridSize)
    // Só na grade quadrada: hex e triângulo têm centro de célula próprio
    // (`snapToHexGrid`/`triGrid.ts`), e "linha da grade" ali não é a
    // mesma coisa.
    if (map.gridShape !== 'square') return snapped
    return seatTokenCenter(point, snapped, gridSize, tokenCells)
  }

  /**
   * Onda 3, item 13 (Alt+arrastar duplica) — clona `input` com offset
   * ZERO (a cópia nasce exatamente sobre o original), insere no mapa via
   * `insertClonedEntityLive` (SEM histórico — quem fecha o Ctrl+Z é o
   * `commitDragHistory` do pointerup do gesto de arrasto já em
   * andamento, com o snapshot de ANTES desta clonagem) e devolve o id da
   * cópia, pra o chamador arrastar ELA em vez do original.
   *
   * Nota sobre conflito com Alt="inverter snap" (já usado por
   * `applySnap` em todo drag de corpo): os dois significados NÃO se
   * atropelam porque são lidos em momentos diferentes do mesmo gesto —
   * o Alt do POINTERDOWN decide se o arrasto que está para começar
   * duplica ou não (`startPieceDrag`), e esta função roda UMA VEZ, quando o
   * gesto passa da folga de clique; o `event.altKey` que os
   * pointermoves seguintes passam pra `applySnap` continua sendo lido a
   * cada frame, do jeito que já era antes desta fase, sem saber (nem
   * precisar saber) que o gesto começou como uma duplicação. Segurar Alt
   * durante o arrasto inteiro (comum neste tipo de gesto) então tem os
   * dois efeitos ao mesmo tempo — dispara a cópia no início E inverte o
   * snap durante o arrasto — mas nenhum dos dois cancela o outro.
   */
  const cloneForAltDrag = (input: CloneableEntity): string => {
    const cloned = cloneEntity(input, { dx: 0, dy: 0 })
    // Sala: as paredes vinculadas vão junto (senão a cópia sai só com o chão).
    // Parede curva: a cópia traz a curva inteira.
    // Token de NPC: a cópia ganha ficha própria (cada um com a própria vida), sem passo, no Ctrl+Z do gesto.
    comFichaPropriaNasCopias(() => useMapStore.getState().insertClonedEntityLive(cloned, input.kind === 'region' || input.kind === 'wall' ? input.entity.id : undefined))
    return cloned.entity.id
  }

  /**
   * Começa o arrasto da peça clicada. `drag(id)` liga o gesto a ela: o id
   * que o pointermove move e as guias dela. Sem Alt, já com a peça
   * clicada. Com Alt, a peça só ARMA a cópia (`PendingAltClone`), e `drag`
   * roda com o id da cópia quando o gesto passar da folga de clique — até
   * lá não há guia nem passo. `clone` é `null` quando a peça não existe no
   * mapa: aí nem o Alt duplica.
   */
  const startPieceDrag = (
    event: { altKey: boolean; global: Point },
    id: string,
    clone: CloneableEntity | null,
    drag: (draggedId: string) => void,
  ): void => {
    if (event.altKey && clone !== null) {
      ctx.gesto.bodyGuideDrag = null
      ctx.gesto.pendingAltClone = { source: clone, pressScreen: { x: event.global.x, y: event.global.y }, drag }
      return
    }
    drag(id)
  }

  /**
   * O passo de um arrasto com a cópia do Alt ainda armada: dentro da folga
   * de clique ainda é Alt+CLIQUE e o passo não anda (`false`); além dela, a
   * cópia nasce exatamente sobre a original e o gesto segue com ela
   * (`true`). Sem cópia armada, o passo segue sempre.
   */
  const startAltCloneOnceDragging = (screen: Point): boolean => {
    const pending = ctx.gesto.pendingAltClone
    if (pending === null) return true
    if (Math.hypot(screen.x - pending.pressScreen.x, screen.y - pending.pressScreen.y) < ALT_CLONE_DRAG_SCREEN_PX) return false
    ctx.gesto.pendingAltClone = null
    pending.drag(cloneForAltDrag(pending.source))
    return true
  }
  return { endTextEditing, handleTextEditingKey, toWorldPoint, direitoApagaBlocos, snapLigado, applySnap, startPieceDrag, startAltCloneOnceDragging }
}
