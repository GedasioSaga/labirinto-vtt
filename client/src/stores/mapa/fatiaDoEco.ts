/** Fatia da store do mapa: o ECO DO MECANISMO (`types/mapa/eco.ts`) da peça que se aciona, com desfazer. */
import { comPecaTrocada } from '../../regras/avisoDeUso'
import { lerEco } from '../../regras/ecoDoMecanismo'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import { mesmoConteudo } from './ajudantes'
import type { ContextoDaStore } from './contexto'
import type { AcionavelDoMapa } from './fatiaDaAutomacao'

export interface AcoesDoEco {
  /** O eco desta peça; `null`, ou desligado sem nada escrito = o mapa volta a não ter o campo. `juntar` une o texto digitado num passo só. */
  mudarEco: (acionavel: AcionavelDoMapa, eco: EcoDoMecanismo | null, juntar?: string) => void
}

export function criarFatiaDoEco({ passoSeMudou }: ContextoDaStore): AcoesDoEco {
  return {
    mudarEco: (acionavel, eco, juntar) =>
      passoSeMudou((map) => {
        const novo = lerEco(eco)
        return comPecaTrocada(map, acionavel, (peca) => {
          if (mesmoConteudo(peca.eco, novo)) return peca
          const { eco: _antes, ...resto } = peca
          return (novo === undefined ? resto : { ...resto, eco: novo }) as typeof peca
        })
      }, juntar),
  }
}
