import { create } from 'zustand'
import type { HostBridge } from '../net/hostBridge'
import type { CassinoAoVivo } from '../net/cassinoNoHost'
import type { FestaNoMapaDoCassino } from '../net/sessao/cassinoNaSessao'

/**
 * O CASSINO NA TELA DO MESTRE: quem está em cada peça (`onCassinoChange`) e a festa que o mapa dele mostra (`onFestaDoCassino`).
 * Nada daqui vai ao mapa nem ao disco. Com a VISÃO DE JOGADOR aberta vale o da ponte de teste, como nos jogos de mesa.
 */

let ponteDaSala: () => Pick<HostBridge, 'chamarParaOCassino'> | null = () => null

/** O App liga a ponte uma vez: a de teste com a Visão de jogador aberta, senão a da sala. */
export function ligarSalaAoCassino(fonte: (() => Pick<HostBridge, 'chamarParaOCassino'> | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** Lida na hora de cada comando: a sala pode ter fechado. */
export const ponteDoCassino = (): Pick<HostBridge, 'chamarParaOCassino'> | null => ponteDaSala()

export type FestaNoMapaDoMestre = FestaNoMapaDoCassino & { id: number }

/** Depois do último rolo, quanto a festa fica no mapa (o mesmo da jogadora, `player/estadoDoCassino.ts`). */
const FESTA_MS = 4500

interface EstadoDoCassinoDoMestre {
  /** O que a tela mostra: o do teste com a Visão de jogador aberta, senão o da sala. */
  pecas: readonly CassinoAoVivo[]
  daSala: readonly CassinoAoVivo[]
  doTeste: readonly CassinoAoVivo[] | null
  festas: readonly FestaNoMapaDoMestre[]
  trocar: (pecas: readonly CassinoAoVivo[]) => void
  /** `null` = a Visão de jogador fechou. */
  trocarDoTeste: (pecas: readonly CassinoAoVivo[] | null) => void
  festejar: (festa: FestaNoMapaDoCassino) => void
}

let proximaFesta = 1

export const useCassinoDoMestreStore = create<EstadoDoCassinoDoMestre>((set, get) => ({
  pecas: [],
  daSala: [],
  doTeste: null,
  festas: [],
  trocar: (daSala) => set({ daSala, pecas: get().doTeste ?? daSala }),
  trocarDoTeste: (doTeste) => {
    if (doTeste !== get().doTeste) set({ doTeste, pecas: doTeste ?? get().daSala })
  },
  festejar: (festa) => {
    const id = proximaFesta++
    set({ festas: [...get().festas, { ...festa, id }] })
    setTimeout(() => set({ festas: get().festas.filter((outra) => outra.id !== id) }), festa.emMs + FESTA_MS)
  },
}))

/** As máquinas em que alguém joga agora. */
export const maquinasAcesas = ({ pecas }: Pick<EstadoDoCassinoDoMestre, 'pecas'>): ReadonlySet<string> =>
  new Set(pecas.flatMap(({ propId, status }) => (propId !== null && status === 'jogando' ? [propId] : [])))

/** As mesmas, em texto: igual = o mapa não precisa se repintar. */
export const acesasNoMapaDoMestre = (estado: Pick<EstadoDoCassinoDoMestre, 'pecas'>): string => [...maquinasAcesas(estado)].sort().join()
