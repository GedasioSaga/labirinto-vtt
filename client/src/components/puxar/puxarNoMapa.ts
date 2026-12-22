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
  /** Quantas TVs ("Tela da mesa") estão ligadas: não são puxadas, e o mestre lê isso. Ausente = nenhuma. */
  telasDaMesa?: number
  /** A janela "Visão de jogador" do próprio mestre: foi junto, ou a ficha dela está noutra cena. Ausente = fechada ou ainda sem mapa. */
  visaoDeJogador?: 'puxada' | 'emOutraCena'
}

/** `null` = nem a sala nem a Visão de jogador estão abertas. */
export type PuxarParaOPonto = (x: number, y: number, casas?: number) => ResultadoDaPuxada | null

export const AVISO_DA_PUXADA = 'Clique no ponto para onde levar a tela de todos os jogadores'
const FORA_DO_MAPA = 'Esse ponto fica fora do mapa. Clique dentro dele.'
const SEM_SALA = 'A mesa online está fechada: não há tela para puxar.'

/** "Puxei 3 jogadores e a Visão de jogador. Bia está em outra cena. A Tela da mesa (TV) fica onde está." */
export function resultadoDaPuxada({ puxados, emOutraCena, telasDaMesa = 0, visaoDeJogador }: ResultadoDaPuxada): string {
  const levados = puxados === 0 ? [] : [puxados === 1 ? '1 jogador' : `${puxados} jogadores`]
  if (visaoDeJogador === 'puxada') levados.push('a Visão de jogador')
  const frases = [levados.length === 0 ? 'Não há jogador nesta cena para puxar.' : `Puxei ${levados.join(' e ')}.`]
  if (emOutraCena.length > 0) {
    const nomes = emOutraCena.length === 1 ? emOutraCena.join('') : `${emOutraCena.slice(0, -1).join(', ')} e ${emOutraCena.slice(-1).join('')}`
    frases.push(`${nomes} ${emOutraCena.length === 1 ? 'está' : 'estão'} em outra cena.`)
  }
  if (visaoDeJogador === 'emOutraCena') frases.push('A Visão de jogador está em outra cena.')
  if (telasDaMesa > 0) frases.push('A Tela da mesa (TV) fica onde está.')
  return frases.join(' ')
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
