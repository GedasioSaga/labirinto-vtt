import { create } from 'zustand'
import type { QualMoldura } from '../../lib/preparo/mapaDaMoldura'
import type { LigaCena } from '../../lib/preparo/tipos'
import type { RespostaDoNaoSalvo } from './ponte'

/**
 * AS PERGUNTAS DA MESA, uma por vez: "qual mapa?" e "e o trabalho não salvo?".
 * Um botão em qualquer lugar do Prelúdio pergunta e espera a resposta; quem
 * desenha é um lugar só (`PerguntasDaMesa.tsx`, na tela do Prelúdio). Desistir,
 * ou sair do Prelúdio com a pergunta aberta, responde `null`.
 */

export interface PedidoDeMapa {
  readonly titulo: string
  /** Por que a pergunta apareceu e o que acontece ao escolher. */
  readonly descricao: string
  /** A sessão de onde veio o pedido: os mapas ligados a ela vêm primeiro. */
  readonly sessaoId: string | null
  /** O mapa é para esta moldura: a pergunta vai até a cena, e avisa a que já é de outra. */
  readonly daMoldura?: QualMoldura
}

export type Pergunta =
  | ({ readonly t: 'qual-mapa'; readonly responder: (alvo: LigaCena | null) => void } & PedidoDeMapa)
  | { readonly t: 'nao-salvo'; readonly mapa: string; readonly responder: (resposta: RespostaDoNaoSalvo | null) => void }

export const usePerguntaDaMesa = create<{ pergunta: Pergunta | null }>()(() => ({ pergunta: null }))

/** Fecha a pergunta aberta sem escolher (outra chegou, ou a tela saiu). */
export function desistirDaPergunta(): void {
  const { pergunta } = usePerguntaDaMesa.getState()
  if (pergunta === null) return
  usePerguntaDaMesa.setState({ pergunta: null })
  pergunta.responder(null)
}

function perguntar<R>(montar: (responder: (resposta: R | null) => void) => Pergunta): Promise<R | null> {
  desistirDaPergunta()
  return new Promise((resolver) => {
    const pergunta = montar((resposta) => {
      if (usePerguntaDaMesa.getState().pergunta === pergunta) usePerguntaDaMesa.setState({ pergunta: null })
      resolver(resposta)
    })
    usePerguntaDaMesa.setState({ pergunta })
  })
}

/** "Qual mapa?" Devolve a cena escolhida, ou `null` se o mestre desistiu. */
export function perguntarQualMapa(pedido: PedidoDeMapa): Promise<LigaCena | null> {
  return perguntar<LigaCena>((responder) => ({ t: 'qual-mapa', ...pedido, responder }))
}

export function perguntarDoNaoSalvo(mapa: string): Promise<RespostaDoNaoSalvo | null> {
  return perguntar<RespostaDoNaoSalvo>((responder) => ({ t: 'nao-salvo', mapa, responder }))
}
