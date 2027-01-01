import { paredeDoGesto } from '../../../lib/abrirVao'
import { avisarCamadaTravada } from '../../../lib/avisoCamadaTravada'
import { camadaTravada, gestoNoPino } from '../../../lib/camadas/trava'
import { camadaTravadaNoPiso, trilhoNoClique } from '../../../lib/pisoEmEdicao'
import { findDoorAt, findSelectableAt } from '../../../lib/selectionHitTest'
import { EMPTY_SELECTION, type SelectionItem } from '../../../lib/selectionModel'
import { useMapStore } from '../../../stores/mapStore'
import { WALL_GESTURE_HIT_TOLERANCE } from '../../wallGesture'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O CLIQUE DIREITO NO MAPA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação):
 * o `contextmenu` nunca deixa abrir o menu do navegador; abre o menu da ficha,
 * o da seleção ou o da porta, e no pincel de blocos não abre nada (lá o botão
 * direito apaga). Anota no canvas o que
 * abriu, para o menu da parede (`ligarMenuDaParede`) ceder. Saiu do `useEffect`
 * gigante sem mudar o comportamento; o que ele usava do closure chega pelo
 * `ContextoDoPonteiro`. Teste: `PixiCanvas.menuDaParede.test.tsx` e
 * `PixiCanvas.objetos.test.tsx`.
 */
export function cliqueDireitoNoMapa(ctx: ContextoDoPonteiro, event: MouseEvent): void {
  ctx.gesto.portaDoCliqueDireito = null
  ctx.gesto.tokenDoCliqueDireito = false
  ctx.gesto.selecaoDoCliqueDireito = false
  // Caça 12/11 (E1): no palco o menu do navegador nunca abre (no app
  // instalado seria o do WebView, com "Atualizar" recarregando a mesa).
  // O menu da parede, ouvinte ao lado, não olha `defaultPrevented`.
  event.preventDefault()
  if (ctx.direitoApagaBlocos()) return
  const rect = ctx.el.getBoundingClientRect()
  const local = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  const ponto = ctx.toWorldPoint(local.x, local.y)
  // Token com menu sob o ponteiro (o de jogador: Congelar, Enviar
  // mensagem…), que o App monta. Ele fica por cima da porta e da parede
  // que cobre, então ganha delas.
  const token = ctx.tokenComMenuEm(ponto)
  if (token !== null) {
    event.preventDefault()
    ctx.gesto.tokenDoCliqueDireito = true
    ctx.menuDoTokenRef.current?.abrir(token.id, local.x, local.y)
    return
  }
  // Porta sob o ponteiro, com QUALQUER ferramenta na mão: abre o menu
  // da porta (DoorContextMenu) no lugar do menu do navegador. O
  // `pointerdown` do mesmo botão já saiu sem deixar a ferramenta agir.
  const porta = findDoorAt(ctx.doPisoEmEdicao(useMapStore.getState().map), ponto)
  if (porta === null) {
    // Em cima do que está selecionado (fatia 8 das camadas): "Mover para camada" da seleção inteira.
    if (!ctx.cliqueNaSelecao(ponto)) {
      // LIGAR FICHA (09/11/2026): botão direito num token fora da seleção o seleciona (o mesmo
      // alvo do clique de selecionar) e abre o menu dele, com "Ligar ficha ›". No OBJETO
      // (12/11/2026), o mesmo, com "Pôr por cima / por baixo": vale com a ferramenta Objeto,
      // cujo botão direito não seleciona no `pointerdown`; o grupo vem junto, como no clique.
      const estado = useMapStore.getState()
      // Caça 12/11 (E1): o `pointerdown` do direito não seleciona mais nada. Com o
      // Selecionar (e o Pino, no pino) quem escolhe o alvo é este ouvinte, o mesmo do
      // clique esquerdo: escada, luz, desenho e o pino abrem o menu como antes, sem arrasto.
      const comSelecionar = estado.activeTool === 'select'
      if (comSelecionar || estado.activeTool === 'pin') {
        const pino = ctx.pinAt(estado.map, ponto)
        if (pino) {
          const gesto = gestoNoPino(estado.map, pino)
          if (gesto.tipo === 'barrado') {
            avisarCamadaTravada(gesto.camada)
            return
          }
          estado.setSelectedPin(pino.id)
          ctx.gesto.selecaoDoCliqueDireito = true
          ctx.setMenuDaSelecao({ x: local.x, y: local.y })
          return
        }
      }
      // CIDADE (P45): o direito no telhado pega a casa, como o esquerdo. Quem mexe nela é o cartão.
      if (comSelecionar && (ctx.gestoDoBairro.telhadoNaSeta(ponto) || ctx.gestoDoBairro.pecaNaSeta(ponto))) {
        if (camadaTravada(estado.map, 'telhados') !== null) avisarCamadaTravada('telhados')
        else {
          // A casa é escolha exclusiva: solta o mesmo que o clique esquerdo solta (`soltar.ts`).
          if (estado.selection.length > 0) estado.setSelection(EMPTY_SELECTION)
          if (estado.selectedPinId !== null) estado.setSelectedPin(null)
          if (estado.selectedConcealZoneId !== null) estado.setSelectedConcealZone(null)
          ctx.gestoDoBairro.escolherNaSeta(ponto)
        }
        return
      }
      // O trilho por cima da sala, como no clique esquerdo.
      const trilho = comSelecionar ? trilhoNoClique(estado.map, estado.pisoAtivo, ponto, ctx.pinosNoToque(estado.map)) : null
      const alvo: SelectionItem | null = trilho !== null ? { kind: trilho.kind, id: trilho.id } : findSelectableAt(ctx.clickSelectMap(estado.map), ponto, ctx.pinosNoToque(estado.map))
      if (alvo === null || alvo.kind === 'wall') return
      if (alvo.kind !== 'token' && alvo.kind !== 'prop' && !comSelecionar) return
      // A PAREDE ganha do objeto que a cobre (armadura encostada, parede em cima de píer ou
      // tapete): na folga do menu dela, este ouvinte sai sem selecionar e quem abre é o
      // "Abrir vão / Desabar" de `ligarMenuDaParede`, logo abaixo. Fora da parede, o objeto.
      if (alvo.kind !== 'token' && paredeDoGesto(ctx.doPisoEmEdicao(estado.map), ponto, WALL_GESTURE_HIT_TOLERANCE / ctx.camera.scale) !== null) return
      // Camada travada: o direito, como o esquerdo, não pega o que está embaixo dela.
      if (comSelecionar && camadaTravadaNoPiso(estado.map, estado.pisoAtivo, ponto, ctx.pinosNoToque(estado.map)) !== null) return
      estado.setSelection(alvo.kind === 'token' ? [{ kind: 'token', id: alvo.id }] : ctx.selectionOnClick(estado.map, { kind: alvo.kind, id: alvo.id }))
    }
    event.preventDefault()
    ctx.gesto.selecaoDoCliqueDireito = true
    ctx.setMenuDaSelecao({ x: local.x, y: local.y })
    return
  }
  event.preventDefault()
  ctx.gesto.portaDoCliqueDireito = porta
  ctx.setDoorMenu({ wallId: porta.id, x: local.x, y: local.y })
}
