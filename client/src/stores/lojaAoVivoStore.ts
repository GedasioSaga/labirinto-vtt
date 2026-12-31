import { create } from 'zustand'
import type { HostBridge } from '../net/hostBridge'
import type { LojaAoVivo } from '../regras/loja/aoVivo'

/**
 * A LOJA AO VIVO na tela do mestre: quem está em cada loja, o que olha e oferece (`onLojasChange`). Nada daqui vai ao mapa nem ao disco.
 * Com a Visão de jogador aberta vale a sala de teste, como no cassino.
 */

type PonteDaLoja = Pick<HostBridge, 'responderNaLoja' | 'bilheteNaLoja' | 'desfazerNaLoja' | 'leilaoNaLoja' | 'livroNaLoja'>

let ponteDaSala: () => PonteDaLoja | null = () => null

/** O App liga a ponte uma vez: a de teste com a Visão de jogador aberta, senão a da sala. */
export function ligarSalaALoja(fonte: (() => PonteDaLoja | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** Lida na hora de cada comando: a sala pode ter fechado. */
export const ponteDaLoja = (): PonteDaLoja | null => ponteDaSala()

interface EstadoDaLojaAoVivo {
  /** O que a tela mostra: o do teste com a Visão de jogador aberta, senão o da sala. */
  lojas: readonly LojaAoVivo[]
  daSala: readonly LojaAoVivo[]
  doTeste: readonly LojaAoVivo[] | null
  trocar: (lojas: readonly LojaAoVivo[]) => void
  /** `null` = a Visão de jogador fechou. */
  trocarDoTeste: (lojas: readonly LojaAoVivo[] | null) => void
}

export const useLojaAoVivoStore = create<EstadoDaLojaAoVivo>((set, get) => ({
  lojas: [],
  daSala: [],
  doTeste: null,
  trocar: (daSala) => set({ daSala, lojas: get().doTeste ?? daSala }),
  trocarDoTeste: (doTeste) => {
    if (doTeste !== get().doTeste) set({ doTeste, lojas: doTeste ?? get().daSala })
  },
}))
