import { create } from 'zustand'

/**
 * SOM DO YOUTUBE NA SALA (23/12/2026): por ficha de jogador, o id da sala cujo vídeo o host escolheu para o dono dela
 * (`net/sessao/somPelaPortaNaSessao.ts`). O "Quem ouve agora" e a linha embaixo do mapa leem daqui, para dizer o que vai
 * de verdade, com a memória que o host tem e a tela não (o que ela já ouvia, o vídeo que falhou nela). Só do lado do
 * mestre: não vai ao disco nem a jogador nenhum. Quem escreve é a ponte (`net/ponte/somPelaPortaNaPonte.ts`).
 */
interface VideoDaVezState {
  porFicha: Readonly<Record<string, string>>
}

export const useVideoDaVezStore = create<VideoDaVezState>()(() => ({ porFicha: {} }))

/** A sala aberta e a Visão de jogador são duas pontes: cada uma cuida das fichas dela, sem apagar as da outra. */
const porPonte = new Map<object, Readonly<Record<string, string>>>()

/** A escolha de agora de uma ponte; vazia = ela não tem mais o que dizer. */
export function contarVideosDaVez(ponte: object, porFicha: Readonly<Record<string, string>>): void {
  if (Object.keys(porFicha).length === 0) porPonte.delete(ponte)
  else porPonte.set(ponte, porFicha)
  const todas: Record<string, string> = {}
  for (const daPonte of porPonte.values()) for (const [ficha, sala] of Object.entries(daPonte)) todas[ficha] = sala
  const antes = useVideoDaVezStore.getState().porFicha
  const fichas = Object.keys(todas)
  if (fichas.length === Object.keys(antes).length && fichas.every((id) => antes[id] === todas[id])) return
  useVideoDaVezStore.setState({ porFicha: todas })
}
