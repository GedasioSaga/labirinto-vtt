import { create } from 'zustand'
import type { EscolhasDaMontanha, EscolhasDoPenhasco, QuePassagem } from '../regras/relevo/gestos'
import { MONTANHA_PADRAO, PENHASCO_PADRAO } from '../regras/relevo/medidas'
import type { MaterialDoRelevo } from '../types/mapa/relevo'

/** O modo da ferramenta Relevo, o que a próxima forma vai ter, a forma escolhida e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type ModoDoRelevo = 'mover' | 'montanha' | 'altura' | 'penhasco' | 'passagem' | 'material' | 'apagar'

/** A tecla de cada modo, com a ferramenta na mão. */
export const TECLA_DO_MODO_DO_RELEVO: Readonly<Record<ModoDoRelevo, number>> = { mover: 1, montanha: 2, altura: 3, penhasco: 4, passagem: 5, material: 6, apagar: 7 }

export const PINCEL_DO_RELEVO = { min: 1, max: 8, passo: 1 } as const

export interface MontanhaNova extends Omit<EscolhasDaMontanha, 'x' | 'y' | 'semente'> {
  readonly altura: number
  readonly andares: number
  readonly irregular: number
  readonly beira: NonNullable<EscolhasDaMontanha['beira']>
  readonly escadas: boolean
}
export interface PenhascoNovo extends Omit<EscolhasDoPenhasco, 'lado'> {
  readonly altura: number
  readonly fundo: number
  readonly beira: NonNullable<EscolhasDoPenhasco['beira']>
}
export interface NovoNoRelevo {
  readonly montanha: MontanhaNova
  readonly penhasco: PenhascoNovo
  /** `degrau`: quanto cada passada sobe ou desce. */
  readonly altura: { readonly desce: boolean; readonly tamanho: number; readonly degrau: number }
  readonly passagem: { readonly que: QuePassagem; readonly largura: number }
  /** `material` ausente = Automático. */
  readonly material: { readonly material?: MaterialDoRelevo; readonly tamanho: number }
}

interface FerramentaDoRelevo {
  modo: ModoDoRelevo
  novo: NovoNoRelevo
  /** Um número por andar, por cima do mapa, com a ferramenta na mão. Só o mestre vê, e não vai para o arquivo. */
  alturaEscrita: boolean
  escolhido: string | null
  /** O que o último gesto tem a dizer; vazio = nada. */
  recado: string
  /** Enquanto ele puxa: como terminar, ou por que não cabe. */
  puxando: { readonly texto: string; readonly ruim: boolean } | null
  setModo: (modo: ModoDoRelevo) => void
  mudarNovo: <T extends keyof NovoNoRelevo>(tipo: T, muda: Partial<NovoNoRelevo[T]>) => void
  setAlturaEscrita: (sim: boolean) => void
  escolher: (id: string | null) => void
  dizer: (recado: string) => void
  setPuxando: (puxando: { readonly texto: string; readonly ruim: boolean } | null) => void
}

export const useFerramentaDoRelevo = create<FerramentaDoRelevo>((set) => ({
  modo: 'montanha',
  novo: {
    // Com 18 de raio cabem os três andares em quase todo sorteio (199 de 200); com 12, só dois.
    montanha: { ...MONTANHA_PADRAO, raio: 18 },
    penhasco: { ...PENHASCO_PADRAO },
    altura: { desce: false, tamanho: 4, degrau: 2 },
    passagem: { que: 'escada', largura: 2 },
    material: { material: 'terra', tamanho: 3 },
  },
  alturaEscrita: false,
  escolhido: null,
  recado: '',
  puxando: null,
  setModo: (modo) => set({ modo, recado: '', escolhido: null }),
  mudarNovo: (tipo, muda) => set((s) => ({ novo: { ...s.novo, [tipo]: { ...s.novo[tipo], ...muda } } })),
  setAlturaEscrita: (alturaEscrita) => set({ alturaEscrita }),
  escolher: (escolhido) => set((s) => (s.escolhido === escolhido ? s : { escolhido })),
  dizer: (recado) => set({ recado }),
  setPuxando: (puxando) => set((s) => (s.puxando?.texto === puxando?.texto && s.puxando?.ruim === puxando?.ruim ? s : { puxando })),
}))
