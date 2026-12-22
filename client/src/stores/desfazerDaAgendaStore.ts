/**
 * O DESFAZER DA AGENDA (22/12/2026, item 44): o clique a mais no relógio volta com tudo o que mudou, a hora, a luz e os eventos
 * que ele marcou como disparados. Os passos moram só na memória e fora do Ctrl+Z do mapa: a agenda é da campanha, e o histórico
 * do mapa é de cada cena. Quem o mostra é `components/calendario/DesfazerDaAgenda.tsx`.
 */
import { create } from 'zustand'
import type { AgendaDaCampanha } from '../lib/agendaDaCampanha'
import type { Periodo } from '../types/map'

const PASSOS_DA_AGENDA_MAX = 20

export interface PassoDaAgenda {
  antes: AgendaDaCampanha
  /** A agenda que o passo deixou na mesa. Se a da mesa já é outra, alguém mexeu nela por fora, e voltar daqui apagaria isso. */
  depois: AgendaDaCampanha
  /** Com a hora mandando na luz, o passo muda também o período da sessão. */
  periodoAntes: Periodo
  periodoDepois: Periodo
  /** O que o botão diz depois de "Desfazer": "era 13h30". */
  rotulo: string
  /** Os avisos que o passo pôs na Caixa: saem junto com ele. */
  avisos: readonly string[]
  /** Mudanças seguidas com a mesma chave são um passo só (o arrasto do claro da lua). */
  arrasto?: string
}

/** Os passos com mais um no fim. */
function comPasso(passos: readonly PassoDaAgenda[], passo: PassoDaAgenda): readonly PassoDaAgenda[] {
  const ultimo = passos.at(-1)
  // A agenda mudou por fora depois do último passo (o período trocado à mão, outra aventura): os de antes já não emendam.
  if (ultimo === undefined || ultimo.depois !== passo.antes) return [passo]
  if (passo.arrasto !== undefined && passo.arrasto === ultimo.arrasto) return [...passos.slice(0, -1), { ...passo, antes: ultimo.antes, periodoAntes: ultimo.periodoAntes }]
  return [...passos, passo].slice(-PASSOS_DA_AGENDA_MAX)
}

interface DesfazerDaAgendaState {
  passos: readonly PassoDaAgenda[]
  guardar(passo: PassoDaAgenda): void
  /** O último passo sai da pilha: quem chama já o tem e o desfaz. */
  tirarOUltimo(): void
}

export const useDesfazerDaAgendaStore = create<DesfazerDaAgendaState>()((set) => ({
  passos: [],
  guardar: (passo) => set(({ passos }) => ({ passos: comPasso(passos, passo) })),
  tirarOUltimo: () => set(({ passos }) => ({ passos: passos.slice(0, -1) })),
}))
