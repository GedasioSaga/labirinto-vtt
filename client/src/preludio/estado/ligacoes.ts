import { create } from 'zustand'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { lerLigacoes } from '../../lib/preparo/ligacoes'
import type { Ligacao } from '../../lib/preparo/tipos'

/**
 * AS LIGAÇÕES NA MEMÓRIA, uma lista só para o verbete, o quadro e a Teia: o que
 * se liga num lugar aparece nos outros na hora. Quem lê é a loja do Prelúdio
 * (ao abrir, depois de importar ou restaurar, e no aviso da outra janela); quem
 * muda é `mudarLigacoes.ts`.
 */

interface LigacoesNaTela {
  readonly lista: readonly Ligacao[]
  /** Por que não dá para gravar (arquivo de versão mais nova, ou que não abriu); `null` = dá. */
  readonly bloqueio: string | null
}

export const useLigacoes = create<LigacoesNaTela>()(() => ({ lista: [], bloqueio: null }))

/** Sem conseguir ler as ligações o Prelúdio abre assim mesmo: os verbetes não dependem delas, e nada se grava por cima do que não abriu. */
export async function relerLigacoes(): Promise<void> {
  try {
    const lido = await lerLigacoes()
    if (lido.estado === 'novo') useLigacoes.setState({ lista: [], bloqueio: null })
    else if (lido.estado === 'ok') useLigacoes.setState({ lista: lido.valor.ligacoes, bloqueio: null })
    else useLigacoes.setState({ lista: lido.estado === 'somenteLeitura' ? (lido.valor?.ligacoes ?? []) : [], bloqueio: lido.aviso })
  } catch (erro) {
    useLigacoes.setState({ lista: [], bloqueio: `As ligações não abriram: ${motivoDaFalhaDeDisco(erro)}` })
  }
}
