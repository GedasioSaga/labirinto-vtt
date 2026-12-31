/** Fatia da store do mapa: a ATMOSFERA da cena (`types/mapa/atmosfera.ts`), com desfazer. A conta é de `regras/atmosfera/mudar.ts`. */
import type { AtmosferaPorHora } from '../../types/mapa/atmosfera'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaAtmosfera {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto do controle deslizante num passo só. `undefined` de volta tira o campo do mapa. */
  mudarAtmosfera: (mudanca: (antes: AtmosferaPorHora | undefined) => AtmosferaPorHora | undefined, juntar?: string) => void
}

export function criarFatiaDaAtmosfera({ passoSeMudou }: ContextoDaStore): AcoesDaAtmosfera {
  return {
    mudarAtmosfera: (mudanca, juntar) => passoSeMudou((m) => comCampoDoMapa(m, 'atmosfera', mudanca(m.atmosfera)), juntar),
  }
}
