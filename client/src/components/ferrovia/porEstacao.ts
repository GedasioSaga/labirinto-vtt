/** Armar o próximo clique no mapa para pôr uma estação na linha, ou mudar uma de lugar (28/12/2026). */
import { estacaoNoClique, longeDaPonta, nomeDaProximaEstacao } from '../../lib/estacoesNosTrilhos'
import { ALCANCE_DO_CLIQUE, ESPERA_NA_ESTACAO, TETO_DE_ESTACOES } from '../../regras/ferrovia/estacao'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Estacao } from '../../types/mapa/estacoes'

export const DONO_DA_ESTACAO = 'estacao-do-trem'

function armar(trilhoId: string, aoAchar: (onde: Pick<Estacao, 'trilho' | 'pos' | 'lado'>) => void): void {
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DA_ESTACAO,
    aoEscolher: (ponto) => {
      const { trilhos, grid } = useMapStore.getState().map
      const trilho = trilhos?.find((t) => t.id === trilhoId)
      const onde = trilho === undefined ? null : estacaoNoClique(trilho, ponto, grid)
      // Longe da linha a escolha continua armada, como a do trem.
      if (trilho !== undefined && onde === null) {
        useToastStore.getState().push('info', `Clique a até ${ALCANCE_DO_CLIQUE} casas da linha escolhida.`)
        return
      }
      useEscolhaNoMapaStore.getState().desarmar()
      if (onde !== null) aoAchar(onde)
    },
  })
}

/** A estação num lugar em que a plataforma dela cabe inteira na linha, com o aviso ao mestre quando isso a tira de onde ele a pôs. */
export function ondeAPlataformaCabe(estacao: Estacao): Estacao {
  const { trilhos, grid } = useMapStore.getState().map
  const la = longeDaPonta(estacao, trilhos, grid)
  if (la === null) return estacao
  useToastStore.getState().push('info', `A estação ficou a ${la.casas} casas da ponta, para o trem caber nela.`, undefined, { chave: 'estacao-na-ponta' })
  return { ...estacao, ...la.onde }
}

/** `aoPor`: a estação já está no mapa. */
export function armarNovaEstacao(trilhoId: string, aoPor: (id: string) => void): void {
  armar(trilhoId, (onde) => {
    const { map, porEstacao } = useMapStore.getState()
    const id = `estacao_${crypto.randomUUID()}`
    if (porEstacao(ondeAPlataformaCabe({ id, nome: nomeDaProximaEstacao(map.estacoes), ...onde, esperaS: ESPERA_NA_ESTACAO.fabrica }))) aoPor(id)
    else useToastStore.getState().push('info', `Cabem até ${TETO_DE_ESTACOES} estações por cena.`)
  })
}

export function armarMudancaDaEstacao({ id, trilho }: Estacao): void {
  armar(trilho, (onde) => {
    const { map, mudarEstacao } = useMapStore.getState()
    const agora = map.estacoes?.find((e) => e.id === id)
    if (agora === undefined) return
    const nova = ondeAPlataformaCabe({ ...agora, ...onde })
    mudarEstacao(id, () => nova)
  })
}
