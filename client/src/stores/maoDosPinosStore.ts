/**
 * A MÃO DOS PINOS: o pino que o mestre pegou na bandeja e ainda não cravou, o fio que ele está ligando e o estilo que copiou. É do gesto dele, só
 * nesta tela: nada daqui é gravado no mapa nem vai à rede.
 */
import { create } from 'zustand'
import type { EstiloCopiado } from '../regras/pinos/estilo'
import type { MoldeDoPino } from '../regras/pinos/molde'

export type AbaDoPino = 'aparencia' | 'acontece' | 'quem' | 'caminho'
export interface PinoNaMao {
  /** De qual botão ele saiu: a intenção, `meu:<id>` ou `acervo`. */
  qual: string
  molde: MoldeDoPino
  /** Um atrás do outro: cada clique crava mais um. */
  serie: boolean
}
export interface PinoCravado {
  id: string
  /** Muda a cada cravada: a mesma tela cai duas vezes no mesmo pino, se for o caso. */
  vez: number
  comCartao: boolean
}
interface MaoDosPinos {
  mao: PinoNaMao | null
  /** O último que foi à mão, para o Repetir. */
  ultimo: Omit<PinoNaMao, 'serie'> | null
  /** O pino que acabou de cravar: a tela o anima e abre o cartão com o cursor no nome. */
  cravado: PinoCravado | null
  /** A trilha que os cliques no mapa estão ligando. */
  ligando: string | null
  copiado: (EstiloCopiado & { de: string }) | null
  /** Os que o laço ou o Shift juntaram. */
  escolhidos: readonly string[]
  /** A aba aberta de "Mais escolhas". */
  aba: AbaDoPino
  pegar: (qual: string, molde: MoldeDoPino) => void
  repetir: () => void
  emSerie: () => void
  largar: () => void
  cravou: (id: string, comCartao: boolean) => void
  ligar: (trilha: string | null) => void
  copiar: (estilo: (EstiloCopiado & { de: string }) | null) => void
  escolher: (ids: readonly string[]) => void
  abrirAba: (aba: AbaDoPino) => void
}

export const useMaoDosPinos = create<MaoDosPinos>()((set) => ({
  mao: null,
  ultimo: null,
  cravado: null,
  ligando: null,
  copiado: null,
  escolhidos: [],
  aba: 'aparencia',
  pegar: (qual, molde) => set({ mao: { qual, molde, serie: false }, ultimo: { qual, molde }, ligando: null, escolhidos: [] }),
  repetir: () => set(({ ultimo }) => (ultimo === null ? {} : { mao: { ...ultimo, serie: false }, ligando: null, escolhidos: [] })),
  emSerie: () => set(({ mao }) => (mao === null ? {} : { mao: { ...mao, serie: true } })),
  largar: () => set({ mao: null }),
  cravou: (id, comCartao) => set(({ mao, cravado }) => ({ mao: mao?.serie === true ? mao : null, cravado: { id, vez: (cravado?.vez ?? 0) + 1, comCartao } })),
  ligar: (ligando) => set({ ligando, mao: null }),
  copiar: (copiado) => set({ copiado }),
  escolher: (escolhidos) => set({ escolhidos }),
  abrirAba: (aba) => set({ aba }),
}))
