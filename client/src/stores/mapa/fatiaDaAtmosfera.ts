/** Fatia da store do mapa: a ATMOSFERA da cena (`types/mapa/atmosfera.ts`), com desfazer. A conta é de `regras/atmosfera/mudar.ts`. */
import type { AtmosferaPorHora } from '../../types/mapa/atmosfera'
import type { AreaDeRaios } from '../../types/mapa/raiosNaArea'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaAtmosfera {
  /** Um passo do Ctrl+Z; `juntar` une o arrasto do controle deslizante num passo só. `undefined` de volta tira o campo do mapa. */
  mudarAtmosfera: (mudanca: (antes: AtmosferaPorHora | undefined) => AtmosferaPorHora | undefined, juntar?: string) => void
  /** As áreas de raios da cena, com o mesmo desfazer. Lista vazia tira o campo do mapa. */
  mudarAreasDeRaios: (mudanca: (antes: readonly AreaDeRaios[]) => readonly AreaDeRaios[], juntar?: string) => void
}

export function criarFatiaDaAtmosfera({ passoSeMudou }: ContextoDaStore): AcoesDaAtmosfera {
  return {
    mudarAtmosfera: (mudanca, juntar) => passoSeMudou((m) => comCampoDoMapa(m, 'atmosfera', mudanca(m.atmosfera)), juntar),
    mudarAreasDeRaios: (mudanca, juntar) =>
      passoSeMudou((m) => {
        const areas = mudanca(m.areasDeRaios ?? [])
        return comCampoDoMapa(m, 'areasDeRaios', areas.length === 0 ? undefined : [...areas])
      }, juntar),
  }
}
