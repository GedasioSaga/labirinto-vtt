/** Fatia da store do mapa: o AVISO DE QUE DÁ PARA USAR (`types/mapa/avisoDeUso.ts`), da peça e da cena, com desfazer. */
import { comPecaTrocada, comUsoDoAviso, escolhaParaGravar, semUsosDoAviso } from '../../regras/avisoDeUso'
import type { AvisoDeUso } from '../../types/mapa/avisoDeUso'
import { comCampoDoMapa, mesmoConteudo } from './ajudantes'
import type { ContextoDaStore } from './contexto'
import type { AcionavelDoMapa } from './fatiaDaAutomacao'

export interface AcoesDoAvisoDeUso {
  /** O aviso desta peça; `null` = volta a seguir a cena. `juntar` une o arrasto da cor num passo só. */
  mudarAvisoDeUso: (acionavel: AcionavelDoMapa, aviso: AvisoDeUso | null, juntar?: string) => void
  /** O aviso de todas as peças com evento desta cena; `null` = desligado (o mapa volta a não ter o campo). */
  mudarAvisosDaCena: (aviso: AvisoDeUso | null, juntar?: string) => void
  /** O aviso que sumiu porque um jogador usou volta a aparecer: nesta peça ou, sem ela, na cena toda. */
  mostrarAvisoDeNovo: (acionavel?: AcionavelDoMapa) => void
}

export function criarFatiaDoAvisoDeUso({ passoSeMudou }: ContextoDaStore): AcoesDoAvisoDeUso {
  return {
    mudarAvisoDeUso: (acionavel, aviso, juntar) =>
      passoSeMudou((map) => {
        const novo = aviso === null ? undefined : escolhaParaGravar(aviso, map.avisosDeUso)
        return comPecaTrocada(map, acionavel, (peca) => {
          if (mesmoConteudo(peca.avisoDeUso, novo)) return peca
          const { avisoDeUso: _antes, ...resto } = peca
          return (novo === undefined ? resto : { ...resto, avisoDeUso: novo }) as typeof peca
        })
      }, juntar),
    mudarAvisosDaCena: (aviso, juntar) => passoSeMudou((map) => comCampoDoMapa(map, 'avisosDeUso', aviso === null || aviso.jeito === 'nada' ? undefined : aviso), juntar),
    mostrarAvisoDeNovo: (acionavel) => passoSeMudou((map) => (acionavel === undefined ? semUsosDoAviso(map) : comUsoDoAviso(map, acionavel, false))),
  }
}
