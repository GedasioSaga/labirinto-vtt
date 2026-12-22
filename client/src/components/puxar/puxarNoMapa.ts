/**
 * PUXAR A TELA (22/12/2026, item 36), a escolha do ponto: arma o próximo clique no mapa e conta ao mestre quem foi e
 * quem ficou. Os textos moram aqui, num lugar só, para a ficha, o aviso no mapa e o resultado falarem igual.
 */
import { isPointInsideMap } from '../../lib/pointActions'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { usePuxarTelaStore } from '../../stores/puxarTelaStore'
import { useToastStore } from '../../stores/toastStore'

/** Quem armou o clique: só a ficha "Puxar a tela" e o aviso dela respondem por esta escolha. */
export const DONO_DA_PUXADA = 'mesa:puxar'

export interface ResultadoDaPuxada {
  puxados: number
  /** Os nomes de quem está noutra cena e por isso não foi puxado. */
  emOutraCena: string[]
}

/** `null` = a sala não está aberta. */
export type PuxarParaOPonto = (x: number, y: number, casas?: number) => ResultadoDaPuxada | null

export const AVISO_DA_PUXADA = 'Clique no ponto para onde levar a tela de todos'
const FORA_DO_MAPA = 'Esse ponto fica fora do mapa. Clique dentro dele.'
const SEM_SALA = 'A mesa online está fechada: não há tela para puxar.'

/** "Puxei 3 jogadores. Bia está em outra cena." */
export function resultadoDaPuxada({ puxados, emOutraCena }: ResultadoDaPuxada): string {
  const quantos = puxados === 0 ? 'Não há jogador nesta cena para puxar.' : `Puxei ${puxados === 1 ? '1 jogador' : `${puxados} jogadores`}.`
  if (emOutraCena.length === 0) return quantos
  const nomes = emOutraCena.length === 1 ? emOutraCena.join('') : `${emOutraCena.slice(0, -1).join(', ')} e ${emOutraCena.slice(-1).join('')}`
  return `${quantos} ${nomes} ${emOutraCena.length === 1 ? 'está' : 'estão'} em outra cena.`
}

/** Só desarma o que esta ficha armou: outra ferramenta pode ter pegado o clique depois. */
export function desarmarAPuxada(): void {
  const { escolha, desarmar } = useEscolhaNoMapaStore.getState()
  if (escolha?.dono === DONO_DA_PUXADA) desarmar()
}

/** Arma o clique no mapa; o clique puxa e desarma (fora do mapa, avisa e continua armado). */
export function armarAPuxada(onPuxar: PuxarParaOPonto): void {
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DA_PUXADA,
    aoEscolher: ({ x, y }) => {
      const avisar = useToastStore.getState().push
      if (!isPointInsideMap(useMapStore.getState().map, x, y)) {
        avisar('info', FORA_DO_MAPA)
        return
      }
      desarmarAPuxada()
      // A força é lida na hora do clique: mexer na barra com a escolha armada já vale.
      const { aproximar, casas } = usePuxarTelaStore.getState()
      const resultado = onPuxar(x, y, aproximar ? casas : undefined)
      avisar('info', resultado === null ? SEM_SALA : resultadoDaPuxada(resultado))
    },
  })
}
