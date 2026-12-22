/** Fatia da store do mapa: o TELHADO e a COPA por cima de quem anda (`types/mapa/coberturas.ts`), com desfazer. */
import { comMudancaNasCoberturas, type MudancaDasCoberturas } from '../../regras/coberturas'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDasCoberturas {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto do controle num passo só. O mesmo valor não cria passo. */
  mudarCoberturas: (mudanca: MudancaDasCoberturas, juntar?: string) => void
}

export function criarFatiaDasCoberturas({ passoSeMudou }: ContextoDaStore): AcoesDasCoberturas {
  return { mudarCoberturas: (mudanca, juntar) => passoSeMudou((m) => comCampoDoMapa(m, 'coberturas', comMudancaNasCoberturas(m.coberturas, mudanca)), juntar) }
}
