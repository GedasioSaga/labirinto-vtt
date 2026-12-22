import type { KeyboardEvent } from 'react'
import { novaAgenda, type AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { focoDeixaDesfazerGlobal } from '../../lib/keymap'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useDesfazerDaAgendaStore, type PassoDaAgenda } from '../../stores/desfazerDaAgendaStore'
import { useToastStore } from '../../stores/toastStore'

export interface ComoGravar {
  /** Ver `PassoDaAgenda.arrasto`. */
  arrasto?: string
  /** Roda com a agenda nova já na mesa e devolve os avisos que pôs na Caixa. */
  aoGravar?: () => readonly string[]
}

export interface DesfazerDaAgendaNaTela {
  /** O passo que o Desfazer volta agora; `null` = nada a desfazer. */
  passo: PassoDaAgenda | null
  /** Grava a agenda e guarda o passo. `rotulo` é o que o botão diz depois de "Desfazer". */
  gravar(depois: AgendaDaCampanha, rotulo: string, como?: ComoGravar): void
  desfazer(): void
  /** O Ctrl+Z com o foco na Agenda: roda `voltar` só quando há o que desfazer. */
  aoTeclar(evento: KeyboardEvent<HTMLElement>, voltar: () => void): void
}

const periodoDeAgora = () => periodoDaSessao(useAdventureStore.getState())

/** Toda mudança da Agenda passa por aqui, para poder voltar. */
export function useDesfazerDaAgenda(agenda: AgendaDaCampanha | undefined, onChange: (agenda: AgendaDaCampanha) => void): DesfazerDaAgendaNaTela {
  const ultimo = useDesfazerDaAgendaStore((estado) => estado.passos.at(-1))
  const passo = ultimo !== undefined && ultimo.depois === agenda ? ultimo : null

  const gravar = (depois: AgendaDaCampanha, rotulo: string, { arrasto, aoGravar }: ComoGravar = {}) => {
    if (depois === agenda) return
    const periodoAntes = periodoDeAgora()
    onChange(depois)
    const periodoDepois = periodoDeAgora()
    const avisos = aoGravar?.() ?? []
    useDesfazerDaAgendaStore.getState().guardar({ antes: agenda ?? novaAgenda(), depois, periodoAntes, periodoDepois, rotulo, avisos, ...(arrasto === undefined ? {} : { arrasto }) })
  }

  const desfazer = () => {
    if (passo === null) return
    useDesfazerDaAgendaStore.getState().tirarOUltimo()
    for (const aviso of passo.avisos) useToastStore.getState().dismiss(aviso)
    onChange(passo.antes)
    // Quando a hora manda na luz, a agenda já trouxe o período dela. Sem isso, quem o devolve é o passo que o mudou.
    const horaManda = passo.antes.calendario?.mudaALuz === true
    if (!horaManda && passo.periodoAntes !== passo.periodoDepois && periodoDeAgora() === passo.periodoDepois) useAdventureStore.getState().setPeriodo(passo.periodoAntes)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLElement>, voltar: () => void) => {
    const ehCtrlZ = (evento.ctrlKey || evento.metaKey) && !evento.shiftKey && !evento.altKey && evento.key.toLowerCase() === 'z'
    if (passo === null || !ehCtrlZ) return
    const alvo = evento.target
    // A janela do editor mora num portal: a tecla dela sobe até aqui pelo React, mas não é da Agenda.
    if (!(alvo instanceof HTMLElement) || !evento.currentTarget.contains(alvo)) return
    // Num campo de texto o Ctrl+Z é do campo. Fora dele, e só com algo a desfazer aqui, não chega ao mapa.
    if (!focoDeixaDesfazerGlobal(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
    evento.preventDefault()
    evento.stopPropagation()
    voltar()
  }

  return { passo, gravar, desfazer, aoTeclar }
}

/** O botão. Sem nada a desfazer ele fica, apagado: sumir faria o mês pular debaixo do ponteiro no primeiro clique do relógio. */
export function DesfazerDaAgenda({ passo, onDesfazer }: { passo: PassoDaAgenda | null; onDesfazer(): void }) {
  if (passo === null) {
    return (
      <button type="button" className="lb-btn lb-btn--ghost lb-agenda__desfazer" disabled>
        Nada a desfazer
      </button>
    )
  }
  return (
    <button
      type="button"
      className="lb-btn lb-btn--ghost lb-agenda__desfazer"
      title={`Desfazer: ${passo.rotulo}. Volta a hora, a luz e os eventos (ou Ctrl+Z com o foco na Agenda). O alarme que já soou e a esteira que já andou ficam.`}
      onClick={onDesfazer}
    >
      Desfazer: {passo.rotulo}
    </button>
  )
}
