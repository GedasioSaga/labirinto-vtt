import { create } from 'zustand'
import { corProntaDaAgua, LARGURA_DO_RIO } from '../lib/agua/dados'
import type { CaraDaAgua } from '../regras/caverna/aguaDaCaverna'
import type { EscolhasDaMontanha, EscolhasDoPenhasco, QuePassagem } from '../regras/relevo/gestos'
import { MONTANHA_PADRAO, PENHASCO_PADRAO } from '../regras/relevo/medidas'
import type { MaterialDoRelevo } from '../types/mapa/relevo'

/** O modo da ferramenta Relevo, o que a próxima forma vai ter, a forma escolhida e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type ModoDoRelevo = 'mover' | 'montanha' | 'altura' | 'penhasco' | 'passagem' | 'material' | 'apagar' | 'agua'

/** A tecla de cada modo, com a ferramenta na mão. */
export const TECLA_DO_MODO_DO_RELEVO: Readonly<Record<ModoDoRelevo, number>> = { mover: 1, montanha: 2, altura: 3, penhasco: 4, passagem: 5, material: 6, apagar: 7, agua: 8 }

export const PINCEL_DO_RELEVO = { min: 1, max: 8, passo: 1 } as const
/** Um passo de cada vez no rio; o teto é o da água do mapa. */
export const LARGURA_DO_RIO_NO_RELEVO = { min: 1, max: LARGURA_DO_RIO.max, passo: 0.5 } as const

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
  /** `largura` é do rio, e `tamanho`, do pincel do lago. */
  readonly agua: { readonly tipo: 'rio' | 'lago'; readonly largura: number; readonly tamanho: number; readonly cara: CaraDaAgua }
}

interface FerramentaDoRelevo {
  modo: ModoDoRelevo
  novo: NovoNoRelevo
  /** Um número por andar, por cima do mapa, com a ferramenta na mão. Só o mestre vê, e não vai para o arquivo. */
  alturaEscrita: boolean
  escolhido: string | null
  /** O rio ou o lago do mapa que o clique pegou e que não é do relevo: só para o cartão poder ligar "Desce pelo relevo". */
  aguaTocada: string | null
  /** O que o último gesto tem a dizer; vazio = nada. */
  recado: string
  /** Enquanto ele puxa: como terminar, ou por que não cabe. */
  puxando: { readonly texto: string; readonly ruim: boolean } | null
  setModo: (modo: ModoDoRelevo) => void
  mudarNovo: <T extends keyof NovoNoRelevo>(tipo: T, muda: Partial<NovoNoRelevo[T]>) => void
  setAlturaEscrita: (sim: boolean) => void
  escolher: (id: string | null) => void
  tocarAgua: (id: string | null) => void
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
    agua: { tipo: 'rio', largura: 4, tamanho: 5, cara: { cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa', barra: true } },
  },
  alturaEscrita: false,
  escolhido: null,
  aguaTocada: null,
  recado: '',
  puxando: null,
  setModo: (modo) => set({ modo, recado: '', escolhido: null, aguaTocada: null }),
  mudarNovo: (tipo, muda) => set((s) => ({ novo: { ...s.novo, [tipo]: { ...s.novo[tipo], ...muda } } })),
  setAlturaEscrita: (alturaEscrita) => set({ alturaEscrita }),
  escolher: (escolhido) => set((s) => (s.escolhido === escolhido && s.aguaTocada === null ? s : { escolhido, aguaTocada: null })),
  tocarAgua: (aguaTocada) => set((s) => (s.aguaTocada === aguaTocada && s.escolhido === null ? s : { aguaTocada, escolhido: null })),
  dizer: (recado) => set({ recado }),
  setPuxando: (puxando) => set((s) => (s.puxando?.texto === puxando?.texto && s.puxando?.ruim === puxando?.ruim ? s : { puxando })),
}))
