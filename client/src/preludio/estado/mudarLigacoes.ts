import { gravarLigacoes, lerLigacoes, ligacoesVazias } from '../../lib/preparo/ligacoes'
import type { Ligacao } from '../../lib/preparo/tipos'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { avisarMudanca } from '../janela/mudancas'
import { useLigacoes } from './ligacoes'
import { usePreludio } from './preludio'
import { umaPorVezNoApp } from './umaPorVezNoApp'

const TRAVADO = 'O Prelúdio está gravando uma importação ou uma cópia restaurada. A ligação pode ser criada quando terminar.'

/** Por que as ligações não podem ser gravadas agora; `null` = podem. */
export function useBloqueioDasLigacoes(): string | null {
  const travado = usePreludio((estado) => estado.travado)
  const bloqueio = useLigacoes((estado) => estado.bloqueio)
  return travado ? TRAVADO : bloqueio
}

/**
 * Muda as ligações e grava na hora, sobre o que está no DISCO (a outra janela
 * ou uma importação podem ter gravado depois da leitura desta tela). Devolve o
 * motivo quando não gravou: a tela fica como estava.
 */
export function mudarLigacoes(fazer: (lista: readonly Ligacao[]) => readonly Ligacao[]): Promise<string | null> {
  return umaPorVezNoApp('ligacoes', async () => {
    if (usePreludio.getState().travado) return TRAVADO
    const lido = await lerLigacoes()
    if (lido.estado === 'falhou' || lido.estado === 'somenteLeitura') return lido.aviso
    const arquivo = lido.estado === 'novo' ? ligacoesVazias() : lido.valor
    const lista = fazer(arquivo.ligacoes)
    if (lista !== arquivo.ligacoes) {
      try {
        await gravarLigacoes({ ...arquivo, ligacoes: [...lista] })
      } catch (erro) {
        return `As ligações não foram gravadas: ${motivoDaFalhaDeDisco(erro)}`
      }
      avisarMudanca({ o: 'ligacoes' })
    }
    useLigacoes.setState({ lista, bloqueio: null })
    return null
  })
}
