/** Fatia da store do mapa: a EDIÇÃO EM MASSA dos itens selecionados (`lib/edicaoEmMassa/mudarVarios.ts`), com desfazer. */
import { destravarNoPiso, mudarVarios } from '../../lib/edicaoEmMassa/mudarVarios'
import type { SelectionKind } from '../../types/tools'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaEdicaoEmMassa {
  /** `null` = a cor de fábrica. Arrastar no seletor de cor é um passo só do Ctrl+Z. */
  mudarCorDosVarios: (cor: string | null) => void
  /** Em volta do centro de cada item. */
  mudarTamanhoDosVarios: (fator: number) => void
  travarOsVarios: (travado: boolean) => void
  destravarTodosDoPiso: (tipo: SelectionKind) => void
}

export function criarFatiaDaEdicaoEmMassa({ get, passoSeMudou }: ContextoDaStore): AcoesDaEdicaoEmMassa {
  return {
    mudarCorDosVarios: (cor) => {
      const { selection } = get()
      passoSeMudou((m) => mudarVarios(m, selection, { tipo: 'cor', cor }), 'varios-cor')
    },
    mudarTamanhoDosVarios: (fator) => {
      const { selection } = get()
      passoSeMudou((m) => mudarVarios(m, selection, { tipo: 'tamanho', fator }))
    },
    travarOsVarios: (travado) => {
      const { selection } = get()
      passoSeMudou((m) => mudarVarios(m, selection, { tipo: 'cadeado', travado }))
    },
    destravarTodosDoPiso: (tipo) => {
      const { pisoAtivo } = get()
      passoSeMudou((m) => destravarNoPiso(m, tipo, pisoAtivo))
    },
  }
}
